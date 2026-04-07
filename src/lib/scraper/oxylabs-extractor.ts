/**
 * Oxylabs E-Commerce Scraper — direct product search on Amazon & Walmart.
 *
 * Much more accurate than Google Shopping because we search directly
 * on the retailer's site by UPC/product name.
 *
 * Pricing: ~$2.40/1000 requests (vs $15/1000 for SerpAPI).
 *
 * Used for US market only. FR market still uses SerpAPI Google Shopping.
 */

import type { CompetitorPriceResult, DemandSignals } from './price-extractor'

// ─── Types ────────────────────────────────────────────────────────────────────

interface OxylabsRequest {
  source: string
  query?: string
  url?: string
  domain?: string
  geo_location?: string
  parse: boolean
  [key: string]: unknown
}

interface OxylabsAmazonProduct {
  title?: string
  price?: number
  price_strikethrough?: number
  currency?: string
  url?: string
  asin?: string
  is_amazons_choice?: boolean
  is_best_seller?: boolean
  is_prime?: boolean
  rating?: number
  reviews_count?: number
  pos?: number
  in_stock?: boolean
}

interface OxylabsWalmartProduct {
  title?: string
  price?: number
  url?: string
  in_stock?: boolean
  rating?: number
  reviews_count?: number
  seller?: string
}

interface OxylabsResponse {
  results: Array<{
    content: {
      results?: {
        organic?: OxylabsAmazonProduct[]
        paid?: OxylabsAmazonProduct[]
      }
      // Walmart search format
      organic_results?: OxylabsWalmartProduct[]
      // Single product page format
      price?: number
      title?: string
      url?: string
      asin?: string
      rating?: number
      reviews_count?: number
    }
    status_code: number
  }>
}

// ─── Specs matching (shared with serpapi-extractor) ──────────────────────────

function extractSpecs(s: string): string[] {
  const lower = s.toLowerCase()
  const specs: string[] = []
  const patterns = lower.matchAll(
    /(\d+)\s*(mg|ml|iu|ct|oz|count|caps|capsules|tablets|softgels|gummies|tabs|caplets|fl\s*oz|mcg|g|kg|lb|lbs)\b/g,
  )
  for (const m of patterns) {
    specs.push(
      `${m[1]}${m[2]
        .replace(/\s/g, '')
        .replace('count', 'ct')
        .replace('capsules', 'caps')
        .replace('tablets', 'tabs')
        .replace('softgels', 'caps')
        .replace('gummies', 'ct')
        .replace('caplets', 'tabs')}`,
    )
  }
  return specs
}

function isRelevantResult(
  resultTitle: string,
  product: { name: string; brand: string | null },
  isUpcQuery: boolean = false,
): boolean {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1)

  const titleTokens = new Set(normalize(resultTitle))

  // 1. Brand check — SKIP for UPC queries (UPC already identifies the product)
  //    On Amazon, brand is often in a separate field, not in the title
  if (!isUpcQuery) {
    const brandTokens = product.brand ? normalize(product.brand) : []
    if (brandTokens.length > 0 && !brandTokens.some((t) => titleTokens.has(t))) {
      console.log(`[oxylabs] Filtered (wrong brand): "${resultTitle}" — expected "${product.brand}"`)
      return false
    }
  }

  // 2. Specs check (dosage, count, size) — only for name queries
  //    UPC queries are already precise enough, specs in title may differ in format
  if (!isUpcQuery) {
    const productSpecs = extractSpecs(product.name)
    if (productSpecs.length > 0) {
      const titleSpecs = extractSpecs(resultTitle)
      if (!productSpecs.every((spec) => titleSpecs.includes(spec))) {
        console.log(
          `[oxylabs] Filtered (wrong specs): "${resultTitle}" — expected [${productSpecs.join(', ')}], got [${titleSpecs.join(', ')}]`,
        )
        return false
      }
    }
  }

  // 3. For UPC queries, do a light keyword check — at least some product words should match
  if (isUpcQuery) {
    const productTokens = normalize(product.name).filter((w) => w.length > 3)
    const matches = productTokens.filter((t) => titleTokens.has(t)).length
    const ratio = productTokens.length > 0 ? matches / productTokens.length : 0
    if (ratio < 0.2) {
      console.log(`[oxylabs] Filtered (UPC but too different): "${resultTitle}" — only ${(ratio * 100).toFixed(0)}% match with "${product.name}"`)
      return false
    }
  }

  return true
}

// ─── Oxylabs API call ────────────────────────────────────────────────────────

