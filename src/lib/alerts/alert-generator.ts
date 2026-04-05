/**
 * Alert generator — uses Claude with adaptive thinking to analyse price data
 * and produce actionable French-language alerts for pharmacies.
 */

import { anthropic } from '@/lib/anthropic/client'
import type { Product, CompetitorPrice, AlertType, AlertSeverity } from '@/types'
import type { CompetitorPriceResult } from '@/lib/scraper/price-extractor'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AlertDraft {
  type: AlertType
  severity: AlertSeverity
  title: string
  message: string
  recommended_action: string
  competitor_name: string
  competitor_price: number
  price_diff: number        // our_price - competitor_price (positive = we're more expensive)
  price_diff_pct: number    // percentage difference
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractJsonArray(text: string): AlertDraft[] | null {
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

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Analyses current vs previous competitor prices and generates alerts.
 *
 * @param product     - The pharmacy's product being monitored
 * @param newPrices   - Freshly scraped competitor prices
 * @param prevPrices  - Most recent competitor prices from DB (for change detection)
 * @param maxAlerts   - Maximum number of alerts to generate (plan limit)
 */
export async function generateAlerts(
  product: Pick<Product, 'name' | 'ean' | 'brand' | 'our_price' | 'cost_price' | 'target_margin_pct'>,
  newPrices: CompetitorPriceResult[],
  prevPrices: CompetitorPrice[],
  maxAlerts: number,
): Promise<AlertDraft[]> {
  if (newPrices.length === 0) return []

  const margin = product.cost_price
    ? (((product.our_price - product.cost_price) / product.our_price) * 100).toFixed(1)
    : 'inconnue'

  const prevMap = Object.fromEntries(prevPrices.map(p => [p.competitor_name, p]))

  const newPricesFormatted = newPrices.map(p => {
    const prev = prevMap[p.competitor_name]
    return {
      ...p,
      previous_price: prev?.price ?? null,
      price_change: prev ? p.price - prev.price : null,
      is_new_competitor: !prev,
    }
  })

  const prompt = `Tu es un analyste tarifaire pour une pharmacie indépendante française.
Analyse les données de prix ci-dessous et génère des alertes actionnables.

Produit : ${product.name} (EAN : ${product.ean}, marque : ${product.brand ?? 'NC'})
Notre prix : ${product.our_price.toFixed(2)} €
Prix de revient : ${product.cost_price ? product.cost_price.toFixed(2) + ' €' : 'non renseigné'}
Marge actuelle : ${margin}%
Marge cible : ${product.target_margin_pct}%

Prix concurrents actuels (avec évolution) :
${JSON.stringify(newPricesFormatted, null, 2)}

Génère des alertes pour les situations suivantes (si elles sont pertinentes) :
- **price_drop** : un concurrent a baissé son prix de façon significative (≥ 3%)
- **margin_threat** : nous sommes plus chers qu'un concurrent de ≥ 5% ET notre marge risque d'être impactée
- **out_of_stock** : un concurrent est en rupture de stock (opportunité de ventes)
- **new_competitor** : nouveau concurrent trouvé pour ce produit
- **price_increase** : un concurrent a augmenté son prix (opportunité de repositionnement)

Contraintes :
- Génère au maximum ${maxAlerts} alerte(s)
- Prioritise par impact business (marge, volume potentiel)
- Ne génère PAS d'alerte si la variation de prix est < 2%
- Les textes (title, message, recommended_action) doivent être en français
- title : max 80 caractères, accrocheur et informatif
- message : max 300 caractères, contexte précis avec chiffres
- recommended_action : max 200 caractères, conseil concret

Retourne UNIQUEMENT un tableau JSON valide (aucun autre texte) :
[
  {
    "type": "price_drop",
    "severity": "high",
    "title": "Texte en français",
    "message": "Texte en français avec chiffres",
    "recommended_action": "Action concrète en français",
    "competitor_name": "parapharmacie.fr",
    "competitor_price": 12.50,
    "price_diff": 2.30,
    "price_diff_pct": 15.5
  }
]

Si aucune situation ne mérite une alerte, retourne un tableau vide : []`

  const stream = anthropic.messages.stream({
    model: 'claude-opus-4-6',
    max_tokens: 2048,
    thinking: { type: 'adaptive' },
    messages: [{ role: 'user', content: prompt }],
  })

  const response = await stream.finalMessage()

  for (const block of response.content) {
    if (block.type === 'text') {
      const alerts = extractJsonArray(block.text)
      if (alerts) {
        return alerts
          .slice(0, maxAlerts)
          .filter(a => a.type && a.severity && a.title && a.competitor_name)
          .map(a => ({
            type: a.type,
            severity: a.severity,
            title: String(a.title).slice(0, 80),
            message: String(a.message).slice(0, 300),
            recommended_action: String(a.recommended_action ?? '').slice(0, 200),
            competitor_name: String(a.competitor_name),
            competitor_price: Number(a.competitor_price),
            price_diff: Number(a.price_diff),
            price_diff_pct: Number(a.price_diff_pct),
          }))
      }
    }
  }

  return []
}
