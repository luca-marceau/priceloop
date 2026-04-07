import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { RoiSkuDetail, RoiSummary } from '@/types'

interface ComputeRoiOptions {
  pharmacyId: string
  skuList?: string[]
  dateRange?: { from: string; to: string }
}

/**
 * Compute ROI from repricing events correlated with actual sales data.
 *
 * For each repricing event (roi_events with action = 'price_adjusted'):
 * - Fetches sales from J+1 to J+30 after the price change
 * - Calculates: price_delta * qty_sold = gross margin impact
 * - Aggregates by SKU and builds a cumulative timeline
 */
export async function computeRoi(
  supabase: SupabaseClient<Database>,
  { pharmacyId, skuList, dateRange }: ComputeRoiOptions,
): Promise<RoiSummary> {
  // 1. Fetch repricing events
  let eventsQuery = supabase
    .from('roi_events')
    .select('*, product:products(id, name, ean)')
    .eq('pharmacy_id', pharmacyId)
    .eq('action', 'price_adjusted')
    .not('old_price', 'is', null)
    .not('new_price', 'is', null)
    .order('created_at', { ascending: true })

  if (dateRange) {
    eventsQuery = eventsQuery
      .gte('created_at', dateRange.from)
      .lte('created_at', dateRange.to)
  }

  const { data: events } = await eventsQuery

  if (!events || events.length === 0) {
    return {
      total_margin_impact: 0,
      avg_impact_per_repricing: 0,
      repricing_count: 0,
      sku_details: [],
      timeline: [],
    }
  }

  // 2. Filter by SKU list if provided
  const filteredEvents = skuList
    ? events.filter(e => {
        const product = e.product as { ean: string } | null
        return product && skuList.includes(product.ean)
      })
    : events

  // 3. For each event, fetch post-change sales and compute impact
  const skuMap = new Map<string, RoiSkuDetail>()
  const timelineEntries: Array<{ date: string; impact: number }> = []

  for (const event of filteredEvents) {
    const product = event.product as { id: string; name: string; ean: string } | null
    if (!product || !event.old_price || !event.new_price) continue

    const sku = product.ean
    const eventDate = new Date(event.created_at)
    const dayAfter = new Date(eventDate)
    dayAfter.setDate(dayAfter.getDate() + 1)
    const thirtyDaysLater = new Date(eventDate)
    thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30)

    const fromDate = dayAfter.toISOString().split('T')[0]
    const toDate = thirtyDaysLater.toISOString().split('T')[0]

    // Fetch sales for this SKU in the J+1 to J+30 window
    const { data: sales } = await supabase
      .from('sales_data')
      .select('qty_sold, date')
      .eq('pharmacy_id', pharmacyId)
      .eq('sku', sku)
      .gte('date', fromDate)
      .lte('date', toDate)

    const totalQty = (sales ?? []).reduce((sum, s) => sum + s.qty_sold, 0)
    const priceDelta = event.new_price - event.old_price
    const marginImpact = priceDelta * totalQty

    // Aggregate by SKU
    const existing = skuMap.get(sku)
    if (existing) {
      existing.qty_sold_post_change += totalQty
      existing.margin_impact += marginImpact
      // Keep the latest repricing info
      existing.old_price = event.old_price
      existing.new_price = event.new_price
      existing.price_delta = priceDelta
      existing.repricing_date = event.created_at
    } else {
      skuMap.set(sku, {
        sku,
        product_name: product.name,
        old_price: event.old_price,
        new_price: event.new_price,
        price_delta: priceDelta,
        qty_sold_post_change: totalQty,
        margin_impact: marginImpact,
        repricing_date: event.created_at,
      })
    }

    // Timeline entry
    timelineEntries.push({
      date: event.created_at.split('T')[0],
      impact: marginImpact,
    })
  }

  // 4. Build cumulative timeline
  timelineEntries.sort((a, b) => a.date.localeCompare(b.date))
  let cumulative = 0
  const timeline = timelineEntries.map(entry => {
    cumulative += entry.impact
    return { date: entry.date, cumulative_impact: Math.round(cumulative * 100) / 100 }
  })

  // Deduplicate timeline by date (keep last cumulative value per date)
  const timelineMap = new Map<string, number>()
  for (const t of timeline) {
    timelineMap.set(t.date, t.cumulative_impact)
  }
  const deduplicatedTimeline = Array.from(timelineMap.entries()).map(([date, cumulative_impact]) => ({
    date,
    cumulative_impact,
  }))

  const skuDetails = Array.from(skuMap.values())
  const totalImpact = skuDetails.reduce((sum, d) => sum + d.margin_impact, 0)

  return {
    total_margin_impact: Math.round(totalImpact * 100) / 100,
    avg_impact_per_repricing: filteredEvents.length > 0
      ? Math.round((totalImpact / filteredEvents.length) * 100) / 100
      : 0,
    repricing_count: filteredEvents.length,
    sku_details: skuDetails.map(d => ({
      ...d,
      margin_impact: Math.round(d.margin_impact * 100) / 100,
    })),
    timeline: deduplicatedTimeline,
  }
}
