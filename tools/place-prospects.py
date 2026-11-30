"""Put the cartoon prospect portraits on the site: each transparent PNG from
tools/cartoon-prospects.mjs goes in front of a stadium in his school's colors
(tools/stadium-bg.py) and replaces docs/art/prospects/<id>.webp. The transparent
original is kept in tools/art-src/cartoon/prospects/.

  python3 tools/place-prospects.py <dir with <id>.png files>
"""
import sys, os, glob, importlib.util
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('bg', os.path.join(ROOT, 'tools', 'stadium-bg.py'))
bg = importlib.util.module_from_spec(spec); spec.loader.exec_module(bg)

SCHOOL = {  # primary, secondary
    'Ohio State': '#BB0000,#666666', 'Indiana': '#990000,#EEEDEB', 'Oklahoma State': '#FF7300,#000000',
    'Texas': '#BF5700,#FFFFFF', 'Florida': '#0021A5,#FA4616', 'Oregon': '#154733,#FEE123', 'Ole Miss': '#CE1126,#14213D',
    'Missouri': '#F1B82D,#000000', 'Miami': '#F47321,#005030', 'Rutgers': '#CC0033,#111111', 'LSU': '#461D7C,#FDD023', 'Notre Dame': '#0C2340,#C99700',
}
import re
src = open(os.path.join(ROOT, 'docs', 'prospects.js')).read()
school = dict(re.findall(r"id: '([^']+)', name: (?:'[^']+'|\"[^\"]+\"), pos: '[^']+', school: '([^']+)'", src))

os.makedirs(os.path.join(ROOT, 'tools', 'art-src', 'cartoon', 'prospects'), exist_ok=True)
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.png'))):
    pid = os.path.basename(f)[:-4]
    cols = SCHOOL.get(school.get(pid, ''), '#243049,#F7C948')
    bg.main(f, cols, os.path.join(ROOT, 'docs', 'art', 'prospects', pid + '.webp'))
    Image.open(f).convert('RGBA').resize((768, 768), Image.LANCZOS).save(
        os.path.join(ROOT, 'tools', 'art-src', 'cartoon', 'prospects', pid + '.webp'), 'WEBP', quality=90, method=6)
    print(pid, school.get(pid), cols)
