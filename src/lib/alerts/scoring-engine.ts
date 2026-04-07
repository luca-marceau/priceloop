/**
 * Scoring Engine — Algorithme deterministe de generation d'alertes tarifaires.
 *
 * Remplace l'approche Claude-only par un moteur de scoring predictible,
 * economiquement fonde, et performant (0 appel LLM, < 1ms par produit).
 *
 * ============================================================
 * ARCHITECTURE DE L'ALGORITHME
 * ============================================================
 *
 * L'algorithme fonctionne en 4 phases :
 *
 * 1. DETECTION — Identifier les situations tarifaires significatives
 *    Pour chaque produit x concurrent, on detecte :
 *    - Baisses de prix concurrents (price_drop)
 *    - Hausses de prix concurrents (price_increase)
 *    - Ruptures de stock concurrents (out_of_stock)
 *    - Nouveaux concurrents (new_competitor)
 *    - Menaces sur la marge (margin_threat)
 *
 * 2. SCORING — Calculer un score composite [0-100] pour chaque situation
 *    Le score est une somme ponderee de facteurs economiques :
 *
 *    | Facteur               | Poids | Logique economique                           |
 *    |-----------------------|-------|----------------------------------------------|
 *    | Ecart de prix (gap)   | 35%   | Plus l'ecart est grand, plus le risque       |
 *    |                       |       | de perte de clients est eleve (elasticite)   |
 *    | Variation du gap      | 20%   | Un gap qui se creuse est plus urgent          |
 *    |                       |       | qu'un gap stable (acceleration du risque)    |
 *    | Impact marge          | 25%   | Mesure l'erosion de marge reelle par rapport  |
 *    |                       |       | a la marge cible (survie economique)         |
 *    | Densite concurrence   | 10%   | Nombre de concurrents moins chers — plus      |
 *    |                       |       | il y en a, plus la pression est forte        |
 *    | Fraicheur du signal   | 10%   | Un changement recent est plus actionnable     |
 *    |                       |       | qu'un etat stable ancien                     |
 *
 * 3. SEVERITE — Mapper le score sur high/medium/low
 *    - high   (score >= 65) : action dans les 24h, risque de perte de CA
 *    - medium (score >= 35) : action sous 48-72h, optimisation possible
 *    - low    (score <  35) : informatif, a surveiller
 *
 * 4. SELECTION — Prioriser et limiter le nombre d'alertes
 *    - Tri par score decroissant
 *    - Max 2 alertes par produit (evite le bruit)
 *    - Deduplication : pas d'alerte si une alerte pending existe deja
 *      pour le meme produit + type + concurrent
 *    - Respect du budget quotidien de la pharmacie
 *
 * ============================================================
 * FONDEMENTS ECONOMIQUES
 * ============================================================
 *
 * Le modele s'appuie sur 3 principes de microeconomie :
 *
 * A. Elasticite-prix croisee
 *    Quand un concurrent baisse son prix, une partie de la demande
 *    se deplace vers lui. L'amplitude de ce deplacement depend de l'ecart.
 *    En parapharmacie en ligne, les etudes montrent qu'un ecart > 5%
 *    entraine une perte de conversion significative, et > 10% une perte
 *    quasi-totale sur les clients "price-sensitive" (environ 60% du trafic).
 *
 * B. Seuil de perception
 *    Les variations < 2% ne sont generalement pas percues par les
 *    consommateurs et ne justifient pas d'action (cout de changement
 *    de prix > benefice). On filtre donc tout signal < 2%.
 *
 * C. Marge de securite
 *    La marge cible n'est pas un objectif absolu mais un plancher
 *    economique. L'algorithme considere qu'une marge reelle < marge
 *    cible - 5pts est critique (menace la rentabilite du produit),
 *    et < marge cible est un signal d'alerte.
 *
 * ============================================================
 */

import type { Product, CompetitorPrice, AlertType, AlertSeverity } from '@/types'
import type { CompetitorPriceResult } from '@/lib/scraper/price-extractor'

// ─── i18n ─────────────────────────────────────────────────────────────────────

type Lang = 'en' | 'fr'

