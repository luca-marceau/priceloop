import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import type { SalesImportResult } from '@/types'
import type { SalesSource } from '@/types/supabase'

interface SalesRow {
  sku: string
  date: string
  qty_sold: number
  channel: string | null
}

function validateRow(row: unknown, index: number): { valid: SalesRow } | { error: string } {
  const r = row as Record<string, unknown>

  if (!r.sku || typeof r.sku !== 'string' || !r.sku.trim()) {
    return { error: `Ligne ${index + 1}: SKU manquant` }
  }

  if (!r.date || typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) {
    return { error: `Ligne ${index + 1}: Date invalide (format attendu: YYYY-MM-DD)` }
  }

  const qty = Number(r.qty_sold)
  if (isNaN(qty) || qty < 0 || !Number.isInteger(qty)) {
    return { error: `Ligne ${index + 1}: qty_sold invalide (entier >= 0 attendu)` }
  }

  return {
    valid: {
      sku: r.sku.trim(),
      date: r.date,
      qty_sold: qty,
      channel: typeof r.channel === 'string' && r.channel.trim() ? r.channel.trim() : null,
    },
  }
}

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split('\n')
  if (lines.length < 2) return []

  const headers = lines[0].split(/[;,]/).map(h => h.trim().toLowerCase().replace(/['"]/g, ''))

  return lines.slice(1).filter(l => l.trim()).map(line => {
    const values = line.split(/[;,]/).map(v => v.trim().replace(/^["']|["']$/g, ''))
    const row: Record<string, string> = {}
    headers.forEach((h, i) => {
      row[h] = values[i] ?? ''
    })
    return row
  })
}

// POST /api/integrations/sales
export async function POST(request: NextRequest) {
  try {
    // API key auth
    const apiKey = request.headers.get('x-api-key')
    if (!apiKey) {
      return NextResponse.json({ error: 'x-api-key header requis' }, { status: 401 })
    }

    const supabase = createServiceClient()

    // Look up pharmacy by API key (stored in pharmacies table or a dedicated api_keys table)
    // For now, we match against the pharmacy id directly as a simple API key scheme
    const { data: pharmacy, error: pharmacyError } = await supabase
      .from('pharmacies')
      .select('id')
      .eq('id', apiKey)
      .single()

    if (pharmacyError || !pharmacy) {
      return NextResponse.json({ error: 'API key invalide' }, { status: 401 })
    }

    const pharmacyId = pharmacy.id
    const contentType = request.headers.get('content-type') ?? ''

    let rows: unknown[]
    let source: SalesSource

    if (contentType.includes('multipart/form-data')) {
      // CSV upload
      const formData = await request.formData()
      const file = formData.get('file')
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: 'Fichier CSV manquant (champ "file")' }, { status: 400 })
      }

      const text = await file.text()
      rows = parseCsv(text)
      source = 'csv'

      if (rows.length === 0) {
        return NextResponse.json({ error: 'Fichier CSV vide ou mal forme' }, { status: 400 })
      }
    } else {
      // JSON body
      const body = await request.json()

      // Accept single object or array
      if (Array.isArray(body)) {
        rows = body
      } else if (body && typeof body === 'object' && body.sku) {
        rows = [body]
      } else if (body && typeof body === 'object' && Array.isArray(body.data)) {
        rows = body.data
      } else {
        return NextResponse.json({ error: 'Corps JSON invalide' }, { status: 400 })
      }

      source = (body as Record<string, unknown>).source === 'sap' ? 'sap' : 'api'
    }

    if (rows.length > 10_000) {
      return NextResponse.json({ error: 'Maximum 10 000 lignes par requete' }, { status: 400 })
    }

    const result: SalesImportResult = { inserted: 0, skipped: 0, errors: [] }
    const validRows: Array<{
      pharmacy_id: string
      sku: string
      date: string
      qty_sold: number
      channel: string | null
      source: SalesSource
    }> = []

    for (let i = 0; i < rows.length; i++) {
      const validation = validateRow(rows[i], i)
      if ('error' in validation) {
        result.errors.push({ row: i + 1, message: validation.error })
        continue
      }
      validRows.push({
        pharmacy_id: pharmacyId,
        sku: validation.valid.sku,
        date: validation.valid.date,
        qty_sold: validation.valid.qty_sold,
        channel: validation.valid.channel,
        source,
      })
    }

    // Batch upsert in chunks of 500
    const CHUNK_SIZE = 500
    for (let i = 0; i < validRows.length; i += CHUNK_SIZE) {
      const chunk = validRows.slice(i, i + CHUNK_SIZE)

      const { data: upserted, error: upsertError } = await supabase
        .from('sales_data')
        .upsert(chunk, {
          onConflict: 'pharmacy_id,sku,date',
          ignoreDuplicates: false,
        })
        .select('id')

      if (upsertError) {
        // If the composite unique constraint upsert fails, fall back to individual inserts
        for (const row of chunk) {
          const { error: insertErr } = await supabase
            .from('sales_data')
            .upsert(row)

          if (insertErr) {
            result.skipped++
          } else {
            result.inserted++
          }
        }
      } else {
        result.inserted += upserted?.length ?? chunk.length
      }
    }

    return NextResponse.json({ data: result }, { status: 200 })
  } catch (error) {
    console.error('Sales import error:', error)
    return NextResponse.json({ error: 'Erreur interne du serveur' }, { status: 500 })
  }
}
