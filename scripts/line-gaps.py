"""
Where Amiri Quran's harakat would touch between two rows of a page, and how much room to add.

The reading page (src/v2/ReadingPage.tsx) sets every row LINE em apart. Amiri Quran draws marks
high above and low below the letters, so a fixed spacing that never lets two rows meet would be
~2.8em, which leaves most of the page airy. Instead rows sit LINE em apart and this script finds
the few row pairs where ink from one row would reach ink of the next at the same place across the
line, and writes the extra room each needs to data/line-gaps.json.

Each row is shaped with HarfBuzz (the face the page uses), laid out as the page lays it out
(justified, or centred with a 12px gap when short), at three widths: a small phone, an iPhone and
one page of the desktop spread. Ayah rings and the surah band are modelled as the boxes the CSS
draws. Measured 10 Dec 2026: at 2.1em 20% of row pairs touched; at 2.5em 1.2%.

    python -X utf8 scripts/line-gaps.py
"""
import io
import json

import uharfbuzz as hb
from fontTools.ttLib import TTFont

LINE = 2.5  # em, must match LINE_EM in ReadingPage.tsx
CLEAR = 0.08  # em kept between the nearest marks of two rows
BASE = 20  # px the px-sized boxes below are converted at (the default text size)
WIDTHS = (15.0, 17.7, 27.0)  # em: 320px phone, iPhone, desktop spread page
BIN = 0.1

t = TTFont('public/fonts/amiri-quran-400-arabic.woff2')
t.flavor = None
buf_ = io.BytesIO()
t.save(buf_)
face = hb.Face(buf_.getvalue())
font = hb.Font(face)
UPEM = face.upem
A = t['hhea'].ascent / UPEM
D = -t['hhea'].descent / UPEM
# Baseline from the top of a LINE-high row (line-height LINE centres the font's ascent + descent).
B = (LINE - (A + D)) / 2 + A
MID = LINE / 2 - B  # row centre relative to the baseline (negative: above)


def shape(text):
    b = hb.Buffer()
    b.add_str(text)
    b.guess_segment_properties()
    hb.shape(font, b, {})
    x, boxes = 0, []
    for info, pos in zip(b.glyph_infos, b.glyph_positions):
        e = font.get_glyph_extents(info.codepoint)
        if e and e.height:
            gx = (x + pos.x_offset + e.x_bearing) / UPEM
            top = (pos.y_offset + e.y_bearing) / UPEM
            bot = -(pos.y_offset + e.y_bearing + e.height) / UPEM
            boxes.append((gx, gx + e.width / UPEM, top, bot))
        x += pos.x_advance
    return x / UPEM, boxes


def ring(digits):
    """An ayah ring: 30x34px (36x41 for three digits), centred on the row."""
    w, h = ((36, 41) if len(digits) > 2 else (30, 34))
    w, h = w / BASE, h / BASE
    return w, [(0, w, -MID + h / 2, MID + h / 2)]


def profile(items, width, short):
    """Highest ink above and lowest below the baseline, per BIN of the line, laid out right to left."""
    n = int(width / BIN) + 2
    top, bot = [0.0] * n, [0.0] * n
    total = sum(w for w, _ in items)
    if short or len(items) < 2:
        gap = 12 / BASE
        x = max(0.0, (width - total - gap * (len(items) - 1)) / 2)
    else:
        gap = max((width - total) / (len(items) - 1), 6 / BASE)
        x = 0.0
    for w, boxes in items:
        for a, b, tp, bt in boxes:
            for k in range(max(0, int((x + a) / BIN)), min(n, int((x + b) / BIN) + 1)):
                top[k] = max(top[k], tp)
                bot[k] = max(bot[k], bt)
        x += w + gap
    return top, bot


def band(width):
    """The surah band: a frame across the row, inset 2px top and bottom."""
    n = int(width / BIN) + 2
    inset = 2 / BASE
    return [B - inset] * n, [LINE - B - inset] * n


layout = json.load(open('data/mushaf-layout.json', encoding='utf-8'))
basmala = [w[0] for w in layout['pages'][0][0]['w'] if w[1:] and w[1].startswith('1:1:')]
cache = {}


def item(token, keyed):
    if not keyed:
        return ring(token)
    if token not in cache:
        cache[token] = shape(token)
    return cache[token]


out, touched, pairs = {}, 0, 0
for page in layout['pages']:
    by_n = {l['n']: l for l in page}
    first = next(w[1] for l in page for w in l['w'] if w[1:])
    rows = []
    for n in range(1, 16):
        l = by_n.get(n)
        if l:
            items = [item(w[0], bool(w[1:])) for w in l['w']]
            rows.append((n, 'text', items, len(l['w']) < 5))
        elif rows and rows[-1][1] == 'header':
            rows.append((n, 'basmala', [item(w, True) for w in basmala], True))
        else:
            rows.append((n, 'header', None, False))
    extra = {}
    for (n0, k0, it0, s0), (n1, k1, it1, s1) in zip(rows, rows[1:]):
        need = 0.0
        for width in WIDTHS:
            p0 = band(width) if k0 == 'header' else profile(it0, width, s0)
            p1 = band(width) if k1 == 'header' else profile(it1, width, s1)
            need = max(need, max(b + t for b, t in zip(p0[1], p1[0])))
        pairs += 1
        if need + CLEAR > LINE:
            touched += 1
            extra[str(n1)] = round(need + CLEAR - LINE, 2)
    if extra:
        out[first] = extra

json.dump(
    {
        'note': 'Written by scripts/line-gaps.py: extra em above a row (by its line number), per page keyed by its first word.',
        'line': LINE,
        'gaps': out,
    },
    open('data/line-gaps.json', 'w', encoding='utf-8'),
    ensure_ascii=False,
    separators=(',', ':'),
)
print(f'{touched} of {pairs} row pairs need room at {LINE}em, on {len(out)} pages')
