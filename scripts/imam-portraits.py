"""
Makes public/haramain/imams/<id>-3.webp (480 px square, for lists) and <id>-big.webp (every pixel the source has,
for the imam's own page and the player), and public/haramain/muadhins/<id>-3.webp. docs/rebuild/LICENCES.md.

    python scripts/imam-portraits.py

Makkah's serving imams come from the Presidency's own prayers feed, where their photographs are the largest; everyone
else from haramain.info. Nothing is enlarged. Al-Dosari's is the owner's own picture and is never touched.
"""
import io
import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/haramain'
# haramain.info slug -> the start of the Presidency's id for the same man, matched by name and by eye.
OFFICIAL = {
    'binhumaid': '00d06e4a', 'khayyat-usama': 'cc26b914', 'sudais': '9d808090', 'ghazzawi': '22e47e98', 'muaiqly': '945eb817',
    'baleelah': 'd5b075e6', 'juhany': '89bb0553', 'turki': '8d37c7dd', 'shamsaan': 'e6db8e6b',
}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url.replace(' ', '%20'), headers={'User-Agent': 'Mozilla/5.0'}), timeout=50).read()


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
    feed = json.loads(get('https://haramainflagsapi.prh.gov.sa/prayers?mosque=mecca&take=400'))
    found = {}

    def walk(o):
        if isinstance(o, dict):
            who = o.get('imam')
            if isinstance(who, dict) and who.get('image'):
                found[who['id'][:8]] = who['image']
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)

    walk(feed)

    def one(job):
        kind, i = job
        url = found[OFFICIAL[i]] if kind == 'imams' and i in OFFICIAL else f"https://haramain.info/img/{'imams/sq' if kind == 'imams' else 'muadhins'}/{i}.jpg"
        im = Image.open(io.BytesIO(get(url))).convert('RGB')
        a = save(small(im), OUT / kind / f'{i}-3.webp', 84)
        b = save(im, OUT / kind / f'{i}-big.webp', 90) if kind == 'imams' else 0
        return f'{i} {im.width}x{im.height} {a}+{b}kB'

    jobs = [(k, i) for k in ('imams', 'muadhins') for i in people[k] if i != 'dosari']
    with ThreadPoolExecutor(6) as pool:
        print(' | '.join(pool.map(one, jobs)))


main()
