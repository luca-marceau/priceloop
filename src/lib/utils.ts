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

// Basic EAN-13 checksum validation
export function isValidEan13(ean: string): boolean {
  if (!/^\d{13}$/.test(ean)) return false
  const digits = ean.split('').map(Number)
  const checksum = digits.slice(0, 12).reduce((sum, d, i) => sum + d * (i % 2 === 0 ? 1 : 3), 0)
  return (10 - (checksum % 10)) % 10 === digits[12]
}
