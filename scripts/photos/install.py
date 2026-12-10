"""
Copy the reviewed cut-outs into public/, under the names the catalogue already uses.

    python scripts/photos/install.py <photos-artifact>/warm
    python scripts/photos/install.py <folder of portraits the owner finished by hand>

Each <stem>.webp replaces public/<stem>.webp, or public/<stem>.jpg where that is
the shipped name (Al-Dosari's sheikh.jpg). 640 px: the largest a portrait is drawn
is about 150 CSS px, so 640 covers a 3x screen with room for the player's zoom,
and keeps the precache near today's size.
"""
import sys
from pathlib import Path

from PIL import Image

SIZE = 640
PUBLIC = Path(__file__).resolve().parents[2] / 'public'


def main(src: Path) -> None:
    n = 0
    for p in sorted([*src.glob('*.webp'), *src.glob('*.png')]):
        im = Image.open(p).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
        if (PUBLIC / f'{p.stem}.jpg').exists():
            im.save(PUBLIC / f'{p.stem}.jpg', quality=86, optimize=True, progressive=True)
        elif (PUBLIC / f'{p.stem}.webp').exists():
            im.save(PUBLIC / f'{p.stem}.webp', quality=84, method=6)
        else:
            print(f'skip {p.name}: no shipped photo of that name')
            continue
        n += 1
    print(f'{n} portraits installed')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
