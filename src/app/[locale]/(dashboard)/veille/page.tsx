import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Eye } from 'lucide-react'
import { getTranslations, getLocale } from 'next-intl/server'
import type { CompetitorPrice, Product } from '@/types'
import VeilleClient from './VeilleClient'

export default async function VeillePage() {
  const tDash = await getTranslations('dashboard')
  const locale = await getLocale()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Eye className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">{tDash('welcome')}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {tDash('noPharmacy')}
        </p>
      </div>
    )
  }

  // Fetch active products
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('pharmacy_id', pharmacyUser.pharmacy_id)
    .eq('is_active', true)
    .order('name')

  const allProducts = (products ?? []) as Product[]
  const productIds = allProducts.map(p => p.id)

  // Fetch ALL competitor prices (not just 48h) to compute evolution
  // We need at least the last 2 entries per competitor per product
  const { data: competitorPrices } = productIds.length > 0
    ? await supabase
        .from('competitor_prices')
        .select('*')
        .in('product_id', productIds)
        .order('scraped_at', { ascending: false })
        .limit(2000)
    : { data: [] }

  const allCp = (competitorPrices ?? []) as CompetitorPrice[]

  // Group: product_id → competitor_name → sorted entries (latest first)
  const grouped = new Map<string, Map<string, CompetitorPrice[]>>()
  for (const cp of allCp) {
    if (!grouped.has(cp.product_id)) grouped.set(cp.product_id, new Map())
    const compMap = grouped.get(cp.product_id)!
    if (!compMap.has(cp.competitor_name)) compMap.set(cp.competitor_name, [])
    compMap.get(cp.competitor_name)!.push(cp)
  }

  // Build per-product data: latest price + previous price per competitor
  interface CompetitorEntry {
    id: string
    competitor_name: string
    competitor_url: string | null
    price: number
    previous_price: number | null
    change_pct: number | null
    in_stock: boolean
    shipping_cost: number | null
    scraped_at: string
  }

  interface ProductData {
    id: string
    name: string
    brand: string | null
    ean: string
    our_price: number
    competitors: CompetitorEntry[]
  }

  const productsData: ProductData[] = []

  for (const p of allProducts) {
    const compMap = grouped.get(p.id)
    if (!compMap || compMap.size === 0) {
      productsData.push({
        id: p.id,
        name: p.name,
        brand: p.brand,
        ean: p.ean,
        our_price: p.our_price,
        competitors: [],
      })
      continue
    }

    const competitors: CompetitorEntry[] = []

    for (const [compName, entries] of compMap) {
      const latest = entries[0] // most recent
      const previous = entries.length >= 2 ? entries[1] : null

      const changePct = previous && previous.price !== latest.price
        ? ((latest.price - previous.price) / previous.price) * 100
        : null

      competitors.push({
        id: latest.id,
        competitor_name: compName,
        competitor_url: latest.competitor_url,
        price: latest.price,
        previous_price: previous?.price ?? null,
        change_pct: changePct,
        in_stock: latest.in_stock,
        shipping_cost: latest.shipping_cost,
        scraped_at: latest.scraped_at,
      })
    }

    // Sort by price ascending
    competitors.sort((a, b) => a.price - b.price)

    // Filter aberrant prices
    if (competitors.length >= 3) {
      const sorted = [...competitors].sort((a, b) => a.price - b.price)
      const median = sorted[Math.floor(sorted.length / 2)].price
      const filtered = competitors.filter(c => {
        const ratio = c.price / median
        return ratio >= 0.5 && ratio <= 2.0
      })
      if (filtered.length > 0) {
        productsData.push({
          id: p.id,
          name: p.name,
          brand: p.brand,
          ean: p.ean,
          our_price: p.our_price,
          competitors: filtered,
        })
        continue
      }
    }

    productsData.push({
      id: p.id,
      name: p.name,
      brand: p.brand,
      ean: p.ean,
      our_price: p.our_price,
      competitors,
    })
  }

  // Compute stats
  const productsWithData = productsData.filter(p => p.competitors.length > 0)
  const allCompetitorNames = new Set<string>()
  for (const p of productsData) {
    for (const c of p.competitors) {
      allCompetitorNames.add(c.competitor_name)
    }
  }

  const allCheapest = productsWithData.map(p => {
    const cheapest = p.competitors[0] // already sorted by price
    return cheapest ? ((p.our_price - cheapest.price) / cheapest.price) * 100 : 0
  })

  const avgDiff = allCheapest.length > 0
    ? allCheapest.reduce((a, b) => a + b, 0) / allCheapest.length
    : 0
  const moreExpensiveCount = allCheapest.filter(d => d > 2).length

  // Count recent movements (price changes in the data)
  let recentMovements = 0
  for (const p of productsData) {
    for (const c of p.competitors) {
      if (c.change_pct !== null) recentMovements++
    }
  }

  return (
    <VeilleClient
      products={productsData}
      stats={{
        productsAnalyzed: productsWithData.length,
        totalProducts: allProducts.length,
        platformsMonitored: allCompetitorNames.size,
        avgGap: avgDiff,
        moreExpensive: moreExpensiveCount,
        recentMovements,
      }}
    />
  )
}
