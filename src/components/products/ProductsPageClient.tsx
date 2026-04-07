'use client'

import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Minus, Package } from 'lucide-react'
import { formatPct } from '@/lib/utils'
import { formatCurrency } from '@/lib/locale-config'
import { useLocale, useTranslations } from 'next-intl'
import ProductImport from './ProductImport'
import type { CompetitorPrice } from '@/types'

interface ProductRow {
  id: string
  name: string
  brand: string | null
  ean: string
  our_price: number
  target_margin_pct: number
  is_active: boolean
}

interface Props {
  products: ProductRow[]
  cheapestByProduct: Record<string, CompetitorPrice>
}

export default function ProductsPageClient({ products, cheapestByProduct }: Props) {
  const router = useRouter()
  const t = useTranslations('catalogue')
  const locale = useLocale()
  const fmt = (v: number) => formatCurrency(v, locale)

  const handleImportSuccess = () => {
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
      </div>

      {/* Import section */}
      <ProductImport onSuccess={handleImportSuccess} />

      {/* Products table */}
      <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10">
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.product')}</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.ean')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.ourPrice')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.bestCompetitor')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.gap')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.targetMargin')}</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {products.length === 0 && (
              <tr>
                <td colSpan={7} className="py-16 text-center">
                  <Package className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                  <p className="text-sm text-slate-500">
                    {t('empty')}
                  </p>
                </td>
              </tr>
            )}
            {products.map((p) => {
              const cheapest = cheapestByProduct[p.id]
              const diffPct = cheapest
                ? ((p.our_price - cheapest.price) / cheapest.price) * 100
                : null

              return (
                <tr key={p.id} className="transition-colors hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <span className="font-medium text-white">{p.name}</span>
                    {p.brand && (
                      <span className="ml-2 text-xs text-slate-500">{p.brand}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.ean}</td>
                  <td className="px-4 py-3 text-right font-semibold text-white">
                    {fmt(p.our_price)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {cheapest ? (
                      <div>
                        <span className="font-semibold text-white">{fmt(cheapest.price)}</span>
                        <span className="ml-1 text-xs text-slate-500">{cheapest.competitor_name}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-600">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {diffPct !== null ? (
                      <span className={`inline-flex items-center gap-0.5 text-sm font-semibold ${
                        diffPct > 2 ? 'text-red-400' : diffPct < -2 ? 'text-emerald-400' : 'text-slate-400'
                      }`}>
                        {diffPct > 0.5 ? <ArrowUp className="h-3 w-3" /> : diffPct < -0.5 ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                        {formatPct(diffPct)}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-600">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-slate-400">
                    {p.target_margin_pct}%
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      p.is_active
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                    }`}>
                      {p.is_active ? t('active') : t('inactive')}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
