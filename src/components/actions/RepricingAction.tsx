'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X, Loader2, TrendingDown, ArrowRight, Shield, Lock, Server, AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { PriceSuggestion } from '@/types'
import { useRole } from '@/components/providers/RoleProvider'

const strategyColors: Record<string, string> = {
  align: 'text-blue-400',
  undercut: 'text-emerald-400',
  partial_align: 'text-amber-400',
  hold: 'text-slate-400',
  increase: 'text-violet-400',
}

const confidenceDots: Record<string, number> = {
  high: 3,
  medium: 2,
  low: 1,
}

interface RepricingActionProps {
  alertId: string
  productId: string
  currentPrice: number
  suggestion: PriceSuggestion
}

export function RepricingAction({ alertId, productId, currentPrice, suggestion }: RepricingActionProps) {
  const router = useRouter()
  const { canEdit } = useRole()
  const t = useTranslations('repricing')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'dismissed'>('idle')
  const [sapSync, setSapSync] = useState<
    | { status: 'synced' }
    | { status: 'skipped'; reason: string }
    | { status: 'failed'; error: string }
    | null
  >(null)

  const isHold = suggestion.strategy === 'hold'
  const priceChange = suggestion.suggested_price - currentPrice
  const pctChange = currentPrice > 0 ? (priceChange / currentPrice) * 100 : 0
  const strategyColor = strategyColors[suggestion.strategy] ?? strategyColors.hold
  const strategyLabel = t(`strategies.${suggestion.strategy}`)
  const confidenceDotCount = confidenceDots[suggestion.confidence] ?? 2
  const confidenceLabel = t(`confidence.${suggestion.confidence}`)

  async function handleApply() {
    setStatus('loading')
    try {
      const res = await fetch('/api/repricing/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alert_id: alertId,
          product_id: productId,
          new_price: suggestion.suggested_price,
          strategy: suggestion.strategy,
        }),
      })

      if (!res.ok) {
        setStatus('idle')
        return
      }

      // Capture SAP write-back outcome so we can surface "Synced to SAP" or
      // "SAP retry available" without a page refresh.
      try {
        const body = await res.json()
        if (body?.data?.sap_sync) setSapSync(body.data.sap_sync)
      } catch {
        // body missing is fine — UI just hides the SAP badge
      }

      setStatus('success')
      // Give the user a moment to read the SAP sync badge before refreshing.
      setTimeout(() => router.refresh(), 2500)
    } catch {
      setStatus('idle')
    }
  }

  async function handleDismiss() {
    setStatus('loading')
    try {
      await fetch('/api/alerts/dismiss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alert_id: alertId }),
      })
      setStatus('dismissed')
      setTimeout(() => router.refresh(), 1000)
    } catch {
      setStatus('idle')
    }
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
        <div className="flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-400" />
          <span className="text-sm font-medium text-emerald-300">
            {t('priceUpdated', { price: suggestion.suggested_price.toFixed(2) })}
          </span>
        </div>

        {/* SAP sync outcome — only shown when the server attempted a write-back. */}
        {sapSync?.status === 'synced' && (
          <div className="flex items-center gap-2 text-xs text-emerald-300/80">
            <Server className="h-3 w-3" />
            Synced to SAP ✓
          </div>
        )}
        {sapSync?.status === 'failed' && (
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <AlertTriangle className="h-3 w-3" />
            SAP write-back failed · local price updated · retry from settings
          </div>
        )}
      </div>
    )
  }

  if (status === 'dismissed') {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3">
        <X className="h-4 w-4 text-slate-400" />
        <span className="text-sm text-slate-400">{t('alertDismissed')}</span>
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          {/* Strategy badge + confidence */}
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold ${strategyColor}`}>
              {strategyLabel}
            </span>
            <span className="flex items-center gap-1 text-xs text-slate-500">
              {Array.from({ length: 3 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-1.5 rounded-full ${i < confidenceDotCount ? 'bg-blue-400' : 'bg-white/10'}`}
                />
              ))}
              <span className="ml-1">{confidenceLabel}</span>
            </span>
          </div>

          {/* Price suggestion */}
          {!isHold ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400">{currentPrice.toFixed(2)} EUR</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-600" />
              <span className="text-lg font-bold text-white">{suggestion.suggested_price.toFixed(2)} EUR</span>
              <span className={`text-xs font-medium ${priceChange < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                {pctChange > 0 ? '+' : ''}{pctChange.toFixed(1)}%
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-slate-400" />
              <span className="text-sm font-medium text-white">{t('keepPrice', { price: currentPrice.toFixed(2) })}</span>
            </div>
          )}

          {/* Margin info */}
          {suggestion.projected_margin_pct !== null && (
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {suggestion.current_margin_pct !== null && (
                <span>{t('currentMargin', { margin: suggestion.current_margin_pct.toFixed(1) })}</span>
              )}
              {!isHold && (
                <>
                  <span>→</span>
                  <span className={suggestion.projected_margin_pct >= 20 ? 'text-emerald-400' : suggestion.projected_margin_pct >= 10 ? 'text-amber-400' : 'text-red-400'}>
                    {t('afterMargin', { margin: suggestion.projected_margin_pct.toFixed(1) })}
                  </span>
                </>
              )}
            </div>
          )}

          {/* Reasoning */}
          <p className="text-xs text-slate-400">{suggestion.reasoning}</p>
        </div>

        {/* Action buttons */}
        <div className="flex shrink-0 flex-col gap-2">
          {!canEdit ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-slate-500">
              <Lock className="h-3 w-3" />
              {t('readOnly')}
            </div>
          ) : (
            <>
              {!isHold && (
                <button
                  type="button"
                  onClick={handleApply}
                  disabled={status === 'loading'}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
                >
                  {status === 'loading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" />
                  )}
                  {t('apply')}
                </button>
              )}
              <button
                type="button"
                onClick={handleDismiss}
                disabled={status === 'loading'}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                {t('dismiss')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
