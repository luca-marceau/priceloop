/**
 * Recommendation engine — generates categorized recommendations from multiple
 * data sources (pricing, stock, trends, seasonality, margin).
 *
 * Single entry point: generateRecommendations(pharmacyId, supabase)
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Product,
  CompetitorPrice,
  SearchVolumeTrend,
  SeasonalEvent,
  SupplierSpecialPrice,
  RecommendationCategory,
  AlertSeverity,
} from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────

interface RecommendationInsert {
  pharmacy_id: string
  product_id: string | null
  category: RecommendationCategory
  severity: AlertSeverity
  title: string
  message: string
  action_label: string | null
  data: Record<string, unknown>
  status: 'active'
}

interface ProductWithCompetitors extends Product {
  competitor_prices: CompetitorPrice[]
}

interface SalesAggregate {
  product_id: string
  total_qty: number
  days_span: number
  avg_daily_sales: number
}

interface CreditAggregate {
  product_id: string
  total_returned: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function pctDiff(our: number, their: number): number {
  if (our === 0) return 0
  return round2(((their - our) / our) * 100)
}

function marginPct(price: number, cost: number): number {
  if (price <= 0) return 0
  return round2(((price - cost) / price) * 100)
}

/** Build a Date from month/day for the current year. */
function eventDateThisYear(month: number, day: number): Date {
  const now = new Date()
  return new Date(now.getFullYear(), month - 1, day)
}

/** Build a Date from month/day for a given year. */
function eventDate(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day)
}

/** Determine pharmacy market from timezone or default 'fr'. */
function resolveMarket(pharmacy: { timezone?: string } | null): string {
  if (!pharmacy) return 'fr'
  const tz = pharmacy.timezone ?? ''
  if (tz.startsWith('America/') || tz.startsWith('US/')) return 'us'
  return 'fr'
}

// ─── i18n strings ────────────────────────────────────────────────────────────

type Lang = 'fr' | 'en'

