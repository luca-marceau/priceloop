'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Server, Package, X, ArrowRight } from 'lucide-react'
import { useTranslations } from 'next-intl'

interface SetupPromptCardsProps {
  sapConnected: boolean
  productsImported: boolean
}

export default function SetupPromptCards({ sapConnected, productsImported }: SetupPromptCardsProps) {
  const t = useTranslations('setupPrompts')
  const [dismissedSap, setDismissedSap] = useState(false)
  const [dismissedProducts, setDismissedProducts] = useState(false)

  const showSap = !sapConnected && !dismissedSap
  const showProducts = !productsImported && !dismissedProducts

  if (!showSap && !showProducts) return null

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {showSap && (
        <div className="relative rounded-xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 to-blue-500/5 p-5">
          <button
            onClick={() => setDismissedSap(true)}
            className="absolute right-3 top-3 rounded-lg p-1 text-slate-500 transition-colors hover:bg-white/10 hover:text-slate-300"
            aria-label={t('dismiss')}
          >
            <X className="h-4 w-4" />
          </button>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
            <Server className="h-5 w-5 text-blue-400" />
          </div>
          <h3 className="text-sm font-semibold text-white">{t('sapTitle')}</h3>
          <p className="mt-1 text-xs text-slate-400 leading-relaxed">
            {t('sapDescription')}
          </p>
          <Link
            href="/settings?tab=integrations"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-500/20 px-3.5 py-2 text-xs font-medium text-blue-300 transition-colors hover:bg-blue-500/30"
          >
            {t('sapCta')}
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}

      {showProducts && (
        <div className="relative rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-500/10 to-violet-500/5 p-5">
          <button
            onClick={() => setDismissedProducts(true)}
            className="absolute right-3 top-3 rounded-lg p-1 text-slate-500 transition-colors hover:bg-white/10 hover:text-slate-300"
            aria-label={t('dismiss')}
          >
            <X className="h-4 w-4" />
          </button>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-violet-500/10">
            <Package className="h-5 w-5 text-violet-400" />
          </div>
          <h3 className="text-sm font-semibold text-white">{t('productsTitle')}</h3>
          <p className="mt-1 text-xs text-slate-400 leading-relaxed">
            {t('productsDescription')}
          </p>
          <Link
            href="/catalogue"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-violet-500/20 px-3.5 py-2 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-500/30"
          >
            {t('productsCta')}
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}
    </div>
  )
}
