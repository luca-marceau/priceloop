import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { computeRoi } from '@/lib/roi/compute-roi'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import { getTranslations, getLocale } from 'next-intl/server'
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Activity,
  CheckCircle2,
  Clock,
  BarChart3,
  DollarSign,
  Upload,
  Copy,
  Plug,
  FileSpreadsheet,
} from 'lucide-react'
import type { RoiEvent, Product } from '@/types'
import { RoiChart } from './RoiChart'
import { CsvUploadForm } from './CsvUploadForm'
import { RoiExplainer } from './RoiExplainer'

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

  // Fetch ROI events with product data
  const { data: roiEvents } = await supabase
    .from('roi_events')
    .select('*, product:products(id, name, ean, brand)')
    .eq('pharmacy_id', pharmacy_id)
    .order('created_at', { ascending: false })
    .limit(100)

  const events = (roiEvents ?? []) as RoiEventWithProduct[]

  // Fetch alerts stats
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const { count: alertsThisMonth } = await supabase
    .from('price_alerts')
    .select('*', { count: 'exact', head: true })
    .eq('pharmacy_id', pharmacy_id)
    .gte('created_at', thirtyDaysAgo)

  const { count: alertsTreated } = await supabase
    .from('price_alerts')
    .select('*', { count: 'exact', head: true })
    .eq('pharmacy_id', pharmacy_id)
    .gte('created_at', thirtyDaysAgo)
    .in('status', ['sent', 'read'])

  // Check if we have sales data
  const { count: salesCount } = await supabase
    .from('sales_data')
    .select('*', { count: 'exact', head: true })
    .eq('pharmacy_id', pharmacy_id)

  const hasSalesData = (salesCount ?? 0) > 0

  // Compute ROI from real sales
  const roi = await computeRoi(supabase, { pharmacyId: pharmacy_id })

  // Compute KPIs
  const totalImpact = events.reduce((sum, e) => sum + (e.estimated_monthly_impact ?? 0), 0)
  const priceAdjustments = events.filter(e => e.action === 'price_adjusted')
  const avgPriceChange = priceAdjustments.length > 0
    ? priceAdjustments.reduce((sum, e) => {
        if (e.old_price && e.new_price) return sum + (e.new_price - e.old_price)
        return sum
      }, 0) / priceAdjustments.length
    : 0

  const actionsThisMonth = events.filter(e => {
    return new Date(e.created_at) >= new Date(thirtyDaysAgo) && e.action !== 'no_action'
  }).length

  const reactionRate = (alertsThisMonth ?? 0) > 0
    ? ((alertsTreated ?? 0) / (alertsThisMonth ?? 1)) * 100
    : 0

  const kpis = [
    {
      label: t('monthlyImpact'),
      value: fmt(totalImpact),
      subtext: totalImpact > 0 ? t('generatedGains') : t('noDataYet'),
      icon: TrendingUp,
      color: totalImpact > 0 ? 'text-emerald-400' : 'text-slate-400',
      iconBg: totalImpact > 0 ? 'bg-emerald-500/10' : 'bg-slate-500/10',
    },
    {
      label: t('actionsThisMonth'),
      value: actionsThisMonth.toString(),
      subtext: t('onAlerts', { count: alertsThisMonth ?? 0 }),
      icon: Activity,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: t('reactionRate'),
      value: `${reactionRate.toFixed(0)}%`,
      subtext: t('alertsTreated', { count: alertsTreated ?? 0 }),
      icon: Target,
      color: reactionRate >= 70 ? 'text-emerald-400' : reactionRate >= 40 ? 'text-amber-400' : 'text-red-400',
      iconBg: reactionRate >= 70 ? 'bg-emerald-500/10' : reactionRate >= 40 ? 'bg-amber-500/10' : 'bg-red-500/10',
    },
    {
      label: t('priceAdjustments'),
      value: priceAdjustments.length.toString(),
      subtext: avgPriceChange !== 0 ? t('avgVariation', { value: `${avgPriceChange > 0 ? '+' : ''}${avgPriceChange.toFixed(2)}` }) : t('noAdjustments'),
      icon: BarChart3,
      color: 'text-violet-400',
      iconBg: 'bg-violet-500/10',
    },
  ]

  // Group events by action type for breakdown
  const actionBreakdown = events.reduce<Record<string, number>>((acc, e) => {
    acc[e.action] = (acc[e.action] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">
          {t('subtitle')}
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
              <div className={`rounded-lg ${kpi.iconBg} p-2`}>
                <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
            </div>
            <p className={`mt-2 text-2xl font-bold ${kpi.color}`}>{kpi.value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{kpi.subtext}</p>
          </div>
        ))}
      </div>

      {/* ── ROI from real sales ──────────────────────────────────── */}
      {hasSalesData ? (
        <>
          {/* ROI KPIs */}
          <div>
            <h2 className="mb-4 text-lg font-semibold text-white">{t('roiTitle')}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">{t('roiTotal')}</p>
                  <div className={`rounded-lg ${roi.total_margin_impact >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'} p-2`}>
                    <DollarSign className={`h-4 w-4 ${roi.total_margin_impact >= 0 ? 'text-emerald-400' : 'text-red-400'}`} />
                  </div>
                </div>
                <p className={`mt-2 text-2xl font-bold ${roi.total_margin_impact >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {fmt(roi.total_margin_impact)}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">{t('avgGain')}</p>
                  <div className="rounded-lg bg-blue-500/10 p-2">
                    <TrendingUp className="h-4 w-4 text-blue-400" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-bold text-blue-400">{fmt(roi.avg_impact_per_repricing)}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">{t('trackedRepricings')}</p>
                  <div className="rounded-lg bg-violet-500/10 p-2">
                    <Activity className="h-4 w-4 text-violet-400" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-bold text-violet-400">{roi.repricing_count}</p>
              </div>
            </div>
          </div>

          {/* Timeline chart */}
          {roi.timeline.length > 1 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="mb-4 text-sm font-semibold text-white">{t('cumulativeImpact')}</h2>
              <RoiChart data={roi.timeline} />
            </div>
          )}

          {/* SKU detail table */}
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
        </>
      ) : (
        /* Empty state — no sales data yet */
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-16">
          <FileSpreadsheet className="mb-4 h-12 w-12 text-slate-600/50" />
          <h2 className="text-base font-semibold text-white">{t('connectSales')}</h2>
          <p className="mt-2 max-w-lg text-center text-sm text-slate-400">
            {t('connectSalesDesc')}
          </p>
        </div>
      )}

      {/* ROI explainer */}
      <RoiExplainer />

      {/* Data sources — always visible */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <div className="mb-3 flex items-center gap-2">
            <Upload className="h-4 w-4 text-blue-400" />
            <h3 className="text-sm font-semibold text-white">{t('csvImport')}</h3>
          </div>
          <p className="mb-3 text-xs text-slate-400">
            {t('csvImportDesc')}
          </p>
          <CsvUploadForm pharmacyId={pharmacy_id} />
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <div className="mb-3 flex items-center gap-2">
            <Plug className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">{t('apiEndpoint')}</h3>
          </div>
          <ApiKeyDisplay pharmacyId={pharmacy_id} />
        </div>
      </div>

      {/* Action breakdown */}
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

      {/* Events timeline */}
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

                      {/* Price change */}
                      {event.old_price && event.new_price && (
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-slate-400">{fmt(event.old_price)}</span>
                          <span className="text-slate-600">-&gt;</span>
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

                    {/* Impact */}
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

async function ApiKeyDisplay({ pharmacyId }: { pharmacyId: string }) {
  const t = await getTranslations('performance')
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-xs text-slate-500">{t('yourApiKey')}</p>
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2">
          <code className="flex-1 truncate font-mono text-xs text-slate-300">{pharmacyId}</code>
          <button
            type="button"
            className="text-slate-400 transition-colors hover:text-white"
            title={t('copyLabel')}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div>
        <p className="mb-1 text-xs text-slate-500">{t('endpoint')}</p>
        <code className="block rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 font-mono text-xs text-slate-300">
          POST /api/integrations/sales
        </code>
      </div>

      <div>
        <p className="mb-1 text-xs text-slate-500">{t('headers')}</p>
        <code className="block rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 font-mono text-xs text-slate-300">
          x-api-key: {'{votre_api_key}'}
        </code>
      </div>

      <div>
        <p className="mb-1 text-xs text-slate-500">{t('bodyJson')}</p>
        <pre className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 font-mono text-xs text-slate-300">
{`[{
  "sku": "3400930012345",
  "date": "2026-04-01",
  "qty_sold": 15,
  "channel": "web"
}]`}
        </pre>
      </div>
    </div>
  )
}
