/**
 * SerpApi Google Shopping extractor — fast, structured price scraping.
 *
 * One API call per EAN → all vendors with prices.
 * ~300ms per call, ~$0.015 per search.
 *
 * FILTRAGE :
 * 1. Whitelist de sources pharma/parapharma connues → toujours acceptées
 * 2. Blocklist de sources non-pharma → toujours rejetées (bricolage, papeterie, etc.)
 * 3. Sources inconnues → acceptées uniquement si le prix est cohérent
 * 4. Détection de prix aberrants → écart > 70% avec le prix le plus fréquent = rejeté
 */

import { getJson } from 'serpapi'
import type { CompetitorPriceResult, Market } from './price-extractor'

// ─── Types ────────────────────────────────────────────────────────────────────

interface GoogleShoppingResult {
  position: number
  title: string
  product_link?: string
  link?: string
  price?: string
  extracted_price?: number
  source: string
  in_stock?: boolean
  shipping?: string
  thumbnail?: string
}

interface GoogleShoppingResponse {
  shopping_results?: GoogleShoppingResult[]
  error?: string
}

// ─── Sources pharma/parapharma connues ───────────────────────────────────────

const PHARMA_WHITELIST_FR = new Set([
  // Parapharmacies en ligne
  'pharmagdd.com', 'pharma-gdd.com', 'pharma gdd',
  '1001pharmacies.com', '1001pharmacies', '1001 pharmacies',
  'shop-pharmacie.fr', 'shop-pharmacie', 'shop pharmacie',
  'docmorris.fr', 'docmorris',
  'cocooncenter.com', 'cocooncenter',
  'pharmacie-lafayette.com', 'pharmacie lafayette',
  'newpharma.fr', 'newpharma',
  'santediscount.com', 'santediscount', 'santédiscount',
  'easyparapharmacie.com', 'easyparapharmacie',
  'pharmasimple.com', 'pharmasimple',
  'doctipharma.com', 'doctipharma',
  'parapharmacie.fr', 'parapharmacie',
  'pharmashopi.com', 'pharmashopi',
  'universpharmacie.fr', 'univers-pharmacie-en-ligne', 'univers pharmacie',
  'lasante.net', 'lasante',
  'mon-pharmacien.com', 'mon pharmacien',
  'illicopharma.com', 'illicopharma',
  'paranatura.bio', 'paranatura',
  'parafamily.com', 'parafamily',
  'medicament.com', 'medicament',
  'powersante.com', 'powersante',
  'paraselection.com', 'paraselection',
  'pharmazon.fr', 'pharmazon',
  'pharmacy-center.com', 'pharmacy center',
  'citypharma.fr', 'citypharma',
  'pharmacie-en-ligne.com',
  'para-store.com', 'para store',
  'atida.fr', 'atida',
  'moncoinsante.com', 'mon coin sante',
  // Grandes enseignes
  'amazon.fr', 'amazon',
  'cdiscount.com', 'cdiscount',
  'leclerc.fr', 'e.leclerc', 'leclerc',
  'carrefour.fr', 'carrefour',
  'auchan.fr', 'auchan',
  'monoprix.fr', 'monoprix',
  'intermarche.com', 'intermarché',
])

const PHARMA_WHITELIST_US = new Set([
  // Major retailers
  'amazon.com', 'amazon',
  'walmart.com', 'walmart',
  'target.com', 'target',
  'costco.com', 'costco',
  // Pharmacies / drugstores
  'cvs.com', 'cvs',
  'walgreens.com', 'walgreens',
  'riteaid.com', 'rite aid',
  // Supplement / health retailers
  'iherb.com', 'iherb',
  'vitacost.com', 'vitacost',
  'swansonvitamins.com', 'swanson', 'swanson vitamins',
  'puritan.com', "puritans pride", 'puritanspride.com',
  'gnc.com', 'gnc',
  'vitaminshoppe.com', 'vitamin shoppe', 'the vitamin shoppe',
  'pipingrock.com', 'piping rock',
  'luckyvitamin.com', 'lucky vitamin',
  'bodybuilding.com', 'bodybuilding',
  'bulksupplements.com', 'bulk supplements',
  // General health
  'drugstore.com', 'drugstore',
  'healthwarehouse.com', 'health warehouse',
  'caretobeauty.com',
  'kroger.com', 'kroger',
  'heb.com', 'h-e-b',
])

