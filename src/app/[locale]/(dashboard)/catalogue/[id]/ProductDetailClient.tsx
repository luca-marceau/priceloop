'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  ArrowLeft, TrendingUp, TrendingDown, Minus,
  ShoppingCart, Package, Star, BarChart3,
  ExternalLink, Clock,
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { formatPct } from '@/lib/utils'
import { formatCurrency } from '@/lib/locale-config'
import { useLocale, useTranslations } from 'next-intl'
import type { Product, CompetitorPrice } from '@/types'

// ─── Colors for competitors ────────────────────────────────────────────────

const COMPETITOR_COLORS = [
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#10b981', // emerald
  '#8b5cf6', // violet
  '#ef4444', // red
  '#06b6d4', // cyan
]

const OUR_PRICE_COLOR = '#22c55e' // green-500

// ─── Types ──────────────────────────────────────────────────────────────────

interface PriceHistoryData {
  product: {
    id: string
    name: string
    our_price: number
  }
  competitors: Array<{
    name: string
    latest_price: number
    data_points: number
  }>
  timeline: Array<Record<string, number | string>>
  period: number
}

interface Props {
  product: Product
  latestPrices: CompetitorPrice[]
}

// ─── Component ──────────────────────────────────────────────────────────────

export default function ProductDetailClient({ product, latestPrices }: Props) {
  const t = useTranslations('productDetail')
  const tc = useTranslations('common')
  const locale = useLocale()
  const fmt = (v: number) => formatCurrency(v, locale)

  const [period, setPeriod] = useState(30)
  const [historyData, setHistoryData] = useState<PriceHistoryData | null>(null)
  const [loading, setLoading] = useState(true)

  const periods = [
    { label: t('period7'), value: 7 },
    { label: t('period30'), value: 30 },
    { label: t('period90'), value: 90 },
  ]

  const fetchHistory = useCallback(async (days: number) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/products/${product.id}/price-history?period=${days}`)
      if (res.ok) {
        const json = await res.json()
        setHistoryData(json.data)
      }
    } catch (err) {
      console.error('Failed to fetch price history:', err)
    } finally {
      setLoading(false)
    }
  }, [product.id])

  useEffect(() => {
    fetchHistory(period)
  }, [period, fetchHistory])

  // Filter aberrant prices for the "best competitor" metric
  const relevantPrices = (() => {
    if (latestPrices.length < 3) return latestPrices
    const sorted = [...latestPrices].sort((a, b) => a.price - b.price)
    const median = sorted[Math.floor(sorted.length / 2)].price
    const filtered = latestPrices.filter(p => {
      const ratio = p.price / median
      return ratio >= 0.5 && ratio <= 2.0
    })
    return filtered.length > 0 ? filtered : latestPrices
  })()

  const cheapest = relevantPrices.length > 0
    ? relevantPrices.reduce((min, p) => p.price < min.price ? p : min, relevantPrices[0])
    : null

  const diffPct = cheapest
    ? ((product.our_price - cheapest.price) / cheapest.price) * 100
    : null

  const margin = product.cost_price
    ? ((product.our_price - product.cost_price) / product.our_price) * 100
    : null

  const dateLocale = locale === 'fr' ? 'fr-FR' : 'en-US'

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link
          href="/catalogue"
          className="mt-1 rounded-lg border border-white/10 bg-white/[0.03] p-2 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{product.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-500">
            {product.brand && <span>{product.brand}</span>}
            {product.category && <span>· {product.category}</span>}
            <span className="font-mono text-xs">EAN {product.ean}</span>
          </div>
        </div>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MetricCard
          label={tc('ourPrice')}
          value={fmt(product.our_price)}
          icon={Package}
          color="text-white"
          iconBg="bg-blue-500/10"
          iconColor="text-blue-400"
        />
        <MetricCard
          label={t('bestCompetitor')}
          value={cheapest ? fmt(cheapest.price) : '--'}
          subtext={cheapest?.competitor_name}
          icon={ShoppingCart}
          color={diffPct !== null && diffPct > 2 ? 'text-red-400' : diffPct !== null && diffPct < -2 ? 'text-emerald-400' : 'text-white'}
          iconBg={diffPct !== null && diffPct > 2 ? 'bg-red-500/10' : 'bg-emerald-500/10'}
          iconColor={diffPct !== null && diffPct > 2 ? 'text-red-400' : 'text-emerald-400'}
        />
        <MetricCard
          label={t('gap')}
          value={diffPct !== null ? formatPct(diffPct) : '--'}
          icon={diffPct !== null && diffPct > 0 ? TrendingUp : diffPct !== null && diffPct < 0 ? TrendingDown : Minus}
          color={diffPct !== null && diffPct > 2 ? 'text-red-400' : diffPct !== null && diffPct < -2 ? 'text-emerald-400' : 'text-slate-400'}
          iconBg="bg-violet-500/10"
          iconColor="text-violet-400"
        />
        <MetricCard
          label={t('currentMargin')}
          value={margin !== null ? `${margin.toFixed(1)}%` : '--'}
          subtext={product.cost_price ? t('costPrice', { price: fmt(product.cost_price) }) : t('noCostPrice')}
          icon={BarChart3}
          color={margin !== null && margin < 15 ? 'text-amber-400' : 'text-white'}
          iconBg="bg-amber-500/10"
          iconColor="text-amber-400"
        />
      </div>

      {/* Demand badge */}
      {product.demand_level && product.demand_level !== 'unknown' && (
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <Star className="h-4 w-4 text-amber-400" />
          <div className="text-sm">
            <span className="font-medium text-white">
              {t(`demand.${product.demand_level as 'high' | 'medium' | 'low'}`)}
            </span>
            {product.amazon_reviews_count && (
              <span className="ml-2 text-slate-500">
                {t('amazonReviews', { count: product.amazon_reviews_count })}
                {product.amazon_rating && ` · ${t('amazonRating', { rating: product.amazon_rating })}`}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Price History Chart */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">{t('priceHistory')}</h2>
            <p className="text-xs text-slate-500">{t('priceHistorySubtitle')}</p>
          </div>
          <div className="flex gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-1">
            {periods.map(p => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  period === p.value
                    ? 'bg-blue-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex h-72 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          </div>
        ) : historyData && historyData.timeline.length > 0 ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={historyData.timeline}
                margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(d: string) => {
                    const date = new Date(d)
                    return date.toLocaleDateString(dateLocale, { day: '2-digit', month: 'short' })
                  }}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => fmt(v)}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    background: '#0f172a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#e2e8f0',
                  }}
                  labelFormatter={(d) => {
                    const date = new Date(String(d))
                    return date.toLocaleDateString(dateLocale, { day: 'numeric', month: 'long', year: 'numeric' })
                  }}
                  formatter={(value, name) => [
                    fmt(Number(value)),
                    name === 'our_price' ? tc('ourPrice') : String(name),
                  ]}
                />
                <Legend
                  formatter={(value: string) => value === 'our_price' ? tc('ourPrice') : value}
                  wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }}
                />

                {/* Our price line — always first, dashed */}
                <Line
                  type="monotone"
                  dataKey="our_price"
                  stroke={OUR_PRICE_COLOR}
                  strokeWidth={2.5}
                  strokeDasharray="6 3"
                  dot={false}
                  activeDot={{ r: 4 }}
                />

                {/* Competitor lines */}
                {historyData.competitors.map((c, i) => (
                  <Line
                    key={c.name}
                    type="monotone"
                    dataKey={c.name}
                    stroke={COMPETITOR_COLORS[i % COMPETITOR_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-72 flex-col items-center justify-center text-center">
            <Clock className="mb-3 h-8 w-8 text-slate-600" />
            <p className="text-sm text-slate-500">
              {t('noDataPeriod')}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {t('noDataHint')}
            </p>
          </div>
        )}
      </div>

      {/* Current competitor prices table */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03]">
        <div className="border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-semibold text-white">{t('competitorPrices')}</h2>
          <p className="text-xs text-slate-500">{t('sourcesDetected', { count: latestPrices.length })}</p>
        </div>
        {latestPrices.length > 0 ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.source')}</th>
                <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.price')}</th>
                <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.shipping')}</th>
                <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.gap')}</th>
                <th className="px-6 py-3 text-center text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.stock')}</th>
                <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.date')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {latestPrices
                .sort((a, b) => a.price - b.price)
                .map((cp) => {
                  const d = ((product.our_price - cp.price) / cp.price) * 100
                  return (
                    <tr key={cp.id} className="transition-colors hover:bg-white/[0.03]">
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-white">{cp.competitor_name}</span>
                          {cp.competitor_url && (
                            <a
                              href={cp.competitor_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-500 hover:text-blue-400"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-3 text-right font-semibold text-white">
                        {fmt(cp.price)}
                      </td>
                      <td className="px-6 py-3 text-right text-slate-400">
                        {cp.shipping_cost ? fmt(cp.shipping_cost) : tc('free')}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <span className={`font-semibold ${
                          d > 2 ? 'text-red-400' : d < -2 ? 'text-emerald-400' : 'text-slate-400'
                        }`}>
                          {formatPct(d)}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-center">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          cp.in_stock
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-red-500/10 text-red-400'
                        }`}>
                          {cp.in_stock ? tc('inStock') : tc('outOfStock')}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right text-xs text-slate-500">
                        {new Date(cp.scraped_at).toLocaleDateString(dateLocale, {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        ) : (
          <div className="py-12 text-center">
            <ShoppingCart className="mx-auto mb-3 h-8 w-8 text-slate-600" />
            <p className="text-sm text-slate-500">{t('noCompetitors')}</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── MetricCard ─────────────────────────────────────────────────────────────

function MetricCard({
  label,
  value,
  subtext,
  icon: Icon,
  color,
  iconBg,
  iconColor,
}: {
  label: string
  value: string
  subtext?: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  iconBg: string
  iconColor: string
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <div className={`rounded-lg ${iconBg} p-1.5`}>
          <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
        </div>
      </div>
      <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
      {subtext && <p className="mt-0.5 text-xs text-slate-500">{subtext}</p>}
    </div>
  )
}
