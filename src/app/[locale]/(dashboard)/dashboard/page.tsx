import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  LayoutDashboard, Bell, Package, AlertTriangle, TrendingDown,
  TrendingUp, Eye, Zap, ArrowRight, ShieldAlert, Store, BarChart3, Activity,
} from 'lucide-react'
import { formatPct } from '@/lib/utils'
import { formatCurrency, formatLocalDate } from '@/lib/locale-config'
import { getTranslations, getLocale } from 'next-intl/server'
import type { PriceAlertWithProduct } from '@/types'
import SetupPromptCards from '@/components/dashboard/SetupPromptCards'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const t = await getTranslations('dashboard')
  const tSev = await getTranslations('severity')
  const locale = await getLocale()

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <LayoutDashboard className="mb-4 h-12 w-12 text-slate-600" />
        <h1 className="text-xl font-bold text-white">{t('welcome')}</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {t('noPharmacy')}
        </p>
      </div>
    )
  }

  const { pharmacy_id } = pharmacyUser

  // Fetch pharmacy setup status
  const { data: pharmacy } = await supabase
    .from('pharmacies')
    .select('sap_connected, products_imported')
    .eq('id', pharmacy_id)
    .single()

  const sapConnected = pharmacy?.sap_connected ?? false
  const productsImported = pharmacy?.products_imported ?? false

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [
    { data: todayAlerts },
    { count: totalProducts },
    { count: activeProducts },
    { count: pendingAlerts },
    { count: alertsThisWeek },
    { data: recentRoi },
  ] = await Promise.all([
    supabase
      .from('price_alerts')
      .select('*, product:products(id, name, ean, brand, category)')
      .eq('pharmacy_id', pharmacy_id)
      .gte('created_at', today.toISOString())
      .order('severity', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id),
    supabase
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id)
      .eq('is_active', true),
    supabase
      .from('price_alerts')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id)
      .eq('status', 'pending'),
    supabase
      .from('price_alerts')
      .select('*', { count: 'exact', head: true })
      .eq('pharmacy_id', pharmacy_id)
      .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
    supabase
      .from('roi_events')
      .select('estimated_monthly_impact')
      .eq('pharmacy_id', pharmacy_id)
      .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()),
  ])

  const alerts = (todayAlerts ?? []) as PriceAlertWithProduct[]
  const urgentCount = alerts.filter(a => a.severity === 'high').length
  const monthlyImpact = (recentRoi ?? []).reduce((sum, e) => sum + (e.estimated_monthly_impact ?? 0), 0)
  const fmt = (v: number) => formatCurrency(v, locale)

  const severityConfig: Record<string, { label: string; dot: string; bg: string }> = {
    high: { label: tSev('high'), dot: 'bg-red-400', bg: 'bg-red-500/10 text-red-400 border-red-500/20' },
    medium: { label: tSev('medium'), dot: 'bg-amber-400', bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    low: { label: tSev('low'), dot: 'bg-slate-400', bg: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
  }

  const stats = [
    {
      label: t('productsMonitored'),
      value: `${activeProducts ?? 0}`,
      subtext: `${totalProducts ?? 0} total`,
      icon: Package,
      color: 'text-blue-400',
      iconBg: 'bg-blue-500/10',
    },
    {
      label: t('pendingActions'),
      value: `${pendingAlerts ?? 0}`,
      subtext: urgentCount > 0 ? t('urgentCount', { count: urgentCount }) : t('noUrgent'),
      icon: Zap,
      color: (pendingAlerts ?? 0) > 0 ? 'text-amber-400' : 'text-emerald-400',
      iconBg: (pendingAlerts ?? 0) > 0 ? 'bg-amber-500/10' : 'bg-emerald-500/10',
      href: '/actions',
    },
    {
      label: t('alertsThisWeek'),
      value: `${alertsThisWeek ?? 0}`,
      subtext: `${alerts.length} ${t('today')}`,
      icon: Bell,
      color: 'text-violet-400',
      iconBg: 'bg-violet-500/10',
    },
    {
      label: t('monthlyImpact'),
      value: fmt(monthlyImpact),
      subtext: monthlyImpact > 0 ? t('estimatedGains') : t.raw('noData') ?? '',
      icon: TrendingUp,
      color: monthlyImpact > 0 ? 'text-emerald-400' : 'text-slate-400',
      iconBg: monthlyImpact > 0 ? 'bg-emerald-500/10' : 'bg-slate-500/10',
      href: '/performance',
    },
  ]

  const quickLinks = [
    { label: t('quickLinks.actions'), description: `${pendingAlerts ?? 0}`, href: '/actions', icon: Zap, color: 'text-blue-400' },
    { label: t('quickLinks.veille'), description: t('quickLinks.comparateur'), href: '/veille', icon: Eye, color: 'text-emerald-400' },
    { label: t('quickLinks.catalogue'), description: `${totalProducts ?? 0} ${t('quickLinks.catalogueDesc')}`, href: '/catalogue', icon: Package, color: 'text-violet-400' },
    { label: t('quickLinks.performance'), description: t('quickLinks.performanceDesc'), href: '/performance', icon: BarChart3, color: 'text-amber-400' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">{formatLocalDate(new Date().toISOString(), locale)}</p>
      </div>

      {/* Setup prompts if SAP or products not configured */}
      {(!sapConnected || !productsImported) && (
        <SetupPromptCards sapConnected={sapConnected} productsImported={productsImported} />
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((stat) => {
          const Card = (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-white/20 hover:bg-white/[0.05]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                <div className={`rounded-lg ${stat.iconBg} p-2`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
              </div>
              <p className={`mt-2 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
              <p className="mt-0.5 text-xs text-slate-500">{stat.subtext}</p>
            </div>
          )
          return stat.href ? (
            <Link key={stat.label} href={stat.href}>{Card}</Link>
          ) : (
            <div key={stat.label}>{Card}</div>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {quickLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="group flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-all hover:border-white/20 hover:bg-white/[0.05]"
          >
            <div className="rounded-lg bg-white/[0.05] p-2">
              <link.icon className={`h-4 w-4 ${link.color}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white">{link.label}</p>
              <p className="truncate text-xs text-slate-500">{link.description}</p>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-400" />
          </Link>
        ))}
      </div>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Bell className="h-5 w-5 text-slate-400" />
            {t('alertsToday')}
            {alerts.length > 0 && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-400">
                {alerts.length}
              </span>
            )}
          </h2>
          {alerts.length > 0 && (
            <Link href="/actions" className="flex items-center gap-1 text-xs font-medium text-blue-400 transition-colors hover:text-blue-300">
              {t.raw('seeAll') ?? 'See all'}
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>

        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] py-12">
            <Bell className="mb-3 h-10 w-10 text-slate-600/50" />
            <p className="text-sm font-medium text-white">{t('noAlertsToday')}</p>
            <p className="mt-1 text-xs text-slate-500">
              {t('allCompetitive')}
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
                        <span className="text-sm font-medium text-white">
                          {alert.product?.name ?? alert.title}
                        </span>
                      </div>
                      <p className="text-sm text-slate-400">{alert.message}</p>
                      {alert.recommended_action && (
                        <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-1.5">
                          <p className="text-xs font-medium text-blue-400">
                            {t('recommendedAction', { action: alert.recommended_action })}
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-slate-500">{t('us')}</p>
                      <p className="text-sm font-semibold text-white">{fmt(alert.our_price)}</p>
                      <p className="mt-1 text-xs text-slate-500">{alert.competitor_name}</p>
                      <p className="text-sm font-semibold text-white">{fmt(alert.competitor_price)}</p>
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