function getWhitelist(market: Market): Set<string> {
  return market === 'us' ? PHARMA_WHITELIST_US : PHARMA_WHITELIST_FR
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ALIASES_FR: Record<string, string> = {
  'amazon.fr': 'amazon.fr',
  'amazon': 'amazon.fr',
  'cdiscount': 'cdiscount.com',
  'cdiscount.com': 'cdiscount.com',
  'e.leclerc': 'leclerc.fr',
  'leclerc': 'leclerc.fr',
  'parapharmacie': 'parapharmacie.fr',
  'pharma gdd': 'pharmagdd.com',
  'pharmagdd': 'pharmagdd.com',
  '1001pharmacies': '1001pharmacies.com',
  '1001 pharmacies': '1001pharmacies.com',
  'shop pharmacie': 'shop-pharmacie.fr',
  'shop-pharmacie': 'shop-pharmacie.fr',
  'docmorris': 'docmorris.fr',
  'cocooncenter': 'cocooncenter.com',
  'pharmacie lafayette': 'pharmacie-lafayette.com',
  'newpharma': 'newpharma.fr',
  'santédiscount': 'santediscount.com',
  'santediscount': 'santediscount.com',
  'easyparapharmacie': 'easyparapharmacie.com',
  'pharmasimple': 'pharmasimple.com',
  'doctipharma': 'doctipharma.com',
}

const ALIASES_US: Record<string, string> = {
  'amazon.com': 'amazon.com',
  'amazon': 'amazon.com',
  'walmart': 'walmart.com',
  'walmart.com': 'walmart.com',
  'target': 'target.com',
  'target.com': 'target.com',
  'cvs': 'cvs.com',
  'cvs.com': 'cvs.com',
  'walgreens': 'walgreens.com',
  'walgreens.com': 'walgreens.com',
  'rite aid': 'riteaid.com',
  'riteaid': 'riteaid.com',
  'iherb': 'iherb.com',
  'iherb.com': 'iherb.com',
  'vitacost': 'vitacost.com',
  'swanson': 'swansonvitamins.com',
  'swanson vitamins': 'swansonvitamins.com',
  'gnc': 'gnc.com',
  'gnc.com': 'gnc.com',
  'vitamin shoppe': 'vitaminshoppe.com',
  'the vitamin shoppe': 'vitaminshoppe.com',
  'costco': 'costco.com',
  'costco.com': 'costco.com',
  "puritans pride": 'puritanspride.com',
  'puritan': 'puritanspride.com',
}

function normalizeSource(source: string, market: Market = 'fr'): string {
  const s = source.toLowerCase().trim()
  const aliases = market === 'us' ? ALIASES_US : ALIASES_FR

  if (aliases[s]) return aliases[s]
  for (const [key, value] of Object.entries(aliases)) {
    if (s.includes(key)) return value
  }
  return s.replace(/^www\./, '').replace(/\s+/g, '-')
}

/**
 * Vérifie si une source est acceptée (pharma, parapharma, ou enseigne connue).
 * MODE WHITELIST STRICT : tout ce qui n'est pas reconnu est rejeté.
 * Mieux vaut moins de résultats mais corrects que beaucoup de résultats faux.
 */
function isAcceptedSource(source: string, market: Market = 'fr'): boolean {
  const s = source.toLowerCase().trim()
  const whitelist = getWhitelist(market)

  // Check whitelist exact
  if (whitelist.has(s)) return true

  // Check if any whitelist entry matches
  for (const w of whitelist) {
    if (s.includes(w) || w.includes(s)) return true
  }

  // Block marketplaces that may match pharma keywords by coincidence
  if (/ebay|aliexpress|wish\.com|temu|shein/.test(s)) return false

  // Heuristic: source name contains pharma-related keywords
  if (/pharma|paraphar|sante|santé|médic|medical|medic|officine|apotheke|drugstore/.test(s)) return true

  // Explicitly blocked — for logging purposes
  return false
}

/**
 * Extracts key product identifiers from a name: numbers with units (mg, ml, ct, oz, iu, etc.)
 * These are critical for matching — "Vitamin D3 2000 IU 220ct" is NOT the same as "Vitamin D3 1000 IU 60ct"
 */
function extractSpecs(s: string): string[] {
  const lower = s.toLowerCase()
  // Match patterns like: 2000iu, 220ct, 40ml, 500mg, 20oz, 150 count, 1000 iu, etc.
  const specs: string[] = []
  const patterns = lower.matchAll(/(\d+)\s*(mg|ml|iu|ct|oz|count|caps|capsules|tablets|softgels|gummies|tabs|caplets|fl\s*oz|mcg|g|kg|lb|lbs)\b/g)
  for (const m of patterns) {
    specs.push(`${m[1]}${m[2].replace(/\s/g, '').replace('count', 'ct').replace('capsules', 'caps').replace('tablets', 'tabs').replace('softgels', 'caps').replace('gummies', 'ct').replace('caplets', 'tabs')}`)
  }
  return specs
}

/**
 * Checks if a Google Shopping result title is relevant to the product we searched for.
 *
 * Strategy:
 * 1. Brand must match (if provided)
 * 2. Key product words must overlap (50%+)
 * 3. Product specs (dosage, count, size) must match — this is the critical filter
 *    e.g. "2000 IU" and "220ct" must both appear
 */
function isRelevantResult(
  resultTitle: string,
  product: { name: string; brand: string | null },
  isEanQuery: boolean,
): boolean {
  const normalize = (s: string) =>
    s.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 1)

  const titleLower = resultTitle.toLowerCase()
  const titleTokens = new Set(normalize(resultTitle))

  // 1. Brand check — must always match if we have a brand
  const brandTokens = product.brand ? normalize(product.brand) : []
  if (brandTokens.length > 0) {
    const brandMatch = brandTokens.some(t => titleTokens.has(t))
    if (!brandMatch) {
      console.log(`[serpapi] Filtered (wrong brand): "${resultTitle}" — expected "${product.brand}"`)
      return false
    }
  }

  // 2. Specs check — dosage/count/size must match
  const productSpecs = extractSpecs(product.name)
  if (productSpecs.length > 0) {
    const titleSpecs = extractSpecs(resultTitle)
    const specsMatch = productSpecs.every(spec => titleSpecs.includes(spec))
    if (!specsMatch) {
      console.log(`[serpapi] Filtered (wrong specs): "${resultTitle}" — expected specs [${productSpecs.join(', ')}], got [${titleSpecs.join(', ')}]`)
      return false
    }
  }

  // 3. For EAN queries that passed brand+specs, that's enough
  if (isEanQuery) return true

  // 4. For name queries, also check word overlap
  const productTokens = normalize(product.name)
    .filter(w => w.length > 2) // ignore short words for overlap
  const nameMatches = productTokens.filter(t => titleTokens.has(t)).length
  const nameRatio = productTokens.length > 0 ? nameMatches / productTokens.length : 0

  if (nameRatio < 0.4) {
    console.log(`[serpapi] Filtered (low name overlap): "${resultTitle}" (match: ${(nameRatio * 100).toFixed(0)}%)`)
    return false
  }

  return true
}

