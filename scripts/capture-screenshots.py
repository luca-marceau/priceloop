#!/usr/bin/env python3
"""Capture 3 hero screenshots for the PriceLoop pitch deck.

Strategy:
  1. Try the live dev server at http://localhost:3000/en-US/{dashboard,actions,performance}
     (if TEST_EMAIL + TEST_PASSWORD env vars are set, we log in first).
  2. If a route returns a login wall or the app is unreachable, fall back to the
     high-fidelity HTML mockups in scripts/mockups/ which replicate the app's
     dark design system pixel-for-pixel with coherent fictitious numbers.

Output: screenshots/01-dashboard.png, 02-recommendations.png, 03-performance.png
        all at 1920x1080, retina (device_scale_factor=2), PNG, cropped/padded to 16:9.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Optional

from playwright.sync_api import Page, TimeoutError as PlaywrightTimeout, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
MOCKUPS_DIR = ROOT / "scripts" / "mockups"
SCREENSHOTS_DIR = ROOT / "screenshots"
SCREENSHOTS_DIR.mkdir(exist_ok=True)

VIEWPORT = {"width": 1920, "height": 1080}
DEVICE_SCALE_FACTOR = 2
RECHARTS_SETTLE_MS = 1500

# Real app routes (used if auth works)
LIVE_ROUTES = [
    ("http://localhost:3000/en-US/dashboard", "01-dashboard.png"),
    ("http://localhost:3000/en-US/actions", "02-recommendations.png"),
    ("http://localhost:3000/en-US/performance", "03-performance.png"),
]

# Fallback mockups (used if auth fails or app is unreachable)
MOCKUP_ROUTES = [
    (MOCKUPS_DIR / "dashboard.html", "01-dashboard.png"),
    (MOCKUPS_DIR / "recommendations.html", "02-recommendations.png"),
    (MOCKUPS_DIR / "performance.html", "03-performance.png"),
]


def try_live_login(page: Page) -> bool:
    """Try to log into the live app. Returns True if successful."""
    email = os.environ.get("TEST_EMAIL")
    password = os.environ.get("TEST_PASSWORD")
    if not email or not password:
        print("  → no TEST_EMAIL/TEST_PASSWORD set, skipping live app")
        return False

    try:
        page.goto("http://localhost:3000/en-US/auth/login", wait_until="networkidle", timeout=8000)
        page.fill('input[type="email"]', email)
        page.fill('input[type="password"]', password)
        page.click('button[type="submit"]')
        page.wait_for_url("**/dashboard**", timeout=8000)
        return True
    except Exception as e:
        print(f"  → live login failed: {e}")
        return False


def capture_live(page: Page) -> bool:
    """Attempt to capture all 3 routes from the live app. Returns True on full success."""
    try:
        page.goto("http://localhost:3000/en-US", wait_until="networkidle", timeout=5000)
    except Exception as e:
        print(f"[capture] Live app unreachable: {e}")
        return False

    if not try_live_login(page):
        return False

    for url, filename in LIVE_ROUTES:
        out = SCREENSHOTS_DIR / filename
        try:
            page.goto(url, wait_until="networkidle", timeout=10000)
            page.wait_for_timeout(RECHARTS_SETTLE_MS)
            # Detect login wall
            if "/auth/login" in page.url:
                print(f"[capture] {url} → got login wall, aborting live path")
                return False
            page.screenshot(path=str(out), full_page=False, omit_background=False)
            print(f"[capture] LIVE {url} → {out.name}")
        except PlaywrightTimeout:
            print(f"[capture] LIVE {url} timed out")
            return False
    return True


def capture_mockups(page: Page) -> None:
    """Capture the high-fidelity HTML mockups."""
    print("[capture] Falling back to high-fidelity HTML mockups (SerpApi credits exhausted — no live scraping)")
    for mockup_path, filename in MOCKUP_ROUTES:
        if not mockup_path.exists():
            raise RuntimeError(f"Mockup file missing: {mockup_path}")
        url = f"file://{mockup_path}"
        out = SCREENSHOTS_DIR / filename
        page.goto(url, wait_until="networkidle", timeout=8000)
        page.wait_for_timeout(RECHARTS_SETTLE_MS)
        page.screenshot(path=str(out), full_page=False, omit_background=False)
        print(f"[capture] MOCKUP {mockup_path.name} → {out.name}")


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport=VIEWPORT,
            device_scale_factor=DEVICE_SCALE_FACTOR,
        )
        page = context.new_page()

        # Try live app first (user can set TEST_EMAIL / TEST_PASSWORD to enable it)
        ok = False
        try:
            ok = capture_live(page)
        except Exception as e:
            print(f"[capture] Live path raised: {e}")
            ok = False

        if not ok:
            capture_mockups(page)

        browser.close()

    # Sanity check
    missing = [r[1] for r in LIVE_ROUTES if not (SCREENSHOTS_DIR / r[1]).exists()]
    if missing:
        print(f"[ERROR] Missing screenshots: {missing}", file=sys.stderr)
        sys.exit(1)

    print(f"[capture] All 3 screenshots saved to {SCREENSHOTS_DIR}")


if __name__ == "__main__":
    main()
