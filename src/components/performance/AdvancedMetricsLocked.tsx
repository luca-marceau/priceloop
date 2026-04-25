'use client'

import { Clock, AlertTriangle, Target, Lock } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { formatCurrency } from '@/lib/locale-config'

interface AdvancedMetricsLockedProps {
  plan: string
  avgReactionTimeHours?: number
  ignoredAlertsValue?: number
  optimalPricePct?: number
  locale: string
}

export function AdvancedMetricsLocked({
  plan,
  avgReactionTimeHours,
  ignoredAlertsValue,
  optimalPricePct,
  locale,
}: AdvancedMetricsLockedProps) {
  const t = useTranslations('performance.advanced')
  const fmt = (v: number) => formatCurrency(v, locale)
  const isUnlocked = plan === 'pro' || plan === 'Pro' || plan === 'enterprise'

  const metrics = [
    {
      label: t('reactionTime'),
      value: isUnlocked && avgReactionTimeHours !== undefined
        ? `${avgReactionTimeHours.toFixed(0)}h`
        : '—',
      desc: t('reactionTimeDesc'),
      icon: Clock,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: t('ignoredAlerts'),
      value: isUnlocked && ignoredAlertsValue !== undefined
        ? fmt(ignoredAlertsValue)
        : '—',
      desc: t('ignoredAlertsDesc'),
      icon: AlertTriangle,
      color: 'text-amber-400',
      iconBg: 'bg-amber-500/10',
    },
    {
      label: t('optimalPrice'),
      value: isUnlocked && optimalPricePct !== undefined
        ? `${optimalPricePct.toFixed(0)}%`
        : '—',
      desc: t('optimalPriceDesc'),
      icon: Target,
      color: 'text-violet-400',
      iconBg: 'bg-violet-500/10',
    },
  ]

  return (
    <div className="relative">
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-3 ${!isUnlocked ? 'opacity-50' : ''}`}>
        {metrics.map((m) => (
          <div key={m.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{m.label}</p>
              <div className={`rounded-lg ${m.iconBg} p-1.5`}>
                <m.icon className={`h-3.5 w-3.5 ${m.color}`} />
              </div>
            </div>
            <p className={`mt-1.5 text-2xl font-bold ${isUnlocked ? m.color : 'text-slate-600'}`}>{m.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{m.desc}</p>
          </div>
        ))}
      </div>

      {!isUnlocked && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Link
            href="/settings?tab=upgrade"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-[#0a0f1e]/90 px-5 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:border-blue-500/30 hover:bg-[#0a0f1e]"
          >
            <Lock className="h-3.5 w-3.5 text-blue-400" />
            {t('upgradeCta')}
          </Link>
        </div>
      )}
    </div>
  )
}