const i18n: Record<string, Record<Lang, string>> = {
  // Pricing
  'pricing.cheaperHigh': { fr: '{competitor} est {pct}% moins cher', en: '{competitor} is {pct}% cheaper' },
  'pricing.cheaperHighMsg': { fr: '{name} : {competitor} vend a {compPrice} contre {ourPrice} chez vous. Ecart significatif de {pct}% — envisagez un repositionnement tarifaire.', en: '{name}: {competitor} sells at {compPrice} vs your {ourPrice}. Significant gap of {pct}% — consider repricing.' },
  'pricing.cheaperMed': { fr: '{competitor} est legerement moins cher', en: '{competitor} is slightly cheaper' },
  'pricing.cheaperMedMsg': { fr: '{name} : ecart de {pct}% avec {competitor} ({compPrice}). Surveillez l\'evolution.', en: '{name}: {pct}% gap with {competitor} ({compPrice}). Monitor the trend.' },
  'pricing.weAreCheaper': { fr: 'Vous etes {pct}% moins cher que le marche', en: 'You are {pct}% cheaper than the market' },
  'pricing.weAreCheaperMsg': { fr: '{name} : votre prix ({ourPrice}) est bien en dessous de {competitor} ({compPrice}). Augmentez legerement pour ameliorer votre marge.', en: '{name}: your price ({ourPrice}) is well below {competitor} ({compPrice}). Consider a slight increase to improve margins.' },
  'pricing.adjustPrice': { fr: 'Ajuster le prix', en: 'Adjust price' },
  'pricing.viewPrices': { fr: 'Voir les prix', en: 'View prices' },
  'pricing.increasePrice': { fr: 'Augmenter le prix', en: 'Increase price' },
  // Stock
  'stock.outOfStock': { fr: 'Rupture de stock', en: 'Out of stock' },
  'stock.outOfStockMsg': { fr: '{name} est en rupture de stock. Commandez immediatement pour ne pas perdre de ventes.', en: '{name} is out of stock. Order immediately to avoid lost sales.' },
  'stock.lowStock': { fr: 'Stock faible', en: 'Low stock' },
  'stock.lowStockMsg': { fr: '{name} : {stock} unites restantes (seuil de reapprovisionnement : {reorder}). Pensez a reapprovisionner.', en: '{name}: {stock} units remaining (reorder threshold: {reorder}). Consider restocking.' },
  'stock.urgentReorder': { fr: 'Reapprovisionnement urgent', en: 'Urgent reorder needed' },
  'stock.urgentReorderMsg': { fr: '{name} : il vous reste {days} jours de stock ({stock} unites) mais votre fournisseur met {lead} jours a livrer. Commandez maintenant.', en: '{name}: {days} days of stock left ({stock} units) but your supplier takes {lead} days to deliver. Order now.' },
  'stock.competitorOOS': { fr: 'Concurrent en rupture — opportunite', en: 'Competitor out of stock — opportunity' },
  'stock.competitorOOSMsg': { fr: '{name} : {competitors} {verb} en rupture de stock. Vous avez {stock} unites — captez la demande.', en: '{name}: {competitors} {verb} out of stock. You have {stock} units — capture the demand.' },
  'stock.order': { fr: 'Commander', en: 'Order' },
  'stock.orderNow': { fr: 'Commander maintenant', en: 'Order now' },
  'stock.viewProduct': { fr: 'Voir le produit', en: 'View product' },
  'stock.are': { fr: 'sont', en: 'are' },
  'stock.is': { fr: 'est', en: 'is' },
  // Trends
  'trends.demandUp': { fr: 'Demande en hausse', en: 'Rising demand' },
  'trends.demandUpMsg': { fr: '{name} : les recherches pour "{keyword}" ont augmente de {pct}%. Assurez-vous d\'avoir du stock et d\'etre bien positionne en prix.', en: '{name}: searches for "{keyword}" increased by {pct}%. Ensure you have stock and competitive pricing.' },
  'trends.demandDown': { fr: 'Interet en baisse', en: 'Declining interest' },
  'trends.demandDownMsg': { fr: '{name} : les recherches pour "{keyword}" ont baisse de {pct}%. Ajustez vos stocks en consequence.', en: '{name}: searches for "{keyword}" decreased by {pct}%. Adjust your stock accordingly.' },
  'trends.viewTrends': { fr: 'Voir les tendances', en: 'View trends' },
  // Seasonality
  'season.title': { fr: '{event} dans {days} jour{s}', en: '{event} in {days} day{s}' },
  'season.msg': { fr: '{event} commence le {date}. Remise moyenne du marche : {discount}%.{hist} Preparez vos promotions.', en: '{event} starts on {date}. Average market discount: {discount}%.{hist} Prepare your promotions.' },
  'season.histNote': { fr: ' L\'an dernier, les prix concurrents ont baisse en moyenne de {pct}% pendant cet evenement.', en: ' Last year, competitor prices dropped an average of {pct}% during this event.' },
  'season.prepare': { fr: 'Preparer les promotions', en: 'Prepare promotions' },
  // Margin
  'margin.critical': { fr: 'Marge critique', en: 'Critical margin' },
  'margin.criticalMsg': { fr: '{name} : marge de seulement {margin}%. Votre prix de vente ({ourPrice}) est dangereusement proche du cout d\'achat ({costPrice}). Action urgente requise.', en: '{name}: margin of only {margin}%. Your selling price ({ourPrice}) is dangerously close to cost ({costPrice}). Urgent action required.' },
  'margin.belowTarget': { fr: 'Marge sous objectif', en: 'Margin below target' },
  'margin.belowTargetMsg': { fr: '{name} : marge actuelle de {margin}% contre un objectif de {target}%. Ecart de {gap} points.', en: '{name}: current margin of {margin}% vs target of {target}%. Gap of {gap} points.' },
  'margin.volumeDiscount': { fr: 'Remise volume disponible', en: 'Volume discount available' },
  'margin.volumeDiscountMsg': { fr: '{name} : commandez {qty}+ unites aupres de {supplier} pour {savings}% d\'economie ({specialPrice}/unite au lieu de {costPrice}).', en: '{name}: order {qty}+ units from {supplier} for {savings}% savings ({specialPrice}/unit instead of {costPrice}).' },
  'margin.highReturns': { fr: 'Taux de retour eleve', en: 'High return rate' },
  'margin.highReturnsMsg': { fr: '{name} : {rate}% de retours ({returned} retours pour {sold} ventes sur 90 jours). Verifiez la qualite ou la description produit.', en: '{name}: {rate}% return rate ({returned} returns out of {sold} sales over 90 days). Check product quality or description.' },
  'margin.adjustPrice': { fr: 'Ajuster le prix', en: 'Adjust price' },
  'margin.viewMargin': { fr: 'Voir la marge', en: 'View margin' },
  'margin.orderVolume': { fr: 'Commander en volume', en: 'Order in bulk' },
  'margin.analyzeReturns': { fr: 'Analyser les retours', en: 'Analyze returns' },
}

