# Prints the per-reciter `ok` lists that src/mushaf/data.ts MP3QURAN carries; writes mp3quran-check.json in the cwd.
# Every surah of each mp3quran-timed reciter we stream: real duration from the file header (ffmpeg on the URL),
# then the timings must have every ayah, rise, and end within the file and not more than 15 s before its end.
import json, urllib.request, subprocess, re, imageio_ffmpeg, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
from concurrent.futures import ThreadPoolExecutor
ff = imageio_ffmpeg.get_ffmpeg_exe()
cat = {r['id']: r for r in json.load(open(ROOT / 'data/catalog.json', encoding='utf-8'))['reciters']}
AYAHS = {int(k): len(v) for k, v in json.load(open(ROOT / 'data/quran-text.json', encoding='utf-8')).items()}
pairs = {'muhanna': 159, 'qatami': 86, 'jileel': 20, 'salimi': 245, 'bukhatir': 46, 'matroud': 59, 'zahrani': 56, 'idrees-abkar': 12, 'banna-mujawwad': 122, 'tunaiji': 24}

def one(job):
    rid, read, s, url = job
    try:
        t = json.load(urllib.request.urlopen(f'https://www.mp3quran.net/api/v3/ayat_timing?surah={s}&read={read}', timeout=60))
        info = subprocess.run([ff, '-i', url], capture_output=True, encoding='utf-8', errors='replace', timeout=120).stderr
        m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', info)
        dur = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])
    except Exception as e:
        return rid, s, None, f'fetch {type(e).__name__}'
    ay = [x for x in t if x['ayah'] >= 1]
    starts = [x['start_time'] for x in ay]
    end = ay[-1]['end_time'] / 1000 if ay else 0
    if [x['ayah'] for x in ay] != list(range(1, AYAHS[s] + 1)): return rid, s, None, f'ayahs {len(ay)}/{AYAHS[s]}'
    if any(b <= a for a, b in zip(starts, starts[1:])): return rid, s, None, 'not rising'
    if end > dur + 0.5: return rid, s, None, f'past end {end:.1f}>{dur:.1f}'
    if dur - end > 15: return rid, s, None, f'ends early {dur - end:.1f}s'
    return rid, s, starts, f'ok {dur - end:+.1f}s'

jobs = [(rid, read, x['surah'], x['url']) for rid, read in pairs.items() for x in cat[rid]['surahs'] if x.get('url')]
res = {}
with ThreadPoolExecutor(8) as ex:
    for rid, s, starts, why in ex.map(one, jobs):
        res.setdefault(rid, {'ok': {}, 'bad': []})
        if starts: res[rid]['ok'][s] = starts
        else: res[rid]['bad'].append((s, why))
for rid, r in res.items():
    print(rid, pairs[rid], len(r['ok']), 'ok of', len(r['ok']) + len(r['bad']), 'bad:', sorted(r['bad'])[:6], flush=True)
json.dump({rid: {'read': pairs[rid], 'ok': sorted(r['ok'])} for rid, r in res.items()}, open('mp3quran-check.json', 'w'))
