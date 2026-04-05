// Database types — generated from supabase/schema.sql
// Keep in sync with the schema.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'incomplete'
export type PharmacyUserRole = 'owner' | 'admin' | 'viewer'
export type AlertType = 'price_drop' | 'price_increase' | 'out_of_stock' | 'new_competitor' | 'margin_threat'
export type AlertSeverity = 'high' | 'medium' | 'low'
export type AlertStatus = 'pending' | 'sent' | 'read' | 'dismissed'
export type TrendDirection = 'up' | 'down' | 'stable'
export type RoiAction = 'price_adjusted' | 'stock_increased' | 'promotion_launched' | 'no_action'

export interface Database {
  public: {
    Tables: {
      pharmacies: {
        Row: {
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
        Insert: {
          id?: string
          name: string
          siret?: string | null
          address?: string | null
          city?: string | null
          postal_code?: string | null
          phone?: string | null
          website?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: SubscriptionStatus
          trial_ends_at?: string | null
          plan?: string
          onboarding_completed?: boolean
          daily_alert_limit?: number
          alert_email?: string | null
          timezone?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          name?: string
          siret?: string | null
          address?: string | null
          city?: string | null
          postal_code?: string | null
          phone?: string | null
          website?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: SubscriptionStatus
          trial_ends_at?: string | null
          plan?: string
          onboarding_completed?: boolean
          daily_alert_limit?: number
          alert_email?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      pharmacy_users: {
        Row: {
          id: string
          pharmacy_id: string
          user_id: string
          role: PharmacyUserRole
          invited_by: string | null
          joined_at: string
        }
        Insert: {
          id?: string
          pharmacy_id: string
          user_id: string
          role?: PharmacyUserRole
          invited_by?: string | null
          joined_at?: string
        }
        Update: {
          role?: PharmacyUserRole
        }
        Relationships: [
          {
            foreignKeyName: "pharmacy_users_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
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
        Insert: {
          id?: string
          pharmacy_id: string
          ean: string
          name: string
          brand?: string | null
          category?: string | null
          image_url?: string | null
          our_price: number
          cost_price?: number | null
          target_margin_pct?: number
          is_active?: boolean
          monitoring_paused?: boolean
          imported_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          ean?: string
          name?: string
          brand?: string | null
          category?: string | null
          image_url?: string | null
          our_price?: number
          cost_price?: number | null
          target_margin_pct?: number
          is_active?: boolean
          monitoring_paused?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      competitor_prices: {
        Row: {
          id: string
          product_id: string
          competitor_name: string
          competitor_url: string | null
          price: number
          in_stock: boolean
          shipping_cost: number | null
          scraped_at: string
        }
        Insert: {
          id?: string
          product_id: string
          competitor_name: string
          competitor_url?: string | null
          price: number
          in_stock?: boolean
          shipping_cost?: number | null
          scraped_at?: string
        }
        Update: {
          price?: number
          in_stock?: boolean
          shipping_cost?: number | null
          scraped_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competitor_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      price_alerts: {
        Row: {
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
        Insert: {
          id?: string
          pharmacy_id: string
          product_id: string
          competitor_price_id?: string | null
          type: AlertType
          severity: AlertSeverity
          status?: AlertStatus
          title: string
          message: string
          recommended_action?: string | null
          our_price: number
          competitor_price: number
          competitor_name: string
          price_diff: number
          price_diff_pct: number
          sent_at?: string | null
          read_at?: string | null
          dismissed_at?: string | null
          created_at?: string
        }
        Update: {
          status?: AlertStatus
          sent_at?: string | null
          read_at?: string | null
          dismissed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_alerts_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_alerts_competitor_price_id_fkey"
            columns: ["competitor_price_id"]
            isOneToOne: false
            referencedRelation: "competitor_prices"
            referencedColumns: ["id"]
          },
        ]
      }
      search_volume_trends: {
        Row: {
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
        Insert: {
          id?: string
          product_id: string
          keyword: string
          period_start: string
          period_end: string
          search_volume: number
          direction?: TrendDirection
          pct_change?: number | null
          source?: string | null
          created_at?: string
        }
        Update: {
          search_volume?: number
          direction?: TrendDirection
          pct_change?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "search_volume_trends_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      roi_events: {
        Row: {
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
        Insert: {
          id?: string
          pharmacy_id: string
          alert_id?: string | null
          product_id: string
          user_id: string
          action: RoiAction
          old_price?: number | null
          new_price?: number | null
          monthly_units_sold?: number | null
          estimated_monthly_impact?: number | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          action?: RoiAction
          old_price?: number | null
          new_price?: number | null
          monthly_units_sold?: number | null
          estimated_monthly_impact?: number | null
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roi_events_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roi_events_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "price_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roi_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      subscription_status: SubscriptionStatus
      pharmacy_user_role: PharmacyUserRole
      alert_type: AlertType
      alert_severity: AlertSeverity
      alert_status: AlertStatus
      trend_direction: TrendDirection
      roi_action: RoiAction
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
