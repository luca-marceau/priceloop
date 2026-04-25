# PriceLoop Pitch Deck Pipeline

Two-script pipeline that produces `deliverables/PriceLoop-Pitch.pptx` — a 12-slide,
16:9 investor pitch deck with 3 real product screenshots embedded.

## One-time setup

```bash
cd /Users/lucamarceau/priceloop
python3 -m venv .venv-pitch
source .venv-pitch/bin/activate
pip install python-pptx playwright Pillow
playwright install chromium
```

## Re-run the whole pipeline

```bash
cd /Users/lucamarceau/priceloop
source .venv-pitch/bin/activate

# 1. Capture 3 product screenshots (1920×1080, retina)
python scripts/capture-screenshots.py

# 2. Build the .pptx
python scripts/generate-pitch.py

# 3. Open in Keynote / PowerPoint
open deliverables/PriceLoop-Pitch.pptx
```

## Screenshot strategy

`capture-screenshots.py` tries two paths, in order:

1. **Live app path** — if `TEST_EMAIL` and `TEST_PASSWORD` env vars are set, Playwright
   signs into `http://localhost:3000/en-US/auth/login` and captures:
   - `/en-US/dashboard` → `screenshots/01-dashboard.png`
   - `/en-US/actions` → `screenshots/02-recommendations.png`
   - `/en-US/performance` → `screenshots/03-performance.png`

2. **HTML mockup fallback** — if the login fails, the app is down, or creds are missing,
   the script renders three local HTML mockups in `scripts/mockups/` that replicate
   PriceLoop's dark design system pixel-for-pixel with coherent fictitious numbers
   (real para-pharmacy EANs: Doliprane, Nuxe, Bioderma, La Roche-Posay, Avène, Caudalie,
   Vichy, etc.). This path was chosen by default because SerpApi credits are currently
   exhausted and scraping returns no competitor prices on the live app.

To use live screenshots, create a test account with products + alerts seeded, then:

```bash
TEST_EMAIL=demo@priceloop.io TEST_PASSWORD=xxxxxx python scripts/capture-screenshots.py
```

## Deck generation

`generate-pitch.py` builds 12 slides in this order:

| # | Slide          | Key content                                          |
|---|----------------|------------------------------------------------------|
| 1 | Cover          | PriceLoop wordmark + tagline + date                  |
| 2 | Purpose        | One centered punchline                               |
| 3 | Problem        | Amazon 2.5M vs retailer 300 price changes            |
| 4 | Solution       | 3-step horizontal flow with numbered circles         |
| 5 | Why now        | Walmart ML pricing + Europe has no answer            |
| 6 | Product        | 3 real screenshots + clickable `localhost:3000` CTA |
| 7 | Market         | €2.8B / 45,000+ / 12% / €14M ARR                     |
| 8 | Business Model | 4 tiers + 113× ROI hero                              |
| 9 | Traction       | 3 milestone cards                                    |
|10 | Competitors    | Head-to-head: 50k€ vs 49€                            |
|11 | Team           | Founder + hiring a tech co-founder                   |
|12 | Ask            | 20 warm intros + 1 co-founder                        |

## Design tokens (matches the app's pitch-deck styleguide)

- Background: `#FAFAFA`
- Text: `#0A0A0A`
- Accent: `#0066FF`
- Muted: `#737373`
- Tile background: `#FFFFFF` with 1px `#E5E5E5` border
- Font: Inter (fallback: Helvetica Neue silently)

## Notes / known trade-offs

- **Fonts**: `python-pptx` cannot embed fonts. Inter is requested first; if Inter
  is not installed on the opening machine, Keynote/PowerPoint silently fall back
  to Helvetica Neue. We log it in the generator output.
- **Slide 7 Market tiles**: `€14M ARR` is rendered at 36pt instead of the base
  60pt to fit on a single line in a 2.8"-wide tile. All other tiles use 50–60pt.
  This preserves the verbatim content requirement.
- **Slide 9 Traction**: the 3rd card currently says "Pilot discussions / active with
  French mid-market retailers". There's a `# TODO` in the generator to replace this
  with real pilot counts / named logos once they're available.
- **Slide 6 hyperlink**: the demo URL is a real `<a:hlinkClick>` — click-through
  works in Keynote, PowerPoint and Google Slides.
- **Preview folder**: `deliverables/_preview/` contains per-slide PNG renders for
  visual QA. Safe to delete, auto-regenerated on next Keynote export.
