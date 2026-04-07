/**
 * Fallback IA — Claude pour les cas de repricing complexes.
 *
 * Appelé uniquement quand :
 * - Marge après alignement < 10%
 * - Écart de prix > 25%
 *
 * Le fallback en cas d'erreur est TOUJOURS un conseil concret et utile,
 * jamais un message générique "IA indisponible".
 */

import { anthropic } from '@/lib/anthropic/client'
import type { PriceSuggestion } from '@/types'
import type { DemandInfo } from './suggest-price'

interface AISuggestInput {
  product_name: string
  ean: string
  our_price: number
  cost_price: number
  min_price: number | null
  target_margin_pct: number
  competitor_name: string
  competitor_price: number
  price_diff_pct: number
  alert_type: string
  category: string | null
  demand?: DemandInfo | null
  market?: string
}

export async function suggestPriceAI(input: AISuggestInput): Promise<PriceSuggestion> {
  const isUS = input.market === 'us'
  const cur = isUS ? '$' : '€'
  const currentMargin = ((input.our_price - input.cost_price) / input.our_price) * 100
  const alignedMargin = ((input.competitor_price - input.cost_price) / input.competitor_price) * 100
  const floor = input.min_price
    ? Math.max(input.min_price, input.cost_price * 1.05)
    : input.cost_price * 1.05

  const demandCtx = input.demand?.demand_level && input.demand.demand_level !== 'unknown'
    ? isUS
      ? `\nProduct demand:
- Level: ${input.demand.demand_level === 'high' ? 'high (popular product)' : input.demand.demand_level === 'medium' ? 'medium' : 'low'}
- Amazon reviews: ${input.demand.amazon_reviews_count ?? 'not available'}
- Amazon rating: ${input.demand.amazon_rating ? `${input.demand.amazon_rating}/5` : 'not available'}`
      : `\nDemande produit :
- Niveau : ${input.demand.demand_level === 'high' ? 'forte (produit populaire)' : input.demand.demand_level === 'medium' ? 'moyenne' : 'faible'}
- Avis clients Amazon : ${input.demand.amazon_reviews_count ?? 'non disponible'}
- Note Amazon : ${input.demand.amazon_rating ? `${input.demand.amazon_rating}/5` : 'non disponible'}`
    : ''

  const priceDiffDesc = isUS
    ? (input.price_diff_pct > 0 ? `we are ${input.price_diff_pct.toFixed(1)}% more expensive` : `we are ${Math.abs(input.price_diff_pct).toFixed(1)}% cheaper`)
    : (input.price_diff_pct > 0 ? `nous sommes ${input.price_diff_pct.toFixed(1)}% plus cher` : `nous sommes ${Math.abs(input.price_diff_pct).toFixed(1)}% moins cher`)

  const complexReason = isUS
    ? (alignedMargin < 10 ? `aligning would reduce margin to ${alignedMargin.toFixed(1)}%, very risky` : `the ${Math.abs(input.price_diff_pct).toFixed(1)}% gap is unusual`)
    : (alignedMargin < 10 ? `s'aligner réduirait la marge à ${alignedMargin.toFixed(1)}%, très risqué` : `l'écart de ${Math.abs(input.price_diff_pct).toFixed(1)}% est inhabituel`)

  const prompt = isUS
    ? `You are a pricing expert for US pharmacies and health retailers.
You give advice like a senior pricing consultant: precise, data-driven, actionable.
Simple language — a non-technical pharmacist must understand everything immediately.

Product:
- ${input.product_name} (EAN: ${input.ean}, category: ${input.category ?? 'not specified'})
- Current selling price: ${cur}${input.our_price.toFixed(2)}
- Cost price: ${cur}${input.cost_price.toFixed(2)}
- Price floor (never go below): ${cur}${floor.toFixed(2)}
- Current margin: ${currentMargin.toFixed(1)}%
- Target margin: ${input.target_margin_pct}%
${demandCtx}

Competitor:
- ${input.competitor_name} sells at ${cur}${input.competitor_price.toFixed(2)} (${priceDiffDesc})
- Margin if we align: ${alignedMargin.toFixed(1)}%
- Why it's complex: ${complexReason}

Reply in JSON:
{
  "suggested_price": <number, never < ${floor.toFixed(2)}>,
  "strategy": "align" | "undercut" | "partial_align" | "hold" | "increase",
  "confidence": "high" | "medium" | "low",
  "reasoning": "<2-3 sentences in English, with key numbers: price, margin, %>"
}

Rules:
- Suggested price >= ${cur}${floor.toFixed(2)} (absolute floor)
- High demand → consider holding or increasing
- Low demand → prioritize margin
- ALWAYS provide a specific price and data-backed justification`
    : `Tu es un expert en pricing pour les pharmacies et parapharmacies françaises.
Tu donnes des conseils comme un consultant pricing senior : précis, chiffrés, actionnables.
Langage simple — un pharmacien non-technicien doit tout comprendre immédiatement.

Produit :
- ${input.product_name} (EAN: ${input.ean}, catégorie: ${input.category ?? 'non renseignée'})
- Prix de vente actuel : ${input.our_price.toFixed(2)} ${cur}
- Prix d'achat : ${input.cost_price.toFixed(2)} ${cur}
- Prix plancher (ne jamais descendre en dessous) : ${floor.toFixed(2)} ${cur}
- Marge actuelle : ${currentMargin.toFixed(1)}%
- Marge cible : ${input.target_margin_pct}%
${demandCtx}

Concurrent :
- ${input.competitor_name} vend à ${input.competitor_price.toFixed(2)} ${cur} (${priceDiffDesc})
- Marge si on s'alignait : ${alignedMargin.toFixed(1)}%
- Pourquoi c'est complexe : ${complexReason}

Réponds en JSON :
{
  "suggested_price": <nombre, jamais < ${floor.toFixed(2)}>,
  "strategy": "align" | "undercut" | "partial_align" | "hold" | "increase",
  "confidence": "high" | "medium" | "low",
  "reasoning": "<2-3 phrases en français, avec les chiffres clés : prix, marge, %>"
}

Règles :
- Prix suggéré ≥ ${floor.toFixed(2)} ${cur} (plancher absolu)
- Forte demande → envisager de maintenir ou augmenter
- Faible demande → privilégier la marge
- TOUJOURS donner un prix précis et une justification chiffrée`

  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250514',
      max_tokens: 400,
      messages: [{ role: 'user', content: prompt }],
    })

    const text = response.content[0].type === 'text' ? response.content[0].text : ''
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON in response')

    const parsed = JSON.parse(jsonMatch[0]) as {
      suggested_price: number
      strategy: string
      confidence: string
      reasoning: string
    }

    const safePrice = Math.max(parsed.suggested_price, floor)
    const projectedMargin = ((safePrice - input.cost_price) / safePrice) * 100

    return {
      suggested_price: Math.round(safePrice * 100) / 100,
      strategy: (['align', 'undercut', 'partial_align', 'hold', 'increase'].includes(parsed.strategy)
        ? parsed.strategy : 'hold') as PriceSuggestion['strategy'],
      confidence: (['high', 'medium', 'low'].includes(parsed.confidence)
        ? parsed.confidence : 'medium') as PriceSuggestion['confidence'],
      current_margin_pct: Math.round(currentMargin * 100) / 100,
      projected_margin_pct: Math.round(projectedMargin * 100) / 100,
      reasoning: parsed.reasoning,
    }
  } catch {
    // ── Deterministic fallback — NEVER show "AI unavailable" ──
    return buildDeterministicFallback(input, currentMargin, alignedMargin, floor, isUS)
  }
}

