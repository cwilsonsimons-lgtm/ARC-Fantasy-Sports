"""Put a transparent cartoon portrait in front of a night-stadium background in
his team's colors, drawn in code (no image generation).

  python3 tools/stadium-bg.py <portrait.png|webp> <NFL team | "#primary,#secondary"> <out.webp>

The background: a dark sky that glows in the team's colors, two banks of
stadium lights with light rays, the upper deck with the crowd as little lights,
and some sparkle. The same player always gets the same sparkle pattern.
"""
import sys, math, random, zlib
from PIL import Image, ImageDraw, ImageFilter, ImageChops

# Primary and secondary color for every NFL team.
TEAM = {
    'ARI': ('#97233F', '#FFB612'), 'ATL': ('#A71930', '#000000'), 'BAL': ('#241773', '#9E7C0C'), 'BUF': ('#00338D', '#C60C30'),
    'CAR': ('#0085CA', '#101820'), 'CHI': ('#0B162A', '#C83803'), 'CIN': ('#FB4F14', '#000000'), 'CLE': ('#FF3C00', '#311D00'),
    'DAL': ('#003594', '#869397'), 'DEN': ('#FB4F14', '#002244'), 'DET': ('#0076B6', '#B0B7BC'), 'GB': ('#203731', '#FFB612'),
    'HOU': ('#03202F', '#A71930'), 'IND': ('#002C5F', '#A2AAAD'), 'JAX': ('#006778', '#D7A22A'), 'KC': ('#E31837', '#FFB81C'),
    'LAR': ('#003594', '#FFA300'), 'LA': ('#003594', '#FFA300'), 'LAC': ('#0080C6', '#FFC20E'), 'LV': ('#A5ACAF', '#000000'),
    'MIA': ('#008E97', '#FC4C02'), 'MIN': ('#4F2683', '#FFC62F'), 'NE': ('#002244', '#C60C30'), 'NO': ('#D3BC8D', '#101820'),
    'NYG': ('#0B2265', '#A71930'), 'NYJ': ('#125740', '#FFFFFF'), 'PHI': ('#004C54', '#A5ACAF'), 'PIT': ('#FFB612', '#101820'),
    'SEA': ('#002244', '#69BE28'), 'SF': ('#AA0000', '#B3995D'), 'TB': ('#D50A0A', '#34302B'), 'TEN': ('#4B92DB', '#0C2340'),
    'WAS': ('#5A1414', '#FFB612'),
}

def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
def glowy(c):  # make sure a dark team color still glows
    m = max(c)
    return c if m > 150 else tuple(min(255, int(v * 150 / max(m, 1)) + 40) for v in c)

def colors(team):  # an NFL team code, or "#primary,#secondary" (e.g. a college)
    return tuple(team.split(',')[:2]) if team.startswith('#') else TEAM.get(team, ('#243049', '#F7C948'))

