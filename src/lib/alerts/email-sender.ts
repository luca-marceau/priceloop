/**
 * Email sender — formats and sends alert digest emails to pharmacies via Resend.
 */

import { getResend, FROM_EMAIL } from '@/lib/resend/client'
import type { Pharmacy, PriceAlert, Product } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AlertWithProduct extends PriceAlert {
  product: Pick<Product, 'name' | 'ean' | 'brand'>
}

// ─── HTML template ────────────────────────────────────────────────────────────

const SEVERITY_COLOR: Record<string, string> = {
  high: '#dc2626',
  medium: '#d97706',
  low: '#2563eb',
}

const TYPE_EMOJI: Record<string, string> = {
  price_drop: '📉',
  price_increase: '📈',
  out_of_stock: '⚠️',
  new_competitor: '🆕',
  margin_threat: '🔴',
}

function formatAlertCard(alert: AlertWithProduct): string {
  const color = SEVERITY_COLOR[alert.severity] ?? '#6b7280'
  const emoji = TYPE_EMOJI[alert.type] ?? '💡'
  const diffSign = alert.price_diff > 0 ? '+' : ''
  const diffColor = alert.price_diff > 0 ? '#dc2626' : '#16a34a'

  return `
    <div style="border-left: 4px solid ${color}; background: #f9fafb; padding: 16px; margin-bottom: 16px; border-radius: 4px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <strong style="font-size: 15px; color: #111827;">${emoji} ${alert.title}</strong>
        <span style="background: ${color}; color: white; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 600; text-transform: uppercase;">
          ${alert.severity}
        </span>
      </div>
      <p style="color: #374151; margin: 0 0 8px; font-size: 14px;">${alert.message}</p>
      <div style="display: flex; gap: 24px; font-size: 13px; color: #6b7280; margin-bottom: 8px;">
        <span>📦 <strong>${alert.product.name}</strong></span>
        <span>🏪 ${alert.competitor_name}</span>
        <span>💶 Concurrent : <strong>${alert.competitor_price.toFixed(2)} €</strong></span>
        <span style="color: ${diffColor};">Écart : <strong>${diffSign}${alert.price_diff.toFixed(2)} € (${diffSign}${alert.price_diff_pct.toFixed(1)}%)</strong></span>
      </div>
      ${alert.recommended_action ? `<div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 8px 12px; border-radius: 4px; font-size: 13px; color: #1d4ed8;">💡 ${alert.recommended_action}</div>` : ''}
    </div>`
}

function buildEmailHtml(pharmacy: Pharmacy, alerts: AlertWithProduct[], date: string): string {
  const alertCards = alerts.map(formatAlertCard).join('')
  const highCount = alerts.filter(a => a.severity === 'high').length

  return `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f3f4f6; margin: 0; padding: 32px 16px;">
  <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.1);">

    <!-- Header -->
    <div style="background: #1e40af; padding: 24px 32px; color: white;">
      <div style="font-size: 22px; font-weight: 700; margin-bottom: 4px;">PriceLoop</div>
      <div style="font-size: 14px; opacity: .85;">Rapport de veille concurrentielle — ${date}</div>
    </div>

    <!-- Summary -->
    <div style="padding: 20px 32px; border-bottom: 1px solid #e5e7eb; background: #f8fafc;">
      <p style="margin: 0; font-size: 15px; color: #374151;">
        Bonjour <strong>${pharmacy.name}</strong>, voici votre rapport du jour :
        <strong>${alerts.length} alerte${alerts.length > 1 ? 's' : ''}</strong>
        ${highCount > 0 ? `dont <strong style="color: #dc2626;">${highCount} haute priorité</strong>` : 'à traiter'}.
      </p>
    </div>

    <!-- Alerts -->
    <div style="padding: 24px 32px;">
      ${alertCards}
    </div>

    <!-- CTA -->
    <div style="padding: 20px 32px; border-top: 1px solid #e5e7eb; text-align: center;">
      <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.priceloop.fr'}/actions"
         style="background: #1e40af; color: white; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block;">
        Voir toutes les alertes →
      </a>
    </div>

    <!-- Footer -->
    <div style="padding: 16px 32px; background: #f9fafb; text-align: center; font-size: 12px; color: #9ca3af;">
      PriceLoop — Veille tarifaire pour pharmacies indépendantes<br>
      <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.priceloop.fr'}/settings" style="color: #9ca3af;">Gérer mes préférences</a>
    </div>
  </div>
