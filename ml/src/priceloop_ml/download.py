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


# Analgesics category ("ana"): weekly movement by store x UPC + product list.
SOURCES: dict[str, Source] = {
    "wana": Source("wana", f"{BASE}/movement-files/wana.zip",
                   "Analgesics weekly movement (store x UPC x week)"),
    "upcana": Source("upcana", f"{BASE}/upc-files/upcana.zip",
                     "Analgesics UPC list (product descriptions, sizes)"),
}

USER_AGENT = "priceloop-ml-downloader/0.1 (academic research)"


def _download(url: str, dest: Path, timeout: int = 120) -> None:
    tmp = dest.with_suffix(dest.suffix + ".part")
    with requests.get(url, stream=True, timeout=timeout,
                      headers={"User-Agent": USER_AGENT}) as r:
        r.raise_for_status()
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(chunk_size=1 << 20):
                f.write(chunk)
    if not zipfile.is_zipfile(tmp):
        tmp.unlink(missing_ok=True)
        raise RuntimeError(
            f"{url} did not return a zip file. The Kilts Center may have moved "
            "the file: check https://www.chicagobooth.edu/research/kilts/research-data/dominicks"
        )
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
        zip_path = raw_dir / f"{src.name}.zip"
        if force or not zip_path.exists():
            print(f"Downloading {src.description} ...")
            _download(src.url, zip_path)
        else:
            print(f"{zip_path.name} already present, skipping download")
        files = _safe_extract(zip_path, raw_dir)
        print(f"  -> {', '.join(p.name for p in files)}")
        out.extend(files)
    return out
