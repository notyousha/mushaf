"""
Makes public/haramain/imams/<id>-3.webp (480 px square, for lists) and <id>-big.webp (every pixel the source has,
for the imam's own page and the player), and public/haramain/muadhins/<id>-3.webp. docs/rebuild/LICENCES.md.

    python scripts/imam-portraits.py

Makkah's serving imams are stills from the 4K prayers on the channel of the Presidency's agency for imams and muadhins
(youtube.com/@Emam_moathen, needs yt-dlp and imageio-ffmpeg); everyone else is from haramain.info. Nothing is enlarged.
Al-Dosari's is the owner's own picture and is never touched. Ids on the command line make only those.
"""
import io
import json
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/haramain'
# haramain.info slug -> video, second, then the 3:4 crop in the 3840 x 2160 still: middle, top, width.
# Each ends above the channel's own band along the bottom. Look at the result after changing one.
STILLS = {
    'binhumaid': ('yNEBZmAvlhk', 80, 1937, 180, 1000), 'khayyat-usama': ('W_ENeb-X_fA', 30, 1870, 170, 1060),
    'sudais': ('FJKiZDwmm1o', 30, 1998, 370, 1120), 'ghazzawi': ('TEP_OM2KT-0', 30, 1962, 170, 1160),
    'muaiqly': ('BtnG-aWABEg', 30, 1890, 120, 1160), 'baleelah': ('LDXOZ32gooM', 80, 2004, 130, 1160),
    'juhany': ('VrRq67Th6uM', 80, 1998, 120, 1080), 'turki': ('5kCklNt4DF0', 30, 1920, 150, 1160),
    'shamsaan': ('37xNVyRA3WE', 30, 1910, 120, 1160),
}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url.replace(' ', '%20'), headers={'User-Agent': 'Mozilla/5.0'}), timeout=50).read()


def still(video, second, mid, top, width):
    import imageio_ffmpeg

    link = subprocess.run([sys.executable, '-m', 'yt_dlp', '-g', '-f', 'bv[height=2160]', f'https://www.youtube.com/watch?v={video}'],
                          capture_output=True, text=True, check=True, timeout=90).stdout.split()[0]
    png = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error', '-ss', str(second), '-i', link, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'],
                         capture_output=True, check=True, timeout=90).stdout
    return Image.open(io.BytesIO(png)).crop((mid - width // 2, top, mid + width // 2, top + width * 4 // 3))


def save(im, dest, quality):
    im.save(dest, 'WEBP', quality=quality, method=6)
    return dest.stat().st_size // 1024


def small(im):
    side = min(im.size)
    left = (im.width - side) // 2
    im = im.crop((left, 0, left + side, side))
    im.thumbnail((480, 480), Image.LANCZOS)
    return im


def main():
    people = json.loads((ROOT / 'data/haramain.json').read_text(encoding='utf-8'))

    def one(job):
        kind, i = job
        if kind == 'imams' and i in STILLS:
            im = still(*STILLS[i]).convert('RGB')
        else:
            im = Image.open(io.BytesIO(get(f"https://haramain.info/img/{'imams/sq' if kind == 'imams' else 'muadhins'}/{i}.jpg"))).convert('RGB')
        a = save(small(im), OUT / kind / f'{i}-3.webp', 84)
        b = save(im, OUT / kind / f'{i}-big.webp', 90) if kind == 'imams' else 0
        return f'{i} {im.width}x{im.height} {a}+{b}kB'

    jobs = [(k, i) for k in ('imams', 'muadhins') for i in people[k] if i != 'dosari' and (i in sys.argv[1:] or not sys.argv[1:])]
    with ThreadPoolExecutor(4) as pool:
        print(' | '.join(pool.map(one, jobs)))


main()