function t(key: string, lang: Lang, vars?: Record<string, string | number>): string {
  const template = i18n[key]?.[lang] ?? i18n[key]?.fr ?? key
  if (!vars) return template
  return Object.entries(vars).reduce(
    (str, [k, v]) => str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
    template,
  )
}

function fmtPrice(v: number, lang: Lang): string {
  return lang === 'en' ? `$${v.toFixed(2)}` : `${v.toFixed(2)} EUR`
}

function langFromMarket(market: string): Lang {
  return market === 'us' ? 'en' : 'fr'
}

// ─── Data fetchers ────────────────────────────────────────────────────────────

async function fetchPharmacy(pharmacyId: string, supabase: SupabaseClient) {
  const { data } = await supabase
    .from('pharmacies')
    .select('id, timezone')
    .eq('id', pharmacyId)
    .single()
  return data as { id: string; timezone?: string } | null
}

async function fetchProducts(pharmacyId: string, supabase: SupabaseClient): Promise<Product[]> {
  const { data } = await supabase
    .from('products')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .eq('is_active', true)
  return (data ?? []) as Product[]
}

async function fetchLatestCompetitorPrices(
  productIds: string[],
  supabase: SupabaseClient,
): Promise<Map<string, CompetitorPrice[]>> {
  if (productIds.length === 0) return new Map()

  const { data } = await supabase
    .from('competitor_prices')
    .select('*')
    .in('product_id', productIds)
    .order('scraped_at', { ascending: false })

  const map = new Map<string, CompetitorPrice[]>()
  if (!data) return map

  // Keep only the latest price per product+competitor
  const seen = new Set<string>()
  for (const row of data as CompetitorPrice[]) {
    const key = `${row.product_id}::${row.competitor_name}`
    if (seen.has(key)) continue
    seen.add(key)
    const list = map.get(row.product_id) ?? []
    list.push(row)
    map.set(row.product_id, list)
  }
  return map
}

async function fetchSearchVolumeTrends(
  productIds: string[],
  supabase: SupabaseClient,
): Promise<Map<string, SearchVolumeTrend>> {
  if (productIds.length === 0) return new Map()

  const { data } = await supabase
    .from('search_volume_trends')
    .select('*')
    .in('product_id', productIds)
    .order('period_end', { ascending: false })

  const map = new Map<string, SearchVolumeTrend>()
  if (!data) return map

  // Keep only the most recent trend per product
  for (const row of data as SearchVolumeTrend[]) {
    if (!map.has(row.product_id)) {
      map.set(row.product_id, row)
    }
  }
  return map
}

async function fetchSeasonalEvents(
  market: string,
  supabase: SupabaseClient,
): Promise<SeasonalEvent[]> {
  const { data } = await supabase
    .from('seasonal_events')
    .select('*')
    .eq('market', market)
  return (data ?? []) as SeasonalEvent[]
}

async function fetchSupplierSpecialPrices(
  pharmacyId: string,
  productIds: string[],
  supabase: SupabaseClient,
): Promise<Map<string, SupplierSpecialPrice[]>> {
  if (productIds.length === 0) return new Map()

  const now = new Date().toISOString().slice(0, 10)
  const { data } = await supabase
    .from('supplier_special_prices')
    .select('*')
    .eq('pharmacy_id', pharmacyId)
    .in('product_id', productIds)
    .or(`valid_to.is.null,valid_to.gte.${now}`)

  const map = new Map<string, SupplierSpecialPrice[]>()
  if (!data) return map

  for (const row of data as SupplierSpecialPrice[]) {
    if (!row.product_id) continue
    const list = map.get(row.product_id) ?? []
    list.push(row)
    map.set(row.product_id, list)
  }
  return map
}

