'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X, Loader2, Clock, Lock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRole } from '@/components/providers/RoleProvider'

interface StockActionProps {
  recommendationId: string
  /** If provided, the card shows "Snoozed until" instead of the buttons. */
  snoozedUntilISO?: string | null
}

// Three buttons for stock-style recommendations that have no direct "Apply":
//   Acted    → user resolved it offline (e.g. placed an order)
//   Dismiss  → not relevant
//   Snooze 7d → hide for a week
//
// We mirror the RepricingAction look so the two action styles coexist without
// visual dissonance on the same page.
export function StockAction({ recommendationId, snoozedUntilISO }: StockActionProps) {
  const router = useRouter()
  const { canEdit } = useRole()
  const t = useTranslations('stockAction')
  const [status, setStatus] = useState<'idle' | 'loading' | 'acted' | 'dismissed' | 'snoozed'>('idle')

  // If the reco is already snoozed, render a compact passive state — users can
  // still see it exists but it's not yelling at them.
  const isAlreadySnoozed =
    snoozedUntilISO && new Date(snoozedUntilISO) > new Date()

  async function send(action: 'act' | 'dismiss' | 'snooze') {
    setStatus('loading')
    try {
      const res = await fetch('/api/recommendations/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recommendation_id: recommendationId,
          action,
          days: action === 'snooze' ? 7 : undefined,
        }),
      })
      if (!res.ok) {
        setStatus('idle')
        return
      }
      setStatus(
        action === 'act' ? 'acted' : action === 'dismiss' ? 'dismissed' : 'snoozed',
      )
      setTimeout(() => router.refresh(), 1200)
    } catch {
      setStatus('idle')
    }
  }

  // ── Success states ─────────────────────────────────────────────────────────
  if (status === 'acted') {
    return <SuccessBadge tone="emerald" icon={<Check className="h-3.5 w-3.5" />} label={t('markedActed')} />
  }
  if (status === 'dismissed') {
    return <SuccessBadge tone="slate" icon={<X className="h-3.5 w-3.5" />} label={t('markedDismissed')} />
  }
  if (status === 'snoozed') {
    return <SuccessBadge tone="blue" icon={<Clock className="h-3.5 w-3.5" />} label={t('snoozed7d')} />
  }

  // ── Read-only state for non-editors ─────────────────────────────────────────
  if (!canEdit) {
    return (
      <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs text-slate-500">
        <Lock className="h-3 w-3" />
        {t('readOnly')}
      </div>
    )
  }

  // ── Already snoozed — show passive hint instead of buttons ─────────────────
  if (isAlreadySnoozed && snoozedUntilISO) {
    return (
      <div className="flex items-center gap-1.5 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-1.5 text-xs text-blue-300">
        <Clock className="h-3 w-3" />
        {t('currentlySnoozed', { until: new Date(snoozedUntilISO).toLocaleDateString() })}
      </div>
    )
  }

  // ── Default: three action buttons ──────────────────────────────────────────
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => send('act')}
        disabled={status === 'loading'}
        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
      >
        {status === 'loading' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        {t('markActed')}
      </button>
      <button
        type="button"
        onClick={() => send('snooze')}
        disabled={status === 'loading'}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] disabled:opacity-50"
      >
        <Clock className="h-3.5 w-3.5" />
        {t('snooze')}
      </button>
      <button
        type="button"
        onClick={() => send('dismiss')}
        disabled={status === 'loading'}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
      >
        <X className="h-3.5 w-3.5" />
        {t('dismiss')}
      </button>
    </div>
  )
}

function SuccessBadge({
  tone,
  icon,
  label,
}: {
  tone: 'emerald' | 'slate' | 'blue'
  icon: React.ReactNode
  label: string
}) {
  const classes =
    tone === 'emerald'
      ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-300'
      : tone === 'blue'
        ? 'border-blue-500/20 bg-blue-500/5 text-blue-300'
        : 'border-white/10 bg-white/[0.02] text-slate-400'
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${classes}`}>
      {icon}
      {label}
    </div>
  )
}
