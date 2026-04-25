'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Eye, ArrowUp, ArrowDown, Minus, ExternalLink, Clock,
  BarChart3, Store, TrendingUp, AlertTriangle, Activity,
  X, ArrowRight, ChevronRight,
} from 'lucide-react'
import { formatPct, getGapColor, getGapBgColor, getEvolutionColor } from '@/lib/utils'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import { useTranslations, useLocale } from 'next-intl'

// ─── Types ──────────────────────────────────────────────────────────────────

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

interface Stats {
  productsAnalyzed: number
  totalProducts: number
  platformsMonitored: number
  avgGap: number
  moreExpensive: number
  recentMovements: number
}

interface Props {
  products: ProductData[]
  stats: Stats
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function VeilleClient({ products, stats }: Props) {
  const t = useTranslations('veille')
  const tCommon = useTranslations('common')
  const locale = useLocale()
  const fmt = (v: number) => formatCurrency(v, locale)

  const [drawerProduct, setDrawerProduct] = useState<ProductData | null>(null)

  const statCards = [
    {
      label: t('stats.productsAnalyzed'),
      value: `${stats.productsAnalyzed}/${stats.totalProducts}`,
      icon: BarChart3,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: t('stats.platformsMonitored'),
      value: stats.platformsMonitored,
      icon: Store,
      color: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10',
    },
    {
      label: t('stats.avgGap'),
      value: `${stats.avgGap > 0 ? '+' : ''}${stats.avgGap.toFixed(1)}%`,
      icon: TrendingUp,
      color: stats.avgGap > 0 ? 'text-red-400' : 'text-emerald-400',
      iconBg: stats.avgGap > 0 ? 'bg-red-500/10' : 'bg-emerald-500/10',
    },
    {
      label: t('stats.recentMovements'),
      value: stats.recentMovements,
      icon: Activity,
      color: stats.recentMovements > 0 ? 'text-violet-400' : 'text-slate-400',
      iconBg: stats.recentMovements > 0 ? 'bg-violet-500/10' : 'bg-slate-500/10',
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">
          {t('subtitle', { platforms: stats.platformsMonitored, products: stats.totalProducts })}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCards.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{stat.label}</p>
              <div className={`rounded-lg ${stat.iconBg} p-1.5`}>
                <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
              </div>
            </div>
            <p className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Product comparison cards */}
      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-16">
          <Clock className="mb-3 h-12 w-12 text-slate-600/50" />
          <p className="text-base font-medium text-white">{t('noProducts')}</p>
          <p className="mt-1 text-sm text-slate-500">{t('noProductsHint')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((product) => {
            const cheapest = product.competitors[0]
            const diffPct = cheapest
              ? ((product.our_price - cheapest.price) / cheapest.price) * 100
              : null

            return (
              <div key={product.id} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
                {/* Product header */}
                <div className="flex items-center justify-between p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link href={`/catalogue/${product.id}`} className="text-base font-semibold text-white hover:text-blue-400 transition-colors truncate">
                        {product.name}
                      </Link>
                      {product.competitors.length > 0 && (
                        <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                          {t('competitors', { count: product.competitors.length })}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {product.brand && `${product.brand} · `}EAN {product.ean}
                    </p>
                  </div>
                  <div className="shrink-0 text-right ml-4">
                    <p className="text-xs text-slate-500">{tCommon('ourPrice')}</p>
                    <p className="text-lg font-bold text-white">{fmt(product.our_price)}</p>
                    {diffPct !== null && (
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getGapBgColor(diffPct)} ${getGapColor(diffPct)}`}>
                        {t('vsLowest', { pct: `${diffPct > 0 ? '+' : ''}${diffPct.toFixed(1)}%` })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Competitor table — show top 3 + "voir toutes les plateformes" */}
                {product.competitors.length === 0 ? (
                  <p className="border-t border-white/5 py-6 text-center text-sm text-slate-500">
                    {t('noCompetitors')}
                  </p>
                ) : (
                  <>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-t border-white/5">
                          <th className="px-5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-slate-500">{t('columns.platform')}</th>
                          <th className="px-5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">{t('columns.priceTTC')}</th>
                          <th className="px-5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">{t('columns.evolution')}</th>
                          <th className="px-5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-slate-500">{t('columns.gap')}</th>
                          <th className="px-5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-slate-500">{t('columns.stock')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {product.competitors.slice(0, 3).map((cp) => {
                          const diff = ((product.our_price - cp.price) / cp.price) * 100
                          return (
                            <CompetitorRow
                              key={cp.id}
                              cp={cp}
                              diff={diff}
                              fmt={fmt}
                              tCommon={tCommon}
                            />
                          )
                        })}
                      </tbody>
                    </table>

                    {/* "See all platforms" button */}
                    <button
                      onClick={() => setDrawerProduct(product)}
                      className="flex w-full items-center justify-center gap-1.5 border-t border-white/5 py-3 text-xs font-medium text-blue-400 transition-colors hover:bg-white/[0.03] hover:text-blue-300"
                    >
                      {t('seeAllPlatforms', { count: product.competitors.length })}
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Sliding drawer */}
      {drawerProduct && (
        <PlatformDrawer
          product={drawerProduct}
          onClose={() => setDrawerProduct(null)}
          fmt={fmt}
          tCommon={tCommon}
          t={t}
          locale={locale}
        />
      )}
    </div>
  )
}

// ─── Competitor Row ─────────────────────────────────────────────────────────

function CompetitorRow({
  cp,
  diff,
  fmt,
  tCommon,
}: {
  cp: CompetitorEntry
  diff: number
  fmt: (v: number) => string
  tCommon: ReturnType<typeof useTranslations<'common'>>
}) {
  return (
    <tr className="transition-colors hover:bg-white/[0.03]">
      <td className="px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="font-medium text-white">{cp.competitor_name}</span>
          {cp.competitor_url && (
            <a
              href={cp.competitor_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-600 transition-colors hover:text-blue-400"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </td>
      <td className="px-5 py-3 text-right font-semibold text-white">
        {fmt(cp.price)}
      </td>
      <td className="px-5 py-3 text-right">
        <PriceEvoBadge cp={cp} fmt={fmt} />
      </td>
      <td className="px-5 py-3 text-right">
        <span className={`inline-flex items-center gap-0.5 text-sm font-semibold ${getGapColor(diff)}`}>
          {diff > 0.5 ? <ArrowUp className="h-3 w-3" /> : diff < -0.5 ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
          {diff > 0 ? '+' : ''}{diff.toFixed(1)}%
        </span>
      </td>
      <td className="px-5 py-3">
        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
          cp.in_stock
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
            : 'bg-red-500/10 text-red-400 border-red-500/20'
        }`}>
          {cp.in_stock ? tCommon('inStock') : tCommon('outOfStock')}
        </span>
      </td>
    </tr>
  )
}

// ─── Price Evolution Badge ──────────────────────────────────────────────────

function PriceEvoBadge({ cp, fmt }: { cp: CompetitorEntry; fmt: (v: number) => string }) {
  if (cp.change_pct === null || cp.previous_price === null) {
    return <span className="text-[10px] text-slate-600">—</span>
  }

  const color = getEvolutionColor(cp.change_pct)
  const isDown = cp.change_pct < 0

  return (
    <div className="flex items-center justify-end gap-1.5">
      <span className="text-[10px] text-slate-500 line-through">{fmt(cp.previous_price)}</span>
      <ArrowRight className="h-2.5 w-2.5 text-slate-600" />
      <span className={`text-[11px] font-semibold ${color}`}>{fmt(cp.price)}</span>
      <span className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
        isDown
          ? 'border-red-500/20 bg-red-500/10 ' + color
          : 'border-emerald-500/20 bg-emerald-500/10 ' + color
      }`}>
        {isDown ? <ArrowDown className="h-2.5 w-2.5" /> : <ArrowUp className="h-2.5 w-2.5" />}
        {cp.change_pct > 0 ? '+' : ''}{cp.change_pct.toFixed(1)}%
      </span>
    </div>
  )
}

// ─── Platform Drawer (Sliding Panel) ────────────────────────────────────────

function PlatformDrawer({
  product,
  onClose,
  fmt,
  tCommon,
  t,
  locale,
}: {
  product: ProductData
  onClose: () => void
  fmt: (v: number) => string
  tCommon: ReturnType<typeof useTranslations<'common'>>
  t: ReturnType<typeof useTranslations<'veille'>>
  locale: string
}) {
  const cheapest = product.competitors[0]
  const diffPct = cheapest
    ? ((product.our_price - cheapest.price) / cheapest.price) * 100
    : null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-white/10 bg-[#0a0f1e] shadow-2xl shadow-black/50 animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 p-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-white truncate">{product.name}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {product.brand && `${product.brand} · `}EAN {product.ean}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">{tCommon('ourPrice')}</p>
                <p className="text-lg font-bold text-white">{fmt(product.our_price)}</p>
              </div>
              {diffPct !== null && (
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getGapBgColor(diffPct)} ${getGapColor(diffPct)}`}>
                  {t('vsLowest', { pct: `${diffPct > 0 ? '+' : ''}${diffPct.toFixed(1)}%` })}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Platforms list */}
        <div className="flex-1 overflow-y-auto p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Store className="h-4 w-4 text-slate-400" />
            {t('drawerTitle', { count: product.competitors.length })}
          </h3>

          <div className="space-y-2">
            {product.competitors.map((cp) => {
              const diff = ((product.our_price - cp.price) / cp.price) * 100
              const timeAgo = getRelativeTime(cp.scraped_at, locale)

              return (
                <div
                  key={cp.id}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-4 transition-colors hover:bg-white/[0.04]"
                >
                  {/* Platform header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Store className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-medium text-white">{cp.competitor_name}</span>
                      {cp.competitor_url && (
                        <a
                          href={cp.competitor_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-600 transition-colors hover:text-blue-400"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      cp.in_stock
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}>
                      {cp.in_stock ? tCommon('inStock') : tCommon('outOfStock')}
                    </span>
                  </div>

                  {/* Price row */}
                  <div className="mt-3 flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('columns.priceTTC')}</p>
                      <p className="text-xl font-bold text-white">{fmt(cp.price)}</p>
                      {cp.shipping_cost !== null && cp.shipping_cost > 0 && (
                        <p className="text-[10px] text-slate-500">
                          + {fmt(cp.shipping_cost)} {t('columns.shipping').toLowerCase()}
                        </p>
                      )}
                      {cp.shipping_cost === 0 && (
                        <p className="text-[10px] text-emerald-500">{tCommon('free')}</p>
                      )}
                    </div>

                    {/* Gap vs our price */}
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('columns.gap')}</p>
                      <span className={`text-lg font-bold ${getGapColor(diff)}`}>
                        {diff > 0 ? '+' : ''}{diff.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {/* Price evolution */}
                  {cp.change_pct !== null && cp.previous_price !== null && (
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Activity className="h-3 w-3 text-slate-500" />
                        <span className="text-[10px] uppercase tracking-wider text-slate-500">{t('columns.evolution')}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500 line-through">{fmt(cp.previous_price)}</span>
                        <ArrowRight className="h-2.5 w-2.5 text-slate-600" />
                        <span className={`text-xs font-semibold ${getEvolutionColor(cp.change_pct)}`}>
                          {fmt(cp.price)}
                        </span>
                        <span className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                          cp.change_pct < 0
                            ? 'border-red-500/20 bg-red-500/10 ' + getEvolutionColor(cp.change_pct)
                            : 'border-emerald-500/20 bg-emerald-500/10 ' + getEvolutionColor(cp.change_pct)
                        }`}>
                          {cp.change_pct < 0 ? <ArrowDown className="h-2.5 w-2.5" /> : <ArrowUp className="h-2.5 w-2.5" />}
                          {cp.change_pct > 0 ? '+' : ''}{cp.change_pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Last scraped */}
                  <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-600">
                    <Clock className="h-2.5 w-2.5" />
                    {t('lastScraped')} {timeAgo}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function getRelativeTime(dateStr: string, locale: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)

  if (locale.startsWith('fr')) {
    if (hours < 1) return "à l'instant"
    if (hours < 24) return `il y a ${hours}h`
    if (days === 1) return 'hier'
    return `il y a ${days}j`
  }
  if (hours < 1) return 'just now'
  if (hours < 24) return `${hours}h ago`
  if (days === 1) return 'yesterday'
  return `${days}d ago`
}
