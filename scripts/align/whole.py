"""
Were the words timed over the whole recording? A file that came down in part was aligned into what there was of it, and
the light ran ahead of the reciter (Al-Husary's teaching recording: 57 minutes of Al-Kahf timed into the first seven).
Makkah 1432 and 1435 are named too: a surah's pace is right there, and the file goes on with the rest of the prayer.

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
    """Seconds of an MP3: by the count of frames it opens with, or its size at the mean rate of its first 400 kB."""
    r = u.urlopen(u.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-400000'}), timeout=60)
    b, n, i = r.read(), int(r.headers['content-range'].split('/')[1]), 0
    if b[:3] == b'ID3':
        i = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | b[9] & 127)
    first, took, secs = None, 0, 0.0
    while i + 4 < len(b):
        v, rate, hz = b[i + 1] >> 3 & 3, b[i + 2] >> 4, b[i + 2] >> 2 & 3
        # Layer III, a rate and a frequency: anything else is not a frame.
        if not (b[i] == 255 and b[i + 1] & 0xE6 == 0xE2 and v != 1 and 0 < rate < 15 and hz < 3):
            i += 1
            continue
        hz, per = [44100, 48000, 32000][hz] >> {3: 0, 2: 1, 0: 2}[v], 1152 if v == 3 else 576
        size = per // 8 * (V1 if v == 3 else V2)[rate] * 1000 // hz + (b[i + 2] >> 1 & 1)
        if first is None:
            first = i
            x = max(b.find(b'Xing', i, i + 64), b.find(b'Info', i, i + 64))
            if x > 0 and b[x + 7] & 1:
                return int.from_bytes(b[x + 8:x + 12], 'big') * per / hz
        took, secs, i = took + size, secs + per / hz, i + size
    return (n - first) * secs / took


def suspects():
    """Those whose file is larger than their timed length asks for, at the bytes a second usual for the voice; a voice of
    a few surahs, or of files of several rates, is held to the usual pace too."""
    size = {r['id']: {str(s['surah']): s.get('bytes') or 0 for s in r['surahs']} for r in json.load(open('data/catalog.json', encoding='utf8'))['reciters']}
    for place, rows in json.load(open('data/mosque-years.json', encoding='utf8'))['mosques'].items():
        for y in rows:
            size[f"{'haram' if place == 'makkah' else 'nabawi'}-{y['year']}"] = {str(i + 1): b or 0 for i, b in enumerate(y['bytes'])}
    T = {os.path.basename(f)[8:-5]: json.load(open(f, encoding='utf8'))['surahs'] for f in glob.glob('data/timings-*.json')}
    mid = {s: st.median(t[s][-1][1][-1] for t in T.values() if s in t) for s in map(str, range(1, 115))}
    for rid, t in sorted(T.items()):
        rate = {s: size.get(rid, {}).get(s, 0) / rows[-1][1][-1] for s, rows in t.items()}
        known = [x for x in rate.values() if x]
        # The lower part: in a voice with many cut short, the middle is one of them.
        usual = sorted(known)[len(known) // 4] if known else 0
        own = st.median(rows[-1][1][-1] / mid[s] for s, rows in t.items()) if len(t) > 20 else 1
        for s, rows in t.items():
            last = rows[-1][1][-1]
            if last > 60000 and rate[s] > usual * 1.1 or not rate[s] or last / mid[s] < 0.72 * own:
                yield rid, int(s), last / 1000


if __name__ == '__main__':
    cat = {r['id']: {s['surah']: s['url'] for s in r['surahs']} for r in json.load(open('data/catalog.json', encoding='utf8'))['reciters']}
    from concurrent.futures import ThreadPoolExecutor

    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from words import file_of

    def held(x):
        rid, s, last = x
        m = re.fullmatch(r'(haram|nabawi)-(\d{4})', rid)
        url = f'https://mushaf-audio.mushaftarteel.workers.dev/{m[1]}/{m[2]}/{file_of(rid, s)}.mp3' if m else cat.get(rid, {}).get(s)
        try:
            return rid, s, last, length(url)
        except Exception as e:
            return rid, s, last, type(e).__name__

    bad = n = 0
    with ThreadPoolExecutor(6) as pool:
        for rid, s, last, full in pool.map(held, suspects()):
            n += 1
            if isinstance(full, str):
                print('UNREAD', rid, s, full)
            # After the last word's start there is that word, and in some a prayer's takbir or a closing line.
            elif full - last > max(25, full * 0.05):
                bad += 1
                print(f'SHORT {rid} {s}: last word at {last:.0f} s of {full:.0f}', flush=True)
    print(n, 'looked at,', bad, 'timed over a part')
    sys.exit(bad > 0)
