/**
 * Moteur de suggestion de prix — Algorithme de pricing professionnel.
 *
 * Inspiré des pratiques de repricing de Walmart, Amazon et des grandes enseignes.
 *
 * PRINCIPES FONDAMENTAUX :
 * ─────────────────────────
 * 1. Le prix de vente n'est JAMAIS en dessous du prix plancher (min_price)
 *    ni en dessous du coût d'achat + 5% de marge minimale
 * 2. La demande influence la stratégie : forte demande = plus de liberté pour
 *    maintenir ou augmenter, faible demande = privilégier la marge
 * 3. Le nombre de concurrents compte : isolé = maintenir, très concurrencé = agir
 * 4. On analyse TOUJOURS, même sans coût d'achat — on donne un conseil basé
 *    sur le positionnement marché
 *
 * STRATEGIES :
 * ─────────────
 * 1. increase      → Augmenter (forte demande, concurrent en hausse/rupture)
 * 2. undercut      → Passer 2% sous le concurrent (marge OK, volume à gagner)
 * 3. align         → S'aligner au concurrent (marge préservée)
 * 4. partial_align → Réduire l'écart de 50% (compromis marge/compétitivité)
 * 5. hold          → Maintenir le prix (marge critique ou demande faible)
 */

import type { PriceSuggestion, RepricingStrategy, SuggestionConfidence } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DemandInfo {
  demand_level: 'high' | 'medium' | 'low' | 'unknown' | null
  amazon_reviews_count: number | null
  amazon_rating: number | null
}

