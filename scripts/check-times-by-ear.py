"""Do a recording's published times fit its sound? Every ayah should begin where the voice rises after a breath.

    python -I scripts/check-times-by-ear.py same <shard> <of>   which of our recordings are the ones mp3quran's API v4 has timed
    python -I scripts/check-times-by-ear.py qdc <shard> <of>    the Quran.com times the app already uses
    python -I scripts/check-times-by-ear.py words <shard> <of>  the fourteen the app now follows by the word
    python -I scripts/check-times-by-ear.py ours <shard> <of>   our own aligner's files, the recordings named in OURS
    python -I scripts/check-times-by-ear.py more <shard> <of>   every surah of the further matches `same` found on three

For each surah: the shift (s) at which the sound rises most at the ayahs' starts, for the first, middle and last third.
Three shifts near nought: the times are this file's. The tester found Al-Afasy's An-Naba 2 to 3 s out this way by ear.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import unicodedata
import urllib.request as u

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT + '/scripts/align')
from channels import mix  # noqa: E402
from words import file_of  # noqa: E402
FF = os.environ.get('FFMPEG', 'ffmpeg')
V4 = 'https://api.mp3quran.net/v4/'
cat = {r['id']: r for r in json.load(open(ROOT + '/data/catalog.json', encoding='utf8'))['reciters']}
src = open(ROOT + '/src/mushaf/data.ts', encoding='utf8').read()

OURS = ('sudais afasy minshawi abdulbasit shuraim muaiqly dosari hudhaify shatri budair juhany-hafs turki buayjan turki-abdulaziz '
        'abu-zaid husary-muallim abdulbasit-mujawwad qdc-afasy qdc-sudais qdc-husary qdc-minshawi').split()
# Hafs recordings whose surahs 78, 75 and 55 fitted, 28 Dec 2026. Three surahs are not a match (see Ali Jaber in data.ts).
MORE = [
    ('hani-rifai', 'hani-rifai/r1'), ('jaber', 'ali-jaber/r1'), ('shamsan', 'waleed-shamsan/r1'), ('husary', 'mahmoud-husary/r1'),
    ('ajmy', 'ahmad-ajmi/r1'), ('thubaiti', 'abdulbari-thubaiti/r1'), ('ayyub', 'muhammad-ayyub/r2'), ('ossi', 'abdulrahman-oosi/r1'),
    ('baleela', 'bandar-baleela/r1'), ('ghamdi-saad', 'saad-ghamdi/r1'), ('qarafi', 'abdullah-qarafi/r1'), ('raad-kurdi', 'raad-kurdi/r1'),
    ('ghilan', 'abdullah-ghailan/r1'), ('qasim', 'abdulmohsen-qasim/r1'),
]

def get(url, raw=False):
    for i in range(4):
        try:
            b = u.urlopen(u.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
            return b if raw else json.loads(b)
        except u.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(6)
        except Exception:
            time.sleep(4)
    return None


def loud(url):
    b = get(url, True)
    if not b:
        return None
    with tempfile.NamedTemporaryFile(delete=False) as f:
        f.write(b)
    x = np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f.name, *mix(f.name), '-ar', '8000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
    os.unlink(f.name)
    k = len(x) // 400
    return np.log10((x[: k * 400].reshape(k, 400) ** 2).mean(1) + 1e-7) * 10  # one number for 50 ms


def fit(e, starts):
    """(shift, rise at that shift, rise as given), by thirds."""
    c = np.concatenate([[0], np.cumsum(e)])
    out = []
    s = np.round(np.array(starts[1:]) * 20).astype(int)
    for z in np.array_split(s, 3 if len(s) >= 12 else 1):
        R = {}
        for o in range(-120, 121):
            i = z + o
            i = i[(i > 8) & (i < len(e) - 8)]
            if len(i) >= max(3, len(z) * 0.7):
                R[o] = float(((c[i + 7] - c[i + 1]) / 6 - (c[i] - c[i - 6]) / 6).mean())
        if not R:
            return None
        b = max(R, key=R.get)
        out.append((b / 20, round(R[b], 1), round(R.get(0, 0), 1)))
    return out


def v4starts(code, s):
    d = get(f'{V4}recitations/{code}/surahs/{s}/word-timings')
    first = {}
    for a, w, at, *_ in (d or {}).get('data', {}).get('words') or []:
        if a and w == 1:
            first.setdefault(a, at / 1000)
    return [first[a] for a in sorted(first)]


def say(*row):
    print('EAR\t' + '\t'.join(map(str, row)), flush=True)


mode, shard, of = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
def urls(r):
    if r in cat:
        return {s['surah']: s['url'] for s in cat[r]['surahs']}
    year = re.fullmatch(r'(haram|nabawi)-(\d{4})', r)  # a Taraweeh year is not in the catalogue: the Worker's own address
    return {s: f'https://mushaf-audio.mushaftarteel.workers.dev/{year[1]}/{year[2]}/{file_of(r, s)}.mp3' for s in range(1, 115)}
if mode == 'same':
    fold = lambda t: re.sub(r'[^\w]', '', re.sub('[أإآٱ]', 'ا', ''.join(c for c in unicodedata.normalize('NFD', t) if not unicodedata.combining(c)))).replace('ى', 'ي').replace('ة', 'ه')
    last = lambda t: {fold(w).removeprefix('ال') for w in t.split()} - {'عبد', 'بن', 'الشيخ', 'شيخ', 'محمد', 'احمد', 'علي', 'عبدالله', 'الله', 'رحمن', 'عزيز', 'عبدالرحمن', 'عبدالعزيز', 'خالد', 'ماهر', 'ياسر', 'صلاح', 'سعد', 'سعود', 'ابراهيم', 'محمود', 'خليل'}
    R, at = [], V4 + 'recitations?limit=200'
    while at:
        d = get(at)
        R += d['data']
        at = (d.get('links') or {}).get('next')
        at = 'https://api.mp3quran.net' + at if at else None
    for r in sorted(cat)[shard::of]:
        U = urls(r)
        for x in R:
            if not (last(cat[r]['name']) & last(x['reciter']['name'])):
                continue
            row = []
            for s in (78, 75, 55):
                st = v4starts(x['code'], s)
                e = loud(U[s]) if s in U and len(st) > 5 else None
                row.append(fit(e, st) if e is not None else None)
            say(r, x['code'], *row)
else:
    if mode == 'qdc':
        t = re.findall(r"'(qdc-\w+)': \{ qdc: (\d+), path: '[^']+', ok: '([\d,]*)', ayahs: '([\d,]*)'", src)
        assert len(t) == 4, 'the table in data.ts reads otherwise now'
        jobs = [(r, q, int(s)) for r, q, a, b in t for s in (a + ',' + b).split(',') if s]
    elif mode == 'ours':
        F = {r: json.load(open(f'{ROOT}/data/timings-{r}.json'))['surahs'] for r in (os.environ.get('ONLY') or ' '.join(OURS)).split() if os.path.exists(f'{ROOT}/data/timings-{r}.json')}
        jobs = [(r, None, int(s)) for r in F for s in F[r]]
    else:
        t = MORE if mode == 'more' else re.findall(r"^  '([\w-]+)': '([\w-]+/r\d)',", src, re.M)
        assert len(t) >= 14, len(t)
        jobs = [(r, c, s) for r, c in t for s in sorted(urls(r))]
    for r, c, s in jobs[shard::of]:
        if mode == 'qdc':
            d = (get(f'https://api.qurancdn.com/api/qdc/audio/reciters/{c}/audio_files?chapter={s}&segments=true') or {}).get('audio_files', [{}])[0]
            st, url = [v['timestamp_from'] / 1000 for v in d.get('verse_timings', []) if v.get('timestamp_from') is not None], d.get('audio_url')
        elif mode == 'ours':
            st, url = [x[1][0] / 1000 for x in F[r][str(s)]], urls(r).get(s)
        else:
            st, url = v4starts(c, s), urls(r)[s]
        if len(st) < 5:
            say(r, s, 'few ayahs')
            continue
        e = loud(url) if url else None
        say(r, s, fit(e, st) if e is not None else 'no sound')
