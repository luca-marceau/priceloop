-- Add locale support for multi-market operation (FR / en-US)

-- Companies / pharmacies
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'fr';
ALTER TABLE pharmacies ADD COLUMN IF NOT EXISTS business_identifiers JSONB DEFAULT '{}';
-- ex: {"siret": "12345678901234"} for FR, {"ein": "12-3456789"} for US

-- Competitors
ALTER TABLE competitor_prices ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'fr';

-- Products
ALTER TABLE products ADD COLUMN IF NOT EXISTS product_code_type TEXT DEFAULT 'ean';
-- 'ean' for France (EAN-13), 'upc' for US (UPC-A)

-- Indexes for locale filtering
CREATE INDEX IF NOT EXISTS idx_pharmacies_locale ON pharmacies(locale);
CREATE INDEX IF NOT EXISTS idx_competitor_prices_locale ON competitor_prices(locale);
