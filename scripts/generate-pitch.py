#!/usr/bin/env python3
"""Generate the PriceLoop investor pitch deck (12 slides, 16:9) as .pptx.

Run AFTER capture-screenshots.py so the 3 PNGs exist in screenshots/.

Output: deliverables/PriceLoop-Pitch.pptx
"""

from __future__ import annotations

import datetime
import sys
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt, Emu

ROOT = Path(__file__).resolve().parent.parent
SCREENSHOTS = ROOT / "screenshots"
DELIVERABLES = ROOT / "deliverables"
DELIVERABLES.mkdir(exist_ok=True)
OUTPUT = DELIVERABLES / "PriceLoop-Pitch.pptx"

# ── Design tokens ────────────────────────────────────────────────────────────
BG = RGBColor(0xFA, 0xFA, 0xFA)
TEXT = RGBColor(0x0A, 0x0A, 0x0A)
ACCENT = RGBColor(0x00, 0x66, 0xFF)
MUTED = RGBColor(0x73, 0x73, 0x73)
TILE_BG = RGBColor(0xFF, 0xFF, 0xFF)
TILE_BORDER = RGBColor(0xE5, 0xE5, 0xE5)
COMPETITOR_BG = RGBColor(0xF0, 0xF0, 0xF0)

# Font — fall back to Helvetica Neue (silent) if Inter not installed
FONT_PRIMARY = "Inter"
FONT_FALLBACK = "Helvetica Neue"


def set_slide_bg(slide, color: RGBColor) -> None:
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_text(
    slide,
    x: float, y: float, w: float, h: float,
    text: str,
    *,
    size_pt: int,
    color: RGBColor = TEXT,
    bold: bool = False,
    align: str = "left",
    font: str = FONT_PRIMARY,
    line_spacing: float | None = None,
    anchor: str = "top",
):
    """Add a text box at position (in inches) with consistent styling."""
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    tf.vertical_anchor = {
        "top": MSO_ANCHOR.TOP,
        "middle": MSO_ANCHOR.MIDDLE,
        "bottom": MSO_ANCHOR.BOTTOM,
    }.get(anchor, MSO_ANCHOR.TOP)

    p = tf.paragraphs[0]
    p.alignment = {
        "left": PP_ALIGN.LEFT,
        "center": PP_ALIGN.CENTER,
        "right": PP_ALIGN.RIGHT,
    }.get(align, PP_ALIGN.LEFT)
    if line_spacing is not None:
        p.line_spacing = line_spacing

    run = p.add_run()
    run.text = text
    run.font.name = font
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb, run


def add_wordmark(slide) -> None:
    """PriceLoop wordmark, top-left, muted small caps. Applied to every slide except cover."""
    tb = slide.shapes.add_textbox(Inches(0.8), Inches(0.35), Inches(2.5), Inches(0.3))
    tf = tb.text_frame
    tf.margin_left = 0; tf.margin_top = 0; tf.margin_right = 0; tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    r = p.add_run()
    r.text = "PRICELOOP"
    r.font.name = FONT_PRIMARY
    r.font.size = Pt(10)
    r.font.bold = True
    r.font.color.rgb = MUTED
    r.font.underline = False


def add_page_number(slide, n: int) -> None:
    add_text(
        slide, x=12.0, y=7.0, w=0.8, h=0.3,
        text=str(n), size_pt=10, color=MUTED, align="right",
    )


def add_rect(slide, x: float, y: float, w: float, h: float,
             fill: RGBColor | None = None, line: RGBColor | None = None,
             line_width_pt: float = 1.0, radius: bool = False):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    shp.shadow.inherit = False
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line
        shp.line.width = Pt(line_width_pt)
    # Remove default shadow
    try:
        from pptx.oxml.ns import qn
        sp = shp._element
        spPr = sp.find(qn("p:spPr"))
        if spPr is not None:
            effectLst = spPr.find(qn("a:effectLst"))
            if effectLst is None:
                from lxml import etree
                effectLst = etree.SubElement(spPr, qn("a:effectLst"))
    except Exception:
        pass
    if radius:
        # Make rounded corners subtle
        try:
            shp.adjustments[0] = 0.08
        except Exception:
            pass
    return shp


# ── Individual slides ────────────────────────────────────────────────────────

