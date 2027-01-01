"""Lays the glass and the grain over what render-wide.mjs drew. wide.py en tablet|ipad|desk|fold: joins and cuts. wide.py en film: each frame."""
import glob, json, os, sys
import numpy as np
from PIL import Image
from glass import glass

lang, kind = sys.argv[1:3]
src, out = f'panels/work/{lang}-{kind}', f'panels/out/{lang}-{kind}'
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(7)


def picture(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(np.float32)


def save(pan, path, **k):
    # A grain finer than the eye, so soft colour does not fall into bands.
    n = rng.uniform(-1.1, 1.1, pan.shape[:2])[..., None]
    Image.fromarray((pan + n).clip(0, 255).astype(np.uint8)).save(path, **k)


if kind == 'film':
    for f in sorted(glob.glob(src + '/*.png')):
        pan = picture(f)
        S = pan.shape[0] / 1440
        for l in json.load(open(f[:-3] + 'json')):
            glass(pan, {**l, **{k: l[k] * S for k in 'xywh'}}, S)
        save(pan, f'{out}/{os.path.basename(f)[:-4]}.jpg', quality=96, subsampling=0)
        os.remove(f)
else:
    m = json.load(open(src + '/panels.json'))
    S, seen = m['scale'], {}
    order = sorted(range(len(m['panels'])), key=lambda i: m['panels'][i]['x'])
    pan = np.concatenate([picture(f'{src}/{i}.png') for i in order], 1)
    for i in order:
        for l in json.load(open(f'{src}/{i}.json')):
            x = (l['x'] + m['panels'][i]['x']) * S
            seen[round(x / 6)] = {'x': x, 'y': l['y'] * S, 'w': l['w'] * S, 'h': l['h'] * S}
    for l in seen.values():
        glass(pan, l, S)
    # Apple takes its own sizes and no other.
    exact = {'duo': (2007, 2853), 'duoc': (1398, 2034), 'ipad': (2064, 2752), 'banner': (1024, 500)}.get(kind)
    for i, p in enumerate(m['panels']):
        x = round(p['x'] * S)
        cut = pan[:, x:x + round(p['w'] * S)]
        if exact and cut.shape[1::-1] != exact:
            cut = np.asarray(Image.fromarray(cut.clip(0, 255).astype(np.uint8)).resize(exact, Image.LANCZOS)).astype(np.float32)
        save(cut, f"{out}/{i + 1:02d}-{p['key']}.png", optimize=True)
        print(i + 1, p['key'], cut.shape[1], 'x', cut.shape[0])
    full = Image.fromarray(pan.clip(0, 255).astype(np.uint8))
    full.resize((round(full.width / 6), round(full.height / 6)), Image.LANCZOS).save(f'{out}/all.jpg', quality=90)
