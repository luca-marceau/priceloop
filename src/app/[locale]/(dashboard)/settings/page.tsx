import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SettingsClient from './SettingsClient'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id, role')
    .eq('user_id', user.id)
    .single()

  const { data: pharmacy } = pharmacyUser
    ? await supabase
        .from('pharmacies')
        .select('name, city, siret, timezone, plan, subscription_status, sap_connected')
        .eq('id', pharmacyUser.pharmacy_id)
        .single()
    : { data: null }

  return (
    <SettingsClient
      email={user.email ?? ''}
      role={pharmacyUser?.role ?? '—'}
      pharmacy={pharmacy ? {
        name: pharmacy.name,
        city: pharmacy.city,
        siret: pharmacy.siret,
        timezone: pharmacy.timezone,
        plan: pharmacy.plan,
        subscription_status: pharmacy.subscription_status,
        sap_connected: pharmacy.sap_connected ?? false,
      } : null}
    />
  )
}
