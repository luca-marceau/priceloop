import { type SupabaseClient } from '@supabase/supabase-js'
import { SapB1Client } from './client'
import type { SapCredentials, SapSyncResult, SapMappedProduct, SapMappedSale } from './types'

// ─── Sync products from SAP Items ───────────────────────────────────────────

async function syncProducts(
  pharmacyId: string,
  client: SapB1Client,
  supabase: SupabaseClient,
): Promise<{ synced: number; skipped: number }> {
  const items = await client.getItems()

  const mapped: SapMappedProduct[] = items
    .filter((item) => item.ItemName && item.ItemCode)
    .map((item) => {
      // Get the first price list price > 0
      const price = item.ItemPrices?.find((p) => p.Price > 0)?.Price ?? 0

      // Sum stock across all warehouses
      const totalStock =
        item.ItemWarehouseInfoCollection?.reduce(
          (sum, wh) => sum + (wh.InStock ?? 0),
          0,
        ) ?? 0

      // Pick the first non-null cost field — SAP exposes cost differently
      // depending on valuation method (Moving-Avg / Standard / FIFO).
      // Priority: AvgStdPrice (most accurate for pharma) → ItemCost → LastPurchasePrice.
      const cost =
        (item.AvgStdPrice && item.AvgStdPrice > 0 ? item.AvgStdPrice : null) ??
        (item.ItemCost && item.ItemCost > 0 ? item.ItemCost : null) ??
        (item.LastPurchasePrice && item.LastPurchasePrice > 0
          ? item.LastPurchasePrice
          : null)

      return {
        sap_item_code: item.ItemCode,
        name: item.ItemName,
        ean: item.BarCode || null,
        our_price: price,
        cost_price: cost,
        stock_quantity: totalStock,
      }
    })
    .filter((p) => p.our_price > 0) // Skip zero-price items

  let synced = 0
  let skipped = 0

  // Upsert in batches of 50
  for (let i = 0; i < mapped.length; i += 50) {
    const batch = mapped.slice(i, i + 50)

    const syncedAt = new Date().toISOString()
    const rows = batch.map((p) => ({
      pharmacy_id: pharmacyId,
      sap_item_code: p.sap_item_code,
      name: p.name,
      ean: p.ean ?? p.sap_item_code, // Fallback to ItemCode if no EAN
      our_price: p.our_price,
      cost_price: p.cost_price,
      stock_quantity: p.stock_quantity,
      // Mark the stock snapshot as fresh — this authorizes stock-aware
      // pricing overrides in suggest-price for the next 7 days.
      stock_synced_at: syncedAt,
      target_margin_pct: 15, // Default margin
      is_active: true,
      monitoring_paused: false,
    }))

    const { data, error } = await supabase
      .from('products')
      .upsert(rows, { onConflict: 'pharmacy_id,ean', ignoreDuplicates: false })
      .select('id')

    if (error) {
      skipped += batch.length
    } else {
      synced += data?.length ?? batch.length
    }
  }

  // Mark products as imported
  await supabase
    .from('pharmacies')
    .update({ products_imported: true })
    .eq('id', pharmacyId)

  return { synced, skipped }
}

// ─── Sync sales from SAP Invoices ───────────────────────────────────────────

async function syncSales(
  pharmacyId: string,
  client: SapB1Client,
  supabase: SupabaseClient,
  sinceDate?: string,
): Promise<{ synced: number; skipped: number }> {
  // Default to last 90 days
  const dateFrom =
    sinceDate ??
    new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const invoices = await client.getInvoices(dateFrom)

  const sales: SapMappedSale[] = []

  for (const invoice of invoices) {
    for (const line of invoice.DocumentLines ?? []) {
      if (line.ItemCode && line.Quantity > 0) {
        sales.push({
          sku: line.ItemCode,
          date: invoice.DocDate,
          qty_sold: line.Quantity,
          source: 'sap',
        })
      }
    }
  }

  let synced = 0
  let skipped = 0

  // Insert in batches of 100
  for (let i = 0; i < sales.length; i += 100) {
    const batch = sales.slice(i, i + 100)

    const rows = batch.map((s) => ({
      pharmacy_id: pharmacyId,
      sku: s.sku,
      date: s.date,
      qty_sold: s.qty_sold,
      source: s.source,
    }))

    const { error } = await supabase.from('sales_data').insert(rows)

    if (error) {
      skipped += batch.length
    } else {
      synced += batch.length
    }
  }

  return { synced, skipped }
}

// ─── Helper: build product map by sap_item_code ───────────────────────────

async function buildProductMap(
  pharmacyId: string,
  supabase: SupabaseClient,
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  let from = 0
  const pageSize = 1000

  while (true) {
    const { data } = await supabase
      .from('products')
      .select('id, sap_item_code')
      .eq('pharmacy_id', pharmacyId)
      .not('sap_item_code', 'is', null)
      .range(from, from + pageSize - 1)

    if (!data || data.length === 0) break

    for (const row of data) {
      if (row.sap_item_code) {
        map.set(row.sap_item_code, row.id)
      }
    }

    if (data.length < pageSize) break
    from += pageSize
  }

  return map
}

// ─── Sync purchases from SAP PurchaseInvoices ──────────────────────────────