const i18n: Record<string, Record<Lang, string>> = {
  // Price drop
  'priceDrop.title': { fr: '{competitor} a baisse son prix de {pct}%', en: '{competitor} dropped by {pct}%' },
  'priceDrop.msg': { fr: '{name} : {competitor} est passe de {prevPrice} EUR a {newPrice} EUR (-{pct}%). Notre prix : {ourPrice} EUR (ecart : {gap}%).', en: '{name}: {competitor} went from {prevPrice} to {newPrice} (-{pct}%). Our price: {ourPrice} (gap: {gap}%).' },

  // Margin threat
  'marginThreat.title': { fr: 'Ecart de {pct}% avec {competitor}', en: '{pct}% gap with {competitor}' },
  'marginThreat.msg': { fr: '{name} : nous sommes a {ourPrice} EUR contre {compPrice} EUR chez {competitor} (+{pct}%). {cheaperCount} concurrent(s) moins cher(s).', en: '{name}: we are at {ourPrice} vs {compPrice} at {competitor} (+{pct}%). {cheaperCount} cheaper competitor(s).' },

  // Out of stock
  'outOfStock.title': { fr: '{competitor} en rupture de stock', en: '{competitor} out of stock' },
  'outOfStock.msgBest': { fr: '{name} : {competitor} est en rupture. {count}/{total} concurrent(s) en rupture. Vous etes le mieux positionne pour capter la demande.', en: '{name}: {competitor} is out of stock. {count}/{total} competitor(s) out of stock. You are best positioned to capture demand.' },
  'outOfStock.msgOther': { fr: '{name} : {competitor} est en rupture. {count}/{total} concurrent(s) en rupture. Opportunite de capter du trafic redirige.', en: '{name}: {competitor} is out of stock. {count}/{total} competitor(s) out of stock. Opportunity to capture redirected traffic.' },

  // New competitor
  'newCompetitor.title': { fr: 'Nouveau concurrent : {competitor}', en: 'New competitor: {competitor}' },
  'newCompetitor.cheaper': { fr: 'moins cher', en: 'cheaper' },
  'newCompetitor.moreExpensive': { fr: 'plus cher', en: 'more expensive' },
  'newCompetitor.msg': { fr: '{name} : {competitor} propose ce produit a {price} EUR ({position} de {pct}% par rapport a notre prix de {ourPrice} EUR).', en: '{name}: {competitor} offers this product at {price} ({position} by {pct}% compared to our {ourPrice}).' },

  // Price increase
  'priceIncrease.title': { fr: '{competitor} a augmente de {pct}%', en: '{competitor} raised by {pct}%' },
  'priceIncrease.msg': { fr: '{name} : {competitor} est passe de {prevPrice} EUR a {newPrice} EUR (+{pct}%).', en: '{name}: {competitor} went from {prevPrice} to {newPrice} (+{pct}%).' },
  'priceIncrease.othersRaised': { fr: ' {count} autre(s) concurrent(s) ont aussi augmente.', en: ' {count} other competitor(s) also raised prices.' },
  'priceIncrease.opportunity': { fr: ' Opportunite de repositionnement.', en: ' Repositioning opportunity.' },

  // Recommendations
  'rec.alignGoodMargin': { fr: 'Vous pouvez vous aligner a {price} EUR tout en gardant une bonne marge de {margin}%.', en: 'You can align to {price} while maintaining a good margin of {margin}%.' },
  'rec.alignLowMargin': { fr: 'Un alignement a {price} EUR reduirait votre marge a {margin}%. A evaluer selon le volume de ventes de ce produit.', en: 'Aligning to {price} would reduce your margin to {margin}%. Evaluate based on this product sales volume.' },
  'rec.addCostPrice': { fr: "Renseignez votre prix d'achat dans la fiche produit pour obtenir une analyse complete de la rentabilite.", en: 'Enter your cost price in the product details for a complete profitability analysis.' },
  'rec.noAlignNotProfitable': { fr: "Un alignement total n'est pas rentable. Misez sur le conseil et la proximite pour justifier l'ecart de prix.", en: 'Full alignment is not profitable. Rely on your advice and proximity to justify the price gap.' },
  'rec.marginReduceSlightly': { fr: 'Reduisez legerement votre prix vers {price} EUR pour rester competitif sans trop impacter votre marge.', en: 'Slightly reduce your price towards {price} to stay competitive without impacting your margin too much.' },
  'rec.marginAddCost': { fr: "Renseignez votre prix d'achat pour obtenir une recommandation precise sur le meilleur prix a adopter.", en: 'Enter your cost price for a precise recommendation on the best price to adopt.' },
  'rec.marginHighGap': { fr: "L'ecart est important mais un alignement impacterait trop votre marge. Misez sur la valeur ajoutee de votre pharmacie.", en: 'The gap is significant but alignment would impact your margin too much. Rely on your added value.' },
  'rec.outOfStock': { fr: "{competitor} est en rupture. C'est une opportunite : les clients vont chercher une alternative. Maintenez ou augmentez legerement votre prix.", en: '{competitor} is out of stock. This is an opportunity: customers will look for alternatives. Maintain or slightly increase your price.' },
  'rec.newCompetitorCheap': { fr: "Ce nouveau concurrent est nettement moins cher. Surveillez si son prix se maintient avant d'ajuster le votre.", en: 'This new competitor is significantly cheaper. Monitor if their price holds before adjusting yours.' },
  'rec.newCompetitorWatch': { fr: "Nouveau concurrent repere. Pas d'action necessaire pour l'instant, mais gardez un oeil sur son evolution.", en: 'New competitor spotted. No action needed for now, but keep an eye on their evolution.' },
  'rec.priceIncreaseMargin': { fr: "Bonne nouvelle : ce concurrent a augmente ses prix. C'est l'occasion de remonter le votre pour ameliorer votre marge.", en: 'Good news: this competitor raised their prices. This is a chance to raise yours to improve your margin.' },
  'rec.priceIncreaseHold': { fr: 'Ce concurrent a augmente ses prix. Vous pouvez maintenir le votre pour attirer ses clients, ou augmenter pour ameliorer votre marge.', en: 'This competitor raised their prices. You can maintain yours to attract their customers, or raise it to improve your margin.' },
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

export interface ScoredAlert {
  type: AlertType
  severity: AlertSeverity
  score: number              // 0-100, transparence totale sur la priorite
  title: string
  message: string
  recommended_action: string
  competitor_name: string
  competitor_price: number
  price_diff: number         // our_price - competitor_price (positif = on est plus cher)
  price_diff_pct: number     // pourcentage
}

interface CompetitorAnalysis {
  name: string
  currentPrice: number
  previousPrice: number | null
  inStock: boolean
  shippingCost: number
  isNew: boolean
  priceChange: number | null     // en EUR
  priceChangePct: number | null  // en %
  gapVsUs: number                // notre_prix - leur_prix (positif = on est plus cher)
  gapVsUsPct: number             // en %
  totalCost: number              // prix + livraison
  gapVsUsTotalPct: number        // ecart incluant frais de port
}

// ─── Configuration ────────────────────────────────────────────────────────────

/** Seuils et poids configurables par pharmacie a terme */
const CONFIG = {
  // Seuil minimum de variation pour considerer un signal (seuil de perception)
  MIN_VARIATION_PCT: 2,

  // Poids des facteurs dans le score composite
  WEIGHT_GAP: 0.35,
  WEIGHT_GAP_CHANGE: 0.20,
  WEIGHT_MARGIN_IMPACT: 0.25,
  WEIGHT_COMPETITIVE_DENSITY: 0.10,
  WEIGHT_FRESHNESS: 0.10,

  // Seuils de severite
  THRESHOLD_HIGH: 65,
  THRESHOLD_MEDIUM: 35,

  // Seuils economiques
  GAP_CRITICAL_PCT: 15,       // ecart > 15% = score max sur ce facteur
  GAP_SIGNIFICANT_PCT: 5,     // ecart > 5% = perte de conversion notable
  MARGIN_CRITICAL_DELTA: 5,   // marge reelle < cible - 5pts = critique
  PRICE_DROP_SIGNIFICANT: 5,  // baisse concurrent > 5% = signal fort
  PRICE_DROP_CRITICAL: 10,    // baisse concurrent > 10% = signal tres fort

  // Limites
  MAX_ALERTS_PER_PRODUCT: 2,
} as const

// ─── Helpers de scoring ───────────────────────────────────────────────────────

/**
 * Normalise une valeur dans [0, 100] avec une courbe lineaire
 * entre min (score=0) et max (score=100), clampee aux bornes.
 */
function normalize(value: number, min: number, max: number): number {
  if (max === min) return value >= max ? 100 : 0
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
}

/**
 * Calcule la marge reelle en % du prix de vente.
 * Retourne null si le cout n'est pas renseigne.
 */
function computeMargin(ourPrice: number, costPrice: number | null): number | null {
  if (!costPrice || costPrice <= 0) return null
  return ((ourPrice - costPrice) / ourPrice) * 100
}

/**
 * Calcule la marge hypothetique si on alignait notre prix sur un concurrent.
 */
function computeAlignedMargin(competitorPrice: number, costPrice: number | null): number | null {
  if (!costPrice || costPrice <= 0) return null
  return ((competitorPrice - costPrice) / competitorPrice) * 100
}

// ─── Analyse des concurrents ──────────────────────────────────────────────────

function analyzeCompetitors(
  product: Pick<Product, 'our_price'>,
  newPrices: CompetitorPriceResult[],
  prevPrices: CompetitorPrice[],
): CompetitorAnalysis[] {
  const prevMap = new Map(prevPrices.map(p => [p.competitor_name, p]))

  return newPrices.map(np => {
    const prev = prevMap.get(np.competitor_name)
    const totalCost = np.price + (np.shipping_cost ?? 0)
    const gap = product.our_price - np.price
    const gapPct = np.price > 0 ? (gap / np.price) * 100 : 0
    const gapTotalPct = totalCost > 0 ? ((product.our_price - totalCost) / totalCost) * 100 : 0

    let priceChange: number | null = null
    let priceChangePct: number | null = null
    if (prev) {
      priceChange = np.price - prev.price
      priceChangePct = prev.price > 0 ? (priceChange / prev.price) * 100 : null
    }

    return {
      name: np.competitor_name,
      currentPrice: np.price,
      previousPrice: prev?.price ?? null,
      inStock: np.in_stock,
      shippingCost: np.shipping_cost ?? 0,
      isNew: !prev,
      priceChange,
      priceChangePct,
      gapVsUs: gap,
      gapVsUsPct: gapPct,
      totalCost,
      gapVsUsTotalPct: gapTotalPct,
    }
  })
}

// ─── Detecteurs de situations ─────────────────────────────────────────────────

function detectPriceDrop(
  product: Pick<Product, 'our_price' | 'cost_price' | 'target_margin_pct' | 'name'>,
  competitor: CompetitorAnalysis,
  allCompetitors: CompetitorAnalysis[],
  lang: Lang = 'fr',
): ScoredAlert | null {
  // Condition : le concurrent a baisse son prix ET est en stock
  if (!competitor.priceChangePct || competitor.priceChangePct >= -CONFIG.MIN_VARIATION_PCT) return null
  if (!competitor.inStock) return null

  const dropPct = Math.abs(competitor.priceChangePct)

  // ── Score GAP : ecart actuel entre nous et le concurrent
  const gapScore = normalize(Math.max(0, competitor.gapVsUsPct), 0, CONFIG.GAP_CRITICAL_PCT)

  // ── Score GAP_CHANGE : amplitude de la baisse (acceleration du risque)
  const changeScore = normalize(dropPct, CONFIG.MIN_VARIATION_PCT, CONFIG.PRICE_DROP_CRITICAL)

  // ── Score MARGIN_IMPACT : si on devait s'aligner, quelle marge resterait ?
  const currentMargin = computeMargin(product.our_price, product.cost_price)
  const alignedMargin = computeAlignedMargin(competitor.currentPrice, product.cost_price)
  let marginScore = 50 // neutre si pas de donnees de cout
  if (currentMargin !== null && alignedMargin !== null) {
    const marginDelta = currentMargin - product.target_margin_pct
    // Si on est deja sous la marge cible, score eleve
    if (marginDelta < -CONFIG.MARGIN_CRITICAL_DELTA) marginScore = 100
    else if (marginDelta < 0) marginScore = 75
    else if (alignedMargin < product.target_margin_pct) marginScore = 60
    else marginScore = 20
  }

  // ── Score DENSITE : combien de concurrents sont moins chers que nous ?
  const cheaperCount = allCompetitors.filter(c => c.inStock && c.currentPrice < product.our_price).length
  const densityScore = normalize(cheaperCount, 0, Math.max(allCompetitors.length, 1))

  // ── Score FRAICHEUR : une baisse recente = 100 (c'est frais par definition dans un cron quotidien)
  const freshnessScore = 100

  // ── Score composite
  const score = Math.round(
    gapScore * CONFIG.WEIGHT_GAP +
    changeScore * CONFIG.WEIGHT_GAP_CHANGE +
    marginScore * CONFIG.WEIGHT_MARGIN_IMPACT +
    densityScore * CONFIG.WEIGHT_COMPETITIVE_DENSITY +
    freshnessScore * CONFIG.WEIGHT_FRESHNESS
  )

  const severity = scoreSeverity(score)

  return {
    type: 'price_drop',
    severity,
    score,
    title: t('priceDrop.title', lang, { competitor: competitor.name, pct: dropPct.toFixed(1) }),
    message: t('priceDrop.msg', lang, { name: product.name, competitor: competitor.name, prevPrice: competitor.previousPrice?.toFixed(2) ?? '?', newPrice: competitor.currentPrice.toFixed(2), pct: dropPct.toFixed(1), ourPrice: product.our_price.toFixed(2), gap: `${competitor.gapVsUsPct > 0 ? '+' : ''}${competitor.gapVsUsPct.toFixed(1)}` }),
    recommended_action: generateRecommendation('price_drop', competitor, product, lang),
    competitor_name: competitor.name,
    competitor_price: competitor.currentPrice,
    price_diff: competitor.gapVsUs,
    price_diff_pct: competitor.gapVsUsPct,
  }
}

function detectMarginThreat(
  product: Pick<Product, 'our_price' | 'cost_price' | 'target_margin_pct' | 'name'>,
  competitor: CompetitorAnalysis,
  allCompetitors: CompetitorAnalysis[],
  lang: Lang = 'fr',
): ScoredAlert | null {
  // Condition : on est plus cher d'au moins 5% ET le concurrent est en stock
  if (competitor.gapVsUsPct < CONFIG.GAP_SIGNIFICANT_PCT) return null
  if (!competitor.inStock) return null
  // Ne pas generer de margin_threat s'il y a deja eu une baisse (evite doublon avec price_drop)
  if (competitor.priceChangePct && competitor.priceChangePct <= -CONFIG.MIN_VARIATION_PCT) return null

  const gapScore = normalize(competitor.gapVsUsPct, CONFIG.GAP_SIGNIFICANT_PCT, CONFIG.GAP_CRITICAL_PCT)

  // Pas de changement recent => le gap_change est l'etat stable
  const changeScore = 30 // signal modere (situation pre-existante)

  const currentMargin = computeMargin(product.our_price, product.cost_price)
  let marginScore = 60
  if (currentMargin !== null) {
    const delta = currentMargin - product.target_margin_pct
    if (delta < -CONFIG.MARGIN_CRITICAL_DELTA) marginScore = 100
    else if (delta < 0) marginScore = 80
    else marginScore = 40
  }

  const cheaperCount = allCompetitors.filter(c => c.inStock && c.currentPrice < product.our_price).length
  const densityScore = normalize(cheaperCount, 0, Math.max(allCompetitors.length, 1))

  const freshnessScore = 40 // situation stable, pas fraiche

  const score = Math.round(
    gapScore * CONFIG.WEIGHT_GAP +
    changeScore * CONFIG.WEIGHT_GAP_CHANGE +
    marginScore * CONFIG.WEIGHT_MARGIN_IMPACT +
    densityScore * CONFIG.WEIGHT_COMPETITIVE_DENSITY +
    freshnessScore * CONFIG.WEIGHT_FRESHNESS
  )

  const severity = scoreSeverity(score)

  return {
    type: 'margin_threat',
    severity,
    score,
    title: t('marginThreat.title', lang, { pct: competitor.gapVsUsPct.toFixed(1), competitor: competitor.name }),
    message: t('marginThreat.msg', lang, { name: product.name, ourPrice: product.our_price.toFixed(2), compPrice: competitor.currentPrice.toFixed(2), competitor: competitor.name, pct: competitor.gapVsUsPct.toFixed(1), cheaperCount }),
    recommended_action: generateRecommendation('margin_threat', competitor, product, lang),
    competitor_name: competitor.name,
    competitor_price: competitor.currentPrice,
    price_diff: competitor.gapVsUs,
    price_diff_pct: competitor.gapVsUsPct,
  }
}

function detectOutOfStock(
  product: Pick<Product, 'our_price' | 'cost_price' | 'target_margin_pct' | 'name'>,
  competitor: CompetitorAnalysis,
  allCompetitors: CompetitorAnalysis[],
  lang: Lang = 'fr',
): ScoredAlert | null {
  // Condition : le concurrent etait en stock (ou est nouveau) et est maintenant en rupture
  if (competitor.inStock) return null
  // Seul signal pertinent si le concurrent avait un prix avant (pas un nouveau en rupture)
  if (competitor.isNew) return null

  // Nombre de concurrents en rupture
  const outOfStockCount = allCompetitors.filter(c => !c.inStock).length
  const totalTracked = allCompetitors.length

  // Plus il y a de ruptures, plus c'est une opportunite
  const opportunityScore = normalize(outOfStockCount, 0, Math.max(totalTracked, 1)) * 0.7

  // Si on est deja competitif en prix, on peut capter plus facilement
  const inStockCompetitors = allCompetitors.filter(c => c.inStock)
  const weAreCheapest = inStockCompetitors.length === 0 ||
    inStockCompetitors.every(c => c.currentPrice >= product.our_price)
  const positionBonus = weAreCheapest ? 30 : 0

  const score = Math.round(Math.min(100, opportunityScore + positionBonus + 20))
  const severity = scoreSeverity(score)

  return {
    type: 'out_of_stock',
    severity,
    score,
    title: t('outOfStock.title', lang, { competitor: competitor.name }),
    message: weAreCheapest
      ? t('outOfStock.msgBest', lang, { name: product.name, competitor: competitor.name, count: outOfStockCount, total: totalTracked })
      : t('outOfStock.msgOther', lang, { name: product.name, competitor: competitor.name, count: outOfStockCount, total: totalTracked }),
    recommended_action: generateRecommendation('out_of_stock', competitor, product, lang),
    competitor_name: competitor.name,
    competitor_price: competitor.previousPrice ?? competitor.currentPrice,
    price_diff: product.our_price - (competitor.previousPrice ?? competitor.currentPrice),
    price_diff_pct: competitor.gapVsUsPct,
  }
}

function detectNewCompetitor(
  product: Pick<Product, 'our_price' | 'cost_price' | 'target_margin_pct' | 'name'>,
  competitor: CompetitorAnalysis,
  allCompetitors: CompetitorAnalysis[],
  lang: Lang = 'fr',
): ScoredAlert | null {
  if (!competitor.isNew) return null
  if (!competitor.inStock) return null

  // Un nouveau concurrent moins cher est plus important
  const gapScore = competitor.gapVsUsPct > 0
    ? normalize(competitor.gapVsUsPct, 0, CONFIG.GAP_CRITICAL_PCT)
    : 10 // meme s'il est plus cher, c'est informatif

  // Fraicheur maximale (c'est nouveau)
  const freshnessScore = 100

  const score = Math.round(
    gapScore * 0.50 +
    freshnessScore * 0.20 +
    30 // base pour tout nouveau concurrent
  )

  const severity = scoreSeverity(score)
  const position = competitor.gapVsUsPct > 0
    ? t('newCompetitor.cheaper', lang)
    : t('newCompetitor.moreExpensive', lang)

  return {
    type: 'new_competitor',
    severity,
    score,
    title: t('newCompetitor.title', lang, { competitor: competitor.name }),
    message: t('newCompetitor.msg', lang, { name: product.name, competitor: competitor.name, price: competitor.currentPrice.toFixed(2), position, pct: Math.abs(competitor.gapVsUsPct).toFixed(1), ourPrice: product.our_price.toFixed(2) }),
    recommended_action: generateRecommendation('new_competitor', competitor, product, lang),
    competitor_name: competitor.name,
    competitor_price: competitor.currentPrice,
    price_diff: competitor.gapVsUs,
    price_diff_pct: competitor.gapVsUsPct,
  }
}

function detectPriceIncrease(
  product: Pick<Product, 'our_price' | 'cost_price' | 'target_margin_pct' | 'name'>,
  competitor: CompetitorAnalysis,
  allCompetitors: CompetitorAnalysis[],
  lang: Lang = 'fr',
): ScoredAlert | null {
  // Condition : le concurrent a augmente son prix significativement
  if (!competitor.priceChangePct || competitor.priceChangePct < CONFIG.MIN_VARIATION_PCT) return null
  if (!competitor.inStock) return null

  const risePct = competitor.priceChangePct

  // Combien de concurrents ont aussi augmente ?
  const othersRaised = allCompetitors.filter(c =>
    c.name !== competitor.name && c.priceChangePct && c.priceChangePct >= CONFIG.MIN_VARIATION_PCT
  ).length

  // Si plusieurs concurrents montent, c'est un signal de marche fort
  const marketSignalScore = normalize(othersRaised + 1, 1, Math.max(allCompetitors.length, 2)) * 0.5

  // Amplitude de la hausse
  const amplitudeScore = normalize(risePct, CONFIG.MIN_VARIATION_PCT, 10)

  // Si on est deja moins cher, c'est moins urgent
  const weAreCheaper = competitor.gapVsUsPct < 0
  const positionPenalty = weAreCheaper ? -15 : 0

  const score = Math.round(Math.min(100, Math.max(0,
    amplitudeScore * 0.40 +
    marketSignalScore +
    25 + // base
    positionPenalty
  )))

  const severity = scoreSeverity(score)

  return {
    type: 'price_increase',
    severity,
    score,
    title: t('priceIncrease.title', lang, { competitor: competitor.name, pct: risePct.toFixed(1) }),
    message: t('priceIncrease.msg', lang, { name: product.name, competitor: competitor.name, prevPrice: competitor.previousPrice?.toFixed(2) ?? '?', newPrice: competitor.currentPrice.toFixed(2), pct: risePct.toFixed(1) })
      + (othersRaised > 0 ? t('priceIncrease.othersRaised', lang, { count: othersRaised }) : '')
      + t('priceIncrease.opportunity', lang),
    recommended_action: generateRecommendation('price_increase', competitor, product, lang),
    competitor_name: competitor.name,
    competitor_price: competitor.currentPrice,
    price_diff: competitor.gapVsUs,
    price_diff_pct: competitor.gapVsUsPct,
  }
}

// ─── Generateur de recommandations ────────────────────────────────────────────

function generateRecommendation(
  type: AlertType,
  competitor: CompetitorAnalysis,
  product: Pick<Product, 'our_price' | 'cost_price' | 'target_margin_pct'>,
  lang: Lang = 'fr',
): string {
  const currentMargin = computeMargin(product.our_price, product.cost_price)
  const alignedMargin = computeAlignedMargin(competitor.currentPrice, product.cost_price)

  switch (type) {
    case 'price_drop': {
      if (alignedMargin !== null && alignedMargin >= product.target_margin_pct) {
        return t('rec.alignGoodMargin', lang, { price: competitor.currentPrice.toFixed(2), margin: alignedMargin.toFixed(1) })
      }
      if (alignedMargin !== null && alignedMargin > 0) {
        return t('rec.alignLowMargin', lang, { price: competitor.currentPrice.toFixed(2), margin: alignedMargin.toFixed(1) })
      }
      if (!product.cost_price) {
        return t('rec.addCostPrice', lang)
      }
      return t('rec.noAlignNotProfitable', lang)
    }

    case 'margin_threat': {
      if (alignedMargin !== null && alignedMargin >= product.target_margin_pct * 0.8) {
        return t('rec.marginReduceSlightly', lang, { price: (competitor.currentPrice * 1.03).toFixed(2) })
      }
      if (!product.cost_price) {
        return t('rec.marginAddCost', lang)
      }
      return t('rec.marginHighGap', lang)
    }

    case 'out_of_stock':
      return t('rec.outOfStock', lang, { competitor: competitor.name })

    case 'new_competitor':
      if (competitor.gapVsUsPct > 5) {
        return t('rec.newCompetitorCheap', lang)
      }
      return t('rec.newCompetitorWatch', lang)

    case 'price_increase':
      if (currentMargin !== null && currentMargin < product.target_margin_pct) {
        return t('rec.priceIncreaseMargin', lang)
      }
      return t('rec.priceIncreaseHold', lang)
  }
}

// ─── Mapping severite ─────────────────────────────────────────────────────────

function scoreSeverity(score: number): AlertSeverity {
  if (score >= CONFIG.THRESHOLD_HIGH) return 'high'
  if (score >= CONFIG.THRESHOLD_MEDIUM) return 'medium'
  return 'low'
}

// ─── Moteur principal ─────────────────────────────────────────────────────────

/**
 * Analyse les prix concurrents et genere des alertes scorees et triees.
 *
 * @param product    - Le produit de la pharmacie
 * @param newPrices  - Prix concurrents fraichement scrapes
 * @param prevPrices - Prix concurrents precedents (pour detection de changement)
 * @param maxAlerts  - Budget d'alertes restant pour cette pharmacie
 * @returns          - Alertes triees par score decroissant, limitees au budget
 */
export function scoreAlerts(
  product: Pick<Product, 'name' | 'ean' | 'brand' | 'our_price' | 'cost_price' | 'target_margin_pct'>,
  newPrices: CompetitorPriceResult[],
  prevPrices: CompetitorPrice[],
  maxAlerts: number,
  market: string = 'fr',
): ScoredAlert[] {
  if (newPrices.length === 0 || maxAlerts <= 0) return []

  const lang: Lang = market === 'us' ? 'en' : 'fr'
  const competitors = analyzeCompetitors(product, newPrices, prevPrices)
  const allCandidates: ScoredAlert[] = []

  for (const competitor of competitors) {
    // Chaque detecteur renvoie null si la situation n'est pas pertinente
    const detectors = [
      detectPriceDrop,
      detectMarginThreat,
      detectOutOfStock,
      detectNewCompetitor,
      detectPriceIncrease,
    ]

    for (const detect of detectors) {
      const alert = detect(product, competitor, competitors, lang)
      if (alert) {
        allCandidates.push(alert)
      }
    }
  }

  // Tri par score decroissant
  allCandidates.sort((a, b) => b.score - a.score)

  // Deduplication : max 1 alerte par type + concurrent
  const seen = new Set<string>()
  const deduped: ScoredAlert[] = []

  for (const alert of allCandidates) {
    const key = `${alert.type}:${alert.competitor_name}`
    if (seen.has(key)) continue
    seen.add(key)
    deduped.push(alert)
  }

  // Limite par produit, puis par budget global
  return deduped.slice(0, Math.min(CONFIG.MAX_ALERTS_PER_PRODUCT, maxAlerts))
}

/**
 * Convertit un ScoredAlert en AlertDraft compatible avec le pipeline existant.
 */
export function toAlertDraft(scored: ScoredAlert) {
  return {
    type: scored.type,
    severity: scored.severity,
    title: scored.title.slice(0, 80),
    message: scored.message.slice(0, 300),
    recommended_action: scored.recommended_action.slice(0, 200),
    competitor_name: scored.competitor_name,
    competitor_price: scored.competitor_price,
    price_diff: scored.price_diff,
    price_diff_pct: scored.price_diff_pct,
  }
}
