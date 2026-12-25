"""Lays the glass over the joined picture, as light goes through it, and cuts the pictures: glass.py en [play]."""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
lang, kind = sys.argv[1], (sys.argv[2:] or [''])[0]
src, out = f'panels/work/{lang}{kind}', f'panels/out/{lang}{kind and "-" + kind}'
os.makedirs(out, exist_ok=True)
N, W = 8, 1320
H = Image.open(f'{src}/0-base.png').height
pan = np.concatenate([np.asarray(Image.open(f'{src}/{i}-base.png').convert('RGB')) for i in range(N)], 1).astype(np.float32)
top = np.concatenate([np.asarray(Image.open(f'{src}/{i}-top.png').convert('RGBA')) for i in range(N)], 1).astype(np.float32)
seen = {}
for i in range(N):
    for l in json.load(open(f'{src}/{i}.json')):
        seen[(round(l['x'] + i * W), round(l['y']))] = {**l, 'x': l['x'] + i * W}


def sample(img, x, y):
    x, y = np.clip(x, 0, img.shape[1] - 1.01), np.clip(y, 0, img.shape[0] - 1.01)
    a, b = x.astype(int), y.astype(int)
    f, g = x - a, y - b
    return img[b, a] * (1 - f) * (1 - g) + img[b, a + 1] * f * (1 - g) + img[b + 1, a] * (1 - f) * g + img[b + 1, a + 1] * f * g


def sdf(x, y, w, h):  # inside a capsule: above 0; and the way out
    r = min(w, h) / 2
    dx, dy = x - np.clip(x, -(w / 2 - r), w / 2 - r), y - np.clip(y, -(h / 2 - r), h / 2 - r)
    d = np.hypot(dx, dy)
    return r - d, dx / np.maximum(d, 1e-3), dy / np.maximum(d, 1e-3)


def glass(l):
    pad = 90
    x0, y0 = max(0, int(l['x']) - pad), max(0, int(l['y']) - pad)
    x1, y1 = min(N * W, int(l['x'] + l['w']) + pad), min(H, int(l['y'] + l['h']) + pad)
    cx, cy = l['x'] + l['w'] / 2, l['y'] + l['h'] / 2
    Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    back = pan[y0:y1, x0:x1].copy()
    # Its shadow.
    s, _, _ = sdf(X - cx, Y - cy - 22, l['w'], l['h'])
    back *= 1 - (0.30 * 1 / (1 + np.exp(-s / 16)))[..., None]
    d, nx, ny = sdf(X - cx, Y - cy, l['w'], l['h'])
    r = min(l['w'], l['h']) / 2
    band = r * (0.42 if l['k'] != 'orb' else 0.85)
    k = np.clip(1 - d / band, 0, 1)
    # A rounded edge: straight through the middle, thrown further the nearer the rim.
    bend = (1 - np.sqrt(np.clip(1 - k * k, 0, 1))) * band * (1.55 if l['k'] != 'orb' else 1.15)
    zoom = {'word': 1.0, 'chip': 1.0, 'orb': 0.86}[l['k']]
    px, py = cx + (X - cx) * zoom, cy + (Y - cy) * zoom
    through = np.stack([sample(pan[..., c], px - nx * bend * q, py - ny * bend * q) for c, q in enumerate((0.93, 1.0, 1.08))], -1)
    if l['k'] == 'chip':
        blur = np.asarray(Image.fromarray(through.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32)
        through = blur * 0.80 + 26
    through = through * 1.04 + 9
    # Light on the rim, brightest where it faces the lamp.
    lit = np.abs(nx * -0.55 + ny * -0.83)
    through += (np.exp(-((d - 2.2) / 1.7) ** 2) * (70 + 170 * lit ** 2))[..., None]
    through += (np.exp(-d / 13) * 34 * lit)[..., None]
    through += (np.clip(1 - (Y - l['y']) / (l['h'] * 0.55), 0, 1) ** 2 * 15)[..., None]
    a = np.clip(d + 0.5, 0, 1)[..., None]
    pan[y0:y1, x0:x1] = back * (1 - a) + through * a


for l in seen.values():
    glass(l)
a = top[..., 3:] / 255
pan = pan * (1 - a) + top[..., :3] * a
full = Image.fromarray(pan.clip(0, 255).astype(np.uint8))
size = (1080, 1920) if kind == 'play' else (1320, 2868)
for i in range(N):
    c = full.crop((i * W, 0, i * W + W, H))
    if c.size != size:
        c = c.resize(size, Image.LANCZOS)
    c.save(f'{out}/{i + 1}.png', optimize=True)
full.resize((N * 330, round(H / 4)), Image.LANCZOS).save(f'panels/out/{lang}{kind and "-" + kind}-all.jpg', quality=90)
print('done', out, len(seen), 'glasses')
