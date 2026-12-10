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

import json

import numpy as np
from PIL import Image, ImageDraw
from rembg import new_session, remove
from scipy import ndimage
import cv2

SIZE = 1024
BACKGROUNDS = {'white': (255, 255, 255), 'warm': (244, 239, 230)}
HEADROOM = 0.07  # gap above the head, as a share of the square's side
SHOULDERS = 1.08  # square side relative to the widest part of the figure
# Per photo, as shares of the source (left, top, right, bottom): `crop` keeps a box (someone else at the edge),
# `inpaint` paints boxes out from their surroundings (a microphone in front of the face).
FIXES = json.loads((Path(__file__).parent / 'crops.json').read_text())


def frame(cut: Image.Image) -> Image.Image:
    """Square head-and-shoulders crop from the person's own outline."""
    alpha = np.asarray(cut.getchannel('A'))
    a = alpha > 40
    # Keep the person and what touches them (microphone, lectern); drop loose scraps of background.
    lab, n = ndimage.label(a)
    if n > 1:
        sizes = ndimage.sum(a, lab, range(1, n + 1))
        keep = np.isin(lab, 1 + np.where(sizes >= 0.05 * sizes.max())[0])
        a &= keep
        cut.putalpha(Image.fromarray(np.where(ndimage.binary_dilation(keep, iterations=2), alpha, 0).astype(np.uint8)))
    rows = np.where(a.any(axis=1))[0]
    if not len(rows):
        raise ValueError('no person found')
    top, bottom = rows[0], rows[-1]
    widths = a.sum(axis=1)
    side = int(min(max(widths.max() * SHOULDERS, (bottom - top) * 0.75), max(cut.size)))
    # Centre on the head (the top quarter of the figure), not the shoulders, which a turned body shifts.
    # A photo that stops at the chest: end the square where it stops, so no hard edge shows.
    if bottom >= cut.size[1] - 2:
        side = min(side, int((bottom + 1 - top) / (1 - HEADROOM)))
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
            for l, t, r, b in FIXES['inpaint'].get(p.stem, []):
                px = np.asarray(im).copy()
                mask = np.zeros(px.shape[:2], np.uint8)
                mask[round(t * im.height) : round(b * im.height), round(l * im.width) : round(r * im.width)] = 255
                im = Image.fromarray(cv2.inpaint(px, mask, 5, cv2.INPAINT_TELEA))
            for l, t, r, b in FIXES['erase'].get(p.stem, []):
                # Someone else behind him, touching his outline: a flat green the cut-out reads as background.
                im.paste((0, 177, 64), (round(l * im.width), round(t * im.height), round(r * im.width), round(b * im.height)))
            if p.stem in FIXES['crop']:
                l, t, r, b = FIXES['crop'][p.stem]
                im = im.crop((round(l * im.width), round(t * im.height), round(r * im.width), round(b * im.height)))
            cut = remove(im, session=session, post_process_mask=True)
            sq = frame(cut)
            if p.stem in FIXES['zoom']:
                # Push a straight edge (where the source photo ends) out of the square.
                l, t, r, b = FIXES['zoom'][p.stem]
                sq = sq.crop((round(l * SIZE), round(t * SIZE), round(r * SIZE), round(b * SIZE))).resize((SIZE, SIZE), Image.LANCZOS)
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
