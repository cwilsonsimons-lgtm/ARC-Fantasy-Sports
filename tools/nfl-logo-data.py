#!/usr/bin/env python3
"""Inline the NFL team logos (docs/art/nfl/<CODE>.webp) into docs/nfl-logos.js as data URIs.

One script instead of 32 small images keeps the claude.ai preview under its file
limit (511 files a version). Run after changing a logo in docs/art/nfl/:

    python3 tools/nfl-logo-data.py
"""
import base64, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / 'docs/nfl-logos.js'
src = {p.stem: 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode()
       for p in sorted((ROOT / 'docs/art/nfl').glob('*.webp'))}
js = JS.read_text()
pat = re.compile(r'const SRC = \{.*?\};  // generated', re.S)
if not pat.search(js):
    raise SystemExit('nfl-logos.js needs a line `const SRC = {};  // generated`')
js = pat.sub(lambda _: 'const SRC = ' + json.dumps(src, separators=(',', ':')) + ';  // generated', js)
JS.write_text(js)
print(f'{len(src)} logos -> {JS.relative_to(ROOT)} ({JS.stat().st_size // 1024} KB)')
