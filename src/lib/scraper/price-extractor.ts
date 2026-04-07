/**
 * Price extractor — orchestrator that tries SerpApi first,
 * then falls back to Claude web_search/web_fetch.
 *
 * The interface is unchanged: callers still use extractCompetitorPrices().
 */

import Anthropic from '@anthropic-ai/sdk'
import { anthropic } from '@/lib/anthropic/client'
import { extractPricesViaSerpApi } from './serpapi-extractor'
import { extractPricesViaAmazon } from './amazon-extractor'
import type { Product } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CompetitorPriceResult {
  competitor_name: string
  competitor_url: string
  price: number
  in_stock: boolean
  shipping_cost: number
}

export interface DemandSignals {
  amazon_reviews_count: number | null
  amazon_rating: number | null
  amazon_search_position: number | null
  demand_level: 'high' | 'medium' | 'low' | 'unknown'
}

export interface ExtractionResult {
  prices: CompetitorPriceResult[]
  demand: DemandSignals | null
}

// ─── Claude fallback constants ───────────────────────────────────────────────

const COMPETITOR_SITES = [
  'amazon.fr', 'cdiscount.com', 'leclerc.fr',
  'parapharmacie.fr', 'pharmasimple.com', 'santediscount.com',
  '1001pharmacies.com', 'shop-pharmacie.fr', 'docmorris.fr',
  'cocooncenter.com', 'pharmacie-lafayette.com', 'newpharma.fr',
  'easyparapharmacie.com',
]

const SYSTEM_PROMPT = `Tu es un agent d'intelligence tarifaire pour les pharmacies françaises.
Tu recherches les prix des produits parapharmacie chez les concurrents en ligne.
Tu utilises toujours web_search pour trouver les pages produit, puis web_fetch pour extraire les prix exacts.
Tu réponds UNIQUEMENT en JSON valide, sans explications ni formatage Markdown.`

// ─── Claude fallback helpers ─────────────────────────────────────────────────

function extractJsonArray(text: string): CompetitorPriceResult[] | null {
  const trimmed = text.trim()
  if (trimmed.startsWith('[')) {
    try { return JSON.parse(trimmed) } catch {}
  }
  const mdBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (mdBlock) {
    try { return JSON.parse(mdBlock[1].trim()) } catch {}
  }
  const arrayMatch = text.match(/\[[\s\S]*\]/)
  if (arrayMatch) {
    try { return JSON.parse(arrayMatch[0]) } catch {}
  }
  return null
}

async function runWithContinuation(
  params: Anthropic.MessageCreateParamsNonStreaming,
  maxContinuations = 3,
): Promise<Anthropic.Message> {
  const messages = [...params.messages] as Anthropic.MessageParam[]
  let response!: Anthropic.Message
  let round = 0

  while (round <= maxContinuations) {
    const stream = anthropic.messages.stream({ ...params, messages })
    response = await stream.finalMessage()
    if (response.stop_reason !== 'pause_turn') break
    messages.push({ role: 'assistant', content: response.content })
    round++
  }

  return response
}

/**
 * Claude-based fallback scraper — used when SerpApi returns no results.
 * Uses Sonnet instead of Opus for cost efficiency.
 */
async function extractPricesViaClaude(
  product: Pick<Product, 'name' | 'ean' | 'brand'>,
): Promise<CompetitorPriceResult[]> {
  const competitorList = COMPETITOR_SITES.join(', ')
  const userPrompt = `Recherche le produit suivant sur les sites concurrents listés et retourne leurs prix actuels.

Produit : ${product.name}
Marque : ${product.brand ?? 'non précisée'}
EAN : ${product.ean}

Sites concurrents à vérifier : ${competitorList}

Pour chaque concurrent :
1. Utilise web_search avec l'EAN "${product.ean}" pour trouver la page produit exacte
2. Utilise web_fetch sur la page produit pour extraire le prix affiché
3. Note si le produit est disponible en stock

Retourne UNIQUEMENT un tableau JSON (aucun autre texte) :
[
  {
    "competitor_name": "parapharmacie.fr",
    "competitor_url": "https://...",
    "price": 12.50,
    "in_stock": true,
    "shipping_cost": 0
  }
]

Règles :
- N'inclus un concurrent que si tu trouves le produit exact (même EAN ou référence identique)
- Si le produit est en rupture de stock, inclus-le avec "in_stock": false
- shipping_cost = 0 si les frais de port ne sont pas mentionnés ou si livraison gratuite
- price = prix TTC du produit seul (sans frais de port)`

  const response = await runWithContinuation({
    model: 'claude-sonnet-4-5-20250514', // Sonnet instead of Opus for cost
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    tools: [
      { type: 'web_search_20260209', name: 'web_search' },
      { type: 'web_fetch_20260209', name: 'web_fetch' },
    ],
    messages: [{ role: 'user', content: userPrompt }],
  })

  for (const block of response.content) {
    if (block.type === 'text') {
      const results = extractJsonArray(block.text)
      if (results) {
        return results
          .filter(r => r.competitor_name && r.competitor_url && typeof r.price === 'number' && r.price > 0)
          .map(r => ({
            competitor_name: String(r.competitor_name).toLowerCase().replace(/^www\./, ''),
            competitor_url: String(r.competitor_url),
            price: Number(r.price),
            in_stock: Boolean(r.in_stock),
            shipping_cost: Number(r.shipping_cost ?? 0),
          }))
      }
    }
  }

  console.warn(`[claude-fallback] No prices found for EAN ${product.ean} (${product.name})`)
  return []
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Searches for competitor prices for a product.
 * Strategy:
 *   1. SerpApi Google Shopping + Amazon.fr in parallel (fast, cheap)
 *   2. Claude fallback if both return nothing (slow, expensive)
 *
 * Also returns demand signals from Amazon (reviews, rating, position).
 */
export async function extractCompetitorPrices(
  product: Pick<Product, 'name' | 'ean' | 'brand'>,
): Promise<ExtractionResult> {
  // 1. Try SerpApi Google Shopping + Amazon in parallel
  try {
    const [serpResults, amazonResults] = await Promise.allSettled([
      extractPricesViaSerpApi(product),
      extractPricesViaAmazon(product),
    ])

    const googlePrices = serpResults.status === 'fulfilled' ? serpResults.value : []
    const amazonData = amazonResults.status === 'fulfilled' ? amazonResults.value : { prices: [], demand: null }

    if (serpResults.status === 'rejected') {
      console.error(`[scraper] SerpApi failed for ${product.ean}:`, serpResults.reason)
    }
    if (amazonResults.status === 'rejected') {
      console.error(`[scraper] Amazon failed for ${product.ean}:`, amazonResults.reason)
    }

    // Merge results — Amazon prices won't conflict with Google Shopping sources
    const combined = [...googlePrices, ...amazonData.prices]

    if (combined.length > 0) {
      console.log(`[scraper] ${product.ean}: ${googlePrices.length} Google Shopping + ${amazonData.prices.length} Amazon = ${combined.length} total`)
      return { prices: combined, demand: amazonData.demand }
    }
  } catch (error) {
    console.error(`[scraper] SerpApi+Amazon failed for ${product.ean}:`, error)
  }

  // 2. Fallback to Claude (slow, but can find more)
  console.log(`[scraper] Falling back to Claude for ${product.ean} (${product.name})`)
  try {
    const prices = await extractPricesViaClaude(product)
    return { prices, demand: null }
  } catch (error) {
    console.error(`[scraper] Claude fallback also failed for ${product.ean}:`, error)
    return { prices: [], demand: null }
  }
}
