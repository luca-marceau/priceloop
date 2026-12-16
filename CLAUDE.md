# PRICELOOP

## What is this project?
PriceLoop is a B2B SaaS that monitors competitor prices (Amazon, Walmart) for independent US pharmacies and sends them 3-5 prioritized daily alerts to protect their margins on OTC / health & beauty products. Products are matched by ASIN / UPC.

- Student project (UC Berkeley, Product Management, Spring 2026), born from Amazon Vendor pricing work. **Never launched commercially.**
- **V1 = rules + LLM, not machine learning**: weighted 0–100 alert score, five repricing strategies, price floor = cost × 1.05, stock rules, LLM for complex cases with a deterministic fallback.
- **V2 = ML module in `ml/`** (see below). Not wired into the app yet.

## Tech Stack
- Frontend: Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Recharts, next-intl
- Backend: Next.js API Routes, Supabase (PostgreSQL + Auth + RLS), Stripe, Resend
- Scraping: Oxylabs (Amazon + Walmart), price extraction with the Claude API
- Integrations: CSV import, SAP Business One (sales read, price write-back)
- Hosting: Vercel

## App Pages
Auth, onboarding, dashboard, products, catalogue, veille (competitor monitoring), comparateur, alerts, actions (repricing), performance (30-day ROI), settings, admin (Luca only).

## Coding Conventions
- TypeScript strict mode
- Server components by default, 'use client' only when needed
- Tailwind for styling, shadcn/ui for components
- English code/comments. UI text goes through next-intl: `messages/en-US.json` (target market) and `messages/fr.json`; never hard-code UI strings
- Currency follows the locale: USD for `en-US`, EUR for `fr`. Format with `formatCurrency` from `@/lib/locale-config`
- All monetary values stored as DECIMAL(10,2)

## V2 ML
ML code lives in `ml/` (Python), separate from the Next.js app. Case study, results and limitations: `ml/README.md`.

### Goal
Move from rule-based alerts to data-driven price decisions:
- **Price elasticity**: how demand reacts to a price change, per product (fixed-effects log-log regression).
- **Monte Carlo price simulation**: simulate uncertain demand for each candidate price and recommend the price that **maximizes expected gross profit**, under guardrails (floor = cost × 1.05).
- **Demand forecast**: weekly units (LightGBM vs simple baselines) and a quantile order level for stock.
- The elasticity model chooses the price; the forecast model sizes the stock at that price.

### Data
- Dominick's Finer Foods, Analgesics category (Kilts Center for Marketing, Chicago Booth). **Licensed for academic research only: never commit or redistribute the raw data**; cite the Kilts Center.
- Historical US supermarket data, not pharmacy data: say so wherever results are shown.
- The Kilts site is not reachable from cloud sessions: `download_data.py` must run on Luca's Mac.

### `ml/` layout
```
ml/
├── notebooks/        # 01_data_audit, 02_price_elasticity, 03_price_simulation, 04_demand_forecast
├── src/priceloop_ml/ # reusable Python package imported by notebooks and scripts
├── scripts/          # download_data.py, build_dataset.py
├── tests/            # pytest on small hand-made tables
├── reports/figures/  # figures written by the notebooks
├── data/             # local data, git-ignored (raw + processed)
├── pyproject.toml
└── README.md         # case study, results, limitations, how to reproduce
```

### Python stack
- pandas, scikit-learn, statsmodels, LightGBM, DuckDB (add dependencies only when justified, in `pyproject.toml`).
- Dedicated virtual env in `ml/.venv/` (git-ignored); never install packages globally.
- Keep ML code out of the Next.js app: integration (own Supabase tables or a small API) is a separate step. Do not write ML outputs into the V1 `recommendations` table (it is wiped on regeneration).

### Rules
1. **Every model has an exploration notebook and a quantified evaluation** (metrics on a held-out set, compared to a simple baseline).
2. **No simulated data without saying so**: any synthetic or simulated data is clearly labeled (file name, column or notebook header, and in any result that depends on it).
3. **Never present a result that was not obtained**: no invented or assumed metric, margin gain or chart; if it was not run, say "not evaluated".
4. Public deliverables (notebooks, README, code comments) are in English.
