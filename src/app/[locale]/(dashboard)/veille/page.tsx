import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Eye, ArrowUp, ArrowDown, Minus, ExternalLink, Clock, BarChart3, Store, TrendingUp, AlertTriangle } from 'lucide-react'
import { formatPct } from '@/lib/utils'
import { getTranslations, getLocale } from 'next-intl/server'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import type { CompetitorPrice, Product } from '@/types'

interface ProductWithPrices extends Product {
  competitor_prices: CompetitorPrice[]
}

export default async function VeillePage() {
  const t = await getTranslations('veille')
  const tCommon = await getTranslations('common')
  const tDash = await getTranslations('dashboard')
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

  // Fetch latest competitor prices (last 48h)
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
  const { data: competitorPrices } = productIds.length > 0
    ? await supabase
        .from('competitor_prices')
        .select('*')
        .in('product_id', productIds)
        .gte('scraped_at', cutoff)
        .order('price', { ascending: true })
    : { data: [] }

  // Group competitor prices by product, keeping only latest per competitor
  const pricesByProduct = new Map<string, CompetitorPrice[]>()
  const seenKeys = new Set<string>()

  for (const cp of (competitorPrices ?? []) as CompetitorPrice[]) {
    const key = `${cp.product_id}:${cp.competitor_name}`
    if (seenKeys.has(key)) continue
    seenKeys.add(key)
    const existing = pricesByProduct.get(cp.product_id) ?? []
    existing.push(cp)
    pricesByProduct.set(cp.product_id, existing)
  }

  const productsWithPrices: ProductWithPrices[] = allProducts.map(p => ({
    ...p,
    competitor_prices: pricesByProduct.get(p.id) ?? [],
  }))

  // Filter aberrant prices per product using median
  function filterAberrant(prices: CompetitorPrice[]): CompetitorPrice[] {
    if (prices.length < 3) return prices
    const sorted = [...prices].sort((a, b) => a.price - b.price)
    const median = sorted[Math.floor(sorted.length / 2)].price
    const filtered = prices.filter(p => {
      const ratio = p.price / median
      return ratio >= 0.5 && ratio <= 2.0
    })
    return filtered.length > 0 ? filtered : prices
  }

  // Stats — use filtered prices for accurate metrics
  const productsWithData = productsWithPrices.filter(p => p.competitor_prices.length > 0)
  const allCheapest = productsWithData.map(p => {
    const filtered = filterAberrant(p.competitor_prices)
    const cheapest = filtered.sort((a, b) => a.price - b.price)[0]
    return cheapest ? ((p.our_price - cheapest.price) / cheapest.price) * 100 : 0
  })
  const avgDiff = allCheapest.length > 0
    ? allCheapest.reduce((a, b) => a + b, 0) / allCheapest.length
    : 0
  const moreExpensiveCount = allCheapest.filter(d => d > 2).length

  const allCompetitors = new Set<string>()
  for (const p of productsWithPrices) {
    for (const cp of p.competitor_prices) {
      allCompetitors.add(cp.competitor_name)
    }
  }
  const competitorNames = Array.from(allCompetitors).sort()

  // Count out of stock items across competitors
  const outOfStockCount = (competitorPrices ?? []).filter((cp: CompetitorPrice) => !cp.in_stock).length

  const stats = [
    {
      label: t('stats.productsAnalyzed'),
      value: `${productsWithData.length}/${allProducts.length}`,
      icon: BarChart3,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: t('stats.platformsMonitored'),
      value: competitorNames.length,
      icon: Store,
      color: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10',
    },
    {
      label: t('stats.avgGap'),
      value: `${avgDiff > 0 ? '+' : ''}${avgDiff.toFixed(1)}%`,
      icon: TrendingUp,
      color: avgDiff > 0 ? 'text-red-400' : 'text-emerald-400',
      iconBg: avgDiff > 0 ? 'bg-red-500/10' : 'bg-emerald-500/10',
    },
    {
      label: t('stats.moreExpensive'),
      value: moreExpensiveCount,
      icon: AlertTriangle,
      color: moreExpensiveCount > 0 ? 'text-red-400' : 'text-slate-400',
      iconBg: moreExpensiveCount > 0 ? 'bg-red-500/10' : 'bg-slate-500/10',
    },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">
          {t('subtitle', { platforms: competitorNames.length, products: allProducts.length })}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <div className={`rounded-lg ${stat.iconBg} p-1.5`}>
                <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
              </div>
            </div>
            <p className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Competitor overview */}
      {competitorNames.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">{t('detectedPlatforms')}</h2>
          <div className="flex flex-wrap gap-2">
            {competitorNames.map(name => (
              <span key={name} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-medium text-slate-300">
                <Store className="h-3 w-3 text-slate-500" />
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Product comparison cards */}
      {productsWithPrices.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-16">
          <Clock className="mb-3 h-12 w-12 text-slate-600/50" />
          <p className="text-base font-medium text-white">{t('noProducts')}</p>
          <p className="mt-1 text-sm text-slate-500">
            {t('noProductsHint')}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {productsWithPrices.map((product) => {
            const filtered = filterAberrant(product.competitor_prices)
            const cheapest = filtered.sort((a, b) => a.price - b.price)[0]
            const diffPct = cheapest
              ? ((product.our_price - cheapest.price) / cheapest.price) * 100
              : null

            return (
              <div key={product.id} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
                {/* Product header */}
                <div className="flex items-center justify-between border-b border-white/5 p-5">
                  <div>
                    <h3 className="text-base font-semibold text-white">{product.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {product.brand && `${product.brand} / `}EAN {product.ean}
                      {product.competitor_prices.length > 0 && (
                        <span className="ml-2 text-slate-600">
                          {t('competitors', { count: product.competitor_prices.length })}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">{tCommon('ourPrice')}</p>
                    <p className="text-lg font-bold text-white">{fmt(product.our_price)}</p>
                    {diffPct !== null && (
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        diffPct > 2
                          ? 'bg-red-500/10 text-red-400 border-red-500/20'
                          : diffPct < -2
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                      }`}>
                        {t('vsLowest', { pct: `${diffPct > 0 ? '+' : ''}${diffPct.toFixed(1)}%` })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Competitor prices table */}
                <div className="p-0">
                  {product.competitor_prices.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">
                      {t('noCompetitors')}
                    </p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/5">
                          <th className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.platform')}</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.priceTTC')}</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.shipping')}</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.gap')}</th>
                          <th className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.stock')}</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.link')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {product.competitor_prices.map((cp) => {
                          const diff = ((product.our_price - cp.price) / cp.price) * 100
                          return (
                            <tr key={cp.id} className="transition-colors hover:bg-white/[0.03]">
                              <td className="px-5 py-3 font-medium text-white">{cp.competitor_name}</td>
                              <td className="px-5 py-3 text-right font-semibold text-white">
                                {fmt(cp.price)}
                              </td>
                              <td className="px-5 py-3 text-right text-slate-400">
                                {cp.shipping_cost ? fmt(cp.shipping_cost) : tCommon('free')}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <span className={`inline-flex items-center gap-0.5 text-sm font-semibold ${
                                  diff > 2 ? 'text-red-400' : diff < -2 ? 'text-emerald-400' : 'text-slate-400'
                                }`}>
                                  {diff > 0.5 ? <ArrowUp className="h-3 w-3" /> : diff < -0.5 ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                                  {diff > 0 ? '+' : ''}{diff.toFixed(1)}%
                                </span>
                              </td>
                              <td className="px-5 py-3">
                                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                  cp.in_stock
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : 'bg-red-500/10 text-red-400 border-red-500/20'
                                }`}>
                                  {cp.in_stock ? tCommon('inStock') : tCommon('outOfStock')}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-right">
                                {cp.competitor_url && (
                                  <a
                                    href={cp.competitor_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center text-blue-400 transition-colors hover:text-blue-300"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
