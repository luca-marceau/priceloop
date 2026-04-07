/**
 * GET /api/cron/check-prices
 *
 * Main priceloop cron job — called by Vercel Cron on a schedule.
 * For each active pharmacy, scrapes competitor prices for all monitored products,
 * generates alerts, and sends email digests.
 *
 * Protected by CRON_SECRET header (set in Vercel env vars).
 */

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { extractCompetitorPrices, marketFromTimezone } from '@/lib/scraper/price-extractor'
import type { CompetitorPriceResult, Market } from '@/lib/scraper/price-extractor'
import { scoreAlerts, toAlertDraft } from '@/lib/alerts/scoring-engine'
import { sendAlertEmail, sendUrgentAlertEmail } from '@/lib/alerts/email-sender'
import type { AlertWithProduct } from '@/lib/alerts/email-sender'
import { generateRecommendations } from '@/lib/recommendations/engine'
import type { Pharmacy, Product, CompetitorPrice } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────

interface RunStats {
  pharmacies_processed: number
  products_scraped: number
  competitor_prices_saved: number
  alerts_created: number
  emails_sent: number
  errors: string[]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns number of alerts already sent/read today for a pharmacy. */
async function countTodaysAlerts(
  supabase: ReturnType<typeof createServiceClient>,
  pharmacyId: string,
): Promise<number> {
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  const { count } = await supabase
    .from('price_alerts')
    .select('id', { count: 'exact', head: true })
    .eq('pharmacy_id', pharmacyId)
    .in('status', ['pending', 'sent', 'read'])
    .gte('created_at', todayStart.toISOString())

  return count ?? 0
}

/** Fetches the most recent competitor prices for a product (one row per competitor). */
async function getPreviousPrices(
  supabase: ReturnType<typeof createServiceClient>,
  productId: string,
): Promise<CompetitorPrice[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase as any)
    .from('latest_competitor_prices')
    .select('*')
    .eq('product_id', productId)

  return (data ?? []) as CompetitorPrice[]
}

/** Check if a product was scraped recently (within last 20h). */
async function wasRecentlyScraped(
  supabase: ReturnType<typeof createServiceClient>,
  productId: string,
): Promise<boolean> {
  const twentyHoursAgo = new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString()

  const { count } = await supabase
    .from('competitor_prices')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', productId)
    .gte('scraped_at', twentyHoursAgo)

  return (count ?? 0) > 0
}

/** Saves competitor prices to DB. */
async function saveCompetitorPrices(
  supabase: ReturnType<typeof createServiceClient>,
  productId: string,
  prices: CompetitorPriceResult[],
): Promise<void> {
  if (prices.length === 0) return

  const rows = prices.map(p => ({
    product_id: productId,
    competitor_name: p.competitor_name,
    competitor_url: p.competitor_url,
    price: p.price,
    in_stock: p.in_stock,
    shipping_cost: p.shipping_cost,
    scraped_at: new Date().toISOString(),
  }))

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await supabase.from('competitor_prices').insert(rows as any)
}

