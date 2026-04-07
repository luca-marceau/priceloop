'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

interface SignupResult {
  error: string | null
  needsEmailConfirmation: boolean
}

export async function signUpWithPharmacy(
  email: string,
  password: string,
  pharmacyName: string,
  locale: string = 'fr',
): Promise<SignupResult> {
  const supabase = await createClient()

  // 1. Sign up via Supabase Auth
  const { error: signUpError, data } = await supabase.auth.signUp({
    email,
    password,
  })

  let userId: string | null = null

  if (signUpError) {
    if (signUpError.message.toLowerCase().includes('already registered')) {
      // Try signing in if user exists (handles orphaned auth users)
      const { error: signInError, data: signInData } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (signInError) {
        return { error: 'Ce compte existe déjà. Vérifiez votre mot de passe ou connectez-vous.', needsEmailConfirmation: false }
      }
      userId = signInData.user?.id ?? null
    } else {
      return { error: signUpError.message, needsEmailConfirmation: false }
    }
  } else {
    userId = data.user?.id ?? null

    // Check if email confirmation is required (user not yet confirmed)
    if (data.user && !data.user.email_confirmed_at && !data.session) {
      return { error: null, needsEmailConfirmation: true }
    }
  }

  if (!userId) {
    return { error: 'Erreur inattendue. Veuillez réessayer.', needsEmailConfirmation: false }
  }

  // 2. Use service role to bypass RLS for creating pharmacy + membership
  const serviceClient = createServiceClient()

  // Check if user already has a pharmacy
  const { data: existingMembership } = await serviceClient
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', userId)
    .single()

  if (existingMembership) {
    return { error: null, needsEmailConfirmation: false }
  }

  // 3. Create pharmacy with 30-day trial
  const pharmacyId = crypto.randomUUID()
  const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()

  // Determine timezone from locale
  const timezone = locale.startsWith('en') ? 'America/New_York' : 'Europe/Paris'

  const { error: pharmacyError } = await serviceClient
    .from('pharmacies')
    .insert({
      id: pharmacyId,
      name: pharmacyName,
      alert_email: email,
      trial_ends_at: trialEndsAt,
      onboarding_completed: false,
      timezone,
    })

  if (pharmacyError) {
    console.error('Pharmacy creation error:', pharmacyError)
    return { error: `Erreur lors de la création de la pharmacie : ${pharmacyError.message}`, needsEmailConfirmation: false }
  }

  // 4. Link user as owner
  const { error: memberError } = await serviceClient
    .from('pharmacy_users')
    .insert({ pharmacy_id: pharmacyId, user_id: userId, role: 'owner' })

  if (memberError) {
    console.error('Member link error:', memberError)
    return { error: `Erreur lors de la configuration du compte : ${memberError.message}`, needsEmailConfirmation: false }
  }

  return { error: null, needsEmailConfirmation: false }
}
