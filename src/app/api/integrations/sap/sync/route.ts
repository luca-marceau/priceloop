import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fullSync } from '@/lib/sap/sync'
import { generateRecommendations } from '@/lib/recommendations/engine'

// POST /api/integrations/sap/sync — Trigger a full SAP sync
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

  // Read stored credentials from DB
  const { data: pharmacy } = await supabase
    .from('pharmacies')
    .select('sap_connected, sap_host, sap_company_db, sap_username, sap_password')
    .eq('id', pharmacyUser.pharmacy_id)
    .single()

  if (!pharmacy?.sap_connected || !pharmacy.sap_host || !pharmacy.sap_company_db || !pharmacy.sap_username || !pharmacy.sap_password) {
    return NextResponse.json({ error: 'SAP not connected' }, { status: 400 })
  }

  try {
    const result = await fullSync(
      pharmacyUser.pharmacy_id,
      {
        host: pharmacy.sap_host,
        companyDB: pharmacy.sap_company_db,
        username: pharmacy.sap_username,
        password: pharmacy.sap_password,
      },
      supabase,
    )

    // Generate recommendations after successful sync
    const recsResult = await generateRecommendations(pharmacyUser.pharmacy_id, supabase)

    return NextResponse.json({
      success: true,
      ...result,
      recommendations: { count: recsResult.count, errors: recsResult.errors },
    })
  } catch (err) {
    return NextResponse.json(
      { success: false, error: (err as Error).message },
      { status: 500 },
    )
  }
}
