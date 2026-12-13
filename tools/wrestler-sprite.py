#!/usr/bin/env python3
"""Pack the WWE.com wrestler renders into one sprite sheet for the Lottery page.

Sources: tools/art-src/wrestler-renders/<slug>.webp (the talent_champion_lg PNG from
https://www.wwe.com/superstars/<slug>, cropped to the figure, 360px tall).
Order: the slugs in RENDERS in docs/rumble.js, top to bottom. Each render sits in
the bottom-right corner of its cell, scaled to fit. One file instead of one per
wrestler keeps the claude.ai preview under its file limit.

    python3 tools/wrestler-sprite.py
"""
import math, re, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools/art-src/wrestler-renders'
OUT = ROOT / 'docs/art/wrestlers/renders.webp'
CW, CH, COLS = 330, 270, 6  # keep in step with RENDER_SHEET in docs/rumble.js

js = (ROOT / 'docs/rumble.js').read_text()
block = re.search(r'const RENDERS = \{(.*?)\};', js, re.S).group(1)
slugs = re.findall(r":\s*'([a-z0-9-]+)'", block)
missing = [s for s in slugs if not (SRC / f'{s}.webp').exists()]
if missing:
    sys.exit(f'missing renders: {", ".join(missing)}')
rows = math.ceil(len(slugs) / COLS)
cols_line = re.search(r'RENDER_SHEET = \{[^}]*cols:\s*(\d+),\s*rows:\s*(\d+)', js)
if not cols_line or (int(cols_line.group(1)), int(cols_line.group(2))) != (COLS, rows):
    sys.exit(f'set RENDER_SHEET in docs/rumble.js to cols: {COLS}, rows: {rows}')

sheet = Image.new('RGBA', (CW * COLS, CH * rows), (0, 0, 0, 0))
for i, s in enumerate(slugs):
    im = Image.open(SRC / f'{s}.webp').convert('RGBA')
    k = min(CW / im.width, CH / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (i % COLS) * CW, (i // COLS) * CH
    sheet.alpha_composite(im, (x + CW - im.width, y + CH - im.height))
sheet.save(OUT, quality=80, method=6)
print(f'{len(slugs)} renders -> {OUT.relative_to(ROOT)} {sheet.size} {OUT.stat().st_size // 1024} KB')
