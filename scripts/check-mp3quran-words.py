"""Which surahs of the recordings we stream from mp3quran can be followed by the word (its API v4, word-timings).

    python -I scripts/check-mp3quran-words.py > ok.json      about 5 minutes: 600 requests a minute are allowed

A surah is kept when every ayah has as many words as the printed Hafs page, each with a time of its own, all rising,
the last inside our file and no more than 15 s before its end, and none of them guessed by the API ("estimated") beyond
one in fifty. Nothing of theirs is written down but the surah numbers.
"""
import json
import os
import sys
import time
import urllib.request as u
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CODES = {'muhanna': 'khalid-mohanna/r1', 'qatami': 'nasser-qatami/r1', 'jileel': 'khalid-jalil/r1', 'salimi': 'mansour-salimi/r1',
         'bukhatir': 'salah-bukhatir/r1', 'matroud': 'abdullah-matrood/r1', 'zahrani': 'abdulaziz-zahrani/r1', 'idrees-abkar': 'idrees-abkar/r1',
         'banna-mujawwad': 'mahmoud-banna/r2', 'tunaiji': 'khalifa-tunaiji/r1', 'minshawi-mujawwad': 'muhammad-minshawi/r2',
         'qurashi': 'yasser-qurashi/r1', 'maasrawi': 'ahmad-masarawi/r1', 'luhaidan': 'muhammad-luhaidan/r1'}
timed = json.load(open(ROOT + '/data/timings-burhaji-nabawi.json', encoding='utf8'))['surahs']  # As many times as printed words, all 6,236 (28 Dec 2026).
WORDS = {int(s): [len(w) for _, w in rows] for s, rows in timed.items()}
cat = {r['id']: {s['surah']: s for s in r['surahs']} for r in json.load(open(ROOT + '/data/catalog.json', encoding='utf8'))['reciters']}


def get(url, head=False):
    for i in range(5):
        try:
            r = u.urlopen(u.Request(url, headers={'User-Agent': 'Mozilla/5.0'}, method='HEAD' if head else 'GET'), timeout=30)
            return r if head else json.load(r)
        except u.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(int(e.headers.get('Retry-After') or 5))
        except Exception:
            time.sleep(3)
    raise RuntimeError(url)


def one(job):
    who, s = job
    d = get(f'https://api.mp3quran.net/v4/recitations/{CODES[who]}/surahs/{s}/word-timings')
    if not d or not d['data'].get('words'):
        return who, s, 'no words'
    first = {}
    for a, w, at, *_ in d['data']['words']:
        first.setdefault((a, w), at)
    want = [(a + 1, w + 1) for a, n in enumerate(WORDS[s]) for w in range(n)]
    got = {k: v for k, v in first.items() if k[0] >= 1}
    if set(got) != set(want):
        return who, s, f'{len(set(want) - set(got))} words missing, {len(set(got) - set(want))} over'
    t = [got[k] for k in want]
    if any(b < a for a, b in zip(t, t[1:])):
        return who, s, 'not rising'
    if len(d['data'].get('estimated') or []) > len(want) / 50:
        return who, s, f"{len(d['data']['estimated'])} guessed"
    return who, s, max(e for *_, e, _o in d['data']['words'])


def main():
    who = sys.argv[1:] or list(CODES)
    jobs = [(w, s) for w in who for s in sorted(cat[w])]
    out, bad = {}, {}
    with ThreadPoolExecutor(8) as pool:
        for w, s, r in pool.map(one, jobs):
            if isinstance(r, str):
                bad.setdefault(w, {})[s] = r
            else:
                out.setdefault(w, {})[s] = r
    json.dump(out, sys.stdout)
    for w in who:
        print(w, len(out.get(w, {})), 'of', len(cat[w]), dict(list(bad.get(w, {}).items())[:9]), file=sys.stderr)


main()