def slide_cover(prs: Presentation) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])  # blank
    set_slide_bg(slide, BG)

    # Wordmark centered (huge)
    w = 7.0; h = 1.3
    x = (prs.slide_width / Emu(914400) - w) / 2  # center
    y = 2.9
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.margin_left = 0; tf.margin_right = 0; tf.margin_top = 0; tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r1 = p.add_run(); r1.text = "Price"
    r1.font.name = FONT_PRIMARY; r1.font.size = Pt(72); r1.font.bold = True
    r1.font.color.rgb = ACCENT
    r2 = p.add_run(); r2.text = "Loop"
    r2.font.name = FONT_PRIMARY; r2.font.size = Pt(72); r2.font.bold = True
    r2.font.color.rgb = TEXT

    # Tagline
    add_text(
        slide, x=2.0, y=4.3, w=9.33, h=0.5,
        text="AI pricing for physical retail.",
        size_pt=24, color=MUTED, align="center",
    )

    # Bottom-left: founder
    add_text(
        slide, x=0.8, y=6.9, w=4.0, h=0.3,
        text="Luca — Founder",
        size_pt=14, color=TEXT, align="left",
    )
    # Bottom-right: date
    today = datetime.date.today().strftime("%B %d, %Y")
    add_text(
        slide, x=8.5, y=6.9, w=4.0, h=0.3,
        text=today,
        size_pt=14, color=MUTED, align="right",
    )


