-- Track when the stock_quantity column was last refreshed from an authoritative
-- source (ERP sync, CSV import). This is intentionally distinct from
-- products.updated_at which also moves for price / config changes and would
-- give a false sense of stock freshness.
--
-- When stock_synced_at is NULL or older than 7 days, the stock-aware pricing
-- overrides are skipped — we don't want to make destock / rupture-protect
-- suggestions based on a month-old snapshot.

alter table products
  add column if not exists stock_synced_at timestamptz;

-- Backfill: treat existing rows with non-zero stock as "just synced" so we
-- don't immediately disable the feature for pharmacies that have already
-- imported their catalog. They'll get re-synced during normal operation.
update products
set stock_synced_at = updated_at
where stock_synced_at is null
  and stock_quantity is not null;

-- Partial index to make the "fresh stock" filter cheap in the reco queries.
create index if not exists products_stock_fresh_idx
  on products (pharmacy_id, stock_synced_at)
  where stock_synced_at is not null;
