import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  LayoutDashboard, Bell, Package, TrendingUp, Zap, ArrowRight, Activity,
} from 'lucide-react'
import { formatPct, getGapColor } from '@/lib/utils'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import { getTranslations, getLocale } from 'next-intl/server'
import type { PriceAlertWithProduct, CompetitorPrice } from '@/types'
import SetupPromptCards from '@/components/dashboard/SetupPromptCards'
import { RevenueChart } from '@/components/dashboard/RevenueChart'
import { MarketPulse, type PriceMovement } from '@/components/dashboard/MarketPulse'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const t = await getTranslations('dashboard')
  const tSev = await getTranslations('severity')
  const locale = await getLocale()

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <LayoutDashboard className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">{t('welcome')}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {t('noPharmacy')}
        </p>
      </div>
    )
  }

  const { pharmacy_id } = pharmacyUser

  // Fetch pharmacy setup status + timezone
  const { data: pharmacy } = await supabase
    .from('pharmacies')
    .select('sap_connected, products_imported, timezone')
    .eq('id', pharmacy_id)
    .single()

  const sapConnected = pharmacy?.sap_connected ?? false
  const productsImported = pharmacy?.products_imported ?? false
  const tz = pharmacy?.timezone ?? ''
  const isUS = tz.startsWith('America/') || tz.startsWith('US/')
  const currency = isUS ? '$' : '€'

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  // First get product IDs for price movement queries
  const { data: allProductsRaw } = await supabase
    .from('products')
    .select('id, name, our_price')
    .eq('pharmacy_id', pharmacy_id)

  const productIds = (allProductsRaw ?? []).map(p => p.id)
  const productMap = new Map((allProductsRaw ?? []).map(p => [p.id, p]))

  const [
    { data: todayAlerts },
    { count: totalProducts },
    { count: activeProducts },
    { count: pendingAlerts },
    { count: alertsThisWeek },
    { data: recentRoi },
    { data: salesData },
    { data: roiEvents },
    { data: recentCompPrices },
  ] = await Promise.all([
    supabase
      .from('price_alerts')
      .select('*, product:products(id, name, ean, brand, category)')
      .eq('pharmacy_id', pharmacy_id)
      .gte('created_at', today.toISOString())
      .order('severity', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id),
    supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id)
      .eq('is_active', true),
    supabase
      .from('price_alerts')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id)
      .eq('status', 'pending'),
    supabase
      .from('price_alerts')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id)
      .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
    supabase
      .from('roi_events')
      .select('estimated_monthly_impact')
      .eq('pharmacy_id', pharmacy_id)
      .gte('created_at', thirtyDaysAgo),
    // Sales data for revenue chart (90 days)
    supabase
      .from('sales_data')
      .select('sku, date, qty_sold')
      .eq('pharmacy_id', pharmacy_id)
      .gte('date', ninetyDaysAgo.split('T')[0])
      .order('date', { ascending: true }),
    // Repricing events for revenue comparison (90 days)
    supabase
      .from('roi_events')
      .select('product_id, old_price, new_price, created_at, product:products(ean, our_price)')
      .eq('pharmacy_id', pharmacy_id)
      .eq('action', 'price_adjusted')
      .not('old_price', 'is', null)
      .not('new_price', 'is', null)
      .gte('created_at', ninetyDaysAgo)
      .order('created_at', { ascending: true }),
    // Recent competitor prices for market pulse (7 days)
    productIds.length > 0
      ? supabase
          .from('competitor_prices')
          .select('product_id, competitor_name, price, scraped_at')
          .in('product_id', productIds)
          .gte('scraped_at', sevenDaysAgo)
          .order('scraped_at', { ascending: false })
          .limit(500)
      : Promise.resolve({ data: [] as CompetitorPrice[] }),
  ])

  const alerts = (todayAlerts ?? []) as PriceAlertWithProduct[]
  const urgentCount = alerts.filter(a => a.severity === 'high').length
  const monthlyImpact = (recentRoi ?? []).reduce((sum, e) => sum + (e.estimated_monthly_impact ?? 0), 0)
  const fmt = (v: number) => formatCurrency(v, locale)

  // ── Build revenue chart data ──────────────────────────────────────────────
  const revenueData = buildRevenueChartData(salesData ?? [], roiEvents ?? [])

  // ── Build market pulse data (recent price movements) ──────────────────────
  const priceMovements = buildPriceMovements(recentCompPrices ?? [], productMap)

  const severityConfig: Record<string, { label: string; dot: string; bg: string }> = {
    high: { label: tSev('high'), dot: 'bg-red-400', bg: 'bg-red-500/10 text-red-400 border-red-500/20' },
    medium: { label: tSev('medium'), dot: 'bg-amber-400', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    low: { label: tSev('low'), dot: 'bg-slate-400', bg: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
  }

  const stats = [
    {
      label: t('productsMonitored'),
      value: `${activeProducts ?? 0}`,
      subtext: `${totalProducts ?? 0} total`,
      icon: Package,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
      href: '/catalogue',
    },
    {
      label: t('pendingActions'),
      value: `${pendingAlerts ?? 0}`,
      subtext: urgentCount > 0 ? t('urgentCount', { count: urgentCount }) : t('noUrgent'),
      icon: Zap,
      color: (pendingAlerts ?? 0) > 0 ? 'text-amber-400' : 'text-emerald-400',
      iconBg: (pendingAlerts ?? 0) > 0 ? 'bg-amber-500/10' : 'bg-emerald-500/10',
      href: '/actions',
    },
    {
      label: t('alertsThisWeek'),
      value: `${alertsThisWeek ?? 0}`,
      subtext: `${alerts.length} ${t('today')}`,
      icon: Bell,
      color: 'text-violet-400',
      iconBg: 'bg-violet-500/10',
      href: '/veille',
    },
    {
      label: t('monthlyImpact'),
      value: fmt(monthlyImpact),
      subtext: monthlyImpact > 0 ? t('estimatedGains') : t('noData'),
      icon: TrendingUp,
      color: monthlyImpact > 0 ? 'text-emerald-400' : 'text-slate-400',
      iconBg: monthlyImpact > 0 ? 'bg-emerald-500/10' : 'bg-slate-500/10',
      href: '/performance',
    },
  ]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">{formatLocalDate(new Date().toISOString(), locale)}</p>
      </div>

      {/* Stat cards with "Voir plus" */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="group">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-white/20 hover:bg-white/[0.05]">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{stat.label}</p>
                <div className={`rounded-lg ${stat.iconBg} p-1.5`}>
                  <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
                </div>
              </div>
              <p className={`mt-1.5 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
              <div className="mt-1 flex items-center justify-between">
                <p className="text-[11px] text-slate-500">{stat.subtext}</p>
                <span className="flex items-center gap-0.5 text-[10px] font-medium text-slate-500 opacity-0 transition-opacity group-hover:opacity-100">
                  {t('seeMore')}
                  <ArrowRight className="h-2.5 w-2.5" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Setup prompts — only if action not yet done */}
      {(!sapConnected || !productsImported) && (
        <SetupPromptCards sapConnected={sapConnected} productsImported={productsImported} />
      )}

      {/* Revenue chart + Market Pulse + Alerts — 3 columns */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Revenue comparison chart */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 lg:col-span-3">
          <RevenueChart data={revenueData} currency={currency} />
        </div>

        {/* Today's alerts */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <Bell className="h-4 w-4 text-slate-400" />
              {t('alertsToday')}
              {alerts.length > 0 && (
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                  {alerts.length}
                </span>
              )}
            </h3>
            {alerts.length > 0 && (
              <Link href="/actions" className="flex items-center gap-0.5 text-[10px] font-medium text-blue-400 transition-colors hover:text-blue-300">
                {t('seeAll')}
                <ArrowRight className="h-2.5 w-2.5" />
              </Link>
            )}
          </div>

          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8">
              <Bell className="mb-2 h-8 w-8 text-slate-600/50" />
              <p className="text-xs font-medium text-white">{t('noAlertsToday')}</p>
              <p className="mt-0.5 text-[10px] text-slate-500">{t('allCompetitive')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {alerts.map((alert) => {
                const sev = severityConfig[alert.severity] ?? severityConfig.low
                return (
                  <div
                    key={alert.id}
                    className="rounded-lg border border-white/5 bg-white/[0.02] p-3 transition-colors hover:bg-white/[0.04]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${sev.bg}`}>
                            <span className={`h-1 w-1 rounded-full ${sev.dot}`} />
                            {sev.label}
                          </span>
                          <span className="truncate text-xs font-medium text-white">
                            {alert.product?.name ?? alert.title}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-slate-400">{alert.message}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold text-white">{fmt(alert.our_price)}</p>
                        <p className="text-[10px] text-slate-500">{alert.competitor_name}</p>
                        <p className={`text-xs font-bold ${getGapColor(alert.price_diff_pct)}`}>
                          {formatPct(alert.price_diff_pct)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Market Pulse — recent price movements */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-slate-400" />
            {t('marketPulse.title')}
            {priceMovements.length > 0 && (
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                {priceMovements.length}
              </span>
            )}
          </h3>
          <p className="text-[10px] text-slate-500">{t('marketPulse.subtitle')}</p>
        </div>
        <MarketPulse movements={priceMovements} currency={currency} />
      </div>
    </div>
  )
}

// ── Helper: build price movements from recent competitor prices ──────────────

function buildPriceMovements(
  prices: Array<{ product_id: string; competitor_name: string; price: number; scraped_at: string }>,
  productMap: Map<string, { id: string; name: string; our_price: number }>,
): PriceMovement[] {
  // Group by product_id + competitor_name, ordered by scraped_at DESC (already sorted)
  const groups = new Map<string, Array<{ price: number; scraped_at: string; product_id: string; competitor_name: string }>>()

  for (const p of prices) {
    const key = `${p.product_id}::${p.competitor_name}`
    const list = groups.get(key) ?? []
    list.push(p)
    groups.set(key, list)
  }

  const movements: PriceMovement[] = []

  for (const [, entries] of groups) {
    if (entries.length < 2) continue
    const latest = entries[0]
    const previous = entries[1]

    // Only show if price actually changed
    if (latest.price === previous.price) continue

    const product = productMap.get(latest.product_id)
    if (!product) continue

    const changePct = ((latest.price - previous.price) / previous.price) * 100

    movements.push({
      product_name: product.name,
      product_id: latest.product_id,
      competitor_name: latest.competitor_name,
      old_price: previous.price,
      new_price: latest.price,
      change_pct: changePct,
      our_price: product.our_price,
      scraped_at: latest.scraped_at,
    })
  }

  // Sort by most recent first, limit to 8
  movements.sort((a, b) => new Date(b.scraped_at).getTime() - new Date(a.scraped_at).getTime())
  return movements.slice(0, 8)
}

// ── Helper: build revenue chart data from sales + repricing events ───────────

interface SalesRow {
  sku: string
  date: string
  qty_sold: number
}

interface RoiEventRow {
  product_id: string
  old_price: number | null
  new_price: number | null
  created_at: string
  product: { ean: string; our_price: number } | { ean: string; our_price: number }[] | null
}

function buildRevenueChartData(
  sales: SalesRow[],
  events: RoiEventRow[],
): Array<{ date: string; base_revenue: number; optimized_revenue: number }> {
  if (sales.length === 0) return []

  const repricingMap = new Map<string, Array<{ date: string; old_price: number; new_price: number }>>()
  for (const ev of events) {
    if (!ev.old_price || !ev.new_price || !ev.product) continue
    const prod = Array.isArray(ev.product) ? ev.product[0] : ev.product
    if (!prod) continue
    const sku = prod.ean
    const list = repricingMap.get(sku) ?? []
    list.push({
      date: ev.created_at.split('T')[0],
      old_price: ev.old_price,
      new_price: ev.new_price,
    })
    repricingMap.set(sku, list)
  }

  for (const list of repricingMap.values()) {
    list.sort((a, b) => a.date.localeCompare(b.date))
  }

  const currentPriceMap = new Map<string, number>()
  for (const ev of events) {
    if (!ev.product) continue
    const prod = Array.isArray(ev.product) ? ev.product[0] : ev.product
    if (!prod) continue
    currentPriceMap.set(prod.ean, prod.our_price)
  }

  const dateMap = new Map<string, { base: number; optimized: number }>()

  for (const sale of sales) {
    const bucket = dateMap.get(sale.date) ?? { base: 0, optimized: 0 }
    const repricings = repricingMap.get(sale.sku)
    const currentPrice = currentPriceMap.get(sale.sku)

    if (repricings && repricings.length > 0) {
      const basePrice = repricings[0].old_price
      let optimizedPrice = repricings[0].old_price

      for (const rp of repricings) {
        if (rp.date <= sale.date) {
          optimizedPrice = rp.new_price
        }
      }

      bucket.base += basePrice * sale.qty_sold
      bucket.optimized += optimizedPrice * sale.qty_sold
    } else if (currentPrice) {
      bucket.base += currentPrice * sale.qty_sold
      bucket.optimized += currentPrice * sale.qty_sold
    } else {
      continue
    }

    dateMap.set(sale.date, bucket)
  }

  return Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({
      date,
      base_revenue: Math.round(val.base * 100) / 100,
      optimized_revenue: Math.round(val.optimized * 100) / 100,
    }))
}