async function fetchSalesAggregates(
  pharmacyId: string,
  productIds: string[],
  supabase: SupabaseClient,
): Promise<Map<string, SalesAggregate>> {
  if (productIds.length === 0) return new Map()

  // Fetch last 90 days of sales, keyed by product EAN or sap_item_code
  const ninetyDaysAgo = new Date()
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

  const { data: products } = await supabase
    .from('products')
    .select('id, ean, sap_item_code')
    .in('id', productIds)

  if (!products || products.length === 0) return new Map()

  // Map both EAN and sap_item_code to product_id (SAP sales use ItemCode as SKU)
  const skuToProductId = new Map<string, string>()
  for (const p of products as { id: string; ean: string; sap_item_code: string | null }[]) {
    skuToProductId.set(p.ean, p.id)
    if (p.sap_item_code) {
      skuToProductId.set(p.sap_item_code, p.id)
    }
  }
  const skus = Array.from(skuToProductId.keys())

  const { data: sales } = await supabase
    .from('sales_data')
    .select('sku, date, qty_sold')
    .eq('pharmacy_id', pharmacyId)
    .in('sku', skus)
    .gte('date', ninetyDaysAgo.toISOString().slice(0, 10))

  const map = new Map<string, SalesAggregate>()
  if (!sales) return map

  // Aggregate by product
  const aggMap = new Map<string, { total: number; minDate: string; maxDate: string }>()
  for (const row of sales as { sku: string; date: string; qty_sold: number }[]) {
    const productId = skuToProductId.get(row.sku)
    if (!productId) continue
    const existing = aggMap.get(productId) ?? { total: 0, minDate: row.date, maxDate: row.date }
    existing.total += row.qty_sold
    if (row.date < existing.minDate) existing.minDate = row.date
    if (row.date > existing.maxDate) existing.maxDate = row.date
    aggMap.set(productId, existing)
  }

  for (const [productId, agg] of aggMap) {
    const daysSpan = Math.max(
      1,
      Math.ceil(
        (new Date(agg.maxDate).getTime() - new Date(agg.minDate).getTime()) /
          (1000 * 60 * 60 * 24),
      ) + 1,
    )
    map.set(productId, {
      product_id: productId,
      total_qty: agg.total,
      days_span: daysSpan,
      avg_daily_sales: round2(agg.total / daysSpan),
    })
  }
  return map
}

async function fetchCreditAggregates(
  pharmacyId: string,
  productIds: string[],
  supabase: SupabaseClient,
): Promise<Map<string, CreditAggregate>> {
  if (productIds.length === 0) return new Map()

  const ninetyDaysAgo = new Date()
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

  const { data } = await supabase
    .from('credit_notes')
    .select('product_id, quantity_returned')
    .eq('pharmacy_id', pharmacyId)
    .in('product_id', productIds)
    .gte('credit_date', ninetyDaysAgo.toISOString().slice(0, 10))

  const map = new Map<string, CreditAggregate>()
  if (!data) return map

  for (const row of data as { product_id: string; quantity_returned: number }[]) {
    if (!row.product_id) continue
    const existing = map.get(row.product_id) ?? { product_id: row.product_id, total_returned: 0 }
    existing.total_returned += row.quantity_returned
    map.set(row.product_id, existing)
  }
  return map
}

async function fetchHistoricalCompetitorPricesForEvent(
  productIds: string[],
  eventStartLastYear: Date,
  eventEndLastYear: Date,
  supabase: SupabaseClient,
): Promise<Map<string, number>> {
  if (productIds.length === 0) return new Map()

  const { data } = await supabase
    .from('competitor_prices')
    .select('product_id, price')
    .in('product_id', productIds)
    .gte('scraped_at', eventStartLastYear.toISOString())
    .lte('scraped_at', eventEndLastYear.toISOString())

  const map = new Map<string, { sum: number; count: number }>()
  if (!data) return new Map()

  for (const row of data as { product_id: string; price: number }[]) {
    const existing = map.get(row.product_id) ?? { sum: 0, count: 0 }
    existing.sum += row.price
    existing.count += 1
    map.set(row.product_id, existing)
  }

  const result = new Map<string, number>()
  for (const [pid, agg] of map) {
    result.set(pid, round2(agg.sum / agg.count))
  }
  return result
}

// ─── Recommendation generators ────────────────────────────────────────────────

