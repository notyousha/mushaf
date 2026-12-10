"""
Reciter portraits on one background, framed the same way.

    python scripts/photos/process.py <in-dir> <out-dir>

For every image in <in-dir>: cut the person out (rembg, BiRefNet portrait
model), then crop a square around the head and shoulders with the same
headroom for everyone, and lay it on each background in BACKGROUNDS.
Writes <out-dir>/<bg>/<name>.webp at SIZE px and a contact sheet per
background. Runs in CI on pushes to photo-sources (.github/workflows/photos.yml): the model needs more
memory than the laptop has.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from rembg import new_session, remove

SIZE = 1024
BACKGROUNDS = {'white': (255, 255, 255), 'warm': (244, 239, 230)}
HEADROOM = 0.07  # gap above the head, as a share of the square's side
SHOULDERS = 1.08  # square side relative to the widest part of the figure


def frame(cut: Image.Image) -> Image.Image:
    """Square head-and-shoulders crop from the person's own outline."""
    a = np.asarray(cut.getchannel('A')) > 40
    rows = np.where(a.any(axis=1))[0]
    if not len(rows):
        raise ValueError('no person found')
    top, bottom = rows[0], rows[-1]
    widths = a.sum(axis=1)
    side = int(min(max(widths.max() * SHOULDERS, (bottom - top) * 0.75), max(cut.size)))
    # Centre on the head (the top quarter of the figure), not the shoulders, which a turned body shifts.
    head = a[top : top + max(1, (bottom - top) // 4)]
    cx = int(np.mean(np.where(head.any(axis=0))[0]))
    y0 = int(top - HEADROOM * side)
    x0 = cx - side // 2
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    out.paste(cut, (-x0, -y0))
    return out.resize((SIZE, SIZE), Image.LANCZOS)


def main(src: Path, dst: Path) -> None:
    session = new_session('birefnet-portrait')
    files = sorted(p for p in src.iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp'))
    done = {}
    for p in files:
        try:
            im = Image.open(p).convert('RGB')
            cut = remove(im, session=session, post_process_mask=True)
            sq = frame(cut)
        except Exception as e:  # one bad photo must not lose the rest
            print(f'FAILED {p.name}: {e}')
            continue
        for bg, rgb in BACKGROUNDS.items():
            d = dst / bg
            d.mkdir(parents=True, exist_ok=True)
            flat = Image.new('RGB', sq.size, rgb)
            flat.paste(sq, mask=sq.getchannel('A'))
            flat.save(d / f'{p.stem}.webp', quality=86, method=6)
        done[p.stem] = im.size
        print(f'ok {p.name} {im.size[0]}x{im.size[1]}')
    for bg in BACKGROUNDS:
        names = sorted(done)
        cols, t = 6, 220
        sheet = Image.new('RGB', (cols * t, ((len(names) + cols - 1) // cols) * (t + 24)), (24, 26, 32))
        draw = ImageDraw.Draw(sheet)
        for i, n in enumerate(names):
            x, y = (i % cols) * t, (i // cols) * (t + 24)
            sheet.paste(Image.open(dst / bg / f'{n}.webp').resize((t - 8, t - 8)), (x + 4, y + 4))
            draw.text((x + 6, y + t - 2), f'{n} {done[n][0]}px', fill=(230, 225, 215))
        sheet.save(dst / f'sheet-{bg}.png')
    print(f'{len(done)}/{len(files)} processed')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