def slide_purpose(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    # Title
    add_text(
        slide, x=0.8, y=0.6, w=11.7, h=0.8,
        text="Purpose", size_pt=48, bold=True, color=TEXT,
    )

    # Big centered punchline
    add_text(
        slide, x=1.5, y=2.8, w=10.3, h=2.2,
        text="Give every physical retailer the pricing weapon Amazon has had for 20 years.",
        size_pt=44, bold=True, color=TEXT, align="center",
        line_spacing=1.15, anchor="middle",
    )


def slide_problem(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(
        slide, x=0.8, y=0.6, w=11.7, h=0.8,
        text="The €2M leak", size_pt=48, bold=True, color=TEXT,
    )

    # Two columns
    col_y = 2.0
    # Left
    add_text(slide, x=0.8, y=col_y, w=5.9, h=0.4, text="Amazon", size_pt=14, color=MUTED, align="center")
    add_text(slide, x=0.8, y=col_y + 0.5, w=5.9, h=1.7,
             text="2.5M", size_pt=110, bold=True, color=ACCENT, align="center")
    add_text(slide, x=0.8, y=col_y + 2.4, w=5.9, h=0.4,
             text="price changes / day", size_pt=16, color=MUTED, align="center")

    # Right
    add_text(slide, x=6.6, y=col_y, w=5.9, h=0.4,
             text="A 500-store European retailer", size_pt=14, color=MUTED, align="center")
    add_text(slide, x=6.6, y=col_y + 0.5, w=5.9, h=1.7,
             text="300", size_pt=110, bold=True, color=TEXT, align="center")
    add_text(slide, x=6.6, y=col_y + 2.4, w=5.9, h=0.4,
             text="price changes / week", size_pt=16, color=MUTED, align="center")

    # Bottom punchline
    add_text(
        slide, x=1.2, y=5.7, w=10.9, h=1.5,
        text="Result: 3–5% of revenue vaporized every year. €2M gone for a €50M retailer — and no one sees it leave.",
        size_pt=20, color=TEXT, align="center", line_spacing=1.35,
    )


def slide_solution(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Solution", size_pt=48, bold=True, color=TEXT)

    # 3 steps horizontally
    steps = [
        ("1", "Connect your catalogue in 10 minutes"),
        ("2", "Get AI pricing recommendations in 10 more"),
        ("3", "Push them to the shelf label with one click"),
    ]
    step_w = 3.5
    gap_w = 0.5
    total_w = 3 * step_w + 2 * gap_w
    start_x = (13.333 - total_w) / 2
    top_y = 2.7
    circle_d = 0.9

    for i, (num, desc) in enumerate(steps):
        x = start_x + i * (step_w + gap_w)

        # Circle
        cx = x + step_w / 2 - circle_d / 2
        circ = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(cx), Inches(top_y), Inches(circle_d), Inches(circle_d))
        circ.fill.solid(); circ.fill.fore_color.rgb = ACCENT
        circ.line.fill.background()
        ctf = circ.text_frame
        ctf.margin_left = 0; ctf.margin_right = 0; ctf.margin_top = 0; ctf.margin_bottom = 0
        ctf.vertical_anchor = MSO_ANCHOR.MIDDLE
        cp = ctf.paragraphs[0]; cp.alignment = PP_ALIGN.CENTER
        cr = cp.add_run(); cr.text = num; cr.font.name = FONT_PRIMARY
        cr.font.size = Pt(28); cr.font.bold = True; cr.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

        # Label
        add_text(slide, x=x, y=top_y + circle_d + 0.25, w=step_w, h=1.5,
                 text=desc, size_pt=18, color=TEXT, align="center", line_spacing=1.3)

        # Arrow between (not after last)
        if i < 2:
            ax = x + step_w + gap_w / 2 - 0.2
            ay = top_y + circle_d / 2 - 0.1
            arrow = slide.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(ax - 0.05), Inches(ay), Inches(0.5), Inches(0.25))
            arrow.fill.solid(); arrow.fill.fore_color.rgb = MUTED
            arrow.line.fill.background()

    # Footer
    add_text(
        slide, x=0.8, y=6.2, w=11.7, h=0.5,
        text="No rules to write. No consultant to hire.",
        size_pt=18, color=MUTED, align="center",
    )


def slide_why_now(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Why now", size_pt=48, bold=True, color=TEXT)

    add_text(
        slide, x=1.5, y=2.4, w=10.3, h=2.2,
        text="In 2025, Walmart patented ML pricing systems and deployed GenAI repricers across its store network.",
        size_pt=36, bold=True, color=TEXT, align="center", line_spacing=1.25, anchor="middle",
    )

    add_text(
        slide, x=1.5, y=5.2, w=10.3, h=1.5,
        text="Europe's mid-market has no answer. The window is open — and it won't stay open for long.",
        size_pt=24, bold=True, color=ACCENT, align="center", line_spacing=1.3, anchor="middle",
    )


def slide_product(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Product", size_pt=48, bold=True, color=TEXT)

    # Collage — main screenshot 60% left, two stacked on right ~35%
    # Working area: y 1.7 → 6.1, x 0.8 → 12.5
    # Main left: w=7.5, h=4.2, x=0.8, y=1.7
    dash = SCREENSHOTS / "01-dashboard.png"
    reco = SCREENSHOTS / "02-recommendations.png"
    perf = SCREENSHOTS / "03-performance.png"
    for f in (dash, reco, perf):
        if not f.exists():
            raise RuntimeError(f"Screenshot missing: {f}")

    # Frame + image for main
    add_rect(slide, x=0.78, y=1.68, w=7.54, h=4.24, fill=TILE_BG, line=TILE_BORDER)
    slide.shapes.add_picture(str(dash), Inches(0.8), Inches(1.7), width=Inches(7.5), height=Inches(4.2))

    # Top-right
    add_rect(slide, x=8.48, y=1.68, w=4.04, h=2.04, fill=TILE_BG, line=TILE_BORDER)
    slide.shapes.add_picture(str(reco), Inches(8.5), Inches(1.7), width=Inches(4.0), height=Inches(2.0))

    # Bottom-right
    add_rect(slide, x=8.48, y=3.88, w=4.04, h=2.04, fill=TILE_BG, line=TILE_BORDER)
    slide.shapes.add_picture(str(perf), Inches(8.5), Inches(3.9), width=Inches(4.0), height=Inches(2.0))

    # CTA bar full width
    cta_y = 6.3
    add_rect(slide, x=0.8, y=cta_y, w=11.73, h=0.55, fill=ACCENT)

    # "Live demo →" left
    tb_l = slide.shapes.add_textbox(Inches(1.0), Inches(cta_y), Inches(4.5), Inches(0.55))
    tf_l = tb_l.text_frame; tf_l.margin_left = 0; tf_l.margin_right = 0
    tf_l.vertical_anchor = MSO_ANCHOR.MIDDLE
    p_l = tf_l.paragraphs[0]; p_l.alignment = PP_ALIGN.LEFT
    r_l = p_l.add_run(); r_l.text = "Live demo →"
    r_l.font.name = FONT_PRIMARY; r_l.font.size = Pt(20); r_l.font.bold = True
    r_l.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    # URL right (clickable)
    tb_r = slide.shapes.add_textbox(Inches(6.0), Inches(cta_y), Inches(6.5), Inches(0.55))
    tf_r = tb_r.text_frame; tf_r.margin_left = 0; tf_r.margin_right = 0
    tf_r.vertical_anchor = MSO_ANCHOR.MIDDLE
    p_r = tf_r.paragraphs[0]; p_r.alignment = PP_ALIGN.RIGHT
    r_r = p_r.add_run(); r_r.text = "http://localhost:3000/en-US"
    r_r.font.name = FONT_PRIMARY; r_r.font.size = Pt(18)
    r_r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
    r_r.font.underline = True
    r_r.hyperlink.address = "http://localhost:3000/en-US"

    # Subtle note
    add_text(
        slide, x=0.8, y=6.95, w=11.7, h=0.3,
        text="See it running in 30 seconds.",
        size_pt=11, color=MUTED, align="right",
    )


def slide_market(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Market", size_pt=48, bold=True, color=TEXT)

    # ── TAM / SAM / SOM nested funnel ─────────────────────────────────────
    # Three nested rectangles, each smaller and more saturated. The SOM is
    # our actual beachhead: French pharmacies.
    SOFT_BG = RGBColor(0xEE, 0xEE, 0xEE)
    SAM_BG = RGBColor(0xC9, 0xDC, 0xFF)

    # US-focused TAM/SAM/SOM. All sizing is dollar-denominated because the
    # beachhead is US independent pharmacies and OTC / front-of-store retail.
    # TAM outer
    tam_y, tam_h = 1.9, 4.0
    add_rect(slide, x=1.0, y=tam_y, w=11.33, h=tam_h, fill=SOFT_BG, line=TILE_BORDER, radius=True)
    add_text(slide, x=1.3, y=tam_y + 0.15, w=6.5, h=0.35,
             text="TAM · Global pricing intelligence software", size_pt=12, bold=True, color=MUTED)
    add_text(slide, x=7.8, y=tam_y + 0.1, w=4.2, h=0.55,
             text="$3.1B", size_pt=22, bold=True, color=TEXT, align="right")

    # SAM middle — US mid-market retail (broad, no pharma specialization)
    sam_y, sam_h = 2.55, 2.75
    add_rect(slide, x=2.5, y=sam_y, w=8.33, h=sam_h, fill=SAM_BG, line=ACCENT, radius=True, line_width_pt=0.75)
    add_text(slide, x=2.8, y=sam_y + 0.15, w=5.5, h=0.35,
             text="SAM · US mid-market retail", size_pt=12, bold=True, color=TEXT)
    add_text(slide, x=7.5, y=sam_y + 0.1, w=3.0, h=0.55,
             text="$580M", size_pt=22, bold=True, color=TEXT, align="right")

    # SOM innermost — US pharmacies & para-pharma, ALL types (indé + chains)
    som_y, som_h = 3.35, 1.4
    add_rect(slide, x=4.2, y=som_y, w=4.93, h=som_h, fill=ACCENT, radius=True)
    add_text(slide, x=4.4, y=som_y + 0.18, w=4.5, h=0.4,
             text="SOM · US pharma + para-pharma", size_pt=12, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
    add_text(slide, x=4.4, y=som_y + 0.55, w=4.5, h=0.9,
             text="$111M", size_pt=38, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF), align="center")

    # ── Wedge callout — US full width ─────────────────────────────────────
    wedge_y = 6.05
    wedge_h = 0.95
    add_rect(slide, x=0.8, y=wedge_y, w=11.73, h=wedge_h, fill=TILE_BG, line=ACCENT, radius=True, line_width_pt=1.0)
    add_text(slide, x=1.0, y=wedge_y + 0.12, w=10.0, h=0.3,
             text="🇺🇸  UNITED STATES · PRIMARY BEACHHEAD", size_pt=10, bold=True, color=ACCENT)
    add_text(slide, x=1.0, y=wedge_y + 0.42, w=11.5, h=0.55,
             text="62,000 pharmacies (chains + indé) · OTC / front-of-store $35B · margin squeezed by Amazon Pharmacy & CVS",
             size_pt=12, color=TEXT, line_spacing=1.3)


def slide_business_model(prs: Presentation, n: int) -> None:
    """Tiered pricing by store/user + smart upsells row.
    Luca's call (2026-04-18): prices raised ~5×, per-user/per-store logic, intelligent upsells.
    """
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Business Model", size_pt=48, bold=True, color=TEXT)

    # ── Row 1 — 4 tier cards (horizontal) ─────────────────────────────────
    tiers = [
        ("Starter", "€99", "/ mo", "1 store · 100 SKUs\ndaily scraping", TILE_BG, TEXT, MUTED),
        ("Growth", "€249", "/ mo", "3 users · 500 SKUs\nSlack alerts · 2× daily", TILE_BG, TEXT, MUTED),
        ("Scale", "€599", "/ mo", "10 users · unlimited\nreal-time · SAP sync", ACCENT, RGBColor(0xFF, 0xFF, 0xFF), RGBColor(0xC9, 0xDC, 0xFF)),
        ("Enterprise", "custom", "", "SSO · white-label\ndedicated CSM", TILE_BG, TEXT, MUTED),
    ]
    tile_w = 2.85
    gap = 0.15
    total_w = 4 * tile_w + 3 * gap
    start_x = (13.333 - total_w) / 2
    tile_y = 1.8
    tile_h = 2.8

    for i, (name, price, period, body, bg, title_c, body_c) in enumerate(tiers):
        x = start_x + i * (tile_w + gap)
        border = TILE_BORDER if bg == TILE_BG else ACCENT
        add_rect(slide, x=x, y=tile_y, w=tile_w, h=tile_h, fill=bg, line=border, radius=True)

        # Tier name
        add_text(slide, x=x + 0.2, y=tile_y + 0.25, w=tile_w - 0.4, h=0.4,
                 text=name, size_pt=15, bold=True, color=title_c)

        # Price (big)
        price_pt = 32 if len(price) <= 5 else 24
        add_text(slide, x=x + 0.2, y=tile_y + 0.75, w=tile_w - 0.4, h=0.75,
                 text=price, size_pt=price_pt, bold=True, color=title_c)
        if period:
            add_text(slide, x=x + 0.2, y=tile_y + 1.3, w=tile_w - 0.4, h=0.35,
                     text=period, size_pt=12, color=body_c)

        # Body features
        add_text(slide, x=x + 0.2, y=tile_y + 1.75, w=tile_w - 0.4, h=0.9,
                 text=body, size_pt=11.5, color=body_c, line_spacing=1.4)

    # ── Row 2 — Smart upsells strip ───────────────────────────────────────
    upsell_y = 4.85
    add_text(slide, x=0.8, y=upsell_y, w=5.0, h=0.35,
             text="SMART UPSELLS", size_pt=11, bold=True, color=ACCENT)

    upsells = [
        ("+€49 / store", "Auto-apply to ERP", "Write-back to SAP / LGPI / WinPharma"),
        ("+€29 / mo", "AI competitor discovery", "LLM finds new threats weekly"),
        ("+€79 / mo", "Dynamic price scheduling", "Time-based rules, weekend pricing"),
    ]
    up_w = 3.87
    up_gap = 0.12
    up_total_w = 3 * up_w + 2 * up_gap
    up_start_x = (13.333 - up_total_w) / 2
    up_y = 5.25
    up_h = 1.4

    for i, (price, title, desc) in enumerate(upsells):
        x = up_start_x + i * (up_w + up_gap)
        add_rect(slide, x=x, y=up_y, w=up_w, h=up_h, fill=TILE_BG, line=TILE_BORDER, radius=True)
        add_text(slide, x=x + 0.2, y=up_y + 0.2, w=up_w - 0.4, h=0.35,
                 text=price, size_pt=14, bold=True, color=ACCENT)
        add_text(slide, x=x + 0.2, y=up_y + 0.55, w=up_w - 0.4, h=0.35,
                 text=title, size_pt=13, bold=True, color=TEXT)
        add_text(slide, x=x + 0.2, y=up_y + 0.9, w=up_w - 0.4, h=0.4,
                 text=desc, size_pt=10.5, color=MUTED, line_spacing=1.35)

    # Footer punchline
    add_text(
        slide, x=0.8, y=6.85, w=11.7, h=0.5,
        text="Average revenue per store grows with every SAP write-back approved.",
        size_pt=14, bold=True, color=TEXT, align="center",
    )


def slide_traction(prs: Presentation, n: int) -> None:
    """Traction slide — pirate funnel (landing → email open → click →
    signup → activation) plus a strategic-conversation callout.
    """
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Traction", size_pt=48, bold=True, color=TEXT)

    # ── Pirate funnel — 5 stages, decreasing width + pastel tint ─────────
    # (number, label, bg_tint, text_color)
    stages = [
        (47, "Contacts from landing-page waitlist reached by email",
         RGBColor(0xDB, 0xE8, 0xFF), RGBColor(0x1E, 0x3A, 0x8A)),   # blue
        (31, "Opened the email — first contact with the product",
         RGBColor(0xD6, 0xF2, 0xDF), RGBColor(0x14, 0x53, 0x2C)),   # green
        (18, "Clicked the early-access link — showed intent",
         RGBColor(0xFD, 0xEB, 0xCB), RGBColor(0x78, 0x44, 0x0D)),   # amber
        (9, "Created an account",
         RGBColor(0xE7, 0xDF, 0xFA), RGBColor(0x4C, 0x1D, 0x95)),   # violet
        (4, "Activated a pricing rule — actual usage",
         RGBColor(0xFD, 0xD6, 0xD6), RGBColor(0x7F, 0x1D, 0x1D)),   # red
    ]

    funnel_top = 1.65
    funnel_bottom = 5.5   # leave room for CEO callout below
    funnel_h = funnel_bottom - funnel_top
    row_h = funnel_h / 5

    max_w = 10.5
    min_w = 3.2  # narrowest row (bottom of funnel)

    # Font size shrinks with narrowing rows so nothing overflows.
    num_sizes = [44, 38, 32, 26, 22]
    label_sizes = [17, 16, 14, 13, 11]

    for i, (number, label, bg, fg) in enumerate(stages):
        # Linear interp width
        width = max_w - (max_w - min_w) * i / 4
        x = (13.333 - width) / 2
        y = funnel_top + i * row_h
        inner_h = row_h - 0.1  # small vertical gap between rows

        # Pastel tinted rounded rectangle — no border to mimic the funnel look
        add_rect(slide, x=x, y=y, w=width, h=inner_h,
                 fill=bg, line=None, radius=True)

        # Big number, left-anchored inside the row, vertically centered
        num_box_w = 1.3 if i < 3 else 1.0
        add_text(slide, x=x + 0.2, y=y, w=num_box_w, h=inner_h,
                 text=str(number), size_pt=num_sizes[i],
                 bold=True, color=fg, align="center", anchor="middle")

        # Label — right of number, wraps if needed
        label_x = x + num_box_w + 0.3
        label_w = width - num_box_w - 0.5
        add_text(slide, x=label_x, y=y, w=label_w, h=inner_h,
                 text=label, size_pt=label_sizes[i], color=fg,
                 anchor="middle", line_spacing=1.2)

    # ── Strategic-conversation callout ──────────────────────────────────
    callout_y = 5.8
    callout_h = 0.9
    add_rect(slide, x=0.8, y=callout_y, w=11.73, h=callout_h,
             fill=TILE_BG, line=ACCENT, radius=True, line_width_pt=1.2)
    add_text(slide, x=1.0, y=callout_y + 0.1, w=11.3, h=0.3,
             text="STRATEGIC CONVERSATION",
             size_pt=10, bold=True, color=ACCENT)
    add_text(slide, x=1.0, y=callout_y + 0.38, w=11.3, h=0.5,
             text="In active conversation with the CEO of a 1,500-pharmacy chain in France.",
             size_pt=14, color=TEXT, line_spacing=1.3)


def slide_competitors(prs: Presentation, n: int) -> None:
    """2×2 positioning matrix à la Papills deck.
    Horizontal axis : Legacy enterprise  ↔  Modern self-serve
    Vertical axis   : Manual / rules-based  ↔  AI-driven
    """
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Competitors", size_pt=48, bold=True, color=TEXT)

    # ── Grid geometry ──────────────────────────────────────────────────────
    # Center of the matrix — lifted up to clear the bottom punchline.
    cx, cy = 6.67, 3.95
    # Half-lengths
    hw, hh = 4.2, 2.0
    # Line thickness for axes
    AXIS = RGBColor(0x33, 0x33, 0x33)

    # Horizontal axis line
    h_line = slide.shapes.add_connector(1, Inches(cx - hw), Inches(cy), Inches(cx + hw), Inches(cy))
    h_line.line.color.rgb = AXIS; h_line.line.width = Pt(1.5)
    # Vertical axis line
    v_line = slide.shapes.add_connector(1, Inches(cx), Inches(cy - hh), Inches(cx), Inches(cy + hh))
    v_line.line.color.rgb = AXIS; v_line.line.width = Pt(1.5)

    # Axis arrow heads (small triangles pointing outward)
    def add_arrow(x_in: float, y_in: float, direction: str) -> None:
        # direction: "up", "down", "left", "right"
        size = 0.18
        from pptx.enum.shapes import MSO_SHAPE as S
        shape_map = {
            "up": S.UP_ARROW,
            "down": S.DOWN_ARROW,
            "left": S.LEFT_ARROW,
            "right": S.RIGHT_ARROW,
        }
        arr = slide.shapes.add_shape(shape_map[direction], Inches(x_in - size/2), Inches(y_in - size/2), Inches(size), Inches(size))
        arr.fill.solid(); arr.fill.fore_color.rgb = AXIS; arr.line.fill.background()

    add_arrow(cx + hw, cy, "right")
    add_arrow(cx - hw, cy, "left")
    add_arrow(cx, cy - hh, "up")
    add_arrow(cx, cy + hh, "down")

    # Axis labels
    # Top
    add_text(slide, x=cx - 2.0, y=cy - hh - 0.5, w=4.0, h=0.35,
             text="AI-driven", size_pt=14, bold=True, color=TEXT, align="center")
    # Bottom
    add_text(slide, x=cx - 2.5, y=cy + hh + 0.15, w=5.0, h=0.35,
             text="Manual / rules-based", size_pt=14, bold=True, color=TEXT, align="center")
    # Left
    add_text(slide, x=cx - hw - 2.3, y=cy - 0.35, w=2.1, h=0.8,
             text="Legacy\nenterprise", size_pt=14, bold=True, color=TEXT, align="right", line_spacing=1.15)
    # Right
    add_text(slide, x=cx + hw + 0.2, y=cy - 0.35, w=2.1, h=0.8,
             text="Modern\nself-serve", size_pt=14, bold=True, color=TEXT, align="left", line_spacing=1.15)

    # ── Competitors positioned on the grid ─────────────────────────────────
    # (x, y, label, muted?)
    # x around 2.6 (far left) → 10.7 (far right), y around 2.1 (top) → 6.6 (bottom)
    # Positions re-anchored to the new (cx, cy, hh) so dots stay inside the quadrants
    competitors = [
        # Top-left: enterprise + some AI
        (3.9, 2.85, "Competera", True),
        # Middle-left: rules + enterprise
        (3.6, 4.55, "Pricefx", True),
        (4.7, 5.15, "Omnia Retail", True),
        # Bottom-right: rules + self-serve (cheap SMB tools)
        (8.4, 4.85, "Prisync", True),
        (9.2, 5.35, "Minderest", True),
    ]
    for x, y, label, _muted in competitors:
        # Dot
        dot = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x - 0.09), Inches(y - 0.09), Inches(0.18), Inches(0.18))
        dot.fill.solid(); dot.fill.fore_color.rgb = MUTED; dot.line.fill.background()
        # Label
        add_text(slide, x=x - 1.2, y=y + 0.12, w=2.4, h=0.3,
                 text=label, size_pt=13, color=MUTED, align="center", bold=False)

    # ── PriceLoop — circled, top-right quadrant ───────────────────────────
    pl_x, pl_y = 9.4, 2.75
    # Big circle outline
    circle_d = 1.2
    ring = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(pl_x - circle_d/2), Inches(pl_y - circle_d/2), Inches(circle_d), Inches(circle_d))
    ring.fill.background()
    ring.line.color.rgb = ACCENT; ring.line.width = Pt(2.5)
    # PriceLoop label inside circle
    add_text(slide, x=pl_x - 0.9, y=pl_y - 0.2, w=1.8, h=0.4,
             text="PriceLoop", size_pt=15, bold=True, color=TEXT, align="center")

    # Callout text (right side)
    add_text(slide, x=pl_x + 0.7, y=pl_y - 0.55, w=3.3, h=1.0,
             text="AI-driven, self-serve\npricing brain built\nfor pharmacies.",
             size_pt=11, color=ACCENT, line_spacing=1.3, bold=True)

    # Bottom punchline — pulled down so it can't overlap the axis label.
    add_text(
        slide, x=0.8, y=7.05, w=11.7, h=0.45,
        text="Same AI. 1000× cheaper. Pharmacy-first.",
        size_pt=18, bold=True, color=TEXT, align="center",
    )


def slide_team(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Team", size_pt=48, bold=True, color=TEXT)

    # Four members — avatar (initial on accent disc), name, role.
    # (initial, name, role)
    members = [
        ("L", "Luca",   "Founder & CEO"),
        ("L", "Lauren", "Sales"),
        ("A", "Angel",  "Head of Growth"),
        ("A", "Adi",    "Marketing"),
    ]

    card_w = 2.7
    gap = 0.3
    total = 4 * card_w + 3 * gap
    start_x = (13.333 - total) / 2
    card_y = 2.2
    card_h = 3.6

    for i, (initial, name, role) in enumerate(members):
        x = start_x + i * (card_w + gap)
        add_rect(slide, x=x, y=card_y, w=card_w, h=card_h,
                 fill=TILE_BG, line=TILE_BORDER, radius=True)

        # Avatar disc with the initial
        avatar_d = 1.2
        ax = x + (card_w - avatar_d) / 2
        ay = card_y + 0.5
        circ = slide.shapes.add_shape(
            MSO_SHAPE.OVAL, Inches(ax), Inches(ay), Inches(avatar_d), Inches(avatar_d),
        )
        circ.fill.solid(); circ.fill.fore_color.rgb = ACCENT
        circ.line.fill.background()
        ctf = circ.text_frame
        ctf.margin_left = 0; ctf.margin_right = 0
        ctf.margin_top = 0;  ctf.margin_bottom = 0
        ctf.vertical_anchor = MSO_ANCHOR.MIDDLE
        cp = ctf.paragraphs[0]; cp.alignment = PP_ALIGN.CENTER
        cr = cp.add_run(); cr.text = initial
        cr.font.name = FONT_PRIMARY; cr.font.size = Pt(44); cr.font.bold = True
        cr.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

        # Name
        add_text(slide, x=x, y=ay + avatar_d + 0.25, w=card_w, h=0.5,
                 text=name, size_pt=22, bold=True, color=TEXT, align="center")

        # Role
        add_text(slide, x=x + 0.1, y=ay + avatar_d + 0.85, w=card_w - 0.2, h=0.5,
                 text=role, size_pt=14, color=MUTED, align="center")

    # Footer — investors want to know who's behind the team
    add_text(
        slide, x=1.5, y=6.4, w=10.3, h=0.5,
        text="Backed by academic mentors and an industry partner.",
        size_pt=16, color=MUTED, align="center",
    )


def slide_ask(prs: Presentation, n: int) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)
    add_wordmark(slide)
    add_page_number(slide, n)

    add_text(slide, x=0.8, y=0.6, w=11.7, h=0.8,
             text="Ask", size_pt=48, bold=True, color=TEXT)

    # Two big bullets
    bullet_x = 1.5
    bullet_w = 10.3

    # Bullet 1
    dot1 = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(bullet_x), Inches(2.0), Inches(0.25), Inches(0.25))
    dot1.fill.solid(); dot1.fill.fore_color.rgb = ACCENT; dot1.line.fill.background()
    add_text(slide, x=bullet_x + 0.5, y=1.85, w=bullet_w - 0.5, h=0.9,
             text="20 warm introductions to French mid-market retailers for pilot deployment",
             size_pt=26, color=TEXT, line_spacing=1.35)

    # Bullet 2
    dot2 = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(bullet_x), Inches(3.6), Inches(0.25), Inches(0.25))
    dot2.fill.solid(); dot2.fill.fore_color.rgb = ACCENT; dot2.line.fill.background()
    add_text(slide, x=bullet_x + 0.5, y=3.45, w=bullet_w - 0.5, h=0.9,
             text="1 technical co-founder",
             size_pt=26, color=TEXT, line_spacing=1.35)

    # Bottom punchline
    add_text(
        slide, x=0.8, y=5.3, w=11.7, h=1.0,
        text="Let's close the window before someone else does.",
        size_pt=32, bold=True, color=ACCENT, align="center", line_spacing=1.25,
    )

    # Contact
    add_text(
        slide, x=0.8, y=6.8, w=11.7, h=0.3,
        text="Luca — [email] — [linkedin]",
        size_pt=14, color=MUTED, align="center",
    )


