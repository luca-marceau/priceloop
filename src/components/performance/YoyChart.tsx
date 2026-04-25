'use client'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from 'recharts'
import { useTranslations } from 'next-intl'

export interface YoyDataPoint {
  month: string
  prevYear: number
  currentYear: number
}

interface YoyChartProps {
  data: YoyDataPoint[]
  activationMonth: string | null // format "YYYY-MM"
  currency: string
}

export function YoyChart({ data, activationMonth, currency }: YoyChartProps) {
  const t = useTranslations('performance.yoyChart')
  const cur = currency === '$' ? '$' : '€'

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center">
        <p className="text-xs text-slate-500">{t('noData')}</p>
      </div>
    )
  }

  // Find activation month index for reference line
  const activationIdx = activationMonth
    ? data.findIndex(d => d.month === activationMonth)
    : -1

  // Calculate totals for KPIs below chart
  const totalPrev = data.reduce((s, d) => s + d.prevYear, 0)
  const totalCurrent = data.reduce((s, d) => s + d.currentYear, 0)
  const deltaPct = totalPrev > 0 ? ((totalCurrent - totalPrev) / totalPrev) * 100 : 0

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">{t('title')}</h3>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="month"
              tick={{ fill: '#64748b', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748b', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k${cur}` : `${v}${cur}`}
            />
            <Tooltip
              contentStyle={{
                background: '#0f172a',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                fontSize: '11px',
                color: '#e2e8f0',
              }}
              formatter={(value, name) => [
                `${Number(value).toLocaleString('fr-FR', { maximumFractionDigits: 0 })}${cur}`,
                name === 'prevYear' ? t('prevYear') : t('currentYear'),
              ]}
            />
            {activationIdx >= 0 && (
              <ReferenceLine
                x={data[activationIdx].month}
                stroke="#10b981"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: t('activation'),
                  fill: '#10b981',
                  fontSize: 9,
                  position: 'top',
                }}
              />
            )}
            <Bar dataKey="prevYear" fill="rgba(148,163,184,0.3)" radius={[3, 3, 0, 0]} />
            <Bar dataKey="currentYear" fill="rgba(59,130,246,0.6)" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Mini KPIs under chart */}
      <div className="mt-3 flex gap-4 border-t border-white/5 pt-3">
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('prevYear')}</p>
          <p className="text-sm font-bold text-slate-400">{totalPrev.toLocaleString('fr-FR', { maximumFractionDigits: 0 })}{cur}</p>
        </div>
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('currentYear')}</p>
          <p className="text-sm font-bold text-white">{totalCurrent.toLocaleString('fr-FR', { maximumFractionDigits: 0 })}{cur}</p>
        </div>
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('delta')}</p>
          <p className={`text-sm font-bold ${deltaPct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {deltaPct >= 0 ? '+' : ''}{deltaPct.toFixed(1)}%
          </p>
        </div>
      </div>
    </div>
  )
}
