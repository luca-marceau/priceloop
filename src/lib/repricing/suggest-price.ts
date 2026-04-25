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

// ─── i18n ─────────────────────────────────────────────────────────────────────

type Lang = 'en' | 'fr'

const i18n: Record<string, Record<Lang, string>> = {
  // Demand text
  'demand.high': { fr: 'Produit tres demande ({avis}{star}). ', en: 'High-demand product ({avis}{star}). ' },
  'demand.highAvis': { fr: '{count} avis clients', en: '{count} customer reviews' },
  'demand.highAvisDefault': { fr: 'de nombreux avis clients', en: 'many customer reviews' },
  'demand.medium': { fr: 'Produit a demande moyenne ({avis} avis). ', en: 'Medium-demand product ({avis} reviews). ' },
  'demand.low': { fr: 'Produit peu demande en ligne. ', en: 'Low-demand product online. ' },

  // Margin text
  'margin.above': { fr: 'Votre marge actuelle ({margin}%) est au-dessus de votre objectif de {target}%. ', en: 'Your current margin ({margin}%) is above your target of {target}%. ' },
  'margin.slightlyBelow': { fr: 'Votre marge actuelle ({margin}%) est legerement sous votre objectif de {target}%. ', en: 'Your current margin ({margin}%) is slightly below your target of {target}%. ' },
  'margin.wellBelow': { fr: 'Votre marge actuelle ({margin}%) est bien en dessous de votre objectif de {target}%. ', en: 'Your current margin ({margin}%) is well below your target of {target}%. ' },

  // Competitor raise
  'raise.highDemand': { fr: '{ctx}{competitor} a augmente a {compPrice} EUR. Ce produit se vend tres bien — augmentez a {newPrice} EUR pour ameliorer votre marge de {curMargin}% a {projMargin}%, tout en restant competitif.', en: '{ctx}{competitor} raised to {compPrice}. This product sells very well — raise to {newPrice} to improve your margin from {curMargin}% to {projMargin}%, while staying competitive.' },
  'raise.lowMargin': { fr: "{ctx}{competitor} a augmente ses prix. C'est l'occasion de remonter a {newPrice} EUR et de passer votre marge de {curMargin}% a {projMargin}%.", en: '{ctx}{competitor} raised their prices. This is a chance to raise to {newPrice} and bring your margin from {curMargin}% to {projMargin}%.' },
  'raise.hold': { fr: '{ctx}{competitor} a augmente a {compPrice} EUR. {mrgCtx}Maintenez votre prix a {ourPrice} EUR pour attirer les clients sensibles au prix.', en: '{ctx}{competitor} raised to {compPrice}. {mrgCtx}Maintain your price at {ourPrice} to attract price-sensitive customers.' },

  // Out of stock
  'oos.highDemand': { fr: '{ctx}{competitor} est en rupture de stock. Les clients vont se tourner vers vous — profitez-en pour augmenter a {newPrice} EUR (+4%) et ameliorer votre marge a {projMargin}%.', en: '{ctx}{competitor} is out of stock. Customers will turn to you — take advantage and raise to {newPrice} (+4%) to improve your margin to {projMargin}%.' },
  'oos.hold': { fr: '{ctx}{competitor} est en rupture de stock. {mrgCtx}Maintenez votre prix — les clients qui ne trouvent pas ce produit chez eux viendront naturellement chez vous.', en: '{ctx}{competitor} is out of stock. {mrgCtx}Maintain your price — customers who cannot find this product elsewhere will naturally come to you.' },

  // We are cheaper
  'cheaper.increase': { fr: '{ctx}Bonne nouvelle : vous etes deja {pct}% moins cher que {competitor} ({compPrice} EUR). Votre marge est sous votre objectif — augmentez a {newPrice} EUR pour l\'ameliorer de {curMargin}% a {projMargin}%, tout en restant competitif.', en: '{ctx}Good news: you are already {pct}% cheaper than {competitor} ({compPrice}). Your margin is below target — raise to {newPrice} to improve it from {curMargin}% to {projMargin}%, while staying competitive.' },
  'cheaper.hold': { fr: '{ctx}{mrgCtx}Bonne position : vous etes {pct}% moins cher que {competitor} ({compPrice} EUR). Maintenez votre prix — vous etes bien place sur ce produit.', en: '{ctx}{mrgCtx}Good position: you are {pct}% cheaper than {competitor} ({compPrice}). Maintain your price — you are well positioned on this product.' },

  // New competitor watch
  'newComp.watch': { fr: "{ctx}{competitor} vient d'apparaitre avec un ecart de seulement {pct}%. Pas d'action immediate necessaire — surveillez si ce prix se maintient dans les prochains jours.", en: '{ctx}{competitor} just appeared with only a {pct}% gap. No immediate action needed — monitor if this price holds in the coming days.' },

  // No cost analysis
  'noCost.smallGap': { fr: "{ctx}L'ecart avec {competitor} est de {pct}% — c'est un ecart normal en pharmacie. Les clients privilegient souvent la confiance et la proximite pour de si faibles differences. Maintenez votre prix.", en: '{ctx}The gap with {competitor} is {pct}% — this is a normal gap in pharmacy. Customers often prioritize trust and proximity for such small differences. Maintain your price.' },
  'noCost.highDemandFewComp': { fr: "{ctx}Malgre un ecart de {pct}% avec {competitor}, ce produit se vend bien et vous avez peu de concurrence directe. Maintenez votre prix — la demande justifie votre positionnement.", en: '{ctx}Despite a {pct}% gap with {competitor}, this product sells well and you have little direct competition. Maintain your price — demand justifies your positioning.' },
  'noCost.partialAlign': { fr: "{ctx}{competitor} est a {compPrice} EUR soit {pct}% de moins. Reduire a {partialPrice} EUR (mi-chemin) vous rendrait plus competitif sans sacrifier toute votre marge. Pour une analyse plus fine, renseignez votre prix d'achat.", en: '{ctx}{competitor} is at {compPrice} which is {pct}% less. Reducing to {partialPrice} (halfway) would make you more competitive without sacrificing all your margin. For a more precise analysis, enter your cost price.' },
  'noCost.amazon': { fr: "{ctx}Amazon propose ce produit a {compPrice} EUR, soit {pct}% de moins. Les pharmacies en ligne comme Amazon ne peuvent pas offrir le conseil personnalise que vous apportez. Pour savoir si un ajustement est rentable, renseignez votre prix d'achat dans la fiche produit.", en: '{ctx}Amazon offers this product at {compPrice}, which is {pct}% less. Online pharmacies like Amazon cannot offer the personalized advice you provide. To know if an adjustment is profitable, enter your cost price in the product details.' },
  'noCost.bigGap': { fr: "{ctx}{competitor} est a {compPrice} EUR, soit {pct}% de moins. Cet ecart est significatif — verifiez qu'il s'agit bien du meme conditionnement. Renseignez votre prix d'achat pour savoir si un ajustement de prix est rentable.", en: '{ctx}{competitor} is at {compPrice}, which is {pct}% less. This gap is significant — verify it is the same packaging. Enter your cost price to know if a price adjustment is profitable.' },

  // Stock-aware overrides
  'stock.overstock': { fr: "Stock eleve : vous avez {days} jours de stock (vs {normal} jours normaux). ", en: 'High stock: you have {days} days of stock (vs {normal} normal days). ' },
  'stock.destock': { fr: "{ctx}{stockCtx}Pour ecouler plus vite sans casser la marge, passez a {newPrice} EUR (-{pct}%). Votre marge reste a {projMargin}% et vous liberez de la tresorerie.", en: '{ctx}{stockCtx}To clear stock faster without breaking margin, move to {newPrice} (-{pct}%). Margin stays at {projMargin}% and frees up cash.' },
  'stock.imminentRupture': { fr: "Stock bas : seulement {days} jours de ventes avant rupture. ", en: 'Low stock: only {days} days of sales before stockout. ' },
  'stock.preserveMargin': { fr: "{ctx}{stockCtx}Un repricing agressif n'est pas prioritaire — votre stock ne tiendra pas. Maintenez {ourPrice} EUR pour preserver votre marge, et refaites une commande fournisseur.", en: '{ctx}{stockCtx}Aggressive repricing is not a priority — your stock will not hold. Maintain {ourPrice} to preserve your margin, and reorder from your supplier.' },

  // Full analysis
  'full.highDemandHold': { fr: "{ctx}{mrgCtx}L'ecart de {pct}% avec {competitor} est faible et ce produit se vend tres bien. Maintenez votre prix pour preserver votre marge de {curMargin}%.", en: '{ctx}{mrgCtx}The {pct}% gap with {competitor} is small and this product sells very well. Maintain your price to preserve your margin of {curMargin}%.' },
  'full.highDemandPartial': { fr: '{ctx}{mrgCtx}La forte demande vous permet de ne reduire que partiellement. Passez a {partialPrice} EUR (ecart reduit de moitie avec {competitor}) — votre marge reste a {partialMargin}%.', en: '{ctx}{mrgCtx}High demand allows you to only partially reduce. Move to {partialPrice} (gap halved with {competitor}) — your margin stays at {partialMargin}%.' },
  'full.lowDemand': { fr: "{ctx}{mrgCtx}Ce produit genere peu de ventes en ligne. L'ecart de {pct}% avec {competitor} a un impact limite sur votre chiffre d'affaires. Privilegiez votre marge.", en: '{ctx}{mrgCtx}This product generates few online sales. The {pct}% gap with {competitor} has limited impact on your revenue. Prioritize your margin.' },
  'full.undercut': { fr: '{ctx}{mrgCtx}Passez a {undercutPrice} EUR, soit 2% sous {competitor}. Votre marge reste confortable a {undercutMargin}% (objectif : {target}%). C\'est la strategie la plus agressive tout en preservant la rentabilite.', en: '{ctx}{mrgCtx}Move to {undercutPrice}, 2% below {competitor}. Your margin stays comfortable at {undercutMargin}% (target: {target}%). This is the most aggressive strategy while preserving profitability.' },
  'full.align': { fr: '{ctx}{mrgCtx}Alignez-vous a {compPrice} EUR (prix {competitor}). Votre marge passe de {curMargin}% a {alignedMargin}%, toujours au-dessus de votre objectif de {target}%.', en: '{ctx}{mrgCtx}Align to {compPrice} ({competitor} price). Your margin goes from {curMargin}% to {alignedMargin}%, still above your target of {target}%.' },
  'full.alignReduced': { fr: "{ctx}{mrgCtx}L'alignement a {compPrice} EUR reduirait votre marge a {alignedMargin}% (sous votre objectif de {target}%). {volumeNote}", en: '{ctx}{mrgCtx}Aligning to {compPrice} would reduce your margin to {alignedMargin}% (below your target of {target}%). {volumeNote}' },
  'full.volumeHigh': { fr: 'La forte demande pour ce produit peut compenser la baisse de marge par le volume de ventes.', en: 'High demand for this product can offset the margin decrease through sales volume.' },
  'full.volumeEvaluate': { fr: 'Evaluez si le volume de ventes sur ce produit justifie cette baisse de marge.', en: 'Evaluate if the sales volume on this product justifies this margin decrease.' },
  'full.partialAlign': { fr: "{ctx}{mrgCtx}Un alignement total sur {competitor} n'est pas rentable. Reduisez a {partialPrice} EUR pour combler la moitie de l'ecart — votre marge reste a {partialMargin}%.", en: '{ctx}{mrgCtx}Full alignment with {competitor} is not profitable. Reduce to {partialPrice} to close half the gap — your margin stays at {partialMargin}%.' },
  'full.holdHighDemand': { fr: "Meme avec une forte demande, un alignement sur {competitor} casserait votre marge. Maintenez {ourPrice} EUR et misez sur le conseil en officine et la fidelite client.", en: 'Even with high demand, aligning with {competitor} would break your margin. Maintain {ourPrice} and rely on in-store advice and customer loyalty.' },
  'full.holdDefault': { fr: "Un alignement sur {competitor} n'est pas rentable. Maintenez {ourPrice} EUR et differenciez-vous par la qualite de service, le conseil et la proximite.", en: 'Aligning with {competitor} is not profitable. Maintain {ourPrice} and differentiate through quality of service, advice, and proximity.' },
}

