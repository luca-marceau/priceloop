'use client'

import { TrendingUp, Zap, BarChart3, Package } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { formatCurrency } from '@/lib/locale-config'

interface KpiHeroRowProps {
  upliftMonthly: number
  roiVsSub: number
  roiPayedOff: boolean
  subscriptionCost: number
  actionsCount: number
  catalogueCoveredPct: number
  locale: string
}

export function KpiHeroRow({
  upliftMonthly,
  roiVsSub,
  roiPayedOff,
  subscriptionCost,
  actionsCount,
  catalogueCoveredPct,
  locale,
}: KpiHeroRowProps) {
  const t = useTranslations('performance')
  const fmt = (v: number) => formatCurrency(v, locale)

  const kpis = [
    {
      label: t('kpi.uplift'),
      value: upliftMonthly !== 0 ? `+${fmt(upliftMonthly)}` : '—',
      subtext: upliftMonthly > 0 ? t('kpi.upliftPositive') : t('kpi.upliftNeutral'),
      icon: TrendingUp,
      color: upliftMonthly > 0 ? 'text-emerald-400' : 'text-slate-400',
      iconBg: upliftMonthly > 0 ? 'bg-emerald-500/10' : 'bg-slate-500/10',
    },
    {
      label: t('kpi.roiVsSub'),
      value: roiVsSub > 0 ? `x${roiVsSub.toFixed(1)}` : '—',
      subtext: roiPayedOff ? t('kpi.roiPositive') : t('kpi.roiBuilding', { cost: fmt(subscriptionCost) }),
      icon: Zap,
      color: roiPayedOff ? 'text-emerald-400' : 'text-amber-400',
      iconBg: roiPayedOff ? 'bg-emerald-500/10' : 'bg-amber-500/10',
    },
    {
      label: t('kpi.adjustments'),
      value: actionsCount.toString(),
      subtext: t('kpi.adjustmentsDesc'),
      icon: BarChart3,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: t('kpi.catalogueCovered'),
      value: `${catalogueCoveredPct.toFixed(0)}%`,
      subtext: t('kpi.catalogueCoveredDesc'),
      icon: Package,
      color: catalogueCoveredPct >= 50 ? 'text-emerald-400' : catalogueCoveredPct >= 20 ? 'text-amber-400' : 'text-slate-400',
      iconBg: catalogueCoveredPct >= 50 ? 'bg-emerald-500/10' : catalogueCoveredPct >= 20 ? 'bg-amber-500/10' : 'bg-slate-500/10',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {kpis.map((kpi) => (
        <div key={kpi.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{kpi.label}</p>
            <div className={`rounded-lg ${kpi.iconBg} p-1.5`}>
              <kpi.icon className={`h-3.5 w-3.5 ${kpi.color}`} />
            </div>
          </div>
          <p className={`mt-1.5 text-2xl font-bold ${kpi.color}`}>{kpi.value}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{kpi.subtext}</p>
        </div>
      ))}
    </div>
  )
}
