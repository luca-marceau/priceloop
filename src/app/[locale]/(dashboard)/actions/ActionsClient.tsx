'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Zap, Bell, CheckCircle2, XCircle, TrendingDown, TrendingUp,
  ShieldAlert, UserPlus, PackageX, Package, Calendar, BarChart3,
  ChevronDown, ChevronUp,
} from 'lucide-react'
import { formatPct } from '@/lib/utils'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import { useTranslations } from 'next-intl'
import type { PriceAlertWithProduct, Recommendation, PriceSuggestion } from '@/types'
import { RepricingAction } from '@/components/actions/RepricingAction'
import { StockAction } from '@/components/actions/StockAction'

// ─── Types ──────────────────────────────────────────────────────────────────

interface AlertWithMeta extends PriceAlertWithProduct {
  suggestion?: PriceSuggestion
  severity_label: string
  type_label: string
}

interface Props {
  alerts: AlertWithMeta[]
  recommendations: Recommendation[]
  treated: PriceAlertWithProduct[]
  dismissed: PriceAlertWithProduct[]
  categoryCounts: Record<string, number>
  pendingCount: number
  highCount: number
  totalActive: number
  locale: string
}

// ─── Category config ────────────────────────────────────────────────────────

const CATEGORIES = ['all', 'pricing', 'stock', 'trends', 'seasonality', 'margin'] as const
type Category = typeof CATEGORIES[number]

const categoryIcons: Record<string, typeof Zap> = {
  all: Zap,
  pricing: TrendingDown,
  stock: Package,
  trends: TrendingUp,
  seasonality: Calendar,
  margin: ShieldAlert,
}

const categoryColors: Record<string, string> = {
  all: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  pricing: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  stock: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  trends: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  seasonality: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
  margin: 'text-red-400 bg-red-500/10 border-red-500/20',
}

