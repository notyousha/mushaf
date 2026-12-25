"""Is any of a page's writing missing? Pictures of one page taken many times over (.github/workflows/ink.yml) are laid over
each other: a patch with ink in most of them and next to none in one was not painted there. On 25 December an iPad showed page
50 without the ends of three ayahs. Usage: ink.py <folder of <page>-<n>.jpg>"""
import collections, glob, os, statistics, sys
from PIL import Image

W, H, CELL = 480, 640, 20
folder = sys.argv[1]
by = collections.defaultdict(dict)
for f in glob.glob(folder + "/*-*.jpg"):
    page, n = os.path.basename(f)[:-4].rsplit("-", 1)
    im = Image.open(f).convert("L").resize((W, H), Image.LANCZOS)
    px = im.load()
    paper = statistics.mode(im.getdata())
    by[page][int(n)] = [
        sum(abs(px[x + i, y + j] - paper) > 40 for i in range(CELL) for j in range(CELL))
        for y in range(40, H - 60, CELL) for x in range(0, W, CELL)
    ]
bad = total = 0
for page, shots in sorted(by.items()):
    usual = [statistics.median(c) for c in zip(*shots.values())]
    print("INK", page, len(shots), "pictures,", sum(u > 40 for u in usual), "patches with ink")
    for n, cells in sorted(shots.items()):
        total += 1
        gone = sum(u > 40 and c < u * 0.25 for u, c in zip(usual, cells))
        if gone >= 4:
            bad += 1
            print("INK MISSING", page, "picture", n, ":", gone, "patches")
print("INK", bad, "of", total, "pictures with writing missing")
sys.exit(1 if bad or not total else 0)