async function callOxylabs(payload: OxylabsRequest): Promise<OxylabsResponse | null> {
  const username = process.env.OXYLABS_USERNAME
  const password = process.env.OXYLABS_PASSWORD

  if (!username || !password) {
    console.warn('[oxylabs] OXYLABS_USERNAME or OXYLABS_PASSWORD not set, skipping')
    return null
  }

  try {
    const response = await fetch('https://realtime.oxylabs.io/v1/queries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
      },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[oxylabs] API error ${response.status}: ${errorText}`)
      return null
    }

    return (await response.json()) as OxylabsResponse
  } catch (error) {
    console.error('[oxylabs] Request failed:', error)
    return null
  }
}

// ─── Amazon US via Oxylabs ──────────────────────────────────────────────────

export interface OxylabsExtractionResult {
  prices: CompetitorPriceResult[]
  demand: DemandSignals | null
}

/**
 * Search Amazon.com for a product using Oxylabs E-Commerce Scraper.
 * Tries UPC first (most precise), then brand+name.
 */
export async function extractPricesViaOxylabsAmazon(
  product: { name: string; ean: string; brand: string | null },
): Promise<OxylabsExtractionResult> {
  const queries = [
    product.ean, // UPC search first
    `${product.brand ?? ''} ${product.name}`.trim(),
  ]

  for (let qi = 0; qi < queries.length; qi++) {
    const query = queries[qi]
    const isUpcQuery = qi === 0 // first query is always UPC

    const response = await callOxylabs({
      source: 'amazon_search',
      domain: 'com',
      query,
      parse: true,
    })

    if (!response || !response.results?.[0]) continue

    const result = response.results[0]
    if (result.status_code !== 200) {
      console.error(`[oxylabs-amazon] Status ${result.status_code} for query "${query}"`)
      continue
    }

    const organic = result.content?.results?.organic
    if (!organic || organic.length === 0) continue

    const prices: CompetitorPriceResult[] = []
    let bestDemand: DemandSignals | null = null

    for (const item of organic) {
      if (!item.price || item.price <= 0) continue
      if (item.price > 500) continue // Safety cap

      // Relevance check — relaxed for UPC queries (UPC = exact product)
      if (item.title && !isRelevantResult(item.title, product, isUpcQuery)) continue

      const url = item.asin
        ? `https://www.amazon.com/dp/${item.asin}`
        : item.url ?? ''

      prices.push({
        competitor_name: 'amazon.com',
        competitor_url: url,
        price: item.price,
        in_stock: item.in_stock !== false,
        shipping_cost: item.is_prime ? 0 : 0,
      })

      // Capture demand signals from first relevant result
      if (!bestDemand) {
        bestDemand = {
          amazon_reviews_count: item.reviews_count ?? null,
          amazon_rating: item.rating ?? null,
          amazon_search_position: item.pos ?? 1,
          demand_level: classifyDemand(item.reviews_count ?? null, item.rating ?? null),
        }
      }
    }

    if (prices.length > 0) {
      // Keep cheapest
      prices.sort((a, b) => a.price - b.price)
      console.log(
        `[oxylabs-amazon] Found ${prices.length} prices for "${product.name}" — cheapest: $${prices[0].price} | query: "${query}"`,
      )
      return { prices: [prices[0]], demand: bestDemand }
    }
  }

  console.warn(`[oxylabs-amazon] No results for "${product.name}" (UPC: ${product.ean})`)
  return { prices: [], demand: null }
}

// ─── Walmart US via Oxylabs ─────────────────────────────────────────────────

/**
 * Search Walmart.com for a product using Oxylabs E-Commerce Scraper.
 * Tries UPC first, then brand+name.
 */
export async function extractPricesViaOxylabsWalmart(
  product: { name: string; ean: string; brand: string | null },
): Promise<CompetitorPriceResult[]> {
  const queries = [
    product.ean,
    `${product.brand ?? ''} ${product.name}`.trim(),
  ]

  for (let qi = 0; qi < queries.length; qi++) {
    const query = queries[qi]
    const isUpcQuery = qi === 0

    const response = await callOxylabs({
      source: 'walmart_search',
      query,
      parse: true,
    })

    if (!response || !response.results?.[0]) continue

    const result = response.results[0]
    if (result.status_code !== 200) {
      console.error(`[oxylabs-walmart] Status ${result.status_code} for query "${query}"`)
      continue
    }

    const organic = result.content?.organic_results
    if (!organic || organic.length === 0) continue

    const prices: CompetitorPriceResult[] = []

    for (const item of organic) {
      if (!item.price || item.price <= 0) continue
      if (item.price > 500) continue

      // Relevance check — relaxed for UPC queries
      if (item.title && !isRelevantResult(item.title, product, isUpcQuery)) continue

      prices.push({
        competitor_name: 'walmart.com',
        competitor_url: item.url ?? '',
        price: item.price,
        in_stock: item.in_stock !== false,
        shipping_cost: 0,
      })
    }

    if (prices.length > 0) {
      prices.sort((a, b) => a.price - b.price)
      console.log(
        `[oxylabs-walmart] Found ${prices.length} prices for "${product.name}" — cheapest: $${prices[0].price} | query: "${query}"`,
      )
      return [prices[0]]
    }
  }

  console.warn(`[oxylabs-walmart] No results for "${product.name}" (UPC: ${product.ean})`)
  return []
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function classifyDemand(
  reviewsCount: number | null,
  rating: number | null,
): 'high' | 'medium' | 'low' | 'unknown' {
  if (reviewsCount === null) return 'unknown'
  if (reviewsCount >= 500 && (rating === null || rating >= 3.5)) return 'high'
  if (reviewsCount >= 1000) return 'high'
  if (reviewsCount >= 50) return 'medium'
  return 'low'
}
