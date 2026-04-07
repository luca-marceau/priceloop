-- ─── Products: add stock & supplier data ────────────────────────────────────
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock_quantity integer DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS supplier_lead_days integer DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS reorder_point integer DEFAULT NULL;

-- ─── Supplier purchases (from SAP PurchaseInvoices) ─────────────────────────
CREATE TABLE IF NOT EXISTS supplier_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  sap_item_code text NOT NULL,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  supplier_name text NOT NULL,
  quantity integer NOT NULL,
  unit_cost numeric(10,2) NOT NULL,
  total numeric(10,2) NOT NULL,
  purchase_date date NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supplier_purchases_pharmacy ON supplier_purchases(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_supplier_purchases_product ON supplier_purchases(product_id);
CREATE INDEX IF NOT EXISTS idx_supplier_purchases_date ON supplier_purchases(purchase_date);

-- ─── Credit notes / returns (from SAP CreditNotes) ─────────────────────────
CREATE TABLE IF NOT EXISTS credit_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  sap_item_code text NOT NULL,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  quantity_returned integer NOT NULL,
  credit_amount numeric(10,2) NOT NULL,
  credit_date date NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_notes_pharmacy ON credit_notes(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_product ON credit_notes(product_id);

-- ─── Supplier special prices / volume discounts ─────────────────────────────
CREATE TABLE IF NOT EXISTS supplier_special_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  sap_item_code text NOT NULL,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  supplier_name text NOT NULL,
  min_quantity integer NOT NULL DEFAULT 1,
  special_price numeric(10,2) NOT NULL,
  valid_from date,
  valid_to date,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supplier_special_pharmacy ON supplier_special_prices(pharmacy_id);

-- ─── Seasonal events reference table ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS seasonal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  market text NOT NULL DEFAULT 'fr', -- 'fr' or 'us'
  typical_start_month integer NOT NULL, -- 1-12
  typical_start_day integer NOT NULL, -- 1-31
  typical_end_month integer NOT NULL,
  typical_end_day integer NOT NULL,
  avg_discount_pct numeric(5,2) DEFAULT NULL,
  description text DEFAULT NULL
);

-- Seed seasonal events for FR and US
INSERT INTO seasonal_events (name, market, typical_start_month, typical_start_day, typical_end_month, typical_end_day, avg_discount_pct, description) VALUES
  ('Soldes d''hiver', 'fr', 1, 10, 2, 6, 20.0, 'French winter sales'),
  ('Soldes d''été', 'fr', 6, 25, 7, 22, 18.0, 'French summer sales'),
  ('Black Friday', 'fr', 11, 24, 11, 30, 25.0, 'Black Friday FR'),
  ('Cyber Monday', 'fr', 12, 1, 12, 2, 22.0, 'Cyber Monday FR'),
  ('French Days', 'fr', 5, 1, 5, 7, 15.0, 'French Days spring sale'),
  ('French Days Automne', 'fr', 9, 25, 10, 1, 14.0, 'French Days fall sale'),
  ('Amazon Prime Day', 'fr', 7, 11, 7, 12, 20.0, 'Amazon Prime Day FR'),
  ('Rentrée', 'fr', 8, 20, 9, 15, 10.0, 'Back to school FR'),
  ('Black Friday', 'us', 11, 24, 11, 30, 30.0, 'Black Friday US'),
  ('Cyber Monday', 'us', 12, 1, 12, 2, 28.0, 'Cyber Monday US'),
  ('Amazon Prime Day', 'us', 7, 11, 7, 12, 25.0, 'Amazon Prime Day US'),
  ('Memorial Day', 'us', 5, 25, 5, 31, 15.0, 'Memorial Day sales'),
  ('Labor Day', 'us', 9, 1, 9, 7, 15.0, 'Labor Day sales'),
  ('Back to School', 'us', 7, 15, 9, 5, 12.0, 'Back to school US')
ON CONFLICT DO NOTHING;

-- ─── Recommendations table ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('pricing', 'stock', 'trends', 'seasonality', 'margin')),
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('high', 'medium', 'low')),
  title text NOT NULL,
  message text NOT NULL,
  action_label text,
  data jsonb DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'dismissed', 'acted')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  dismissed_at timestamptz,
  acted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_recommendations_pharmacy ON recommendations(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_status ON recommendations(pharmacy_id, status);
CREATE INDEX IF NOT EXISTS idx_recommendations_category ON recommendations(pharmacy_id, category);
CREATE INDEX IF NOT EXISTS idx_recommendations_product ON recommendations(product_id);

-- ─── Cross-sell pairs (computed from invoice analysis) ──────────────────────
CREATE TABLE IF NOT EXISTS cross_sell_pairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
  product_a_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  product_b_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  co_purchase_count integer NOT NULL DEFAULT 0,
  co_purchase_pct numeric(5,2) DEFAULT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(pharmacy_id, product_a_id, product_b_id)
);

CREATE INDEX IF NOT EXISTS idx_cross_sell_pharmacy ON cross_sell_pairs(pharmacy_id);
