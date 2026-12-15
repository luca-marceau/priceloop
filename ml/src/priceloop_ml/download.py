"""Download the Dominick's Finer Foods files (Kilts Center, Chicago Booth).

The data is free to download but licensed for academic research only:
files land in data/raw/, which git ignores. Never commit or republish them.
"""
from __future__ import annotations

import shutil
import zipfile
from dataclasses import dataclass
from pathlib import Path

import requests

from .paths import RAW_DIR

BASE = (
    "https://www.chicagobooth.edu/research/kilts/research-data/-/media/"
    "enterprise/centers/kilts/datasets/dominicks-dataset"
)


@dataclass(frozen=True)
class Source:
    name: str
    url: str
    description: str
    filename: str          # file saved in data/raw/ (the archive, or the CSV itself)
    zipped: bool = True    # False when the URL serves the CSV directly


# Analgesics category ("ana"): weekly movement by store x UPC + product list.
# The Kilts Center publishes CSV versions of both files (the original files are
# SAS 6 .SD2, which pandas cannot read). The CSV adds PRICE_HEX / PROFIT_HEX
# columns, which the loader ignores.
SOURCES: dict[str, Source] = {
    "wana": Source("wana", f"{BASE}/movement_csv-files/wana_csv.zip",
                   "Analgesics weekly movement (store x UPC x week), CSV",
                   filename="wana_csv.zip"),
    "upcana": Source("upcana", f"{BASE}/upc_csv-files/upcana.csv",
                     "Analgesics UPC list (product descriptions, sizes), CSV",
                     filename="upcana.csv", zipped=False),
}

USER_AGENT = "priceloop-ml-downloader/0.1 (academic research)"


def _download(url: str, dest: Path, timeout: int = 120, zipped: bool = True) -> None:
    tmp = dest.with_suffix(dest.suffix + ".part")
    with requests.get(url, stream=True, timeout=timeout,
                      headers={"User-Agent": USER_AGENT}) as r:
        r.raise_for_status()
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(chunk_size=1 << 20):
                f.write(chunk)
    moved = (
        "The Kilts Center may have moved the file: check "
        "https://www.chicagobooth.edu/research/kilts/research-data/dominicks"
    )
    if zipped and not zipfile.is_zipfile(tmp):
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"{url} did not return a zip file. {moved}")
    if not zipped:
        with open(tmp, "rb") as f:
            head = f.read(512).lstrip().lower()
        if head.startswith((b"<!doctype", b"<html")) or zipfile.is_zipfile(tmp):
            tmp.unlink(missing_ok=True)
            raise RuntimeError(f"{url} did not return a CSV file. {moved}")
    tmp.replace(dest)


def _safe_extract(zip_path: Path, out_dir: Path) -> list[Path]:
    """Extract only regular files, flattened into out_dir (no path traversal)."""
    extracted = []
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            name = Path(info.filename).name
            if not name or name.startswith("."):
                continue
            target = out_dir / name
            with zf.open(info) as src, open(target, "wb") as dst:
                shutil.copyfileobj(src, dst)
            extracted.append(target)
    return extracted


def fetch(names: list[str] | None = None, raw_dir: Path = RAW_DIR,
          force: bool = False) -> list[Path]:
    """Download and unzip the requested sources. Skips files already present."""
    raw_dir.mkdir(parents=True, exist_ok=True)
    out: list[Path] = []
    for key in names or list(SOURCES):
        src = SOURCES[key]
        path = raw_dir / src.filename
        if force or not path.exists():
            print(f"Downloading {src.description} ...")
            _download(src.url, path, zipped=src.zipped)
        else:
            print(f"{path.name} already present, skipping download")
        files = _safe_extract(path, raw_dir) if src.zipped else [path]
        print(f"  -> {', '.join(p.name for p in files)}")
        out.extend(files)
    return out
