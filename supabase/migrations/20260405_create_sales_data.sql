-- ============================================================
-- sales_data — External sales ingestion (SAP, CSV, webhook)
-- ============================================================

create type sales_source as enum ('api', 'csv', 'sap');

create table sales_data (
  id            uuid primary key default gen_random_uuid(),
  pharmacy_id   uuid not null references pharmacies(id) on delete cascade,
  sku           text not null,                                     -- EAN / product reference
  date          date not null,
  qty_sold      integer not null check (qty_sold >= 0),
  channel       text,                                              -- e.g. "web", "magasin", "marketplace"
  source        sales_source not null default 'api',
  created_at    timestamptz not null default now()
);

-- Unique constraint: one row per pharmacy+sku+date+channel
create unique index sd_unique_sale
  on sales_data (pharmacy_id, sku, date, coalesce(channel, '__null__'));

create index sd_pharmacy_id_idx    on sales_data(pharmacy_id);
create index sd_sku_idx            on sales_data(sku);
create index sd_date_idx           on sales_data(pharmacy_id, date desc);
create index sd_pharmacy_sku_date  on sales_data(pharmacy_id, sku, date);

-- RLS
alter table sales_data enable row level security;

create policy "sd_pharmacy_members"
  on sales_data for all using (
    exists (
      select 1 from pharmacy_users
      where pharmacy_id = sales_data.pharmacy_id
        and user_id = auth.uid()
    )
  );

create policy "sd_service_role_insert"
  on sales_data for insert with check (true);
