import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Bell, Package, AlertTriangle, TrendingDown } from 'lucide-react'
import { formatEur, formatPct, formatDate } from '@/lib/utils'
import type { PriceAlertWithProduct } from '@/types'

const severityConfig: Record<string, { label: string; dot: string; bg: string }> = {
  high: { label: 'Urgent', dot: 'bg-red-400', bg: 'bg-red-500/10 text-red-400 border-red-500/20' },
  medium: { label: 'Moyen', dot: 'bg-amber-400', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  low: { label: 'Faible', dot: 'bg-slate-400', bg: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
}

export default async function DashboardPage() {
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
        <Package className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">Bienvenue sur PriceLoop</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Votre compte n&apos;est pas encore rattaché à une pharmacie.
        </p>
      </div>
    )
  }
  const { pharmacy_id } = pharmacyUser

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const { data: todayAlerts } = await supabase
    .from('price_alerts')
    .select('*, product:products(id, name, ean, brand, category)')
    .eq('pharmacy_id', pharmacy_id)
    .gte('created_at', today.toISOString())
    .order('severity', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(5)

  const { count: totalProducts } = await supabase
    .from('products')
    .select('*', { count: 'exact', head: true })
    .eq('pharmacy_id', pharmacy_id)
    .eq('is_active', true)

  const alerts = (todayAlerts ?? []) as PriceAlertWithProduct[]
  const urgentCount = alerts.filter((a) => a.severity === 'high').length

  const stats = [
    {
      label: "Alertes aujourd'hui",
      value: alerts.length,
      icon: Bell,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: 'Produits surveillés',
      value: totalProducts ?? 0,
      icon: Package,
      color: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10',
    },
    {
      label: 'Alertes urgentes',
      value: urgentCount,
      icon: AlertTriangle,
      color: urgentCount > 0 ? 'text-red-400' : 'text-slate-400',
      iconBg: urgentCount > 0 ? 'bg-red-500/10' : 'bg-slate-500/10',
    },
  ]

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Tableau de bord</h1>
        <p className="text-sm text-slate-500">{formatDate(new Date().toISOString())}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/10 bg-white/[0.03] p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">{stat.label}</p>
              <div className={`rounded-lg ${stat.iconBg} p-2`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </div>
            <p className={`mt-2 text-3xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Today's alerts */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-white">Alertes du jour</h2>
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-12">
            <Bell className="mb-3 h-10 w-10 text-slate-600" />
            <p className="text-sm text-slate-500">
              Aucune alerte aujourd&apos;hui. Vos prix sont compétitifs !
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => {
              const sev = severityConfig[alert.severity] ?? severityConfig.low
              return (
                <div
                  key={alert.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-white/20 hover:bg-white/[0.05]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${sev.bg}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} />
                          {sev.label}
                        </span>
                        <span className="text-sm font-medium text-white">{alert.title}</span>
                      </div>
                      <p className="text-sm text-slate-400">{alert.message}</p>
                      {alert.recommended_action && (
                        <p className="text-xs font-medium text-blue-400">
                          → {alert.recommended_action}
                        </p>
                      )}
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
    </div>
  )
}
