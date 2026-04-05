import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// POST /api/products — add a single product manually
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }

    const { data: pharmacyUser } = await supabase
      .from('pharmacy_users')
      .select('pharmacy_id, role')
      .eq('user_id', user.id)
      .single()

    if (!pharmacyUser || !['owner', 'admin'].includes(pharmacyUser.role)) {
      return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
    }

    const body = await request.json()
    const { name, ean, brand, category, our_price, cost_price, target_margin_pct } = body

    // Validate required fields
    if (!name?.trim()) {
      return NextResponse.json({ error: 'Le nom est requis' }, { status: 400 })
    }
    if (!ean?.trim() || !/^\d{8}(\d{5})?$/.test(ean.trim())) {
      return NextResponse.json({ error: 'EAN invalide (8 ou 13 chiffres)' }, { status: 400 })
    }

    const price = parseFloat(String(our_price).replace(',', '.'))
    if (isNaN(price) || price <= 0) {
      return NextResponse.json({ error: 'Prix invalide' }, { status: 400 })
    }

    const { data: product, error: insertError } = await supabase
      .from('products')
      .upsert(
        {
          pharmacy_id: pharmacyUser.pharmacy_id,
          ean: ean.trim(),
          name: name.trim(),
          brand: brand?.trim() || null,
          category: category?.trim() || null,
          our_price: Math.round(price * 100) / 100,
          cost_price: cost_price ? Math.round(parseFloat(String(cost_price).replace(',', '.')) * 100) / 100 : null,
          target_margin_pct: target_margin_pct ? parseFloat(target_margin_pct) : 30,
          is_active: true,
          monitoring_paused: false,
        },
        { onConflict: 'pharmacy_id,ean' },
      )
      .select()
      .single()

    if (insertError) {
      console.error('Product insert error:', insertError)
      return NextResponse.json({ error: `Erreur : ${insertError.message}` }, { status: 500 })
    }

    return NextResponse.json({ data: product }, { status: 201 })
  } catch (error) {
    console.error('Product API error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}
