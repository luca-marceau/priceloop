'use client'

import { createContext, useContext } from 'react'
import type { PharmacyUserRole } from '@/types'

interface RoleContextValue {
  role: PharmacyUserRole
  canEdit: boolean // owner or admin
}

const RoleContext = createContext<RoleContextValue>({
  role: 'viewer',
  canEdit: false,
})

export function useRole() {
  return useContext(RoleContext)
}

interface RoleProviderProps {
  role: PharmacyUserRole
  children: React.ReactNode
}

export function RoleProvider({ role, children }: RoleProviderProps) {
  const canEdit = role === 'owner' || role === 'admin'

  return (
    <RoleContext.Provider value={{ role, canEdit }}>
      {children}
    </RoleContext.Provider>
  )
}
