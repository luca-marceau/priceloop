import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { fullSync } from '@/lib/sap/sync'
import { generateRecommendations } from '@/lib/recommendations/engine'
import { extractCompetitorPrices, marketFromTimezone } from '@/lib/scraper/price-extractor'

// POST /api/integrations/sap/sync — Trigger a full SAP sync
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return NextResponse.json({ error: 'No pharmacy found' }, { status: 404 })
  }

  // Read stored credentials from DB
  const { data: pharmacy } = await supabase
    .from('pharmacies')
    .select('sap_connected, sap_host, sap_company_db, sap_username, sap_password')
    .eq('id', pharmacyUser.pharmacy_id)
    .single()

  if (!pharmacy?.sap_connected || !pharmacy.sap_host || !pharmacy.sap_company_db || !pharmacy.sap_username || !pharmacy.sap_password) {
    return NextResponse.json({ error: 'SAP not connected' }, { status: 400 })
  }

  try {
    const result = await fullSync(
      pharmacyUser.pharmacy_id,
      {
        host: pharmacy.sap_host,
        companyDB: pharmacy.sap_company_db,
        username: pharmacy.sap_username,
        password: pharmacy.sap_password,
      },
      supabase,
    )

    // Generate recommendations after successful sync
    const recsResult = await generateRecommendations(pharmacyUser.pharmacy_id, supabase)

    // ── Fire-and-forget: scrape the first batch of freshly-imported products
    // so the user sees competitor prices within ~2-3 minutes instead of
    // waiting up to 24h for the next cron run.
    void triggerInitialScrape(pharmacyUser.pharmacy_id).catch((err) =>
      console.error('[sap/sync] post-sync scrape failed:', err),
    )

    return NextResponse.json({
      success: true,
      ...result,
      recommendations: { count: recsResult.count, errors: recsResult.errors },
    })
  } catch (err) {
    return NextResponse.json(
      { success: false, error: (err as Error).message },
      { status: 500 },
    )
  }
}

// ── Post-sync initial scrape ─────────────────────────────────────────────────
// Scrapes up to 20 recently-imported products in small parallel batches.
// Runs on the service-role client so background work doesn't depend on the
// user's session which may have timed out by the time this finishes.
async function triggerInitialScrape(pharmacyId: string): Promise<void> {
  const serviceClient = createServiceClient()

  const { data: pharmData } = await serviceClient
    .from('pharmacies')
    .select('timezone')
    .eq('id', pharmacyId)
    .single()
  const market = marketFromTimezone(pharmData?.timezone)

  const { data: products } = await serviceClient
    .from('products')
    .select('id, ean, name, brand')
    .eq('pharmacy_id', pharmacyId)
    .eq('is_active', true)
    .eq('monitoring_paused', false)
    .order('updated_at', { ascending: false })
    .limit(20)

  if (!products || products.length === 0) return

  console.log(`[sap/sync] Initial scrape of ${products.length} products (market: ${market})`)
  const BATCH_SIZE = 5

  for (let i = 0; i < products.length; i += BATCH_SIZE) {
    const batch = products.slice(i, i + BATCH_SIZE)
    await Promise.allSettled(
      batch.map(async (product) => {
        const { prices, demand } = await extractCompetitorPrices(
          { name: product.name, ean: product.ean, brand: product.brand },
          market,
        )

        if (demand && demand.demand_level !== 'unknown') {
          await serviceClient
            .from('products')
            .update({
              amazon_reviews_count: demand.amazon_reviews_count,
              amazon_rating: demand.amazon_rating,
              demand_level: demand.demand_level,
            })
            .eq('id', product.id)
        }

        if (prices.length > 0) {
          const rows = prices.map((p) => ({
            product_id: product.id,
            competitor_name: p.competitor_name,
            competitor_url: p.competitor_url,
            price: p.price,
            in_stock: p.in_stock,
            shipping_cost: p.shipping_cost,
            scraped_at: new Date().toISOString(),
          }))
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await serviceClient.from('competitor_prices').insert(rows as any)
        }
      }),
    )
  }
  console.log(`[sap/sync] Initial scrape complete`)
}
