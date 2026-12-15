"""Load and clean the Dominick's Analgesics files.

Definitions follow the Kilts Center manual and codebook:
- One movement row = one UPC in one store for one week.
- PRICE is the shelf price for a bundle of QTY units (e.g. 2 for $5 -> PRICE=5, QTY=2),
  so the unit price is PRICE / QTY and dollar sales are PRICE * MOVE / QTY.
- MOVE is the number of units sold.
- PROFIT is the gross margin in percent of price, so unit cost = unit_price * (1 - PROFIT/100).
- SALE flags a promotion: B = bonus buy, C = coupon, S = simple price reduction.
- OK = 0 marks data the manual says is unreliable; those rows are dropped.
- WEEK 1 starts on 14 September 1989 (weeks run Thursday to Wednesday).
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from .paths import PROCESSED_DIR, RAW_DIR

WEEK1_START = pd.Timestamp("1989-09-14")

# Extreme values are flagged, not dropped: they stay in the table for audit,
# and `exclude_from_model` marks them out of every model.
MIN_PLAUSIBLE_UNIT_PRICE = 0.10   # $ per unit
MAX_PLAUSIBLE_MARGIN_PCT = 90.0   # gross margin, % of price
SALE_CODES = {"B": "bonus_buy", "C": "coupon", "S": "price_reduction"}


def _read_csv(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, encoding="latin-1", low_memory=False)
    df.columns = [c.strip().lower() for c in df.columns]
    return df


def load_movement(path: Path = RAW_DIR / "wana.csv") -> pd.DataFrame:
    """Raw weekly movement file, with lower-case column names."""
    df = _read_csv(path)
    required = {"store", "upc", "week", "move", "qty", "price", "profit", "ok"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"{path.name} is missing columns: {sorted(missing)}")
    return df


def load_upc(path: Path = RAW_DIR / "upcana.csv") -> pd.DataFrame:
    """Product list: UPC, description, size, case pack, item number."""
    df = _read_csv(path)
    for col in ("descrip", "size"):
        if col in df.columns:
            df[col] = df[col].astype("string").str.strip()
    return df


def week_to_date(week: pd.Series) -> pd.Series:
    """Start date (Thursday) of a Dominick's week number."""
    return WEEK1_START + pd.to_timedelta((week.astype(int) - 1) * 7, unit="D")