function generatePricingRecommendations(
  products: Product[],
  competitorMap: Map<string, CompetitorPrice[]>,
  lang: Lang,
): RecommendationInsert[] {
  const recs: RecommendationInsert[] = []

  for (const product of products) {
    const competitors = competitorMap.get(product.id) ?? []
    if (competitors.length === 0) continue

    const inStockCompetitors = competitors.filter((c) => c.in_stock)
    if (inStockCompetitors.length === 0) continue

    const cheapest = inStockCompetitors.reduce((a, b) => (a.price < b.price ? a : b))
    const diffPct = pctDiff(product.our_price, cheapest.price)

    const baseData: Record<string, unknown> = {
      our_price: product.our_price,
      competitor_price: cheapest.price,
      competitor_name: cheapest.competitor_name,
      price_diff_pct: diffPct,
    }
    if (product.cost_price) {
      baseData.cost_price = product.cost_price
      baseData.current_margin_pct = marginPct(product.our_price, product.cost_price)
    }

    const vars = {
      name: product.name,
      competitor: cheapest.competitor_name,
      pct: Math.abs(diffPct).toFixed(1),
      compPrice: fmtPrice(cheapest.price, lang),
      ourPrice: fmtPrice(product.our_price, lang),
    }

    if (diffPct < -5) {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'pricing',
        severity: 'high',
        title: t('pricing.cheaperHigh', lang, vars),
        message: t('pricing.cheaperHighMsg', lang, vars),
        action_label: t('pricing.adjustPrice', lang),
        data: baseData,
        status: 'active',
      })
    } else if (diffPct < -2) {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'pricing',
        severity: 'medium',
        title: t('pricing.cheaperMed', lang, vars),
        message: t('pricing.cheaperMedMsg', lang, vars),
        action_label: t('pricing.viewPrices', lang),
        data: baseData,
        status: 'active',
      })
    } else if (diffPct > 15) {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'pricing',
        severity: 'low',
        title: t('pricing.weAreCheaper', lang, { ...vars, pct: diffPct.toFixed(1) }),
        message: t('pricing.weAreCheaperMsg', lang, vars),
        action_label: t('pricing.increasePrice', lang),
        data: baseData,
        status: 'active',
      })
    }
  }

  return recs
}

const STOCK_FRESHNESS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Products whose stock snapshot is older than 7 days are skipped entirely —
 * without a live sales feed (ERP or recurring CSV) any stock-based reco would
 * be noise at best, misleading at worst.
 */
function hasFreshStock(product: Product): boolean {
  if (!product.stock_synced_at) return false
  const age = Date.now() - new Date(product.stock_synced_at).getTime()
  return Number.isFinite(age) && age >= 0 && age <= STOCK_FRESHNESS_WINDOW_MS
}

function generateStockRecommendations(
  products: Product[],
  competitorMap: Map<string, CompetitorPrice[]>,
  salesMap: Map<string, SalesAggregate>,
  lang: Lang,
): RecommendationInsert[] {
  const recs: RecommendationInsert[] = []

  for (const product of products) {
    // Stale stock = no reco. Don't pretend we know the shelf state when we
    // haven't heard from the ERP in over a week.
    if (!hasFreshStock(product)) continue

    const stock = product.stock_quantity ?? 0
    const reorderPoint = product.reorder_point ?? 10
    const competitors = competitorMap.get(product.id) ?? []
    const sales = salesMap.get(product.id)

    const baseData: Record<string, unknown> = {
      stock_quantity: stock,
      our_price: product.our_price,
    }
    if (product.reorder_point) baseData.reorder_point = product.reorder_point
    if (product.supplier_lead_days) baseData.supplier_lead_days = product.supplier_lead_days
    if (sales) baseData.avg_daily_sales = sales.avg_daily_sales

    if (stock === 0) {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'stock',
        severity: 'high',
        title: t('stock.outOfStock', lang),
        message: t('stock.outOfStockMsg', lang, { name: product.name }),
        action_label: t('stock.order', lang),
        data: baseData,
        status: 'active',
      })
      continue
    }

    if (stock < reorderPoint) {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'stock',
        severity: 'medium',
        title: t('stock.lowStock', lang),
        message: t('stock.lowStockMsg', lang, { name: product.name, stock, reorder: reorderPoint }),
        action_label: t('stock.order', lang),
        data: baseData,
        status: 'active',
      })
    }

    if (
      product.supplier_lead_days &&
      sales &&
      sales.avg_daily_sales > 0 &&
      stock < product.supplier_lead_days * sales.avg_daily_sales
    ) {
      const daysOfStock = round2(stock / sales.avg_daily_sales)
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'stock',
        severity: 'high',
        title: t('stock.urgentReorder', lang),
        message: t('stock.urgentReorderMsg', lang, { name: product.name, days: daysOfStock.toFixed(0), stock, lead: product.supplier_lead_days }),
        action_label: t('stock.orderNow', lang),
        data: { ...baseData, days_of_stock_remaining: daysOfStock },
        status: 'active',
      })
    }

    const outOfStockCompetitors = competitors.filter((c) => !c.in_stock)
    if (outOfStockCompetitors.length > 0 && stock > 0) {
      const names = outOfStockCompetitors.map((c) => c.competitor_name).join(', ')
      const verb = t(outOfStockCompetitors.length > 1 ? 'stock.are' : 'stock.is', lang)
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'stock',
        severity: 'high',
        title: t('stock.competitorOOS', lang),
        message: t('stock.competitorOOSMsg', lang, { name: product.name, competitors: names, verb, stock }),
        action_label: t('stock.viewProduct', lang),
        data: {
          ...baseData,
          out_of_stock_competitors: outOfStockCompetitors.map((c) => c.competitor_name),
        },
        status: 'active',
      })
    }
  }

  return recs
}

