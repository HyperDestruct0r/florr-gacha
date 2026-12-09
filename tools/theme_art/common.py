"""Shared helpers for the Florr Gacha procedural theme-artwork generator (Pass 2.2).
Everything here is original, deterministic (seeded) and uses only numpy / scipy / Pillow."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def rgb(h):
    return tuple(int(x) for x in hexc(h))


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def fbm(W, H, scale, seed, octaves=5, persist=0.5):
    """Fractal value noise in 0..1, shape (H, W)."""
    rng = np.random.default_rng(seed)
    out = np.zeros((H, W), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        gw = max(2, int(W / scale * (2 ** o)) + 2)
        gh = max(2, int(H / scale * (2 ** o)) + 2)
        g = rng.random((gh, gw)).astype(np.float32)
        z = np.asarray(Image.fromarray(g, 'F').resize((W, H), Image.BICUBIC))
        out += z * amp
        tot += amp
        amp *= persist
    out /= tot
    out -= out.min()
    return out / max(out.max(), 1e-6)


def vgrad(W, H, stops):
    """Vertical gradient. stops = [(t, '#rrggbb'), ...] with t in 0..1."""
    ys = np.linspace(0, 1, H)
    cols = np.zeros((H, 3), float)
    ts = [s[0] for s in stops]
    cs = [hexc(s[1]) for s in stops]
    for c in range(3):
        cols[:, c] = np.interp(ys, ts, [x[c] for x in cs])
    arr = np.repeat(cols[:, None, :], W, axis=1)
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGB')


def glow(W, H, cx, cy, rx, ry, color, strength=1.0, power=2.0):
    """Additive radial glow layer (RGB) to be combined with screen()."""
    ys, xs = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2)
    a = np.clip(1 - d, 0, 1) ** power * strength
    c = hexc(color)
    arr = a[..., None] * c[None, None, :]
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGB')


def screen(base, layer):
    return ImageChops.screen(base, layer)


def ridge_profile(W, base, amp, rough, seed, drift=0.0):
    """1D ridge line (y per column), fractal."""
    rng = np.random.default_rng(seed)
    n = W
    y = np.zeros(n)
    a = amp
    step = max(2, n // 2)
    pts = rng.normal(0, 1, 3)
    prof = np.interp(np.linspace(0, 2, n), [0, 1, 2], pts[:3]) * a
    o = 0
    while step >= 2:
        g = rng.normal(0, 1, n // step + 3)
        prof += np.interp(np.arange(n), np.arange(len(g)) * step, g) * a * (rough ** o)
        step //= 2
        o += 1
    prof -= prof.mean()
    return base + prof + drift * (np.arange(n) / n - 0.5)


def poly_sprite(size, draw_fn, ss=2, blur=0):
    """Draw at ss-times resolution then downsample (anti-aliasing). draw_fn(draw, ss) -> None. Returns RGBA."""
    w, h = size
    im = Image.new('RGBA', (w * ss, h * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    draw_fn(d, ss)
    im = im.resize((w, h), Image.LANCZOS)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    return im


def over(canvas, sprite, xy):
    """Alpha-composite an RGBA sprite onto an RGB canvas at xy (top-left), in place."""
    canvas.paste(sprite.convert('RGB'), xy, sprite.split()[3])


def rot_ellipse(cx, cy, rx, ry, ang, n=18):
    pts = []
    ca, sa = math.cos(ang), math.sin(ang)
    for i in range(n):
        t = 2 * math.pi * i / n
        x, y = rx * math.cos(t), ry * math.sin(t)
        pts.append((cx + x * ca - y * sa, cy + x * sa + y * ca))
    return pts


def vignette(img, strength=0.35, power=2.2, cx=0.5, cy=0.5):
    W, H = img.size
    ys, xs = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xs / W - cx) * 1.1) ** 2 + ((ys / H - cy) * 1.0) ** 2) / 0.75
    m = 1 - np.clip(d, 0, 1) ** power * strength
    arr = np.asarray(img).astype(np.float32) * m[..., None]
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGB')


def calm_center(img, amount=0.16, width=0.30, blur=0):
    """Gently darken/soften the middle band where page content sits, so text stays readable."""
    W, H = img.size
    xs = np.linspace(-1, 1, W)
    m = np.exp(-(xs / (width * 2)) ** 2)[None, :, None] * amount
    arr = np.asarray(img).astype(np.float32)
    arr = arr * (1 - m)
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGB')


def dither(img, amp=0.9, seed=7):
    rng = np.random.default_rng(seed)
    arr = np.asarray(img).astype(np.float32)
    arr += rng.normal(0, amp, arr.shape[:2])[..., None]
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGB')


def tone(img, contrast=1.0, sat=1.0, gain=1.0):
    arr = np.asarray(img).astype(np.float32) / 255
    lum = (arr * np.array([.299, .587, .114])).sum(-1, keepdims=True)
    arr = lum + (arr - lum) * sat
    arr = (arr - .5) * contrast + .5
    arr = arr * gain
    return Image.fromarray((arr.clip(0, 1) * 255).astype(np.uint8), 'RGB')
