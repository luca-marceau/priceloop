import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import {
  Zap, Bell, CheckCircle2, XCircle, TrendingDown, TrendingUp as TrendUp,
  ShieldAlert, UserPlus, PackageX, Package, Calendar, BarChart3,
} from 'lucide-react'
import { formatPct } from '@/lib/utils'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import { getTranslations, getLocale } from 'next-intl/server'
import type { PriceAlertWithProduct, Product, Recommendation } from '@/types'
import { ScoringExplainer } from '@/components/actions/ScoringExplainer'
import { RepricingAction } from '@/components/actions/RepricingAction'
import { suggestPrice, isComplexCase } from '@/lib/repricing/suggest-price'
import type { DemandInfo } from '@/lib/repricing/suggest-price'
import { suggestPriceAI } from '@/lib/repricing/suggest-price-ai'
import type { PriceSuggestion } from '@/types'
import ActionsClient from './ActionsClient'

const ACTIONABLE_TYPES = ['price_drop', 'margin_threat', 'price_increase', 'new_competitor', 'out_of_stock']

interface AlertWithSuggestion extends PriceAlertWithProduct {
  suggestion?: PriceSuggestion
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function computeSuggestions(
  alerts: PriceAlertWithProduct[],
  productMap: Map<string, Record<string, any>>,
  market: string = 'fr',
): Promise<AlertWithSuggestion[]> {
  const results: AlertWithSuggestion[] = []

  for (const alert of alerts) {
    if (!ACTIONABLE_TYPES.includes(alert.type)) {
      results.push(alert)
      continue
    }

    const product = productMap.get(alert.product_id)
    if (!product) {
      results.push(alert)
      continue
    }

    const demand: DemandInfo = {
      demand_level: (product.demand_level as DemandInfo['demand_level']) ?? 'unknown',
      amazon_reviews_count: product.amazon_reviews_count,
      amazon_rating: product.amazon_rating,
    }

    const input = {
      our_price: product.our_price,
      cost_price: product.cost_price,
      min_price: product.min_price,
      target_margin_pct: product.target_margin_pct,
      alert_type: alert.type,
      alert_severity: alert.severity,
      competitor_price: alert.competitor_price,
      competitor_name: alert.competitor_name,
      price_diff_pct: alert.price_diff_pct,
      demand,
      market,
      // Stock-aware inputs — enables "destock / protect margin" biases.
      // The suggest-price engine will skip these overrides if the snapshot
      // is >7 days old (stock_synced_at check).
      stock_quantity: product.stock_quantity ?? null,
      avg_daily_sales: product.avg_daily_sales ?? null,
      stock_synced_at: product.stock_synced_at ?? null,
    }

    let suggestion: PriceSuggestion

    if (product.cost_price && isComplexCase(input)) {
      try {
        suggestion = await suggestPriceAI({
          ...input,
          product_name: alert.product?.name ?? '',
          ean: alert.product?.ean ?? '',
          cost_price: product.cost_price,
          min_price: product.min_price,
          category: product.category,
          demand,
        })
      } catch {
        suggestion = suggestPrice(input)
      }
    } else {
      suggestion = suggestPrice(input)
    }

    results.push({ ...alert, suggestion })
  }

  return results
}

export default async function ActionsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const t = await getTranslations('actions')
  const tSev = await getTranslations('severity')
  const tType = await getTranslations('alertType')
  const tDash = await getTranslations('dashboard')
  const locale = await getLocale()

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Zap className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">{tDash('welcome')}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {tDash('noPharmacy')}
        </p>
      </div>
    )
  }

  const pharmacyId = pharmacyUser.pharmacy_id

  // Resolve market from pharmacy timezone
  const { data: pharmacy } = await supabase
    .from('pharmacies')
    .select('timezone')
    .eq('id', pharmacyId)
    .single()
  const tz = pharmacy?.timezone ?? ''
  const market = (tz.startsWith('America/') || tz.startsWith('US/')) ? 'us' : 'fr'

  // Fetch alerts and recommendations in parallel
  const [
    { data: alerts },
    { data: recommendations },
  ] = await Promise.all([
    supabase
      .from('price_alerts')
      .select('*, product:products(id, name, ean, brand, category)')
      .eq('pharmacy_id', pharmacyId)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('recommendations')
      .select('*')
      .eq('pharmacy_id', pharmacyId)
      .eq('status', 'active')
      // Hide snoozed recos until their window elapses
      .or(`snoozed_until.is.null,snoozed_until.lt.${new Date().toISOString()}`)
      .order('created_at', { ascending: false }),
  ])

  const allAlerts = (alerts ?? []) as PriceAlertWithProduct[]

  // Sort recommendations by severity (high → medium → low) since text ordering is alphabetical
  const severityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 }
  const allRecommendations = ((recommendations ?? []) as Recommendation[]).sort(
    (a, b) => (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3),
  )
  const pending = allAlerts.filter((a) => a.status === 'pending')
  const treated = allAlerts.filter((a) => a.status === 'sent' || a.status === 'read')
  const dismissed = allAlerts.filter((a) => a.status === 'dismissed')

  // Fetch full product data for suggestions — now includes stock + reorder
  // signals so the reco engine can factor in stock health.
  const productIds = [...new Set(pending.map(a => a.product_id))]
  const { data: products } = await supabase
    .from('products')
    .select('id, ean, our_price, cost_price, min_price, target_margin_pct, category, amazon_reviews_count, amazon_rating, demand_level, stock_quantity, reorder_point, supplier_lead_days, stock_synced_at')
    .in('id', productIds.length > 0 ? productIds : ['__none__'])

  // Also fetch avg daily sales so we can compute "days of stock remaining"
  // per product — fed directly into suggest-price for stock-aware logic.
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0]
  const salesBySku = new Map<string, number>()
  if (products && products.length > 0) {
    const skus = products.map((p) => p.ean).filter(Boolean) as string[]
    if (skus.length > 0) {
      const { data: salesRows } = await supabase
        .from('sales_data')
        .select('sku, qty_sold')
        .eq('pharmacy_id', pharmacyId)
        .gte('date', ninetyDaysAgo)
        .in('sku', skus)
      for (const row of salesRows ?? []) {
        salesBySku.set(row.sku, (salesBySku.get(row.sku) ?? 0) + row.qty_sold)
      }
    }
  }

  const productMap = new Map(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (products ?? []).map((p) => {
      const totalSold = salesBySku.get(p.ean) ?? 0
      const avgDailySales = totalSold / 90
      return [p.id, { ...p, avg_daily_sales: avgDailySales } as any] as const
    }),
  )

  const pendingWithSuggestions = await computeSuggestions(pending, productMap, market)

  // Count recommendations by category
  const categoryCounts: Record<string, number> = {
    pricing: 0, stock: 0, trends: 0, seasonality: 0, margin: 0,
  }
  for (const r of allRecommendations) {
    if (categoryCounts[r.category] !== undefined) {
      categoryCounts[r.category]++
    }
  }

  const highCount = pending.filter(a => a.severity === 'high').length
  const totalActive = allRecommendations.length + pending.length

  // Serialize for client component
  const serializedAlerts = pendingWithSuggestions.map(a => ({
    ...a,
    severity_label: tSev(a.severity),
    type_label: tType(a.type),
  }))

  return (
    <ActionsClient
      alerts={serializedAlerts}
      recommendations={allRecommendations}
      treated={treated}
      dismissed={dismissed}
      categoryCounts={categoryCounts}
      pendingCount={pending.length}
      highCount={highCount}
      totalActive={totalActive}
      locale={locale}
    />
  )
}
