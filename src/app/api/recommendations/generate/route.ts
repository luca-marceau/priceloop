import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateRecommendations } from '@/lib/recommendations/engine'

// POST /api/recommendations/generate — Generate recommendations for the current pharmacy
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

  try {
    const result = await generateRecommendations(pharmacyUser.pharmacy_id, supabase)

    return NextResponse.json({
      success: true,
      count: result.count,
      errors: result.errors.length > 0 ? result.errors : undefined,
    })
  } catch (err) {
    return NextResponse.json(
      { success: false, error: (err as Error).message },
      { status: 500 },
    )
  }
}