function parseShippingCost(shipping?: string): number {
  if (!shipping) return 0
  const lower = shipping.toLowerCase()
  if (lower.includes('gratuit') || lower.includes('free')) return 0
  const match = shipping.match(/(\d+[.,]\d{2})/)
  if (match) return parseFloat(match[1].replace(',', '.'))
  return 0
}

/**
 * Détecte les prix aberrants dans un ensemble de résultats.
 * Utilise le prix médian comme référence — un prix < 30% du médian
 * ou > 300% du médian est considéré comme un produit différent.
 */
function filterAberrantPrices(prices: CompetitorPriceResult[]): CompetitorPriceResult[] {
  if (prices.length < 2) return prices

  // Calculer le prix médian
  const sorted = [...prices].sort((a, b) => a.price - b.price)
  const median = sorted[Math.floor(sorted.length / 2)].price

  return prices.filter(p => {
    const ratio = p.price / median
    if (ratio < 0.3 || ratio > 3.0) {
      console.log(`[serpapi] Prix aberrant filtré: ${p.competitor_name} à ${p.price}€ (médian: ${median}€, ratio: ${ratio.toFixed(2)})`)
      return false
    }
    return true
  })
}

// ─── Main export ──────────────────────────────────────────────────────────────

export async function extractPricesViaSerpApi(
  product: { name: string; ean: string; brand: string | null },
  market: Market = 'fr',
): Promise<CompetitorPriceResult[]> {
  const apiKey = process.env.SERPAPI_API_KEY
  if (!apiKey) {
    console.warn('[serpapi] SERPAPI_API_KEY not set, skipping')
    return []
  }

  const gl = market === 'us' ? 'us' : 'fr'
  const hl = market === 'us' ? 'en' : 'fr'

  // Search by EAN/UPC first (most precise), fallback to name+brand
  const queries = [
    product.ean,
    `${product.brand ?? ''} ${product.name}`.trim(),
  ]

  for (let qi = 0; qi < queries.length; qi++) {
    const query = queries[qi]
    const isEanQuery = qi === 0 // first query is always EAN/UPC

    try {
      const response = await getJson('google_shopping', {
        api_key: apiKey,
        q: query,
        gl,
        hl,
        num: 20,
      }) as GoogleShoppingResponse

      if (response.error) {
        console.error(`[serpapi] API error: ${response.error}`)
        return []
      }

      const results = response.shopping_results
      if (!results || results.length === 0) continue

      const prices: CompetitorPriceResult[] = []
      let rejectedCount = 0

      for (const r of results) {
        // Must have a price and a source
        if (!r.extracted_price && !r.price) continue
        if (!r.source) continue

        // ── RELEVANCE CHECK : verify the result matches our product ──
        if (r.title && !isRelevantResult(r.title, product, isEanQuery)) {
          continue
        }

        const sourceName = normalizeSource(r.source, market)

        // ── WHITELIST STRICT : n'accepter que les sources reconnues ──
        if (!isAcceptedSource(r.source, market) && !isAcceptedSource(sourceName, market)) {
          rejectedCount++
          continue
        }

        let price = r.extracted_price ?? 0
        if (price === 0 && r.price) {
          const match = r.price.match(/(\d+[.,]\d{2})/)
          if (match) price = parseFloat(match[1].replace(',', '.'))
        }
        if (price <= 0) continue

        // ── Prix minimum de sécurité ──
        // Un médicament/cosmétique en dessous de 0.50€ est très suspect
        if (price < 0.50) {
          console.log(`[serpapi] Prix trop bas filtré: ${sourceName} à ${price}€ pour "${product.name}"`)
          continue
        }

        prices.push({
          competitor_name: sourceName,
          competitor_url: r.product_link ?? r.link ?? '',
          price,
          in_stock: r.in_stock !== false,
          shipping_cost: parseShippingCost(r.shipping),
        })
      }

      if (rejectedCount > 0) {
        console.log(`[serpapi] ${rejectedCount} source(s) non-pharma rejetée(s) pour "${product.name}"`)
      }

      // ── Filtrer les prix aberrants ──
      const cleaned = filterAberrantPrices(prices)

      // Deduplicate by competitor (keep cheapest)
      const byCompetitor = new Map<string, CompetitorPriceResult>()
      for (const p of cleaned) {
        const existing = byCompetitor.get(p.competitor_name)
        if (!existing || p.price < existing.price) {
          byCompetitor.set(p.competitor_name, p)
        }
      }

      const deduped = Array.from(byCompetitor.values())

      if (deduped.length > 0) {
        console.log(`[serpapi] ${deduped.length} prix fiables pour EAN ${product.ean} (query: "${query}")`)
        return deduped
      }
    } catch (error) {
      console.error(`[serpapi] Request failed for query "${query}":`, error)
    }
  }

  console.warn(`[serpapi] No results for EAN ${product.ean} (${product.name})`)
  return []
}
