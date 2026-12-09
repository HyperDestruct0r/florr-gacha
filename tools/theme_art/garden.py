"""Garden theme: a sunlit fantasy garden. Original procedural artwork (no stock/copied imagery)."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from .common import *


def broadleaf(w, h, seed, flip=False, hue=0.0):
    rng = np.random.default_rng(seed)
    pal_dark = np.array([26, 66, 40]) + hue * np.array([10, 0, -10])
    pal_mid = np.array([58, 122, 52]) + hue * np.array([14, 0, -10])
    pal_lit = np.array([150, 198, 78]) + hue * np.array([16, 0, -10])
    pal_hi = np.array([226, 236, 150])
    bark = (70, 52, 38)
    bark_hi = (128, 96, 62)
    ss = 2

    def f(d, ss):
        S = ss
        cx = w / 2
        # trunk with gentle curve
        pts_l, pts_r = [], []
        for i in range(0, 41):
            t = i / 40
            y = h - t * h * 0.62
            off = math.sin(t * 2.6 + seed) * w * 0.028
            wid = w * (0.075 - 0.045 * t) * (1 + 0.5 * max(0, 0.12 - t) / 0.12)
            pts_l.append(((cx + off - wid) * S, y * S))
            pts_r.append(((cx + off + wid) * S, y * S))
        d.polygon(pts_l + pts_r[::-1], fill=bark)
        # lit side strip
        strip = [((x + 0.0) * 1, y) for x, y in pts_l[:: 1]]
        d.polygon([(pts_l[i][0], pts_l[i][1]) for i in range(len(pts_l))] +
                  [((pts_l[i][0] * 0.55 + pts_r[i][0] * 0.45), pts_l[i][1]) for i in range(len(pts_l) - 1, -1, -1)], fill=bark_hi)
        # roots
        for k in (-1, 1):
            d.polygon([((cx + k * w * 0.05) * S, (h - h * 0.12) * S), ((cx + k * w * 0.17) * S, h * S),
                       ((cx + k * w * 0.02) * S, h * S)], fill=bark)
        # canopy lobes
        lobes = []
        ex, ey, erx, ery = cx, h * 0.31, w * 0.34, h * 0.24
        for _ in range(34):
            a = rng.uniform(0, 2 * math.pi)
            r = math.sqrt(rng.uniform(0, 1))
            lx = ex + math.cos(a) * erx * r
            ly = ey + math.sin(a) * ery * r
            lr_ = rng.uniform(0.11, 0.17) * w
            lobes.append((min(max(lx, lr_ * 1.02), w - lr_ * 1.02), max(ly, lr_ * 0.95), lr_))
        lobes.sort(key=lambda t: t[1])
        # branches
        for lx, ly, lr in lobes[::3]:
            d.line([(cx * S, (h - h * 0.55) * S), (lx * S, ly * S)], fill=bark, width=int(w * 0.018 * S))
        for lx, ly, lr in lobes:
            yy = (ly - (ey - ery)) / (2 * ery)
            base_c = pal_dark * (1 - 0.0) + (pal_mid - pal_dark) * (0.25 + 0.5 * (1 - yy))
            d.ellipse([(lx - lr * 1.04) * S, (ly - lr * 0.86) * S, (lx + lr * 1.04) * S, (ly + lr * 0.98) * S], fill=(18, 48, 32))
            d.ellipse([(lx - lr) * S, (ly - lr * 0.9) * S, (lx + lr) * S, (ly + lr * 0.9) * S], fill=tuple(int(x) for x in base_c))
            r2 = lr * 0.78
            c2 = pal_mid + (pal_lit - pal_mid) * (0.2 + 0.6 * (1 - yy))
            d.ellipse([(lx - r2 + lr * 0.14) * S, (ly - r2 * 0.9 - lr * 0.16) * S, (lx + r2 + lr * 0.14) * S, (ly + r2 * 0.9 - lr * 0.16) * S], fill=tuple(int(x) for x in c2))
            r3 = lr * 0.5
            c3 = pal_lit + (pal_hi - pal_lit) * (0.15 + 0.6 * (1 - yy))
            d.ellipse([(lx - r3 + lr * 0.30) * S, (ly - r3 * 0.85 - lr * 0.32) * S, (lx + r3 + lr * 0.30) * S, (ly + r3 * 0.85 - lr * 0.32) * S], fill=tuple(int(x) for x in c3))
        # leaf speckles
        for _ in range(900):
            lx, ly, lr = lobes[rng.integers(0, len(lobes))]
            a = rng.uniform(0, 2 * math.pi)
            px, py = lx + math.cos(a) * lr * rng.uniform(.4, 1.05), ly + math.sin(a) * lr * rng.uniform(.4, .95)
            px = min(max(px, 4), w - 4)
            up = 1 - (py - (ey - ery)) / (2 * ery)
            c = pal_mid + (pal_hi - pal_mid) * np.clip(up * rng.uniform(.3, 1.0) + (0.35 if math.cos(a) > 0 else 0), 0, 1)
            if rng.random() < 0.55:
                c = pal_dark + (pal_mid - pal_dark) * rng.uniform(0, .8)
            s = rng.uniform(0.008, 0.018) * w
            d.polygon(rot_ellipse(px * S, py * S, s * S * 1.6, s * S * 0.8, rng.uniform(0, 3.14), 8), fill=tuple(int(x) for x in c))
        # hanging vines
        for _ in range(11):
            vx = cx + rng.uniform(-erx, erx) * 0.95
            vy = ey + ery * rng.uniform(0.2, 0.7)
            ln = rng.uniform(0.12, 0.34) * h
            sw = rng.uniform(0.01, 0.03) * w
            pts = []
            for i in range(0, 25):
                t = i / 24
                pts.append(((vx + math.sin(t * 5 + vx) * sw) * S, (vy + t * ln) * S))
            d.line(pts, fill=(44, 92, 46), width=max(1, int(w * 0.004 * S)))
            for i in range(2, 25, 3):
                px, py = pts[i]
                d.polygon(rot_ellipse(px, py, w * 0.012 * S, w * 0.006 * S, rng.uniform(0, 3.14), 8), fill=(88, 150, 62))

    sp = poly_sprite((w, h), f, ss=ss, blur=0.7)
    if flip:
        sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
    return sp


PETALS = [(240, 143, 176), (255, 138, 106), (255, 246, 230), (255, 217, 90), (183, 156, 255), (127, 180, 255), (232, 80, 91), (255, 190, 214)]


def draw_flower(d, x, y, s, kind, col, ss, rng):
    S = ss
    cx, cy = x * S, y * S
    if kind == 0:  # daisy
        n = 11
        for i in range(n):
            a = 2 * math.pi * i / n
            d.polygon(rot_ellipse(cx + math.cos(a) * s * .62 * S, cy + math.sin(a) * s * .62 * S, s * .5 * S, s * .17 * S, a, 10), fill=(255, 248, 235))
        d.ellipse([cx - s * .26 * S, cy - s * .26 * S, cx + s * .26 * S, cy + s * .26 * S], fill=(255, 205, 70))
    elif kind == 1:  # five-petal bloom
        dark = tuple(int(c * .78) for c in col)
        for i in range(5):
            a = 2 * math.pi * i / 5 + rng.uniform(-.1, .1)
            d.polygon(rot_ellipse(cx + math.cos(a) * s * .5 * S, cy + math.sin(a) * s * .5 * S, s * .55 * S, s * .42 * S, a, 14), fill=dark)
        for i in range(5):
            a = 2 * math.pi * i / 5 + rng.uniform(-.1, .1)
            d.polygon(rot_ellipse(cx + math.cos(a) * s * .46 * S, cy + math.sin(a) * s * .46 * S - s * .05 * S, s * .46 * S, s * .34 * S, a, 14), fill=col)
        d.ellipse([cx - s * .2 * S, cy - s * .2 * S, cx + s * .2 * S, cy + s * .2 * S], fill=(255, 216, 100))
    elif kind == 2:  # tulip
        dark = tuple(int(c * .72) for c in col)
        d.polygon(rot_ellipse(cx - s * .3 * S, cy, s * .34 * S, s * .62 * S, -.18, 14), fill=dark)
        d.polygon(rot_ellipse(cx + s * .3 * S, cy, s * .34 * S, s * .62 * S, .18, 14), fill=dark)
        d.polygon(rot_ellipse(cx, cy - s * .06 * S, s * .38 * S, s * .7 * S, 0, 14), fill=col)
        d.polygon(rot_ellipse(cx - s * .08 * S, cy - s * .2 * S, s * .12 * S, s * .3 * S, 0, 10), fill=tuple(min(255, int(c * 1.18 + 18)) for c in col))
    elif kind == 3:  # rose
        for i, k in enumerate((1.0, .78, .58, .4, .24)):
            c = tuple(int(max(0, min(255, col[j] * (.7 + .1 * i)))) for j in range(3))
            d.polygon(rot_ellipse(cx + (i % 2) * s * .04 * S, cy, s * k * S * .62, s * k * S * .56, i * .7, 16), fill=c)
    else:  # lavender spike
        for i in range(9):
            t = i / 8
            d.polygon(rot_ellipse(cx + math.sin(i * 1.6) * s * .06 * S, cy - t * s * 1.5 * S, s * .2 * S * (1 - t * .45), s * .14 * S, i * .5, 8), fill=(150, 120, 225) if i % 2 else (176, 146, 245))


def grass(d, x, y, h, bend, ss, c0, c1):
    S = ss
    wd = max(1.5, h * 0.09)
    steps = 7
    left, right = [], []
    for i in range(steps + 1):
        t = i / steps
        px = x + bend * t * t * h * .5
        py = y - t * h
        ww = wd * (1 - t) ** .8
        left.append(((px - ww) * S, py * S))
        right.append(((px + ww) * S, py * S))
    col = tuple(int(c0[j] + (c1[j] - c0[j]) * .55) for j in range(3))
    d.polygon(left + right[::-1], fill=col)


def big_leaf(d, x, y, s, ang, ss, col):
    S = ss
    d.polygon(rot_ellipse(x * S, y * S, s * S, s * .36 * S, ang, 22), fill=col)
    dark = tuple(int(c * .72) for c in col)
    ca, sa = math.cos(ang), math.sin(ang)
    d.line([((x - ca * s) * S, (y - sa * s) * S), ((x + ca * s) * S, (y + sa * s) * S)], fill=dark, width=max(1, int(s * .04 * S)))
    d.polygon(rot_ellipse((x + ca * s * .1) * S, (y + sa * s * .1 - s * .1) * S, s * .78 * S, s * .16 * S, ang, 18), fill=tuple(min(255, int(c * 1.15 + 14)) for c in col))


def render(W, H, seed=21):
    rng = np.random.default_rng(seed)
    portrait = H > W
    S = (W / 900 * 1.0) if portrait else H / 1080
    hz = 0.50 if not portrait else 0.46
    y0 = int(H * hz)

    # ---- sky -------------------------------------------------------------
    img = vgrad(W, H, [(0, '#3f93b4'), (0.2, '#78bfc4'), (0.36, '#d4eaaa'), (hz, '#ffe08a'), (1, '#ffe08a')])
    img = screen(img, glow(W, H, W * 0.60, H * 0.17, W * 0.55, H * 0.6, '#ffc86a', 1.0, 1.6))
    img = screen(img, glow(W, H, W * 0.60, H * 0.17, W * 0.13, H * 0.2, '#fff6d0', 0.95, 1.4))
    # soft clouds
    cl = fbm(W, H, 260 * S, seed + 1, 5, .55)
    cl2 = fbm(W, H, 90 * S, seed + 2, 4, .5)
    cm = np.clip((cl * .75 + cl2 * .25 - .58) * 3.2, 0, 1) * np.clip(1 - np.linspace(0, 1, H) / (hz + .05), 0, 1)[:, None] * .5
    arr = np.asarray(img).astype(np.float32)
    arr = arr * (1 - cm[..., None]) + np.array([255, 244, 220], np.float32) * cm[..., None]
    img = Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGB')

    # ---- far hills (aerial perspective) -------------------------------------
    layers = [('#8fb9a8', 0.045, 0.42, 1), ('#79ad8e', 0.06, 0.30, 2), ('#5f9b72', 0.07, 0.20, 3)]
    for i, (colr, amp, haze, sd) in enumerate(layers):
        prof = ridge_profile(W, y0 - H * (0.07 - i * 0.022), H * amp, .55, seed + 10 + sd)
        m = Image.new('L', (W, H), 0)
        dm = ImageDraw.Draw(m)
        dm.polygon([(x, prof[x]) for x in range(W)] + [(W, H), (0, H)], fill=255)
        tl = fbm(W, H, 14 * S, seed + 30 + sd, 3, .5)
        shade = vgrad(W, H, [(0, colr), (1, '#fbe6a2')])
        arrc = np.asarray(shade).astype(np.float32) * (0.9 + 0.2 * tl[..., None])
        sh = Image.fromarray(arrc.clip(0, 255).astype(np.uint8), 'RGB')
        img.paste(sh, (0, 0), m)
    # far great tree (fantasy landmark), hazy
    gt = broadleaf(int(430 * S), int(520 * S), seed + 77, hue=-0.2)
    gt = Image.blend(Image.new('RGBA', gt.size, (170, 205, 170, 0)), gt, 1)
    ga = np.asarray(gt).copy().astype(np.float32)
    ga[..., :3] = ga[..., :3] * 0.55 + np.array([190, 215, 175]) * 0.45
    gt = Image.fromarray(ga.astype(np.uint8), 'RGBA')
    gx = int(W * (0.64 if not portrait else 0.55)) - gt.width // 2
    over(img, gt, (gx, y0 - int(gt.height * 0.97)))
    img = screen(img, glow(W, H, gx + gt.width / 2, y0 - gt.height * .45, gt.width * .7, gt.height * .5, '#fff0b0', .22, 1.6))

    # ---- mossy archway in the middle distance -------------------------------
    ax, ay = (int(W * 0.30) if not portrait else int(W * 0.22)), y0 + int(18 * S)
    aw, ah = int(150 * S), int(210 * S)

    def arch(d, ss):
        s = ss
        stone, stone2 = (150, 156, 138), (118, 126, 112)
        d.rectangle([0, ah * .32 * s, aw * .2 * s, ah * s], fill=stone)
        d.rectangle([aw * .8 * s, ah * .32 * s, aw * s, ah * s], fill=stone2)
        d.pieslice([0, 0, aw * s, ah * .66 * s], 180, 360, fill=stone)
        d.pieslice([aw * .2 * s, aw * .2 * s, aw * .8 * s, ah * .66 * s + 0], 180, 360, fill=(0, 0, 0, 0))
        d.rectangle([aw * .2 * s, ah * .32 * s, aw * .8 * s, ah * s], fill=(0, 0, 0, 0))
        r = np.random.default_rng(5)
        for _ in range(260):
            px = r.uniform(0, aw)
            py = r.uniform(0, ah)
            on_stone = (px < aw * .2 or px > aw * .8 or py < ah * .34)
            if on_stone:
                c = (70 + r.integers(0, 50), 130 + r.integers(0, 50), 60 + r.integers(0, 30))
                d.polygon(rot_ellipse(px * s, py * s, 5 * s, 2.6 * s, r.uniform(0, 3), 8), fill=c)
        for _ in range(26):
            px, py = r.uniform(0, aw), r.uniform(0, ah * .5)
            d.ellipse([(px - 3) * s, (py - 3) * s, (px + 3) * s, (py + 3) * s], fill=PETALS[r.integers(0, len(PETALS))])
    asp = poly_sprite((aw, ah), arch)
    aa = np.asarray(asp).copy().astype(np.float32)
    aa[..., :3] = aa[..., :3] * .78 + np.array([205, 218, 180]) * .22
    over(img, Image.fromarray(aa.astype(np.uint8), 'RGBA'), (ax, ay - ah))

    # ---- meadow ground -----------------------------------------------------
    gnd = vgrad(W, H, [(hz - .02, '#b4d46c'), (hz + .1, '#7fb552'), (0.8, '#4a9040'), (1, '#2f7a3a')])
    gm = np.asarray(gnd).astype(np.float32)
    n1 = fbm(W, H, 110 * S, seed + 3, 5, .55)
    n2 = fbm(W, H, 24 * S, seed + 4, 3, .5)
    gm *= (0.82 + 0.34 * n1[..., None] + 0.08 * (n2[..., None] - .5))
    gm[..., 1] *= 1.0 + 0.08 * (n1 - .5)
    gnd = Image.fromarray(gm.clip(0, 255).astype(np.uint8), 'RGB')
    mm = Image.new('L', (W, H), 0)
    # soft rolling horizon of the meadow
    gprof = ridge_profile(W, y0 + 4 * S, 5 * S, .5, seed + 55)
    ImageDraw.Draw(mm).polygon([(x, gprof[x]) for x in range(W)] + [(W, H), (0, H)], fill=255)
    img.paste(gnd, (0, 0), mm)

    # winding stone path (center, kept calm)
    pm = Image.new('L', (W, H), 0)
    pd = ImageDraw.Draw(pm)
    L, R = [], []
    for i in range(0, 101):
        t = i / 100
        y = y0 + 6 * S + (H - y0 - 6 * S) * (t ** 1.55)
        wd = (0.012 + 0.30 * (t ** 1.45)) * W * (1 if not portrait else .8)
        cx = W * .5 + math.sin(t * 3.4 + .6) * W * 0.07 * (1 - t) ** .6 * (1.0 if not portrait else .6)
        L.append((cx - wd / 2, y))
        R.append((cx + wd / 2, y))
    pd.polygon(L + R[::-1], fill=255)
    stone = vgrad(W, H, [(hz, '#efdcae'), (1, '#c6ac78')])
    sa = np.asarray(stone).astype(np.float32) * (0.9 + 0.2 * fbm(W, H, 40 * S, seed + 9, 3, .5)[..., None])
    img.paste(Image.fromarray(sa.clip(0, 255).astype(np.uint8), 'RGB'), (0, 0), pm.filter(ImageFilter.GaussianBlur(.8)))
    # pebbles / flagstones
    pdraw = ImageDraw.Draw(img, 'RGBA')
    for _ in range(260):
        t = rng.uniform(.03, 1) ** .8
        y = y0 + 6 * S + (H - y0 - 6 * S) * (t ** 1.55)
        wd = (0.012 + 0.30 * (t ** 1.45)) * W * (1 if not portrait else .8)
        cx = W * .5 + math.sin(t * 3.4 + .6) * W * 0.07 * (1 - t) ** .6 * (1.0 if not portrait else .6)
        px = cx + rng.uniform(-.46, .46) * wd
        rr = (3 + 22 * t) * S * rng.uniform(.6, 1.1)
        shade = rng.integers(-14, 10)
        pdraw.ellipse([px - rr, y - rr * .38, px + rr, y + rr * .38], outline=(120, 100, 66, 110), fill=(226 + shade, 208 + shade, 166 + shade, 150))

    # distant wildflower speckle across the meadow
    sp = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sp)
    for _ in range(1500 if not portrait else 900):
        t = rng.uniform(0, 1) ** 1.4
        y = y0 + 8 * S + (H - y0) * t
        x = rng.uniform(0, W)
        rr = (1.2 + 3.4 * t) * S
        sd.ellipse([x - rr, y - rr, x + rr, y + rr], fill=PETALS[rng.integers(0, len(PETALS))] + (210,))
    sp = sp.filter(ImageFilter.GaussianBlur(.6))
    img.paste(sp.convert('RGB'), (0, 0), sp.split()[3])

    # hedges and shrubs along both sides, mid-distance
    def shrub(cx, cy, rw, rh, seed2):
        r = np.random.default_rng(seed2)

        def f(d, ss):
            s = ss
            for _ in range(46):
                px = rw * (.2 + .6 * r.random())
                py = rh * (.35 + .5 * r.random())
                rr = rw * r.uniform(.1, .2)
                c = (int(34 + r.integers(0, 22)), int(94 + r.integers(0, 40)), int(48 + r.integers(0, 22)))
                d.ellipse([(px - rr) * s, (py - rr * .85) * s, (px + rr) * s, (py + rr * .85) * s], fill=c)
            for _ in range(60):
                px = rw * (.12 + .76 * r.random())
                py = rh * (.18 + .55 * r.random())
                rr = rw * r.uniform(.04, .08)
                d.ellipse([(px - rr) * s, (py - rr) * s, (px + rr) * s, (py + rr) * s], fill=(120 + r.integers(0, 70), 180 + r.integers(0, 40), 86))
            for _ in range(22):
                px = rw * (.1 + .8 * r.random())
                py = rh * (.15 + .6 * r.random())
                draw_flower(d, px, py, rw * 0.04, int(r.integers(0, 2)), PETALS[r.integers(0, len(PETALS))], s, r)
        return poly_sprite((int(rw), int(rh)), f)
    for (fx, fy, fw, fh, sd2) in [(.19, 1.02, 300, 160, 1), (.38, 1.0, 200, 110, 2), (.78, 1.015, 320, 170, 3), (.63, 1.0, 190, 100, 4)]:
        if portrait and fx in (.38, .63):
            continue
        sh = shrub(0, 0, fw * S, fh * S, sd2)
        sh = Image.blend(Image.new('RGBA', sh.size, (0, 0, 0, 0)), sh, 1)
        shx, shy = int(W * fx - sh.width / 2), int(y0 + (H - y0) * (0.06 + 0.07 * (fy - 1) * 10) - sh.height * .62) + int(24 * S)
        over(img, sh, (shx, shy))

    # ---- framing trees -----------------------------------------------------
    tw, th = (int(W * 0.50), int(H * 1.14)) if not portrait else (int(W * 0.86), int(H * 0.66))
    tl = broadleaf(tw, th, seed + 101, hue=.1)
    tr = broadleaf(int(tw * .9), int(th * .98), seed + 102, flip=True, hue=-.1)
    over(img, tl, (int(-tw * (.20 if not portrait else .42)), int(-H * (.06 if not portrait else .02))))
    over(img, tr, (int(W - tr.width * (.80 if not portrait else .55)), int(-H * (.02 if not portrait else -.0))))

    # ---- light shafts + magical motes --------------------------------------
    shaft = Image.new('L', (W, H), 0)
    sd = ImageDraw.Draw(shaft)
    for i in range(7):
        x0 = W * (0.40 + i * 0.065) + rng.uniform(-30, 30) * S
        wd = rng.uniform(30, 90) * S
        sd.polygon([(x0, -20), (x0 + wd, -20), (x0 - W * 0.22 + wd * 1.9, H * .98), (x0 - W * 0.22 - wd * .4, H * .98)], fill=int(rng.integers(90, 190)))
    shaft = shaft.filter(ImageFilter.GaussianBlur(26 * S))
    sh_arr = np.asarray(shaft).astype(np.float32) / 255 * .46
    sh_arr *= (0.55 + 0.45 * fbm(W, H, 170 * S, seed + 12, 3, .5))
    sh_arr *= np.clip(1.25 - np.linspace(0, 1, H), 0, 1)[:, None]
    lay = (sh_arr[..., None] * np.array([255, 226, 150])[None, None, :]).clip(0, 255).astype(np.uint8)
    img = screen(img, Image.fromarray(lay, 'RGB'))
    mot = Image.new('RGB', (W, H), (0, 0, 0))
    md = ImageDraw.Draw(mot)
    for _ in range(90 if not portrait else 60):
        x = rng.uniform(0, W)
        y = rng.uniform(H * .12, H * .88)
        rr = rng.uniform(1.5, 4.8) * S
        col = [(255, 226, 140), (255, 240, 190), (190, 255, 210), (255, 200, 230)][rng.integers(0, 4)]
        md.ellipse([x - rr, y - rr, x + rr, y + rr], fill=col)
    mot_b = mot.filter(ImageFilter.GaussianBlur(5 * S))
    img = screen(img, mot_b)
    img = screen(img, mot.filter(ImageFilter.GaussianBlur(.9)).point(lambda v: int(v * .7)))

    # ---- foreground flowers / grass / leaves -------------------------------
    ss = 2
    fgH = int(H - y0 * 0.98)
    fg = Image.new('RGBA', (W * ss, fgH * ss), (0, 0, 0, 0))
    near = Image.new('RGBA', (W * ss, fgH * ss), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fg)
    nd = ImageDraw.Draw(near)
    oy = int(y0 * 0.98)
    cluster = lambda: (rng.choice([rng.beta(1.7, 5.0), 1 - rng.beta(1.7, 5.0)]))
    items = []
    for _ in range(430 if not portrait else 300):
        t = rng.uniform(.0, 1) ** .72
        x = cluster() * W
        cxp = W * .5
        pw = (0.012 + .30 * t ** 1.45) * W * .6
        if abs(x - cxp) < pw and rng.random() < .93:
            continue
        items.append((t, x))
    items.sort()
    for t, x in items:
        y = y0 + 10 * S + (H - y0 - 10 * S) * t ** 1.3
        sc = (.22 + 1.55 * t ** 1.35) * S
        kind = int(rng.choice([0, 1, 1, 2, 3, 4], p=[.22, .26, .2, .12, .1, .1]))
        col = PETALS[int(rng.integers(0, len(PETALS)))]
        stem_h = (26 + 70 * rng.random()) * sc
        target = nd if t > .86 else fd
        stem_col = (50 + int(rng.integers(0, 20)), 120 + int(rng.integers(0, 40)), 58)
        bend = rng.uniform(-.3, .3)
        target.line([(x * ss, (y - oy) * ss), ((x + bend * stem_h) * ss, (y - oy - stem_h) * ss)], fill=stem_col, width=max(1, int(2.0 * sc * ss)))
        if rng.random() < .6:
            big_leaf(target, x + bend * stem_h * .35, y - oy - stem_h * .35, 16 * sc, rng.uniform(-2.6, -.5), ss, (56, 132, 60))
        draw_flower(target, x + bend * stem_h, y - oy - stem_h, 13 * sc, kind, col, ss, rng)
    # grass
    for _ in range(1700 if not portrait else 1100):
        t = rng.uniform(.0, 1) ** .8
        x = cluster() * W if rng.random() < .85 else rng.uniform(0, W)
        if abs(x - W * .5) < (0.012 + .30 * t ** 1.45) * W * .56:
            continue
        y = y0 + 10 * S + (H - y0 - 10 * S) * t ** 1.3
        sc = (.25 + 1.5 * t ** 1.3) * S
        target = nd if t > .88 else fd
        grass(target, x, y - oy, (20 + 46 * rng.random()) * sc, rng.uniform(-1, 1), ss, (34, 96, 44), (150, 206, 82))
    for k in range(10):
        side = -1 if k % 2 else 1
        x = (0.05 if side < 0 else .95) * W + rng.uniform(-.06, .06) * W
        big_leaf(nd, x, (fgH - rng.uniform(0, 80 * S)), 110 * S * rng.uniform(.7, 1.2), rng.uniform(-2.4, -.7), ss, (44 + int(rng.integers(0, 20)), 120 + int(rng.integers(0, 30)), 58))
    fg = fg.resize((W, fgH), Image.LANCZOS)
    near = near.resize((W, fgH), Image.LANCZOS)
    near_b = near.filter(ImageFilter.GaussianBlur(3.2 * S))
    over(img, fg, (0, oy))
    over(img, near_b, (0, oy))

    # ---- finishing ---------------------------------------------------------
    img = screen(img, glow(W, H, W * .5, H * .96, W * .7, H * .25, '#ffe8a8', .10, 2.0))
    img = vignette(img, .36, 2.0)
    img = calm_center(img, .14, .24)
    img = tone(img, 1.06, 1.16, .98)
    return dither(img, .8, seed)