interface SuggestPriceInput {
  our_price: number
  cost_price: number | null
  min_price: number | null
  target_margin_pct: number
  alert_type: string
  alert_severity: string
  competitor_price: number
  competitor_name: string
  price_diff_pct: number
  competitor_count?: number
  demand?: DemandInfo | null
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function marginPct(price: number, cost: number): number {
  if (price <= 0) return 0
  return ((price - cost) / price) * 100
}

/** Prix minimum absolu — ne jamais descendre en dessous. */
function computeFloor(cost_price: number | null, min_price: number | null): number {
  const floors: number[] = []
  if (cost_price && cost_price > 0) floors.push(round2(cost_price * 1.05))
  if (min_price && min_price > 0) floors.push(min_price)
  return floors.length > 0 ? Math.max(...floors) : 0
}

/** Texte de contexte demande — clair, sans jargon. */
function demandText(demand: DemandInfo | null | undefined): string {
  if (!demand || !demand.demand_level || demand.demand_level === 'unknown') return ''
  const r = demand.amazon_reviews_count
  const note = demand.amazon_rating

  if (demand.demand_level === 'high') {
    const avis = r ? `${r.toLocaleString('fr-FR')} avis clients` : 'de nombreux avis clients'
    const star = note ? `, note ${note.toFixed(1)}/5` : ''
    return `Produit très demandé (${avis}${star}). `
  }
  if (demand.demand_level === 'medium') {
    return `Produit à demande moyenne (${r ?? '~50'} avis). `
  }
  return `Produit peu demandé en ligne. `
}

/** Texte de marge — utilisé dans le reasoning. */
function margeText(currentMargin: number | null, target: number): string {
  if (currentMargin === null) return ''
  if (currentMargin >= target) return `Votre marge actuelle (${currentMargin.toFixed(1)}%) est au-dessus de votre objectif de ${target}%. `
  if (currentMargin >= target * 0.7) return `Votre marge actuelle (${currentMargin.toFixed(1)}%) est légèrement sous votre objectif de ${target}%. `
  return `Votre marge actuelle (${currentMargin.toFixed(1)}%) est bien en dessous de votre objectif de ${target}%. `
}

/** Détermine si le cas est complexe → fallback IA. */
export function isComplexCase(input: SuggestPriceInput): boolean {
  if (!input.cost_price) return false
  const alignedMargin = marginPct(input.competitor_price, input.cost_price)
  if (alignedMargin < 10 && alignedMargin > 0) return true
  if (Math.abs(input.price_diff_pct) > 25) return true
  return false
}

// ─── Moteur principal ─────────────────────────────────────────────────────────

export function suggestPrice(input: SuggestPriceInput): PriceSuggestion {
  const {
    our_price, cost_price, min_price, target_margin_pct,
    alert_type, competitor_price, competitor_name, price_diff_pct,
    competitor_count, demand,
  } = input

  const hasCost = cost_price !== null && cost_price > 0
  const currentMargin = hasCost ? marginPct(our_price, cost_price!) : null
  const floor = computeFloor(cost_price, min_price)
  const dl = demand?.demand_level ?? 'unknown'
  const ctx = demandText(demand)
  const mrgCtx = margeText(currentMargin, target_margin_pct)

  // ════════════════════════════════════════════════════
  // CONCURRENT EN HAUSSE → Opportunité d'augmenter
  // ════════════════════════════════════════════════════
  if (alert_type === 'price_increase') {
    return handleCompetitorRaise(input, currentMargin, floor, ctx, mrgCtx)
  }

  // ════════════════════════════════════════════════════
  // CONCURRENT EN RUPTURE → Opportunité
  // ════════════════════════════════════════════════════
  if (alert_type === 'out_of_stock') {
    return handleOutOfStock(input, currentMargin, floor, ctx, mrgCtx)
  }

  // ════════════════════════════════════════════════════
  // ON EST MOINS CHER → Bonne nouvelle !
  // ════════════════════════════════════════════════════
  if (price_diff_pct < 0) {
    // On est moins cher que le concurrent — c'est positif
    const cheaperPct = Math.abs(price_diff_pct)
    if (currentMargin !== null && currentMargin < target_margin_pct && hasCost) {
      // On est moins cher mais notre marge est sous l'objectif → opportunité d'augmenter
      const newPrice = round2(Math.min(competitor_price * 0.97, our_price * 1.05))
      if (newPrice > our_price) {
        const proj = marginPct(newPrice, cost_price!)
        return mk(newPrice, 'increase', 'high', currentMargin, proj,
          `${ctx}Bonne nouvelle : vous êtes déjà ${cheaperPct.toFixed(1)}% moins cher que ${competitor_name} (${competitor_price.toFixed(2)} €). Votre marge est sous votre objectif — augmentez à ${newPrice.toFixed(2)} € pour l'améliorer de ${currentMargin.toFixed(1)}% à ${proj.toFixed(1)}%, tout en restant compétitif.`)
      }
    }
    return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
      `${ctx}${mrgCtx}Bonne position : vous êtes ${cheaperPct.toFixed(1)}% moins cher que ${competitor_name} (${competitor_price.toFixed(2)} €). Maintenez votre prix — vous êtes bien placé sur ce produit.`)
  }

  // ════════════════════════════════════════════════════
  // NOUVEAU CONCURRENT — écart faible → surveiller
  // ════════════════════════════════════════════════════
  if (alert_type === 'new_competitor' && price_diff_pct < 5) {
    return mk(our_price, 'hold', 'medium', currentMargin, currentMargin,
      `${ctx}${competitor_name} vient d'apparaître avec un écart de seulement ${price_diff_pct.toFixed(1)}%. Pas d'action immédiate nécessaire — surveillez si ce prix se maintient dans les prochains jours.`)
  }

  // ════════════════════════════════════════════════════
  // ON EST PLUS CHER → Évaluer l'ajustement
  // ════════════════════════════════════════════════════

  // ── CAS 1 : Pas de coût d'achat → analyse basée sur le positionnement marché
  if (!hasCost) {
    return handleNoCost(input, ctx)
  }

  // ── CAS 2 : On a le coût → analyse complète avec marge
  return handleFullAnalysis(input, currentMargin!, cost_price!, floor, ctx, mrgCtx)
}

// ─── Handlers spécialisés ─────────────────────────────────────────────────────