async function syncPurchases(
  pharmacyId: string,
  client: SapB1Client,
  supabase: SupabaseClient,
  productMap: Map<string, string>,
): Promise<{ synced: number; skipped: number }> {
  const dateFrom = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0]

  const invoices = await client.getPurchaseInvoices(dateFrom)

  let synced = 0
  let skipped = 0

  const rows: Array<Record<string, unknown>> = []

  for (const inv of invoices) {
    for (const line of inv.DocumentLines ?? []) {
      if (!line.ItemCode || line.Quantity <= 0) continue

      rows.push({
        pharmacy_id: pharmacyId,
        sap_item_code: line.ItemCode,
        product_id: productMap.get(line.ItemCode) ?? null,
        supplier_name: inv.CardName ?? 'Unknown',
        quantity: line.Quantity,
        unit_cost: line.Price,
        total: line.LineTotal,
        purchase_date: inv.DocDate,
      })
    }
  }

  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100)
    const { error } = await supabase.from('supplier_purchases').insert(batch)

    if (error) {
      skipped += batch.length
    } else {
      synced += batch.length
    }
  }

  return { synced, skipped }
}

// ─── Sync credit notes from SAP CreditNotes ───────────────────────────────

async function syncCreditNotes(
  pharmacyId: string,
  client: SapB1Client,
  supabase: SupabaseClient,
  productMap: Map<string, string>,
): Promise<{ synced: number; skipped: number }> {
  const dateFrom = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0]

  const creditNotes = await client.getCreditNotes(dateFrom)

  let synced = 0
  let skipped = 0

  const rows: Array<Record<string, unknown>> = []

  for (const cn of creditNotes) {
    for (const line of cn.DocumentLines ?? []) {
      if (!line.ItemCode || line.Quantity <= 0) continue

      rows.push({
        pharmacy_id: pharmacyId,
        sap_item_code: line.ItemCode,
        product_id: productMap.get(line.ItemCode) ?? null,
        quantity_returned: line.Quantity,
        credit_amount: line.LineTotal,
        credit_date: cn.DocDate,
      })
    }
  }

  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100)
    const { error } = await supabase.from('credit_notes').insert(batch)

    if (error) {
      skipped += batch.length
    } else {
      synced += batch.length
    }
  }

  return { synced, skipped }
}

// ─── Sync special prices from SAP SpecialPrices ───────────────────────────

async function syncSpecialPrices(
  pharmacyId: string,
  client: SapB1Client,
  supabase: SupabaseClient,
  productMap: Map<string, string>,
): Promise<{ synced: number; skipped: number }> {
  const specialPrices = await client.getSpecialPrices()

  let synced = 0
  let skipped = 0

  const rows: Array<Record<string, unknown>> = []

  for (const sp of specialPrices) {
    // Volume-based quantity breaks
    for (const qty of sp.SpecialPriceQuantityAreas ?? []) {
      if (qty.Quantity > 0 && qty.SPPrice > 0) {
        rows.push({
          pharmacy_id: pharmacyId,
          sap_item_code: sp.ItemCode,
          product_id: productMap.get(sp.ItemCode) ?? null,
          supplier_name: sp.CardName ?? sp.CardCode,
          min_quantity: qty.Quantity,
          special_price: qty.SPPrice,
          valid_from: null,
          valid_to: null,
        })
      }
    }

    // If no quantity breaks, use data area prices
    if ((!sp.SpecialPriceQuantityAreas || sp.SpecialPriceQuantityAreas.length === 0) && sp.SpecialPriceDataAreas) {
      for (const da of sp.SpecialPriceDataAreas) {
        if (da.SpecialPrice > 0) {
          rows.push({
            pharmacy_id: pharmacyId,
            sap_item_code: sp.ItemCode,
            product_id: productMap.get(sp.ItemCode) ?? null,
            supplier_name: sp.CardName ?? sp.CardCode,
            min_quantity: 1,
            special_price: da.SpecialPrice,
            valid_from: null,
            valid_to: null,
          })
        }
      }
    }
  }

  // Clear old special prices for this pharmacy before inserting
  await supabase.from('supplier_special_prices').delete().eq('pharmacy_id', pharmacyId)

  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100)
    const { error } = await supabase.from('supplier_special_prices').insert(batch)

    if (error) {
      skipped += batch.length
    } else {
      synced += batch.length
    }
  }

  return { synced, skipped }
}

// ─── Full sync orchestrator ─────────────────────────────────────────────────

export async function fullSync(
  pharmacyId: string,
  credentials: SapCredentials,
  supabase: SupabaseClient,
): Promise<SapSyncResult> {
  const client = new SapB1Client(credentials)

  try {
    await client.login()

    // 1. Sync products first (need sap_item_code -> product_id mapping)
    const productsResult = await syncProducts(pharmacyId, client, supabase)

    // Build product map for dependent syncs
    const productMap = await buildProductMap(pharmacyId, supabase)

    // 2. Then sync sales, purchases, credit notes, special prices in parallel
    const [salesResult, purchasesResult, creditNotesResult, specialPricesResult] =
      await Promise.all([
        syncSales(pharmacyId, client, supabase),
        syncPurchases(pharmacyId, client, supabase, productMap),
        syncCreditNotes(pharmacyId, client, supabase, productMap),
        syncSpecialPrices(pharmacyId, client, supabase, productMap),
      ])

    // 3. Update last sync timestamp
    await supabase
      .from('pharmacies')
      .update({
        sap_last_sync_at: new Date().toISOString(),
        sap_session_id: client.getSessionId(),
      })
      .eq('id', pharmacyId)

    return {
      products: productsResult,
      sales: salesResult,
      purchases: purchasesResult,
      creditNotes: creditNotesResult,
      specialPrices: specialPricesResult,
    }
  } finally {
    await client.logout()
  }
}
