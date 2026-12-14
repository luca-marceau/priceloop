"""Tests on a tiny hand-made table (not real Dominick's data)."""
import zipfile

import pandas as pd
import pytest

from priceloop_ml import download
from priceloop_ml.dominicks import build_dataset, clean_movement, week_to_date


def raw_rows() -> pd.DataFrame:
    return pd.DataFrame({
        "store": [2, 2, 2, 2, 2, 5, 5],
        "upc":   [111, 111, 111, 111, 111, 222, 222],
        "week":  [1, 2, 3, 4, 4, 1, 2],
        "move":  [10, 4, 0, 7, 7, 3, 5],
        "qty":   [1, 2, 1, 1, 1, 1, 1],
        "price": [3.0, 5.0, 2.5, 0.0, 0.0, 4.0, 4.0],
        "sale":  [None, "B", None, None, None, "s", None],
        "profit": [25.0, 20.0, 30.0, 25.0, 25.0, 150.0, 40.0],
        "ok":    [1, 1, 1, 1, 1, 1, 0],
    })


def test_clean_rules_and_derived_columns():
    clean, log = clean_movement(raw_rows())
    # price 0 (2 rows) and OK=0 (1 row) dropped
    assert len(clean) == 4
    assert log["rows_left"].iloc[-1] == 4
    r = clean.query("upc == 111 and week == 2").iloc[0]
    assert r.unit_price == pytest.approx(2.5)       # 2 for $5
    assert r.revenue == pytest.approx(10.0)         # 5 * 4 / 2
    assert r.unit_cost == pytest.approx(2.0)        # 2.5 * (1 - 0.20)
    assert r.promo_type == "bonus_buy" and r.on_promo
    # zero sales kept: it is information for demand models
    assert (clean["units"] == 0).sum() == 1
    # impossible margin -> unknown cost, lower-case sale code still parsed
    r2 = clean.query("upc == 222").iloc[0]
    assert pd.isna(r2.unit_cost) and r2.promo_type == "price_reduction"


def test_week_dates():
    d = week_to_date(pd.Series([1, 2]))
    assert list(d.dt.strftime("%Y-%m-%d")) == ["1989-09-14", "1989-09-21"]
    assert d.iloc[0].day_name() == "Thursday"


def test_build_dataset_joins_upc(tmp_path):
    raw = tmp_path / "raw"
    raw.mkdir()
    df = raw_rows()
    df.columns = [c.upper() for c in df.columns]   # real files use upper case
    df.to_csv(raw / "wana.csv", index=False)
    pd.DataFrame({"COM_CODE": [1, 1], "UPC": [111, 222],
                  "DESCRIP": ["TYLENOL X ", "ADVIL"], "SIZE": ["50 CT", "24 CT"],
                  "CASE": [12, 12], "NITEM": [1, 2]}).to_csv(raw / "upcana.csv", index=False)
    out = build_dataset(raw, tmp_path / "processed")
    assert out["descrip"].notna().all()
    assert (tmp_path / "processed" / "analgesics_weekly.parquet").exists()


def test_safe_extract_flattens_paths(tmp_path):
    zpath = tmp_path / "x.zip"
    with zipfile.ZipFile(zpath, "w") as zf:
        zf.writestr("../evil.csv", "a")
        zf.writestr("sub/wana.csv", "b")
    out = tmp_path / "out"
    out.mkdir()
    files = download._safe_extract(zpath, out)
    assert sorted(p.name for p in files) == ["evil.csv", "wana.csv"]
    assert all(p.parent == out for p in files)
