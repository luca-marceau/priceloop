-- Add demand signals and min_price to products table
-- min_price: price floor set by the pharmacy (never sell below this)
-- amazon_reviews_count / amazon_rating: demand proxies from Amazon
-- demand_level: computed demand classification (high/medium/low/unknown)

ALTER TABLE products ADD COLUMN IF NOT EXISTS min_price numeric(10,2) DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS amazon_reviews_count integer DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS amazon_rating numeric(3,2) DEFAULT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS demand_level text DEFAULT NULL;

-- Index for demand-based queries
CREATE INDEX IF NOT EXISTS idx_products_demand_level ON products(demand_level) WHERE demand_level IS NOT NULL;
