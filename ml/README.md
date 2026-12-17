# PriceLoop V2 · From price alerts to price decisions

**PriceLoop V1 tells an independent pharmacy *when* a competitor moves a price. V2 adds the models that say *what to do about it*:** follow or hold, at which price, with what risk, and how much stock to order at that price.

> **TL;DR** (four notebooks, Dominick's OTC analgesics data, top 10 products, 93 stores)
> - **Most products don't pay back a price cut.** 7 of 10 analgesics are price-inelastic (fixed-effects log-log elasticities from −0.34 to −0.99; e.g. Advil 24 CT −1.27, 95% CI −1.62 to −0.92).
> - **When a competitor cuts 10%, the decision hinges on how many customers the pharmacy would lose by holding its price.** Holding stays better than V1's "follow" as long as the pharmacy loses less than **7–10%** of its volume on high-margin store brands, **20–28%** on 24–50 CT national brands and **60%** on the low-margin Advil 50 CT (median break-even volume loss, Monte Carlo, 8 products with a reliable elasticity). That turns an alert into a question a pharmacist can answer, and V1's 30-day ROI tracking can check. Without any lost customers, holding would earn +$10.52 gross profit per store per week (+24%) over V1, an upper bound only.
> - **The demand forecast beats V1's 13-week average on all 10 products:** LightGBM WAPE **48.1%** vs **54.9%** for V1 (best simple baseline 53.0%), on a held-out final year.
> - **Ordering at the forecast P90 instead of the average:** stock-out weeks fall from **28% to 5%**, and at equal stock, about a quarter fewer stock-out weeks than a safety stock built on V1's average.
>
> All numbers are measured or simulated on historical supermarket data, not in a pharmacy. PriceLoop was never launched commercially. [Limitations](#honest-limitations) below.

---

## Contents
1. [The problem](#the-problem)
2. [How V2 fits into PriceLoop: the 5-step flow](#how-v2-fits-into-priceloop-the-5-step-flow)
3. [Data](#data)
4. [01 · Can we learn price response from this data?](#01--can-we-learn-price-response-from-this-data)
5. [02 · Should the pharmacy follow a competitor's price cut?](#02--should-the-pharmacy-follow-a-competitors-price-cut)
6. [03 · Which price exactly, and how risky is it?](#03--which-price-exactly-and-how-risky-is-it)
7. [04 · How much should the pharmacy order at that price?](#04--how-much-should-the-pharmacy-order-at-that-price)
8. [What the pharmacist would see (design mock)](#what-the-pharmacist-would-see-design-mock)
9. [Honest limitations](#honest-limitations)
10. [Reproduce](#reproduce)
11. [Next steps (not built yet)](#next-steps-not-built-yet)

---

## The problem

PriceLoop started from a real situation. While working on Amazon France Vendor pricing at EA Pharma (Olyos Group, 2025), I watched Amazon reprice on its own and undercut our best retail clients, the parapharmacies. Independent pharmacies have no pricing team: when Amazon or Walmart drops a price on a painkiller, they either ignore it or match it, without knowing which one costs them more.

**PriceLoop V1** (Next.js + Supabase, developed with a student team in a product management course at UC Berkeley, Spring 2026) monitors competitor prices and sends a few prioritized alerts a day. Its decisions are **rules plus an LLM, not machine learning**: a weighted 0–100 alert score, five repricing strategies, a price floor of cost × 1.05, and stock rules (under 7 days of cover = imminent stock-out). By default, when a competitor cuts, V1 moves toward the competitor's price.

That default is the gap. Matching a cut is only a good idea if the lower price brings back enough volume to pay for the lost margin. V1 cannot know that. **V2 estimates it.**

## How V2 fits into PriceLoop: the 5-step flow

| Step | Question the pharmacist has | Answered by | Status |
|---|---|---|---|
| 1 | *Did a competitor just move?* | **V1** competitor monitoring and alert score | Built (V1) |
| 2 | *Should I follow or hold?* | **02** price elasticity per product | Notebook done |
| 3 | *Which price exactly, and how sure are we?* | **03** Monte Carlo margin simulation with guardrails | Notebook done |
| 4 | *How much should I order at that price?* | **04** demand forecast + quantile order level | Notebook done |
| 5 | *Did the decision pay off?* | **V1** 30-day ROI after each price change | Built (V1) |

The two models have separate jobs on purpose: **the elasticity model (02) chooses the price, the forecast model (04) sizes the stock at that price.** Notebook 04 shows why: the forecast model's implied price response is much weaker than the elasticities, so it would be a poor pricing tool.

## Data

**Dominick's Finer Foods, Analgesics category** (OTC painkillers): weekly units sold, shelf price, gross margin and promotion flags per store and product (UPC), 93 stores in the Chicago area, September 1989 to May 1997. After cleaning: 3,040,172 store-week rows, 638 products. The models use the **10 best-selling products** (288,940 store-weeks): Advil, Tylenol Extra Strength and Dominick's store brand (DOM).

Why this dataset: it is one of the few public datasets with **price, units and cost** on every row, for **OTC health products** with freely set prices. PriceLoop never had paying customers, so there is no real pharmacy sales data to use.

**Source and licence.** Data courtesy of the James M. Kilts Center for Marketing, University of Chicago Booth School of Business ([dataset page](https://www.chicagobooth.edu/research/kilts/research-data/dominicks)). It is free to download but licensed **for academic research only**. **The raw data is not redistributed in this repository**: `data/` is git-ignored and the scripts below rebuild it from the source. What is published: code, notebooks with their outputs, figures and aggregated results.

---

## 01 · Can we learn price response from this data?
[`notebooks/01_data_audit.ipynb`](notebooks/01_data_audit.ipynb)

**Business question.** Does the data contain what a pricing model needs: prices and units, a known cost (to optimize margin, not revenue), and enough price changes?

**Method.** Descriptive audit in pandas and DuckDB SQL: cleaning log, coverage, extreme values, price variation of the top products.

**Key results.**
- 7,339,217 raw rows → 3,040,172 kept. Weeks with no recorded price (4,201,483, all with zero sales) are dropped and documented. 404 rows with implausible margins (> 90%, most likely cost recording errors) are flagged and excluded from models, not deleted.
- Cost is known on **100%** of rows; only **8.5%** of rows are on promotion.
- The top 10 products have 111–192 distinct prices each and a coefficient of price variation of 6–22%, mostly from regular price changes rather than promotions. **Verdict: go.**

**PriceLoop implication.** This audit becomes a **data-readiness check per pharmacy**: enough weeks of sales, enough distinct prices, a plausible cost. Products whose price never moved stay on V1's rules.

## 02 · Should the pharmacy follow a competitor's price cut?
[`notebooks/02_price_elasticity.ipynb`](notebooks/02_price_elasticity.ipynb)

**Business question.** If the pharmacy lowers a price by 1%, by how many % do unit sales rise? If demand barely reacts, matching a competitor gives away margin for almost no extra sales.

**Method.** One log-log regression per product: `log(units) = β·log(price) + promo + store fixed effects + week fixed effects`. β is the price elasticity. Store effects remove permanent store differences, week effects remove seasonality and chain-wide shocks. Standard errors clustered by store.

**Key results.**

| Product | Elasticity β | 95% CI |
|---|---|---|
| Tylenol X/S Caplet 100 CT | −3.31 | −4.20 to −2.43 *(not reliable, see below)* |
| Advil 24 CT | −1.27 | −1.62 to −0.92 |
| Tylenol X/S Caplet 50 CT | −1.04 | −1.48 to −0.60 |
| Advil Caplet 24 CT | −0.99 | −1.27 to −0.70 |
| DOM E/S Non-Aspirin Caplet 50 CT | −0.83 | −1.10 to −0.57 |
| Advil 50 CT | −0.80 | −1.07 to −0.52 |
| DOM Coated Aspirin 100 CT | −0.56 | −0.82 to −0.29 |
| DOM Ibuprofen 50 CT | −0.55 | −0.72 to −0.38 |
| Tylenol X/S Caplet 24 CT | −0.46 | −0.92 to −0.00 |
| Tylenol X/S Gelcaps 24 CT | −0.34 | −0.81 to 0.13 *(CI includes 0)* |

- **7 of 10 products are inelastic** (β between 0 and −1): a price cut loses revenue.
- **Hypothesis rejected:** store brands (DOM) are *not* more price-sensitive than national brands; they are among the least elastic.
- **Uninformative:** for Tylenol X/S Gelcaps the interval includes 0, so no conclusion is possible.

![Price elasticity of the 10 products with 95% confidence intervals](reports/figures/02_elasticities_ci.png)

*Dot = elasticity, bar = 95% confidence interval. Right of the dashed line = inelastic. Grey = interval includes 0.*

**Stress tests.**
- **Robustness without week fixed effects:** only **3 of 10** estimates stay inside their 95% interval (Advil 24 CT −1.27 → −1.33, Advil Caplet 24 CT −0.99 → −0.89, DOM Ibuprofen −0.55 → −0.49). Without week effects, 7 of 10 products look more elastic (Tylenol X/S Caplet 50 CT −1.04 → −3.37), because chain-wide price cuts come with ads, displays and seasonal peaks that the model would credit to price. The main model keeps the week effects; the Tylenol estimates are fragile.
- **Where the identifying price variation comes from:** week effects absorb 72–95% of the price variance (Dominick's mostly reprices all stores at once), store effects 2–9%, the promo flag at most 0.6%. Elasticities are estimated from the remaining **2–24%**, mostly short-lived store-level deviations (a store repricing a few weeks before or after the others).
- **Tylenol X/S Caplet 100 CT (−3.31) is not explained by pack-size cannibalization.** Adding the prices of its 24 and 50 CT sibling packs leaves its elasticity unchanged (−3.40 → −3.53 on the same 25,042 store-weeks); their cross-price effects are small and not significant at 5% (+0.29, p = 0.22; +0.38, p = 0.057). The 24 and 50 CT do substitute for each other (+0.46 and +0.55, p < 0.02). Unexpectedly, a cheaper 100 CT goes with *higher* sales of the smaller packs (−1.51 and −1.18, p < 0.01), the opposite of cannibalization. Its estimate also moves to −1.98 without week effects and rests mostly (69%) on slow, year-long store price drifts. **Verdict: not reliable, keep V1's rule.** Notebook 03 therefore gives it no ML recommendation.

**PriceLoop implication.**

| Estimate | Recommendation when a competitor cuts |
|---|---|
| Inelastic | **Hold the price.** |
| Elastic, reliable | **Responding can pay off**, sized on margin in 03. |
| CI too wide or includes 0 | **No ML recommendation**, keep V1's rule. |

## 03 · Which price exactly, and how risky is it?
[`notebooks/03_price_simulation.ipynb`](notebooks/03_price_simulation.ipynb)

**Business question.** A competitor cuts its price by 10%. Which price maximizes the pharmacy's expected gross profit, given that the elasticity is only known approximately? How confident can the pharmacist be?

**Method.** Constant-elasticity demand `units(p) = units_now × (p / p_now)^β`. β is drawn 10,000 times from the 02 confidence interval; for every candidate price (1-cent steps) we compute weekly gross profit per store and take the price with the highest expected profit. **Guardrails as product rules:** never below cost × 1.05 (V1's floor), never below the competitor, no price increase on the day a competitor cuts. Without them, the unconstrained optimum is absurd (Advil 24 CT at $12.43, +211%; infinite prices for inelastic products).

**Key results.**
- **The key output is the break-even volume loss**: the share of volume the pharmacy can lose to the competitor before following would have been better (median across draws). **7–10%** for DOM store brands (65–66% margin), **20–28%** for 24–50 CT national brands, **60%** for the low-margin Advil 50 CT. It is driven by margin far more than by elasticity, and the P10–P90 ranges are only a few points wide.
- **With no customers lost to the competitor, hold beats follow on all 8 reliable products, in 100% of the 10,000 draws.** This follows mechanically from that assumption and the inelastic estimates, which is why it is not the headline. Two products fail the reliability gate and keep V1's rule: Tylenol X/S Gelcaps (CI includes 0) and Tylenol X/S Caplet 100 CT (estimate not robust, see 02).
- Under the same assumption, expected gain vs V1's price: **+$0.49 to +$2.62 per store per week** per product. The biggest gains are on low-margin packs (Advil 50 CT, 16% margin: following cuts weekly profit from $4.39 to $1.77), not on elastic products.
- **Simulated comparison, 8 products, one store:** $55.13 vs $44.61 gross profit per week with V1's rule, **+$10.52 (+24%)**, about $547 per year. **Upper bound:** it assumes no customer leaves for the cheaper competitor.

![Expected weekly profit per candidate price, from full follow to hold](reports/figures/03_profit_by_price.png)

*Expected weekly gross profit per store (line) and P10–P90 band, from following the cut fully (left) to holding (right). Every curve rises toward "hold".*

**PriceLoop implication.** Default to "hold" on inelastic or moderately elastic products; show the break-even volume loss next to each alert; and re-rank alert urgency: the urgent case is not the biggest price gap but **a competitor cut on a high-margin product**, where losing about 1 customer in 10 flips the decision. Products under a 20% break-even are flagged "watch volume" (an assumption to calibrate with V1's 30-day ROI data).

## 04 · How much should the pharmacy order at that price?
[`notebooks/04_demand_forecast.ipynb`](notebooks/04_demand_forecast.ipynb)

**Business question.** At the chosen price, how many units will each store sell next week, and how many should it have on the shelf? V1 today uses a 13-week average of sales (`avg_daily_sales` in the recommendations engine, computed over the last 90 days).

**Method.** Full store × product × week panel including zero-sales weeks (311,467 rows, 7.2% zeros). LightGBM with a Poisson objective on lags, moving averages, planned price and promo, and calendar; quantile models for P80 / P90 order levels. **Time split:** train to May 1995, validate one year, test on the final year (May 1996 to May 1997), never seen in training or tuning. Baselines include V1's 13-week average.

**Key results.**

| Forecast (test year, store × product × week) | WAPE | RMSE |
|---|---|---|
| Seasonal naive (same week last year) | 75.5% | 6.82 |
| 13-week average (= V1) | 54.9% | 5.91 |
| 52-week average (best baseline) | 53.0% | 5.82 |
| **LightGBM** | **48.1%** | **5.35** |
| *Noise floor (pure Poisson, rough)* | *≈ 37%* | |

- LightGBM beats V1's average on **all 10 products** and the 52-week average on 8 of 10. The gain is largest on **promo weeks** (WAPE 63.3% → 50.5%), because the model knows the planned price; an average of past sales cannot.
- Store-level weekly counts are small (about 5 units), so a large part of the error is irreducible noise. The gain is real but modest.
- **Ordering replay over the test year** (order-up-to policy, next-day delivery assumed):

| Order level | Fill rate | Stock-out weeks | Days of cover |
|---|---|---|---|
| V1 13-week average | 76.1% | 28.2% | 5.1 |
| V1 average + its own P90 error margin | 89.7% | 7.3% | 9.9 |
| LightGBM P90 | 93.7% | 5.4% | 9.7 |

- At about the same stock as V1's average plus a safety margin, LightGBM P90 cuts stock-out weeks from 7.3% to 5.4%, i.e. **$110 less gross profit lost per store per year** on these 10 products ($188 vs $298). Small amounts, 10 products in one store; not extrapolated to a full catalog.

![Service level vs stock held, per ordering policy](reports/figures/04_service_vs_stock.png)

*Each point is one ordering policy: up and to the left is better (more demand served with less stock).*

**PriceLoop implication.** Every price alert can carry an order quantity ("hold at $X, expect N units, order up to M"); "imminent stock-out" becomes "stock below the P90 forecast until the next delivery" instead of a fixed 7 days; the service level (80% / 90%) becomes a pharmacy setting. The pitch is not "ML forecasts better" but **"for the same money in stock, fewer customers leave without their product."**

---

## What the pharmacist would see (design mock)

> **Design mock, not a shipped feature.** The figures come from notebooks 03 and 04 (Dominick's data, average store); ~19% is the cautious (P10) break-even volume loss for Advil 24 CT, as in notebook 03's recommendation table. Nothing below is wired into the PriceLoop app yet.

```
┌───────────────────────────────────────────────────────────────┐
│ Competitor price cut · Advil 24 CT                            │
│ Competitor: $3.59 (−10%)      Your price: $3.99               │
├───────────────────────────────────────────────────────────────┤
│ Recommendation: hold your price at $3.99.                     │
│ Matching only pays off if you'd lose more than ~19% of your   │
│ Advil 24 CT volume to the competitor. Below that, holding     │
│ protects your margin: +$1.65 gross profit / week if no sales  │
│ are lost (P10–P90 $1.49–$1.81).                               │
│                                                               │
│ ⚠ Watch volume: PriceLoop will track your sales over the      │
│   next 30 days.                                               │
│                                                               │
│ Stock: expect ~6 units next week · order up to 10 (90% cover) │
└───────────────────────────────────────────────────────────────┘
```

## Honest limitations

- **Supermarket data, not pharmacy data.** Dominick's is a Chicago supermarket chain, 1989–1997. **What transfers is the method; every number must be re-estimated on each pharmacy's own `sales_data` and `price_history`.**
- **Simulated comparisons are upper bounds.** The +24% vs V1 is a model output under a 10% competitor cut with no customers lost to the competitor, not a measured result. The break-even analysis is the honest way to show that risk.
- **No competitor prices in the data.** We measure response to the store's own price, not customers lost to Amazon. In production, V1's competitor price feed would allow a cross-price elasticity.
- **Endogeneity.** Prices were set by the retailer, not randomized, so elasticities may be biased. Finding 7 of 10 products inelastic, where a profit-maximizing retailer would raise prices, is a warning sign; it is one reason for the guardrails.
- **Specification sensitivity.** Only 3 of 10 elasticities stay inside their confidence interval when week fixed effects are removed, and they are identified from 2–24% of the price variance. The direction (most products inelastic) is more solid than the exact values.
- **Sales ≠ demand.** Weeks without a recorded price are dropped, and stock-out weeks hide true demand, so stock-outs are underestimated for every policy alike.
- **Single scenario and split.** One competitor cut size (10%), one test year, one forecast horizon (next week). A rolling back-test would give ranges.
- **Licence.** Academic research only; raw data is not redistributed.
- **PriceLoop was never launched commercially**, and **V1 is a rules + LLM engine, not ML.** V2 is so far a set of notebooks, not a production feature.

## Reproduce

Requires Python ≥ 3.10. The data is downloaded from the Kilts Center website.

```bash
cd ml
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

python scripts/download_data.py    # Dominick's Analgesics sales + product files -> data/raw/
python scripts/build_dataset.py    # cleaned table -> data/processed/analgesics_weekly.parquet
pytest                             # unit tests on a small hand-made table
jupyter lab notebooks/             # run 01 → 04 in order
```

Notebooks 03 and 04 use a fixed seed (42). Each notebook writes its figures to `reports/figures/` and its outputs to `data/processed/` (`price_recommendations_top10.csv`, `order_forecast_top10.csv`).

<details>
<summary>Cleaning rules</summary>

Definitions follow the Kilts Center manual and codebook (`src/priceloop_ml/dominicks.py`):

| Column | Definition |
|---|---|
| `unit_price` | `PRICE / QTY` (PRICE is the price of a bundle of QTY units, e.g. 2 for $5) |
| `units` | `MOVE`, units sold |
| `revenue` | `PRICE × MOVE / QTY` |
| `unit_cost` | `unit_price × (1 − PROFIT/100)` (PROFIT = gross margin %). Left empty when PROFIT is outside (−100, 100) |
| `promo_type` | `SALE` code: B = bonus buy, C = coupon, S = price reduction |
| `week_start` | Week 1 starts Thursday 14 Sept 1989 |
| `exclude_from_model` | True when the row is flagged as an extreme value (see below) |

Rows are dropped (never imputed) when `OK = 0`, price ≤ 0, bundle qty ≤ 0, units missing or negative, or duplicated. Every run writes `data/processed/cleaning_log.csv` with the number of rows removed by each rule and the number of rows flagged.

**Zero-sale weeks.** Every row with PRICE ≤ 0 also has MOVE = 0: the price was not recorded (most likely not on the shelf), so "nobody bought it" and "not available" cannot be separated. These rows are dropped; elasticities describe demand **conditional on the product being sold that week**. Notebook 04 rebuilds zero-sales weeks for forecasting.

**Extreme values are flagged, not dropped.** Unit price below $0.10 (`flag_low_price`) or gross margin above 90% (`flag_high_margin`) set `exclude_from_model`; `modeling_rows()` removes them before any model.
</details>

<details>
<summary>Folder layout</summary>

```
ml/
├── pyproject.toml          dependencies (pandas, statsmodels, lightgbm, duckdb, ...)
├── scripts/                download_data.py, build_dataset.py
├── src/priceloop_ml/       reusable code (paths, download, Dominick's loading/cleaning)
├── notebooks/              01_data_audit → 04_demand_forecast
├── reports/figures/        published figures
├── tests/
└── data/                   raw/ and processed/, git-ignored
```
</details>

## Next steps (not built yet)

- **Per-pharmacy pipeline:** run the 01 readiness check, then re-estimate elasticities and retrain the forecast on each pharmacy's `sales_data` joined to `price_history` (`sales_data` has no price column today).
- **App integration:** write results to dedicated Supabase tables (`price_elasticity`, `ml_price_recommendations`, `ml_order_forecasts`), separate from V1's `recommendations` table, and show them on the alert screen.
- **Close the loop:** use V1's 30-day ROI after each "hold" to measure the volume actually lost, which estimates the competitor effect and calibrates the 20% "watch volume" threshold.
- **Model improvements:** cross-price elasticity once competitor prices are available, monotone price constraints in LightGBM, rolling back-tests.

## Citation

> Dominick's Finer Foods data, James M. Kilts Center for Marketing, University of Chicago Booth School of Business.
