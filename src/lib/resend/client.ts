import { Resend } from 'resend'

// Server-side only — lazily initialized to avoid build errors when key is missing
let _resend: Resend | null = null

export function getResend(): Resend {
  if (!_resend) {
    const key = process.env.RESEND_API_KEY
    if (!key) throw new Error('RESEND_API_KEY is not set')
    _resend = new Resend(key)
  }
  return _resend
}

export const FROM_EMAIL = 'PriceLoop <alertes@priceloop.fr>'
