"""Is any of a page's writing missing? A printed line fills its width, so a wide hole in one is writing that was not painted.
Pictures are not compared with each other: on 25 December an iPad left out the same words every time.
Usage: ink.py <folder of <page>-<name>.jpg>; the pages must be full ones with a single centred line (50, 255, 293)."""
import glob, os, statistics, sys
from PIL import Image

W, HOLE, CENTRED = 600, 0.12, 1


def holes(f):
    im = Image.open(f).convert("L")
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    px, H = im.load(), im.height
    paper = statistics.mode(im.crop((0, H // 5, W, H * 4 // 5)).tobytes())
    ink = lambda x, y: abs(px[x, y] - paper) > 50
    # The page lies between the glass above and the glass below: PAGE_TOP and PAGE_FOOT, as shares of the screen.
    top, foot = (round(H * float(os.environ.get(k, d))) for k, d in (("PAGE_TOP", ".07"), ("PAGE_FOOT", ".935")))
    ys = [y for y in range(top, foot) if sum(ink(x, y) for x in range(W)) > 2]
    if not ys:
        return 15
    a, b = ys[0], ys[-1]
    xs = [x for x in range(W) if sum(ink(x, y) for y in range(a, b)) > 6]
    left, right, row = xs[0], xs[-1], (b - a) / 15
    n = 0
    for i in range(15):
        y0, y1 = round(a + (i + 0.2) * row), round(a + (i + 0.85) * row)
        cols = [left] + [x for x in range(left, right + 1) if any(ink(x, y) for y in range(y0, y1))] + [right]
        n += max(q - p for p, q in zip(cols, cols[1:])) > HOLE * (right - left)
    return n


if __name__ == "__main__":
    files = sorted(glob.glob(sys.argv[1] + "/*-*.jpg"))
    bad = 0
    for f in files:
        n = holes(f)
        bad += n > CENTRED
        print("INK MISSING" if n > CENTRED else "INK whole", os.path.basename(f), n, "lines with a hole")
    print("INK", bad, "of", len(files), "pictures with writing missing")
    sys.exit(1 if bad or not files else 0)
