import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { extractCompetitorPrices, marketFromTimezone } from '@/lib/scraper/price-extractor'
import type { CsvImportResult } from '@/types'

// Expected CSV columns (header row)
const REQUIRED_COLUMNS = ['name', 'ean', 'our_price'] as const
const OPTIONAL_COLUMNS = ['brand', 'category', 'cost_price', 'target_margin_pct'] as const

interface ParsedRow {
  name: string
  ean: string
  brand: string | null
  category: string | null
  our_price: number
  cost_price: number | null
  target_margin_pct: number
}

// Parse a single CSV line handling quoted fields
function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++ // skip escaped quote
      } else {
        inQuotes = !inQuotes
      }
    } else if ((char === ',' || char === ';') && !inQuotes) {
      fields.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  fields.push(current.trim())
  return fields
}

// Validate and parse a single row
function validateRow(
  row: Record<string, string>,
  rowIndex: number,
): { data: ParsedRow } | { error: string } {
  // Check required fields
  if (!row.name?.trim()) return { error: `Ligne ${rowIndex}: "name" est vide` }
  if (!row.ean?.trim()) return { error: `Ligne ${rowIndex}: "ean" est vide` }
  if (!row.our_price?.trim()) return { error: `Ligne ${rowIndex}: "our_price" est vide` }

  // Validate EAN/UPC format (8, 12, or 13 digits)
  const ean = row.ean.trim().replace(/\s/g, '')
  if (!/^\d{8}(\d{4,5})?$/.test(ean)) {
    return { error: `Ligne ${rowIndex}: "${ean}" invalide (UPC 12 ou EAN 8/13 chiffres)` }
  }

  // Parse price — handle both comma and dot as decimal separator
  const priceStr = row.our_price.trim().replace(',', '.').replace(/[€\s]/g, '')
  const ourPrice = parseFloat(priceStr)
  if (isNaN(ourPrice) || ourPrice <= 0) {
    return { error: `Ligne ${rowIndex}: prix "${row.our_price}" invalide` }
  }

  // Parse optional cost_price
  let costPrice: number | null = null
  if (row.cost_price?.trim()) {
    const costStr = row.cost_price.trim().replace(',', '.').replace(/[€\s]/g, '')
    costPrice = parseFloat(costStr)
    if (isNaN(costPrice)) costPrice = null
  }

  // Parse optional target_margin_pct (default 30%)
  let targetMargin = 30
  if (row.target_margin_pct?.trim()) {
    const marginStr = row.target_margin_pct.trim().replace(',', '.').replace(/%/g, '')
    const parsed = parseFloat(marginStr)
    if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) targetMargin = parsed
  }

  return {
    data: {
      name: row.name.trim(),
      ean,
      brand: row.brand?.trim() || null,
      category: row.category?.trim() || null,
      our_price: Math.round(ourPrice * 100) / 100,
      cost_price: costPrice ? Math.round(costPrice * 100) / 100 : null,
      target_margin_pct: targetMargin,
    },
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Auth check
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }

    // Get pharmacy
    const { data: pharmacyUser } = await supabase
      .from('pharmacy_users')
      .select('pharmacy_id, role')
      .eq('user_id', user.id)
      .single()

    if (!pharmacyUser) {
      return NextResponse.json({ error: 'Aucune pharmacie liée' }, { status: 403 })
    }

    if (!['owner', 'admin'].includes(pharmacyUser.role)) {
      return NextResponse.json({ error: 'Rôle insuffisant' }, { status: 403 })
    }

    // Parse form data (multipart)
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'Aucun fichier fourni' }, { status: 400 })
    }

    if (!file.name.endsWith('.csv')) {
      return NextResponse.json({ error: 'Format de fichier invalide. CSV attendu.' }, { status: 400 })
    }

    // Read file content
    const text = await file.text()
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '')

    if (lines.length < 2) {
      return NextResponse.json({ error: 'Le CSV doit contenir un en-tête et au moins une ligne de données' }, { status: 400 })
    }

    // Parse header
    const headerFields = parseCsvLine(lines[0]).map((h) =>
      h.toLowerCase().replace(/\s+/g, '_').replace(/['"]/g, ''),
    )

    // Check required columns exist
    for (const col of REQUIRED_COLUMNS) {
      if (!headerFields.includes(col)) {
        return NextResponse.json(
          { error: `Colonne requise manquante : "${col}". Colonnes trouvées : ${headerFields.join(', ')}` },
          { status: 400 },
        )
      }
    }

    // Parse rows
    const result: CsvImportResult = { success: 0, errors: [] }
    const validRows: ParsedRow[] = []

    for (let i = 1; i < lines.length; i++) {
      const fields = parseCsvLine(lines[i])
      const row: Record<string, string> = {}
      headerFields.forEach((header, idx) => {
        row[header] = fields[idx] ?? ''
      })

      const parsed = validateRow(row, i + 1) // +1 for human-readable row number
      if ('error' in parsed) {
        result.errors.push({ row: i + 1, message: parsed.error })
      } else {
        validRows.push(parsed.data)
      }
    }

    if (validRows.length === 0) {
      return NextResponse.json(
        { data: result, error: 'Aucune ligne valide trouvée' },
        { status: 400 },
      )
    }

    // Check for duplicate EANs within the CSV
    const seenEans = new Map<string, number>()
    const deduped: ParsedRow[] = []
    for (const row of validRows) {
      if (seenEans.has(row.ean)) {
        // Keep the last occurrence (overwrites)
      } else {
        deduped.push(row)
      }
      seenEans.set(row.ean, deduped.length - 1)
    }

    // Upsert products — if EAN already exists for this pharmacy, update it
    const { error: upsertError } = await supabase.from('products').upsert(
      deduped.map((row) => ({
        pharmacy_id: pharmacyUser.pharmacy_id,
        ean: row.ean,
        name: row.name,
        brand: row.brand,
        category: row.category,
        our_price: row.our_price,
        cost_price: row.cost_price,
        target_margin_pct: row.target_margin_pct,
        is_active: true,
        monitoring_paused: false,
        imported_at: new Date().toISOString(),
      })),
      { onConflict: 'pharmacy_id,ean', ignoreDuplicates: false },
    )

    if (upsertError) {
      console.error('Supabase upsert error:', upsertError)
      return NextResponse.json(
        { error: `Erreur base de données : ${upsertError.message}` },
        { status: 500 },
      )
    }

    result.success = deduped.length

    // ── Initial scrape — fire-and-forget for all imported products ──
    // Fetch the inserted products to get their IDs
    const { data: insertedProducts } = await supabase
      .from('products')
      .select('id, name, ean, brand')
      .eq('pharmacy_id', pharmacyUser.pharmacy_id)
      .in('ean', deduped.map(r => r.ean))

    if (insertedProducts && insertedProducts.length > 0) {
      // Determine market from pharmacy timezone
      const { data: pharmData } = await supabase
        .from('pharmacies')
        .select('timezone')
        .eq('id', pharmacyUser.pharmacy_id)
        .single()
      const market = marketFromTimezone(pharmData?.timezone)

      // Run scraping in background — don't await, don't block the response
      const serviceClient = createServiceClient()
      const BATCH_SIZE = 5

      void (async () => {
        console.log(`[import] Starting initial scrape for ${insertedProducts.length} imported products (market: ${market})`)
        let totalPrices = 0

        for (let i = 0; i < insertedProducts.length; i += BATCH_SIZE) {
          const batch = insertedProducts.slice(i, i + BATCH_SIZE)
          const results = await Promise.allSettled(
            batch.map(async (product) => {
              const { prices, demand } = await extractCompetitorPrices({
                name: product.name,
                ean: product.ean,
                brand: product.brand,
              }, market)

              // Save demand signals
              if (demand && demand.demand_level !== 'unknown') {
                await serviceClient.from('products').update({
                  amazon_reviews_count: demand.amazon_reviews_count,
                  amazon_rating: demand.amazon_rating,
                  demand_level: demand.demand_level,
                }).eq('id', product.id)
              }

              if (prices.length > 0) {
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
                totalPrices += prices.length
              }
              return prices.length
            })
          )

          for (const r of results) {
            if (r.status === 'rejected') {
              console.error(`[import] Scrape error:`, r.reason)
            }
          }
        }

        console.log(`[import] Initial scrape complete: ${totalPrices} competitor prices found for ${insertedProducts.length} products`)
      })()
    }

    return NextResponse.json({ data: result }, { status: 201 })
  } catch (error) {
    console.error('CSV import error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}
