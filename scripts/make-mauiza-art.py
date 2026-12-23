"""The app's logo pictures, from the owner's artwork (Dec 2026): a gold ribbon folded into an M round an open book.

    python scripts/make-mauiza-art.py <folder with mark.png, DMSerif.ttf and Cairo.ttf>

The artwork is used as drawn, only scaled; its cut-out is trimmed by a hair so no dark edge shows on paper. The name is
set as in the logo film: DM Serif Display with the book as the M, and Cairo for the Arabic. Needs Pillow, numpy, scipy,
uharfbuzz, fonttools and skia-pathops. Prints the numbers src/v2/opening.css places the pieces with.
"""
import io
import sys
from pathlib import Path

import numpy as np
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.varLib import instancer
from PIL import Image, ImageChops, ImageDraw
from scipy import ndimage

SRC, ROOT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
OUT = ROOT / 'public'
GOLD = [(0, '#fbe3a4'), (0.42, '#d9a94f'), (0.78, '#a87527'), (1, '#dcb25f')]
# On paper the same gold, deep enough to read.
INK = [(0, '#b98a2e'), (0.42, '#8f6416'), (0.78, '#6f4a0c'), (1, '#8a6118')]
GROUND = '#050506'

mark = Image.open(SRC / 'mark.png').convert('RGBA')
a = np.asarray(mark.getchannel('A')).astype(float)
a = ndimage.gaussian_filter(ndimage.grey_erosion(np.pad(a, 1), size=(7, 7))[1:-1, 1:-1], 0.8)
mark.putalpha(Image.fromarray(a.clip(0, 255).astype(np.uint8)))
MW, MH = mark.size


def sized(im, w):
    """Scaled with its colours weighted by its alpha, so the edge keeps its own colour."""
    return im.convert('RGBa').resize((round(w), round(w * im.height / im.width)), Image.LANCZOS).convert('RGBA')


def outlines(path, text, wght=None):
    """The shaped text as polygons in font units, and its advance."""
    f = TTFont(path)
    if wght and 'fvar' in f:
        f = instancer.instantiateVariableFont(f, {x.axisTag: wght if x.axisTag == 'wght' else 0 for x in f['fvar'].axes})
    removeOverlaps(f)
    b = io.BytesIO()
    f.save(b)
    font = hb.Font(hb.Face(b.getvalue()))
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf)
    out, x = [], 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        out.append((info.codepoint, x + pos.x_offset, pos.y_offset))
        x += pos.x_advance
    return font, out, x


def contours(font, gid):
    polys, cur = [], []
    f = hb.DrawFuncs()

    def curve(pts):
        n = 14
        for i in range(1, n + 1):
            t = i / n
            p = pts
            while len(p) > 1:
                p = [((1 - t) * u[0] + t * v[0], (1 - t) * u[1] + t * v[1]) for u, v in zip(p, p[1:])]
            cur.append(p[0])

    f.set_move_to_func(lambda x, y, d: cur.append((x, y)))
    f.set_line_to_func(lambda x, y, d: cur.append((x, y)))
    f.set_quadratic_to_func(lambda a, b, x, y, d: curve([cur[-1], (a, b), (x, y)]))
    f.set_cubic_to_func(lambda a, b, c, e, x, y, d: curve([cur[-1], (a, b), (c, e), (x, y)]))
    f.set_close_path_func(lambda d: (polys.append(cur[:]), cur.clear()))
    font.draw_glyph(gid, f)
    return polys


def mask(size, runs, over=4):
    """The runs' glyphs as an anti-aliased mask. Overlapping glyphs add; a contour that turns the other way cuts."""
    w, h = size[0] * over, size[1] * over
    total = Image.new('L', (w, h), 0)
    for font, glyphs, s, x0, y0 in runs:
        for gid, gx, gy in glyphs:
            polys = contours(font, gid)
            wind = np.zeros((h, w), np.int8)
            for p in polys:
                q = [((x0 + (gx + x) * s) * over, (y0 - (gy + y) * s) * over) for x, y in p]
                area = sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(q, q[1:] + q[:1]))
                one = Image.new('1', (w, h), 0)
                ImageDraw.Draw(one).polygon(q, fill=1)
                wind += np.asarray(one).astype(np.int8) * (1 if area > 0 else -1)
            total = ImageChops.lighter(total, Image.fromarray(((wind != 0) * 255).astype(np.uint8)))
    return total.resize(size, Image.LANCZOS)


def painted(m, top, bottom, stops, edge):
    """The mask filled with the gold, with the film's lit top edge and dark lower one."""
    y = (np.arange(m.height) - top) / (bottom - top)
    cols = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], float)
    ramp = np.stack([np.interp(y, [s for s, _ in stops], cols[:, k]) for k in range(3)], -1)
    fill = Image.fromarray(np.repeat(ramp[:, None], m.width, 1).astype(np.uint8)).convert('RGBA')
    out = Image.new('RGBA', m.size)
    for col, dy in edge:
        out.paste(Image.new('RGBA', m.size, col), (0, 0), ImageChops.offset(m, 0, dy))
    fill.putalpha(m)
    return Image.alpha_composite(out, fill)


