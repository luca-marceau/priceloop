-- Add ASIN column to products table for direct Amazon product lookup
-- Auto-populated on first scrape, used for subsequent scrapes (100% accuracy)
ALTER TABLE products ADD COLUMN IF NOT EXISTS asin text;

-- Index for quick lookup
CREATE INDEX IF NOT EXISTS idx_products_asin ON products (asin) WHERE asin IS NOT NULL;
