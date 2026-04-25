import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Package } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import type { CompetitorPrice, Product } from '@/types'
import CatalogueClient from './CatalogueClient'

export default async function CataloguePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const t = await getTranslations('dashboard')

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Package className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">{t('welcome')}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {t('noPharmacy')}
        </p>
      </div>
    )
  }

  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('pharmacy_id', pharmacyUser.pharmacy_id)
    .order('name')

  const allProducts = (products ?? []) as Product[]
  const productIds = allProducts.map(p => p.id)

  const { data: competitorPrices } = productIds.length > 0
    ? await supabase
        .from('competitor_prices')
        .select('*')
        .in('product_id', productIds)
        .eq('in_stock', true)
        .order('scraped_at', { ascending: false })
    : { data: [] }

  // Group prices by product, then filter aberrant prices before picking cheapest
  const pricesByProduct: Record<string, CompetitorPrice[]> = {}
  for (const cp of (competitorPrices ?? []) as CompetitorPrice[]) {
    if (!pricesByProduct[cp.product_id]) pricesByProduct[cp.product_id] = []
    pricesByProduct[cp.product_id].push(cp)
  }

  // Deduplicate: keep latest per competitor per product
  for (const pid of Object.keys(pricesByProduct)) {
    const seen = new Map<string, CompetitorPrice>()
    for (const cp of pricesByProduct[pid]) {
      if (!seen.has(cp.competitor_name)) seen.set(cp.competitor_name, cp)
    }
    pricesByProduct[pid] = Array.from(seen.values())
  }

  const cheapestByProduct: Record<string, CompetitorPrice> = {}
  for (const [pid, prices] of Object.entries(pricesByProduct)) {
    if (prices.length === 0) continue

    // Filter aberrant prices using median
    let filtered = prices
    if (prices.length >= 3) {
      const sorted = [...prices].sort((a, b) => a.price - b.price)
      const median = sorted[Math.floor(sorted.length / 2)].price
      filtered = prices.filter(p => {
        const ratio = p.price / median
        return ratio >= 0.5 && ratio <= 2.0
      })
      if (filtered.length === 0) filtered = prices // fallback if all filtered out
    }

    // Pick cheapest from filtered set
    let cheapest = filtered[0]
    for (const cp of filtered) {
      if (cp.price < cheapest.price) cheapest = cp
    }
    cheapestByProduct[pid] = cheapest
  }

  const activeCount = allProducts.filter(p => p.is_active).length
  const inactiveCount = allProducts.length - activeCount
  const withCompetitor = allProducts.filter(p => cheapestByProduct[p.id]).length
  const moreExpensive = allProducts.filter(p => {
    const c = cheapestByProduct[p.id]
    return c && ((p.our_price - c.price) / c.price) * 100 > 2
  }).length

  const serializedProducts = allProducts.map(p => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    ean: p.ean,
    category: p.category,
    our_price: p.our_price,
    cost_price: p.cost_price,
    min_price: p.min_price,
    target_margin_pct: p.target_margin_pct,
    stock_quantity: p.stock_quantity ?? 0,
    is_active: p.is_active,
  }))

  return (
    <CatalogueClient
      products={serializedProducts}
      cheapestByProduct={cheapestByProduct}
      previousPriceByProduct={{}}
      stats={{ total: allProducts.length, active: activeCount, inactive: inactiveCount, withCompetitor, moreExpensive }}
    />
  )
}
