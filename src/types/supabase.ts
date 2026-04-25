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
export type SalesSource = 'api' | 'csv' | 'sap'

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
          sap_connected: boolean
          sap_host: string | null
          sap_company_db: string | null
          sap_username: string | null
          sap_password: string | null
          sap_last_sync_at: string | null
          sap_session_id: string | null
          products_imported: boolean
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
          sap_connected?: boolean
          sap_host?: string | null
          sap_api_key?: string | null
          products_imported?: boolean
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
          sap_connected?: boolean
          sap_host?: string | null
          sap_api_key?: string | null
          products_imported?: boolean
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
          min_price: number | null
          target_margin_pct: number
          amazon_reviews_count: number | null
          amazon_rating: number | null
          demand_level: string | null
          stock_quantity: number
          stock_synced_at: string | null
          supplier_lead_days: number | null
          reorder_point: number | null
          is_active: boolean
          monitoring_paused: boolean
          sap_item_code: string | null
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
          min_price?: number | null
          target_margin_pct?: number
          amazon_reviews_count?: number | null
          amazon_rating?: number | null
          demand_level?: string | null
          stock_quantity?: number
          stock_synced_at?: string | null
          supplier_lead_days?: number | null
          reorder_point?: number | null
          is_active?: boolean
          monitoring_paused?: boolean
          sap_item_code?: string | null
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
          min_price?: number | null
          target_margin_pct?: number
          amazon_reviews_count?: number | null
          amazon_rating?: number | null
          demand_level?: string | null
          is_active?: boolean
          monitoring_paused?: boolean
          stock_quantity?: number
          stock_synced_at?: string | null
          supplier_lead_days?: number | null
          reorder_point?: number | null
          sap_item_code?: string | null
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
      sales_data: {
        Row: {
          id: string
          pharmacy_id: string
          sku: string
          date: string
          qty_sold: number
          channel: string | null
          source: SalesSource
          created_at: string
        }
        Insert: {
          id?: string
          pharmacy_id: string
          sku: string
          date: string
          qty_sold: number
          channel?: string | null
          source?: SalesSource
          created_at?: string
        }
        Update: {
          sku?: string
          date?: string
          qty_sold?: number
          channel?: string | null
          source?: SalesSource
        }
        Relationships: [
          {
            foreignKeyName: "sales_data_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      price_history: {
        Row: {
          id: string
          product_id: string
          pharmacy_id: string
          old_price: number
          new_price: number
          reason: string | null
          alert_id: string | null
          user_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          pharmacy_id: string
          old_price: number
          new_price: number
          reason?: string | null
          alert_id?: string | null
          user_id?: string | null
          created_at?: string
        }
        Update: {
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_history_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "price_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations: {
        Row: {
          id: string
          pharmacy_id: string
          product_id: string | null
          category: string
          severity: string
          title: string
          message: string
          action_label: string | null
          data: Json
          status: string
          created_at: string
          updated_at: string
          dismissed_at: string | null
          acted_at: string | null
        }
        Insert: {
          id?: string
          pharmacy_id: string
          product_id?: string | null
          category: string
          severity?: string
          title: string
          message: string
          action_label?: string | null
          data?: Json
          status?: string
          created_at?: string
          updated_at?: string
          dismissed_at?: string | null
          acted_at?: string | null
        }
        Update: {
          category?: string
          severity?: string
          title?: string
          message?: string
          action_label?: string | null
          data?: Json
          status?: string
          updated_at?: string
          dismissed_at?: string | null
          acted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_purchases: {
        Row: {
          id: string
          pharmacy_id: string
          sap_item_code: string
          product_id: string | null
          supplier_name: string
          quantity: number
          unit_cost: number
          total: number
          purchase_date: string
          created_at: string
        }
        Insert: {
          id?: string
          pharmacy_id: string
          sap_item_code: string
          product_id?: string | null
          supplier_name: string
          quantity: number
          unit_cost: number
          total: number
          purchase_date: string
          created_at?: string
        }
        Update: {
          supplier_name?: string
          quantity?: number
          unit_cost?: number
          total?: number
          purchase_date?: string
        }
        Relationships: []
      }
      credit_notes: {
        Row: {
          id: string
          pharmacy_id: string
          sap_item_code: string
          product_id: string | null
          quantity_returned: number
          credit_amount: number
          credit_date: string
          created_at: string
        }
        Insert: {
          id?: string
          pharmacy_id: string
          sap_item_code: string
          product_id?: string | null
          quantity_returned: number
          credit_amount: number
          credit_date: string
          created_at?: string
        }
        Update: {
          quantity_returned?: number
          credit_amount?: number
          credit_date?: string
        }
        Relationships: []
      }
      supplier_special_prices: {
        Row: {
          id: string
          pharmacy_id: string
          sap_item_code: string
          product_id: string | null
          supplier_name: string
          min_quantity: number
          special_price: number
          valid_from: string | null
          valid_to: string | null
          created_at: string
        }
        Insert: {
          id?: string
          pharmacy_id: string
          sap_item_code: string
          product_id?: string | null
          supplier_name: string
          min_quantity?: number
          special_price: number
          valid_from?: string | null
          valid_to?: string | null
          created_at?: string
        }
        Update: {
          supplier_name?: string
          min_quantity?: number
          special_price?: number
          valid_from?: string | null
          valid_to?: string | null
        }
        Relationships: []
      }
      seasonal_events: {
        Row: {
          id: string
          name: string
          market: string
          typical_start_month: number
          typical_start_day: number
          typical_end_month: number
          typical_end_day: number
          avg_discount_pct: number | null
          description: string | null
        }
        Insert: {
          id?: string
          name: string
          market?: string
          typical_start_month: number
          typical_start_day: number
          typical_end_month: number
          typical_end_day: number
          avg_discount_pct?: number | null
          description?: string | null
        }
        Update: {
          name?: string
          market?: string
          typical_start_month?: number
          typical_start_day?: number
          typical_end_month?: number
          typical_end_day?: number
          avg_discount_pct?: number | null
          description?: string | null
        }
        Relationships: []
      }
      cross_sell_pairs: {
        Row: {
          id: string
          pharmacy_id: string
          product_a_id: string
          product_b_id: string
          co_purchase_count: number
          co_purchase_pct: number | null
          created_at: string
        }
        Insert: {
          id?: string
          pharmacy_id: string
          product_a_id: string
          product_b_id: string
          co_purchase_count?: number
          co_purchase_pct?: number | null
          created_at?: string
        }
        Update: {
          co_purchase_count?: number
          co_purchase_pct?: number | null
        }
        Relationships: []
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
      sales_source: SalesSource
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