function handleCompetitorRaise(
  input: SuggestPriceInput,
  currentMargin: number | null,
  floor: number,
  ctx: string,
  mrgCtx: string,
): PriceSuggestion {
  const { our_price, cost_price, target_margin_pct, competitor_price, competitor_name, demand } = input
  const dl = demand?.demand_level ?? 'unknown'

  // Forte demande + concurrent qui monte → augmenter
  if (dl === 'high' && cost_price && currentMargin !== null) {
    const newPrice = round2(Math.min(competitor_price * 0.95, our_price * 1.05))
    if (newPrice > our_price && newPrice >= floor) {
      const proj = marginPct(newPrice, cost_price)
      return mk(newPrice, 'increase', 'high', currentMargin, proj,
        `${ctx}${competitor_name} a augmenté à ${competitor_price.toFixed(2)} €. Ce produit se vend très bien — augmentez à ${newPrice.toFixed(2)} € pour améliorer votre marge de ${currentMargin.toFixed(1)}% à ${proj.toFixed(1)}%, tout en restant compétitif.`)
    }
  }

  // Marge sous l'objectif → en profiter pour remonter
  if (currentMargin !== null && currentMargin < target_margin_pct && cost_price) {
    const newPrice = round2(Math.max(our_price * 1.03, Math.min(competitor_price * 0.97, cost_price / (1 - target_margin_pct / 100))))
    if (newPrice > our_price && newPrice >= floor) {
      const proj = marginPct(newPrice, cost_price)
      return mk(newPrice, 'increase', 'high', currentMargin, proj,
        `${ctx}${competitor_name} a augmenté ses prix. C'est l'occasion de remonter à ${newPrice.toFixed(2)} € et de passer votre marge de ${currentMargin.toFixed(1)}% à ${proj.toFixed(1)}%.`)
    }
  }

  // Déjà bien positionné → maintenir pour capter du trafic
  return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
    `${ctx}${competitor_name} a augmenté à ${competitor_price.toFixed(2)} €. ${mrgCtx}Maintenez votre prix à ${our_price.toFixed(2)} € pour attirer les clients sensibles au prix.`)
}

function handleOutOfStock(
  input: SuggestPriceInput,
  currentMargin: number | null,
  floor: number,
  ctx: string,
  mrgCtx: string,
): PriceSuggestion {
  const { our_price, cost_price, competitor_name, demand } = input
  const dl = demand?.demand_level ?? 'unknown'

  // Forte demande + rupture concurrent → augmenter
  if (dl === 'high' && cost_price && currentMargin !== null) {
    const newPrice = round2(our_price * 1.04) // +4%
    if (newPrice >= floor) {
      const proj = marginPct(newPrice, cost_price)
      return mk(newPrice, 'increase', 'medium', currentMargin, proj,
        `${ctx}${competitor_name} est en rupture de stock. Les clients vont se tourner vers vous — profitez-en pour augmenter à ${newPrice.toFixed(2)} € (+4%) et améliorer votre marge à ${proj.toFixed(1)}%.`)
    }
  }

  return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
    `${ctx}${competitor_name} est en rupture de stock. ${mrgCtx}Maintenez votre prix — les clients qui ne trouvent pas ce produit chez eux viendront naturellement chez vous.`)
}

/**
 * Analyse sans coût d'achat — basée uniquement sur le positionnement marché.
 * On ne dit PAS juste "renseignez votre prix d'achat". On donne un vrai conseil.
 */
