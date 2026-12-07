"""Put cartoon NFL portraits on the site: each <id>.png from tools/cartoon-batch.mjs
goes in front of a stadium in his team's colors (tools/stadium-bg.py) and replaces
docs/art/players/<id>.webp (the old one is kept in docs/art/players-classic/), the
transparent original is kept in tools/art-src/cartoon/<id>.webp, and art-auto.js
lists the portrait. Only files named <digits>.png are used. See-through teeth,
eyes and jersey trim are filled in first (tools/fill-holes.py).

  python3 tools/place-players.py <dir with <id>.png files> [id ...]
  python3 tools/place-players.py --masters id ...    redo these from their kept masters
"""
import sys, os, glob, re, json, shutil, importlib.util, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('bg', os.path.join(ROOT, 'tools', 'stadium-bg.py'))
bg = importlib.util.module_from_spec(spec); spec.loader.exec_module(bg)
spec = importlib.util.spec_from_file_location('fh', os.path.join(ROOT, 'tools', 'fill-holes.py'))
fh = importlib.util.module_from_spec(spec); spec.loader.exec_module(fh)
MASTERS = os.path.join(ROOT, 'tools', 'art-src', 'cartoon')

team = json.loads(subprocess.check_output(['node', '-e', '''
global.window={};require(process.argv[1]+'/docs/cards.js');const C=window.RECORDS.cards;
console.log(JSON.stringify(Object.fromEntries(Object.values(C).map(c=>[c.id,c.nfl||'']))))''', ROOT]))
# A free agent the owner is about to pick up has no card yet: ask Sleeper for his team.
want = [a for a in sys.argv[1:] if a.isdigit()] + [os.path.basename(f)[:-4] for f in glob.glob(os.path.join(sys.argv[1], '*.png'))] if len(sys.argv) > 1 else []
missing = [i for i in want if i.isdigit() and not team.get(i)]
if missing:
    try:
        team.update(json.loads(subprocess.check_output(['node', '--no-warnings', '-e', '''
(async()=>{const P=await (await fetch('https://api.sleeper.app/v1/players/nfl')).json();
console.log(JSON.stringify(Object.fromEntries(process.argv.slice(1).map(i=>[i,(P[i]||{}).team||'']))))})()''', *missing],
            env={**os.environ, 'NODE_USE_ENV_PROXY': '1'})))
    except Exception as e:
        print('Could not look up teams for', missing, e)

placed = []
if sys.argv[1] == '--masters':   # redraw the stadium version from the kept transparent master
    for pid in sys.argv[2:]:
        f = os.path.join(MASTERS, pid + '.webp')
        bg.main(f, team.get(pid) or 'NE', os.path.join(ROOT, 'docs', 'art', 'players', pid + '.webp'), img=fh.fix(Image.open(f), pid))
        placed.append(pid)
    print(f'Redone {len(placed)}: ' + ', '.join(placed)); sys.exit()

only = set(sys.argv[2:])
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.png'))):
    pid = os.path.basename(f)[:-4]
    if not pid.isdigit() or (only and pid not in only):
        continue
    dest = os.path.join(ROOT, 'docs', 'art', 'players', pid + '.webp')
    keep = os.path.join(ROOT, 'docs', 'art', 'players-classic', pid + '.webp')
    os.makedirs(os.path.dirname(keep), exist_ok=True)
    if os.path.exists(dest) and not os.path.exists(keep):
        shutil.copy(dest, keep)
    bg.main(f, team.get(pid) or 'NE', dest, img=fh.fix(Image.open(f), pid))
    Image.open(f).convert('RGBA').resize((768, 768), Image.LANCZOS).save(
        os.path.join(MASTERS, pid + '.webp'), 'WEBP', quality=90, method=6)
    placed.append(pid)

# Make sure the site knows about every portrait.
path = os.path.join(ROOT, 'docs', 'art-auto.js')
src = open(path).read()
m = re.search(r'window\.RECORDS_ART_AUTO = (\{.*\});\s*$', src, re.S)
auto = json.loads(m.group(1))
for pid in placed:
    auto.setdefault('players', {})[pid] = f'art/players/{pid}.webp'
open(path, 'w').write(src[:m.start(1)] + json.dumps(auto, indent=2, ensure_ascii=False) + ';\n')
print(f'Placed {len(placed)}: ' + ', '.join(placed))
