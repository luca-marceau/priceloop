'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Package, Search, ArrowUp, ArrowDown, Minus,
  BarChart3, AlertTriangle, CheckCircle2,
  Pencil, Trash2, X, Check, Loader2, MoreHorizontal,
  Zap, TrendingDown, ShoppingCart, Sparkles, Server, ArrowRight,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatPct, getGapColor } from '@/lib/utils'
import { formatCurrency } from '@/lib/locale-config'
import { useLocale, useTranslations } from 'next-intl'
import ProductImport from '@/components/products/ProductImport'
import { useRole } from '@/components/providers/RoleProvider'
import type { CompetitorPrice } from '@/types'

// ─── Types ──────────────────────────────────────────────────────────────────

interface ProductRow {
  id: string
  name: string
  brand: string | null
  ean: string
  category: string | null
  our_price: number
  cost_price: number | null
  min_price: number | null
  target_margin_pct: number
  stock_quantity: number
  is_active: boolean
}

interface Stats {
  total: number
  active: number
  inactive: number
  withCompetitor: number
  moreExpensive: number
}

interface Props {
  products: ProductRow[]
  cheapestByProduct: Record<string, CompetitorPrice>
  previousPriceByProduct?: Record<string, { price: number; scraped_at: string }>
  stats: Stats
  isFirstProduct?: boolean
}

// ─── Edit Row Component ─────────────────────────────────────────────────────

function EditProductRow({
  product,
  onSave,
  onCancel,
  onDelete,
  t,
}: {
  product: ProductRow
  onSave: (updates: Partial<ProductRow>) => Promise<void>
  onCancel: () => void
  onDelete: () => void
  t: ReturnType<typeof useTranslations<'catalogue'>>
}) {
  const [name, setName] = useState(product.name)
  const [brand, setBrand] = useState(product.brand ?? '')
  const [category, setCategory] = useState(product.category ?? '')
  const [ourPrice, setOurPrice] = useState(String(product.our_price))
  const [costPrice, setCostPrice] = useState(product.cost_price ? String(product.cost_price) : '')
  const [minPrice, setMinPrice] = useState(product.min_price ? String(product.min_price) : '')
  const [targetMargin, setTargetMargin] = useState(String(product.target_margin_pct))
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSave({
        name,
        brand: brand || null,
        category: category || null,
        our_price: parseFloat(ourPrice.replace(',', '.')),
        cost_price: costPrice ? parseFloat(costPrice.replace(',', '.')) : null,
        min_price: minPrice ? parseFloat(minPrice.replace(',', '.')) : null,
        target_margin_pct: parseFloat(targetMargin) || 30,
      })
    } finally {
      setSaving(false)
    }
  }

  const inputClass = 'w-full rounded border border-white/20 bg-white/[0.08] px-2 py-1 text-xs text-white focus:border-blue-500/50 focus:outline-none'

  return (
    <tr className="bg-blue-500/[0.05]">
      <td className="px-4 py-2">
        <input value={name} onChange={e => setName(e.target.value)} className={inputClass} placeholder={t('editPlaceholders.name')} />
        <div className="mt-1 flex gap-1">
          <input value={brand} onChange={e => setBrand(e.target.value)} className={`${inputClass} w-1/2`} placeholder={t('editPlaceholders.brand')} />
          <input value={category} onChange={e => setCategory(e.target.value)} className={`${inputClass} w-1/2`} placeholder={t('editPlaceholders.category')} />
        </div>
      </td>
      <td className="px-4 py-2 font-mono text-xs text-slate-500">{product.ean}</td>
      <td className="px-4 py-2"><input value={ourPrice} onChange={e => setOurPrice(e.target.value)} className={`${inputClass} w-20 text-right`} /></td>
      <td className="px-4 py-2"><input value={costPrice} onChange={e => setCostPrice(e.target.value)} className={`${inputClass} w-20 text-right`} placeholder="--" /></td>
      <td className="px-4 py-2" />
      <td className="px-4 py-2 text-center text-xs text-slate-500">{product.stock_quantity}</td>
      <td className="px-4 py-2"><input value={minPrice} onChange={e => setMinPrice(e.target.value)} className={`${inputClass} w-20 text-right`} placeholder="--" /></td>
      <td className="px-4 py-2"><input value={targetMargin} onChange={e => setTargetMargin(e.target.value)} className={`${inputClass} w-16 text-right`} /></td>
      <td className="px-4 py-2">
        <div className="flex items-center justify-center gap-1">
          <button onClick={handleSave} disabled={saving} className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-400 transition-colors hover:bg-emerald-500/30 disabled:opacity-50">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          </button>
          <button onClick={onCancel} className="rounded-lg bg-white/5 p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
          <button onClick={onDelete} className="rounded-lg bg-red-500/10 p-1.5 text-red-400 transition-colors hover:bg-red-500/20">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  )
}