def ink_top(font, glyphs):
    return max(y for g, _, gy in glyphs for p in contours(font, g) for _, y in [(0, q[1] + gy) for q in p])


W = 1200  # the English line's width in the master
h1, g1, w1 = outlines(SRC / 'DMSerif.ttf', 'Al ')
h2, g2, w2 = outlines(SRC / 'DMSerif.ttf', 'au\u2019iza')
fa, ga, _ = outlines(SRC / 'DMSerif.ttf', 'A')
cap = ink_top(fa, ga)
upm = h1.face.upem
# As the film sets it: the book 1.36 capitals tall, its sides 0.09 em away.
s = W / (w1 + w2 + 1.36 * cap * MW / MH + 0.18 * upm)
CAP, GAP = cap * s, 0.09 * upm * s
bh = 1.36 * CAP
bw = bh * MW / MH
PAD = 6
base = round(PAD + bh - 0.05 * CAP)
size = (W, round(PAD + bh + PAD))
bx, by = w1 * s + GAP, base + 0.05 * CAP - bh
word = mask(size, [(h1, g1, s, 0, base), (h2, g2, s, bx + bw + GAP, base)])
ar, gar, war = outlines(SRC / 'Cairo.ttf', 'الْمَوْعِظَة', 600)
alef, galef, _ = outlines(SRC / 'Cairo.ttf', 'ا', 600)
sa = CAP / ink_top(alef, galef)
asize = (round(war * sa) + 24, round(CAP * 2.3))
abase = round(CAP * 1.55)
arabic = mask(asize, [(ar, gar, sa, 12, abase)])

EDGE = [('#6b4513', 2), ('#fff0c4', -2)]
save = lambda im, name, **k: (im.save(OUT / name, **k), print(name, im.size, (OUT / name).stat().st_size))
save(painted(word, base - CAP, base + 4, GOLD, EDGE), 'mauiza-word.webp', quality=88, method=6)
save(painted(arabic, abase - CAP, abase + 4, GOLD, EDGE), 'mauiza-arabic.webp', quality=88, method=6)
save(sized(mark, 780), 'mauiza-mark.webp', quality=88, method=6)
save(painted(word, base - CAP, base + 4, INK, []), 'mauiza-word-day.webp', quality=88, method=6)
save(sized(painted(arabic, abase - CAP, abase + 4, INK, []), 420), 'mauiza-arabic-day.webp', quality=90, method=6)
for name, stops, edge in (('mauiza-logo.webp', GOLD, EDGE), ('mauiza-logo-day.webp', INK, [])):
    im = painted(word, base - CAP, base + 4, stops, edge)
    k = sized(mark, bw)
    im.alpha_composite(k, (round(bx), round(by)))
    save(sized(im, 540), name, quality=90, method=6)


def ios_dark(px):
    # iOS's own dark icon ground, measured on a Home Screen: grey 31 at 6% down to 15 at 94%, dithered so it never bands.
    y = (np.arange(px) + 0.5) / px
    g = (31 - 16 * (y - 0.06) / 0.88)[:, None] + np.random.default_rng(1).random((px, px))
    return Image.fromarray(g.astype(np.uint8)).convert('RGB')


def icon(px, share, ground=None):
    im = ground.copy() if ground else Image.new('RGB', (px * 2, px * 2), GROUND)
    k = sized(mark, px * 2 * share)
    im.paste(k, ((im.width - k.width) // 2, (im.height - k.height) // 2), k)
    return im.resize((px, px), Image.LANCZOS)


for px in (180, 192, 512):
    save(icon(px, 0.84, ios_dark(px * 2)), f'app-mau-iza-{px}.png', optimize=True)
# Android's circle crop keeps the middle 80%: the book's corners stay inside it.
save(icon(512, 0.64, ios_dark(1024)), 'app-mau-iza-maskable-512.png', optimize=True)
for px in (512, 1024):
    # In 256 colours: these are kept on the phone, and the full ones are half a megabyte.
    save(icon(px, 0.84).quantize(256, dither=Image.Dither.FLOYDSTEINBERG), f'nowplaying-{px}.png', optimize=True)
icon(1024, 0.84, ios_dark(2048)).save(ROOT / 'ios/Resources/Assets.xcassets/AppIcon.appiconset/icon-1024.png', optimize=True)
print('word box', size, 'book: left %.2f%% top %.2f%% width %.2f%%' % (bx / W * 100, by / size[1] * 100, bw / W * 100), 'arabic', asize, 'width %.1f%%' % (asize[0] / W * 100))