/**
 * Quand l'IA échoue, on donne quand même un conseil concret.
 */
function buildDeterministicFallback(
  input: AISuggestInput,
  currentMargin: number,
  alignedMargin: number,
  floor: number,
  isUS: boolean,
): PriceSuggestion {
  const { our_price, cost_price, target_margin_pct, competitor_price, competitor_name, demand } = input
  const cur = isUS ? '$' : '€'
  const dl = demand?.demand_level ?? 'unknown'

  // Case 1: Full alignment breaks margin but partial is possible
  const partialPrice = Math.round((our_price - (our_price - competitor_price) * 0.35) * 100) / 100
  const safePartial = Math.max(partialPrice, floor)
  const partialMargin = ((safePartial - cost_price) / safePartial) * 100

  if (safePartial < our_price && partialMargin >= target_margin_pct * 0.6) {
    const demandNote = isUS
      ? (dl === 'high'
        ? 'This product is in high demand, so this partial reduction should be enough to stay competitive.'
        : 'This reduces the gap without sacrificing your profitability.')
      : (dl === 'high'
        ? 'Ce produit étant très demandé, cette réduction partielle devrait suffire pour rester compétitif.'
        : 'Cela réduit l\'écart sans sacrifier votre rentabilité.')

    const reasoning = isUS
      ? `${competitor_name} is at ${cur}${competitor_price.toFixed(2)} but full alignment would reduce your margin to ${alignedMargin.toFixed(1)}%. Reduce to ${cur}${safePartial.toFixed(2)} (margin ${partialMargin.toFixed(1)}%). ${demandNote}`
      : `${competitor_name} est à ${competitor_price.toFixed(2)} ${cur} mais un alignement total réduirait votre marge à ${alignedMargin.toFixed(1)}%. Réduisez à ${safePartial.toFixed(2)} ${cur} (marge ${partialMargin.toFixed(1)}%). ${demandNote}`

    return {
      suggested_price: safePartial,
      strategy: 'partial_align',
      confidence: 'medium',
      current_margin_pct: Math.round(currentMargin * 100) / 100,
      projected_margin_pct: Math.round(partialMargin * 100) / 100,
      reasoning,
    }
  }

  // Case 2: No reduction is profitable → hold
  const advice = isUS
    ? (dl === 'high'
      ? 'This product is popular — your premium positioning is defensible. Leverage your expertise and in-store service.'
      : 'Leverage your pharmacy\'s added value (advice, proximity, trust) to justify the price gap.')
    : (dl === 'high'
      ? 'Ce produit est populaire — votre positionnement premium est défendable. Misez sur le conseil et le service en officine.'
      : 'Misez sur la valeur ajoutée de votre pharmacie (conseil, proximité, confiance) pour justifier l\'écart.')

  const reasoning = isUS
    ? `The gap with ${competitor_name} (${Math.abs(input.price_diff_pct).toFixed(1)}%) is significant but alignment would reduce your margin to ${alignedMargin.toFixed(1)}%, too risky. Keep ${cur}${our_price.toFixed(2)}. ${advice}`
    : `L'écart avec ${competitor_name} (${Math.abs(input.price_diff_pct).toFixed(1)}%) est important mais un alignement réduirait votre marge à ${alignedMargin.toFixed(1)}%, trop risqué. Maintenez ${our_price.toFixed(2)} ${cur}. ${advice}`

  return {
    suggested_price: our_price,
    strategy: 'hold',
    confidence: 'medium',
    current_margin_pct: Math.round(currentMargin * 100) / 100,
    projected_margin_pct: Math.round(currentMargin * 100) / 100,
    reasoning,
  }
}
