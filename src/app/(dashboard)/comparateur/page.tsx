import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ArrowUp, ArrowDown, Minus, ExternalLink, Clock, BarChart3, Store, TrendingUp, AlertTriangle } from 'lucide-react'
import { formatEur, formatPct, formatDate } from '@/lib/utils'
import type { CompetitorPrice, Product } from '@/types'

interface ProductWithPrices extends Product {
  competitor_prices: CompetitorPrice[]
}

export default async function ComparateurPage() {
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
        <AlertTriangle className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">Aucune pharmacie liée</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Votre compte n&apos;est pas encore rattaché à une pharmacie.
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

  // Stats
  const productsWithData = productsWithPrices.filter(p => p.competitor_prices.length > 0)
  const allCheapest = productsWithData.map(p => {
    const cheapest = p.competitor_prices[0]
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

  const stats = [
    {
      label: 'Produits analysés',
      value: `${productsWithData.length}/${allProducts.length}`,
      icon: BarChart3,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: 'Plateformes',
      value: competitorNames.length,
      icon: Store,
      color: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10',
    },
    {
      label: 'Écart moyen',
      value: `${avgDiff > 0 ? '+' : ''}${avgDiff.toFixed(1)}%`,
      icon: TrendingUp,
      color: avgDiff > 0 ? 'text-red-400' : 'text-emerald-400',
      iconBg: avgDiff > 0 ? 'bg-red-500/10' : 'bg-emerald-500/10',
    },
    {
      label: 'Plus cher que le marché',
      value: moreExpensiveCount,
      icon: AlertTriangle,
      color: moreExpensiveCount > 0 ? 'text-red-400' : 'text-slate-400',
      iconBg: moreExpensiveCount > 0 ? 'bg-red-500/10' : 'bg-slate-500/10',
    },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Comparateur de prix</h1>
        <p className="text-sm text-slate-500">
          Prix récupérés sur {competitorNames.length} plateformes pour {allProducts.length} produits
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">{stat.label}</p>
              <div className={`rounded-lg ${stat.iconBg} p-2`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </div>
            <p className={`mt-2 text-3xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Product comparison cards */}
      {productsWithPrices.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-12">
          <Clock className="mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm text-slate-500">
            Aucun produit à comparer. Les prix seront récupérés lors du prochain scraping.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {productsWithPrices.map((product) => {
            const cheapest = product.competitor_prices[0]
            const diffPct = cheapest
              ? ((product.our_price - cheapest.price) / cheapest.price) * 100
              : null

            return (
              <div key={product.id} className="rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden">
                {/* Product header */}
                <div className="flex items-center justify-between border-b border-white/5 p-5">
                  <div>
                    <h3 className="text-base font-semibold text-white">{product.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {product.brand && `${product.brand} · `}EAN {product.ean}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Notre prix</p>
                    <p className="text-lg font-bold text-white">{formatEur(product.our_price)}</p>
                    {diffPct !== null && (
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        diffPct > 2
                          ? 'bg-red-500/10 text-red-400 border-red-500/20'
                          : diffPct < -2
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                      }`}>
                        {diffPct > 0 ? '+' : ''}{diffPct.toFixed(1)}% vs le − cher
                      </span>
                    )}
                  </div>
                </div>

                {/* Competitor prices table */}
                <div className="p-0">
                  {product.competitor_prices.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">
                      Aucun prix concurrent trouvé. Le prochain scraping cherchera ce produit.
                    </p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/5">
                          <th className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Plateforme</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Prix TTC</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Frais de port</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Écart</th>
                          <th className="px-5 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Stock</th>
                          <th className="px-5 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Lien</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {product.competitor_prices.map((cp) => {
                          const diff = ((product.our_price - cp.price) / cp.price) * 100
                          return (
                            <tr key={cp.id} className="transition-colors hover:bg-white/[0.03]">
                              <td className="px-5 py-3 font-medium text-white">{cp.competitor_name}</td>
                              <td className="px-5 py-3 text-right font-semibold text-white">
                                {formatEur(cp.price)}
                              </td>
                              <td className="px-5 py-3 text-right text-slate-400">
                                {cp.shipping_cost ? formatEur(cp.shipping_cost) : 'Gratuit'}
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
                                  {cp.in_stock ? 'En stock' : 'Rupture'}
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
