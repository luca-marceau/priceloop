'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import {
  Building2, MapPin, Globe, Hash,
  Upload, FileSpreadsheet, CheckCircle2,
  ArrowRight, ArrowLeft, Loader2, Sparkles,
} from 'lucide-react'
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

// ─── Step 1: Pharmacy details ────────────────────────────────────────────────
function PharmacyDetailsStep({
  onNext,
  pharmacyId,
}: {
  onNext: () => void
  pharmacyId: string | null
}) {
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
        setError('Erreur lors de la sauvegarde. Réessayez.')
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
        <h2 className="text-xl font-semibold text-white">Complétez votre pharmacie</h2>
        <p className="mt-1 text-sm text-slate-400">
          Ces informations nous aident à mieux cibler les concurrents dans votre zone.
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
            SIRET
          </label>
          <input
            type="text"
            placeholder="123 456 789 00012"
            value={siret}
            onChange={(e) => setSiret(e.target.value)}
            maxLength={14}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-slate-500" />
            Ville
          </label>
          <input
            type="text"
            placeholder="Paris"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Building2 className="h-3.5 w-3.5 text-slate-500" />
            Code postal
          </label>
          <input
            type="text"
            placeholder="75001"
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            maxLength={5}
            className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Globe className="h-3.5 w-3.5 text-slate-500" />
            Site web
          </label>
          <input
            type="url"
            placeholder="https://pharmacie-du-centre.fr"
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
          Passer cette étape →
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 rounded-lg bg-blue-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-blue-400 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Continuer
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// ─── Step 2: Import products ─────────────────────────────────────────────────
function ImportProductsStep({
  onNext,
  onBack,
}: {
  onNext: () => void
  onBack: () => void
}) {
  const [imported, setImported] = useState(false)

  const handleImportSuccess = useCallback(() => {
    setImported(true)
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Importez vos produits</h2>
        <p className="mt-1 text-sm text-slate-400">
          Ajoutez vos premiers produits pour commencer le monitoring. Vous pourrez en ajouter d&apos;autres plus tard.
        </p>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-blue-500/20 bg-blue-500/5 px-4 py-3">
        <FileSpreadsheet className="h-5 w-5 shrink-0 text-blue-400" />
        <div className="text-sm">
          <p className="font-medium text-blue-300">Besoin du template ?</p>
          <p className="text-slate-400">
            <a href="/template-import-produits.xlsx" download className="text-blue-400 hover:underline">
              Téléchargez le fichier Excel
            </a>{' '}
            pré-formaté avec les colonnes attendues.
          </p>
        </div>
      </div>

      <ProductImport onSuccess={handleImportSuccess} />

      {imported && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Produits importés avec succès !
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={onNext}
            className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
          >
            Passer →
          </button>
          <button
            onClick={onNext}
            className="flex items-center gap-2 rounded-lg bg-blue-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-blue-400"
          >
            Continuer
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Step 3: Ready ───────────────────────────────────────────────────────────
function ReadyStep({ onFinish, loading }: { onFinish: () => void; loading: boolean }) {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-500/10">
        <Sparkles className="h-10 w-10 text-blue-400" />
      </div>
      <h2 className="text-2xl font-bold text-white">Tout est prêt !</h2>
      <p className="mx-auto mt-3 max-w-md text-sm text-slate-400">
        Votre pharmacie est configurée. PriceLoop va commencer à surveiller les prix
        de vos concurrents et vous envoyer des alertes personnalisées.
      </p>

      <div className="mt-6 grid w-full max-w-sm gap-3 text-left">
        {[
          { label: 'Essai gratuit de 30 jours', desc: 'Accès complet, sans engagement' },
          { label: 'Alertes quotidiennes', desc: 'Recevez 3-5 alertes par email' },
          { label: 'Surveillance automatique', desc: 'Vos produits sont scannés chaque jour' },
        ].map((item) => (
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
        Accéder à mon tableau de bord
        <ArrowRight className="h-5 w-5" />
      </button>
    </div>
  )
}

// ─── Main Onboarding Page ────────────────────────────────────────────────────
export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [pharmacyId, setPharmacyId] = useState<string | null>(null)
  const [finishing, setFinishing] = useState(false)

  // Load pharmacy ID on mount
  useState(() => {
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
  })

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

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] px-4 py-12">
      {/* Background glow */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute left-1/2 top-1/4 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-blue-500/8 blur-3xl" />
      </div>

      <div className="relative w-full max-w-2xl">
        {/* Logo */}
        <div className="mb-8 text-center">
          <Link href="/landing" className="text-3xl font-bold tracking-tight">
            <span className="text-blue-400">Price</span>
            <span className="text-white">Loop</span>
          </Link>
        </div>

        {/* Step indicator */}
        <div className="mb-8 flex justify-center">
          <StepIndicator current={step} total={3} />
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
            <ImportProductsStep
              onNext={() => setStep(2)}
              onBack={() => setStep(0)}
            />
          )}
          {step === 2 && (
            <ReadyStep onFinish={handleFinish} loading={finishing} />
          )}
        </div>

        {/* Step labels */}
        <div className="mt-4 flex justify-between px-4 text-xs text-slate-600">
          <span>Pharmacie</span>
          <span>Produits</span>
          <span>C&apos;est parti</span>
        </div>
      </div>
    </div>
  )
}
