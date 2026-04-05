---
name: supabase-table
description: Create a new Supabase database table with SQL migration, TypeScript types, and CRUD helper functions. Use when the user says "nouvelle table", "new table", "crée la table", "add table", or "ajoute une table".
---

# Supabase Table — PriceLoop

## What to Do

1. **Generate SQL migration** for the new table
   - Use snake_case for table and column names
   - Always include: `id uuid DEFAULT gen_random_uuid() PRIMARY KEY`, `created_at timestamptz DEFAULT now()`, `updated_at timestamptz DEFAULT now()`
   - Add Row Level Security (RLS) policies
   - Add foreign keys where relevant
   - Add indexes for frequently queried columns

2. **Create/update TypeScript types** in `lib/types/database.ts`
   - Add interface matching the table columns
   - Add Insert and Update types

3. **Create CRUD helper functions** in `lib/supabase/[table-name].ts`
   - getAll, getById, create, update, delete
   - Use Supabase server client

4. **Show the user** the SQL to run in Supabase dashboard (SQL Editor)

## Conventions
- Table names: plural, snake_case (e.g., `competitor_prices`)
- Always enable RLS
- Default policy: users can only access their own data (via `auth.uid()`)
- Use `references` for foreign keys with `on delete cascade` where appropriate
- Timestamps always as `timestamptz`

## Example

For "nouvelle table price_alerts":

### SQL Migration
```sql
create table public.price_alerts (
  id uuid default gen_random_uuid() primary key,
  pharmacy_id uuid references public.pharmacies(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete cascade not null,
  competitor_id uuid references public.competitors(id) on delete cascade not null,
  alert_type text check (alert_type in ('price_drop', 'price_increase', 'undercut')) not null,
  competitor_price numeric(10,2) not null,
  your_price numeric(10,2) not null,
  difference numeric(10,2) not null,
  is_read boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.price_alerts enable row level security;

create policy "Users can view own pharmacy alerts"
  on public.price_alerts for select
  using (pharmacy_id in (
    select id from public.pharmacies where user_id = auth.uid()
  ));

create index idx_price_alerts_pharmacy on public.price_alerts(pharmacy_id);
create index idx_price_alerts_created on public.price_alerts(created_at desc);
```

### TypeScript Types
```typescript
export interface PriceAlert {
  id: string
  pharmacy_id: string
  product_id: string
  competitor_id: string
  alert_type: "price_drop" | "price_increase" | "undercut"
  competitor_price: number
  your_price: number
  difference: number
  is_read: boolean
  created_at: string
  updated_at: string
}

export type PriceAlertInsert = Omit<PriceAlert, "id" | "created_at" | "updated_at">
export type PriceAlertUpdate = Partial<PriceAlertInsert>
```

### CRUD Helpers
```typescript
import { createClient } from "@/lib/supabase/server"

export async function getPriceAlerts(pharmacyId: string) {
  const supabase = await createClient()
  return supabase
    .from("price_alerts")
    .select("*, products(*), competitors(*)")
    .eq("pharmacy_id", pharmacyId)
    .order("created_at", { ascending: false })
}

export async function markAlertRead(alertId: string) {
  const supabase = await createClient()
  return supabase
    .from("price_alerts")
    .update({ is_read: true })
    .eq("id", alertId)
    .select()
    .single()
}
```