function t(key: string, lang: Lang, vars?: Record<string, string | number>): string {
  const template = i18n[key]?.[lang] ?? i18n[key]?.fr ?? key
  if (!vars) return template
  return Object.entries(vars).reduce(
    (str, [k, v]) => str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
    template,
  )
}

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
  market?: string
  /** Current stock across all warehouses. null = not tracked. */
  stock_quantity?: number | null
  /** Average units sold per day over the last 90d. null = not enough history. */
  avg_daily_sales?: number | null
  /**
   * ISO timestamp of the last authoritative stock sync (ERP push, CSV import).
   * When null or > 7 days old, stock-aware overrides are skipped because
   * snapshot-era stock data decays fast without a real-time sales feed.
   */
  stock_synced_at?: string | null
}

const STOCK_FRESHNESS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/**
 * True when we can trust the stock_quantity value for pricing decisions.
 * Without a fresh sync, we have no way to know if the snapshot still reflects
 * reality, so we fall back to competitor-driven logic only.
 */
function isStockDataFresh(stockSyncedAt: string | null | undefined): boolean {
  if (!stockSyncedAt) return false
  const age = Date.now() - new Date(stockSyncedAt).getTime()
  return Number.isFinite(age) && age >= 0 && age <= STOCK_FRESHNESS_WINDOW_MS
}

