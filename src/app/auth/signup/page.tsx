'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Loader2 } from 'lucide-react'

export default function SignupPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pharmacyName, setPharmacyName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      setLoading(false)
      return
    }

    const supabase = createClient()

    // Try to sign up
    const { error: signUpError, data } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/onboarding` },
    })

    let userId: string | null = null

    if (signUpError) {
      // If user already exists, try signing in instead (handles orphaned auth users)
      if (signUpError.message.toLowerCase().includes('already registered')) {
        const { error: signInError, data: signInData } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (signInError) {
          setError('Ce compte existe déjà. Vérifiez votre mot de passe ou connectez-vous.')
          setLoading(false)
          return
        }
        userId = signInData.user?.id ?? null
      } else {
        setError(signUpError.message)
        setLoading(false)
        return
      }
    } else {
      userId = data.user?.id ?? null
    }

    if (!userId) {
      setError('Erreur inattendue. Veuillez réessayer.')
      setLoading(false)
      return
    }

    // Check if user already has a pharmacy (e.g. previous partial signup)
    const { data: existingMembership } = await supabase
      .from('pharmacy_users')
      .select('pharmacy_id')
      .eq('user_id', userId)
      .single()

    if (existingMembership) {
      // User already has a pharmacy — skip creation, go to onboarding/dashboard
      router.push('/onboarding')
      router.refresh()
      return
    }

    // Create pharmacy with 30-day trial
    // Generate ID client-side to avoid needing a SELECT after INSERT (RLS blocks it before pharmacy_users exists)
    const pharmacyId = crypto.randomUUID()
    const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

    const { error: pharmacyError } = await supabase
      .from('pharmacies')
      .insert({
        id: pharmacyId,
        name: pharmacyName,
        alert_email: email,
        trial_ends_at: trialEndsAt,
        onboarding_completed: false,
      })

    if (pharmacyError) {
      console.error('Pharmacy creation error:', pharmacyError)
      setError(`Erreur lors de la création de la pharmacie : ${pharmacyError.message}`)
      setLoading(false)
      return
    }

    const { error: memberError } = await supabase
      .from('pharmacy_users')
      .insert({ pharmacy_id: pharmacyId, user_id: userId, role: 'owner' })

    if (memberError) {
      console.error('Member link error:', memberError)
      setError(`Erreur lors de la configuration du compte : ${memberError?.message ?? 'inconnue'}`)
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
          <Link href="/landing" className="text-3xl font-bold tracking-tight">
            <span className="text-blue-400">Price</span>
            <span className="text-white">Loop</span>
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur-sm">
          <h1 className="text-center text-xl font-semibold text-white">Créer un compte</h1>
          <p className="mt-1 text-center text-sm text-slate-400">
            Commencez votre essai gratuit.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="pharmacyName" className="mb-1.5 block text-sm font-medium text-slate-300">
                Nom de la pharmacie
              </label>
              <input
                id="pharmacyName"
                placeholder="Pharmacie du Centre"
                value={pharmacyName}
                onChange={(e) => setPharmacyName(e.target.value)}
                required
                className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
              />
            </div>

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-300">
                Email professionnel
              </label>
              <input
                id="email"
                type="email"
                placeholder="marie@pharmacie.fr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-300">
                Mot de passe
              </label>
              <input
                id="password"
                type="password"
                placeholder="8 caractères minimum"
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
              {loading ? 'Création...' : 'Créer mon compte'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Déjà un compte ?{' '}
            <Link href="/auth/login" className="text-blue-400 hover:text-blue-300">
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
