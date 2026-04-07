/**
 * Amazon.fr price extractor via SerpApi.
 *
 * Searches Amazon.fr by product name+brand, extracts prices.
 * Same API key as Google Shopping, ~$0.015 per call, ~500ms.
 */

import { getJson } from 'serpapi'
import type { CompetitorPriceResult, DemandSignals, Market } from './price-extractor'

// ─── Types ────────────────────────────────────────────────────────────────────

interface AmazonResult {
  title?: string
  asin?: string
  link?: string
  price?: string
  extracted_price?: number
  is_prime?: boolean
  in_stock?: boolean
  rating?: number
  reviews?: number
  reviews_count?: number
  position?: number
}

interface AmazonResponse {
  organic_results?: AmazonResult[]
  error?: string
}

// ─── Relevance check ─────────────────────────────────────────────────────────

function extractSpecs(s: string): string[] {
  const lower = s.toLowerCase()
  const specs: string[] = []
  const patterns = lower.matchAll(/(\d+)\s*(mg|ml|iu|ct|oz|count|caps|capsules|tablets|softgels|gummies|tabs|caplets|fl\s*oz|mcg|g|kg|lb|lbs)\b/g)
  for (const m of patterns) {
    specs.push(`${m[1]}${m[2].replace(/\s/g, '').replace('count', 'ct').replace('capsules', 'caps').replace('tablets', 'tabs').replace('softgels', 'caps').replace('gummies', 'ct').replace('caplets', 'tabs')}`)
  }
  return specs
}

function isRelevantAmazonResult(
  resultTitle: string,
  product: { name: string; brand: string | null },
): boolean {
  const normalize = (s: string) =>
    s.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 1)

  const titleTokens = new Set(normalize(resultTitle))

  // Brand check
  const brandTokens = product.brand ? normalize(product.brand) : []
  if (brandTokens.length > 0 && !brandTokens.some(t => titleTokens.has(t))) {
    console.log(`[amazon] Filtered (wrong brand): "${resultTitle}" — expected "${product.brand}"`)
    return false
  }

  // Specs check (dosage, count, size)
  const productSpecs = extractSpecs(product.name)
  if (productSpecs.length > 0) {
    const titleSpecs = extractSpecs(resultTitle)
    if (!productSpecs.every(spec => titleSpecs.includes(spec))) {
      console.log(`[amazon] Filtered (wrong specs): "${resultTitle}" — expected [${productSpecs.join(', ')}], got [${titleSpecs.join(', ')}]`)
      return false
    }
  }

  return true
}

// ─── Main export ──────────────────────────────────────────────────────────────

export interface AmazonExtractionResult {
  prices: CompetitorPriceResult[]
  demand: DemandSignals | null
}

/**
 * Search Amazon.fr for a product and return the best matching price + demand signals.
 * Strategy: search by "brand name EAN" → filter relevant results → keep cheapest.
 * Also extracts demand signals: reviews count, rating, search position.
 */
export async function extractPricesViaAmazon(
  product: { name: string; ean: string; brand: string | null },
  market: Market = 'fr',
): Promise<AmazonExtractionResult> {
  const apiKey = process.env.SERPAPI_API_KEY
  if (!apiKey) {
    console.warn('[amazon] SERPAPI_API_KEY not set, skipping')
    return { prices: [], demand: null }
  }

  const amazonDomain = market === 'us' ? 'amazon.com' : 'amazon.fr'
  const amazonName = market === 'us' ? 'amazon.com' : 'amazon.fr'

  // Build search queries — name+brand is more reliable than EAN on Amazon
  const queries = [
    `${product.brand ?? ''} ${product.name}`.trim(),
    product.ean,
  ]

  for (const query of queries) {
    try {
      const response = await getJson({
        engine: 'amazon',
        api_key: apiKey,
        k: query,
        amazon_domain: amazonDomain,
      }) as AmazonResponse

      if (response.error) {
        console.error(`[amazon] API error: ${response.error}`)
        return { prices: [], demand: null }
      }

      const results = response.organic_results
      if (!results || results.length === 0) {
        continue
      }

      // Filter: must have a price, a link, and match our product
      const prices: CompetitorPriceResult[] = results
        .filter(r => {
          if (!r.extracted_price && !r.price) return false
          if (!r.link) return false
          if (r.extracted_price && r.extracted_price > 500) return false

          // Relevance check — verify title matches our product
          if (r.title) {
            if (!isRelevantAmazonResult(r.title, product)) return false
          }
          return true
        })
        .map(r => {
          let price = r.extracted_price ?? 0
          if (price === 0 && r.price) {
            const match = r.price.match(/(\d+[.,]\d{2})/)
            if (match) price = parseFloat(match[1].replace(',', '.'))
          }

          return {
            competitor_name: amazonName,
            competitor_url: cleanAmazonUrl(r.link ?? ''),
            price,
            in_stock: r.in_stock !== false, // default to true
            shipping_cost: r.is_prime ? 0 : 0, // Amazon Prime = free shipping
          }
        })
        .filter(r => r.price > 0)

      if (prices.length === 0) continue

      // Keep only the cheapest Amazon result
      prices.sort((a, b) => a.price - b.price)
      const cheapest = prices[0]

      // Extract demand signals from the best result
      const bestResult = results[0]
      const reviewsCount = bestResult?.reviews ?? bestResult?.reviews_count ?? null
      const rating = bestResult?.rating ?? null
      const searchPosition = bestResult?.position ?? 1

      const demand: DemandSignals = {
        amazon_reviews_count: reviewsCount,
        amazon_rating: rating,
        amazon_search_position: searchPosition,
        demand_level: classifyDemand(reviewsCount, rating),
      }

      console.log(`[amazon] Found ${prices.length} prices for "${product.name}" — cheapest: ${cheapest.price}€ | demand: ${demand.demand_level} (${reviewsCount ?? 0} avis, ${rating ?? 0}★)`)
      return { prices: [cheapest], demand }
    } catch (error) {
      console.error(`[amazon] Request failed for query "${query}":`, error)
    }
  }

  console.warn(`[amazon] No results for "${product.name}" (EAN: ${product.ean})`)
  return { prices: [], demand: null }
}

/**
 * Classify demand level from Amazon signals.
 * Uses review count as main proxy (more reviews = more buyers = higher demand).
 */
function classifyDemand(reviewsCount: number | null, rating: number | null): 'high' | 'medium' | 'low' | 'unknown' {
  if (reviewsCount === null) return 'unknown'

  // High demand: many reviews + good rating → best-seller product
  if (reviewsCount >= 500 && (rating === null || rating >= 3.5)) return 'high'
  if (reviewsCount >= 1000) return 'high' // Very popular regardless of rating

  // Medium demand: decent number of reviews
  if (reviewsCount >= 50) return 'medium'

  // Low demand: few reviews
  return 'low'
}

/**
 * Clean Amazon URL — remove tracking params, keep clean product link.
 */
function cleanAmazonUrl(url: string): string {
  // If it's a sponsored click URL, try to extract the actual product URL
  if (url.includes('/sspa/click')) {
    // Can't clean these easily, return as-is
    return url
  }

  // Clean standard Amazon URLs: keep up to /dp/ASIN
  const dpMatch = url.match(/(https:\/\/www\.amazon\.[a-z.]+\/[^/]+\/dp\/[A-Z0-9]{10})/)
  if (dpMatch) return dpMatch[1]

  return url
}
