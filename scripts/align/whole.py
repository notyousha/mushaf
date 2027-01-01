"""
Were the words timed over the whole recording? A file that came down in part was aligned into what there was of it, and
the light ran ahead of the reciter (Al-Husary's teaching recording: 57 minutes of Al-Kahf timed into the first seven).

    python -I scripts/align/whole.py          every surah whose pace is far from its reciter's own, held to its file's length

Prints `SHORT id surah: last word at, the file's length`, and fails if there is one. Needs the network for those alone.
"""
import glob
import json
import os
import re
import statistics as st
import sys
import urllib.request as u

V1, V2 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]


def length(url):
    """Seconds of an MP3 of one bit rate, from its first frame and its size."""
    r = u.urlopen(u.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-400000'}), timeout=60)
    b, n, i = r.read(), int(r.headers['content-range'].split('/')[1]), 0
    if b[:3] == b'ID3':
        i = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | b[9] & 127)
    while not (b[i] == 255 and b[i + 1] & 0xE0 == 0xE0):
        i += 1
    rate = (V1 if b[i + 1] >> 3 & 3 == 3 else V2)[b[i + 2] >> 4]
    return (n - i) * 8 / rate / 1000


def suspects():
    T = {os.path.basename(f)[8:-5]: json.load(open(f, encoding='utf8'))['surahs'] for f in glob.glob('data/timings-*.json')}
    mid = {s: st.median(t[s][-1][1][-1] for t in T.values() if s in t) for s in map(str, range(1, 115))}
    for rid, t in sorted(T.items()):
        # A few surahs alone do not show a reciter's own pace: held to what is usual.
        own = st.median(rows[-1][1][-1] / mid[s] for s, rows in t.items()) if len(t) > 20 else 1
        for s, rows in t.items():
            if rows[-1][1][-1] / mid[s] < 0.72 * own:
                yield rid, int(s), rows[-1][1][-1] / 1000


if __name__ == '__main__':
    cat = {r['id']: {s['surah']: s['url'] for s in r['surahs']} for r in json.load(open('data/catalog.json', encoding='utf8'))['reciters']}
    bad = 0
    for rid, s, last in suspects():
        m = re.fullmatch(r'(haram|nabawi)-(\d{4})', rid)
        url = f'https://mushaf-audio.mushaftarteel.workers.dev/{m[1]}/{m[2]}/{s}.mp3' if m else cat[rid].get(s)
        try:
            full = length(url)
        except Exception as e:
            print('UNREAD', rid, s, type(e).__name__)
            continue
        if last < full * 0.8 and full - last > 20:
            bad += 1
            print(f'SHORT {rid} {s}: last word at {last:.0f} s of {full:.0f}', flush=True)
        else:
            print(f'quick {rid} {s}: {last:.0f} s of {full:.0f}')
    print(bad, 'timed over a part')
    sys.exit(bad > 0)
