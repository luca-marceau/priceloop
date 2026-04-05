'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'
import type { Pharmacy, PharmacyUser } from '@/types'

export function useUser() {
  const [user, setUser] = useState<User | null>(null)
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null)
  const [pharmacyUser, setPharmacyUser] = useState<PharmacyUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    async function loadUser() {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)

      if (user) {
        const { data: pu } = await supabase
          .from('pharmacy_users')
          .select('*')
          .eq('user_id', user.id)
          .single()

        setPharmacyUser(pu)

        if (pu) {
          const { data: ph } = await supabase
            .from('pharmacies')
            .select('*')
            .eq('id', pu.pharmacy_id)
            .single()

          setPharmacy(ph)
        }
      }

      setLoading(false)
    }

    loadUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
      if (!session?.user) {
        setPharmacy(null)
        setPharmacyUser(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  return { user, pharmacy, pharmacyUser, loading }
}
