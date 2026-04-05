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
import { extractCompetitorPrices } from '@/lib/scraper/price-extractor'
import { generateAlerts, type AlertDraft } from '@/lib/alerts/alert-generator'
import { sendAlertEmail } from '@/lib/alerts/email-sender'
import type { AlertWithProduct } from '@/lib/alerts/email-sender'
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

/** Saves competitor prices to DB. */
async function saveCompetitorPrices(
  supabase: ReturnType<typeof createServiceClient>,
  productId: string,
  prices: Awaited<ReturnType<typeof extractCompetitorPrices>>,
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
  newPrices: Awaited<ReturnType<typeof extractCompetitorPrices>>,
  drafts: AlertDraft[],
): Promise<AlertWithProduct[]> {
  if (drafts.length === 0) return []

  const priceMap = Object.fromEntries(newPrices.map(p => [p.competitor_name, p]))

  const rows = drafts.map(draft => {
    const competitorData = priceMap[draft.competitor_name]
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

  // Process products sequentially (avoid rate limits on Claude API)
  for (const product of products as Product[]) {
    if (alertBudget <= 0) break

    try {
      // 1. Scrape competitor prices
      console.log(`[priceloop] Scraping ${product.name} (EAN: ${product.ean})...`)
      const newPrices = await extractCompetitorPrices(product)
      stats.products_scraped++

      if (newPrices.length === 0) continue

      // 2. Save competitor prices
      await saveCompetitorPrices(supabase, product.id, newPrices)
      stats.competitor_prices_saved += newPrices.length

      // 3. Fetch previous prices for change detection
      const prevPrices = await getPreviousPrices(supabase, product.id)

      // 4. Generate alerts (Claude analyses the data)
      const drafts = await generateAlerts(product, newPrices, prevPrices, Math.min(alertBudget, 2))

      if (drafts.length === 0) continue

      // 5. Save alerts
      const savedAlerts = await saveAlerts(supabase, pharmacy.id, product, newPrices, drafts)
      newAlertsThisRun.push(...savedAlerts)
      alertBudget -= savedAlerts.length
      stats.alerts_created += savedAlerts.length

      console.log(`[priceloop] ${product.name}: ${newPrices.length} prices scraped, ${savedAlerts.length} alerts generated`)

      // Small delay between products to be respectful to Claude API rate limits
      await new Promise(r => setTimeout(r, 1500))
    } catch (err) {
      const msg = `Product ${product.id} (${product.name}): ${String(err)}`
      console.error(`[priceloop] Error — ${msg}`)
      stats.errors.push(msg)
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
