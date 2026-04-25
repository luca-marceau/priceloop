import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// POST /api/recommendations/action
//
// Lets a user act on a recommendation (typically a stock reco that has no
// direct "Apply" button like price alerts do). Three outcomes:
//
//   action: "act"     → status='acted'     → reco disappears from active list
//   action: "dismiss" → status='dismissed' → same, but semantic is "not relevant"
//   action: "snooze"  → status stays 'active', snoozed_until = now() + N days
//                       → reco hidden from the UI until that date. If the
//                         underlying condition still exists after that window,
//                         the next generator run will create a fresh reco.
//
// We scope every mutation to the authenticated user's pharmacy. A reco from
// another tenant is a 404, not a 403, to avoid leaking existence.
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
    }

    const { data: pharmacyUser } = await supabase
      .from('pharmacy_users')
      .select('pharmacy_id, role')
      .eq('user_id', user.id)
      .single()

    if (!pharmacyUser || !['owner', 'admin'].includes(pharmacyUser.role)) {
      return NextResponse.json({ error: 'Acces refuse' }, { status: 403 })
    }

    const body = await request.json()
    const { recommendation_id, action, days } = body as {
      recommendation_id: string
      action: 'act' | 'dismiss' | 'snooze'
      days?: number
    }

    if (!recommendation_id || !action) {
      return NextResponse.json({ error: 'recommendation_id et action requis' }, { status: 400 })
    }
    if (!['act', 'dismiss', 'snooze'].includes(action)) {
      return NextResponse.json({ error: 'action invalide' }, { status: 400 })
    }

    const now = new Date().toISOString()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updates: Record<string, any> = {}

    if (action === 'act') {
      updates.status = 'acted'
      updates.acted_at = now
      updates.snoozed_until = null
    } else if (action === 'dismiss') {
      updates.status = 'dismissed'
      updates.dismissed_at = now
      updates.snoozed_until = null
    } else {
      // snooze — cap between 1 and 30 days
      const clampedDays = Math.min(30, Math.max(1, days ?? 7))
      const until = new Date(Date.now() + clampedDays * 24 * 60 * 60 * 1000).toISOString()
      updates.snoozed_until = until
      // Keep status='active' so it resumes after the snooze window
    }

    const { data, error } = await supabase
      .from('recommendations')
      .update(updates)
      .eq('id', recommendation_id)
      .eq('pharmacy_id', pharmacyUser.pharmacy_id)
      .select('id, status, snoozed_until')
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'Recommandation introuvable' }, { status: 404 })
    }

    return NextResponse.json({ data })
  } catch (err) {
    console.error('Recommendation action error:', err)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}