function generateTrendsRecommendations(
  products: Product[],
  trendsMap: Map<string, SearchVolumeTrend>,
  lang: Lang,
): RecommendationInsert[] {
  const recs: RecommendationInsert[] = []

  for (const product of products) {
    const trend = trendsMap.get(product.id)
    if (!trend || trend.pct_change === null) continue

    const trendData = {
      our_price: product.our_price,
      stock_quantity: product.stock_quantity,
      keyword: trend.keyword,
      search_volume: trend.search_volume,
      pct_change: trend.pct_change,
      direction: trend.direction,
    }

    if (trend.pct_change > 30 && trend.direction === 'up') {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'trends',
        severity: 'medium',
        title: t('trends.demandUp', lang),
        message: t('trends.demandUpMsg', lang, { name: product.name, keyword: trend.keyword, pct: trend.pct_change.toFixed(0) }),
        action_label: t('trends.viewTrends', lang),
        data: trendData,
        status: 'active',
      })
    } else if (trend.pct_change < -20 && trend.direction === 'down') {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'trends',
        severity: 'low',
        title: t('trends.demandDown', lang),
        message: t('trends.demandDownMsg', lang, { name: product.name, keyword: trend.keyword, pct: Math.abs(trend.pct_change).toFixed(0) }),
        action_label: t('trends.viewTrends', lang),
        data: trendData,
        status: 'active',
      })
    }
  }

  return recs
}