def clean_movement(raw: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Return (clean rows, log of rows dropped or flagged by each rule).

    Rows are dropped, not imputed: the log keeps the cleaning auditable.

    Rows with PRICE <= 0 are dropped. In the Analgesics file all of them have
    MOVE = 0: the price was not recorded (product likely not on shelf), so those
    weeks cannot tell zero demand apart from no availability. Consequence: every
    model is conditional on the product being sold that week.
    """
    df = raw.copy()
    steps = []

    def drop(mask: pd.Series, reason: str) -> None:
        nonlocal df
        steps.append({"rule": reason, "rows_dropped": int(mask.sum())})
        df = df.loc[~mask]

    steps.append({"rule": "raw rows", "rows_dropped": 0, "rows_left": len(df)})
    drop(df["ok"] != 1, "OK flag = 0 (unreliable per manual)")
    drop(df["price"].isna() | (df["price"] <= 0), "price missing or <= 0")
    drop(df["qty"].isna() | (df["qty"] <= 0), "bundle qty missing or <= 0")
    drop(df["move"].isna() | (df["move"] < 0), "units sold missing or negative")
    dup = df.duplicated(["store", "upc", "week"], keep="first")
    drop(dup, "duplicate store x UPC x week")

    df = df.assign(
        unit_price=lambda d: d["price"] / d["qty"],
        units=lambda d: d["move"].astype(int),
    )
    df["revenue"] = df["price"] * df["move"] / df["qty"]
    # Margin outside (-100%, 100%) cannot be a real gross margin: cost unknown.
    valid_margin = df["profit"].between(-100, 100, inclusive="neither")
    df["margin_pct"] = df["profit"].where(valid_margin)
    df["unit_cost"] = df["unit_price"] * (1 - df["margin_pct"] / 100)
    df["gross_profit"] = (df["unit_price"] - df["unit_cost"]) * df["units"]

    sale = df["sale"] if "sale" in df.columns else pd.Series(pd.NA, index=df.index)
    sale = sale.astype("string").str.strip().str.upper()
    df["promo_type"] = sale.map(SALE_CODES).fillna("none")
    df["on_promo"] = df["promo_type"] != "none"
    df["week_start"] = week_to_date(df["week"])

    df["flag_low_price"] = df["unit_price"] < MIN_PLAUSIBLE_UNIT_PRICE
    df["flag_high_margin"] = df["margin_pct"] > MAX_PLAUSIBLE_MARGIN_PCT
    df["exclude_from_model"] = df["flag_low_price"] | df["flag_high_margin"]

    cols = ["store", "upc", "week", "week_start", "units", "unit_price", "qty",
            "price", "revenue", "margin_pct", "unit_cost", "gross_profit",
            "promo_type", "on_promo",
            "flag_low_price", "flag_high_margin", "exclude_from_model"]
    clean = df[cols].sort_values(["upc", "store", "week"]).reset_index(drop=True)

    log = pd.DataFrame(steps)
    log["rows_left"] = len(raw) - log["rows_dropped"].cumsum()
    flags = pd.DataFrame([
        {"rule": f"flag: unit price < ${MIN_PLAUSIBLE_UNIT_PRICE:.2f} (kept, excluded from models)",
         "rows_flagged": int(clean["flag_low_price"].sum())},
        {"rule": f"flag: gross margin > {MAX_PLAUSIBLE_MARGIN_PCT:.0f}% (kept, excluded from models)",
         "rows_flagged": int(clean["flag_high_margin"].sum())},
        {"rule": "flag: any of the above (exclude_from_model)",
         "rows_flagged": int(clean["exclude_from_model"].sum())},
    ])
    flags["rows_dropped"] = 0
    flags["rows_left"] = len(clean)
    log = pd.concat([log, flags], ignore_index=True)
    return clean, log


def modeling_rows(df: pd.DataFrame) -> pd.DataFrame:
    """Rows usable by the models: drops the flagged extreme values."""
    return df.loc[~df["exclude_from_model"]]


def build_dataset(raw_dir: Path = RAW_DIR, out_dir: Path = PROCESSED_DIR) -> pd.DataFrame:
    """Clean movement, join product descriptions, save to parquet."""
    clean, log = clean_movement(load_movement(raw_dir / "wana.csv"))
    upc = load_upc(raw_dir / "upcana.csv")
    keep = [c for c in ("upc", "descrip", "size", "com_code") if c in upc.columns]
    df = clean.merge(upc[keep].drop_duplicates("upc"), on="upc", how="left")

    out_dir.mkdir(parents=True, exist_ok=True)
    df.to_parquet(out_dir / "analgesics_weekly.parquet", index=False)
    log.to_csv(out_dir / "cleaning_log.csv", index=False)
    return df


def summarize(df: pd.DataFrame) -> pd.Series:
    """Headline facts about the cleaned table, computed (never typed by hand)."""
    return pd.Series({
        "rows": len(df),
        "stores": df["store"].nunique(),
        "upcs": df["upc"].nunique(),
        "first_week": df["week_start"].min().date(),
        "last_week": df["week_start"].max().date(),
        "share_rows_on_promo": round(df["on_promo"].mean(), 3),
        "share_rows_with_cost": round(df["unit_cost"].notna().mean(), 3),
        "rows_flagged_low_price": int(df["flag_low_price"].sum()),
        "rows_flagged_high_margin": int(df["flag_high_margin"].sum()),
        "rows_excluded_from_model": int(df["exclude_from_model"].sum()),
        "median_unit_price": round(float(np.median(df["unit_price"])), 2),
    })