function handleNoCost(
  input: SuggestPriceInput,
  ctx: string,
): PriceSuggestion {
  const { our_price, competitor_price, competitor_name, price_diff_pct, demand, competitor_count } = input
  const dl = demand?.demand_level ?? 'unknown'

  // ── Écart faible (<8%) → maintenir, l'écart n'est pas significatif
  if (price_diff_pct < 8) {
    return mk(our_price, 'hold', 'medium', null, null,
      `${ctx}L'écart avec ${competitor_name} est de ${price_diff_pct.toFixed(1)}% — c'est un écart normal en pharmacie. Les clients privilégient souvent la confiance et la proximité pour de si faibles différences. Maintenez votre prix.`)
  }

  // ── Écart moyen (8-20%) → alignement partiel conseillé
  if (price_diff_pct < 20) {
    const partialPrice = round2(our_price - (our_price - competitor_price) * 0.5)

    // Si forte demande et peu de concurrents → maintenir
    if (dl === 'high' && (competitor_count === undefined || competitor_count <= 2)) {
      return mk(our_price, 'hold', 'medium', null, null,
        `${ctx}Malgré un écart de ${price_diff_pct.toFixed(1)}% avec ${competitor_name}, ce produit se vend bien et vous avez peu de concurrence directe. Maintenez votre prix — la demande justifie votre positionnement.`)
    }

    return mk(partialPrice, 'partial_align', 'medium', null, null,
      `${ctx}${competitor_name} est à ${competitor_price.toFixed(2)} € soit ${price_diff_pct.toFixed(1)}% de moins. Réduire à ${partialPrice.toFixed(2)} € (mi-chemin) vous rendrait plus compétitif sans sacrifier toute votre marge. Pour une analyse plus fine, renseignez votre prix d'achat.`)
  }

  // ── Écart important (>20%) → analyse selon le type de concurrent
  if (competitor_name.includes('amazon')) {
    return mk(our_price, 'hold', 'medium', null, null,
      `${ctx}Amazon propose ce produit à ${competitor_price.toFixed(2)} €, soit ${price_diff_pct.toFixed(1)}% de moins. Les pharmacies en ligne comme Amazon ne peuvent pas offrir le conseil personnalisé que vous apportez. Pour savoir si un ajustement est rentable, renseignez votre prix d'achat dans la fiche produit.`)
  }
  return mk(our_price, 'hold', 'medium', null, null,
    `${ctx}${competitor_name} est à ${competitor_price.toFixed(2)} €, soit ${price_diff_pct.toFixed(1)}% de moins. Cet écart est significatif — vérifiez qu'il s'agit bien du même conditionnement. Renseignez votre prix d'achat pour savoir si un ajustement de prix est rentable.`)
}

/**
 * Analyse complète avec coût d'achat — le cas le plus précis.
 */