/**
 * Stock health classification.
 *   - 'overstock'         : > 60d of stock → bias toward price cut to move inventory
 *   - 'normal'            : 15–60d of stock
 *   - 'imminent_rupture'  : < 7d of stock → bias toward hold/raise to protect margin
 *   - 'unknown'           : missing data (no stock or no sales history)
 */
type StockHealth = 'overstock' | 'normal' | 'imminent_rupture' | 'unknown'

function classifyStock(
  stock: number | null | undefined,
  dailySales: number | null | undefined,
): { health: StockHealth; daysOfStock: number | null } {
  if (stock === null || stock === undefined) return { health: 'unknown', daysOfStock: null }
  if (dailySales === null || dailySales === undefined || dailySales <= 0) {
    return { health: 'unknown', daysOfStock: null }
  }
  const days = stock / dailySales
  if (days < 7) return { health: 'imminent_rupture', daysOfStock: Math.round(days) }
  if (days > 60) return { health: 'overstock', daysOfStock: Math.round(days) }
  return { health: 'normal', daysOfStock: Math.round(days) }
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
function demandText(demand: DemandInfo | null | undefined, lang: Lang = 'fr'): string {
  if (!demand || !demand.demand_level || demand.demand_level === 'unknown') return ''
  const r = demand.amazon_reviews_count
  const note = demand.amazon_rating

  if (demand.demand_level === 'high') {
    const avis = r
      ? t('demand.highAvis', lang, { count: r.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US') })
      : t('demand.highAvisDefault', lang)
    const star = note ? `, ${note.toFixed(1)}/5` : ''
    return t('demand.high', lang, { avis, star })
  }
  if (demand.demand_level === 'medium') {
    return t('demand.medium', lang, { avis: r ?? '~50' })
  }
  return t('demand.low', lang)
}

/** Texte de marge — utilise dans le reasoning. */
function margeText(currentMargin: number | null, target: number, lang: Lang = 'fr'): string {
  if (currentMargin === null) return ''
  if (currentMargin >= target) return t('margin.above', lang, { margin: currentMargin.toFixed(1), target })
  if (currentMargin >= target * 0.7) return t('margin.slightlyBelow', lang, { margin: currentMargin.toFixed(1), target })
  return t('margin.wellBelow', lang, { margin: currentMargin.toFixed(1), target })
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
    competitor_count, demand, market, stock_quantity, avg_daily_sales,
    stock_synced_at,
  } = input

  const lang: Lang = market === 'us' ? 'en' : 'fr'
  const hasCost = cost_price !== null && cost_price > 0
  const currentMargin = hasCost ? marginPct(our_price, cost_price!) : null
  const floor = computeFloor(cost_price, min_price)
  const dl = demand?.demand_level ?? 'unknown'
  const ctx = demandText(demand, lang)
  const mrgCtx = margeText(currentMargin, target_margin_pct, lang)

  // ── Stock health classification ──
  // Only honored if the underlying stock snapshot is fresh (< 7 days old).
  // A stale snapshot is actively misleading — pricing on yesterday's
  // inventory is often worse than pricing on no inventory signal at all.
  const stockHealth = isStockDataFresh(stock_synced_at)
    ? classifyStock(stock_quantity, avg_daily_sales)
    : { health: 'unknown' as const, daysOfStock: null }

  // ════════════════════════════════════════════════════
  // STOCK-AWARE OVERRIDES
  // ════════════════════════════════════════════════════
  // These run BEFORE the competitor-driven branches because the stock signal
  // can invert the whole advice. A perfectly good "hold" becomes a "destock
  // aggressively" if we have 4 months of inventory sitting there, and a
  // "undercut" becomes a "hold" if we're running out anyway.

  // Overstock + we're more expensive than the market → destock opportunity
  if (
    stockHealth.health === 'overstock' &&
    price_diff_pct > 0 &&
    alert_type !== 'price_increase' &&
    alert_type !== 'out_of_stock'
  ) {
    return handleOverstockDestock(
      input, currentMargin, floor, ctx, stockHealth.daysOfStock!, lang,
    )
  }

  // Imminent rupture → protect margin, don't chase a price drop
  if (
    stockHealth.health === 'imminent_rupture' &&
    (alert_type === 'price_drop' || alert_type === 'margin_threat' || alert_type === 'new_competitor')
  ) {
    return handleImminentRuptureHold(
      input, currentMargin, ctx, stockHealth.daysOfStock!, lang,
    )
  }

  // ════════════════════════════════════════════════════
  // CONCURRENT EN HAUSSE → Opportunité d'augmenter
  // ════════════════════════════════════════════════════
  if (alert_type === 'price_increase') {
    return handleCompetitorRaise(input, currentMargin, floor, ctx, mrgCtx, lang)
  }

  // ════════════════════════════════════════════════════
  // CONCURRENT EN RUPTURE → Opportunité
  // ════════════════════════════════════════════════════
  if (alert_type === 'out_of_stock') {
    return handleOutOfStock(input, currentMargin, floor, ctx, mrgCtx, lang)
  }

  // ════════════════════════════════════════════════════
  // ON EST MOINS CHER → Bonne nouvelle !
  // ════════════════════════════════════════════════════
  if (price_diff_pct < 0) {
    // On est moins cher que le concurrent — c'est positif
    const cheaperPct = Math.abs(price_diff_pct)
    if (currentMargin !== null && currentMargin < target_margin_pct && hasCost) {
      // On est moins cher mais notre marge est sous l'objectif → opportunite d'augmenter
      const newPrice = round2(Math.min(competitor_price * 0.97, our_price * 1.05))
      if (newPrice > our_price) {
        const proj = marginPct(newPrice, cost_price!)
        return mk(newPrice, 'increase', 'high', currentMargin, proj,
          t('cheaper.increase', lang, { ctx, pct: cheaperPct.toFixed(1), competitor: competitor_name, compPrice: competitor_price.toFixed(2), newPrice: newPrice.toFixed(2), curMargin: currentMargin.toFixed(1), projMargin: proj.toFixed(1) }))
      }
    }
    return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
      t('cheaper.hold', lang, { ctx, mrgCtx, pct: cheaperPct.toFixed(1), competitor: competitor_name, compPrice: competitor_price.toFixed(2) }))
  }

  // ════════════════════════════════════════════════════
  // NOUVEAU CONCURRENT — écart faible → surveiller
  // ════════════════════════════════════════════════════
  if (alert_type === 'new_competitor' && price_diff_pct < 5) {
    return mk(our_price, 'hold', 'medium', currentMargin, currentMargin,
      t('newComp.watch', lang, { ctx, competitor: competitor_name, pct: price_diff_pct.toFixed(1) }))
  }

  // ════════════════════════════════════════════════════
  // ON EST PLUS CHER → Évaluer l'ajustement
  // ════════════════════════════════════════════════════

  // ── CAS 1 : Pas de coût d'achat → analyse basée sur le positionnement marché
  if (!hasCost) {
    return handleNoCost(input, ctx, lang)
  }

  // ── CAS 2 : On a le cout → analyse complete avec marge
  return handleFullAnalysis(input, currentMargin!, cost_price!, floor, ctx, mrgCtx, lang)
}

// ─── Handlers spécialisés ─────────────────────────────────────────────────────

function handleCompetitorRaise(
  input: SuggestPriceInput,
  currentMargin: number | null,
  floor: number,
  ctx: string,
  mrgCtx: string,
  lang: Lang = 'fr',
): PriceSuggestion {
  const { our_price, cost_price, target_margin_pct, competitor_price, competitor_name, demand } = input
  const dl = demand?.demand_level ?? 'unknown'

  // Forte demande + concurrent qui monte → augmenter
  if (dl === 'high' && cost_price && currentMargin !== null) {
    const newPrice = round2(Math.min(competitor_price * 0.95, our_price * 1.05))
    if (newPrice > our_price && newPrice >= floor) {
      const proj = marginPct(newPrice, cost_price)
      return mk(newPrice, 'increase', 'high', currentMargin, proj,
        t('raise.highDemand', lang, { ctx, competitor: competitor_name, compPrice: competitor_price.toFixed(2), newPrice: newPrice.toFixed(2), curMargin: currentMargin.toFixed(1), projMargin: proj.toFixed(1) }))
    }
  }

  // Marge sous l'objectif → en profiter pour remonter
  if (currentMargin !== null && currentMargin < target_margin_pct && cost_price) {
    const newPrice = round2(Math.max(our_price * 1.03, Math.min(competitor_price * 0.97, cost_price / (1 - target_margin_pct / 100))))
    if (newPrice > our_price && newPrice >= floor) {
      const proj = marginPct(newPrice, cost_price)
      return mk(newPrice, 'increase', 'high', currentMargin, proj,
        t('raise.lowMargin', lang, { ctx, competitor: competitor_name, newPrice: newPrice.toFixed(2), curMargin: currentMargin.toFixed(1), projMargin: proj.toFixed(1) }))
    }
  }

  // Deja bien positionne → maintenir pour capter du trafic
  return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
    t('raise.hold', lang, { ctx, competitor: competitor_name, compPrice: competitor_price.toFixed(2), mrgCtx, ourPrice: our_price.toFixed(2) }))
}

