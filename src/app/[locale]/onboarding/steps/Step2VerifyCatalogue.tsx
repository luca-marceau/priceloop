'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  Package, Loader2, ArrowRight, ArrowLeft, Eye, EyeOff,
  CheckCircle2, Tag,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { formatCurrency } from '@/lib/locale-config'

interface ProductRow {
  id: string
  ean: string
  name: string
  brand: string | null
  category: string | null
  our_price: number
  monitoring_paused: boolean
}

interface Step2VerifyCatalogueProps {
  pharmacyId: string
  locale: string
  onNext: () => void
  onBack: () => void
  finishing?: boolean
}

export function Step2VerifyCatalogue({
  pharmacyId,
  locale,
  onNext,
  onBack,
  finishing = false,
}: Step2VerifyCatalogueProps) {
  const t = useTranslations('onboarding.step2')
  const fmt = (v: number) => formatCurrency(v, locale)

  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('products')
      .select('id, ean, name, brand, category, our_price, monitoring_paused')
      .eq('pharmacy_id', pharmacyId)
      .eq('is_active', true)
      .order('name', { ascending: true })
      .limit(50)
      .then(({ data }) => {
        setProducts((data ?? []) as ProductRow[])
        setLoading(false)
      })
  }, [pharmacyId])

  const activeCount = useMemo(
    () => products.filter((p) => !p.monitoring_paused).length,
    [products],
  )

  async function toggleMonitoring(product: ProductRow) {
    setUpdating(product.id)
    const newPaused = !product.monitoring_paused
    const supabase = createClient()
    const { error } = await supabase
      .from('products')
      .update({ monitoring_paused: newPaused })
      .eq('id', product.id)

    if (!error) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, monitoring_paused: newPaused } : p,
        ),
      )
    }
    setUpdating(null)
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
        <p className="mt-3 text-sm text-slate-400">{t('loading')}</p>
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center py-12 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10">
          <Package className="h-7 w-7 text-amber-400" />
        </div>
        <h2 className="text-xl font-semibold text-white">{t('emptyTitle')}</h2>
        <p className="mt-2 max-w-sm text-sm text-slate-400">{t('emptyDesc')}</p>
        <button
          onClick={onBack}
          className="mt-6 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.08]"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">{t('subtitle')}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10">
            <Package className="h-4 w-4 text-blue-400" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">{t('totalImported')}</p>
            <p className="text-xl font-bold text-white">{products.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10">
            <Eye className="h-4 w-4 text-emerald-400" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">{t('activeMonitoring')}</p>
            <p className="text-xl font-bold text-emerald-400">{activeCount}</p>
          </div>
        </div>
      </div>

      {/* Product list */}
      <div className="max-h-80 overflow-y-auto rounded-xl border border-white/10">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white/[0.03] backdrop-blur">
            <tr className="border-b border-white/10 text-left text-xs text-slate-500">
              <th className="py-2.5 pl-4 pr-2 font-medium">{t('columns.product')}</th>
              <th className="py-2.5 px-2 font-medium text-right">{t('columns.price')}</th>
              <th className="py-2.5 px-2 font-medium text-right">{t('columns.monitoring')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {products.map((p) => {
              const isActive = !p.monitoring_paused
              const isUpdating = updating === p.id
              return (
                <tr key={p.id} className="text-slate-300 transition-colors hover:bg-white/[0.02]">
                  <td className="py-2.5 pl-4 pr-2">
                    <p className="font-medium text-white">{p.name}</p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                      {p.brand && <span>{p.brand}</span>}
                      {p.brand && p.category && <span className="text-slate-700">•</span>}
                      {p.category && (
                        <span className="inline-flex items-center gap-1">
                          <Tag className="h-2.5 w-2.5" />
                          {p.category}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs">{fmt(p.our_price)}</td>
                  <td className="py-2.5 px-2 text-right">
                    <button
                      onClick={() => toggleMonitoring(p)}
                      disabled={isUpdating}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                        isActive
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          : 'border-slate-500/30 bg-slate-500/10 text-slate-400 hover:bg-slate-500/20'
                      }`}
                    >
                      {isUpdating ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : isActive ? (
                        <>
                          <Eye className="h-3 w-3" />
                          {t('active')}
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" />
                          {t('paused')}
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5 text-xs text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        {t('monitoringActiveHint', { count: activeCount })}
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </button>
        <button
          onClick={onNext}
          disabled={activeCount === 0 || finishing}
          className="flex items-center gap-2 rounded-lg bg-blue-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-blue-400 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {finishing && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('continue')}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
