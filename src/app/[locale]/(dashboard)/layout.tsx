import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/Sidebar'
import { RoleProvider } from '@/components/providers/RoleProvider'
import type { Pharmacy, PharmacyUserRole } from '@/types'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  // Resolve the pharmacy for this user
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

  const userRole = (pharmacyUser?.role ?? 'viewer') as PharmacyUserRole

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B1120]">
      <Sidebar
        pharmacy={pharmacy as Pharmacy | null}
        userEmail={user.email ?? null}
        isAdmin={pharmacy?.plan === 'admin'}
      />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl p-8">
          <RoleProvider role={userRole}>
            {children}
          </RoleProvider>
        </div>
      </main>
    </div>
  )
}