const severityStyles: Record<string, { dot: string; bg: string }> = {
  high: { dot: 'bg-red-400', bg: 'bg-red-500/10 text-red-400 border-red-500/20' },
  medium: { dot: 'bg-amber-400', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  low: { dot: 'bg-slate-400', bg: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
}

const typeIcons: Record<string, typeof TrendingDown> = {
  price_drop: TrendingDown,
  price_increase: TrendingUp,
  out_of_stock: PackageX,
  new_competitor: UserPlus,
  margin_threat: ShieldAlert,
}

// ─── Recommendation Card ────────────────────────────────────────────────────

function RecommendationCard({
  rec,
  locale,
}: {
  rec: Recommendation
  locale: string
}) {
  const t = useTranslations('actions')
  const tSev = useTranslations('severity')
  const sev = severityStyles[rec.severity] ?? severityStyles.low
  const CatIcon = categoryIcons[rec.category] ?? Zap
  const catColor = categoryColors[rec.category] ?? categoryColors.all
  const fmt = (v: number) => formatCurrency(v, locale)

  const data = rec.data as Record<string, number | string | undefined>

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-white/20 hover:bg-white/[0.05]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          {/* Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${sev.bg}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} />
              {tSev(rec.severity)}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${catColor}`}>
              <CatIcon className="h-3 w-3" />
              {t(`categories.${rec.category}`)}
            </span>
          </div>

          {/* Title + message */}
          <p className="text-sm font-semibold text-white">{rec.title}</p>
          <p className="text-sm text-slate-400">{rec.message}</p>

          {/* Data context */}
          {(data.our_price || data.competitor_price || data.stock_quantity !== undefined) && (
            <div className="flex flex-wrap gap-3 pt-1">
              {data.our_price && (
                <span className="text-xs text-slate-500">
                  {t('recCard.price')} <span className="font-medium text-white">{fmt(data.our_price as number)}</span>
                </span>
              )}
              {data.competitor_price && (
                <span className="text-xs text-slate-500">
                  {t('recCard.competitor')} <span className="font-medium text-white">{fmt(data.competitor_price as number)}</span>
                </span>
              )}
              {data.price_diff_pct && (
                <span className={`text-xs font-semibold ${(data.price_diff_pct as number) > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {formatPct(data.price_diff_pct as number)}
                </span>
              )}
              {data.current_margin_pct !== undefined && (
                <span className="text-xs text-slate-500">
                  {t('recCard.margin')} <span className="font-medium text-white">{(data.current_margin_pct as number).toFixed(1)}%</span>
                </span>
              )}
            </div>
          )}

          {/* Action label — context hint, kept for all categories */}
          {rec.action_label && (
            <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-1.5">
              <p className="text-xs font-medium text-blue-400">{rec.action_label}</p>
            </div>
          )}

          {/* Actionable buttons for stock/trends/seasonality/margin categories
              (pricing is handled by RepricingAction on the alert side). */}
          {rec.category !== 'pricing' && (
            <div className="pt-1">
              <StockAction
                recommendationId={rec.id}
                snoozedUntilISO={(rec as Recommendation & { snoozed_until?: string | null }).snoozed_until ?? null}
              />
            </div>
          )}

          <p className="text-xs text-slate-600">{formatLocalDate(rec.created_at, locale)}</p>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function ActionsClient({
  alerts,
  recommendations,
  treated,
  dismissed,
  categoryCounts,
  pendingCount,
  highCount,
  totalActive,
  locale,
}: Props) {
  const t = useTranslations('actions')
  const tSev = useTranslations('severity')
  const [activeCategory, setActiveCategory] = useState<Category>('all')
  const [showTreated, setShowTreated] = useState(false)
  const [showDismissed, setShowDismissed] = useState(false)

  const fmt = (v: number) => formatCurrency(v, locale)
  const fmtDate = (d: string) => formatLocalDate(d, locale)

  // Map alerts to pseudo-category 'pricing' for filtering
  const alertCategory = (alert: AlertWithMeta): string => {
    if (alert.type === 'out_of_stock') return 'stock'
    if (alert.type === 'margin_threat') return 'margin'
    return 'pricing'
  }

  // Filter by category
  const filteredAlerts = activeCategory === 'all'
    ? alerts
    : alerts.filter(a => alertCategory(a) === activeCategory)

  const filteredRecommendations = activeCategory === 'all'
    ? recommendations
    : recommendations.filter(r => r.category === activeCategory)

  // Category counts including alerts
  const allCounts: Record<string, number> = { ...categoryCounts }
  for (const a of alerts) {
    const cat = alertCategory(a)
    allCounts[cat] = (allCounts[cat] ?? 0) + 1
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
          <p className="text-sm text-slate-500">
            {t('totalRecommendations', { count: totalActive })}
            {highCount > 0 && <span className="text-red-400"> {t('urgentCount', { count: highCount })}</span>}
          </p>
        </div>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs font-medium text-slate-500">{t('tabs.pending')}</p>
          <p className="mt-1 text-2xl font-bold text-blue-400">{pendingCount}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs font-medium text-slate-500">{t('tabs.urgent')}</p>
          <p className="mt-1 text-2xl font-bold text-red-400">{highCount}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs font-medium text-slate-500">{t('tabs.treated')}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">{treated.length}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs font-medium text-slate-500">{t('tabs.dismissed')}</p>
          <p className="mt-1 text-2xl font-bold text-slate-400">{dismissed.length}</p>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const Icon = categoryIcons[cat]
          const count = cat === 'all' ? totalActive : (allCounts[cat] ?? 0)
          const isActive = activeCategory === cat

          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-all ${
                isActive
                  ? 'border-blue-500/30 bg-blue-500/10 text-blue-400'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t(`categories.${cat}`)}
              {count > 0 && (
                <span className={`rounded-full px-1.5 py-0.5 text-xs ${
                  isActive ? 'bg-blue-500/20 text-blue-300' : 'bg-white/10 text-slate-500'
                }`}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Category description */}
      {activeCategory !== 'all' && (
        <p className="text-xs text-slate-500">{t(`categoryDescriptions.${activeCategory}`)}</p>
      )}

      {/* Recommendations feed */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 && filteredRecommendations.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-12">
            <CheckCircle2 className="mb-3 h-10 w-10 text-emerald-500/50" />
            <p className="text-sm font-medium text-white">
              {activeCategory === 'all' ? t('noAlerts') : t('noRecommendations')}
            </p>
            <p className="mt-1 text-xs text-slate-500">{t('allGood')}</p>
          </div>
        ) : (
          <>
            {/* Price alerts with repricing suggestions */}
            {filteredAlerts.map((alert) => {
              const sev = severityStyles[alert.severity] ?? severityStyles.low
              const TypeIcon = typeIcons[alert.type] ?? Bell

              return (
                <div
                  key={`alert-${alert.id}`}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-white/20 hover:bg-white/[0.05]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${sev.bg}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} />
                          {alert.severity_label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-xs font-medium text-slate-300">
                          <TypeIcon className="h-3 w-3" />
                          {alert.type_label}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-white">{alert.product?.name ?? alert.title}</p>
                      <p className="text-sm text-slate-400">{alert.message}</p>
                      <p className="text-xs text-slate-600">{fmtDate(alert.created_at)}</p>
                    </div>
                    <div className="shrink-0 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3 text-right">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">{t('yourPrice')}</p>
                      <p className="text-lg font-bold text-white">{fmt(alert.our_price)}</p>
                      <div className="my-2 h-px bg-white/10" />
                      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">{alert.competitor_name}</p>
                      <p className="text-lg font-bold text-white">{fmt(alert.competitor_price)}</p>
                      <p className={`mt-1 text-sm font-bold ${alert.price_diff_pct < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                        {formatPct(alert.price_diff_pct)}
                      </p>
                    </div>
                  </div>
                  {alert.suggestion && (
                    <RepricingAction
                      alertId={alert.id}
                      productId={alert.product_id}
                      currentPrice={alert.our_price}
                      suggestion={alert.suggestion}
                    />
                  )}
                </div>
              )
            })}

            {/* Recommendations */}
            {filteredRecommendations.map((rec) => (
              <RecommendationCard key={`rec-${rec.id}`} rec={rec} locale={locale} />
            ))}
          </>
        )}
      </div>

      {/* Treated section (collapsible) */}
      {treated.length > 0 && (
        <div>
          <button
            onClick={() => setShowTreated(!showTreated)}
            className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"
          >
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            {t('tabs.treated')}
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-400">
              {treated.length}
            </span>
            {showTreated ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
          </button>
          {showTreated && (
            <div className="space-y-2">
              {treated.slice(0, 10).map((alert) => {
                const sev = severityStyles[alert.severity] ?? severityStyles.low
                return (
                  <div key={alert.id} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className={`h-2 w-2 rounded-full ${sev.dot}`} />
                      <span className="text-sm text-slate-300">{alert.product?.name ?? alert.title}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-xs text-slate-500">{fmtDate(alert.created_at)}</span>
                      <span className={`text-sm font-semibold ${alert.price_diff_pct < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                        {formatPct(alert.price_diff_pct)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Dismissed section (collapsible) */}
      {dismissed.length > 0 && (
        <div>
          <button
            onClick={() => setShowDismissed(!showDismissed)}
            className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"
          >
            <XCircle className="h-5 w-5 text-slate-500" />
            {t('tabs.dismissed')}
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-400">
              {dismissed.length}
            </span>
            {showDismissed ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
          </button>
          {showDismissed && (
            <div className="space-y-2">
              {dismissed.slice(0, 5).map((alert) => (
                <div key={alert.id} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.01] px-4 py-3 opacity-60">
                  <span className="text-sm text-slate-400">{alert.product?.name ?? alert.title}</span>
                  <span className="text-xs text-slate-600">{fmtDate(alert.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
