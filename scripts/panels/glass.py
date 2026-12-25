"""Lays the glass over the joined picture, as light goes through it, and cuts the pictures: glass.py en [play]."""
import json, os, sys
import numpy as np
from PIL import Image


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


def glass(pan, l, S):
    """In place. `a`: how far it has come, 0 to 1."""
    pad = round(90 * S)
    x0, y0 = max(0, int(l['x']) - pad), max(0, int(l['y']) - pad)
    x1, y1 = min(pan.shape[1], int(l['x'] + l['w']) + pad), min(pan.shape[0], int(l['y'] + l['h']) + pad)
    if x1 - x0 < 2 or y1 - y0 < 2:
        return
    cx, cy = l['x'] + l['w'] / 2, l['y'] + l['h'] / 2
    Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    back = pan[y0:y1, x0:x1].copy()
    # Its shadow.
    s, _, _ = sdf(X - cx, Y - cy - 22 * S, l['w'], l['h'])
    back *= 1 - (0.30 * l.get('a', 1) * 1 / (1 + np.exp(-s / (16 * S))))[..., None]
    d, nx, ny = sdf(X - cx, Y - cy, l['w'], l['h'])
    r = min(l['w'], l['h']) / 2
    band = r * 0.2
    k = np.clip(1 - d / band, 0, 1)
    # A rounded edge: straight through the middle, thrown further the nearer the rim.
    bend = (1 - np.sqrt(np.clip(1 - k * k, 0, 1))) * band * 1.5
    through = np.stack([sample(pan[..., c], X - nx * bend * q, Y - ny * bend * q) for c, q in enumerate((0.93, 1.0, 1.08))], -1)
    through = through * 1.04 + 9
    # Light on the rim, brightest where it faces the lamp.
    lit = np.abs(nx * -0.55 + ny * -0.83)
    through += (np.exp(-((d - 2.2 * S) / (1.7 * S)) ** 2) * (70 + 170 * lit ** 2))[..., None]
    through += (np.exp(-d / (13 * S)) * 34 * lit)[..., None]
    through += (np.clip(1 - (Y - l['y']) / (l['h'] * 0.55), 0, 1) ** 2 * 15)[..., None]
    a = (np.clip(d + 0.5, 0, 1) * l.get('a', 1))[..., None]
    pan[y0:y1, x0:x1] = back * (1 - a) + through * a


if __name__ == '__main__':
    lang, kind = sys.argv[1], (sys.argv[2:] or [''])[0]
    src, out = f'panels/work/{lang}{kind}', f'panels/out/{lang}{kind and "-" + kind}'
    os.makedirs(out, exist_ok=True)
    N, S = 8, 2160 / 1320 if kind == 'play' else 1
    W = round(1320 * S)
    H = Image.open(f'{src}/0-base.png').height
    pan = np.concatenate([np.asarray(Image.open(f'{src}/{i}-base.png').convert('RGB')) for i in range(N)], 1).astype(np.float32)
    seen = {}
    for i in range(N):
        for l in json.load(open(f'{src}/{i}.json')):
            x, y, w, h = (l[k] * S for k in 'xywh')
            seen[(round((x + i * W) / 4), round(y / 4))] = {'x': x + i * W, 'y': y, 'w': w, 'h': h}

    for l in seen.values():
        glass(pan, l, S)
    full = Image.fromarray(pan.clip(0, 255).astype(np.uint8))
    size = (2160, 3840) if kind == 'play' else (1320, 2868)
    for i in range(N):
        c = full.crop((i * W, 0, i * W + W, size[1]))
        assert c.size == size, c.size
        c.save(f'{out}/{N - i if lang == 'ar' else i + 1}.png', optimize=True)
    if kind == 'play':  # the banner over the page in Google Play: the book, the ribbon, the first page
        x, y, w, h = (round(v * S) for v in (0 if lang == 'en' else N * 1320 - 2867, 870, 2867, 1400))
        full.crop((x, y, x + w, y + h)).resize((1024, 500), Image.LANCZOS).save(f'{out}/banner.png')
    full.resize((N * 330, round(N * 330 * full.height / full.width)), Image.LANCZOS).save(f'panels/out/{lang}{kind and "-" + kind}-all.jpg', quality=90)
    print('done', out, len(seen), 'glasses')
