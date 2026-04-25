import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Format EUR price: 12.5 → "12,50 €"
export function formatEur(value: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(value)
}

// Format percentage: 12.5 → "+12,5 %" or "-3,2 %"
export function formatPct(value: number, showSign = true): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: showSign ? 'exceptZero' : 'never',
  }).format(value / 100)
}

// Format date to French locale: "lun. 17 mars 2026"
export function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(dateString))
}

// Format short date: "17/03/2026"
export function formatShortDate(dateString: string): string {
  return new Intl.DateTimeFormat('fr-FR').format(new Date(dateString))
}

// Tailwind color class based on price diff (positive = we cheaper = good)
export function priceDiffColor(pct: number): string {
  if (pct > 5) return 'text-green-600'
  if (pct < -5) return 'text-red-600'
  return 'text-yellow-600'
}

// ── Gradient gap colors ─────────────────────────────────────────────────────
// Returns a gradient text color based on the gap magnitude
// gapPct > 0 means we're more expensive (bad) → red gradient
// gapPct < 0 means we're cheaper (good) → green gradient
export function getGapColor(gapPct: number): string {
  const abs = Math.abs(gapPct)
  if (gapPct > 0) {
    if (abs < 3) return 'text-amber-400'
    if (abs < 7) return 'text-orange-400'
    if (abs < 15) return 'text-red-400'
    return 'text-red-500'
  } else if (gapPct < 0) {
    if (abs < 3) return 'text-lime-400'
    if (abs < 7) return 'text-emerald-400'
    if (abs < 15) return 'text-green-400'
    return 'text-green-500'
  }
  return 'text-slate-400'
}

// Returns bg + border classes for gap badges
export function getGapBgColor(gapPct: number): string {
  const abs = Math.abs(gapPct)
  if (gapPct > 0) {
    if (abs < 3) return 'bg-amber-500/10 border-amber-500/20'
    if (abs < 7) return 'bg-orange-500/10 border-orange-500/20'
    if (abs < 15) return 'bg-red-500/10 border-red-500/20'
    return 'bg-red-500/15 border-red-500/25'
  } else if (gapPct < 0) {
    if (abs < 3) return 'bg-lime-500/10 border-lime-500/20'
    if (abs < 7) return 'bg-emerald-500/10 border-emerald-500/20'
    if (abs < 15) return 'bg-green-500/10 border-green-500/20'
    return 'bg-green-500/15 border-green-500/25'
  }
  return 'bg-slate-500/10 border-slate-500/20'
}

// Color for price evolution (competitor price changed)
// If competitor price went down → bad for us (red-ish)
// If competitor price went up → good for us (green-ish)
export function getEvolutionColor(changePct: number): string {
  const abs = Math.abs(changePct)
  if (changePct < 0) {
    // Price dropped — bad for client
    if (abs < 3) return 'text-amber-400'
    if (abs < 7) return 'text-orange-400'
    return 'text-red-400'
  } else if (changePct > 0) {
    // Price increased — good for client
    if (abs < 3) return 'text-lime-400'
    if (abs < 7) return 'text-emerald-400'
    return 'text-green-400'
  }
  return 'text-slate-400'
}

// Basic EAN-13 checksum validation
export function isValidEan13(ean: string): boolean {
  if (!/^\d{13}$/.test(ean)) return false
  const digits = ean.split('').map(Number)
  const checksum = digits.slice(0, 12).reduce((sum, d, i) => sum + d * (i % 2 === 0 ? 1 : 3), 0)
  return (10 - (checksum % 10)) % 10 === digits[12]
}