async function generateSeasonalityRecommendations(
  pharmacyId: string,
  products: Product[],
  events: SeasonalEvent[],
  supabase: SupabaseClient,
  lang: Lang,
): Promise<RecommendationInsert[]> {
  const recs: RecommendationInsert[] = []
  const now = new Date()
  const in14Days = new Date()
  in14Days.setDate(now.getDate() + 14)

  const productIds = products.map((p) => p.id)
  const dateLocale = lang === 'en' ? 'en-US' : 'fr-FR'

  for (const event of events) {
    const eventStart = eventDateThisYear(event.typical_start_month, event.typical_start_day)
    const eventEnd = eventDateThisYear(event.typical_end_month, event.typical_end_day)

    if (eventStart < now || eventStart > in14Days) continue

    const lastYearStart = eventDate(
      now.getFullYear() - 1,
      event.typical_start_month,
      event.typical_start_day,
    )
    const lastYearEnd = eventDate(
      now.getFullYear() - 1,
      event.typical_end_month,
      event.typical_end_day,
    )

    const historicalAvgPrices = await fetchHistoricalCompetitorPricesForEvent(
      productIds,
      lastYearStart,
      lastYearEnd,
      supabase,
    )

    const productsWithHistory = products.filter((p) => historicalAvgPrices.has(p.id))
    const avgHistoricalDiscount =
      productsWithHistory.length > 0
        ? round2(
            productsWithHistory.reduce((sum, p) => {
              const histPrice = historicalAvgPrices.get(p.id)!
              const discount = ((p.our_price - histPrice) / p.our_price) * 100
              return sum + Math.max(0, discount)
            }, 0) / productsWithHistory.length,
          )
        : null

    const data: Record<string, unknown> = {
      event_name: event.name,
      event_start: eventStart.toISOString().slice(0, 10),
      event_end: eventEnd.toISOString().slice(0, 10),
      avg_discount_pct: event.avg_discount_pct,
      products_count: products.length,
    }
    if (avgHistoricalDiscount !== null) {
      data.avg_historical_discount = avgHistoricalDiscount
    }

    const daysUntil = Math.ceil(
      (eventStart.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    )

    const histNote = avgHistoricalDiscount !== null
      ? t('season.histNote', lang, { pct: avgHistoricalDiscount.toFixed(1) })
      : ''

    recs.push({
      pharmacy_id: pharmacyId,
      product_id: null,
      category: 'seasonality',
      severity: 'medium',
      title: t('season.title', lang, { event: event.name, days: daysUntil, s: daysUntil > 1 ? 's' : '' }),
      message: t('season.msg', lang, {
        event: event.name,
        date: eventStart.toLocaleDateString(dateLocale),
        discount: event.avg_discount_pct?.toFixed(0) ?? '?',
        hist: histNote,
      }),
      action_label: t('season.prepare', lang),
      data,
      status: 'active',
    })
  }

  return recs
}

function generateMarginRecommendations(
  products: Product[],
  salesMap: Map<string, SalesAggregate>,
  creditMap: Map<string, CreditAggregate>,
  specialPricesMap: Map<string, SupplierSpecialPrice[]>,
  lang: Lang,
): RecommendationInsert[] {
  const recs: RecommendationInsert[] = []

  for (const product of products) {
    if (!product.cost_price || product.cost_price <= 0) continue

    const margin = marginPct(product.our_price, product.cost_price)
    const baseData: Record<string, unknown> = {
      our_price: product.our_price,
      cost_price: product.cost_price,
      current_margin_pct: margin,
      target_margin_pct: product.target_margin_pct,
    }

    if (margin < 5) {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'margin',
        severity: 'high',
        title: t('margin.critical', lang),
        message: t('margin.criticalMsg', lang, { name: product.name, margin: margin.toFixed(1), ourPrice: fmtPrice(product.our_price, lang), costPrice: fmtPrice(product.cost_price, lang) }),
        action_label: t('margin.adjustPrice', lang),
        data: baseData,
        status: 'active',
      })
    } else if (margin < product.target_margin_pct) {
      recs.push({
        pharmacy_id: product.pharmacy_id,
        product_id: product.id,
        category: 'margin',
        severity: 'medium',
        title: t('margin.belowTarget', lang),
        message: t('margin.belowTargetMsg', lang, { name: product.name, margin: margin.toFixed(1), target: product.target_margin_pct, gap: (product.target_margin_pct - margin).toFixed(1) }),
        action_label: t('margin.viewMargin', lang),
        data: baseData,
        status: 'active',
      })
    }

    const specials = specialPricesMap.get(product.id) ?? []
    const stock = product.stock_quantity ?? 0
    const reorderPoint = product.reorder_point ?? 10
    const isLowStock = stock < reorderPoint

    if (specials.length > 0 && isLowStock) {
      const bestSpecial = specials.reduce((a, b) =>
        a.special_price < b.special_price ? a : b,
      )
      const savingsPct = round2(
        ((product.cost_price - bestSpecial.special_price) / product.cost_price) * 100,
      )
      if (savingsPct > 0) {
        recs.push({
          pharmacy_id: product.pharmacy_id,
          product_id: product.id,
          category: 'margin',
          severity: 'medium',
          title: t('margin.volumeDiscount', lang),
          message: t('margin.volumeDiscountMsg', lang, { name: product.name, qty: bestSpecial.min_quantity, supplier: bestSpecial.supplier_name, savings: savingsPct.toFixed(1), specialPrice: fmtPrice(bestSpecial.special_price, lang), costPrice: fmtPrice(product.cost_price, lang) }),
          action_label: t('margin.orderVolume', lang),
          data: {
            ...baseData,
            stock_quantity: stock,
            supplier_name: bestSpecial.supplier_name,
            min_quantity: bestSpecial.min_quantity,
            special_price: bestSpecial.special_price,
            savings_pct: savingsPct,
          },
          status: 'active',
        })
      }
    }

    const sales = salesMap.get(product.id)
    const credits = creditMap.get(product.id)
    if (sales && credits && sales.total_qty > 0) {
      const returnRate = round2((credits.total_returned / sales.total_qty) * 100)
      if (returnRate > 5) {
        recs.push({
          pharmacy_id: product.pharmacy_id,
          product_id: product.id,
          category: 'margin',
          severity: 'low',
          title: t('margin.highReturns', lang),
          message: t('margin.highReturnsMsg', lang, { name: product.name, rate: returnRate.toFixed(1), returned: credits.total_returned, sold: sales.total_qty }),
          action_label: t('margin.analyzeReturns', lang),
          data: {
            ...baseData,
            return_rate_pct: returnRate,
            total_returned: credits.total_returned,
            total_sold: sales.total_qty,
          },
          status: 'active',
        })
      }
    }
  }

  return recs
}

