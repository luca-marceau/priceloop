'use client'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import { useTranslations } from 'next-intl'

export interface CaTotalDataPoint {
  month: string
  baseline: number // CA without PriceLoop (estimated from N-1 or pre-activation)
  actual: number   // CA real with PriceLoop
}

interface CaTotalChartProps {
  data: CaTotalDataPoint[]
  activationMonth: string | null
  currency: string
}

export function CaTotalChart({ data, activationMonth, currency }: CaTotalChartProps) {
  const t = useTranslations('performance.caChart')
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

  // Calculate totals
  const totalBaseline = data.reduce((s, d) => s + d.baseline, 0)
  const totalActual = data.reduce((s, d) => s + d.actual, 0)
  const uplift = totalBaseline > 0 ? totalActual - totalBaseline : 0
  const upliftPct = totalBaseline > 0 ? ((totalActual - totalBaseline) / totalBaseline) * 100 : 0

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">{t('title')}</h3>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id="caActualGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>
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
                name === 'baseline' ? t('baseline') : t('actual'),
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
            <Line
              type="monotone"
              dataKey="baseline"
              stroke="rgba(148,163,184,0.5)"
              strokeWidth={1.5}
              strokeDasharray="6 4"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {/* Mini KPIs under chart */}
      <div className="mt-3 flex gap-4 border-t border-white/5 pt-3">
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('baseline')}</p>
          <p className="text-sm font-bold text-slate-400">{totalBaseline.toLocaleString('fr-FR', { maximumFractionDigits: 0 })}{cur}</p>
        </div>
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('actual')}</p>
          <p className="text-sm font-bold text-white">{totalActual.toLocaleString('fr-FR', { maximumFractionDigits: 0 })}{cur}</p>
        </div>
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">{t('uplift')}</p>
          <p className={`text-sm font-bold ${uplift >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {uplift >= 0 ? '+' : ''}{upliftPct.toFixed(1)}%
          </p>
        </div>
      </div>
    </div>
  )
}