function handleOutOfStock(
  input: SuggestPriceInput,
  currentMargin: number | null,
  floor: number,
  ctx: string,
  mrgCtx: string,
  lang: Lang = 'fr',
): PriceSuggestion {
  const { our_price, cost_price, competitor_name, demand } = input
  const dl = demand?.demand_level ?? 'unknown'

  // Forte demande + rupture concurrent → augmenter
  if (dl === 'high' && cost_price && currentMargin !== null) {
    const newPrice = round2(our_price * 1.04) // +4%
    if (newPrice >= floor) {
      const proj = marginPct(newPrice, cost_price)
      return mk(newPrice, 'increase', 'medium', currentMargin, proj,
        t('oos.highDemand', lang, { ctx, competitor: competitor_name, newPrice: newPrice.toFixed(2), projMargin: proj.toFixed(1) }))
    }
  }

  return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
    t('oos.hold', lang, { ctx, competitor: competitor_name, mrgCtx }))
}

/**
 * Analyse sans coût d'achat — basée uniquement sur le positionnement marché.
 * On ne dit PAS juste "renseignez votre prix d'achat". On donne un vrai conseil.
 */
function handleNoCost(
  input: SuggestPriceInput,
  ctx: string,
  lang: Lang = 'fr',
): PriceSuggestion {
  const { our_price, competitor_price, competitor_name, price_diff_pct, demand, competitor_count } = input
  const dl = demand?.demand_level ?? 'unknown'

  // ── Ecart faible (<8%) → maintenir
  if (price_diff_pct < 8) {
    return mk(our_price, 'hold', 'medium', null, null,
      t('noCost.smallGap', lang, { ctx, competitor: competitor_name, pct: price_diff_pct.toFixed(1) }))
  }

  // ── Ecart moyen (8-20%) → alignement partiel conseille
  if (price_diff_pct < 20) {
    const partialPrice = round2(our_price - (our_price - competitor_price) * 0.5)

    // Si forte demande et peu de concurrents → maintenir
    if (dl === 'high' && (competitor_count === undefined || competitor_count <= 2)) {
      return mk(our_price, 'hold', 'medium', null, null,
        t('noCost.highDemandFewComp', lang, { ctx, pct: price_diff_pct.toFixed(1), competitor: competitor_name }))
    }

    return mk(partialPrice, 'partial_align', 'medium', null, null,
      t('noCost.partialAlign', lang, { ctx, competitor: competitor_name, compPrice: competitor_price.toFixed(2), pct: price_diff_pct.toFixed(1), partialPrice: partialPrice.toFixed(2) }))
  }

  // ── Ecart important (>20%) → analyse selon le type de concurrent
  if (competitor_name.includes('amazon')) {
    return mk(our_price, 'hold', 'medium', null, null,
      t('noCost.amazon', lang, { ctx, compPrice: competitor_price.toFixed(2), pct: price_diff_pct.toFixed(1) }))
  }
  return mk(our_price, 'hold', 'medium', null, null,
    t('noCost.bigGap', lang, { ctx, competitor: competitor_name, compPrice: competitor_price.toFixed(2), pct: price_diff_pct.toFixed(1) }))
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
  lang: Lang = 'fr',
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
        t('full.highDemandHold', lang, { ctx, mrgCtx, pct: price_diff_pct.toFixed(1), competitor: competitor_name, curMargin: currentMargin.toFixed(1) }))
    }
    if (partialPrice >= floor && partialMargin >= target_margin_pct * 0.7) {
      return mk(partialPrice, 'partial_align', 'high', currentMargin, partialMargin,
        t('full.highDemandPartial', lang, { ctx, mrgCtx, partialPrice: partialPrice.toFixed(2), competitor: competitor_name, partialMargin: partialMargin.toFixed(1) }))
    }
  }

  // ── FAIBLE DEMANDE → privilegier la marge, pas le volume
  if (dl === 'low' && price_diff_pct < 15) {
    return mk(our_price, 'hold', 'medium', currentMargin, currentMargin,
      t('full.lowDemand', lang, { ctx, mrgCtx, pct: price_diff_pct.toFixed(1), competitor: competitor_name }))
  }

  // ── UNDERCUT : passer sous le concurrent (-2%) si marge OK
  if (undercutPrice >= floor && undercutMargin >= target_margin_pct) {
    return mk(undercutPrice, 'undercut', 'high', currentMargin, undercutMargin,
      t('full.undercut', lang, { ctx, mrgCtx, undercutPrice: undercutPrice.toFixed(2), competitor: competitor_name, undercutMargin: undercutMargin.toFixed(1), target: target_margin_pct }))
  }

  // ── ALIGNEMENT : meme prix si marge OK
  if (competitor_price >= floor && alignedMargin >= target_margin_pct) {
    return mk(competitor_price, 'align', 'high', currentMargin, alignedMargin,
      t('full.align', lang, { ctx, mrgCtx, compPrice: competitor_price.toFixed(2), competitor: competitor_name, curMargin: currentMargin.toFixed(1), alignedMargin: alignedMargin.toFixed(1), target: target_margin_pct }))
  }

  // ── ALIGNEMENT avec marge reduite (>50% de la cible) → acceptable si la demande est la
  if (competitor_price >= floor && alignedMargin >= target_margin_pct * 0.5) {
    const volumeNote = dl === 'high'
      ? t('full.volumeHigh', lang)
      : t('full.volumeEvaluate', lang)
    return mk(competitor_price, 'align', 'medium', currentMargin, alignedMargin,
      t('full.alignReduced', lang, { ctx, mrgCtx, compPrice: competitor_price.toFixed(2), alignedMargin: alignedMargin.toFixed(1), target: target_margin_pct, volumeNote }))
  }

  // ── ALIGNEMENT PARTIEL : reduire l'ecart de 50%
  if (partialPrice >= floor && partialMargin > 0) {
    return mk(partialPrice, 'partial_align', 'medium', currentMargin, partialMargin,
      t('full.partialAlign', lang, { ctx, mrgCtx, competitor: competitor_name, partialPrice: partialPrice.toFixed(2), partialMargin: partialMargin.toFixed(1) }))
  }

  // ── HOLD : ne rien changer, marge trop critique
  const advice = dl === 'high'
    ? t('full.holdHighDemand', lang, { competitor: competitor_name, ourPrice: our_price.toFixed(2) })
    : t('full.holdDefault', lang, { competitor: competitor_name, ourPrice: our_price.toFixed(2) })

  return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
    `${ctx}${mrgCtx}${advice}`)
}

