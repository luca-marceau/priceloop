import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Settings, CreditCard } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import type { Pharmacy } from '@/types'

const statusColor: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  trialing: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  past_due: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  canceled: 'bg-red-500/10 text-red-400 border-red-500/20',
  incomplete: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
}

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const t = await getTranslations('settings')

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id, role')
    .eq('user_id', user.id)
    .single()

  const { data: pharmacy } = pharmacyUser
    ? await supabase
        .from('pharmacies')
        .select('*')
        .eq('id', pharmacyUser.pharmacy_id)
        .single()
    : { data: null }

  const p = pharmacy as Pharmacy | null

  const infoRows = [
    { label: t('fields.email'), value: user.email },
    { label: t('fields.pharmacy'), value: p?.name ?? '—' },
    ...(p?.city ? [{ label: t('fields.city'), value: p.city }] : []),
    ...(p?.siret ? [{ label: t('fields.siret'), value: p.siret, mono: true }] : []),
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">{t('subtitle')}</p>
      </div>

      {/* Pharmacy info */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-blue-500/10 p-2">
            <Settings className="h-5 w-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">{t('pharmacyInfo')}</h2>
            <p className="text-xs text-slate-500">{t('pharmacyInfoDesc')}</p>
          </div>
        </div>
        <div className="space-y-3">
          {infoRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3">
              <span className="text-sm text-slate-400">{row.label}</span>
              <span className={`text-sm font-medium text-white ${'mono' in row && row.mono ? 'font-mono' : ''}`}>
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Subscription */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-emerald-500/10 p-2">
            <CreditCard className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">{t('subscription')}</h2>
            <p className="text-xs text-slate-500">{t('subscriptionDesc')}</p>
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3">
            <span className="text-sm text-slate-400">{t('plan')}</span>
            <span className="text-sm font-medium capitalize text-white">{p?.plan ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3">
            <span className="text-sm text-slate-400">{t('status')}</span>
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              statusColor[p?.subscription_status ?? 'trialing'] ?? statusColor.incomplete
            }`}>
              {t(`statusLabels.${p?.subscription_status ?? 'trialing'}`)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
