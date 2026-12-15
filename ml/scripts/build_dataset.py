"""Clean the raw Dominick's files into ml/data/processed/analgesics_weekly.parquet.

Usage (from ml/):  python scripts/build_dataset.py
"""
from priceloop_ml.dominicks import build_dataset, summarize
from priceloop_ml.paths import PROCESSED_DIR

if __name__ == "__main__":
    df = build_dataset()
    print(summarize(df).to_string())
    print(f"\nCleaning log: {PROCESSED_DIR / 'cleaning_log.csv'}")
