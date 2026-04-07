/**
 * POST /api/scraper
 *
 * Manual scrape trigger — lets pharmacy owners (or admins) run a price check
 * on demand for a specific product or all their products.
 *
 * Body: { product_id?: string }
 * - product_id given: scrape only that product
 * - no product_id: scrape all active products for the authenticated pharmacy
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { extractCompetitorPrices, marketFromTimezone } from '@/lib/scraper/price-extractor'
import type { Product } from '@/types'

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Auth check
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
  }

  // Get the user's pharmacy
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: membership } = await (supabase as any)
    .from('pharmacy_users')
    .select('pharmacy_id, role')
    .eq('user_id', user.id)
    .single() as { data: { pharmacy_id: string; role: string } | null }

  if (!membership) {
    return NextResponse.json({ error: 'Aucune pharmacie associée' }, { status: 403 })
  }

  // Only owners and admins can trigger manual scrapes
  if (!['owner', 'admin'].includes(membership.role)) {
    return NextResponse.json({ error: 'Permissions insuffisantes' }, { status: 403 })
  }

  const body = await request.json().catch(() => ({}))
  const { product_id } = body as { product_id?: string }

  const serviceClient = createServiceClient()

  // Build query
  let query = serviceClient
    .from('products')
    .select('*')
    .eq('pharmacy_id', membership.pharmacy_id)
    .eq('is_active', true)
    .eq('monitoring_paused', false)

  if (product_id) {
    query = query.eq('id', product_id)
  }

  const { data: products, error: productsError } = await query

  if (productsError) {
    return NextResponse.json({ error: productsError.message }, { status: 500 })
  }

  if (!products || products.length === 0) {
    return NextResponse.json({ error: 'Aucun produit à scraper' }, { status: 404 })
  }

  // Determine market from pharmacy timezone
  const { data: pharmData } = await serviceClient
    .from('pharmacies')
    .select('timezone')
    .eq('id', membership.pharmacy_id)
    .single()
  const market = marketFromTimezone(pharmData?.timezone)

  // Run scraper in parallel batches of 5 (SerpApi is fast)
  const results: Array<{ product_id: string; product_name: string; prices_found: number; error?: string }> = []
  const allProducts = products as Product[]
  const BATCH_SIZE = 5

  for (let i = 0; i < allProducts.length; i += BATCH_SIZE) {
    const batch = allProducts.slice(i, i + BATCH_SIZE)

    const batchResults = await Promise.allSettled(
      batch.map(async (product) => {
        const { prices, demand } = await extractCompetitorPrices(product, market)

        // Save demand signals
        if (demand && demand.demand_level !== 'unknown') {
          await serviceClient.from('products').update({
            amazon_reviews_count: demand.amazon_reviews_count,
            amazon_rating: demand.amazon_rating,
            demand_level: demand.demand_level,
          }).eq('id', product.id)
        }

        if (prices.length > 0) {
          const priceRows = prices.map(p => ({
            product_id: product.id,
            competitor_name: p.competitor_name,
            competitor_url: p.competitor_url,
            price: p.price,
            in_stock: p.in_stock,
            shipping_cost: p.shipping_cost,
            scraped_at: new Date().toISOString(),
          }))
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await serviceClient.from('competitor_prices').insert(priceRows as any)
        }

        return {
          product_id: product.id,
          product_name: product.name,
          prices_found: prices.length,
        }
      })
    )

    for (let j = 0; j < batchResults.length; j++) {
      const result = batchResults[j]
      if (result.status === 'fulfilled') {
        results.push(result.value)
      } else {
        results.push({
          product_id: batch[j].id,
          product_name: batch[j].name,
          prices_found: 0,
          error: String(result.reason),
        })
      }
    }
  }

  const totalPrices = results.reduce((sum, r) => sum + r.prices_found, 0)

  return NextResponse.json({
    ok: true,
    products_scraped: results.length,
    total_prices_found: totalPrices,
    results,
  })
}
