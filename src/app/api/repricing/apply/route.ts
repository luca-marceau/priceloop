import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { SapB1Client } from '@/lib/sap/client'

// POST /api/repricing/apply
//
// Applies a price change to a product. Order of operations:
//   1. Validate (auth, role, product exists, price >= cost)
//   2. UPDATE products.our_price in Supabase
//   3. Insert price_history + roi_events rows
//   4. Mark the triggering alert as read
//   5. If the pharmacy has SAP connected, PATCH the Item price in SAP B1
//      and annotate price_history with the sync result. A SAP write failure
//      does NOT revert the local update — we return a partial-success
//      response so the UI can display a retry affordance.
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

    // Fetch current product (we need sap_item_code for the optional write-back)
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, our_price, cost_price, pharmacy_id, sap_item_code')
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

    // 2. Log in price_history (we update with sync result below)
    const { data: historyRow } = await supabase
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
      .select('id')
      .single()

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

    // 5. SAP write-back (optional). If the pharmacy has an active SAP
    //    connection AND the product originated from SAP, push the new price
    //    back to the ERP. A failure here is non-fatal — we return a partial
    //    success so the UI can show "Synced locally, SAP retry available".
    const sapSync = await trySapWriteback(
      pharmacyUser.pharmacy_id,
      product.sap_item_code,
      roundedPrice,
      supabase,
    )

    // Annotate the price_history row with the SAP outcome for the audit trail.
    if (historyRow?.id) {
      await supabase
        .from('price_history')
        .update({
          reason: sapSync.status === 'synced'
            ? `repricing_${strategy ?? 'manual'}_sap_synced`
            : sapSync.status === 'skipped'
              ? `repricing_${strategy ?? 'manual'}`
              : `repricing_${strategy ?? 'manual'}_sap_failed`,
        })
        .eq('id', historyRow.id)
    }

    return NextResponse.json({
      data: {
        product_id,
        old_price,
        new_price: roundedPrice,
        strategy,
        sap_sync: sapSync,
      },
    })
  } catch (error) {
    console.error('Repricing apply error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}

// ── SAP write-back helper ─────────────────────────────────────────────────────
// Returns a structured outcome that the UI can render as:
//   - 'synced'  → green badge "Synced to SAP ✓"
//   - 'skipped' → neutral (pharmacy has no SAP / product has no sap_item_code)
//   - 'failed'  → amber badge with retry affordance
type SapSyncOutcome =
  | { status: 'synced' }
  | { status: 'skipped'; reason: string }
  | { status: 'failed'; error: string }

async function trySapWriteback(
  pharmacyId: string,
  sapItemCode: string | null,
  newPrice: number,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
): Promise<SapSyncOutcome> {
  if (!sapItemCode) {
    return { status: 'skipped', reason: 'Product not originated from SAP' }
  }

  const { data: pharmacy } = await supabase
    .from('pharmacies')
    .select('sap_connected, sap_host, sap_company_db, sap_username, sap_password')
    .eq('id', pharmacyId)
    .single()

  if (
    !pharmacy?.sap_connected ||
    !pharmacy.sap_host ||
    !pharmacy.sap_company_db ||
    !pharmacy.sap_username ||
    !pharmacy.sap_password
  ) {
    return { status: 'skipped', reason: 'SAP not connected' }
  }

  const client = new SapB1Client({
    host: pharmacy.sap_host,
    companyDB: pharmacy.sap_company_db,
    username: pharmacy.sap_username,
    password: pharmacy.sap_password,
  })

  try {
    await client.login()
    await client.updateItemPrice(sapItemCode, newPrice)
    return { status: 'synced' }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SAP write-back failed'
    console.error('[repricing/apply] SAP write-back failed:', msg)
    return { status: 'failed', error: msg }
  } finally {
    await client.logout().catch(() => { /* ignore */ })
  }
}
