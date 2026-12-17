# PriceLoop

**Competitor price monitoring and repricing for independent pharmacies (OTC / parapharmacy).**
PriceLoop watches Amazon and Walmart prices on a pharmacy's catalog and sends a few prioritized alerts a day, so the pharmacist knows when a competitor's move threatens a margin.

> Built as a student project (UC Berkeley, Product Management, Spring 2026) from a problem I saw in Amazon Vendor pricing. **Never launched commercially.**

## V2 · Machine learning: from *when* to *what to do*

V1 says **when** a competitor moves. V2 adds the models that say **what to do about it**: follow or hold (price elasticity), which price and with what risk (Monte Carlo margin simulation), and how much to order at that price (LightGBM demand forecast). Built and evaluated on public OTC analgesics data (Dominick's, Kilts Center for Marketing, Chicago Booth).

- 7 of 10 best-selling analgesics are price-inelastic: matching a competitor's cut mostly gives away margin.
- Simulated on a 10% competitor cut, holding the price stays better than V1's "follow" as long as the pharmacy loses less than 7–10% of its volume on high-margin store brands, 20–28% on most national brands and 60% on the low-margin Advil 50 CT (break-even volume loss, 8 reliably estimated products).
- The forecast cuts error vs V1's 13-week average (WAPE 48.1% vs 54.9%) and stock-out weeks at equal stock.

**→ Full case study, results and limitations: [`ml/README.md`](ml/README.md)**

V2 is currently a set of notebooks; it is not yet wired into the app.

## V1 · The app

- **Monitoring:** competitor prices scraped (Oxylabs) with LLM-based price extraction (Claude API).
- **Alert scoring (rules):** 0–100 score from five weighted signals: price gap, margin erosion, price velocity, competitive density, freshness.
- **Repricing (rules + LLM):** five strategies, stock-aware rules (overstock, imminent stock-out), price floor = cost × 1.05, LLM for complex cases with a deterministic fallback.
- **Measurement:** ROI over the 30 days after each price change.
- **Integrations:** CSV import, SAP Business One (sales read, price write-back).

V1 is a rules + LLM engine, not a machine-learning product.

**Stack:** Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Recharts · Supabase (PostgreSQL, Auth, row-level security) · Stripe · Resend · Vercel.

## Known limitations

- **Prototype, not production-ready.** V1 was built as a student project and never launched commercially.
- **Security TODOs before any production use:** the sales ingestion API (`/api/integrations/sales`) currently authenticates with the `pharmacy_id` instead of a per-pharmacy secret API key, and SAP Business One credentials are stored unencrypted in the `pharmacies` table. Both are to be replaced (hashed API keys, Supabase Vault) before any production use.

## Getting started (app)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Copy `.env.example` to `.env.local` and fill in the Supabase and API keys (`.env.local` is not committed).

For the ML part, see [`ml/README.md`](ml/README.md#reproduce).
