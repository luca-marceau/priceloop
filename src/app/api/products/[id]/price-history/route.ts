import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const { id: productId } = await params

  // Verify product belongs to user's pharmacy
  const { data: pharmacyUser } = await supabase
    .from('pharmacy_users')
    .select('pharmacy_id')
    .eq('user_id', user.id)
    .single()

  if (!pharmacyUser) {
    return NextResponse.json({ error: 'Aucune pharmacie liée' }, { status: 403 })
  }

  const { data: product } = await supabase
    .from('products')
    .select('id, pharmacy_id, name, ean, brand, category, our_price, cost_price, min_price, target_margin_pct, demand_level, amazon_reviews_count, amazon_rating')
    .eq('id', productId)
    .eq('pharmacy_id', pharmacyUser.pharmacy_id)
    .single()

  if (!product) {
    return NextResponse.json({ error: 'Produit non trouvé' }, { status: 404 })
  }

  // Parse period filter (default 30 days)
  const period = request.nextUrl.searchParams.get('period') ?? '30'
  const days = parseInt(period, 10)
  const since = new Date()
  since.setDate(since.getDate() - days)

  // Fetch all competitor prices for this product within the period
  const { data: competitorPrices } = await supabase
    .from('competitor_prices')
    .select('competitor_name, price, in_stock, scraped_at')
    .eq('product_id', productId)
    .gte('scraped_at', since.toISOString())
    .order('scraped_at', { ascending: true })

  // Group by competitor, keeping all data points
  const byCompetitor = new Map<string, Array<{ price: number; in_stock: boolean; date: string }>>()

  for (const cp of competitorPrices ?? []) {
    const key = cp.competitor_name
    if (!byCompetitor.has(key)) byCompetitor.set(key, [])
    byCompetitor.get(key)!.push({
      price: cp.price,
      in_stock: cp.in_stock,
      date: cp.scraped_at,
    })
  }

  // Determine top competitors by frequency (most data points = most relevant)
  const competitors = Array.from(byCompetitor.entries())
    .map(([name, points]) => ({
      name,
      points,
      latest_price: points[points.length - 1].price,
      data_points: points.length,
    }))
    .sort((a, b) => b.data_points - a.data_points)
    .slice(0, 6) // Top 6 competitors max for readability

  // Build unified timeline for chart
  // Each data point: { date, our_price, [competitor_name]: price }
  const allDates = new Set<string>()
  for (const c of competitors) {
    for (const p of c.points) {
      // Normalize to date only (YYYY-MM-DD) for daily grouping
      allDates.add(p.date.slice(0, 10))
    }
  }

  const sortedDates = Array.from(allDates).sort()

  const timeline = sortedDates.map(date => {
    const point: Record<string, number | string> = {
      date,
      our_price: product.our_price,
    }

    for (const c of competitors) {
      // Find the closest data point for this date (same day or most recent before)
      const match = c.points
        .filter(p => p.date.slice(0, 10) <= date)
        .pop()
      if (match) {
        point[c.name] = match.price
      }
    }

    return point
  })

  return NextResponse.json({
    data: {
      product,
      competitors: competitors.map(c => ({
        name: c.name,
        latest_price: c.latest_price,
        data_points: c.data_points,
      })),
      timeline,
      period: days,
    },
  })
}
