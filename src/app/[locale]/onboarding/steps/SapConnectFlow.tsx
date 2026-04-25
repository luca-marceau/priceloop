'use client'

import { useState } from 'react'
import {
  Loader2, ArrowRight, CheckCircle2, Shield, Lock, FileText,
  Database, Upload, Download, ChevronDown, ExternalLink, AlertTriangle,
  Wifi, WifiOff,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

type SubStep = 'intro' | 'guide' | 'connect'

interface SapConnectFlowProps {
  onBack: () => void
  onComplete: () => void
}

// 3 sub-steps inside SAP onboarding:
//   intro    → explain scope + security trust signals
//   guide    → walk through creating a dedicated read-only SAP user
//   connect  → actual credential form with test/save
export function SapConnectFlow({ onBack, onComplete }: SapConnectFlowProps) {
  const [sub, setSub] = useState<SubStep>('intro')

  if (sub === 'intro') {
    return <IntroPanel onBack={onBack} onNext={() => setSub('guide')} />
  }
  if (sub === 'guide') {
    return <GuidePanel onBack={() => setSub('intro')} onNext={() => setSub('connect')} />
  }
  return <ConnectPanel onBack={() => setSub('guide')} onComplete={onComplete} />
}

// ─── Sub-step 1: Intro / scope / security trust signals ──────────────────────

function IntroPanel({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const t = useTranslations('onboarding.step1.sap.intro')

  const readScope = [
    { icon: Database, key: 'read1' as const },
    { icon: Download, key: 'read2' as const },
    { icon: FileText, key: 'read3' as const },
  ]
  const writeScope = [
    { icon: Upload, key: 'write1' as const },
  ]
  const securityBadges = [
    { icon: Lock, key: 'security1' as const },
    { icon: Shield, key: 'security2' as const },
    { icon: CheckCircle2, key: 'security3' as const },
  ]

  return (
    <div className="space-y-5">
      <div>
        <button
          onClick={onBack}
          className="mb-3 text-xs text-slate-500 hover:text-slate-300 transition-colors"
        >
          ← {t('back')}
        </button>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">{t('subtitle')}</p>
      </div>

      {/* What we'll read */}
      <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/20">
            <Download className="h-3.5 w-3.5 text-blue-400" />
          </div>
          <p className="text-sm font-semibold text-white">{t('readTitle')}</p>
        </div>
        <ul className="mt-3 space-y-1.5">
          {readScope.map(({ icon: Icon, key }) => (
            <li key={key} className="flex items-start gap-2 text-xs text-slate-300">
              <Icon className="mt-0.5 h-3 w-3 shrink-0 text-blue-400" />
              {t(key)}
            </li>
          ))}
        </ul>
      </div>

      {/* What we'll write */}
      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20">
              <Upload className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <p className="text-sm font-semibold text-white">{t('writeTitle')}</p>
          </div>
          <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            {t('writeOptional')}
          </span>
        </div>
        <ul className="mt-3 space-y-1.5">
          {writeScope.map(({ icon: Icon, key }) => (
            <li key={key} className="flex items-start gap-2 text-xs text-slate-300">
              <Icon className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
              {t(key)}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-emerald-300/70">{t('writeNote')}</p>
      </div>

      {/* Security */}
      <div className="grid grid-cols-3 gap-2">
        {securityBadges.map(({ icon: Icon, key }) => (
          <div
            key={key}
            className="flex items-start gap-2 rounded-lg border border-white/10 bg-white/[0.03] p-2.5"
          >
            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="text-[11px] leading-tight text-slate-300">{t(key)}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end pt-2">
        <button
          onClick={onNext}
          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-400"
        >
          {t('continue')}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// ─── Sub-step 2: Service user creation guide ─────────────────────────────────

function GuidePanel({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const t = useTranslations('onboarding.step1.sap.guide')
  const [expandedStep, setExpandedStep] = useState<number | null>(0)

  const steps = [0, 1, 2, 3] as const

  const permissionsList = [
    'perm1' as const,
    'perm2' as const,
    'perm3' as const,
  ]

  return (
    <div className="space-y-5">
      <div>
        <button
          onClick={onBack}
          className="mb-3 text-xs text-slate-500 hover:text-slate-300 transition-colors"
        >
          ← {t('back')}
        </button>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">{t('subtitle')}</p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div className="text-xs text-amber-200">
          <p className="font-semibold">{t('whyTitle')}</p>
          <p className="mt-0.5 text-amber-200/80">{t('whyDesc')}</p>
        </div>
      </div>

      {/* Collapsible steps */}
      <div className="space-y-2">
        {steps.map((idx) => {
          const isOpen = expandedStep === idx
          return (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]"
            >
              <button
                onClick={() => setExpandedStep(isOpen ? null : idx)}
                className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-white/[0.03]"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-xs font-bold text-emerald-400">
                  {idx + 1}
                </div>
                <p className="flex-1 text-sm font-medium text-white">
                  {t(`steps.${idx}.title`)}
                </p>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-white/5 px-4 py-3 text-xs leading-relaxed text-slate-400">
                  <p>{t(`steps.${idx}.body`)}</p>
                  {idx === 1 && (
                    <div className="mt-3 rounded-lg border border-white/10 bg-black/30 p-3">
                      <p className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">
                        {t('permissionsLabel')}
                      </p>
                      <ul className="space-y-1 font-mono text-[11px] text-slate-300">
                        {permissionsList.map((k) => (
                          <li key={k} className="flex items-center gap-2">
                            <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />
                            {t(k)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <a
        href="https://help.sap.com/docs/SAP_BUSINESS_ONE/468a0ebb0b8b4a0c93a53f66f77d5f79/9052c95fdfa14cd0b0e3e1c0e5a2a0f6.html"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
      >
        <ExternalLink className="h-3 w-3" />
        {t('docsLink')}
      </a>

      <div className="flex items-center justify-end pt-2">
        <button
          onClick={onNext}
          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-400"
        >
          {t('continue')}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// ─── Sub-step 3: Credential form (with trust reminders) ──────────────────────

function ConnectPanel({ onBack, onComplete }: { onBack: () => void; onComplete: () => void }) {
  const t = useTranslations('onboarding.step1.sap.connect')

  const [host, setHost] = useState('')
  const [companyDB, setCompanyDB] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const resetTest = () => setTestResult(null)

  async function handleTest() {
    if (!canTest) return
    setTesting(true)
    setTestResult(null)
    setError(null)
    try {
      const res = await fetch('/api/integrations/sap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: host.trim(),
          companyDB: companyDB.trim(),
          username: username.trim(),
          password: password.trim(),
          action: 'test',
        }),
      })
      const data = await res.json()
      setTestResult(data.success ? 'success' : 'error')
      if (!data.success && data.error) setError(data.error)
    } catch {
      setTestResult('error')
      setError(t('testError'))
    } finally {
      setTesting(false)
    }
  }

  async function handleSave() {
    if (!canSave) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/integrations/sap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: host.trim(),
          companyDB: companyDB.trim(),
          username: username.trim(),
          password: password.trim(),
          action: 'save',
        }),
      })
      const data = await res.json()
      if (data.success) onComplete()
      else setError(data.error ?? t('saveError'))
    } catch {
      setError(t('saveError'))
    } finally {
      setSaving(false)
    }
  }

  const canTest = host.trim() && companyDB.trim() && username.trim() && password.trim()
  const canSave = canTest && testResult === 'success'

  return (
    <div className="space-y-5">
      <div>
        <button
          onClick={onBack}
          className="mb-3 text-xs text-slate-500 hover:text-slate-300 transition-colors"
        >
          ← {t('back')}
        </button>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">{t('subtitle')}</p>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        {t('encryptionNote')}
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-3">
        <input
          type="url"
          placeholder={t('hostPlaceholder')}
          value={host}
          onChange={(e) => { setHost(e.target.value); resetTest() }}
          className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
        />
        <input
          type="text"
          placeholder={t('companyDbPlaceholder')}
          value={companyDB}
          onChange={(e) => { setCompanyDB(e.target.value); resetTest() }}
          className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
        />
        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            placeholder={t('usernamePlaceholder')}
            value={username}
            onChange={(e) => { setUsername(e.target.value); resetTest() }}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
          />
          <input
            type="password"
            placeholder={t('passwordPlaceholder')}
            value={password}
            onChange={(e) => { setPassword(e.target.value); resetTest() }}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
          />
        </div>

        <button
          onClick={handleTest}
          disabled={!canTest || testing}
          className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-white transition-colors hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {testing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
          ) : testResult === 'success' ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
          ) : testResult === 'error' ? (
            <WifiOff className="h-3.5 w-3.5 text-red-400" />
          ) : null}
          {testing
            ? t('testing')
            : testResult === 'success'
              ? t('testSuccess')
              : t('testConnection')}
        </button>
      </div>

      <div className="flex items-center justify-end pt-2">
        <button
          onClick={handleSave}
          disabled={!canSave || saving}
          className="flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('save')}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

