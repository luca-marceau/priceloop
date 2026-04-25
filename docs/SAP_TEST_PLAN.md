# SAP End-to-End Test Plan

Purpose: validate the full chain **SAP sync → scraping → recommendations → repricing → SAP write-back** on a real SAP Business One instance with multiple products.

## Prerequisites

1. **SAP Business One Service Layer** accessible over HTTPS, port 50000 typically.
   - Options to get one fast:
     - SAP Partner Portal demo (free with partner account): `SBODemoUS`, `SBODemoFR`
     - Docker image `sapbusinessone/b1-sandbox` (community, unofficial)
     - Your pilot client's sandbox environment
   - A **dedicated read+write user** named `priceloop_rw` with at least these permissions:
     - Items: Read + Write (for PATCH)
     - Sales Orders / Invoices: Read
     - Purchase Invoices: Read
     - Credit Notes: Read
     - Special Prices: Read

2. **.env.local** — ensure these are set:
   ```
   SERPAPI_API_KEY=...            # already set
   ANTHROPIC_API_KEY=sk-ant-...   # required for Claude fallback + suggestPriceAI
   RESEND_API_KEY=re_...          # required for email alerts
   CRON_SECRET=<random>           # protects the cron
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```
   If your SAP sandbox uses a self-signed cert, also set temporarily:
   ```
   NODE_TLS_REJECT_UNAUTHORIZED=0
   ```

3. **Dev server running**: `npm run dev` (port 3000).

4. **A PriceLoop test user** with `onboarding_completed=false` so you land on the SAP step.

---

## Step 1 — Connect SAP via the onboarding flow

1. Sign in → you should land on `/onboarding`
2. Click the **SAP Business One** card
3. Click "Got it, continue" on the scope/security panel
4. Skim the service-user guide, click "My user is ready"
5. Enter credentials:
   - Host: `https://your-sap:50000`
   - Company DB: `SBODemoUS` (or your DB)
   - Username: `priceloop_rw`
   - Password: *as configured*
6. Click **Test connection**
   - ✅ Expected: green "Connection OK"
   - ❌ If cert rejected: set `NODE_TLS_REJECT_UNAUTHORIZED=0` and retry
   - ❌ If 401: double-check Service Layer user permissions
7. Click **Connect my SAP** → credentials stored, onboarding marks SAP as connected

**Verify in Supabase:**
```sql
select sap_connected, sap_host, sap_company_db, sap_last_sync_at
from pharmacies
where id = (select pharmacy_id from pharmacy_users where user_id = auth.uid());
```

---

## Step 2 — Trigger a full sync

```bash
# From the PriceLoop dev console or via curl with your session cookie
curl -X POST http://localhost:3000/api/integrations/sap/sync \
  -H "Cookie: sb-...-auth-token=..."
```

Expected response (example):
```json
{
  "success": true,
  "products":       { "synced": 50, "skipped": 0 },
  "sales":          { "synced": 243, "skipped": 0 },
  "purchases":      { "synced": 18,  "skipped": 0 },
  "creditNotes":    { "synced": 2,   "skipped": 0 },
  "specialPrices":  { "synced": 15,  "skipped": 0 },
  "recommendations": { "count": 12, "errors": 0 }
}
```

