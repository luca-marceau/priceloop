import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { extractCompetitorPrices, marketFromTimezone } from '@/lib/scraper/price-extractor'
import { scoreAlerts, toAlertDraft } from '@/lib/alerts/scoring-engine'

// ─── Auth helper ─────────────────────────────────────────────────────────────

async function getAuthenticatedPharmacyUser(requiredRoles: string[] = ['owner', 'admin']) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: NextResponse.json({ error: 'Non autorisé' }, { status: 401 }) }
  }

  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id, role')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser || !requiredRoles.includes(pharmacyUser.role)) {
    return { error: NextResponse.json({ error: 'Accès refusé' }, { status: 403 }) }
  }

  return { supabase, user, pharmacyUser }
}

// ─── PATCH /api/products — update a product ──────────────────────────────────

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedPharmacyUser()
    if ('error' in auth) return auth.error
    const { supabase, pharmacyUser } = auth

    const body = await request.json()
    const { id, name, brand, category, our_price, cost_price, min_price, target_margin_pct, is_active } = body

    if (!id) {
      return NextResponse.json({ error: 'ID produit requis' }, { status: 400 })
    }

    // Build update object — only include fields that are provided
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const update: Record<string, any> = {}
    if (name !== undefined) update.name = name.trim()
    if (brand !== undefined) update.brand = brand?.trim() || null
    if (category !== undefined) update.category = category?.trim() || null
    if (is_active !== undefined) update.is_active = Boolean(is_active)
    if (our_price !== undefined) {
      const price = parseFloat(String(our_price).replace(',', '.'))
      if (isNaN(price) || price <= 0) {
        return NextResponse.json({ error: 'Prix invalide' }, { status: 400 })
      }
      update.our_price = Math.round(price * 100) / 100
    }
    if (cost_price !== undefined) {
      update.cost_price = cost_price
        ? Math.round(parseFloat(String(cost_price).replace(',', '.')) * 100) / 100
        : null
    }
    if (min_price !== undefined) {
      update.min_price = min_price
        ? Math.round(parseFloat(String(min_price).replace(',', '.')) * 100) / 100
        : null
    }
    if (target_margin_pct !== undefined) {
      update.target_margin_pct = parseFloat(target_margin_pct) || 30
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'Aucune modification' }, { status: 400 })
    }

    update.updated_at = new Date().toISOString()

    const { data: product, error: updateError } = await supabase
      .from('products')
      .update(update)
      .eq('id', id)
      .eq('pharmacy_id', pharmacyUser.pharmacy_id)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ data: product })
  } catch (error) {
    console.error('Product PATCH error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}

// ─── DELETE /api/products — delete a product ─────────────────────────────────

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedPharmacyUser()
    if ('error' in auth) return auth.error
    const { supabase, pharmacyUser } = auth

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'ID produit requis' }, { status: 400 })
    }

    // Delete competitor prices first (cascade)
    const serviceClient = createServiceClient()
    await serviceClient.from('competitor_prices').delete().eq('product_id', id)
    await serviceClient.from('price_alerts').delete().eq('product_id', id)
    await serviceClient.from('price_history').delete().eq('product_id', id)

    // Delete the product
    const { error: deleteError } = await supabase
      .from('products')
      .delete()
      .eq('id', id)
      .eq('pharmacy_id', pharmacyUser.pharmacy_id)

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Product DELETE error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}

