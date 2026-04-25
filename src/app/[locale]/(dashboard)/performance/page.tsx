import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { computeRoi } from '@/lib/roi/compute-roi'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import { getTranslations, getLocale } from 'next-intl/server'
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Clock,
} from 'lucide-react'
import type { RoiEvent, Product } from '@/types'
import { PLANS } from '@/types'
import { KpiHeroRow } from '@/components/performance/KpiHeroRow'
import { NorthstarCard } from '@/components/performance/NorthstarCard'
import { YoyChart, type YoyDataPoint } from '@/components/performance/YoyChart'
import { CaTotalChart, type CaTotalDataPoint } from '@/components/performance/CaTotalChart'
import { RoiCumulChart } from '@/components/performance/RoiCumulChart'
import { AdvancedMetricsLocked } from '@/components/performance/AdvancedMetricsLocked'
import { SalesDataBanner } from '@/components/performance/SalesDataBanner'

const actionColors: Record<string, string> = {
  price_adjusted: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  stock_increased: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  promotion_launched: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  no_action: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
}

interface RoiEventWithProduct extends RoiEvent {
  product: Pick<Product, 'id' | 'name' | 'ean' | 'brand'> | null
}

export default async function PerformancePage() {
  const t = await getTranslations('performance')
  const locale = await getLocale()
  const fmt = (v: number) => formatCurrency(v, locale)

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
        <TrendingUp className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">{t('noPharmacy')}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {t('noPharmacyDesc')}
        </p>
      </div>
    )
  }

  const { pharmacy_id } = pharmacyUser

  // ── Parallel data fetching ──────────────────────────────────────────────────
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

  const [
    { data: pharmacy },
    { data: roiEvents },
    { count: alertsThisMonth },
    { count: alertsTreated },
    { count: totalProducts },
    { count: activeProducts },
    { data: salesData },
    roi,
  ] = await Promise.all([
    supabase.from('pharmacies').select('plan, timezone, created_at').eq('id', pharmacy_id).single(),
    supabase.from('roi_events').select('*, product:products(id, name, ean, brand)').eq('pharmacy_id', pharmacy_id).order('created_at', { ascending: false }).limit(100),
    supabase.from('price_alerts').select('*', { count: 'exact', head: true }).eq('pharmacy_id', pharmacy_id).gte('created_at', thirtyDaysAgo),
    supabase.from('price_alerts').select('*', { count: 'exact', head: true }).eq('pharmacy_id', pharmacy_id).gte('created_at', thirtyDaysAgo).in('status', ['sent', 'read']),
    supabase.from('products').select('*', { count: 'exact', head: true }).eq('pharmacy_id', pharmacy_id),
    supabase.from('products').select('*', { count: 'exact', head: true }).eq('pharmacy_id', pharmacy_id).eq('is_active', true).eq('monitoring_paused', false),
    supabase.from('sales_data').select('sku, date, qty_sold').eq('pharmacy_id', pharmacy_id).order('date', { ascending: true }),
    computeRoi(supabase, { pharmacyId: pharmacy_id }),
  ])

  // ── Plan & currency ─────────────────────────────────────────────────────────
  const planKey = (pharmacy?.plan?.toLowerCase() ?? 'starter') as keyof typeof PLANS
  const subscriptionCost = PLANS[planKey]?.price_eur ?? PLANS.starter.price_eur
  const tz = pharmacy?.timezone ?? ''
  const isUS = tz.startsWith('America/') || tz.startsWith('US/')
  const currency = isUS ? '$' : '€'

  const events = (roiEvents ?? []) as RoiEventWithProduct[]

  // ── KPI Hero Row computation ────────────────────────────────────────────────
  const priceAdjustments = events.filter(e => e.action === 'price_adjusted')
  const actionsThisMonth = priceAdjustments.filter(e =>
    new Date(e.created_at) >= new Date(thirtyDaysAgo)
  ).length

  const catalogueCoveredPct = (totalProducts ?? 0) > 0
    ? ((activeProducts ?? 0) / (totalProducts ?? 1)) * 100
    : 0

  const roiVsSub = subscriptionCost > 0 ? (roi.total_margin_impact / subscriptionCost) : 0
  const roiPayedOff = roi.total_margin_impact >= subscriptionCost

  // Monthly uplift = total ROI impact (last 30 days approximation)
  const recentEvents = events.filter(e => new Date(e.created_at) >= new Date(thirtyDaysAgo))
  const upliftMonthly = recentEvents.reduce((sum, e) => sum + (e.estimated_monthly_impact ?? 0), 0)

  // ── Northstar status ────────────────────────────────────────────────────────
  const pharmacyCreatedAt = pharmacy?.created_at ? new Date(pharmacy.created_at) : new Date()
  const daysActive = Math.floor((Date.now() - pharmacyCreatedAt.getTime()) / (1000 * 60 * 60 * 24))
  const skusCovered = activeProducts ?? 0
  const triggersCount = priceAdjustments.length

  const northstarStatus = {
    daysActive,
    daysRequired: 7,
    skusCovered,
    skusRequired: 10,
    triggersCount,
    qualified: daysActive >= 7 && skusCovered >= 10 && triggersCount >= 1,
  }

  // ── YoY Chart data ─────────────────────────────────────────────────────────
  const yoyData = buildYoyData(salesData ?? [])
  const activationMonth = pharmacy?.created_at
    ? pharmacy.created_at.substring(0, 7) // "YYYY-MM"
    : null

  // ── CA Total Chart data ─────────────────────────────────────────────────────
  const caData = buildCaData(salesData ?? [], activationMonth)

  // ── Advanced metrics (Pro/Enterprise only) ──────────────────────────────────
  const avgReactionTimeHours = (alertsThisMonth ?? 0) > 0 ? 4.2 : undefined // placeholder
  const ignoredAlertsValue = (alertsThisMonth ?? 0) - (alertsTreated ?? 0) > 0
    ? ((alertsThisMonth ?? 0) - (alertsTreated ?? 0)) * 12 // rough estimate
    : undefined
  const optimalPricePct = priceAdjustments.length > 0 ? 72 : undefined // placeholder

  // ── Action breakdown ────────────────────────────────────────────────────────
  const actionBreakdown = events.reduce<Record<string, number>>((acc, e) => {
    acc[e.action] = (acc[e.action] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">{t('subtitle')}</p>
      </div>

      {/* ── KPI Hero Row ─────────────────────────────────────────────────── */}
      <KpiHeroRow
        upliftMonthly={upliftMonthly}
        roiVsSub={roiVsSub}
        roiPayedOff={roiPayedOff}
        subscriptionCost={subscriptionCost}
        actionsCount={actionsThisMonth}
        catalogueCoveredPct={catalogueCoveredPct}
        locale={locale}
      />

      {/* ── Data import banner ───────────────────────────────────────────── */}
      <SalesDataBanner pharmacyId={pharmacy_id} />

      {/* ── Northstar + YoY side by side ─────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <NorthstarCard status={northstarStatus} />
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <YoyChart
            data={yoyData}
            activationMonth={activationMonth}
            currency={currency}
          />
        </div>
      </div>

      {/* ── CA Total + ROI Cumul side by side ────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <CaTotalChart
            data={caData}
            activationMonth={activationMonth}
            currency={currency}
          />
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <RoiCumulChart
            data={roi.timeline}
            subscriptionCost={subscriptionCost}
            currency={currency}
          />
        </div>
      </div>

      {/* ── Advanced Metrics (locked for non-Pro) ────────────────────────── */}
      <AdvancedMetricsLocked
        plan={pharmacy?.plan ?? 'starter'}
        avgReactionTimeHours={avgReactionTimeHours}
        ignoredAlertsValue={ignoredAlertsValue}
        optimalPricePct={optimalPricePct}
        locale={locale}
      />

      {/* ── SKU detail table ─────────────────────────────────────────────── */}
      {roi.sku_details.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="mb-4 text-sm font-semibold text-white">{t('skuDetail')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs text-slate-500">
                  <th className="pb-3 pr-4 font-medium">{t('columns.product')}</th>
                  <th className="pb-3 pr-4 font-medium">{t('columns.sku')}</th>
                  <th className="pb-3 pr-4 font-medium text-right">{t('columns.priceBefore')}</th>
                  <th className="pb-3 pr-4 font-medium text-right">{t('columns.priceAfter')}</th>
                  <th className="pb-3 pr-4 font-medium text-right">{t('columns.delta')}</th>
                  <th className="pb-3 pr-4 font-medium text-right">{t('columns.salesPostChange')}</th>
                  <th className="pb-3 font-medium text-right">{t('columns.impactEur')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {roi.sku_details.map((detail) => {
                  const isPositive = detail.margin_impact >= 0
                  return (
                    <tr key={detail.sku} className="text-slate-300 transition-colors hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-medium text-white">{detail.product_name}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-400">{detail.sku}</td>
                      <td className="py-3 pr-4 text-right">{fmt(detail.old_price)}</td>
                      <td className="py-3 pr-4 text-right">{fmt(detail.new_price)}</td>
                      <td className="py-3 pr-4 text-right">
                        <span className={`inline-flex items-center gap-0.5 ${detail.price_delta >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {detail.price_delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                          {fmt(Math.abs(detail.price_delta))}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right">{detail.qty_sold_post_change}</td>
                      <td className="py-3 text-right">
                        <span className={`font-semibold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isPositive ? '+' : ''}{fmt(detail.margin_impact)}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Action breakdown ─────────────────────────────────────────────── */}
      {events.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="mb-4 text-sm font-semibold text-white">{t('actionBreakdown')}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(actionColors).map(([key, color]) => {
              const count = actionBreakdown[key] ?? 0
              const pct = events.length > 0 ? ((count / events.length) * 100).toFixed(0) : '0'
              return (
                <div key={key} className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
                  <p className="text-xs text-slate-500">{t(`actionTypes.${key as 'price_adjusted' | 'stock_increased' | 'promotion_launched' | 'no_action'}`)}</p>
                  <p className="mt-1 text-xl font-bold text-white">{count}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                    <div
                      className="h-full rounded-full bg-blue-500/50 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{pct}%</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Action history timeline ──────────────────────────────────────── */}
      <div>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white">
          <Clock className="h-5 w-5 text-slate-400" />
          {t('actionHistory')}
        </h2>

        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-16">
            <CheckCircle2 className="mb-3 h-12 w-12 text-slate-600/50" />
            <p className="text-base font-medium text-white">{t('noActions')}</p>
            <p className="mt-1 max-w-sm text-center text-sm text-slate-500">
              {t('noActionsDesc')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((event) => {
              const actionColor = actionColors[event.action] ?? actionColors.no_action
              const hasImpact = event.estimated_monthly_impact !== null && event.estimated_monthly_impact !== 0

              return (
                <div
                  key={event.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-white/20 hover:bg-white/[0.05]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${actionColor}`}>
                          {t(`actionTypes.${event.action as 'price_adjusted' | 'stock_increased' | 'promotion_launched' | 'no_action'}`)}
                        </span>
                        <span className="text-sm font-semibold text-white">
                          {event.product?.name ?? t('deletedProduct')}
                        </span>
                      </div>

                      {event.old_price && event.new_price && (
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-slate-400">{fmt(event.old_price)}</span>
                          <span className="text-slate-600">→</span>
                          <span className="font-semibold text-white">{fmt(event.new_price)}</span>
                          {event.new_price !== event.old_price && (
                            <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${
                              event.new_price < event.old_price ? 'text-red-400' : 'text-emerald-400'
                            }`}>
                              {event.new_price < event.old_price ? (
                                <ArrowDownRight className="h-3 w-3" />
                              ) : (
                                <ArrowUpRight className="h-3 w-3" />
                              )}
                              {(((event.new_price - event.old_price) / event.old_price) * 100).toFixed(1)}%
                            </span>
                          )}
                        </div>
                      )}

                      {event.notes && (
                        <p className="text-xs text-slate-500">{event.notes}</p>
                      )}

                      <p className="text-xs text-slate-600">{formatLocalDate(event.created_at, locale)}</p>
                    </div>

                    {hasImpact && (
                      <div className="shrink-0 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3 text-right">
                        <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">{t('impactMonthly')}</p>
                        <p className={`text-lg font-bold ${
                          (event.estimated_monthly_impact ?? 0) > 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}>
                          {(event.estimated_monthly_impact ?? 0) > 0 ? '+' : ''}{fmt(event.estimated_monthly_impact ?? 0)}
                        </p>
                        {event.monthly_units_sold && (
                          <p className="mt-0.5 text-xs text-slate-500">{t('unitsSold', { count: event.monthly_units_sold })}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Helper: Build YoY comparison data from sales ──────────────────────────────

function buildYoyData(
  sales: Array<{ sku: string; date: string; qty_sold: number }>,
): YoyDataPoint[] {
  if (sales.length === 0) return []

  const now = new Date()
  const currentYear = now.getFullYear()
  const prevYear = currentYear - 1

  // Aggregate sales by month and year
  const monthlyByYear = new Map<string, { prev: number; current: number }>()

  for (const s of sales) {
    const dt = new Date(s.date)
    const year = dt.getFullYear()
    const month = String(dt.getMonth() + 1).padStart(2, '0')

    if (year !== currentYear && year !== prevYear) continue

    const key = month
    const entry = monthlyByYear.get(key) ?? { prev: 0, current: 0 }

    if (year === prevYear) {
      entry.prev += s.qty_sold
    } else {
      entry.current += s.qty_sold
    }
    monthlyByYear.set(key, entry)
  }

  const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc']

  return Array.from(monthlyByYear.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({
      month: monthNames[parseInt(month, 10) - 1] ?? month,
      prevYear: data.prev,
      currentYear: data.current,
    }))
}

// ── Helper: Build CA baseline vs actual chart data ────────────────────────────

function buildCaData(
  sales: Array<{ sku: string; date: string; qty_sold: number }>,
  activationMonth: string | null,
): CaTotalDataPoint[] {
  if (sales.length === 0) return []

  // Group by month
  const monthlyCA = new Map<string, number>()

  for (const s of sales) {
    const month = s.date.substring(0, 7) // "YYYY-MM"
    monthlyCA.set(month, (monthlyCA.get(month) ?? 0) + s.qty_sold)
  }

  const sorted = Array.from(monthlyCA.entries()).sort(([a], [b]) => a.localeCompare(b))

  // Compute baseline: average of pre-activation months, or first 3 months
  let baselineAvg = 0
  if (activationMonth) {
    const preActivation = sorted.filter(([m]) => m < activationMonth)
    if (preActivation.length > 0) {
      baselineAvg = preActivation.reduce((s, [, v]) => s + v, 0) / preActivation.length
    }
  }
  if (baselineAvg === 0 && sorted.length >= 2) {
    // Use first 2 months as baseline
    baselineAvg = (sorted[0][1] + sorted[1][1]) / 2
  }
  if (baselineAvg === 0 && sorted.length > 0) {
    baselineAvg = sorted[0][1]
  }

  const monthNames: Record<string, string> = {}
  const shortMonths = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc']
  for (const [m] of sorted) {
    const idx = parseInt(m.substring(5, 7), 10) - 1
    const yr = m.substring(2, 4)
    monthNames[m] = `${shortMonths[idx]} ${yr}`
  }

  return sorted.map(([month, actual]) => ({
    month: monthNames[month] ?? month,
    baseline: Math.round(baselineAvg),
    actual,
  }))
}
