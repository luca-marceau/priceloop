'use client'

import Link from 'next/link'
import { Server, Upload, ArrowRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { CsvUploadForm } from '@/app/[locale]/(dashboard)/performance/CsvUploadForm'

interface SalesDataBannerProps {
  pharmacyId: string
}

export function SalesDataBanner({ pharmacyId }: SalesDataBannerProps) {
  const t = useTranslations('performance')

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Link
        href="/settings?tab=integrations"
        className="flex flex-1 items-center gap-3 rounded-xl border border-blue-500/20 bg-gradient-to-r from-blue-500/10 to-blue-500/5 px-4 py-2.5 transition-colors hover:border-blue-500/30"
      >
        <Server className="h-4 w-4 shrink-0 text-blue-400" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-white">{t('connectErp')}</p>
          <p className="text-[10px] text-slate-400">{t('connectErpDesc')}</p>
        </div>
        <ArrowRight className="h-3 w-3 shrink-0 text-blue-400" />
      </Link>
      <div className="flex flex-1 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
        <Upload className="h-4 w-4 shrink-0 text-slate-400" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-white">{t('csvImport')}</p>
          <p className="text-[10px] text-slate-400">{t('csvImportDesc')}</p>
        </div>
        <CsvUploadForm pharmacyId={pharmacyId} compact />
      </div>
    </div>
  )
}