function handleFullAnalysis(
  input: SuggestPriceInput,
  currentMargin: number,
  costPrice: number,
  floor: number,
  ctx: string,
  mrgCtx: string,
): PriceSuggestion {
  const {
    our_price, target_margin_pct,
    competitor_price, competitor_name, price_diff_pct,
    competitor_count, demand,
  } = input
  const dl = demand?.demand_level ?? 'unknown'

  const alignedMargin = marginPct(competitor_price, costPrice)
  const undercutPrice = round2(competitor_price * 0.98)
  const undercutMargin = marginPct(undercutPrice, costPrice)
  const partialPrice = round2(our_price - (our_price - competitor_price) * 0.5)
  const partialMargin = marginPct(partialPrice, costPrice)

  // ── FORTE DEMANDE + PEU DE CONCURRENCE → pas besoin de baisser autant
  if (dl === 'high' && (competitor_count === undefined || competitor_count <= 2)) {
    if (price_diff_pct <= 8) {
      return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
        `${ctx}${mrgCtx}L'écart de ${price_diff_pct.toFixed(1)}% avec ${competitor_name} est faible et ce produit se vend très bien. Maintenez votre prix pour préserver votre marge de ${currentMargin.toFixed(1)}%.`)
    }
    if (partialPrice >= floor && partialMargin >= target_margin_pct * 0.7) {
      return mk(partialPrice, 'partial_align', 'high', currentMargin, partialMargin,
        `${ctx}${mrgCtx}La forte demande vous permet de ne réduire que partiellement. Passez à ${partialPrice.toFixed(2)} € (écart réduit de moitié avec ${competitor_name}) — votre marge reste à ${partialMargin.toFixed(1)}%.`)
    }
  }

  // ── FAIBLE DEMANDE → privilégier la marge, pas le volume
  if (dl === 'low' && price_diff_pct < 15) {
    return mk(our_price, 'hold', 'medium', currentMargin, currentMargin,
      `${ctx}${mrgCtx}Ce produit génère peu de ventes en ligne. L'écart de ${price_diff_pct.toFixed(1)}% avec ${competitor_name} a un impact limité sur votre chiffre d'affaires. Privilégiez votre marge.`)
  }

  // ── UNDERCUT : passer sous le concurrent (-2%) si marge OK
  if (undercutPrice >= floor && undercutMargin >= target_margin_pct) {
    return mk(undercutPrice, 'undercut', 'high', currentMargin, undercutMargin,
      `${ctx}${mrgCtx}Passez à ${undercutPrice.toFixed(2)} €, soit 2% sous ${competitor_name}. Votre marge reste confortable à ${undercutMargin.toFixed(1)}% (objectif : ${target_margin_pct}%). C'est la stratégie la plus agressive tout en préservant la rentabilité.`)
  }

  // ── ALIGNEMENT : même prix si marge OK
  if (competitor_price >= floor && alignedMargin >= target_margin_pct) {
    return mk(competitor_price, 'align', 'high', currentMargin, alignedMargin,
      `${ctx}${mrgCtx}Alignez-vous à ${competitor_price.toFixed(2)} € (prix ${competitor_name}). Votre marge passe de ${currentMargin.toFixed(1)}% à ${alignedMargin.toFixed(1)}%, toujours au-dessus de votre objectif de ${target_margin_pct}%.`)
  }

  // ── ALIGNEMENT avec marge réduite (>50% de la cible) → acceptable si la demande est là
  if (competitor_price >= floor && alignedMargin >= target_margin_pct * 0.5) {
    const volumeNote = dl === 'high'
      ? 'La forte demande pour ce produit peut compenser la baisse de marge par le volume de ventes.'
      : 'Évaluez si le volume de ventes sur ce produit justifie cette baisse de marge.'
    return mk(competitor_price, 'align', 'medium', currentMargin, alignedMargin,
      `${ctx}${mrgCtx}L'alignement à ${competitor_price.toFixed(2)} € réduirait votre marge à ${alignedMargin.toFixed(1)}% (sous votre objectif de ${target_margin_pct}%). ${volumeNote}`)
  }

  // ── ALIGNEMENT PARTIEL : réduire l'écart de 50%
  if (partialPrice >= floor && partialMargin > 0) {
    return mk(partialPrice, 'partial_align', 'medium', currentMargin, partialMargin,
      `${ctx}${mrgCtx}Un alignement total sur ${competitor_name} n'est pas rentable. Réduisez à ${partialPrice.toFixed(2)} € pour combler la moitié de l'écart — votre marge reste à ${partialMargin.toFixed(1)}%.`)
  }

  // ── HOLD : ne rien changer, marge trop critique
  const advice = dl === 'high'
    ? `Même avec une forte demande, un alignement sur ${competitor_name} casserait votre marge. Maintenez ${our_price.toFixed(2)} € et misez sur le conseil en officine et la fidélité client.`
    : `Un alignement sur ${competitor_name} n'est pas rentable. Maintenez ${our_price.toFixed(2)} € et différenciez-vous par la qualité de service, le conseil et la proximité.`

  return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
    `${ctx}${mrgCtx}${advice}`)
}

// ─── Builder ──────────────────────────────────────────────────────────────────

function mk(
  price: number,
  strategy: RepricingStrategy,
  confidence: SuggestionConfidence,
  currentMargin: number | null,
  projectedMargin: number | null,
  reasoning: string,
): PriceSuggestion {
  return {
    suggested_price: price,
    strategy,
    confidence,
    current_margin_pct: currentMargin,
    projected_margin_pct: projectedMargin !== null ? round2(projectedMargin) : null,
    reasoning,
  }
}
