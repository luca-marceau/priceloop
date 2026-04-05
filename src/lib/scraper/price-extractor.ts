/**
 * Price extractor — uses Claude (web_search + web_fetch) to find and extract
 * competitor prices for a given product on French parapharmacie sites.
 */

import Anthropic from '@anthropic-ai/sdk'
import { anthropic } from '@/lib/anthropic/client'
import type { Product } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CompetitorPriceResult {
  competitor_name: string
  competitor_url: string
  price: number
  in_stock: boolean
  shipping_cost: number
}

// ─── Constants ────────────────────────────────────────────────────────────────

const COMPETITOR_SITES = [
  // Grandes marketplaces
  'amazon.fr',
  'cdiscount.com',
  'leclerc.fr',
  // Parapharmacies en ligne
  'parapharmacie.fr',
  'pharmasimple.com',
  'santediscount.com',
  '1001pharmacies.com',
  'shop-pharmacie.fr',
  'docmorris.fr',
  'cocooncenter.com',
  'pharmacie-lafayette.com',
  'newpharma.fr',
  'easyparapharmacie.com',
]

const SYSTEM_PROMPT = `Tu es un agent d'intelligence tarifaire pour les pharmacies françaises.
Tu recherches les prix des produits parapharmacie chez les concurrents en ligne.
Tu utilises toujours web_search pour trouver les pages produit, puis web_fetch pour extraire les prix exacts.
Tu réponds UNIQUEMENT en JSON valide, sans explications ni formatage Markdown.`

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Extracts the first valid JSON array from a string.
 * Claude may wrap JSON in markdown code blocks or add surrounding text.
 */
function extractJsonArray(text: string): CompetitorPriceResult[] | null {
  // Try direct parse first
  const trimmed = text.trim()
  if (trimmed.startsWith('[')) {
    try { return JSON.parse(trimmed) } catch {}
  }

  // Look for JSON array inside ```json ... ``` blocks
  const mdBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (mdBlock) {
    try { return JSON.parse(mdBlock[1].trim()) } catch {}
  }

  // Look for bare array anywhere in the string
  const arrayMatch = text.match(/\[[\s\S]*\]/)
  if (arrayMatch) {
    try { return JSON.parse(arrayMatch[0]) } catch {}
  }

  return null
}

/**
 * Runs a Claude request with server-side tools, resuming on pause_turn up to
 * maxContinuations times (server-side tool loop can hit a 10-iteration limit).
 */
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

    // Append assistant turn and re-send so the server resumes
    messages.push({ role: 'assistant', content: response.content })
    round++
  }

  return response
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Searches for a product across French parapharmacie competitors and returns
 * all prices found. Returns an empty array if Claude cannot find any pricing.
 */
export async function extractCompetitorPrices(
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
    model: 'claude-opus-4-6',
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    tools: [
      { type: 'web_search_20260209', name: 'web_search' },
      { type: 'web_fetch_20260209', name: 'web_fetch' },
    ],
    messages: [{ role: 'user', content: userPrompt }],
  })

  // Extract final text block from response
  for (const block of response.content) {
    if (block.type === 'text') {
      const results = extractJsonArray(block.text)
      if (results) {
        // Sanitize and validate each result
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

  console.warn(`[scraper] No prices found for EAN ${product.ean} (${product.name})`)
  return []
}
