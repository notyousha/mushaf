"""The two ink-splash pictures: public/splash-<place>-<theme>.webp (then brought to 1000 px). Our own, from CC0 photographs (docs/rebuild/LICENCES.md).
   python paint.py <folder with line-*.webp and hue-*.webp, from the four-looks prototype's src/ink.py> <out folder>"""
import sys, numpy as np, cv2
src, out = sys.argv[1:3]
N = 1400
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
X, Y = np.meshgrid(np.arange(N, dtype=np.float32), np.arange(N, dtype=np.float32))

def fbm(rng, c, o=7, p=.55):
    z = np.zeros((N, N), np.float32); a = 1
    for _ in range(o):
        z += a * cv2.resize(rng.random((c + 3, c + 3)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC); a *= p; c *= 2
    return (z - z.min()) / (z.max() - z.min())

ONLY = sys.argv[3:]
for place, seed, box, mid in (('makkah', 11, (0, 700, 2048, 2620), (.5, .52)), ('madinah', 5, (200, 90, 1920, 2640), (.5, .5))):
    if ONLY and place not in ONLY:
        continue
    rng = np.random.default_rng(seed)
    read = lambda n, f=cv2.IMREAD_COLOR: cv2.resize(cv2.imread(f'{src}/{n}-{place}.webp', f), (2048, 2731), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    line, hue = read('line')[..., 0], read('hue', cv2.IMREAD_UNCHANGED)
    x0, y0, x1, y1 = box
    k = N * (.92 if place == 'makkah' else .90) / max(x1 - x0, y1 - y0); w, h = int((x1 - x0) * k), int((y1 - y0) * k)
    ox, oy = int(N * mid[0] - w / 2), int(N * mid[1] - h / 2)
    def put(im, fill):
        o = np.full((N, N) + im.shape[2:], fill, np.float32); o[oy:oy + h, ox:ox + w] = cv2.resize(im[y0:y1, x0:x1], (w, h), interpolation=cv2.INTER_AREA); return o
    line, rgb, a = put(line, 1), put(hue[..., :3], 1), put(hue[..., 3], 0)
    # Water: folded noise, thickest round the building, torn at its rim.
    A, B, C = fbm(rng, 3), fbm(rng, 3), fbm(rng, 5)
    fold = cv2.remap(C, np.clip(X + (A - .5) * 620, 0, N - 1), np.clip(Y + (B - .5) * 620, 0, N - 1), cv2.INTER_LINEAR)
    vein = 1 - np.abs(fold * 2 - 1)
    near = cv2.GaussianBlur(a, (0, 0), 95); near /= near.max()
    rim = np.hypot((X - N / 2) / (N * .50), (Y - N * .5) / (N * .48)) + (A - .5) * .9 + (fold - .5) * .5
    cloud = S(1.02, .50, rim) * (.30 + .70 * S(.30, .85, fold)) * (.45 + .55 * S(0, .5, near + .15))
    cloud = np.maximum(cloud, S(1.0, .86, rim) * S(.90, 1.0, rim) * .38 * S(.4, .7, vein))  # where a wash dries, its edge is darker
    # Drops thrown off the brush: outwards from the building.
    drops = np.zeros((N * 2, N * 2), np.uint8)
    for _ in range(330):
        t = rng.random() * 2 * np.pi; r = N * (.28 + .22 * rng.random() ** .7); rad = min(13, 1.1 + rng.pareto(2.4) * 2.2)
        cv2.ellipse(drops, (int(2 * (N / 2 + np.cos(t) * r)), int(2 * (N / 2 + np.sin(t) * r))), (int(2 * rad), int(2 * rad * (1 - .25 * rng.random()))), np.degrees(t), 0, 360, int(90 + 150 * rng.random()), -1, cv2.LINE_AA)
    drops = cv2.resize(drops, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    hsv = cv2.cvtColor(rgb, cv2.COLOR_BGR2HSV); H, Sa = hsv[..., 0], hsv[..., 1]
    # Only the gold of the belt and the green of the dome keep their colour; stone is left as ink.
    keep = (S(14, 24, H) * S(70, 58, H) * S(.10, .30, Sa)) if place == 'makkah' else S(95, 120, H) * S(190, 170, H) * S(.15, .32, Sa)
    keep = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 1.2)[..., None]
    grey = rgb.mean(2, keepdims=True)
    # The belt's thread in its own gold, as bright as the photograph has it.
    vivid = np.clip(grey * 1.9, 0, 1) * np.float32([.36, .70, .92]) if place == 'makkah' else rgb
    a = a if place == 'madinah' else a * S(.0, .16, np.minimum((X - ox) / w + .02, (ox + w - X) / w + .02) + (A - .5) * .14)
    for theme in ('dark', 'light'):
        dark = theme == 'dark'
        tone = np.clip(grey * (1.0 if dark else 1.06) + (-.05 if place == 'makkah' else 0), 0, 1)
        body = tone * (1 - keep) + np.clip(vivid * 1.14, 0, 1) * keep
        body = body * (.42 + .58 * line[..., None])
        # Paper-white water on a dark page, ink-grey water on a light one.
        water = (np.float32([.80, .84, .86]) * (.72 + .28 * fold[..., None])) if dark else np.float32([.42, .41, .40]) * (.7 + .5 * fold[..., None])
        wa = np.clip(cloud * (.50 if dark else .40) + drops * (.55 if dark else .5), 0, .85)
        ba = S(.04, .7, a)
        al = ba + wa * (1 - ba)
        c = (body * ba[..., None] + water * (wa * (1 - ba))[..., None]) / np.maximum(al, 1e-4)[..., None]
        al *= S(0, 70, np.minimum.reduce([X, Y, N - 1 - X, N - 1 - Y]))
        cv2.imwrite(f'{out}/splash-{place}-{theme}.webp', np.dstack([np.clip(c, 0, 1) * 255, al * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
