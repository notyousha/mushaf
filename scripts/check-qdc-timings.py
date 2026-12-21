# Prints the per-reciter `ok` lists that src/mushaf/data.ts QDC carries; writes qdc-check.json in the cwd.
# Quran Foundation (quran.com) chapter recitations: word segments are made for QDC's own file, so the app plays
# that exact audio_url. Every surah: real duration from the file header (ffmpeg on the URL), then
#   the API's audio_url is the URL the catalog plays; its duration (whole seconds) is within 1.5 s of the file;
#   every ayah is there in order; each ayah's segments name every word 1..n, n = the words our layout has;
#   word starts rise (a repeated word keeps its first start); the last segment ends inside the file (0.1 s grace for frame rounding).
# Usage: python scripts/check-qdc-timings.py [reciter-id ...]
import json, urllib.request, subprocess, re, sys, imageio_ffmpeg, pathlib
from concurrent.futures import ThreadPoolExecutor
ROOT = pathlib.Path(__file__).resolve().parent.parent
ff = imageio_ffmpeg.get_ffmpeg_exe()
cat = {r['id']: r for r in json.load(open(ROOT / 'data/catalog.json', encoding='utf-8'))['reciters']}
AYAHS = {int(k): len(v) for k, v in json.load(open(ROOT / 'data/quran-text.json', encoding='utf-8')).items()}
WORDS = {}
for page in json.load(open(ROOT / 'data/mushaf-layout.json', encoding='utf-8'))['pages']:
    for line in page:
        for w in line['w']:
            if len(w) > 1:
                s, a, _ = w[1].split(':')
                WORDS[(int(s), int(a))] = WORDS.get((int(s), int(a)), 0) + 1
# Our catalog id -> QDC recitation id (api.qurancdn.com/api/qdc/audio/reciters).
pairs = {'qdc-afasy': 7, 'qdc-sudais': 3, 'qdc-husary': 6, 'qdc-minshawi': 9}


def one(job):
    rid, qid, s, url = job
    try:
        api = f'https://api.qurancdn.com/api/qdc/audio/reciters/{qid}/audio_files?chapter={s}&segments=true'
        # Python's default User-Agent is refused (403) by the API's edge.
        req = urllib.request.Request(api, headers={'User-Agent': 'Mozilla/5.0'})
        f = json.load(urllib.request.urlopen(req, timeout=60))['audio_files'][0]
        info = subprocess.run([ff, '-i', url], capture_output=True, encoding='utf-8', errors='replace', timeout=120).stderr
        m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', info)
        dur = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])
    except Exception as e:
        return rid, s, False, f'fetch {type(e).__name__}'
    if f['audio_url'] != url: return rid, s, False, f'url {f["audio_url"]}'
    if abs(f['duration'] / 1000 - dur) > 1.5: return rid, s, False, f'duration api {f["duration"] / 1000} file {dur:.2f}'
    vt = f['verse_timings']
    if [v['verse_key'] for v in vt] != [f'{s}:{a}' for a in range(1, AYAHS[s] + 1)]: return rid, s, False, f'ayahs {len(vt)}/{AYAHS[s]}'
    last, end = -1, 0
    for a, v in enumerate(vt, 1):
        # Same reading as qdcSurah in src/mushaf/data.ts: entries without times are dropped, a word read again
        # (the reciter going back) keeps its first start, and every word of the ayah must have one.
        seg = [x for x in v['segments'] if len(x) >= 3]
        first = {}
        for x in seg: first.setdefault(x[0], x[1])
        if sorted(first) != list(range(1, WORDS[(s, a)] + 1)): return rid, s, False, f'words {s}:{a} {sorted(first)[:3]}../{WORDS[(s, a)]}'
        for w in sorted(first):
            if first[w] < last: return rid, s, False, f'not rising {s}:{a}:{w}'
            last = first[w]
        end = max([end] + [x[2] for x in seg])
    if end / 1000 > dur + 0.1: return rid, s, False, f'past end {end / 1000:.2f}>{dur:.2f}'
    return rid, s, True, f'ok {dur - end / 1000:+.2f}s'


want = sys.argv[1:] or list(pairs)
jobs = [(rid, pairs[rid], x['surah'], x['url']) for rid in want for x in cat[rid]['surahs'] if x.get('url')]
res = {}
with ThreadPoolExecutor(6) as ex:
    for rid, s, ok, why in ex.map(one, jobs):
        r = res.setdefault(rid, {'ok': [], 'bad': []})
        (r['ok'].append(s) if ok else r['bad'].append((s, why)))
for rid, r in res.items():
    print(rid, pairs[rid], len(r['ok']), 'ok of', len(r['ok']) + len(r['bad']), 'bad:', sorted(r['bad']), flush=True)
json.dump({rid: {'qdc': pairs[rid], 'ok': sorted(r['ok'])} for rid, r in res.items()}, open('qdc-check.json', 'w'))
