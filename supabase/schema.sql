-- ============================================================
-- PriceLoop — Supabase Schema
-- Run in: supabase.com/dashboard > SQL Editor
-- ============================================================

-- ─── Extensions ───────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm"; -- fuzzy search on product names


-- ─── Enums ────────────────────────────────────────────────────────────────────
create type subscription_status  as enum ('trialing', 'active', 'past_due', 'canceled', 'incomplete');
create type pharmacy_user_role   as enum ('owner', 'admin', 'viewer');
create type alert_type           as enum ('price_drop', 'price_increase', 'out_of_stock', 'new_competitor', 'margin_threat');
create type alert_severity       as enum ('high', 'medium', 'low');
create type alert_status         as enum ('pending', 'sent', 'read', 'dismissed');
create type trend_direction      as enum ('up', 'down', 'stable');
create type roi_action           as enum ('price_adjusted', 'stock_increased', 'promotion_launched', 'no_action');


-- ============================================================
-- 1. PHARMACIES  (tenant root)
-- ============================================================
create table pharmacies (
  id                     uuid primary key default uuid_generate_v4(),

  -- Identity
  name                   text not null,
  siret                  char(14) unique,                          -- French business ID
  address                text,
  city                   text,
  postal_code            char(5),
  phone                  text,
  website                text,

  -- Billing
  stripe_customer_id     text unique,
  stripe_subscription_id text unique,
  subscription_status    subscription_status not null default 'trialing',
  trial_ends_at          timestamptz,
  plan                   text not null default 'starter',          -- starter | growth | pro

  -- Onboarding
  onboarding_completed   boolean not null default false,

  -- Config
  daily_alert_limit      smallint not null default 5,              -- max alerts/day per plan
  alert_email            text,                                     -- override email for alerts
  timezone               text not null default 'Europe/Paris',

  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index pharmacies_subscription_status_idx on pharmacies(subscription_status);
create index pharmacies_postal_code_idx         on pharmacies(postal_code);


-- ============================================================
-- 2. PHARMACY_USERS  (user ↔ pharmacy membership)
-- ============================================================
create table pharmacy_users (
  id           uuid primary key default uuid_generate_v4(),
  pharmacy_id  uuid not null references pharmacies(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         pharmacy_user_role not null default 'viewer',
  invited_by   uuid references auth.users(id),
  joined_at    timestamptz not null default now(),

  unique (pharmacy_id, user_id)
);

create index pu_pharmacy_id_idx on pharmacy_users(pharmacy_id);
create index pu_user_id_idx     on pharmacy_users(user_id);


-- ============================================================
-- 3. PRODUCTS
-- ============================================================
create table products (
  id                uuid primary key default uuid_generate_v4(),
  pharmacy_id       uuid not null references pharmacies(id) on delete cascade,

  -- Identification
  ean               text not null,                                 -- barcode (EAN-13)
  name              text not null,
  brand             text,
  category          text,                                          -- e.g. "Dermatologie", "Vitamines"
  image_url         text,

  -- Pricing
  our_price         decimal(10,2) not null check (our_price > 0),  -- EUR
  cost_price        decimal(10,2) check (cost_price > 0),          -- EUR, optional
  target_margin_pct decimal(5,2)  not null default 30.00,

  -- Monitoring
  is_active         boolean not null default true,
  monitoring_paused boolean not null default false,
  imported_at       timestamptz,                                   -- set when imported via CSV

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  unique (pharmacy_id, ean)
);

create index products_pharmacy_id_idx       on products(pharmacy_id);
create index products_ean_idx               on products(ean);
create index products_category_idx          on products(category);
create index products_is_active_idx         on products(pharmacy_id, is_active);
create index products_name_trgm_idx         on products using gin(name gin_trgm_ops);


-- ============================================================
-- 4. COMPETITOR_PRICES
-- ============================================================
create table competitor_prices (
  id               uuid primary key default uuid_generate_v4(),
  product_id       uuid not null references products(id) on delete cascade,

  competitor_name  text not null,                                  -- e.g. "Pharma GDD", "1001pharmacies"
  competitor_url   text,
  price            decimal(10,2) not null check (price > 0),       -- EUR
  in_stock         boolean not null default true,
  shipping_cost    decimal(10,2) default 0,                        -- EUR, for total cost comparison

  scraped_at       timestamptz not null default now()
);

create index cp_product_id_idx     on competitor_prices(product_id);
create index cp_scraped_at_idx     on competitor_prices(scraped_at desc);
create index cp_competitor_idx     on competitor_prices(competitor_name);
-- Latest price per product+competitor
create index cp_product_competitor_idx on competitor_prices(product_id, competitor_name, scraped_at desc);


-- ============================================================
-- 5. PRICE_ALERTS
-- ============================================================
create table price_alerts (
  id                   uuid primary key default uuid_generate_v4(),
  pharmacy_id          uuid not null references pharmacies(id) on delete cascade,
  product_id           uuid not null references products(id) on delete cascade,
  competitor_price_id  uuid references competitor_prices(id) on delete set null,

  -- Classification
  type                 alert_type     not null,
  severity             alert_severity not null,
  status               alert_status   not null default 'pending',

  -- Content
  title                text not null,
  message              text not null,
  recommended_action   text,

  -- Snapshot at alert creation time (prices can change after)
  our_price            decimal(10,2) not null,
  competitor_price     decimal(10,2) not null,
  competitor_name      text not null,
  price_diff           decimal(10,2) not null,                     -- our_price - competitor_price
  price_diff_pct       decimal(6,2)  not null,                     -- positive = we are more expensive

  -- Lifecycle
  sent_at              timestamptz,
  read_at              timestamptz,
  dismissed_at         timestamptz,

  created_at           timestamptz not null default now()
);

create index pa_pharmacy_created_idx  on price_alerts(pharmacy_id, created_at desc);
create index pa_status_idx            on price_alerts(pharmacy_id, status);
create index pa_severity_idx          on price_alerts(pharmacy_id, severity);
create index pa_product_id_idx        on price_alerts(product_id);
create index pa_sent_at_idx           on price_alerts(sent_at);


-- ============================================================
-- 6. SEARCH_VOLUME_TRENDS
-- ============================================================
create table search_volume_trends (
  id              uuid primary key default uuid_generate_v4(),
  product_id      uuid not null references products(id) on delete cascade,

  keyword         text not null,                                   -- search term tracked
  period_start    date not null,                                   -- week or month start
  period_end      date not null,
  search_volume   integer not null check (search_volume >= 0),     -- relative index (0-100 or absolute)
  direction       trend_direction not null default 'stable',
  pct_change      decimal(6,2),                                    -- vs previous period

  source          text default 'google_trends',
  created_at      timestamptz not null default now(),

  unique (product_id, keyword, period_start)
);

create index svt_product_id_idx   on search_volume_trends(product_id);
create index svt_period_start_idx on search_volume_trends(period_start desc);
create index svt_keyword_idx      on search_volume_trends(keyword);


-- ============================================================
-- 7. ROI_EVENTS
-- ============================================================
create table roi_events (
  id                       uuid primary key default uuid_generate_v4(),
  pharmacy_id              uuid not null references pharmacies(id) on delete cascade,
  alert_id                 uuid references price_alerts(id) on delete set null,
  product_id               uuid not null references products(id) on delete cascade,
  user_id                  uuid not null references auth.users(id),

  -- Action taken
  action                   roi_action not null,
  old_price                decimal(10,2),                          -- EUR
  new_price                decimal(10,2),                          -- EUR

  -- Impact estimation
  monthly_units_sold       integer,                                -- pharmacy's estimate
  estimated_monthly_impact decimal(10,2),                         -- EUR, computed or entered
  notes                    text,

  created_at               timestamptz not null default now()
);

create index roi_pharmacy_id_idx  on roi_events(pharmacy_id);
create index roi_alert_id_idx     on roi_events(alert_id);
create index roi_product_id_idx   on roi_events(product_id);
create index roi_created_at_idx   on roi_events(pharmacy_id, created_at desc);


-- ============================================================
-- ROW LEVEL SECURITY
-- (defined after all tables so cross-table references work)
-- ============================================================

-- ─── pharmacies ───────────────────────────────────────────────────────────────
alter table pharmacies enable row level security;

-- Members of the pharmacy can read it; only owners/admins can update
create policy "pharmacy_members_select"
  on pharmacies for select using (
    exists (
      select 1 from pharmacy_users
      where pharmacy_id = pharmacies.id
        and user_id = auth.uid()
    )
  );

create policy "pharmacy_owners_update"
  on pharmacies for update using (
    exists (
      select 1 from pharmacy_users
      where pharmacy_id = pharmacies.id
        and user_id = auth.uid()
        and role in ('owner', 'admin')
    )
  );

create policy "admins_all_pharmacies"
  on pharmacies for all using (
    exists (
      select 1 from pharmacy_users
      where user_id = auth.uid() and role = 'owner'
        and pharmacy_id in (
          select id from pharmacies where plan = 'admin'   -- internal admin pharmacy
        )
    )
  );

-- ─── pharmacy_users ───────────────────────────────────────────────────────────
alter table pharmacy_users enable row level security;

-- A user can see their own memberships
create policy "pu_self_select"
  on pharmacy_users for select using (user_id = auth.uid());

-- Members of same pharmacy can see each other
create policy "pu_same_pharmacy_select"
  on pharmacy_users for select using (
    pharmacy_id in (
      select pharmacy_id from pharmacy_users where user_id = auth.uid()
    )
  );

-- Only owners/admins can insert/update/delete memberships
create policy "pu_owners_manage"
  on pharmacy_users for all using (
    exists (
      select 1 from pharmacy_users pu
      where pu.pharmacy_id = pharmacy_users.pharmacy_id
        and pu.user_id = auth.uid()
        and pu.role in ('owner', 'admin')
    )
  );

-- ─── products ─────────────────────────────────────────────────────────────────
alter table products enable row level security;

create policy "products_pharmacy_members"
  on products for all using (
    exists (
      select 1 from pharmacy_users
      where pharmacy_id = products.pharmacy_id
        and user_id = auth.uid()
    )
  );

-- ─── competitor_prices ────────────────────────────────────────────────────────
alter table competitor_prices enable row level security;

-- Read: members of the owning pharmacy
create policy "cp_pharmacy_members_select"
  on competitor_prices for select using (
    exists (
      select 1 from products p
      join pharmacy_users pu on pu.pharmacy_id = p.pharmacy_id
      where p.id = competitor_prices.product_id
        and pu.user_id = auth.uid()
    )
  );

-- Insert/update: service role only (scrapers run with service_role key)
create policy "cp_service_role_insert"
  on competitor_prices for insert with check (true);               -- enforced at API layer

-- ─── price_alerts ─────────────────────────────────────────────────────────────
alter table price_alerts enable row level security;

create policy "pa_pharmacy_members"
  on price_alerts for all using (
    exists (
      select 1 from pharmacy_users
      where pharmacy_id = price_alerts.pharmacy_id
        and user_id = auth.uid()
    )
  );

create policy "pa_service_role_insert"
  on price_alerts for insert with check (true);

-- ─── search_volume_trends ─────────────────────────────────────────────────────
alter table search_volume_trends enable row level security;

create policy "svt_pharmacy_members_select"
  on search_volume_trends for select using (
    exists (
      select 1 from products p
      join pharmacy_users pu on pu.pharmacy_id = p.pharmacy_id
      where p.id = search_volume_trends.product_id
        and pu.user_id = auth.uid()
    )
  );

create policy "svt_service_role_insert"
  on search_volume_trends for insert with check (true);

-- ─── roi_events ───────────────────────────────────────────────────────────────
alter table roi_events enable row level security;

create policy "roi_pharmacy_members"
  on roi_events for all using (
    exists (
      select 1 from pharmacy_users
      where pharmacy_id = roi_events.pharmacy_id
        and user_id = auth.uid()
    )
  );


-- ============================================================
-- TRIGGERS — updated_at
-- ============================================================
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger pharmacies_updated_at before update on pharmacies
  for each row execute procedure set_updated_at();

create trigger products_updated_at before update on products
  for each row execute procedure set_updated_at();


-- ============================================================
-- TRIGGER — auto-create pharmacy_user on first signup
-- (Called after the pharmacy row is created by the app)
-- ============================================================
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Profile row created by app after pharmacy is set up; nothing auto here.
  -- Stub kept for Supabase Auth hook compatibility.
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();


-- ============================================================
-- 8. SALES_DATA  (external sales ingestion: SAP, CSV, webhook)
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


-- ============================================================
-- VIEWS
-- ============================================================

-- Latest competitor price per product+competitor
create or replace view latest_competitor_prices as
select distinct on (product_id, competitor_name)
  id,
  product_id,
  competitor_name,
  competitor_url,
  price,
  shipping_cost,
  in_stock,
  scraped_at
from competitor_prices
order by product_id, competitor_name, scraped_at desc;

-- Cheapest live competitor per product
create or replace view cheapest_competitor_per_product as
select
  lcp.product_id,
  lcp.competitor_name,
  lcp.price                                           as competitor_price,
  lcp.shipping_cost,
  lcp.price + coalesce(lcp.shipping_cost, 0)          as total_competitor_price,
  lcp.in_stock,
  lcp.scraped_at,
  p.our_price,
  p.pharmacy_id,
  round(((p.our_price - lcp.price) / lcp.price) * 100, 2) as price_diff_pct
from (
  select distinct on (product_id)
    *
  from latest_competitor_prices
  where in_stock = true
  order by product_id, price asc
) lcp
join products p on p.id = lcp.product_id;

-- Dashboard summary per pharmacy
create or replace view pharmacy_dashboard_stats as
select
  ph.id                                                       as pharmacy_id,
  ph.name                                                     as pharmacy_name,
  count(distinct p.id)                                        as total_products,
  count(distinct p.id) filter (where p.is_active)             as active_products,
  count(distinct pa.id) filter (
    where pa.status = 'pending' and pa.created_at >= now() - interval '24 hours'
  )                                                           as alerts_today,
  count(distinct pa.id) filter (
    where pa.status = 'pending'
  )                                                           as unread_alerts,
  count(distinct pa.id) filter (
    where pa.severity = 'high' and pa.status = 'pending'
  )                                                           as high_severity_alerts,
  coalesce(sum(re.estimated_monthly_impact), 0)               as total_roi_eur,
  ph.subscription_status,
  ph.plan
from pharmacies ph
left join products p         on p.pharmacy_id  = ph.id
left join price_alerts pa    on pa.pharmacy_id = ph.id
left join roi_events re      on re.pharmacy_id = ph.id and re.created_at >= now() - interval '30 days'
group by ph.id, ph.name, ph.subscription_status, ph.plan;

-- Active alerts with product context (for the Alerts page)
create or replace view alerts_with_context as
select
  pa.id,
  pa.pharmacy_id,
  pa.type,
  pa.severity,
  pa.status,
  pa.title,
  pa.message,
  pa.recommended_action,
  pa.our_price,
  pa.competitor_price,
  pa.competitor_name,
  pa.price_diff,
  pa.price_diff_pct,
  pa.created_at,
  pa.sent_at,
  pa.read_at,
  p.name          as product_name,
  p.ean           as product_ean,
  p.brand         as product_brand,
  p.category      as product_category,
  p.image_url     as product_image_url,
  exists (
    select 1 from roi_events re
    where re.alert_id = pa.id
  )               as has_roi_event
from price_alerts pa
join products p on p.id = pa.product_id;
