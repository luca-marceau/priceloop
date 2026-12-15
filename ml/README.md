# PriceLoop V2 · Machine learning

> **Status: work in progress.** This folder currently contains the data pipeline only.
> No model has been trained yet and no result is reported here until it exists.

PriceLoop V1 is a rules-based pricing engine (weighted scoring + LLM for edge cases).
V2 extends it with machine learning, in three steps:

1. **Price elasticity**: log-log regression with fixed effects, reported with confidence intervals.
2. **Margin-maximising price**: Monte Carlo simulation of demand and margin over candidate prices,
   under constraints (price floor = unit cost × 1.05, competitor prices).
3. **Demand forecasting**: LightGBM compared against a seasonal baseline (MAPE / RMSE).

Each model gets an exploration notebook, a quantified evaluation and a plain-language business explanation.

## Data

The models are built on the **Dominick's Finer Foods** dataset, *Analgesics* category
(OTC painkillers: weekly units sold, shelf price, gross margin and promotion flags per store and UPC,
Chicago area, 1989–1997).

**Source and licence.** Data courtesy of the James M. Kilts Center for Marketing,
University of Chicago Booth School of Business
([dataset page](https://www.chicagobooth.edu/research/kilts/research-data/dominicks)).
The data is free to download but licensed **for academic research only**.

**The raw data is never committed to this repository.** `data/raw/` and `data/processed/` are git-ignored.
Anyone can rebuild everything with the download script below. What *is* published:
code, notebooks with their outputs, and aggregated model outputs (e.g. elasticities per product).

Any simulated data added later will be clearly labelled as simulated.

## Setup

```bash
cd ml
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

python scripts/download_data.py    # wana.zip (sales) + upcana.zip (products) -> data/raw/
python scripts/build_dataset.py    # cleaned table -> data/processed/analgesics_weekly.parquet
pytest                             # unit tests on a small hand-made table
jupyter lab notebooks/
```

## Cleaning rules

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

Rows are dropped (never imputed) when `OK = 0`, price ≤ 0, bundle qty ≤ 0, units missing or negative,
or duplicated. Every run writes `data/processed/cleaning_log.csv` with the number of rows removed
by each rule and the number of rows flagged.

**Known limitation: zero-sale weeks.** In the Analgesics file, every row with PRICE ≤ 0 also has
MOVE = 0. The price was not recorded (the product was most likely not on the shelf), so these weeks
cannot separate "nobody bought it" from "it was not available". They are dropped, which means the
cleaned table only contains weeks where the product sold at least one unit. All elasticity and
demand estimates are therefore **conditional on the product being sold that week**.

**Extreme values are flagged, not dropped.** Rows with a unit price below $0.10 (`flag_low_price`)
or a gross margin above 90% (`flag_high_margin`) stay in the table for the audit, but
`exclude_from_model` is set and `modeling_rows()` removes them before any model. The thresholds are
constants at the top of `dominicks.py`. Their counts appear in the cleaning log.

## Layout

```
ml/
├── pyproject.toml          dependencies (pandas, scikit-learn, statsmodels, lightgbm)
├── scripts/                download_data.py, build_dataset.py
├── src/priceloop_ml/       reusable code (paths, download, Dominick's loading/cleaning)
├── notebooks/              01_data_audit.ipynb, then one notebook per model
├── reports/                aggregated outputs and figures that can be published
├── tests/
└── data/                   raw/ and processed/, git-ignored
```

## Citation

> Dominick's Finer Foods data, James M. Kilts Center for Marketing, University of Chicago Booth School of Business.
