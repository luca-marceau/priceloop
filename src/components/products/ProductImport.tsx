'use client'

import { useState, useRef, useCallback } from 'react'
import { Upload, Plus, FileSpreadsheet, AlertCircle, CheckCircle2, X, Loader2 } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'
import type { CsvImportResult } from '@/types'

// ─── CSV Upload ──────────────────────────────────────────────────────
function CsvUpload({ onSuccess, t, tCommon }: { onSuccess: () => void; t: ReturnType<typeof useTranslations<'productImport'>>; tCommon: ReturnType<typeof useTranslations<'common'>> }) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<CsvImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = useCallback(async (file: File) => {
    setUploading(true)
    setResult(null)
    setError(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await fetch('/api/products/import', { method: 'POST', body: formData })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? tCommon('error'))
        if (json.data) setResult(json.data)
        return
      }
      setResult(json.data)
      onSuccess()
    } catch {
      setError(tCommon('networkError'))
    } finally {
      setUploading(false)
    }
  }, [onSuccess, tCommon])

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [handleFile],
  )

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-8 transition-colors ${
          dragging
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-white/10 hover:border-white/20 hover:bg-white/[0.03]'
        }`}
      >
        {uploading ? (
          <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
        ) : (
          <Upload className="h-8 w-8 text-slate-500" />
        )}
        <div className="text-center">
          <p className="text-sm font-medium text-slate-300">
            {uploading ? t('importing') : t('dragDrop')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {t('dragDropHint')}
          </p>
        </div>
        <input ref={fileRef} type="file" accept=".csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f) }} className="hidden" />
      </div>

      {result && (
        <div className={`rounded-lg border p-4 ${
          result.errors.length > 0 ? 'border-amber-500/30 bg-amber-500/10' : 'border-emerald-500/30 bg-emerald-500/10'
        }`}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <p className="text-sm font-medium text-emerald-300">
              {t('imported', { count: result.success })}
            </p>
          </div>
          {result.errors.length > 0 && (
            <div className="mt-3 space-y-1">
              <p className="flex items-center gap-1 text-xs font-medium text-amber-400">
                <AlertCircle className="h-3 w-3" />
                {t('errors', { count: result.errors.length })}
              </p>
              <ul className="max-h-32 overflow-y-auto text-xs text-amber-300/70">
                {result.errors.slice(0, 10).map((err, i) => (
                  <li key={i}>{err.message}</li>
                ))}
                {result.errors.length > 10 && <li>… +{result.errors.length - 10}</li>}
              </ul>
            </div>
          )}
        </div>
      )}

      {error && !result && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="flex items-center justify-between rounded-lg bg-white/[0.03] p-3">
        <p className="text-xs text-slate-500">
          <FileSpreadsheet className="mr-1 inline h-3 w-3" />
          {t('requiredColumns')}
        </p>
        <a href="/template-import-produits.xlsx" download className="shrink-0 text-xs font-medium text-blue-400 hover:text-blue-300">
          {t('downloadTemplate')}
        </a>
      </div>
    </div>
  )
}

// ─── Manual Add Form ─────────────────────────────────────────────────
function ManualAddForm({ onSuccess, t, tCommon }: { onSuccess: (data?: { product?: { name: string }; prices_found?: number; competitor_prices?: { competitor_name: string; price: number }[]; alerts_created?: number }) => void; t: ReturnType<typeof useTranslations<'productImport'>>; tCommon: ReturnType<typeof useTranslations<'common'>> }) {
  const locale = useLocale()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    const fd = new FormData(e.currentTarget)
    const body = {
      name: fd.get('name'), ean: fd.get('ean'), brand: fd.get('brand'),
      category: fd.get('category'), our_price: fd.get('our_price'),
      cost_price: fd.get('cost_price') || null, min_price: fd.get('min_price') || null,
      target_margin_pct: fd.get('target_margin_pct') || '30',
    }

    try {
      const res = await fetch('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const json = await res.json()
      if (!res.ok) { setError(json.error); return }
      setSuccess(true)
      formRef.current?.reset()
      onSuccess({
        product: json.data,
        prices_found: json.prices_found,
        competitor_prices: json.competitor_prices,
        alerts_created: json.alerts_created,
      })
      setTimeout(() => setSuccess(false), 3000)
    } catch { setError(tCommon('networkError')) } finally { setLoading(false) }
  }

  const inputClass = 'w-full rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50'

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">{t('form.name')}</label>
          <input name="name" required placeholder="Effaclar Duo+ 40ml" className={inputClass} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">{t('form.ean')}</label>
          <input name="ean" required placeholder={locale === 'en-US' ? '850232005096' : '3337875598071'} className={inputClass} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">{t('form.ourPrice')}</label>
          <input name="our_price" required placeholder="15.90" className={inputClass} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">
            {t('form.costPrice')}
            <span className="ml-1 text-blue-400">{t('form.costPriceRecommended')}</span>
          </label>
          <input name="cost_price" placeholder="9.50" className={`${inputClass} border-blue-500/20`} />
          <p className="mt-1 text-[10px] text-slate-600">{t('form.costPriceHint')}</p>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">{t('form.brand')}</label>
          <input name="brand" placeholder="La Roche-Posay" className={inputClass} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">{t('form.category')}</label>
          <input name="category" placeholder="Soin visage" className={inputClass} />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">
            {t('form.floorPrice')}
          </label>
          <input name="min_price" placeholder="12.00" className={inputClass} />
          <p className="mt-1 text-[10px] text-slate-600">{t('form.floorPriceHint')}</p>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-400">{t('form.targetMargin')}</label>
          <input name="target_margin_pct" placeholder="30" defaultValue="30" className={inputClass} />
        </div>
      </div>

      {error && <div className="flex items-center gap-2 text-sm text-red-400"><AlertCircle className="h-4 w-4" /> {error}</div>}
      {success && <div className="flex items-center gap-2 text-sm text-emerald-400"><CheckCircle2 className="h-4 w-4" /> {t('productAdded')}</div>}

      <button type="submit" disabled={loading} className="flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-400 disabled:opacity-50">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        {t('addProduct')}
      </button>
    </form>
  )
}

// ─── Main Component ──────────────────────────────────────────────────
type Tab = 'csv' | 'manual'

interface ProductImportProps {
  onSuccess: () => void
  onManualAddSuccess?: (data?: { product?: { name: string }; prices_found?: number; competitor_prices?: { competitor_name: string; price: number }[]; alerts_created?: number }) => void
}

export default function ProductImport({ onSuccess, onManualAddSuccess }: ProductImportProps) {
  const t = useTranslations('productImport')
  const tCommon = useTranslations('common')
  const [activeTab, setActiveTab] = useState<Tab>('csv')
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <div className="flex gap-3">
        <button onClick={() => { setOpen(true); setActiveTab('csv') }} className="flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-400">
          <Upload className="h-4 w-4" /> {t('importCsv')}
        </button>
        <button onClick={() => { setOpen(true); setActiveTab('manual') }} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white">
          <Plus className="h-4 w-4" /> {t('addManual')}
        </button>
      </div>
    )
  }

  const handleManualSuccess = onManualAddSuccess ?? onSuccess

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-1 rounded-lg bg-white/[0.05] p-1">
          <button onClick={() => setActiveTab('csv')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${activeTab === 'csv' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'}`}>
            <FileSpreadsheet className="mr-1.5 inline h-4 w-4" /> {t('tabs.csv')}
          </button>
          <button onClick={() => setActiveTab('manual')} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${activeTab === 'manual' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'}`}>
            <Plus className="mr-1.5 inline h-4 w-4" /> {t('tabs.manual')}
          </button>
        </div>
        <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-6">
        {activeTab === 'csv' ? <CsvUpload onSuccess={onSuccess} t={t} tCommon={tCommon} /> : <ManualAddForm onSuccess={handleManualSuccess} t={t} tCommon={tCommon} />}
      </div>
    </div>
  )
}
