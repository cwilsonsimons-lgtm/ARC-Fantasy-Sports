"""Put a transparent cartoon wrestler in front of a wrestling ring under arena
lights, drawn in code (no image generation).

  python3 tools/ring-bg.py <portrait.png> <out.webp> ["#accent"]

The background: a dark arena with a spotlight cone and haze, the crowd as
camera flashes, the turnbuckle and three ropes behind him, and the ring apron.
"""
import sys, math, random, zlib
from PIL import Image, ImageDraw, ImageFilter, ImageChops

def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def background(size, accent, seed):
    rnd = random.Random(seed)
    W = H = size
    night = (8, 7, 18)
    acc = rgb(accent)
    img = Image.new('RGB', (W, H), night)
    d = ImageDraw.Draw(img)
    # arena glow in the accent color, low behind the ring
    glow = Image.new('RGB', (W, H), (0, 0, 0)); g = ImageDraw.Draw(glow)
    for r in range(int(W * .7), 0, -8):
        a = 1 - r / (W * .7)
        g.ellipse((W / 2 - r, H * .62 - r * .55, W / 2 + r, H * .62 + r * .55), fill=mix((0, 0, 0), acc, a * .5))
    img = ImageChops.screen(img, glow.filter(ImageFilter.GaussianBlur(W / 16)))
    # spotlight cone from above
    cone = Image.new('RGB', (W, H), (0, 0, 0)); c = ImageDraw.Draw(cone)
    c.polygon([(W * .44, 0), (W * .56, 0), (W * .86, H), (W * .14, H)], fill=(70, 66, 80))
    img = ImageChops.screen(img, cone.filter(ImageFilter.GaussianBlur(W / 14)))
    # crowd: camera flashes and phone lights in the dark stands
    flash = Image.new('RGB', (W, H), (0, 0, 0)); f = ImageDraw.Draw(flash)
    for _ in range(170):
        x, y = rnd.uniform(0, W), rnd.uniform(H * .05, H * .5)
        r = rnd.choice([1, 1, 1.5, 2, 3])
        col = rnd.choice([(255, 255, 255), (255, 240, 200), acc])
        f.ellipse((x - r, y - r, x + r, y + r), fill=mix((0, 0, 0), col, rnd.uniform(.35, 1)))
    img = ImageChops.screen(img, flash.filter(ImageFilter.GaussianBlur(.8)))
    d = ImageDraw.Draw(img)
    # ring: corner post and three ropes (red, white, blue) running back to it
    post = (W * .5, H * .5)
    for side in (-1, 1):
        for k, col in enumerate([(214, 40, 40), (235, 235, 240), (40, 80, 210)]):
            y = H * (.56 + k * .075)
            d.line([(W * .5, y - H * .05), (W * .5 + side * W * .62, y + H * .03)], fill=(20, 20, 26), width=max(4, W // 60))
            d.line([(W * .5, y - H * .05), (W * .5 + side * W * .62, y + H * .03)], fill=col, width=max(3, W // 85))
    d.rectangle((W * .485, H * .45, W * .515, H * .8), fill=(30, 30, 38))
    for k, col in enumerate([(214, 40, 40), (235, 235, 240), (40, 80, 210)]):
        y = H * (.51 + k * .075)
        d.rounded_rectangle((W * .47, y, W * .53, y + H * .045), radius=W // 100, fill=col, outline=(15, 15, 20), width=2)
    # ring apron at the bottom
    d.rectangle((0, H * .82, W, H), fill=mix(night, acc, .25))
    d.line([(0, H * .82), (W, H * .82)], fill=mix(acc, (255, 255, 255), .3), width=max(2, W // 140))
    # vignette so the wrestler pops
    vig = Image.new('L', (W, H), 0); v = ImageDraw.Draw(vig)
    v.ellipse((-W * .2, -H * .15, W * 1.2, H * 1.25), fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(W / 7))
    return Image.composite(img, Image.new('RGB', (W, H), night), vig)

def main(src, out, accent='#C8102E', size=512):
    fg = Image.open(src).convert('RGBA').resize((size, size), Image.LANCZOS)
    bg = background(size, accent, zlib.crc32(src.encode()) & 0xffffffff).convert('RGBA')
    a = fg.split()[3]
    rim = Image.new('RGBA', (size, size), rgb(accent) + (0,))
    rim.putalpha(a.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(6)).point(lambda x: x * .55))
    bg.alpha_composite(rim); bg.alpha_composite(fg)
    bg.convert('RGB').save(out, 'WEBP', quality=88, method=6)

if __name__ == '__main__':
    main(*sys.argv[1:4])
