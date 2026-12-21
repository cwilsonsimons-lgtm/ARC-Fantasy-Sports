"""Build the claude.ai preview page: docs/index.html without the doctype/html/
head/body wrapper (the preview adds its own), written to the given path.

It also writes preview-art-auto.js next to it: docs/art-auto.js with every
player portrait (art/players/<id>.webp) built in as a 384px data URI. The
preview holds at most 512 files, so it gets this one file instead of 300+
portrait files. Publish it as the preview's art-auto.js, never docs/art-auto.js,
and never publish art/players/*.webp to the preview. The real site (GitHub
Pages) is unchanged and keeps the separate portrait files.

  python3 tools/build-preview.py <scratchpad>/city-boys-record-book.html
"""
import re, sys, os, io, base64

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, 'docs')
s = open(os.path.join(DOCS, 'index.html')).read()
s = s[s.index('<title>'):]
s = re.sub(r'</head>\s*<body[^>]*>', '', s, count=1)
s = re.sub(r'\s*</body>\s*</html>\s*$', '\n', s)
open(sys.argv[1], 'w').write(s)
print('Preview page written to', sys.argv[1])

from PIL import Image
CACHE = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'preview-pack-cache')
os.makedirs(CACHE, exist_ok=True)

def packed(rel):
    """The portrait as a small webp data URI (cached by file size and mtime)."""
    f = os.path.join(DOCS, rel)
    st = os.stat(f)
    key = os.path.join(CACHE, f"{os.path.basename(rel)}.{st.st_size}.{int(st.st_mtime)}.b64")
    if not os.path.exists(key):
        im = Image.open(f)
        if im.size[0] > 384: im = im.resize((384, 384), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'WEBP', quality=80, method=6)
        open(key, 'w').write(base64.b64encode(b.getvalue()).decode())
    return 'data:image/webp;base64,' + open(key).read()

auto = open(os.path.join(DOCS, 'art-auto.js')).read()
n = 0
def sub(m):
    global n
    if not os.path.exists(os.path.join(DOCS, m.group(2))): return m.group(0)
    n += 1
    return f'{m.group(1)}"{packed(m.group(2))}"'
auto = re.sub(r'("\d+": )"(art/players/\d+\.webp)"', sub, auto)
out = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'preview-art-auto.js')
open(out, 'w').write(auto)
print(f'Preview art-auto.js written to {out} ({n} portraits built in, {os.path.getsize(out) / 1e6:.1f} MB)')
