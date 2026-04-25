'use client'

import { useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import { useTranslations } from 'next-intl'

type Period = 'weekly' | 'monthly' | 'yearly'

interface RoiCumulChartProps {
  data: Array<{ date: string; cumulative_impact: number }>
  subscriptionCost: number
  currency: string
}

export function RoiCumulChart({ data, subscriptionCost, currency }: RoiCumulChartProps) {
  const t = useTranslations('performance.roiChart')
  const [period, setPeriod] = useState<Period>('monthly')

  const aggregated = aggregateByPeriod(data, period)
  const cur = currency === '$' ? '$' : '€'

  const periods: { key: Period; label: string }[] = [
    { key: 'weekly', label: t('weekly') },
    { key: 'monthly', label: t('monthly') },
    { key: 'yearly', label: t('yearly') },
  ]

  // Build subscription cost cumulative line data
  const subCostLine = subscriptionCost > 0 ? buildSubCostLine(aggregated, subscriptionCost, period) : []

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">{t('title')}</h3>
        <div className="flex gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-0.5">
          {periods.map((p) => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              className={`rounded-md px-2.5 py-1 text-[10px] font-medium transition-colors ${
                period === p.key
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {aggregated.length === 0 ? (
        <div className="flex h-48 items-center justify-center">
          <p className="text-xs text-slate-500">{t('noData')}</p>
        </div>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={aggregated} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
              <defs>
                <linearGradient id="roiCumulGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#64748b', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#64748b', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v.toFixed(0)}${cur}`}
              />
              <Tooltip
                contentStyle={{
                  background: '#0f172a',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  fontSize: '11px',
                  color: '#e2e8f0',
                }}
                formatter={(value) => [`${Number(value).toFixed(2)}${cur}`, t('tooltipLabel')]}
              />
              {/* Subscription cost reference line */}
              {subscriptionCost > 0 && (
                <ReferenceLine
                  y={subscriptionCost}
                  stroke="#f59e0b"
                  strokeDasharray="6 4"
                  strokeWidth={1.5}
                  label={{
                    value: `${t('subscriptionLine')} (${subscriptionCost}${cur}/m)`,
                    fill: '#f59e0b',
                    fontSize: 9,
                    position: 'insideTopRight',
                  }}
                />
              )}
              <Area
                type="monotone"
                dataKey="cumulative_impact"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#roiCumulGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

// ── Period aggregation ──────────────────────────────────────────────────────

function aggregateByPeriod(
  data: Array<{ date: string; cumulative_impact: number }>,
  period: Period,
): Array<{ label: string; cumulative_impact: number }> {
  if (data.length === 0) return []

  const buckets = new Map<string, number>()
  const labelMap = new Map<string, string>()

  for (const d of data) {
    const dt = new Date(d.date)
    let key: string
    let label: string

    switch (period) {
      case 'weekly': {
        const jan1 = new Date(dt.getFullYear(), 0, 1)
        const weekNum = Math.ceil(((dt.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7)
        key = `${dt.getFullYear()}-W${weekNum}`
        label = `S${weekNum}`
        break
      }
      case 'monthly': {
        key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
        label = dt.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
        break
      }
      case 'yearly': {
        key = `${dt.getFullYear()}`
        label = `${dt.getFullYear()}`
        break
      }
    }

    const existing = buckets.get(key)
    if (existing === undefined || d.cumulative_impact > existing) {
      buckets.set(key, d.cumulative_impact)
    }
    if (!labelMap.has(key)) labelMap.set(key, label)
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => ({
      label: labelMap.get(key) ?? key,
      cumulative_impact: Math.round(value * 100) / 100,
    }))
}

function buildSubCostLine(
  data: Array<{ label: string; cumulative_impact: number }>,
  monthlyCost: number,
  period: Period,
): Array<{ label: string; cost: number }> {
  return data.map((d, i) => ({
    label: d.label,
    cost: monthlyCost * (i + 1) * (period === 'weekly' ? 0.25 : period === 'yearly' ? 12 : 1),
  }))
}