// ─── Delete Confirm Modal ───────────────────────────────────────────────────

function DeleteConfirm({
  product,
  onConfirm,
  onCancel,
  t,
  tCommon,
  fmt,
}: {
  product: ProductRow
  onConfirm: () => void
  onCancel: () => void
  t: ReturnType<typeof useTranslations<'catalogue'>>
  tCommon: ReturnType<typeof useTranslations<'common'>>
  fmt: (v: number) => string
}) {
  const [deleting, setDeleting] = useState(false)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-md rounded-2xl border border-white/10 bg-[#0F1729] p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-red-500/10 p-2.5">
            <Trash2 className="h-5 w-5 text-red-400" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">{t('deleteConfirm')}</h3>
            <p className="text-xs text-slate-500">{t('deleteWarning')}</p>
          </div>
        </div>
        <div className="mb-5 rounded-lg border border-white/10 bg-white/[0.03] p-3">
          <p className="text-sm font-medium text-white">{product.name}</p>
          <p className="text-xs text-slate-500">{t('columns.ean')} {product.ean} · {fmt(product.our_price)}</p>
        </div>
        <p className="mb-5 text-xs text-slate-400">
          {t('deleteDetail')}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.06]"
          >
            {tCommon('cancel')}
          </button>
          <button
            onClick={async () => {
              setDeleting(true)
              onConfirm()
            }}
            disabled={deleting}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-400 disabled:opacity-50"
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {tCommon('delete')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Wow Notification Component ─────────────────────────────────────────────

function FirstProductWow({
  productName,
  pricesFound,
  competitorPrices,
  alertsCreated,
  onDismiss,
  t,
  fmt,
}: {
  productName: string
  pricesFound: number
  competitorPrices: { competitor_name: string; price: number }[]
  alertsCreated?: number
  onDismiss: () => void
  t: ReturnType<typeof useTranslations<'catalogue'>>
  fmt: (v: number) => string
}) {
  const router = useRouter()
  const cheapest = competitorPrices.length > 0
    ? competitorPrices.reduce((min, p) => (p.price < min.price ? p : min), competitorPrices[0])
    : null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="relative mx-4 w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0F1729] shadow-2xl">
        {/* Animated gradient header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-violet-600 to-blue-600 px-6 py-8 text-center" style={{ backgroundSize: '200% 100%', animation: 'shimmer 3s linear infinite' }}>
          <style>{`@keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }`}</style>
          <div className="relative z-10">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <Sparkles className="h-7 w-7 text-white" />
            </div>
            <h2 className="text-xl font-bold text-white">{t('addSuccess.title')}</h2>
            <p className="mt-1 text-sm text-white/80">
              {t('addSuccess.subtitle')}
            </p>
          </div>
        </div>

        <div className="space-y-4 p-6">
          {/* Product added */}
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
            <div className="rounded-lg bg-emerald-500/20 p-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-emerald-300">{t('addSuccess.added', { name: productName })}</p>
              <p className="text-xs text-emerald-400/60">{t('addSuccess.monitoring')}</p>
            </div>
          </div>

          {/* Prices found */}
          {pricesFound > 0 && (
            <div className="flex items-center gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-3">
              <div className="rounded-lg bg-blue-500/20 p-2">
                <ShoppingCart className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-blue-300">{t('addSuccess.pricesFound', { count: pricesFound })}</p>
                {cheapest && (
                  <p className="text-xs text-blue-400/60">
                    {t('addSuccess.cheapest', { price: fmt(cheapest.price), competitor: cheapest.competitor_name })}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Alerts generated */}
          {alertsCreated && alertsCreated > 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
              <div className="rounded-lg bg-amber-500/20 p-2">
                <Zap className="h-5 w-5 text-amber-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-amber-300">{t('addSuccess.actionsCount', { count: alertsCreated })}</p>
                <p className="text-xs text-amber-400/60">
                  {t('addSuccess.actionsDesc')}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t('addSuccess.nextSteps')}</p>
              <div className="flex items-start gap-2">
                <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <p className="text-xs text-slate-400">{t('addSuccess.step1')}</p>
              </div>
              <div className="flex items-start gap-2">
                <TrendingDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
                <p className="text-xs text-slate-400">{t('addSuccess.step2')}</p>
              </div>
            </div>
          )}

          {/* Daily monitoring info */}
          <div className="flex items-start gap-2 rounded-lg bg-white/[0.03] p-3">
            <BarChart3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
            <p className="text-xs text-slate-400">{t('addSuccess.step3')}</p>
          </div>

          {/* CTA */}
          <div className="flex gap-3 pt-1">
            <button
              onClick={onDismiss}
              className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.06]"
            >
              {t('addSuccess.addMore')}
            </button>
            <button
              onClick={() => { onDismiss(); router.push('/actions') }}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-400"
            >
              <Zap className="h-4 w-4" />
              {t('addSuccess.seeActions')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function CatalogueClient({ products: initialProducts, cheapestByProduct, previousPriceByProduct, stats }: Props) {
  const router = useRouter()
  const { canEdit } = useRole()
  const t = useTranslations('catalogue')
  const tCommon = useTranslations('common')
  const locale = useLocale()
  const fmt = (v: number) => formatCurrency(v, locale)

  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all')
  const [filterPrice, setFilterPrice] = useState<'all' | 'expensive' | 'competitive' | 'no_data'>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingProduct, setDeletingProduct] = useState<ProductRow | null>(null)
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)

  // Wow state
  const [wowData, setWowData] = useState<{
    productName: string
    pricesFound: number
    competitorPrices: { competitor_name: string; price: number }[]
    alertsCreated?: number
  } | null>(null)

  const filtered = initialProducts.filter(p => {
    if (filterStatus === 'active' && !p.is_active) return false
    if (filterStatus === 'inactive' && p.is_active) return false

    if (filterPrice !== 'all') {
      const c = cheapestByProduct[p.id]
      if (filterPrice === 'no_data' && c) return false
      if (filterPrice === 'expensive') {
        if (!c) return false
        const diff = ((p.our_price - c.price) / c.price) * 100
        if (diff <= 2) return false
      }
      if (filterPrice === 'competitive') {
        if (!c) return false
        const diff = ((p.our_price - c.price) / c.price) * 100
        if (diff > 2) return false
      }
    }

    if (search) {
      const q = search.toLowerCase()
      return (
        p.name.toLowerCase().includes(q) ||
        p.ean.includes(q) ||
        (p.brand?.toLowerCase().includes(q) ?? false) ||
        (p.category?.toLowerCase().includes(q) ?? false)
      )
    }
    return true
  })

  const handleImportSuccess = useCallback(() => {
    router.refresh()
  }, [router])

  // Enhanced import success with wow effect for manual add
  const handleManualAddSuccess = useCallback((data?: { product?: { name: string }; prices_found?: number; competitor_prices?: { competitor_name: string; price: number }[]; alerts_created?: number }) => {
    if (data?.product && data.prices_found && data.prices_found > 0) {
      setWowData({
        productName: data.product.name,
        pricesFound: data.prices_found ?? 0,
        competitorPrices: data.competitor_prices ?? [],
        alertsCreated: data.alerts_created ?? 0,
      })
      setTimeout(() => router.refresh(), 500)
    } else if (data?.product) {
      toast.success(t('toastAdded', { name: data.product.name }), {
        description: data.prices_found ? t('addSuccess.pricesFound', { count: data.prices_found }) : t('toastNoPrices'),
        duration: 5000,
      })
      router.refresh()
    } else {
      router.refresh()
    }
  }, [router, t])

  const handleEditSave = async (product: ProductRow, updates: Partial<ProductRow>) => {
    try {
      const res = await fetch('/api/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: product.id, ...updates }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      toast.success(t('toastProductModified'), { description: product.name })
      setEditingId(null)
      router.refresh()
    } catch (err) {
      toast.error(tCommon('error'), { description: String(err) })
    }
  }

  const handleDelete = async (product: ProductRow) => {
    try {
      const res = await fetch(`/api/products?id=${product.id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      toast.success(t('toastProductDeleted'), { description: product.name })
      setDeletingProduct(null)
      router.refresh()
    } catch (err) {
      toast.error(t('toastDeleteError'), { description: String(err) })
    }
  }

  const handleToggleActive = async (product: ProductRow) => {
    try {
      const res = await fetch('/api/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: product.id, is_active: !product.is_active }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      toast.success(product.is_active ? t('toastMonitoringDisabled') : t('toastMonitoringEnabled'), { description: product.name })
      setMenuOpenId(null)
      router.refresh()
    } catch (err) {
      toast.error(tCommon('error'), { description: String(err) })
    }
  }

  const summaryCards = [
    { label: t('stats.total'), value: stats.total, icon: Package, color: 'text-blue-400', iconBg: 'bg-blue-500/10' },
    { label: t('stats.active'), value: stats.active, icon: CheckCircle2, color: 'text-emerald-400', iconBg: 'bg-emerald-500/10' },
    { label: t('stats.withData'), value: stats.withCompetitor, icon: BarChart3, color: 'text-violet-400', iconBg: 'bg-violet-500/10' },
    { label: t('stats.moreExpensive'), value: stats.moreExpensive, icon: AlertTriangle, color: stats.moreExpensive > 0 ? 'text-red-400' : 'text-slate-400', iconBg: stats.moreExpensive > 0 ? 'bg-red-500/10' : 'bg-slate-500/10' },
  ]

  return (
    <div className="space-y-8">
      {/* Wow Modal */}
      {wowData && (
        <FirstProductWow
          productName={wowData.productName}
          pricesFound={wowData.pricesFound}
          competitorPrices={wowData.competitorPrices}
          alertsCreated={wowData.alertsCreated}
          onDismiss={() => setWowData(null)}
          t={t}
          fmt={fmt}
        />
      )}

      {/* Delete Confirm */}
      {deletingProduct && (
        <DeleteConfirm
          product={deletingProduct}
          onConfirm={() => handleDelete(deletingProduct)}
          onCancel={() => setDeletingProduct(null)}
          t={t}
          tCommon={tCommon}
          fmt={fmt}
        />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
          <p className="text-sm text-slate-500">
            {t('subtitle', { total: stats.total, active: stats.active })}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {summaryCards.map((stat) => (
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

      {/* Import + ERP Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <ProductImport onSuccess={handleImportSuccess} onManualAddSuccess={handleManualAddSuccess} />
        </div>
        <Link
          href="/settings?tab=integrations"
          className="flex items-center gap-3 rounded-xl border border-blue-500/20 bg-gradient-to-r from-blue-500/10 to-blue-500/5 px-4 py-3 transition-colors hover:border-blue-500/30 sm:w-auto"
        >
          <Server className="h-4 w-4 shrink-0 text-blue-400" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">{t('erpBanner.title')}</p>
            <p className="text-[10px] text-slate-400">{t('erpBanner.desc')}</p>
          </div>
          <ArrowRight className="h-3 w-3 shrink-0 text-blue-400" />
        </Link>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder={t('search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/[0.03] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>
        <div className="flex gap-2">
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as 'all' | 'active' | 'inactive')} className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-slate-300 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50">
            <option value="all">{t('filters.allStatus')}</option>
            <option value="active">{t('filters.active')}</option>
            <option value="inactive">{t('filters.inactive')}</option>
          </select>
          <select value={filterPrice} onChange={(e) => setFilterPrice(e.target.value as 'all' | 'expensive' | 'competitive' | 'no_data')} className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-slate-300 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50">
            <option value="all">{t('filters.allPrices')}</option>
            <option value="expensive">{t('filters.moreExpensive')}</option>
            <option value="competitive">{t('filters.competitive')}</option>
            <option value="no_data">{t('filters.noData')}</option>
          </select>
        </div>
      </div>

      {/* Results count */}
      {(search || filterStatus !== 'all' || filterPrice !== 'all') && (
        <p className="text-xs text-slate-500">
          {t('resultsCount', { count: filtered.length, total: initialProducts.length })}
        </p>
      )}

      {/* Products table */}
      <div className="overflow-visible rounded-xl border border-white/10 bg-white/[0.03]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10">
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.product')}</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.ean')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.ourPrice')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.bestCompetitor')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.gap')}</th>
              <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.stock')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.floor')}</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">{t('columns.targetMargin')}</th>
              <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-slate-500">
                {canEdit ? 'Actions' : t('columns.ean').includes('UPC') ? 'Status' : 'Statut'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="py-16 text-center">
                  <Package className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                  <p className="text-sm text-slate-500">
                    {initialProducts.length === 0 ? t('empty') : t('noMatch')}
                  </p>
                </td>
              </tr>
            )}
            {filtered.map((p) => {
              if (editingId === p.id) {
                return (
                  <EditProductRow
                    key={p.id}
                    product={p}
                    onSave={(updates) => handleEditSave(p, updates)}
                    onCancel={() => setEditingId(null)}
                    onDelete={() => { setEditingId(null); setDeletingProduct(p) }}
                    t={t}
                  />
                )
              }

              const cheapest = cheapestByProduct[p.id]
              const diffPct = cheapest
                ? ((p.our_price - cheapest.price) / cheapest.price) * 100
                : null

              return (
                <tr key={p.id} className="group transition-colors hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <div>
                      <Link href={`/catalogue/${p.id}`} className="font-medium text-white hover:text-blue-400 transition-colors">
                        {p.name}
                      </Link>
                      {(p.brand || p.category) && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {[p.brand, p.category].filter(Boolean).join(' / ')}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.ean}</td>
                  <td className="px-4 py-3 text-right font-semibold text-white">
                    {fmt(p.our_price)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {cheapest ? (
                      <div>
                        <span className="font-semibold text-white">{fmt(cheapest.price)}</span>
                        <p className="mt-0.5 text-xs text-slate-500">{cheapest.competitor_name}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-600">--</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {diffPct !== null ? (
                      <span className={`inline-flex items-center gap-0.5 text-sm font-semibold ${getGapColor(diffPct)}`}>
                        {diffPct > 0.5 ? <ArrowUp className="h-3 w-3" /> : diffPct < -0.5 ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                        {formatPct(diffPct)}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-600">--</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      p.stock_quantity === 0
                        ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                        : p.stock_quantity <= 20
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    }`}>
                      {p.stock_quantity}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-slate-400">
                    {p.min_price ? fmt(p.min_price) : <span className="text-slate-600">--</span>}
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-slate-400">
                    {p.target_margin_pct}%
                  </td>
                  <td className="px-4 py-3 text-center">
                    {canEdit ? (
                      <div className="relative">
                        <button
                          onClick={() => setMenuOpenId(menuOpenId === p.id ? null : p.id)}
                          className="rounded-lg p-1.5 text-slate-500 transition-all hover:bg-white/10 hover:text-white"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {menuOpenId === p.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setMenuOpenId(null)} />
                            <div className="absolute right-0 bottom-full z-20 mb-1 w-48 overflow-hidden rounded-xl border border-white/10 bg-[#0F1729] py-1 shadow-2xl">
                              <button
                                onClick={() => { setEditingId(p.id); setMenuOpenId(null) }}
                                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" /> {tCommon('edit')}
                              </button>
                              <button
                                onClick={() => { handleToggleActive(p); }}
                                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                              >
                                {p.is_active ? (
                                  <><X className="h-3.5 w-3.5" /> {t('disableMonitoring')}</>
                                ) : (
                                  <><CheckCircle2 className="h-3.5 w-3.5" /> {t('enableMonitoring')}</>
                                )}
                              </button>
                              <div className="my-1 border-t border-white/5" />
                              <button
                                onClick={() => { setDeletingProduct(p); setMenuOpenId(null) }}
                                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-red-400 transition-colors hover:bg-red-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> {tCommon('delete')}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        p.is_active
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                      }`}>
                        {p.is_active ? t('active') : t('inactive')}
                      </span>
                    )}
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
