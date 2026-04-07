import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// POST /api/alerts/dismiss — Mark an alert as dismissed
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
    }

    const { data: pharmacyUser } = await supabase
      .from('pharmacy_users')
      .select('pharmacy_id')
      .eq('user_id', user.id)
      .single()

    if (!pharmacyUser) {
      return NextResponse.json({ error: 'Acces refuse' }, { status: 403 })
    }

    const body = await request.json()
    const { alert_id } = body as { alert_id: string }

    if (!alert_id) {
      return NextResponse.json({ error: 'alert_id requis' }, { status: 400 })
    }

    const { error: updateError } = await supabase
      .from('price_alerts')
      .update({
        status: 'dismissed' as const,
        dismissed_at: new Date().toISOString(),
      })
      .eq('id', alert_id)
      .eq('pharmacy_id', pharmacyUser.pharmacy_id)

    if (updateError) {
      console.error('Dismiss error:', updateError)
      return NextResponse.json({ error: 'Erreur lors du dismiss' }, { status: 500 })
    }

    return NextResponse.json({ data: { alert_id, status: 'dismissed' } })
  } catch (error) {
    console.error('Dismiss API error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}
