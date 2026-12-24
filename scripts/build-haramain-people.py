"""
Builds data/haramain.json and public/haramain/{imams,muadhins}/<id>.webp from a scrape of haramain.info
(docs/rebuild/LICENCES.md).

    python scripts/build-haramain-people.py C:/Users/yoush/mushaf-haramain-src

The scrape's `lead` line is a 404 message, not a summary, so it is dropped. Ids are haramain.info's slugs;
`roster` links an imam to the app's own person id (data/imams.json, or a studio reciter's id) where one exists.
"""
import json
import sys
from pathlib import Path

from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else 'C:/Users/yoush/mushaf-haramain-src')
ROOT = Path(__file__).resolve().parent.parent
SIZE = 360

# haramain.info slug -> the app's person id. Matched by name by hand; None where the app has nobody yet.
ROSTER = {
    'alalsheikh': 'alsheikh', 'ayyub': 'ayyub', 'baleelah': 'baleela', 'barhaji': 'burhaji', 'buayjan': 'buayjan',
    'budair': 'budair', 'dosari': 'dosari', 'ghamdi': 'ghamdi', 'hameed-ahmad': 'humaid', 'hudhaify': 'hudhaify',
    'hudhaify-ahmad': 'hudhaify-ahmad', 'jaber': 'jaber', 'juhany': 'juhany', 'maghamsi': 'maghamsi',
    'muaiqly': 'muaiqly', 'muhanna': 'muhanna', 'qasim': 'qasim', 'quraafi': 'qarafi', 'shamsaan': 'shamsan',
    'shuraim': 'shuraim', 'sudais': 'sudais', 'talib': 'altalib', 'thubaity': 'thubaiti', 'turki': 'turki',
}
# The imams haramain.info's home page lists as serving now, in its order.
CURRENT = {
    'mk': ['binhumaid', 'khayyat-usama', 'sudais', 'ghazzawi', 'muaiqly', 'baleelah', 'juhany', 'dosari', 'turki', 'shamsaan'],
    'md': ['hudhaify', 'thubaity', 'maghamsi', 'alalsheikh', 'qasim', 'budair', 'muhanna', 'buayjan', 'hudhaify-ahmad', 'barhaji', 'quraafi'],
}
PARTICLES = {'al', 'ash', 'as', 'ath', 'ad', 'ar', 'aal', 'bin', 'an', 'az'}


def short(title):
    """'Prof. Dr. Abdul Rahman Sudais' -> 'Dr. Sudais'; 'Sheikh Badr Al Turki' -> 'Sheikh Al Turki'."""
    words = title.split()
    honour = 'Dr.' if 'Dr.' in words else words[0] if words[0] in ('Sheikh', 'Dr.') else ''
    tail = [words[-1]]
    if len(words) > 2 and words[-2].lower() in PARTICLES:
        tail.insert(0, words[-2])
    return ' '.join([honour, *tail]).strip()


def photo(src, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src).convert('RGB')
    im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    im.save(dest, 'WEBP', quality=74, method=6)


def main():
    d = json.loads((SRC / 'haramain.json').read_text(encoding='utf-8'))
    bios = json.loads((ROOT / 'data/haramain-bios.json').read_text(encoding='utf-8'))
    out = {'imams': {}, 'muadhins': {}}
    for p in d['imams']:
        i = p['id']
        out['imams'][i] = {
            'roster': ROSTER.get(i),
            'title': p['title'],
            'short': short(p['title']),
            'fullName': p['fullName'],
            'nameAr': p['nameAr'],
            'mosque': p['mosque'],
            'current': i in CURRENT[p['mosque']],
            'bio': bios[i],  # our own wording of the same facts
            'source': p['source'],
            'facts': [[f['label'], f['value']] for f in p['facts']],
        }
        if i != 'dosari':  # the owner's own photo: dosari-2.webp
            photo(SRC / 'img' / f'img__imams__sq__{i}.jpg', ROOT / 'public/haramain/imams' / f'{i}.webp')
    for p in d['muadhins']:
        i = p['id']
        out['muadhins'][i] = {'title': p['title'], 'short': p['title'], 'fullName': p['fullName'], 'nameAr': p['nameAr'], 'mosque': p['mosque']}
        photo(SRC / 'img' / f'img__muadhins__{i}.jpg', ROOT / 'public/haramain/muadhins' / f'{i}.webp')
    # Two imams one short name (the Hudhaifys, the Khayyats): both get their full title instead.
    shorts = [v['short'] for v in out['imams'].values()]
    for v in out['imams'].values():
        if shorts.count(v['short']) > 1:
            v['short'] = v['title'].replace('Prof. ', '')
    # Order: serving imams first in the site's order, then the rest by name.
    order = {s: n for n, s in enumerate(CURRENT['mk'] + CURRENT['md'])}
    out['imams'] = dict(sorted(out['imams'].items(), key=lambda kv: (order.get(kv[0], 999), kv[1]['title'].split()[-1])))
    (ROOT / 'data/haramain.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    total = sum(f.stat().st_size for f in (ROOT / 'public/haramain').rglob('*.webp'))
    print(f"{len(out['imams'])} imams, {len(out['muadhins'])} muadhins, photos {total // 1024} kB")


main()