**Verify the critical fix: cost_price is now populated.**
```sql
select count(*) filter (where cost_price is not null) as with_cost,
       count(*) filter (where cost_price is null)     as without_cost,
       count(*) as total
from products where pharmacy_id = '<your-id>';
```
- ✅ Expected: `with_cost > 0` (depends on your SAP's valuation method)
- ❌ If `with_cost = 0`: your SAP version doesn't expose `AvgStdPrice`/`ItemCost`/`LastPurchasePrice` via OData. Switch valuation method or populate via PurchaseInvoices.

**Verify other tables:**
```sql
select count(*), source from sales_data     where pharmacy_id = '<id>' group by source;  -- expect source='sap'
select count(*) from supplier_purchases     where pharmacy_id = '<id>';
select count(*) from credit_notes           where pharmacy_id = '<id>';
select count(*) from supplier_special_prices where pharmacy_id = '<id>';
```

---

## Step 3 — Watch the post-sync scraping fire automatically

Open the dev terminal tail. Within ~5 seconds of the sync response, you should see:
```
[sap/sync] Initial scrape of 20 products (market: fr)
[serpapi] Fetching prices for "Doliprane 1000mg" ...
[serpapi] 3 reliable prices for EAN 3400930000014
...
[sap/sync] Initial scrape complete
```

**Verify competitor_prices filled:**
```sql
select count(*) from competitor_prices
where product_id in (select id from products where pharmacy_id = '<id>');
```
- ✅ Expected: several dozen rows within ~2 minutes of sync

---

## Step 4 — Verify the reco engine on real SAP data

Navigate to `/en-US/actions` (or `/fr/actions`). You should see:
- **Alerts** of all 5 types where applicable (price_drop, margin_threat, etc.)
- **Price suggestions** that now use the REAL `cost_price` to enforce margin floor
- **Reasoning** that references actual competitors found by SerpApi

Dig deeper:
```sql
select type, severity, count(*) from price_alerts
where pharmacy_id = '<id>' group by type, severity order by count desc;
```

---

## Step 5 — Test SAP write-back end-to-end

1. On `/actions`, pick an alert with a low-risk suggestion (e.g. `align` strategy, margin ≥ 20%)
2. Click **Apply**
3. Observe the UI:
   - ✅ Green "Price updated" banner
   - ✅ Small emerald "Synced to SAP ✓" badge underneath (**this is new**)
   - ❌ If you see amber "SAP write-back failed · local price updated · retry from settings", check logs

**Verify in Supabase:**
```sql
select old_price, new_price, reason from price_history
where product_id = '<id>' order by created_at desc limit 1;
-- Expected reason: 'repricing_align_sap_synced'
```

**Verify in SAP Business One directly:**
- Open SAP B1 → Inventory → Item Master Data → select the item
- Go to the Item Prices tab
- ✅ Expected: the price list row (typically "Sale Price" / PriceList=1) now shows the new value
- The change is audited in SAP's standard change log with user `priceloop_rw`

---

## What works in this pipeline TODAY (after the A-option fixes)

| Stage | Status | Notes |
|---|---|---|
| SAP login | ✅ Real | Service Layer, session cookie, auto-retry 401 |
| Product sync (name, ean, price, stock, **cost**) | ✅ Real | `cost` now imported from AvgStdPrice/ItemCost/LastPurchasePrice |
| Sales sync | ✅ Real | Last 90d invoices |
| Purchases, credit notes, special prices | ✅ Real | |
| Post-sync auto-scrape | ✅ Real | Fire-and-forget, 20 products in parallel batches of 5 |
| SerpApi FR scraping | ✅ Real | Key is configured |
| Claude fallback scraping | ⚠️ Depends | Only if `ANTHROPIC_API_KEY` set |
| US Oxylabs scraping | ⚠️ Depends | Only if Oxylabs creds set |
| Alert scoring (5 types) | ✅ Real | Deterministic, margin-aware when cost_price populated |
| Recommendations generation | ✅ Real | 5 categories |
| **SAP write-back on apply** | ✅ **NEW** | `SapB1Client.updateItemPrice()` + non-fatal fallback |
| Email alerts | ⚠️ Depends | Only if `RESEND_API_KEY` set |

## Known limitations

1. **`min_price` still null** — our "absolute floor" comes from `cost_price * 1.05` unless the user manually sets `min_price`. SAP doesn't expose a per-item floor price.
2. **Writeback is idempotent but not transactional** — if SAP accepts the PATCH but the response is lost (network glitch), we log "failed" locally even though SAP committed the change. Retry-safe because we PATCH the same price.
3. **Currency mismatch not detected** — if your SAP price list is in USD and pharmacy is EU, we blindly write the number. Add a currency check before writing.
4. **No rollback** — if the SAP write succeeds but Supabase was already updated, and the user changes their mind, there's no "undo" button yet.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `SAP login failed (401)` | Wrong creds or user lacks Service Layer access | Recheck user permissions in SAP |
| `Cannot reach SAP server` | TLS rejected | Set `NODE_TLS_REJECT_UNAUTHORIZED=0` (dev only) |
| `products synced: 0` | Filter `Valid eq 'tYES'` excludes all items | Remove the filter temporarily to test |
| `cost_price` all null after sync | B1 version doesn't expose cost via OData | Test with `/b1s/v1/Items('X')?$select=AvgStdPrice,ItemCost,LastPurchasePrice` directly |
| "SAP write-back failed" | Item is frozen / permissions / price list locked | Unfreeze item or grant Items write perm to `priceloop_rw` |
| Scrape returns 0 prices | SerpApi credits exhausted | Recharge or rely on cached data |
