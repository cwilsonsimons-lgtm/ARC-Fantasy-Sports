"""Build the Pro Bowl draft room as its own claude.ai page.

The league preview is public, and claude.ai won't let a public page widen who may
save to its database. So the draft room lives in a separate, private artifact the
owner shares with the two Pro Bowl managers (as Editors): docs/probowl.html with
the site menu swapped for a link back to the league site, plus the files it reads.

  python3 tools/build-probowl-draft.py <out dir>
Then publish every file in <out dir> to the draft artifact (index.html is the page).
"""
import os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, 'docs')
SITE = 'https://claude.ai/artifact/4i4GpMojWj2UPEZ2sCAda5'   # the league preview
out = sys.argv[1]
os.makedirs(out, exist_ok=True)

s = open(os.path.join(DOCS, 'probowl.html')).read()
# The menu: one link back to the league site instead of the nine tabs.
s = re.sub(r'<nav id="site-nav".*?</nav>\s*<button class="menu-btn".*?</button>',
           f'<a class="btn sm" href="{SITE}" target="_blank" rel="noopener" style="margin-left:auto">League site ▸</a>', s, flags=re.S)
s = s.replace('href="index.html"', f'href="{SITE}" target="_blank" rel="noopener"')
s = s.replace('href="team.html#${esc(t.owner)}"', f'href="{SITE}" target="_blank" rel="noopener"')
s = s.replace('<script src="probowl.js"></script>', '<script>window.PB_DRAFT_APP=true;</script>\n<script src="probowl.js"></script>')
s = re.sub(r'<script src="(rafters|rumble-ticker|snow|lights)\.js" defer></script>\n?', '', s)
s = s.replace("document.getElementById('nav-week').textContent", "(document.getElementById('nav-week')||{}).textContent")
s = s.replace('<title>The Pro Bowl · City Boys Dynasty</title>', '<title>Pro Bowl Draft · City Boys Dynasty</title>')
open(os.path.join(out, 'index.html'), 'w').write(s)

files = ['data.js', 'art.js', 'probowl.js', 'art/league-logo.webp', 'art/league-logo-xmas.webp', 'art/probowl-logo.webp']
files += ['art/logos/' + f for f in os.listdir(os.path.join(DOCS, 'art', 'logos'))]
files += re.findall(r"'(art/team-logos/[^']+)'", open(os.path.join(DOCS, 'art.js')).read())
for f in files:
    src = os.path.join(DOCS, f)
    if not os.path.exists(src): continue
    os.makedirs(os.path.dirname(os.path.join(out, f)) or out, exist_ok=True)
    shutil.copyfile(src, os.path.join(out, f))
print(f'Draft room written to {out}: index.html and {len(files)} files')
