'use client'

import { CheckCircle2, Clock, Package, Zap } from 'lucide-react'
import { useTranslations } from 'next-intl'

export interface NorthstarStatus {
  daysActive: number
  daysRequired: number
  skusCovered: number
  skusRequired: number
  triggersCount: number
  qualified: boolean
}

interface NorthstarCardProps {
  status: NorthstarStatus
}

export function NorthstarCard({ status }: NorthstarCardProps) {
  const t = useTranslations('performance.northstar')

  const criteria = [
    {
      label: t('daysActive'),
      current: status.daysActive,
      target: status.daysRequired,
      pct: Math.min(100, (status.daysActive / status.daysRequired) * 100),
      done: status.daysActive >= status.daysRequired,
      icon: Clock,
      detail: t('daysDetail', { current: status.daysActive, target: status.daysRequired }),
    },
    {
      label: t('skusCovered'),
      current: status.skusCovered,
      target: status.skusRequired,
      pct: Math.min(100, (status.skusCovered / status.skusRequired) * 100),
      done: status.skusCovered >= status.skusRequired,
      icon: Package,
      detail: t('skusDetail', { current: status.skusCovered, target: status.skusRequired }),
    },
    {
      label: t('triggered'),
      current: status.triggersCount,
      target: 1,
      pct: status.triggersCount >= 1 ? 100 : 0,
      done: status.triggersCount >= 1,
      icon: Zap,
      detail: status.triggersCount >= 1 ? t('triggeredDone') : t('triggeredPending'),
    },
  ]

  const badgeColor = status.qualified
    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
    : criteria.some(c => c.pct > 0)
      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
      : 'bg-slate-500/10 text-slate-400 border-slate-500/20'

  const badgeLabel = status.qualified
    ? t('qualified')
    : criteria.some(c => c.pct > 0)
      ? t('inProgress')
      : t('notStarted')

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">{t('title')}</h3>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${badgeColor}`}>
          {status.qualified && <CheckCircle2 className="h-3 w-3" />}
          {badgeLabel}
        </span>
      </div>

      <div className="space-y-3">
        {criteria.map((c) => (
          <div key={c.label}>
            <div className="mb-1 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <c.icon className={`h-3 w-3 ${c.done ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span className="text-xs font-medium text-slate-300">{c.label}</span>
              </div>
              <span className={`text-[10px] font-medium ${c.done ? 'text-emerald-400' : 'text-slate-500'}`}>
                {c.detail}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${c.done ? 'bg-emerald-500/60' : 'bg-blue-500/40'}`}
                style={{ width: `${c.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
