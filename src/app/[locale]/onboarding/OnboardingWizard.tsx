'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Step1Connect } from './steps/Step1Connect'
import { Step2VerifyCatalogue } from './steps/Step2VerifyCatalogue'

interface OnboardingWizardProps {
  pharmacyId: string
  locale: string
}

const TOTAL_STEPS = 2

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

export function OnboardingWizard({ pharmacyId, locale }: OnboardingWizardProps) {
  const router = useRouter()
  const t = useTranslations('onboarding.stepLabels')
  const tSkip = useTranslations('onboarding.skip')

  const [step, setStep] = useState(0)
  const [finishing, setFinishing] = useState(false)

  async function handleFinish() {
    setFinishing(true)
    const supabase = createClient()
    await supabase
      .from('pharmacies')
      .update({ onboarding_completed: true })
      .eq('id', pharmacyId)

    router.push('/dashboard')
    router.refresh()
  }

  // Same thing as finishing, just triggered from the "skip" link. The
  // distinction exists only in the telemetry we'll add later — functionally
  // the user lands on an empty dashboard either way and can import later
  // from /settings.
  async function handleSkip() {
    await handleFinish()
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
            <Step1Connect onComplete={() => setStep(1)} />
          )}
          {step === 1 && (
            <Step2VerifyCatalogue
              pharmacyId={pharmacyId}
              locale={locale}
              onNext={handleFinish}
              onBack={() => setStep(0)}
              finishing={finishing}
            />
          )}
        </div>

        {/* Step labels */}
        <div className="mt-4 flex justify-between px-4 text-xs text-slate-600">
          <span className={step >= 0 ? 'text-slate-400' : ''}>{t('connect')}</span>
          <span className={step >= 1 ? 'text-slate-400' : ''}>{t('verify')}</span>
        </div>

        {/* Skip escape hatch — only visible on step 0 so it doesn't encourage
            skipping the catalogue-verify step once products have been imported. */}
        {step === 0 && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={handleSkip}
              disabled={finishing}
              className="text-xs text-slate-500 underline decoration-slate-700 decoration-dotted underline-offset-4 transition-colors hover:text-slate-300 hover:decoration-slate-400 disabled:opacity-50"
            >
              {tSkip('link')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
