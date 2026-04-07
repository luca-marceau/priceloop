'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X, Loader2, TrendingDown, ArrowRight, Shield, Lock } from 'lucide-react'
import type { PriceSuggestion } from '@/types'
import { useRole } from '@/components/providers/RoleProvider'

const strategyLabels: Record<string, { label: string; color: string }> = {
  align: { label: 'Alignement', color: 'text-blue-400' },
  undercut: { label: 'Agressif', color: 'text-emerald-400' },
  partial_align: { label: 'Partiel', color: 'text-amber-400' },
  hold: { label: 'Maintien', color: 'text-slate-400' },
  increase: { label: 'Hausse', color: 'text-violet-400' },
}

const confidenceLabels: Record<string, { label: string; dots: number }> = {
  high: { label: 'Confiance elevee', dots: 3 },
  medium: { label: 'Confiance moyenne', dots: 2 },
  low: { label: 'Confiance faible', dots: 1 },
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
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'dismissed'>('idle')

  const isHold = suggestion.strategy === 'hold'
  const priceChange = suggestion.suggested_price - currentPrice
  const pctChange = currentPrice > 0 ? (priceChange / currentPrice) * 100 : 0
  const strategyInfo = strategyLabels[suggestion.strategy] ?? strategyLabels.hold
  const confidenceInfo = confidenceLabels[suggestion.confidence] ?? confidenceLabels.medium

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

      setStatus('success')
      setTimeout(() => router.refresh(), 1500)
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
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
        <Check className="h-4 w-4 text-emerald-400" />
        <span className="text-sm font-medium text-emerald-300">
          Prix mis a jour a {suggestion.suggested_price.toFixed(2)} EUR
        </span>
      </div>
    )
  }

  if (status === 'dismissed') {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3">
        <X className="h-4 w-4 text-slate-400" />
        <span className="text-sm text-slate-400">Alerte ignoree</span>
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          {/* Strategy badge + confidence */}
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold ${strategyInfo.color}`}>
              {strategyInfo.label}
            </span>
            <span className="flex items-center gap-1 text-xs text-slate-500">
              {Array.from({ length: 3 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-1.5 rounded-full ${i < confidenceInfo.dots ? 'bg-blue-400' : 'bg-white/10'}`}
                />
              ))}
              <span className="ml-1">{confidenceInfo.label}</span>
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
              <span className="text-sm font-medium text-white">Maintenir {currentPrice.toFixed(2)} EUR</span>
            </div>
          )}

          {/* Margin info */}
          {suggestion.projected_margin_pct !== null && (
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {suggestion.current_margin_pct !== null && (
                <span>Marge actuelle : {suggestion.current_margin_pct.toFixed(1)}%</span>
              )}
              {!isHold && (
                <>
                  <span>→</span>
                  <span className={suggestion.projected_margin_pct >= 20 ? 'text-emerald-400' : suggestion.projected_margin_pct >= 10 ? 'text-amber-400' : 'text-red-400'}>
                    Apres : {suggestion.projected_margin_pct.toFixed(1)}%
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
              Lecture seule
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
                  Appliquer
                </button>
              )}
              <button
                type="button"
                onClick={handleDismiss}
                disabled={status === 'loading'}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                Ignorer
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