</body>
</html>`
}

// ─── Urgent email for high-severity alerts ───────────────────────────────────

function buildUrgentEmailHtml(pharmacy: Pharmacy, alert: AlertWithProduct): string {
  const card = formatAlertCard(alert)
  return `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f3f4f6; margin: 0; padding: 32px 16px;">
  <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.1);">
    <div style="background: #dc2626; padding: 24px 32px; color: white;">
      <div style="font-size: 22px; font-weight: 700; margin-bottom: 4px;">🔴 Alerte urgente</div>
      <div style="font-size: 14px; opacity: .85;">PriceLoop — ${pharmacy.name}</div>
    </div>
    <div style="padding: 20px 32px; border-bottom: 1px solid #e5e7eb; background: #fef2f2;">
      <p style="margin: 0; font-size: 15px; color: #374151;">
        Une alerte <strong style="color: #dc2626;">haute priorite</strong> necessite votre attention immediate.
      </p>
    </div>
    <div style="padding: 24px 32px;">
      ${card}
    </div>
    <div style="padding: 20px 32px; border-top: 1px solid #e5e7eb; text-align: center;">
      <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.priceloop.fr'}/actions"
         style="background: #dc2626; color: white; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block;">
        Traiter maintenant →
      </a>
    </div>
    <div style="padding: 16px 32px; background: #f9fafb; text-align: center; font-size: 12px; color: #9ca3af;">
      PriceLoop — Veille tarifaire pour pharmacies independantes<br>
      <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.priceloop.fr'}/settings" style="color: #9ca3af;">Gerer mes preferences</a>
    </div>
  </div>
</body>
</html>`
}

/**
 * Send an immediate email for a single high-severity alert.
 * Called during cron processing, not batched.
 */
export async function sendUrgentAlertEmail(
  pharmacy: Pharmacy,
  alert: AlertWithProduct,
): Promise<void> {
  if (!pharmacy.alert_email || alert.severity !== 'high') return

  try {
    await getResend().emails.send({
      from: FROM_EMAIL,
      to: pharmacy.alert_email,
      subject: `🔴 URGENT — ${alert.title} — ${pharmacy.name}`,
      html: buildUrgentEmailHtml(pharmacy, alert),
    })
  } catch (error) {
    console.error('Failed to send urgent alert email:', error)
  }
}

// ─── Batch digest email ──────────────────────────────────────────────────────

export async function sendAlertEmail(
  pharmacy: Pharmacy,
  alerts: AlertWithProduct[],
): Promise<void> {
  if (!pharmacy.alert_email || alerts.length === 0) return

  // Filter out high alerts already sent individually
  const nonUrgentAlerts = alerts.filter(a => a.severity !== 'high')
  const highCount = alerts.filter(a => a.severity === 'high').length

  // If we only had high alerts (already sent individually), skip the digest
  if (nonUrgentAlerts.length === 0 && highCount > 0) return

  const date = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })

  const subject = highCount > 0
    ? `🔴 ${highCount} alerte${highCount > 1 ? 's' : ''} haute priorite + ${nonUrgentAlerts.length} autre${nonUrgentAlerts.length > 1 ? 's' : ''} — ${pharmacy.name}`
    : `📊 ${alerts.length} alerte${alerts.length > 1 ? 's' : ''} tarifaire${alerts.length > 1 ? 's' : ''} — ${pharmacy.name}`

  await getResend().emails.send({
    from: FROM_EMAIL,
    to: pharmacy.alert_email,
    subject,
    html: buildEmailHtml(pharmacy, alerts, date),
  })
}
