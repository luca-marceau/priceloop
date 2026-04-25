'use client'

import { useState } from 'react'
import { Server, Upload, ArrowRight, FileSpreadsheet } from 'lucide-react'
import { useTranslations } from 'next-intl'
import ProductImport from '@/components/products/ProductImport'
import { SapConnectFlow } from './SapConnectFlow'

export type ConnectionMode = 'csv' | 'sap'

interface Step1ConnectProps {
  onComplete: (mode: ConnectionMode) => void
}

export function Step1Connect({ onComplete }: Step1ConnectProps) {
  const t = useTranslations('onboarding.step1')
  const [mode, setMode] = useState<ConnectionMode | null>(null)

  // ── CSV Import sub-view ─────────────────────────────────────────────────────
  if (mode === 'csv') {
    return (
      <div className="space-y-5">
        <div>
          <button
            onClick={() => setMode(null)}
            className="mb-3 text-xs text-slate-500 hover:text-slate-300 transition-colors"
          >
            ← {t('back')}
          </button>
          <h2 className="text-xl font-semibold text-white">{t('csvTitle')}</h2>
          <p className="mt-1 text-sm text-slate-400">{t('csvSubtitle')}</p>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-blue-500/20 bg-blue-500/5 px-4 py-3">
          <FileSpreadsheet className="h-5 w-5 shrink-0 text-blue-400" />
          <div className="text-sm">
            <p className="font-medium text-blue-300">{t('csvTemplateHint')}</p>
            <p className="text-slate-400">
              <a href="/template-import-produits.xlsx" download className="text-blue-400 hover:underline">
                {t('csvTemplateDownload')}
              </a>{' '}
              {t('csvTemplateSuffix')}
            </p>
          </div>
        </div>

        <ProductImport onSuccess={() => onComplete('csv')} />
      </div>
    )
  }

  // ── SAP Connection sub-view — uses the new 3-panel trust flow ──────────────
  if (mode === 'sap') {
    return (
      <SapConnectFlow
        onBack={() => setMode(null)}
        onComplete={() => onComplete('sap')}
      />
    )
  }

  // ── Main choice view ────────────────────────────────────────────────────────
  const options: Array<{
    id: ConnectionMode
    icon: typeof Server
    iconColor: string
    iconBg: string
    borderHover: string
    title: string
    description: string
    badge?: string
  }> = [
    {
      id: 'csv',
      icon: Upload,
      iconColor: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
      borderHover: 'hover:border-blue-500/40 hover:bg-blue-500/5',
      title: t('csvCardTitle'),
      description: t('csvCardDescription'),
      badge: t('csvBadge'),
    },
    {
      id: 'sap',
      icon: Server,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10',
      borderHover: 'hover:border-emerald-500/40 hover:bg-emerald-500/5',
      title: t('sapCardTitle'),
      description: t('sapCardDescription'),
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">{t('subtitle')}</p>
      </div>

      <div className="space-y-3">
        {options.map((opt) => (
          <button
            key={opt.id}
            onClick={() => setMode(opt.id)}
            className={`group flex w-full items-center gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-left transition-all ${opt.borderHover}`}
          >
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${opt.iconBg}`}>
              <opt.icon className={`h-5 w-5 ${opt.iconColor}`} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-white">{opt.title}</p>
                {opt.badge && (
                  <span className={`inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium ${opt.iconColor}`}>
                    {opt.badge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{opt.description}</p>
            </div>
            <ArrowRight className={`h-4 w-4 shrink-0 text-slate-600 transition-colors group-hover:${opt.iconColor}`} />
          </button>
        ))}
      </div>

      <p className="text-center text-xs text-slate-600">{t('helpText')}</p>
    </div>
  )
}
