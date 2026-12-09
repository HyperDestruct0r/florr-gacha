"""Winter theme: a frozen twilight valley. Original procedural artwork (no stock/copied imagery)."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from .common import *


def conifer(w, h, seed, snow=1.0, flip=False, tint=0.0):
    rng = np.random.default_rng(seed)
    tiers = int(rng.integers(8, 11))

    def f(d, ss):
        S = ss
        cx = w / 2
        d.rectangle([(cx - w * .035) * S, (h * .86) * S, (cx + w * .035) * S, h * S], fill=(34, 28, 30))
        for i in range(tiers):
            t0 = i / tiers
            top = h * (0.02 + 0.84 * t0 ** 1.05)
            bot = h * (0.02 + 0.84 * ((i + 1.55) / tiers) ** 1.05)
            bot = min(bot, h * .93)
            half = w * (0.10 + 0.40 * ((i + 1.2) / (tiers + .2)))
            # dark needles (zigzag lower edge)
            pts = [(cx * S, top * S)]
            n = 9
            for k in range(n + 1):
                x = cx - half + 2 * half * k / n
                y = bot + (h * .018 if k % 2 else -h * .006) * (1 + rng.random() * .6)
                pts.append((x * S, y * S))
            d.polygon(pts, fill=(16, 44, 54))
            # lit left face
            pts2 = [(cx * S, top * S)] + [(p[0], p[1]) for p in pts[1:n // 2 + 2]] + [(cx * S, (bot - h * .01) * S)]
            d.polygon(pts2, fill=(30, 84, 88))
            if snow > 0:
                sb = top + (bot - top) * (0.70 + .08 * rng.random())
                half2 = half * (sb - top) / (bot - top) * 0.96
                sp = [(cx * S, (top - h * .004) * S)]
                m = 8
                for k in range(m + 1):
                    x = cx - half2 + 2 * half2 * k / m
                    y = sb + (h * .02 if k % 2 else -h * .004) * (1 + rng.random() * .7)
                    sp.append((x * S, y * S))
                d.polygon(sp, fill=(226, 240, 252))
                sh = [(cx * S, top * S)] + [(p[0], p[1]) for p in sp[m // 2 + 1:]] + [(cx * S, sb * S)]
                d.polygon(sh, fill=(150, 182, 214))
                for _ in range(5):
                    px = cx + rng.uniform(-half2, half2) * .95
                    py = sb + rng.uniform(-.01, .02) * h
                    rr = rng.uniform(.012, .03) * w
                    d.ellipse([(px - rr) * S, (py - rr * .7) * S, (px + rr) * S, (py + rr * .7) * S], fill=(238, 247, 255))
        d.polygon([(cx * S, 0), ((cx - w * .02) * S, h * .05 * S), ((cx + w * .02) * S, h * .05 * S)], fill=(236, 246, 255))

    sp = poly_sprite((w, h), f, ss=2, blur=0.5)
    if flip:
        sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
    return sp


def crystal_cluster(w, h, seed):
    rng = np.random.default_rng(seed)

    def f(d, ss):
        S = ss
        items = []
        for i in range(int(rng.integers(6, 10))):
            bx = w * (.14 + .72 * rng.random())
            ht = h * rng.uniform(.34, 1.0) * (1.0 - .45 * abs(bx / w - .5))
            wd = w * rng.uniform(.07, .14)
            tilt = (bx / w - .5) * -.55 + rng.uniform(-.14, .14)
            items.append((ht, bx, wd, tilt))
        items.sort(key=lambda t: t[0])
        for ht, bx, wd, tilt in items:
            tx, ty = bx + math.sin(tilt) * ht, h - math.cos(tilt) * ht
            c, s_ = math.cos(tilt), math.sin(tilt)
            L = (bx - wd * c, h - wd * s_ * -.0)
            Rr = (bx + wd * c, h)
            L = (bx - wd, h)
            mid = (bx + wd * .05, h)
            sh = ((tx + L[0] - bx) * .5 + tx * .5, (ty + h * .0) + ht * .0)
            # left facet, right facet, tip
            tipL = (tx - wd * .55, ty + ht * .12)
            tipR = (tx + wd * .55, ty + ht * .12)
            d.polygon([(L[0] * S, L[1] * S), (tipL[0] * S, tipL[1] * S), (tx * S, ty * S), (mid[0] * S, (mid[1]) * S)], fill=(158, 222, 246, 226))
            d.polygon([(mid[0] * S, mid[1] * S), (tx * S, ty * S), (tipR[0] * S, tipR[1] * S), ((bx + wd) * S, h * S)], fill=(70, 150, 214, 226))
            d.polygon([(tipL[0] * S, tipL[1] * S), (tx * S, ty * S), (tipR[0] * S, tipR[1] * S), (tx * S, (ty + ht * .2) * S)], fill=(214, 244, 255, 235))
            d.line([(mid[0] * S, mid[1] * S), (tx * S, ty * S)], fill=(235, 250, 255, 255), width=max(1, int(wd * .06 * S)))
            d.line([(L[0] * S, L[1] * S), (tipL[0] * S, tipL[1] * S), (tx * S, ty * S)], fill=(255, 255, 255, 190), width=max(1, int(wd * .05 * S)))
        # frost mound
        d.ellipse([(-w * .05) * S, (h * .93) * S, (w * 1.05) * S, (h * 1.25) * S], fill=(232, 244, 252, 255))
    return poly_sprite((w, h), f, ss=2, blur=0.4)


def render(W, H, seed=33):
    rng = np.random.default_rng(seed)
    portrait = H > W
    S = (W / 900.0) if portrait else H / 1080.0
    hz = 0.52 if not portrait else 0.48
    y0 = int(H * hz)

    # ---- twilight sky ----------------------------------------------------
    img = vgrad(W, H, [(0, '#07142e'), (0.18, '#12305e'), (0.36, '#2f6296'), (hz - .05, '#8fc6e3'), (hz, '#d4eefa'), (1, '#d4eefa')])
    # aurora ribbons (subtle)
    au = np.zeros((H, W, 3), np.float32)
    xs = np.arange(W)
    ys = np.arange(H)[:, None]
    for k, (col, yc, amp, ph, th) in enumerate([((70, 235, 190), .20, .05, 0.0, .035), ((110, 150, 255), .27, .045, 1.7, .03), ((170, 120, 255), .15, .04, 3.1, .025)]):
        curve = (yc + amp * np.sin(xs / W * 5.2 + ph) + .02 * np.sin(xs / W * 13 + ph * 2)) * H
        prof = np.exp(-((ys - curve[None, :]) / (th * H)) ** 2)
        streak = .55 + .45 * fbm(W, 1, 40 * S, seed + 70 + k, 4)[0][None, :]
        au += prof[..., None] * streak[..., None] * np.array(col, np.float32)[None, None, :] * .55
    aur = Image.fromarray(au.clip(0, 255).astype(np.uint8), 'RGB').filter(ImageFilter.GaussianBlur(9 * S))
    aur = Image.fromarray((np.asarray(aur).astype(np.float32) * .55).astype(np.uint8), 'RGB')
    img = screen(img, aur)
    # stars
    st = Image.new('RGB', (W, H), (0, 0, 0))
    sd = ImageDraw.Draw(st)
    for _ in range(260 if not portrait else 200):
        x = rng.uniform(0, W)
        y = rng.uniform(0, H * .36) ** 1 if rng.random() < .8 else rng.uniform(0, H * .46)
        v = int(rng.uniform(110, 255) * (1 - y / (H * .5)))
        rr = rng.choice([.8, 1.0, 1.4]) * max(1, S)
        sd.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(v, v, min(255, v + 18)))
    img = screen(img, st)
    # moon
    mx, my = W * (0.34 if not portrait else .62), H * (0.17 if not portrait else .13)
    img = screen(img, glow(W, H, mx, my, W * .38, H * .46, '#7fb6ff', .42, 2.0))
    img = screen(img, glow(W, H, mx, my, 48 * S, 48 * S, '#f4fbff', 1.0, .5))
    md = Image.new('RGB', (W, H), (0, 0, 0))
    ImageDraw.Draw(md).ellipse([mx - 24 * S, my - 24 * S, mx + 24 * S, my + 24 * S], fill=(246, 250, 255))
    img = screen(img, md)

    # ---- mountain ranges ---------------------------------------------------
    ranges = [(.145, .30, '#3a5e8e', '#a6cdee', 1), (.095, .22, '#2a4a78', '#c4e4f8', 2), (.05, .15, '#1d3a64', '#d8f0fc', 3)]
    for i, (hh, rough_, shadow, lit, sd_) in enumerate(ranges):
        prof = ridge_profile(W, y0 - H * (0.05 + (2 - i) * .0) - H * (.02 * (2 - i)), H * hh, .5, seed + 20 + sd_, drift=H * .03 * (1 if i % 2 else -1))
        prof = np.convolve(np.pad(prof, 6, mode='edge'), np.ones(7) / 7, mode='same')[6:-6]
        prof = np.minimum(prof, y0 - 4)
        YY = np.arange(H)[:, None].astype(np.float32)
        dpt = YY - prof[None, :].astype(np.float32)
        mask = (dpt >= 0)
        slope = np.gradient(prof)
        slope = np.convolve(slope, np.ones(int(max(9, 70 * S))) / int(max(9, 70 * S)), mode='same')
        litf = np.clip(-slope * 1.4 + .55, 0, 1)[None, :]
        crest = np.exp(-np.clip(dpt, 0, None) / (H * (.07 + .04 * i)) * (0.8 + .6 * fbm(W, H, 45 * S, seed + 95 + sd_, 3)))
        k = np.clip(litf * crest * 1.25, 0, 1) * (0.7 + .3 * fbm(W, H, 30 * S, seed + 90 + sd_, 3)[...])
        base = hexc(shadow)
        lc = hexc(lit)
        # base color fades to haze toward the horizon (aerial perspective)
        hazef = np.clip((YY - (y0 - H * .22)) / (H * .22), 0, 1) * .55
        col = base[None, None, :] * (1 - k[..., None]) + lc[None, None, :] * k[..., None]
        col = col * (1 - hazef[..., None]) + hexc('#bfe0f4')[None, None, :] * hazef[..., None]
        arr = np.asarray(img).astype(np.float32)
        m3 = mask[..., None].astype(np.float32)
        arr = arr * (1 - m3) + col * m3
        img = Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGB')
    # far tree line (tiny conifers, hazy)
    far = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    fdw = ImageDraw.Draw(far)
    for _ in range(150 if not portrait else 90):
        x = rng.uniform(0, W)
        hh = rng.uniform(18, 46) * S
        ww = hh * .36
        y = y0 + rng.uniform(-1, 3) * S
        fdw.polygon([(x, y - hh), (x - ww, y), (x + ww, y)], fill=(34, 62, 86, 235))
        fdw.polygon([(x, y - hh), (x - ww * .5, y - hh * .5), (x + ww * .5, y - hh * .5)], fill=(190, 218, 238, 220))
    far = far.filter(ImageFilter.GaussianBlur(.9))
    img.paste(far.convert('RGB'), (0, 0), far.split()[3])

    # ---- frozen lake with reflection ---------------------------------------
    lake_h = int(H * (.17 if not portrait else .12))
    ref = img.crop((0, y0 - lake_h, W, y0)).transpose(Image.FLIP_TOP_BOTTOM)
    ra = np.asarray(ref).astype(np.float32)
    rows = np.arange(lake_h)
    off = (np.sin(rows / (6.0 * S)) * 3.0 * S + np.sin(rows / (17.0 * S)) * 6.0 * S).astype(int)
    ra2 = np.stack([np.roll(ra[r], off[r], axis=0) for r in range(lake_h)])
    ref = Image.fromarray(ra2.clip(0, 255).astype(np.uint8), 'RGB').filter(ImageFilter.GaussianBlur(1.6 * S))
    lake_base = vgrad(W, lake_h, [(0, '#bfe3f4'), (1, '#6fa6cc')])
    lb = np.asarray(lake_base).astype(np.float32) * .52 + np.asarray(ref).astype(np.float32) * .55
    lb *= (0.92 + .16 * fbm(W, lake_h, 60 * S, seed + 5, 3)[..., None])
    lake = Image.fromarray(lb.clip(0, 255).astype(np.uint8), 'RGB')
    ld = ImageDraw.Draw(lake, 'RGBA')
    for _ in range(46):
        x = rng.uniform(0, W)
        y = rng.uniform(0, lake_h)
        ln = rng.uniform(30, 190) * S
        ld.line([(x, y), (x + ln, y + rng.uniform(-8, 8) * S)], fill=(238, 250, 255, int(rng.uniform(40, 120))), width=max(1, int(S * rng.uniform(1, 2.4))))
    for _ in range(18):  # hairline ice cracks
        x, y = rng.uniform(0, W), rng.uniform(0, lake_h)
        pts = [(x, y)]
        for _k in range(6):
            x += rng.uniform(-40, 50) * S
            y += rng.uniform(-10, 14) * S
            pts.append((x, y))
        ld.line(pts, fill=(255, 255, 255, 90), width=1)
    img.paste(lake, (0, y0))
    img = screen(img, glow(W, H, mx, y0 + lake_h * .5, W * .22, lake_h * .6, '#a8d4ff', .24, 1.8))

    # ---- shore trees (mid distance) ----------------------------------------
    mids = [(.26, .9, 150, 330, 1), (.34, .92, 110, 250, 2), (.69, .9, 130, 290, 3), (.80, .93, 170, 360, 4)] if not portrait else [(.20, .88, 120, 280, 1), (.80, .9, 130, 300, 4)]
    for fx, fy, ww, hh, sd_ in mids:
        tsp = conifer(int(ww * S), int(hh * S), seed + sd_, flip=bool(sd_ % 2))
        ta = np.asarray(tsp).copy().astype(np.float32)
        ta[..., :3] = ta[..., :3] * .82 + np.array([150, 190, 222]) * .18
        over(img, Image.fromarray(ta.astype(np.uint8), 'RGBA'), (int(W * fx - tsp.width / 2), int(y0 + lake_h * fy - tsp.height)))

    # ---- snow field foreground ----------------------------------------------
    gy = y0 + lake_h
    gprof = ridge_profile(W, gy + H * .012, H * .018, .5, seed + 41, drift=H * .012)
    gm = Image.new('L', (W, H), 0)
    ImageDraw.Draw(gm).polygon([(x, gprof[x]) for x in range(W)] + [(W, H), (0, H)], fill=255)
    gm = gm.filter(ImageFilter.GaussianBlur(1.1 * S))
    snow = vgrad(W, H, [(.5, '#e4f1fb'), (.72, '#bcd6ec'), (1, '#7d9fc6')])
    sn = np.asarray(snow).astype(np.float32)
    drift_n = fbm(W, H, 260 * S, seed + 42, 3, .5)
    gx = np.gradient(drift_n, axis=1) * 40 * S
    sn *= (0.94 + .1 * np.clip(.5 + gx, 0, 1)[..., None])
    sn[..., 2] *= 1.02
    sn = Image.fromarray(sn.clip(0, 255).astype(np.uint8), 'RGB')
    img.paste(sn, (0, 0), gm)
    dr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    drd = ImageDraw.Draw(dr)
    for k in range(7):
        yb = gy + H * (.07 + .075 * k)
        amp = H * rng.uniform(.012, .03)
        ph = rng.uniform(0, 6)
        top_ = [(x, yb + amp * math.sin(x / W * 4.2 + ph)) for x in range(0, W + 8, 8)]
        bot_ = [(x, yb + amp * math.sin(x / W * 4.2 + ph) + H * rng.uniform(.012, .03)) for x in range(W, -8, -8)]
        drd.polygon(top_ + bot_, fill=(112, 142, 190, 70))
    dr = dr.filter(ImageFilter.GaussianBlur(7 * S))
    img.paste(dr.convert('RGB'), (0, 0), ImageChops.multiply(dr.split()[3], gm))
    # sparkle on snow
    spk = Image.new('RGB', (W, H), (0, 0, 0))
    sdw = ImageDraw.Draw(spk)
    for _ in range(420 if not portrait else 260):
        x = rng.uniform(0, W)
        y = rng.uniform(gy + H * .08, H)
        rr = rng.uniform(.8, 2.1) * S
        v = int(rng.uniform(150, 255))
        sdw.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(v, v, 255))
    img = screen(img, spk.filter(ImageFilter.GaussianBlur(.7)))

    # ---- framing evergreens ----------------------------------------------------
    if not portrait:
        big_l = conifer(int(W * .30), int(H * 1.12), seed + 201, flip=False)
        big_r = conifer(int(W * .27), int(H * 1.02), seed + 202, flip=True)
        small_l = conifer(int(W * .16), int(H * .66), seed + 203)
        small_r = conifer(int(W * .15), int(H * .60), seed + 204, flip=True)
        over(img, small_l, (int(W * .15), int(H * .56)))
        over(img, small_r, (int(W * .74), int(H * .60)))
        over(img, big_l, (int(-W * .08), int(H * -.02)))
        over(img, big_r, (int(W * .83 - W * .06), int(H * .08)))
    else:
        big_l = conifer(int(W * .62), int(H * .72), seed + 201)
        big_r = conifer(int(W * .56), int(H * .66), seed + 202, flip=True)
        over(img, big_l, (int(-W * .22), int(H * .32)))
        over(img, big_r, (int(W * .70), int(H * .38)))

    # ---- ice formations -------------------------------------------------------
    cw, ch = (int(W * .27), int(H * .40)) if not portrait else (int(W * .46), int(H * .22))
    cl = crystal_cluster(cw, ch, seed + 301)
    cr = crystal_cluster(int(cw * .85), int(ch * .8), seed + 302)
    gl = Image.new('RGB', (W, H), (0, 0, 0))
    over(img, cl, (int(-W * .01), H - ch + int(H * .035)))
    over(img, cr, (int(W - cr.width + W * .01), H - cr.height + int(H * .03)))
    img = screen(img, glow(W, H, cw * .5, H - ch * .45, cw * .75, ch * .6, '#58c8ff', .26, 1.8))
    img = screen(img, glow(W, H, W - cr.width * .5, H - cr.height * .45, cr.width * .75, cr.height * .6, '#58c8ff', .24, 1.8))

    # ---- falling snow (sparse, perf-friendly: baked, not animated) ------------
    fl = Image.new('RGB', (W, H), (0, 0, 0))
    fd = ImageDraw.Draw(fl)
    fl2 = Image.new('RGB', (W, H), (0, 0, 0))
    fd2 = ImageDraw.Draw(fl2)
    for _ in range(240 if not portrait else 170):
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        rr = rng.uniform(1.0, 2.4) * S
        v = int(rng.uniform(170, 245))
        fd.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(v, v, 255))
    for _ in range(26):
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        rr = rng.uniform(5, 10) * S
        fd2.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(210, 230, 255))
    img = screen(img, fl.filter(ImageFilter.GaussianBlur(.6)))
    img = screen(img, fl2.filter(ImageFilter.GaussianBlur(4.5 * S)).point(lambda v: int(v * .55)))

    # ---- finishing ---------------------------------------------------------------
    img = vignette(img, .36, 2.0)
    fr = glow(W, H, W * .5, H * .5, W * .95, H * .95, '#9ad6ff', .0, 1.0)
    ys_, xs_ = np.mgrid[0:H, 0:W]
    dd = np.clip(np.sqrt(((xs_ / W - .5) / .5) ** 2 + ((ys_ / H - .5) / .5) ** 2) - 1.0, 0, 1)
    frost = (np.clip(dd * 1.6, 0, 1) ** 1.2 * 70)[..., None] * np.array([.55, .8, 1.0])[None, None, :]
    img = screen(img, Image.fromarray(frost.clip(0, 255).astype(np.uint8), 'RGB'))
    img = calm_center(img, .12, .24)
    img = tone(img, 1.05, 1.06, .98)
    return dither(img, .8, seed)