/** Saves alert drafts to DB and returns the inserted rows with product info. */
async function saveAlerts(
  supabase: ReturnType<typeof createServiceClient>,
  pharmacyId: string,
  product: Product,
  newPrices: CompetitorPriceResult[],
  drafts: ReturnType<typeof toAlertDraft>[],
): Promise<AlertWithProduct[]> {
  if (drafts.length === 0) return []

  const rows = drafts.map(draft => {
    return {
      pharmacy_id: pharmacyId,
      product_id: product.id,
      type: draft.type,
      severity: draft.severity,
      status: 'pending' as const,
      title: draft.title,
      message: draft.message,
      recommended_action: draft.recommended_action || null,
      our_price: product.our_price,
      competitor_price: draft.competitor_price,
      competitor_name: draft.competitor_name,
      price_diff: draft.price_diff,
      price_diff_pct: draft.price_diff_pct,
      created_at: new Date().toISOString(),
    }
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await supabase.from('price_alerts').insert(rows as any).select('*')

  const productStub = { id: product.id, name: product.name, ean: product.ean, brand: product.brand, category: product.category }
  return ((data ?? []) as Record<string, unknown>[]).map(alert => ({
    ...alert,
    product: productStub,
  })) as unknown as AlertWithProduct[]
}

// ─── Main processor ───────────────────────────────────────────────────────────

async function processPharmacy(
  supabase: ReturnType<typeof createServiceClient>,
  pharmacy: Pharmacy,
  stats: RunStats,
): Promise<void> {
  // Get active, non-paused products
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('pharmacy_id', pharmacy.id)
    .eq('is_active', true)
    .eq('monitoring_paused', false)
    .order('updated_at', { ascending: true }) // oldest-checked first

  if (!products || products.length === 0) return

  // Determine remaining alert budget for today
  const alertsSentToday = await countTodaysAlerts(supabase, pharmacy.id)
  let alertBudget = pharmacy.daily_alert_limit - alertsSentToday
  if (alertBudget <= 0) {
    console.log(`[priceloop] Pharmacy ${pharmacy.name}: daily alert limit reached (${alertsSentToday}/${pharmacy.daily_alert_limit})`)
    return
  }

  const newAlertsThisRun: AlertWithProduct[] = []
  const market = marketFromTimezone(pharmacy.timezone)

  // Process a single product: scrape → save → score → alert
  async function processProduct(product: Product): Promise<void> {
    // Cache check: skip if scraped within last 20h
    const recent = await wasRecentlyScraped(supabase, product.id)
    if (recent) {
      console.log(`[priceloop] ${product.name}: skipped (scraped <20h ago)`)
      return
    }

    // 1. Scrape competitor prices (SerpApi first, Claude fallback)
    console.log(`[priceloop] Scraping ${product.name} (EAN: ${product.ean})...`)
    const { prices: newPrices, demand, foundAsin } = await extractCompetitorPrices(product, market)
    stats.products_scraped++

    if (newPrices.length === 0) return

    // 1b. Save demand signals + discovered ASIN to product
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const productUpdate: Record<string, any> = {}
    if (foundAsin && !product.asin) {
      productUpdate.asin = foundAsin
      console.log(`[priceloop] ASIN discovered for ${product.ean}: ${foundAsin}`)
    }
    if (demand && demand.demand_level !== 'unknown') {
      productUpdate.amazon_reviews_count = demand.amazon_reviews_count
      productUpdate.amazon_rating = demand.amazon_rating
      productUpdate.demand_level = demand.demand_level
    }
    if (Object.keys(productUpdate).length > 0) {
      await supabase.from('products').update(productUpdate).eq('id', product.id)
    }

    // 2. Save competitor prices
    await saveCompetitorPrices(supabase, product.id, newPrices)
    stats.competitor_prices_saved += newPrices.length

    // 3. Fetch previous prices for change detection
    const prevPrices = await getPreviousPrices(supabase, product.id)

    // 4. Score and generate alerts (deterministic algorithm — no LLM call)
    const scored = scoreAlerts(product, newPrices, prevPrices, Math.min(alertBudget, 2), market)
    const drafts = scored.map(toAlertDraft)

    if (drafts.length === 0) return

    // 5. Save alerts
    const savedAlerts = await saveAlerts(supabase, pharmacy.id, product, newPrices, drafts)
    newAlertsThisRun.push(...savedAlerts)
    alertBudget -= savedAlerts.length
    stats.alerts_created += savedAlerts.length

    // 5b. Send immediate email for high-severity alerts
    const highAlerts = savedAlerts.filter(a => a.severity === 'high')
    for (const highAlert of highAlerts) {
      await sendUrgentAlertEmail(pharmacy, highAlert)
    }

    console.log(`[priceloop] ${product.name}: ${newPrices.length} prices scraped, ${savedAlerts.length} alerts (top score: ${scored[0]?.score ?? 0})${highAlerts.length > 0 ? ` — ${highAlerts.length} urgent email(s) sent` : ''}`)
  }

  // Process products in parallel batches of 5 (SerpApi is fast)
  const BATCH_SIZE = 5
  const allProducts = products as Product[]

  for (let i = 0; i < allProducts.length; i += BATCH_SIZE) {
    if (alertBudget <= 0) break

    const batch = allProducts.slice(i, i + BATCH_SIZE)
    const results = await Promise.allSettled(
      batch.map(product => processProduct(product))
    )

    // Log any failures
    for (let j = 0; j < results.length; j++) {
      const result = results[j]
      if (result.status === 'rejected') {
        const product = batch[j]
        const msg = `Product ${product.id} (${product.name}): ${String(result.reason)}`
        console.error(`[priceloop] Error — ${msg}`)
        stats.errors.push(msg)
      }
    }
  }

  // 6. Send email digest if there are new alerts
  if (newAlertsThisRun.length > 0 && pharmacy.alert_email) {
    try {
      await sendAlertEmail(pharmacy, newAlertsThisRun)
      stats.emails_sent++
      console.log(`[priceloop] Email sent to ${pharmacy.alert_email} (${newAlertsThisRun.length} alerts)`)
    } catch (err) {
      const msg = `Email to ${pharmacy.alert_email}: ${String(err)}`
      console.error(`[priceloop] Email error — ${msg}`)
      stats.errors.push(msg)
    }
  }

  stats.pharmacies_processed++
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Verify Vercel Cron secret
  const authHeader = request.headers.get('authorization')
  const expectedSecret = `Bearer ${process.env.CRON_SECRET}`
  if (process.env.CRON_SECRET && authHeader !== expectedSecret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const startTime = Date.now()
  const stats: RunStats = {
    pharmacies_processed: 0,
    products_scraped: 0,
    competitor_prices_saved: 0,
    alerts_created: 0,
    emails_sent: 0,
    errors: [],
  }

  try {
    const supabase = createServiceClient()

    // Get all pharmacies with active or trialing subscriptions
    const { data: pharmacies, error } = await supabase
      .from('pharmacies')
      .select('*')
      .in('subscription_status', ['active', 'trialing'])
      .order('created_at', { ascending: true })

    if (error) throw new Error(`Failed to load pharmacies: ${error.message}`)
    if (!pharmacies || pharmacies.length === 0) {
      return NextResponse.json({ message: 'No active pharmacies', stats })
    }

    console.log(`[priceloop] Starting run for ${pharmacies.length} pharmacies`)

    // Process pharmacies sequentially to avoid overwhelming Claude API
    for (const pharmacy of pharmacies as Pharmacy[]) {
      await processPharmacy(supabase, pharmacy, stats)

      // Generate recommendations after processing each pharmacy
      try {
        await generateRecommendations(pharmacy.id, supabase)
      } catch (err) {
        stats.errors.push(`[recommendations] ${pharmacy.id}: ${(err as Error).message}`)
      }
    }
  } catch (err) {
    const msg = String(err)
    console.error(`[priceloop] Fatal error: ${msg}`)
    stats.errors.push(msg)
    return NextResponse.json(
      { error: 'Internal error', stats },
      { status: 500 },
    )
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(1)
  console.log(`[priceloop] Run complete in ${duration}s`, stats)

  return NextResponse.json({ ok: true, duration_s: Number(duration), stats })
}
