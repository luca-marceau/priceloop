-- ============================================================
-- price_history — Log every our_price change for analysis
-- ============================================================

create table price_history (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references products(id) on delete cascade,
  pharmacy_id  uuid not null references pharmacies(id) on delete cascade,
  old_price    decimal(10,2) not null,
  new_price    decimal(10,2) not null,
  reason       text,
  alert_id     uuid references price_alerts(id) on delete set null,
  user_id      uuid references auth.users(id),
  created_at   timestamptz not null default now()
);

create index ph_product_id_idx   on price_history(product_id);
create index ph_pharmacy_id_idx  on price_history(pharmacy_id);
create index ph_created_at_idx   on price_history(pharmacy_id, created_at desc);

-- RLS
alter table price_history enable row level security;

create policy "ph_pharmacy_members"
  on price_history for all using (
    exists (
      select 1 from pharmacy_users
      where pharmacy_id = price_history.pharmacy_id
        and user_id = auth.uid()
    )
  );

create policy "ph_service_role_insert"
  on price_history for insert with check (true);