// ─── Stock-aware handlers ────────────────────────────────────────────────────

/**
 * Overstock + we're more expensive than market → suggest a measured price cut
 * to accelerate turnover while staying margin-positive. The cut is bounded to
 * floor, and scaled by how much overstock we have.
 */
function handleOverstockDestock(
  input: SuggestPriceInput,
  currentMargin: number | null,
  floor: number,
  ctx: string,
  daysOfStock: number,
  lang: Lang = 'fr',
): PriceSuggestion {
  const { our_price, cost_price, competitor_price } = input

  // Cut scales with overstock severity — 3% baseline, up to 7% if extreme.
  const overstockRatio = Math.min(daysOfStock / 60, 3)
  const cutPct = Math.min(0.03 + overstockRatio * 0.015, 0.07)
  const candidate = round2(our_price * (1 - cutPct))

  // Never go below floor and never undercut market by more than 3% (no need to
  // destroy the category to move stock).
  const newPrice = Math.max(
    round2(Math.max(candidate, competitor_price * 0.97)),
    floor,
  )

  // If the maths don't result in any actual cut (e.g. floor already above),
  // gracefully fall back to a plain hold with a stock-aware note.
  if (newPrice >= our_price) {
    return mk(our_price, 'hold', 'medium', currentMargin, currentMargin,
      `${ctx}${t('stock.overstock', lang, { days: daysOfStock, normal: '15-60' })}${t('full.holdDefault', lang, { competitor: input.competitor_name, ourPrice: our_price.toFixed(2) })}`)
  }

  const actualCutPct = ((our_price - newPrice) / our_price) * 100
  const proj = cost_price && cost_price > 0 ? marginPct(newPrice, cost_price) : null
  const projFmt = proj !== null ? proj.toFixed(1) : '—'
  const stockCtx = t('stock.overstock', lang, { days: daysOfStock, normal: '15-60' })

  return mk(newPrice, 'partial_align', 'high', currentMargin, proj,
    t('stock.destock', lang, {
      ctx,
      stockCtx,
      newPrice: newPrice.toFixed(2),
      pct: actualCutPct.toFixed(1),
      projMargin: projFmt,
    }),
  )
}

/**
 * Imminent rupture → we're about to stock out. Do NOT chase the competitor's
 * price drop. Hold (or even slightly raise) to preserve margin on what
 * inventory remains.
 */
function handleImminentRuptureHold(
  input: SuggestPriceInput,
  currentMargin: number | null,
  ctx: string,
  daysOfStock: number,
  lang: Lang = 'fr',
): PriceSuggestion {
  const { our_price } = input
  const stockCtx = t('stock.imminentRupture', lang, { days: daysOfStock })
  return mk(our_price, 'hold', 'high', currentMargin, currentMargin,
    t('stock.preserveMargin', lang, {
      ctx,
      stockCtx,
      ourPrice: our_price.toFixed(2),
    }),
  )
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
