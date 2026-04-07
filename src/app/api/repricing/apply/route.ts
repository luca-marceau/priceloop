import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Auth check
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Non autorise' }, { status: 401 })
    }

    // Role check
    const { data: pharmacyUser } = await supabase
      .from('pharmacy_users')
      .select('pharmacy_id, role')
      .eq('user_id', user.id)
      .single()

    if (!pharmacyUser || !['owner', 'admin'].includes(pharmacyUser.role)) {
      return NextResponse.json({ error: 'Acces refuse' }, { status: 403 })
    }

    const body = await request.json()
    const { alert_id, product_id, new_price, strategy } = body as {
      alert_id: string
      product_id: string
      new_price: number
      strategy: string
    }

    if (!product_id || !new_price || new_price <= 0) {
      return NextResponse.json({ error: 'product_id et new_price requis' }, { status: 400 })
    }

    // Fetch current product
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, our_price, cost_price, pharmacy_id')
      .eq('id', product_id)
      .eq('pharmacy_id', pharmacyUser.pharmacy_id)
      .single()

    if (productError || !product) {
      return NextResponse.json({ error: 'Produit introuvable' }, { status: 404 })
    }

    // Safety: never below cost
    if (product.cost_price && new_price < product.cost_price) {
      return NextResponse.json({ error: 'Prix inferieur au cout d\'achat' }, { status: 400 })
    }

    const old_price = product.our_price
    const roundedPrice = Math.round(new_price * 100) / 100

    // 1. Update product price
    const { error: updateError } = await supabase
      .from('products')
      .update({ our_price: roundedPrice })
      .eq('id', product_id)

    if (updateError) {
      console.error('Price update error:', updateError)
      return NextResponse.json({ error: 'Erreur lors de la mise a jour du prix' }, { status: 500 })
    }

    // 2. Log in price_history
    await supabase
      .from('price_history')
      .insert({
        product_id,
        pharmacy_id: pharmacyUser.pharmacy_id,
        old_price,
        new_price: roundedPrice,
        reason: `repricing_${strategy ?? 'manual'}`,
        alert_id: alert_id || null,
        user_id: user.id,
      })

    // 3. Create roi_event
    await supabase
      .from('roi_events')
      .insert({
        pharmacy_id: pharmacyUser.pharmacy_id,
        product_id,
        alert_id: alert_id || null,
        user_id: user.id,
        action: 'price_adjusted' as const,
        old_price,
        new_price: roundedPrice,
        notes: `Repricing auto (${strategy ?? 'manual'})`,
      })

    // 4. Mark alert as read
    if (alert_id) {
      await supabase
        .from('price_alerts')
        .update({ status: 'read' as const, read_at: new Date().toISOString() })
        .eq('id', alert_id)
    }

    return NextResponse.json({
      data: {
        product_id,
        old_price,
        new_price: roundedPrice,
        strategy,
      },
    })
  } catch (error) {
    console.error('Repricing apply error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}
