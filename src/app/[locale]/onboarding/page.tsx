'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  Building2, MapPin, Globe, Hash,
  Upload, FileSpreadsheet, CheckCircle2,
  ArrowRight, ArrowLeft, Loader2, Sparkles,
  Server, Key, Wifi, WifiOff, Zap,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import ProductImport from '@/components/products/ProductImport'

// ─── Step indicator ──────────────────────────────────────────────────────────
function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold transition-all ${
              i < current
                ? 'bg-blue-500 text-white'
                : i === current
                  ? 'border-2 border-blue-400 text-blue-400'
                  : 'border border-white/20 text-slate-500'
            }`}
          >
            {i < current ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
          </div>
          {i < total - 1 && (
            <div className={`h-px w-8 ${i < current ? 'bg-blue-500' : 'bg-white/10'}`} />
          )}
        </div>
      ))}
    </div>
  )
}

// ─── Step 1: Store details ──────────────────────────────────────────────────
function PharmacyDetailsStep({
  onNext,
  pharmacyId,
}: {
  onNext: () => void
  pharmacyId: string | null
}) {
  const t = useTranslations('onboarding.step1')
  const [siret, setSiret] = useState('')
  const [city, setCity] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [website, setWebsite] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    if (!pharmacyId) return
    setSaving(true)
    setError(null)

    const supabase = createClient()
    const updates: Record<string, string> = {}
    if (siret.trim()) updates.siret = siret.trim()
    if (city.trim()) updates.city = city.trim()
    if (postalCode.trim()) updates.postal_code = postalCode.trim()
    if (website.trim()) updates.website = website.trim()

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await supabase
        .from('pharmacies')
        .update(updates)
        .eq('id', pharmacyId)

      if (updateError) {
        setError(t('saveError'))
        setSaving(false)
        return
      }
    }

    setSaving(false)
    onNext()
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">
          {t('subtitle')}
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Hash className="h-3.5 w-3.5 text-slate-500" />
            {t('siret')}
          </label>
          <input
            type="text"
            placeholder={t('siretPlaceholder')}
            value={siret}
            onChange={(e) => setSiret(e.target.value)}
            maxLength={14}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-slate-500" />
            {t('city')}
          </label>
          <input
            type="text"
            placeholder={t('cityPlaceholder')}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Building2 className="h-3.5 w-3.5 text-slate-500" />
            {t('postalCode')}
          </label>
          <input
            type="text"
            placeholder={t('postalCodePlaceholder')}
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            maxLength={10}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Globe className="h-3.5 w-3.5 text-slate-500" />
            {t('website')}
          </label>
          <input
            type="url"
            placeholder={t('websitePlaceholder')}
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={onNext}
          className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
        >
          {t('skip')}
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 rounded-lg bg-blue-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-blue-400 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {t('continue')}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// ─── Step 2: SAP Connection ─────────────────────────────────────────────────
function SapConnectionStep({
  onNext,
  onBack,
}: {
  onNext: (connected: boolean) => void
  onBack: () => void
}) {
  const t = useTranslations('onboarding.stepSap')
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
    if (!host.trim() || !companyDB.trim() || !username.trim() || !password.trim()) return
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
    if (!host.trim() || !companyDB.trim() || !username.trim() || !password.trim()) return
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
      if (data.success) {
        onNext(true) // SAP connected — skip product import
      } else {
        setError(data.error ?? t('saveError'))
      }
    } catch {
      setError(t('saveError'))
    } finally {
      setSaving(false)
    }
  }

  const canTest = host.trim().length > 0 && companyDB.trim().length > 0 && username.trim().length > 0 && password.trim().length > 0
  const canSave = canTest && testResult === 'success'

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">
          {t('subtitle')}
        </p>
      </div>

      {/* Benefits */}
      <div className="grid grid-cols-3 gap-3">
        {(['benefit1', 'benefit2', 'benefit3'] as const).map((key) => (
          <div key={key} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5">
            <Zap className="h-3.5 w-3.5 shrink-0 text-blue-400" />
            <span className="text-xs text-slate-400">{t(key)}</span>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Server className="h-3.5 w-3.5 text-slate-500" />
            {t('hostLabel')}
          </label>
          <input
            type="url"
            placeholder={t('hostPlaceholder')}
            value={host}
            onChange={(e) => { setHost(e.target.value); resetTest() }}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Server className="h-3.5 w-3.5 text-slate-500" />
            {t('companyDbLabel')}
          </label>
          <input
            type="text"
            placeholder={t('companyDbPlaceholder')}
            value={companyDB}
            onChange={(e) => { setCompanyDB(e.target.value); resetTest() }}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
              <Key className="h-3.5 w-3.5 text-slate-500" />
              {t('usernameLabel')}
            </label>
            <input
              type="text"
              placeholder={t('usernamePlaceholder')}
              value={username}
              onChange={(e) => { setUsername(e.target.value); resetTest() }}
              className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
              <Key className="h-3.5 w-3.5 text-slate-500" />
              {t('passwordLabel')}
            </label>
            <input
              type="password"
              placeholder={t('passwordPlaceholder')}
              value={password}
              onChange={(e) => { setPassword(e.target.value); resetTest() }}
              className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
            />
          </div>
        </div>

        {/* Test connection button */}
        <button
          onClick={handleTest}
          disabled={!canTest || testing}
          className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {testing ? (
            <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
          ) : testResult === 'success' ? (
            <Wifi className="h-4 w-4 text-emerald-400" />
          ) : testResult === 'error' ? (
            <WifiOff className="h-4 w-4 text-red-400" />
          ) : (
            <Wifi className="h-4 w-4 text-slate-400" />
          )}
          {testing ? t('testing') : t('testConnection')}
        </button>

        {testResult === 'success' && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {t('testSuccess')}
          </div>
        )}

        {testResult === 'error' && !error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <WifiOff className="h-4 w-4" />
            {t('testError')}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNext(false)}
            className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
          >
            {t('skip')}
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="flex items-center gap-2 rounded-lg bg-blue-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-blue-400 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('continue')}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Step 3: Import products ─────────────────────────────────────────────────
function ImportProductsStep({
  onNext,
  onBack,
  pharmacyId,
}: {
  onNext: () => void
  onBack: () => void
  pharmacyId: string | null
}) {
  const t = useTranslations('onboarding.step2')
  const [imported, setImported] = useState(false)

  const handleImportSuccess = useCallback(async () => {
    setImported(true)
    // Mark products as imported
    if (pharmacyId) {
      const supabase = createClient()
      await supabase
        .from('pharmacies')
        .update({ products_imported: true })
        .eq('id', pharmacyId)
    }
  }, [pharmacyId])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">{t('title')}</h2>
        <p className="mt-1 text-sm text-slate-400">
          {t('subtitle')}
        </p>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-blue-500/20 bg-blue-500/5 px-4 py-3">
        <FileSpreadsheet className="h-5 w-5 shrink-0 text-blue-400" />
        <div className="text-sm">
          <p className="font-medium text-blue-300">{t('templateHint')}</p>
          <p className="text-slate-400">
            <a href="/template-import-produits.xlsx" download className="text-blue-400 hover:underline">
              {t('templateDownload')}
            </a>{' '}
            {t('templateSuffix')}
          </p>
        </div>
      </div>

      <ProductImport onSuccess={handleImportSuccess} />

      {imported && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {t('importSuccess')}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={onNext}
            className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
          >
            {t('skip')}
          </button>
          <button
            onClick={onNext}
            className="flex items-center gap-2 rounded-lg bg-blue-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-blue-400"
          >
            {t('continue')}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Step 4: Ready ───────────────────────────────────────────────────────────
function ReadyStep({ onFinish, loading }: { onFinish: () => void; loading: boolean }) {
  const t = useTranslations('onboarding.step3')
  const benefitsRaw = t.raw('benefits') as Array<{ label: string; desc: string }>

  return (
    <div className="flex flex-col items-center py-8 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-500/10">
        <Sparkles className="h-10 w-10 text-blue-400" />
      </div>
      <h2 className="text-2xl font-bold text-white">{t('title')}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm text-slate-400">
        {t('subtitle')}
      </p>

      <div className="mt-6 grid w-full max-w-sm gap-3 text-left">
        {benefitsRaw.map((item) => (
          <div key={item.label} className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="text-sm font-medium text-white">{item.label}</p>
              <p className="text-xs text-slate-500">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={onFinish}
        disabled={loading}
        className="mt-8 flex items-center gap-2 rounded-lg bg-blue-500 px-8 py-3 text-lg font-semibold text-white transition-colors hover:bg-blue-400 disabled:opacity-50"
      >
        {loading && <Loader2 className="h-5 w-5 animate-spin" />}
        {t('cta')}
        <ArrowRight className="h-5 w-5" />
      </button>
    </div>
  )
}

// ─── Main Onboarding Page ────────────────────────────────────────────────────
export default function OnboardingPage() {
  const router = useRouter()
  const t = useTranslations('onboarding.stepLabels')
  const [step, setStep] = useState(0)
  const [pharmacyId, setPharmacyId] = useState<string | null>(null)
  const [sapConnected, setSapConnected] = useState(false)
  const [finishing, setFinishing] = useState(false)

  // Load pharmacy ID on mount
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase
        .from('pharmacy_users')
        .select('pharmacy_id')
        .eq('user_id', user.id)
        .single()
        .then(({ data }) => {
          if (data) setPharmacyId(data.pharmacy_id as string)
        })
    })
  }, [])

  async function handleFinish() {
    if (!pharmacyId) return
    setFinishing(true)

    const supabase = createClient()
    await supabase
      .from('pharmacies')
      .update({ onboarding_completed: true })
      .eq('id', pharmacyId)

    router.push('/dashboard')
    router.refresh()
  }

  const TOTAL_STEPS = 4

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] px-4 py-12">
      {/* Background glow */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute left-1/2 top-1/4 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-blue-500/8 blur-3xl" />
      </div>

      <div className="relative w-full max-w-2xl">
        {/* Logo */}
        <div className="mb-8 text-center">
          <Link href="/" className="text-3xl font-bold tracking-tight">
            <span className="text-blue-400">Price</span>
            <span className="text-white">Loop</span>
          </Link>
        </div>

        {/* Step indicator */}
        <div className="mb-8 flex justify-center">
          <StepIndicator current={step} total={TOTAL_STEPS} />
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur-sm">
          {step === 0 && (
            <PharmacyDetailsStep
              pharmacyId={pharmacyId}
              onNext={() => setStep(1)}
            />
          )}
          {step === 1 && (
            <SapConnectionStep
              onNext={(connected) => {
                setSapConnected(connected)
                setStep(connected ? 3 : 2) // Skip import if SAP connected
              }}
              onBack={() => setStep(0)}
            />
          )}
          {step === 2 && (
            <ImportProductsStep
              pharmacyId={pharmacyId}
              onNext={() => setStep(3)}
              onBack={() => setStep(1)}
            />
          )}
          {step === 3 && (
            <ReadyStep onFinish={handleFinish} loading={finishing} />
          )}
        </div>

        {/* Step labels */}
        <div className="mt-4 flex justify-between px-4 text-xs text-slate-600">
          <span>{t('store')}</span>
          <span>{t('sap')}</span>
          <span>{t('products')}</span>
          <span>{t('ready')}</span>
        </div>
      </div>
    </div>
  )
}
