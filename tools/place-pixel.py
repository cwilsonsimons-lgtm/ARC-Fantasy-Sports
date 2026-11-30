"""Put pixel-art portraits on the site. Each <sleeper id>.png from
tools/pixel-portraits.mjs is shrunk to 384x384 with nearest-neighbor scaling (crisp
pixel edges), set on a stadium in his team's colors that's pixelated to match
(tools/stadium-bg.py drawn at 96px, scaled up), reduced to 128 colors and saved as
docs/art/players/<id>.webp. The previous portrait is kept in
docs/art/players-classic/ (the first time only), the transparent original in
tools/art-src/pixel/<id>.png, and art-auto.js lists the portrait.

  python3 tools/place-pixel.py <dir> [id ...]          (only files named <digits>.png)
  python3 tools/place-pixel.py <dir> --preview <out>    write the finished images to <out>, change nothing
"""
import sys, os, glob, re, json, shutil, importlib.util, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('bg', os.path.join(ROOT, 'tools', 'stadium-bg.py'))
bg = importlib.util.module_from_spec(spec); spec.loader.exec_module(bg)
team = json.loads(subprocess.check_output(['node', '-e', '''
global.window={};require(process.argv[1]+'/docs/cards.js');const C=window.RECORDS.cards;
console.log(JSON.stringify(Object.fromEntries(Object.values(C).map(c=>[c.id,c.nfl||'']))))''', ROOT]))

args = sys.argv[1:]
src_dir = args.pop(0)
preview = None
if '--preview' in args:
    i = args.index('--preview'); preview = args[i + 1]; del args[i:i + 2]; os.makedirs(preview, exist_ok=True)
only = set(args)

def finish(png, pid):
    fg = Image.open(png).convert('RGBA')
    box = fg.split()[3].getbbox()
    if box:  # keep it square around the figure, anchored to the bottom
        w = max(box[2] - box[0], box[3] - box[1]); cx = (box[0] + box[2]) // 2
        x0 = max(0, min(fg.width - w, cx - w // 2)); y0 = max(0, fg.height - w)
        fg = fg.crop((x0, y0, x0 + w, y0 + w)) if w < fg.width else fg
    fg = fg.resize((384, 384), Image.NEAREST)
    stadium = bg.background(team.get(pid) or 'NE', 96, int(pid) if pid.isdigit() else 7)
    out = stadium.resize((384, 384), Image.NEAREST).convert('RGBA')
    out.alpha_composite(fg)
    return out.convert('RGB').quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')

placed = []
for f in sorted(glob.glob(os.path.join(src_dir, '*.png'))):
    pid = os.path.basename(f)[:-4]
    if not pid.isdigit() or (only and pid not in only):
        continue
    img = finish(f, pid)
    if preview:
        img.save(os.path.join(preview, pid + '.webp'), 'WEBP', lossless=True, quality=100, method=6); placed.append(pid); continue
    dest = os.path.join(ROOT, 'docs', 'art', 'players', pid + '.webp')
    keep = os.path.join(ROOT, 'docs', 'art', 'players-classic', pid + '.webp')
    os.makedirs(os.path.dirname(keep), exist_ok=True)
    if os.path.exists(dest) and not os.path.exists(keep):
        shutil.copy(dest, keep)
    img.save(dest, 'WEBP', lossless=True, quality=100, method=6)
    os.makedirs(os.path.join(ROOT, 'tools', 'art-src', 'pixel'), exist_ok=True)
    shutil.copy(f, os.path.join(ROOT, 'tools', 'art-src', 'pixel', pid + '.png'))
    placed.append(pid)

if not preview and placed:
    path = os.path.join(ROOT, 'docs', 'art-auto.js')
    src = open(path).read()
    m = re.search(r'window\.RECORDS_ART_AUTO = (\{.*\});\s*$', src, re.S)
    auto = json.loads(m.group(1))
    for pid in placed:
        auto.setdefault('players', {})[pid] = f'art/players/{pid}.webp'
    open(path, 'w').write(src[:m.start(1)] + json.dumps(auto, indent=2, ensure_ascii=False) + ';\n')
print(('Previewed ' if preview else 'Placed ') + f'{len(placed)}: ' + ', '.join(placed))
