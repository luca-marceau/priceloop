import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Bell, AlertTriangle } from 'lucide-react'
import { formatEur, formatPct, formatDate } from '@/lib/utils'
import type { PriceAlertWithProduct } from '@/types'

const severityConfig: Record<string, { label: string; dot: string; bg: string }> = {
  high: { label: 'Urgent', dot: 'bg-red-400', bg: 'bg-red-500/10 text-red-400 border-red-500/20' },
  medium: { label: 'Moyen', dot: 'bg-amber-400', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  low: { label: 'Faible', dot: 'bg-slate-400', bg: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
}

const typeLabel: Record<string, string> = {
  price_drop: 'Baisse de prix',
  price_increase: 'Hausse de prix',
  out_of_stock: 'Rupture concurrent',
  new_competitor: 'Nouveau concurrent',
  margin_threat: 'Menace de marge',
}

export default async function AlertsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <AlertTriangle className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">Aucune pharmacie liée</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Votre compte n&apos;est pas encore rattaché à une pharmacie.
          Contactez votre administrateur ou attendez votre invitation.
        </p>
      </div>
    )
  }

  const { data: alerts } = await supabase
    .from('price_alerts')
    .select('*, product:products(id, name, ean, brand, category)')
    .eq('pharmacy_id', pharmacyUser.pharmacy_id)
    .order('created_at', { ascending: false })
    .limit(100)

  const all = (alerts ?? []) as PriceAlertWithProduct[]
  const pending = all.filter((a) => a.status === 'pending')
  const sent = all.filter((a) => a.status === 'sent' || a.status === 'read')
  const dismissed = all.filter((a) => a.status === 'dismissed')

  const tabs = [
    { key: 'pending', label: 'En attente', count: pending.length, items: pending },
    { key: 'sent', label: 'Envoyées', count: sent.length, items: sent },
    { key: 'dismissed', label: 'Ignorées', count: dismissed.length, items: dismissed },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Alertes</h1>
        <p className="text-sm text-slate-500">{all.length} alerte{all.length !== 1 ? 's' : ''} au total</p>
      </div>

      {/* All alerts in sections */}
      {tabs.map((tab) => (
        <div key={tab.key}>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white">
            {tab.label}
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-400">
              {tab.count}
            </span>
          </h2>

          {tab.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-12">
              <Bell className="mb-3 h-10 w-10 text-slate-600" />
              <p className="text-sm text-slate-500">Aucune alerte dans cette catégorie.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tab.items.map((alert) => {
                const sev = severityConfig[alert.severity] ?? severityConfig.low
                return (
                  <div
                    key={alert.id}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-white/20 hover:bg-white/[0.05]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${sev.bg}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} />
                            {sev.label}
                          </span>
                          <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-xs font-medium text-slate-300">
                            {typeLabel[alert.type] ?? alert.type}
                          </span>
                          <span className="text-sm font-medium text-white">{alert.product?.name}</span>
                        </div>
                        <p className="text-sm text-slate-400">{alert.message}</p>
                        {alert.recommended_action && (
                          <p className="text-xs font-medium text-blue-400">→ {alert.recommended_action}</p>
                        )}
                        <p className="text-xs text-slate-600">{formatDate(alert.created_at)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs text-slate-500">Nous</p>
                        <p className="text-sm font-semibold text-white">{formatEur(alert.our_price)}</p>
                        <p className="mt-1 text-xs text-slate-500">{alert.competitor_name}</p>
                        <p className="text-sm font-semibold text-white">{formatEur(alert.competitor_price)}</p>
                        <p className={`mt-1 text-sm font-bold ${alert.price_diff_pct < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                          {formatPct(alert.price_diff_pct)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
