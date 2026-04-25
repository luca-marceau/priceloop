'use client'

import { useState, useRef } from 'react'
import { Upload, CheckCircle2, AlertCircle, Loader2, Download, Lock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { SalesImportResult } from '@/types'
import { useRole } from '@/components/providers/RoleProvider'

interface CsvUploadFormProps {
  pharmacyId: string
  compact?: boolean
}

export function CsvUploadForm({ pharmacyId, compact }: CsvUploadFormProps) {
  const { canEdit } = useRole()
  const t = useTranslations('performance.csvUpload')
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle')
  const [result, setResult] = useState<SalesImportResult | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) return

    setStatus('uploading')
    setResult(null)
    setErrorMsg('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const res = await fetch('/api/integrations/sales', {
        method: 'POST',
        headers: { 'x-api-key': pharmacyId },
        body: formData,
      })

      const json = await res.json()

      if (!res.ok) {
        setStatus('error')
        setErrorMsg(json.error ?? t('unknownError'))
        return
      }

      setResult(json.data)
      setStatus('success')
      if (fileRef.current) fileRef.current.value = ''
    } catch {
      setStatus('error')
      setErrorMsg(t('networkError'))
    }
  }

  // Compact mode: just a small upload button inline
  if (compact) {
    if (!canEdit) return null

    return (
      <form onSubmit={handleUpload} className="shrink-0">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv"
          className="hidden"
          onChange={() => {
            if (fileRef.current?.files?.[0]) {
              const form = fileRef.current.closest('form')
              if (form) form.requestSubmit()
            }
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={status === 'uploading'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[10px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
        >
          {status === 'uploading' ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : status === 'success' ? (
            <CheckCircle2 className="h-3 w-3 text-emerald-400" />
          ) : (
            <Upload className="h-3 w-3" />
          )}
          {status === 'uploading' ? t('importing') : status === 'success' ? t('rowsImported', { count: result?.inserted ?? 0 }) : t('import')}
        </button>
      </form>
    )
  }

  // Full mode
  return (
    <form onSubmit={handleUpload} className="space-y-3">
      <a
        href="/templates/sales-import-template.csv"
        download
        className="inline-flex items-center gap-1.5 text-xs text-blue-400 transition-colors hover:text-blue-300"
      >
        <Download className="h-3 w-3" />
        {t('downloadTemplate')}
      </a>

      {!canEdit ? (
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-slate-500">
          <Lock className="h-3 w-3" />
          {t('adminOnly')}
        </div>
      ) : (
        <>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv"
              className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-500/10 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-blue-400 file:transition-colors hover:file:bg-blue-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={status === 'uploading'}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            {status === 'uploading' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {status === 'uploading' ? t('importing') : t('import')}
          </button>

          {status === 'success' && result && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div className="text-xs text-emerald-300">
                <p className="font-medium">{t('rowsImported', { count: result.inserted })}</p>
                {result.skipped > 0 && <p>{t('skipped', { count: result.skipped })}</p>}
                {result.errors.length > 0 && (
                  <p className="text-amber-400">{t('errors', { count: result.errors.length })}</p>
                )}
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <p className="text-xs text-red-300">{errorMsg}</p>
            </div>
          )}
        </>
      )}
    </form>
  )
}
