"""Download the Dominick's Analgesics files into ml/data/raw/ (git-ignored).

Usage (from ml/):  python scripts/download_data.py [--force]
"""
import argparse

from priceloop_ml.download import SOURCES, fetch

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--force", action="store_true", help="re-download even if present")
    p.add_argument("--only", choices=list(SOURCES), nargs="+", help="subset of files")
    args = p.parse_args()
    fetch(args.only, force=args.force)
    print("Done. Reminder: academic licence, do not commit data/raw/.")
