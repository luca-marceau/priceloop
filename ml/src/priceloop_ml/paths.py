"""Project paths, resolved relative to the ml/ folder."""
from pathlib import Path

ML_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = ML_ROOT / "data"
RAW_DIR = DATA_DIR / "raw"          # downloaded files, git-ignored (academic licence)
PROCESSED_DIR = DATA_DIR / "processed"  # cleaned tables, git-ignored too
REPORTS_DIR = ML_ROOT / "reports"   # aggregated outputs that may be published