# ── Main ─────────────────────────────────────────────────────────────────────

def main() -> None:
    # Sanity check screenshots
    missing = [p for p in [
        SCREENSHOTS / "01-dashboard.png",
        SCREENSHOTS / "02-recommendations.png",
        SCREENSHOTS / "03-performance.png",
    ] if not p.exists()]
    if missing:
        print(f"[ERROR] Missing screenshots: {missing}. Run capture-screenshots.py first.", file=sys.stderr)
        sys.exit(1)

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    slide_cover(prs)                    # 1
    slide_purpose(prs, 2)               # 2
    slide_problem(prs, 3)               # 3
    slide_solution(prs, 4)              # 4
    slide_why_now(prs, 5)               # 5
    slide_product(prs, 6)               # 6
    slide_market(prs, 7)                # 7
    slide_business_model(prs, 8)        # 8
    slide_traction(prs, 9)              # 9
    slide_competitors(prs, 10)          # 10
    slide_team(prs, 11)                 # 11
    slide_ask(prs, 12)                  # 12

    # python-pptx cannot embed fonts. If Inter is not installed on the system,
    # PowerPoint/Keynote will fall back silently to Helvetica Neue (which is
    # our documented fallback). Log it.
    print(f"[pitch] Built 12 slides. Font primary: {FONT_PRIMARY} (fallback: {FONT_FALLBACK} — silent if Inter not installed)")

    prs.save(OUTPUT)
    print(f"[pitch] Saved: {OUTPUT}")


if __name__ == "__main__":
    main()
