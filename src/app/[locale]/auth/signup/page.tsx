'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { signUpWithPharmacy } from '../signup-action'
import { Loader2, CheckCircle2 } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'

export default function SignupPage() {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations('auth.signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pharmacyName, setPharmacyName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [emailSent, setEmailSent] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (password.length < 8) {
      setError(t('passwordHint'))
      setLoading(false)
      return
    }

    const result = await signUpWithPharmacy(email, password, pharmacyName, locale)

    if (result.error) {
      setError(result.error)
      setLoading(false)
      return
    }

    if (result.needsEmailConfirmation) {
      setEmailSent(true)
      setLoading(false)
      return
    }

    router.push('/onboarding')
    router.refresh()
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] px-4">
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute left-1/2 top-1/3 h-[400px] w-[400px] -translate-x-1/2 rounded-full bg-blue-500/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link href="/" className="text-3xl font-bold tracking-tight">
            <span className="text-blue-400">Price</span>
            <span className="text-white">Loop</span>
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur-sm">
          {emailSent ? (
            <div className="flex flex-col items-center py-4 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10">
                <CheckCircle2 className="h-6 w-6 text-emerald-400" />
              </div>
              <h1 className="text-xl font-semibold text-white">{t('checkEmail')}</h1>
              <p className="mt-2 text-sm text-slate-400">
                {t('confirmationSent', { email })}
                {' '}{t('clickToActivate')}
              </p>
              <Link
                href="/auth/login"
                className="mt-6 text-sm text-blue-400 hover:text-blue-300"
              >
                {t('backToLogin')}
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-center text-xl font-semibold text-white">{t('title')}</h1>
              <p className="mt-1 text-center text-sm text-slate-400">
                {t('subtitle')}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {error && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                    {error}
                  </div>
                )}

                <div>
                  <label htmlFor="pharmacyName" className="mb-1.5 block text-sm font-medium text-slate-300">
                    {t('pharmacyName')}
                  </label>
                  <input
                    id="pharmacyName"
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-300">
                    {t('email')}
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-300">
                    {t('password')}
                  </label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-500 py-2.5 font-semibold text-white transition-colors hover:bg-blue-400 disabled:opacity-50"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {loading ? t('submitting') : t('submit')}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-slate-500">
                {t('hasAccount')}{' '}
                <Link href="/auth/login" className="text-blue-400 hover:text-blue-300">
                  {t('signIn')}
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
