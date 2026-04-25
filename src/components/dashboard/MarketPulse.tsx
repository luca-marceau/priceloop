'use client'

import { TrendingUp, TrendingDown, ArrowRight, Activity } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { formatCurrency } from '@/lib/locale-config'
import { useLocale } from 'next-intl'
import { getEvolutionColor } from '@/lib/utils'
import Link from 'next/link'

export interface PriceMovement {
  product_name: string
  product_id: string
  competitor_name: string
  old_price: number
  new_price: number
  change_pct: number
  our_price: number
  scraped_at: string
}

interface MarketPulseProps {
  movements: PriceMovement[]
  currency: string
}

export function MarketPulse({ movements, currency }: MarketPulseProps) {
  const t = useTranslations('dashboard.marketPulse')
  const locale = useLocale()
  const fmt = (v: number) => formatCurrency(v, locale)

  if (movements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <Activity className="mb-2 h-8 w-8 text-slate-600/50" />
        <p className="text-xs font-medium text-white">{t('noMovements')}</p>
        <p className="mt-0.5 text-[10px] text-slate-500">{t('noMovementsDesc')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {movements.map((m, i) => {
        const isDown = m.change_pct < 0
        const color = getEvolutionColor(m.change_pct)
        const Icon = isDown ? TrendingDown : TrendingUp
        const timeAgo = getTimeAgo(m.scraped_at, locale)

        return (
          <Link
            key={`${m.product_id}-${m.competitor_name}-${i}`}
            href={`/catalogue/${m.product_id}`}
            className="flex items-start gap-3 rounded-lg border border-white/5 bg-white/[0.02] p-3 transition-colors hover:bg-white/[0.04]"
          >
            <div className={`mt-0.5 rounded-lg p-1.5 ${isDown ? 'bg-red-500/10' : 'bg-emerald-500/10'}`}>
              <Icon className={`h-3.5 w-3.5 ${color}`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-xs font-medium text-white">{m.competitor_name}</span>
                <span className="text-[10px] text-slate-600">{timeAgo}</span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{m.product_name}</p>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 line-through">{fmt(m.old_price)}</span>
                <ArrowRight className="h-2.5 w-2.5 text-slate-600" />
                <span className={`text-[11px] font-semibold ${color}`}>{fmt(m.new_price)}</span>
                <span className={`text-[10px] font-bold ${color}`}>
                  ({m.change_pct > 0 ? '+' : ''}{m.change_pct.toFixed(1)}%)
                </span>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

function getTimeAgo(dateStr: string, locale: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)

  if (locale.startsWith('fr')) {
    if (hours < 1) return "à l'instant"
    if (hours < 24) return `il y a ${hours}h`
    if (days === 1) return 'hier'
    return `il y a ${days}j`
  }
  if (hours < 1) return 'just now'
  if (hours < 24) return `${hours}h ago`
  if (days === 1) return 'yesterday'
  return `${days}d ago`
}