// ─── Batch insert ─────────────────────────────────────────────────────────────

async function insertInBatches(
  recommendations: RecommendationInsert[],
  supabase: SupabaseClient,
  batchSize = 50,
): Promise<void> {
  for (let i = 0; i < recommendations.length; i += batchSize) {
    const batch = recommendations.slice(i, i + batchSize)
    const { error } = await supabase.from('recommendations').insert(batch)
    if (error) {
      console.error(
        `[recommendations] Failed to insert batch ${i / batchSize + 1}:`,
        error.message,
      )
    }
  }
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Generates recommendations across 5 categories for a given pharmacy
 * and upserts them into the recommendations table.
 *
 * - Clears existing 'active' recommendations (preserves 'dismissed' and 'acted')
 * - Fetches all required data in parallel where possible
 * - Generates recommendations for: pricing, stock, trends, seasonality, margin
 * - Inserts in batches of 50
 */
export async function generateRecommendations(
  pharmacyId: string,
  supabase: SupabaseClient,
): Promise<{ count: number; errors: string[] }> {
  const errors: string[] = []

  // ── 1. Fetch pharmacy info and products ──
  const [pharmacy, products] = await Promise.all([
    fetchPharmacy(pharmacyId, supabase),
    fetchProducts(pharmacyId, supabase),
  ])

  if (!pharmacy) {
    return { count: 0, errors: ['Pharmacy not found'] }
  }

  if (products.length === 0) {
    // Clear any stale active recommendations
    await supabase
      .from('recommendations')
      .delete()
      .eq('pharmacy_id', pharmacyId)
      .eq('status', 'active')
    return { count: 0, errors: [] }
  }

  const productIds = products.map((p) => p.id)
  const market = resolveMarket(pharmacy)
  const lang = langFromMarket(market)

  // ── 2. Fetch all data sources in parallel ──
  const [competitorMap, trendsMap, seasonalEvents, specialPricesMap, salesMap, creditMap] =
    await Promise.all([
      fetchLatestCompetitorPrices(productIds, supabase),
      fetchSearchVolumeTrends(productIds, supabase).catch((err) => {
        // Table may not exist yet
        errors.push(`search_volume_trends: ${err.message}`)
        return new Map<string, SearchVolumeTrend>()
      }),
      fetchSeasonalEvents(market, supabase),
      fetchSupplierSpecialPrices(pharmacyId, productIds, supabase),
      fetchSalesAggregates(pharmacyId, productIds, supabase),
      fetchCreditAggregates(pharmacyId, productIds, supabase),
    ])

  // ── 3. Generate recommendations across all categories ──
  const pricingRecs = generatePricingRecommendations(products, competitorMap, lang)
  const stockRecs = generateStockRecommendations(products, competitorMap, salesMap, lang)
  const trendsRecs = generateTrendsRecommendations(products, trendsMap, lang)
  const seasonalityRecs = await generateSeasonalityRecommendations(
    pharmacyId,
    products,
    seasonalEvents,
    supabase,
    lang,
  )
  const marginRecs = generateMarginRecommendations(products, salesMap, creditMap, specialPricesMap, lang)

  const allRecommendations = [
    ...pricingRecs,
    ...stockRecs,
    ...trendsRecs,
    ...seasonalityRecs,
    ...marginRecs,
  ]

  // ── 4. Clear old active recommendations and insert new ones ──
  const { error: deleteError } = await supabase
    .from('recommendations')
    .delete()
    .eq('pharmacy_id', pharmacyId)
    .eq('status', 'active')

  if (deleteError) {
    errors.push(`Failed to clear old recommendations: ${deleteError.message}`)
  }

  if (allRecommendations.length > 0) {
    await insertInBatches(allRecommendations, supabase)
  }

  return { count: allRecommendations.length, errors }
}