def background(team, size, seed):
    p, s = (rgb(x) for x in colors(team))
    gp, gs = glowy(p), glowy(s)
    rnd = random.Random(seed)
    W = H = size
    night = (6, 9, 20)
    img = Image.new('RGB', (W, H), night)
    px = img.load()
    # sky: dark at the top, team glow rising from behind the stands
    for y in range(H):
        t = y / H
        row = mix(night, mix(gp, night, .55), min(1, t * 1.25) ** 1.6)
        for x in range(W):
            px[x, y] = row
    glow = Image.new('RGB', (W, H), (0, 0, 0)); g = ImageDraw.Draw(glow)
    for cx, col in ((W * .18, gp), (W * .82, gs)):
        for r in range(int(W * .55), 0, -6):
            a = 1 - r / (W * .55)
            g.ellipse((cx - r, H * .42 - r * .8, cx + r, H * .42 + r * .8), fill=mix((0, 0, 0), col, a * .55))
    img = ImageChops.screen(img, glow.filter(ImageFilter.GaussianBlur(W / 20)))

    # light rays from the two light banks
    rays = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(rays)
    banks = [(W * .14, H * .16), (W * .86, H * .16)]
    for bx, by in banks:
        for k in range(7):
            ang = math.radians(rnd.uniform(55, 125))
            L = H * 1.3
            spread = rnd.uniform(.03, .07)
            pts = [(bx, by), (bx + L * math.cos(ang - spread), by + L * math.sin(ang - spread)), (bx + L * math.cos(ang + spread), by + L * math.sin(ang + spread))]
            d.polygon(pts, fill=(38, 40, 52))
    img = ImageChops.screen(img, rays.filter(ImageFilter.GaussianBlur(W / 60)))

    # the light banks themselves: a grid of bright lamps with a halo
    lamps = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(lamps)
    for bx, by in banks:
        for i in range(4):
            for j in range(2):
                x, y = bx - W * .05 + i * W * .033, by - H * .02 + j * H * .03
                d.ellipse((x - W * .012, y - W * .012, x + W * .012, y + W * .012), fill=(255, 250, 225))
    halo = lamps.filter(ImageFilter.GaussianBlur(W / 25))
    img = ImageChops.screen(img, halo); img = ImageChops.screen(img, halo)
    img = ImageChops.screen(img, lamps.filter(ImageFilter.GaussianBlur(1)))

    # upper deck: a dark curved band of stands with the crowd as tiny lights
    stands = Image.new('L', (W, H), 0); d = ImageDraw.Draw(stands)
    top = H * .50
    d.polygon([(0, top + H * .06), (W * .5, top), (W, top + H * .06), (W, H), (0, H)], fill=255)
    deck = Image.new('RGB', (W, H), mix(night, gp, .18))
    dd = ImageDraw.Draw(deck)
    for row in range(16):
        y0 = top + H * .02 + row * H * .028
        for k in range(int(W / 5)):
            x = rnd.uniform(0, W); y = y0 + rnd.uniform(-2, 2) + abs(x - W / 2) / W * H * .12
            c = mix(rnd.choice([gp, gs, (255, 255, 255)]), night, rnd.uniform(.25, .75))
            dd.point((x, y), fill=c)
    # rails between the tiers
    for f in (.6, .72):
        y = H * f
        dd.line([(0, y + H * .04), (W / 2, y - H * .02), (W, y + H * .04)], fill=mix(night, gs, .35), width=max(1, W // 170))
    img.paste(deck, (0, 0), stands)

    # sparkle / bokeh in the team colors
    spark = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(spark)
    for _ in range(34):
        x, y, r = rnd.uniform(0, W), rnd.uniform(0, H * .55), rnd.uniform(W * .004, W * .014)
        d.ellipse((x - r, y - r, x + r, y + r), fill=mix(rnd.choice([gp, gs, (255, 255, 255)]), (0, 0, 0), rnd.uniform(.1, .5)))
    img = ImageChops.screen(img, spark.filter(ImageFilter.GaussianBlur(1.2)))
    # darken the edges so the player pops
    vig = Image.new('L', (W, H), 0); d = ImageDraw.Draw(vig)
    d.ellipse((-W * .15, -H * .1, W * 1.15, H * 1.2), fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(W / 8))
    return Image.composite(img, Image.new('RGB', (W, H), night), vig)

def main(src, team, out, size=512, img=None):
    # img: the portrait already opened (and fixed) by the caller; src still picks the scene
    fg = (img or Image.open(src)).convert('RGBA').resize((size, size), Image.LANCZOS)
    bg = background(team, size, zlib.crc32(src.encode()) & 0xffffffff).convert('RGBA')
    # soft rim light so the cutout sits in the scene
    a = fg.split()[3]
    rim = Image.new('RGBA', (size, size), glowy(rgb(colors(team)[1])) + (0,))
    rim.putalpha(a.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(6)).point(lambda v: v * .55))
    bg.alpha_composite(rim)
    bg.alpha_composite(fg)
    bg.convert('RGB').save(out, 'WEBP', quality=88, method=6)

if __name__ == '__main__':
    main(*sys.argv[1:4])
