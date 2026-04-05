// ─── Enums ────────────────────────────────────────────────────────────────────

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'incomplete'
export type PharmacyUserRole = 'owner' | 'admin' | 'viewer'
export type AlertType = 'price_drop' | 'price_increase' | 'out_of_stock' | 'new_competitor' | 'margin_threat'
export type AlertSeverity = 'high' | 'medium' | 'low'
export type AlertStatus = 'pending' | 'sent' | 'read' | 'dismissed'
export type TrendDirection = 'up' | 'down' | 'stable'
export type RoiAction = 'price_adjusted' | 'stock_increased' | 'promotion_launched' | 'no_action'

// ─── Pharmacies ───────────────────────────────────────────────────────────────

export interface Pharmacy {
  id: string
  name: string
  siret: string | null
  address: string | null
  city: string | null
  postal_code: string | null
  phone: string | null
  website: string | null
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  subscription_status: SubscriptionStatus
  trial_ends_at: string | null
  plan: string
  onboarding_completed: boolean
  daily_alert_limit: number
  alert_email: string | null
  timezone: string
  created_at: string
  updated_at: string
}

// ─── Pharmacy Users ───────────────────────────────────────────────────────────

export interface PharmacyUser {
  id: string
  pharmacy_id: string
  user_id: string
  role: PharmacyUserRole
  invited_by: string | null
  joined_at: string
}

// ─── Products ─────────────────────────────────────────────────────────────────

export interface Product {
  id: string
  pharmacy_id: string
  ean: string
  name: string
  brand: string | null
  category: string | null
  image_url: string | null
  our_price: number
  cost_price: number | null
  target_margin_pct: number
  is_active: boolean
  monitoring_paused: boolean
  imported_at: string | null
  created_at: string
  updated_at: string
}

export interface ProductWithLatestPrice extends Product {
  latest_competitor_price: number | null
  competitor_name: string | null
  price_diff_pct: number | null // positive = we are more expensive
}

// ─── Competitor Prices ────────────────────────────────────────────────────────

export interface CompetitorPrice {
  id: string
  product_id: string
  competitor_name: string
  competitor_url: string | null
  price: number
  in_stock: boolean
  shipping_cost: number | null
  scraped_at: string
}

// ─── Price Alerts ─────────────────────────────────────────────────────────────

export interface PriceAlert {
  id: string
  pharmacy_id: string
  product_id: string
  competitor_price_id: string | null
  type: AlertType
  severity: AlertSeverity
  status: AlertStatus
  title: string
  message: string
  recommended_action: string | null
  our_price: number
  competitor_price: number
  competitor_name: string
  price_diff: number
  price_diff_pct: number
  sent_at: string | null
  read_at: string | null
  dismissed_at: string | null
  created_at: string
}

export interface PriceAlertWithProduct extends PriceAlert {
  product: Pick<Product, 'id' | 'name' | 'ean' | 'brand' | 'category'>
}

// ─── Search Volume Trends ─────────────────────────────────────────────────────

export interface SearchVolumeTrend {
  id: string
  product_id: string
  keyword: string
  period_start: string
  period_end: string
  search_volume: number
  direction: TrendDirection
  pct_change: number | null
  source: string | null
  created_at: string
}

// ─── ROI Events ───────────────────────────────────────────────────────────────

export interface RoiEvent {
  id: string
  pharmacy_id: string
  alert_id: string | null
  product_id: string
  user_id: string
  action: RoiAction
  old_price: number | null
  new_price: number | null
  monthly_units_sold: number | null
  estimated_monthly_impact: number | null
  notes: string | null
  created_at: string
}

// ─── Stats / Dashboard ────────────────────────────────────────────────────────

export interface DashboardStats {
  alerts_today: number
  products_monitored: number
  avg_price_diff_pct: number
  margin_at_risk_eur: number
  alerts_this_week: number
}

// ─── CSV Import ───────────────────────────────────────────────────────────────

export interface CsvProductRow {
  name: string
  ean: string
  brand?: string
  category?: string
  our_price: string
  target_margin_pct?: string
}

export interface CsvImportResult {
  success: number
  errors: Array<{ row: number; message: string }>
}

// ─── API response wrappers ────────────────────────────────────────────────────

export interface ApiSuccess<T> {
  data: T
  error: null
}

export interface ApiError {
  data: null
  error: string
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError

// ─── Stripe / Billing ─────────────────────────────────────────────────────────

export interface BillingInfo {
  plan: 'starter' | 'growth' | 'pro'
  status: SubscriptionStatus | null
  current_period_end: string | null
  cancel_at_period_end: boolean
}

export const PLANS = {
  starter: {
    name: 'Starter',
    price_eur: 49,
    max_products: 50,
    alerts_per_day: 5,
    stripe_price_id: process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID ?? '',
  },
  growth: {
    name: 'Growth',
    price_eur: 79,
    max_products: 100,
    alerts_per_day: 7,
    stripe_price_id: process.env.NEXT_PUBLIC_STRIPE_GROWTH_PRICE_ID ?? '',
  },
  pro: {
    name: 'Pro',
    price_eur: 99,
    max_products: 200,
    alerts_per_day: 10,
    stripe_price_id: process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID ?? '',
  },
} as const

export type PlanKey = keyof typeof PLANS
