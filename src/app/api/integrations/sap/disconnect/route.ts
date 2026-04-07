import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// POST /api/integrations/sap/disconnect — Disconnect SAP integration
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return NextResponse.json({ error: 'No pharmacy found' }, { status: 404 })
  }

  const { error: updateError } = await supabase
    .from('pharmacies')
    .update({
      sap_connected: false,
      sap_host: null,
      sap_company_db: null,
      sap_username: null,
      sap_password: null,
      sap_session_id: null,
      sap_last_sync_at: null,
    })
    .eq('id', pharmacyUser.pharmacy_id)

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
