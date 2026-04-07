import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { SapB1Client } from '@/lib/sap/client'
import { fullSync } from '@/lib/sap/sync'

// POST /api/integrations/sap — Test, save, or sync SAP connection
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { host, companyDB, username, password, action } = await request.json()

  if (!host || !companyDB || !username || !password) {
    return NextResponse.json(
      { error: 'host, companyDB, username and password are required' },
      { status: 400 },
    )
  }

  // Get pharmacy
  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id, role')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return NextResponse.json({ error: 'No pharmacy found' }, { status: 404 })
  }

  const credentials = {
    host: host.replace(/\/$/, ''),
    companyDB,
    username,
    password,
  }

  // ─── Test connection ────────────────────────────────────────────────
  if (action === 'test') {
    const client = new SapB1Client(credentials)
    const result = await client.testConnection()
    return NextResponse.json(result)
  }

  // ─── Save credentials ──────────────────────────────────────────────
  if (action === 'save') {
    // Test first
    const client = new SapB1Client(credentials)
    const testResult = await client.testConnection()

    if (!testResult.success) {
      return NextResponse.json({
        success: false,
        error: testResult.error ?? 'Connection failed',
      })
    }

    const { error: updateError } = await supabase
      .from('pharmacies')
      .update({
        sap_connected: true,
        sap_host: credentials.host,
        sap_company_db: companyDB,
        sap_username: username,
        sap_password: password, // TODO: encrypt with Supabase Vault in production
      })
      .eq('id', pharmacyUser.pharmacy_id)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  }

  // ─── Sync data ─────────────────────────────────────────────────────
  if (action === 'sync') {
    try {
      const result = await fullSync(
        pharmacyUser.pharmacy_id,
        credentials,
        supabase,
      )
      return NextResponse.json({ success: true, ...result })
    } catch (err) {
      return NextResponse.json(
        { success: false, error: (err as Error).message },
        { status: 500 },
      )
    }
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
