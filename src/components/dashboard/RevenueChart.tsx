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
  Legend,
} from 'recharts'
import { useTranslations } from 'next-intl'

type Period = 'daily' | 'weekly' | 'monthly' | 'yearly'

interface RevenueDataPoint {
  date: string
  base_revenue: number
  optimized_revenue: number
}

interface RevenueChartProps {
  data: RevenueDataPoint[]
  currency: string
}

export function RevenueChart({ data, currency }: RevenueChartProps) {
  const t = useTranslations('dashboard.revenueChart')
  const [period, setPeriod] = useState<Period>('weekly')

  const periods: { key: Period; label: string }[] = [
    { key: 'daily', label: t('daily') },
    { key: 'weekly', label: t('weekly') },
    { key: 'monthly', label: t('monthly') },
    { key: 'yearly', label: t('yearly') },
  ]

  // Aggregate data by period
  const aggregated = aggregateByPeriod(data, period)

  const formatted = aggregated.map(d => ({
    ...d,
    label: formatLabel(d.date, period),
  }))

  const cur = currency === '$' ? '$' : '€'

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03]">
        <p className="text-xs text-slate-500">{t('noData')}</p>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">{t('title')}</h3>
        <div className="flex gap-1 rounded-lg bg-white/[0.05] p-0.5">
          {periods.map(p => (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                period === p.key
                  ? 'bg-white/10 text-white'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={formatted} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id="baseGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#64748b" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#64748b" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="optimizedGradient" x1="0" y1="0" x2="0" y2="1">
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
              tickFormatter={(v: number) => `${cur}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}`}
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
                `${cur}${Number(value).toFixed(2)}`,
                name === 'base_revenue' ? t('withoutReco') : t('withReco'),
              ]}
            />
            <Legend
              formatter={(value: string) =>
                value === 'base_revenue' ? t('withoutReco') : t('withReco')
              }
              wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }}
            />
            <Area
              type="monotone"
              dataKey="base_revenue"
              stroke="#64748b"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="url(#baseGradient)"
            />
            <Area
              type="monotone"
              dataKey="optimized_revenue"
              stroke="#10b981"
              strokeWidth={2}
              fill="url(#optimizedGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function aggregateByPeriod(data: RevenueDataPoint[], period: Period): RevenueDataPoint[] {
  if (data.length === 0) return []

  const buckets = new Map<string, { base: number; optimized: number }>()

  for (const d of data) {
    const key = getBucketKey(d.date, period)
    const existing = buckets.get(key) ?? { base: 0, optimized: 0 }
    existing.base += d.base_revenue
    existing.optimized += d.optimized_revenue
    buckets.set(key, existing)
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => ({
      date: key,
      base_revenue: Math.round(val.base * 100) / 100,
      optimized_revenue: Math.round(val.optimized * 100) / 100,
    }))
}

function getBucketKey(dateStr: string, period: Period): string {
  const d = new Date(dateStr)
  switch (period) {
    case 'daily':
      return dateStr
    case 'weekly': {
      const day = d.getDay()
      const monday = new Date(d)
      monday.setDate(d.getDate() - ((day + 6) % 7))
      return monday.toISOString().split('T')[0]
    }
    case 'monthly':
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    case 'yearly':
      return `${d.getFullYear()}`
  }
}

function formatLabel(dateStr: string, period: Period): string {
  switch (period) {
    case 'daily':
      return new Date(dateStr).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })
    case 'weekly':
      return `S${getWeekNumber(new Date(dateStr))}`
    case 'monthly':
      return new Date(dateStr + '-01').toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
    case 'yearly':
      return dateStr
  }
}

function getWeekNumber(d: Date): number {
  const oneJan = new Date(d.getFullYear(), 0, 1)
  const diff = d.getTime() - oneJan.getTime()
  return Math.ceil(((diff / 86400000) + oneJan.getDay() + 1) / 7)
}
