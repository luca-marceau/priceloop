'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  User, Plug, HelpCircle, CreditCard, FileText,
  Server, ArrowRight, Mail, BookOpen, MessageCircle,
  Shield, Cookie, ScrollText, ExternalLink, ChevronRight,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

// ─── Types ──────────────────────────────────────────────────────────────────

type Tab = 'info' | 'integrations' | 'help' | 'upgrade' | 'legal'

interface PharmacyData {
  name: string | null
  city: string | null
  siret: string | null
  timezone: string | null
  plan: string | null
  subscription_status: string | null
  sap_connected: boolean
}

interface Props {
  email: string
  role: string
  pharmacy: PharmacyData | null
}

// ─── Status colors ──────────────────────────────────────────────────────────

const statusColor: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  trialing: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  past_due: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  canceled: 'bg-red-500/10 text-red-400 border-red-500/20',
  incomplete: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
}

// ─── Tab config ─────────────────────────────────────────────────────────────

const tabs: { key: Tab; icon: typeof User }[] = [
  { key: 'info', icon: User },
  { key: 'integrations', icon: Plug },
  { key: 'upgrade', icon: CreditCard },
  { key: 'help', icon: HelpCircle },
  { key: 'legal', icon: FileText },
]

// ─── ERP list ───────────────────────────────────────────────────────────────

const erpList: Array<{ key: string; status: 'available' | 'comingSoon'; color: string }> = [
  { key: 'sap', status: 'available', color: 'blue' },
  { key: 'lgpi', status: 'comingSoon', color: 'violet' },
  { key: 'winpharma', status: 'comingSoon', color: 'amber' },
  { key: 'alliance', status: 'comingSoon', color: 'emerald' },
  { key: 'leo', status: 'comingSoon', color: 'rose' },
]

// ─── Main Component ─────────────────────────────────────────────────────────

export default function SettingsClient({ email, role, pharmacy }: Props) {
  const t = useTranslations('settings')
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab') as Tab | null
  const validTabs: Tab[] = ['info', 'integrations', 'help', 'upgrade', 'legal']
  const [activeTab, setActiveTab] = useState<Tab>(
    tabParam && validTabs.includes(tabParam) ? tabParam : 'info',
  )
  const p = pharmacy

  // Sync with URL param changes
  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabParam])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
        <p className="text-sm text-slate-500">{t('subtitle')}</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02] p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-xs font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-white/10 text-white'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {t(`tabs.${tab.key}`)}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div>
        {activeTab === 'info' && <InfoTab email={email} role={role} pharmacy={p} t={t} />}
        {activeTab === 'integrations' && <IntegrationsTab sapConnected={p?.sap_connected ?? false} t={t} />}
        {activeTab === 'upgrade' && <UpgradeTab pharmacy={p} t={t} />}
        {activeTab === 'help' && <HelpTab t={t} />}
        {activeTab === 'legal' && <LegalTab t={t} />}
      </div>
    </div>
  )
}

// ─── Info Tab ───────────────────────────────────────────────────────────────

