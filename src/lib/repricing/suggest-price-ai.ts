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
}

export async function suggestPriceAI(input: AISuggestInput): Promise<PriceSuggestion> {
  const currentMargin = ((input.our_price - input.cost_price) / input.our_price) * 100
  const alignedMargin = ((input.competitor_price - input.cost_price) / input.competitor_price) * 100
  const floor = input.min_price
    ? Math.max(input.min_price, input.cost_price * 1.05)
    : input.cost_price * 1.05

  const demandCtx = input.demand?.demand_level && input.demand.demand_level !== 'unknown'
    ? `\nDemande produit :
- Niveau : ${input.demand.demand_level === 'high' ? 'forte (produit populaire)' : input.demand.demand_level === 'medium' ? 'moyenne' : 'faible'}
- Avis clients Amazon : ${input.demand.amazon_reviews_count ?? 'non disponible'}
- Note Amazon : ${input.demand.amazon_rating ? `${input.demand.amazon_rating}/5` : 'non disponible'}`
    : ''

  const prompt = `Tu es un expert en pricing pour les pharmacies et parapharmacies françaises.
Tu donnes des conseils comme un consultant pricing senior : précis, chiffrés, actionnables.
Langage simple — un pharmacien non-technicien doit tout comprendre immédiatement.

Produit :
- ${input.product_name} (EAN: ${input.ean}, catégorie: ${input.category ?? 'non renseignée'})
- Prix de vente actuel : ${input.our_price.toFixed(2)} €
- Prix d'achat : ${input.cost_price.toFixed(2)} €
- Prix plancher (ne jamais descendre en dessous) : ${floor.toFixed(2)} €
- Marge actuelle : ${currentMargin.toFixed(1)}%
- Marge cible : ${input.target_margin_pct}%
${demandCtx}

Concurrent :
- ${input.competitor_name} vend à ${input.competitor_price.toFixed(2)} € (${input.price_diff_pct > 0 ? 'nous sommes ' + input.price_diff_pct.toFixed(1) + '% plus cher' : 'nous sommes ' + Math.abs(input.price_diff_pct).toFixed(1) + '% moins cher'})
- Marge si on s'alignait : ${alignedMargin.toFixed(1)}%
- Pourquoi c'est complexe : ${alignedMargin < 10 ? 's\'aligner réduirait la marge à ' + alignedMargin.toFixed(1) + '%, très risqué' : 'l\'écart de ' + Math.abs(input.price_diff_pct).toFixed(1) + '% est inhabituel'}

Réponds en JSON :
{
  "suggested_price": <nombre, jamais < ${floor.toFixed(2)}>,
  "strategy": "align" | "undercut" | "partial_align" | "hold" | "increase",
  "confidence": "high" | "medium" | "low",
  "reasoning": "<2-3 phrases en français, avec les chiffres clés : prix, marge, %>"
}

Règles :
- Prix suggéré ≥ ${floor.toFixed(2)} € (plancher absolu)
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
    // ── Fallback déterministe — JAMAIS de message "IA indisponible" ──
    return buildDeterministicFallback(input, currentMargin, alignedMargin, floor)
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
): PriceSuggestion {
  const { our_price, cost_price, target_margin_pct, competitor_price, competitor_name, demand } = input
  const dl = demand?.demand_level ?? 'unknown'

  // Cas 1 : L'alignement casse la marge mais un partiel est possible
  const partialPrice = Math.round((our_price - (our_price - competitor_price) * 0.35) * 100) / 100
  const safePartial = Math.max(partialPrice, floor)
  const partialMargin = ((safePartial - cost_price) / safePartial) * 100

  if (safePartial < our_price && partialMargin >= target_margin_pct * 0.6) {
    const demandNote = dl === 'high'
      ? 'Ce produit étant très demandé, cette réduction partielle devrait suffire pour rester compétitif.'
      : 'Cela réduit l\'écart sans sacrifier votre rentabilité.'

    return {
      suggested_price: safePartial,
      strategy: 'partial_align',
      confidence: 'medium',
      current_margin_pct: Math.round(currentMargin * 100) / 100,
      projected_margin_pct: Math.round(partialMargin * 100) / 100,
      reasoning: `${competitor_name} est à ${competitor_price.toFixed(2)} € mais un alignement total réduirait votre marge à ${alignedMargin.toFixed(1)}%. Réduisez à ${safePartial.toFixed(2)} € (marge ${partialMargin.toFixed(1)}%). ${demandNote}`,
    }
  }

  // Cas 2 : Aucune baisse n'est rentable → maintenir
  const advice = dl === 'high'
    ? `Ce produit est populaire — votre positionnement premium est défendable. Misez sur le conseil et le service en officine.`
    : `Misez sur la valeur ajoutée de votre pharmacie (conseil, proximité, confiance) pour justifier l'écart.`

  return {
    suggested_price: our_price,
    strategy: 'hold',
    confidence: 'medium',
    current_margin_pct: Math.round(currentMargin * 100) / 100,
    projected_margin_pct: Math.round(currentMargin * 100) / 100,
    reasoning: `L'écart avec ${competitor_name} (${Math.abs(input.price_diff_pct).toFixed(1)}%) est important mais un alignement réduirait votre marge à ${alignedMargin.toFixed(1)}%, trop risqué. Maintenez ${our_price.toFixed(2)} €. ${advice}`,
  }
}