// ─── POST /api/products — add a single product manually ──────────────────────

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
    const { name, ean, brand, category, our_price, cost_price, min_price, target_margin_pct } = body

    // Validate required fields
    if (!name?.trim()) {
      return NextResponse.json({ error: 'Le nom est requis' }, { status: 400 })
    }
    if (!ean?.trim() || !/^\d{8}(\d{4,5})?$/.test(ean.trim())) {
      return NextResponse.json({ error: 'Code invalide (UPC 12 ou EAN 8/13 chiffres)' }, { status: 400 })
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
          min_price: min_price ? Math.round(parseFloat(String(min_price).replace(',', '.')) * 100) / 100 : null,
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

    // ── Initial scrape — fetch competitor prices immediately (SerpApi ~300ms) ──
    // Determine market from pharmacy timezone
    const { data: pharmData } = await supabase
      .from('pharmacies')
      .select('timezone')
      .eq('id', pharmacyUser.pharmacy_id)
      .single()
    const market = marketFromTimezone(pharmData?.timezone)

    let competitorPrices: { competitor_name: string; price: number; in_stock: boolean }[] = []
    let alertsCreated = 0
    try {
      const { prices, demand, foundAsin } = await extractCompetitorPrices({
        name: name.trim(),
        ean: ean.trim(),
        brand: brand?.trim() || null,
      }, market)

      // Save demand signals + ASIN to product
      const productUpdate: Record<string, unknown> = { updated_at: new Date().toISOString() }
      if (demand && demand.demand_level !== 'unknown') {
        productUpdate.amazon_reviews_count = demand.amazon_reviews_count
        productUpdate.amazon_rating = demand.amazon_rating
        productUpdate.demand_level = demand.demand_level
      }
      if (foundAsin) {
        productUpdate.asin = foundAsin
        console.log(`[products] ASIN discovered for ${ean.trim()}: ${foundAsin} — future lookups will be instant`)
      }
      if (Object.keys(productUpdate).length > 1) {
        const serviceClient2 = createServiceClient()
        await serviceClient2.from('products').update(productUpdate).eq('id', product.id)
        if (demand) {
          console.log(`[products] Demand signals saved for ${ean.trim()}: ${demand.demand_level} (${demand.amazon_reviews_count ?? 0} reviews)`)
        }
      }

      if (prices.length > 0) {
        const serviceClient = createServiceClient()
        const priceRows = prices.map(p => ({
          product_id: product.id,
          competitor_name: p.competitor_name,
          competitor_url: p.competitor_url,
          price: p.price,
          in_stock: p.in_stock,
          shipping_cost: p.shipping_cost,
          scraped_at: new Date().toISOString(),
        }))
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await serviceClient.from('competitor_prices').insert(priceRows as any)
        competitorPrices = prices.map(p => ({
          competitor_name: p.competitor_name,
          price: p.price,
          in_stock: p.in_stock,
        }))
        console.log(`[products] Initial scrape for ${ean.trim()}: ${prices.length} competitor prices found`)

        // ── Generate alerts immediately — no need to wait for the cron ──
        const scored = scoreAlerts(
          {
            name: product.name,
            ean: product.ean,
            brand: product.brand,
            our_price: product.our_price,
            cost_price: product.cost_price,
            target_margin_pct: product.target_margin_pct,
          },
          prices,
          [], // no previous prices (first scrape)
          3,  // up to 3 alerts for a new product
          market,
        )
        const drafts = scored.map(toAlertDraft)

        if (drafts.length > 0) {
          const alertRows = drafts.map(draft => ({
            pharmacy_id: pharmacyUser.pharmacy_id,
            product_id: product.id,
            type: draft.type,
            severity: draft.severity,
            status: 'pending' as const,
            title: draft.title,
            message: draft.message,
            recommended_action: draft.recommended_action || null,
            our_price: product.our_price,
            competitor_price: draft.competitor_price,
            competitor_name: draft.competitor_name,
            price_diff: draft.price_diff,
            price_diff_pct: draft.price_diff_pct,
            created_at: new Date().toISOString(),
          }))
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await serviceClient.from('price_alerts').insert(alertRows as any)
          alertsCreated = alertRows.length
          console.log(`[products] ${alertsCreated} alert(s) generated for ${product.name}`)
        }
      }
    } catch (scrapeError) {
      // Non-blocking — product is created even if scrape fails
      console.error(`[products] Initial scrape failed for ${ean.trim()}:`, scrapeError)
    }

    return NextResponse.json({
      data: product,
      competitor_prices: competitorPrices,
      prices_found: competitorPrices.length,
      alerts_created: alertsCreated,
    }, { status: 201 })
  } catch (error) {
    console.error('Product API error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}