function InfoTab({ email, role, pharmacy: p, t }: { email: string; role: string; pharmacy: PharmacyData | null; t: ReturnType<typeof useTranslations<'settings'>> }) {
  const infoRows = [
    { label: t('fields.email'), value: email },
    { label: t('fields.role'), value: role },
  ]

  const pharmacyRows = [
    { label: t('fields.pharmacy'), value: p?.name ?? '—' },
    ...(p?.city ? [{ label: t('fields.city'), value: p.city }] : []),
    ...(p?.siret ? [{ label: t('fields.siret'), value: p.siret, mono: true }] : []),
    ...(p?.timezone ? [{ label: t('fields.timezone'), value: p.timezone }] : []),
  ]

  return (
    <div className="space-y-6">
      {/* Account */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-lg bg-blue-500/10 p-2">
            <User className="h-4 w-4 text-blue-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{t('accountInfo')}</h2>
            <p className="text-[11px] text-slate-500">{t('accountInfoDesc')}</p>
          </div>
        </div>
        <div className="space-y-2">
          {infoRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-2.5">
              <span className="text-xs text-slate-400">{row.label}</span>
              <span className="text-xs font-medium text-white">{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Pharmacy */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-lg bg-violet-500/10 p-2">
            <Server className="h-4 w-4 text-violet-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{t('pharmacyInfo')}</h2>
            <p className="text-[11px] text-slate-500">{t('pharmacyInfoDesc')}</p>
          </div>
        </div>
        <div className="space-y-2">
          {pharmacyRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-2.5">
              <span className="text-xs text-slate-400">{row.label}</span>
              <span className={`text-xs font-medium text-white ${'mono' in row && row.mono ? 'font-mono' : ''}`}>
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Integrations Tab ───────────────────────────────────────────────────────

function IntegrationsTab({ sapConnected, t }: { sapConnected: boolean; t: ReturnType<typeof useTranslations<'settings'>> }) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-lg bg-blue-500/10 p-2">
            <Plug className="h-4 w-4 text-blue-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{t('integrations.title')}</h2>
            <p className="text-[11px] text-slate-500">{t('integrations.subtitle')}</p>
          </div>
        </div>

        <div className="space-y-2">
          {erpList.map((erp) => {
            const isConnected = erp.key === 'sap' && sapConnected
            const isAvailable = erp.status === 'available'
            return (
              <div
                key={erp.key}
                className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-lg bg-${erp.color}-500/10`}>
                    <Server className={`h-4 w-4 text-${erp.color}-400`} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-white">{t(`integrations.erps.${erp.key}.name`)}</p>
                    <p className="text-[10px] text-slate-500">{t(`integrations.erps.${erp.key}.desc`)}</p>
                  </div>
                </div>
                <div>
                  {isConnected ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-400">
                      {t('integrations.status.connected')}
                    </span>
                  ) : isAvailable ? (
                    <button className="inline-flex items-center gap-1 rounded-lg bg-blue-500/20 px-3 py-1.5 text-[10px] font-medium text-blue-300 transition-colors hover:bg-blue-500/30">
                      {t('integrations.connect')}
                      <ArrowRight className="h-2.5 w-2.5" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-slate-500">
                      {t('integrations.status.comingSoon')}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* CSV Fallback */}
      <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-slate-500/10 p-2">
              <FileText className="h-4 w-4 text-slate-400" />
            </div>
            <div>
              <p className="text-xs font-medium text-white">{t('integrations.csvFallback')}</p>
              <p className="text-[10px] text-slate-500">{t('integrations.csvFallbackDesc')}</p>
            </div>
          </div>
          <Link
            href="/catalogue"
            className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] px-3 py-1.5 text-[10px] font-medium text-slate-300 transition-colors hover:bg-white/10"
          >
            {t('integrations.goToCatalogue')}
            <ArrowRight className="h-2.5 w-2.5" />
          </Link>
        </div>
      </div>
    </div>
  )
}

// ─── Upgrade Tab ────────────────────────────────────────────────────────────

function UpgradeTab({ pharmacy: p, t }: { pharmacy: PharmacyData | null; t: ReturnType<typeof useTranslations<'settings'>> }) {
  const sub = p?.subscription_status ?? 'trialing'
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-lg bg-emerald-500/10 p-2">
            <CreditCard className="h-4 w-4 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{t('subscription')}</h2>
            <p className="text-[11px] text-slate-500">{t('subscriptionDesc')}</p>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-2.5">
            <span className="text-xs text-slate-400">{t('plan')}</span>
            <span className="text-xs font-medium capitalize text-white">{p?.plan ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-2.5">
            <span className="text-xs text-slate-400">{t('status')}</span>
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
              statusColor[sub] ?? statusColor.incomplete
            }`}>
              {t(`statusLabels.${sub}`)}
            </span>
          </div>
        </div>
      </div>

      {/* Upgrade CTA */}
      <div className="rounded-xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 to-violet-500/5 p-5">
        <h3 className="text-sm font-semibold text-white">{t('upgrade.title')}</h3>
        <p className="mt-1 text-[11px] text-slate-400">{t('upgrade.subtitle')}</p>
        <div className="mt-4">
          <p className="text-xs font-medium text-slate-400">{t('upgrade.contact')}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">{t('upgrade.contactDesc')}</p>
          <a
            href="mailto:support@priceloop.fr"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-500/20 px-3.5 py-2 text-xs font-medium text-blue-300 transition-colors hover:bg-blue-500/30"
          >
            <Mail className="h-3 w-3" />
            support@priceloop.fr
          </a>
        </div>
      </div>
    </div>
  )
}

// ─── Help Tab ───────────────────────────────────────────────────────────────

function HelpTab({ t }: { t: ReturnType<typeof useTranslations<'settings'>> }) {
  const items = [
    {
      icon: BookOpen,
      title: t('help.guide'),
      desc: t('help.guideDesc'),
      color: 'blue',
      action: '#',
    },
    {
      icon: MessageCircle,
      title: t('help.faq'),
      desc: t('help.faqDesc'),
      color: 'violet',
      action: '#',
    },
    {
      icon: Mail,
      title: t('help.email'),
      desc: t('help.emailDesc'),
      color: 'emerald',
      action: `mailto:${t('help.emailAddress')}`,
    },
  ]

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-lg bg-amber-500/10 p-2">
          <HelpCircle className="h-4 w-4 text-amber-400" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-white">{t('help.title')}</h2>
          <p className="text-[11px] text-slate-500">{t('help.subtitle')}</p>
        </div>
      </div>

      <div className="space-y-2">
        {items.map((item) => (
          <a
            key={item.title}
            href={item.action}
            className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3 transition-colors hover:bg-white/[0.05]"
          >
            <div className="flex items-center gap-3">
              <div className={`rounded-lg bg-${item.color}-500/10 p-1.5`}>
                <item.icon className={`h-3.5 w-3.5 text-${item.color}-400`} />
              </div>
              <div>
                <p className="text-xs font-medium text-white">{item.title}</p>
                <p className="text-[10px] text-slate-500">{item.desc}</p>
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
          </a>
        ))}
      </div>
    </div>
  )
}

// ─── Legal Tab ──────────────────────────────────────────────────────────────

function LegalTab({ t }: { t: ReturnType<typeof useTranslations<'settings'>> }) {
  const items = [
    {
      icon: ScrollText,
      title: t('legal.terms'),
      desc: t('legal.termsDesc'),
      href: '#',
    },
    {
      icon: Shield,
      title: t('legal.privacy'),
      desc: t('legal.privacyDesc'),
      href: '#',
    },
    {
      icon: Cookie,
      title: t('legal.cookies'),
      desc: t('legal.cookiesDesc'),
      href: '#',
    },
  ]

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-lg bg-slate-500/10 p-2">
          <FileText className="h-4 w-4 text-slate-400" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-white">{t('legal.title')}</h2>
          <p className="text-[11px] text-slate-500">{t('legal.subtitle')}</p>
        </div>
      </div>

      <div className="space-y-2">
        {items.map((item) => (
          <a
            key={item.title}
            href={item.href}
            className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3 transition-colors hover:bg-white/[0.05]"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-white/[0.05] p-1.5">
                <item.icon className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-white">{item.title}</p>
                <p className="text-[10px] text-slate-500">{item.desc}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
              {t('legal.view')}
              <ExternalLink className="h-2.5 w-2.5" />
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
