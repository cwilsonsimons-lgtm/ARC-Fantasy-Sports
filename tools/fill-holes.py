"""See-through teeth, eyes and jersey trim in the cartoon portraits.

The image model's transparent background sometimes eats white areas inside the
figure (teeth, eye whites, white jersey stripes, collars, logos), so the stadium
shows through them. fix(img, key) turns those enclosed see-through holes back to
white. Some holes really are background (the gap between locs, the inside of an
earring) and must stay open, so each hole gets a call:
  - tools/art-refs/holes.json decides it when it lists the hole:
      {"<id>": {"fill": [[x, y], ...], "keep": [[x, y], ...]}}
    with each hole's center as a fraction of the image width and height;
  - otherwise holes ringed by hair (dark, colorless pixels) stay open and the
    rest are filled. That guess misses white stripes on black or navy jerseys and
    gaps in light hair, so look at new portraits before they go on the site.

  python3 tools/fill-holes.py <id or image> ...   list each hole and the call made
"""
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, 'tools', 'art-refs', 'holes.json')
SIZE = 768          # holes are judged at the size of the kept masters
TOL = 0.015         # how close a listed center must be to a hole's center

def _calls():
    try:
        return json.load(open(REF))
    except (OSError, ValueError):
        return {}

def holes(img):
    """The enclosed see-through holes of a portrait (resized to SIZE)."""
    img = img.convert('RGBA')
    if img.size != (SIZE, SIZE):
        img = img.resize((SIZE, SIZE), Image.LANCZOS)
    im = np.array(img).astype(np.int32); a = im[..., 3]
    low = a < 250
    lab, _ = ndimage.label(low)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])).tolist()) - {0}
    # The real background is the biggest region touching the frame. Small ones that
    # touch the frame low in the picture are sleeve stripes the bust's crop cut
    # open: treat them as holes too.
    sizes = ndimage.sum(low, lab, list(border)) if border else []
    main = max(zip(sizes, border))[1] if border else None
    for i, n in zip(list(border), sizes):
        if i == main or n > 0.04 * SIZE * SIZE: continue
        ys = np.where(lab == i)[0]
        if ys.mean() > 0.55 * SIZE: border.discard(i)
    out = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if i in border or sl is None:
            continue
        y0, y1 = max(0, sl[0].start - 8), min(SIZE, sl[0].stop + 8)
        x0, x1 = max(0, sl[1].start - 8), min(SIZE, sl[1].stop + 8)
        m = lab[y0:y1, x0:x1] == i; aa = a[y0:y1, x0:x1]
        if (m & (aa < 128)).sum() < 20:       # a few soft pixels: leave alone
            continue
        ring = ndimage.binary_dilation(m, iterations=7) & ~m & (aa >= 250)
        rgb = im[y0:y1, x0:x1, :3][ring]
        hair = float(((rgb.max(1) < 80) & (rgb.max(1) - rgb.min(1) < 40)).mean()) if len(rgb) else 1.0
        ys, xs = np.where(m)
        out.append({'i': i, 'x': (xs.mean() + x0) / SIZE, 'y': (ys.mean() + y0) / SIZE,
                    'px': int(m.sum()), 'hair': round(hair, 2)})
    return img, lab, out

def decide(key, regs):
    """Mark each hole fill=True/False and say why."""
    c = _calls().get(str(key), {})
    for r in regs:
        r['fill'], r['why'] = r['hair'] < 0.5, 'guess'
        for verdict in ('fill', 'keep'):
            for x, y in c.get(verdict, []):
                if abs(r['x'] - x) <= TOL and abs(r['y'] - y) <= TOL:
                    r['fill'], r['why'] = verdict == 'fill', 'holes.json'
    return regs

def fix(img, key=None):
    """The portrait at SIZE with its see-through teeth, eyes and trim made white."""
    img, lab, regs = holes(img)
    decide(key, regs)
    todo = [r['i'] for r in regs if r['fill']]
    if not todo:
        return img
    im = np.array(img).astype(np.float32)
    m = np.isin(lab, todo)
    k = (im[..., 3][m] / 255.0)[:, None]
    im[..., :3][m] = im[..., :3][m] * k + 255 * (1 - k)
    im[..., 3][m] = 255
    return Image.fromarray(im.astype(np.uint8), 'RGBA')

if __name__ == '__main__':
    for arg in sys.argv[1:]:
        path = arg if os.path.exists(arg) else os.path.join(ROOT, 'tools', 'art-src', 'cartoon', arg + '.webp')
        key = os.path.basename(path).split('.')[0]
        _, _, regs = holes(Image.open(path))
        for r in decide(key, regs):
            print(f"{key}  at ({r['x']:.3f}, {r['y']:.3f})  {r['px']}px  hair {r['hair']}  -> {'fill' if r['fill'] else 'keep'} ({r['why']})")
