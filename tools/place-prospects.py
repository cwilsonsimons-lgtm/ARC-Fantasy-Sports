"""Put the cartoon prospect portraits on the site: each transparent PNG from
tools/cartoon-prospects.mjs goes in front of a stadium in his school's colors
(tools/stadium-bg.py) and replaces docs/art/prospects/<id>.webp. The transparent
original is kept in tools/art-src/cartoon/prospects/. See-through teeth, eyes and
jersey trim are filled in first (tools/fill-holes.py).

  python3 tools/place-prospects.py <dir with <id>.png files>
  python3 tools/place-prospects.py --masters id ...    redo these from their kept masters
"""
import sys, os, glob, importlib.util
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('bg', os.path.join(ROOT, 'tools', 'stadium-bg.py'))
bg = importlib.util.module_from_spec(spec); spec.loader.exec_module(bg)
spec = importlib.util.spec_from_file_location('fh', os.path.join(ROOT, 'tools', 'fill-holes.py'))
fh = importlib.util.module_from_spec(spec); spec.loader.exec_module(fh)

SCHOOL = {  # primary, secondary
    'Ohio State': '#BB0000,#666666', 'Indiana': '#990000,#EEEDEB', 'Oklahoma State': '#FF7300,#000000',
    'Texas': '#BF5700,#FFFFFF', 'Florida': '#0021A5,#FA4616', 'Oregon': '#154733,#FEE123', 'Ole Miss': '#CE1126,#14213D',
    'Missouri': '#F1B82D,#000000', 'Utah': '#CC0000,#FFFFFF', 'Miami': '#F47321,#005030', 'Rutgers': '#CC0033,#111111', 'LSU': '#461D7C,#FDD023', 'Notre Dame': '#0C2340,#C99700',
    'Arizona State': '#8C1D40,#FFC627', 'Alabama': '#9E1B32,#FFFFFF', 'Illinois': '#E84A27,#13294B', 'Houston': '#C8102E,#FFFFFF',
    'Louisville': '#AD0000,#000000', 'Vanderbilt': '#000000,#CFAE70', 'Virginia Tech': '#630031,#CF4420', 'Wake Forest': '#9E7E38,#000000',
    'UCF': '#000000,#BA9B37', 'Syracuse': '#F76900,#000E54', 'Clemson': '#F56600,#522D80', 'Northwestern': '#4E2A84,#FFFFFF',
    'Stanford': '#8C1515,#FFFFFF', 'Penn State': '#041E42,#FFFFFF', 'Georgia': '#BA0C2F,#000000', 'BYU': '#002E5D,#FFFFFF',
    'Missouri State': '#5E0009,#FFFFFF',
}
import re
src = open(os.path.join(ROOT, 'docs', 'prospects.js')).read()
school = dict(re.findall(r"id: '([^']+)', name: (?:'[^']+'|\"[^\"]+\"), pos: '[^']+', school: '([^']+)'", src))

MASTERS = os.path.join(ROOT, 'tools', 'art-src', 'cartoon', 'prospects')
os.makedirs(MASTERS, exist_ok=True)
if sys.argv[1] == '--masters':   # redraw the stadium version from the kept transparent master
    for pid in sys.argv[2:]:
        f = os.path.join(MASTERS, pid + '.webp')
        cols = SCHOOL.get(school.get(pid, ''), '#243049,#F7C948')
        bg.main(f, cols, os.path.join(ROOT, 'docs', 'art', 'prospects', pid + '.webp'), img=fh.fix(Image.open(f), pid))
        print(pid, school.get(pid), cols)
    sys.exit()
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.png'))):
    pid = os.path.basename(f)[:-4]
    cols = SCHOOL.get(school.get(pid, ''), '#243049,#F7C948')
    bg.main(f, cols, os.path.join(ROOT, 'docs', 'art', 'prospects', pid + '.webp'), img=fh.fix(Image.open(f), pid))
    Image.open(f).convert('RGBA').resize((768, 768), Image.LANCZOS).save(
        os.path.join(ROOT, 'tools', 'art-src', 'cartoon', 'prospects', pid + '.webp'), 'WEBP', quality=90, method=6)
    print(pid, school.get(pid), cols)
