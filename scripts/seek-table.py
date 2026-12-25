"""Seek tables for recordings whose MP3s vary in bitrate (src/player/exact.ts): the byte of every tenth frame.

    python scripts/seek-table.py nabawi-1447 [first surah] [last surah]

Reads each surah's frames as the app is served it and writes public/seek/<recording>/<surah>.bin, for those of its files that
do vary. Prints how far off a seek by the file's own hundred-place table would be. Run by .github/workflows/seek.yml.
"""
import json
import struct
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKER = 'https://mushaf-audio.mushaftarteel.workers.dev'
ONE = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
TWO = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]


def size(b, i):
    """Length, sample rate, samples and bitrate of a layer III frame at i, or None."""
    if i + 4 > len(b) or b[i] != 0xFF or b[i + 1] & 0xE6 != 0xE2 or b[i + 1] >> 3 & 3 == 1 or b[i + 2] >> 4 in (0, 15) or b[i + 2] >> 2 & 3 == 3:
        return None
    v = b[i + 1] >> 3 & 3
    rate = (44100, 48000, 32000)[b[i + 2] >> 2 & 3] // {3: 1, 2: 2, 0: 4}[v]
    k = (ONE if v == 3 else TWO)[b[i + 2] >> 4]
    return (144000 if v == 3 else 72000) * k // rate + (b[i + 2] >> 1 & 1), rate, 1152 if v == 3 else 576, k


def table(b):
    i = 10 + sum(b[6 + k] << 7 * (3 - k) for k in range(4)) if b[:3] == b'ID3' else 0
    while not (size(b, i) and size(b, i + size(b, i)[0])):
        i += 1
    head, toc = i, None
    # The first frame may hold the file's own table and no sound.
    if any(t in b[i:i + 200] for t in (b'Xing', b'Info', b'VBRI')):
        x = b.find(b'Xing', i, i + 200)
        if x > 0 and b[x + 7] & 4:
            x += 8 + 4 * (b[x + 7] & 1) + 2 * (b[x + 7] & 2)
            toc = b[x:x + 100]
        i += size(b, i)[0]
    at, n, kinds, lost = [], 0, set(), 0
    while i < len(b) - 4 and b[i:i + 3] != b'TAG':
        f = size(b, i)
        # After a break in the frames only one that another follows counts.
        if not f or (lost and i + f[0] < len(b) - 4 and not size(b, i + f[0])):
            i += 1
            lost += 1
            continue
        lost = 0
        if n % 10 == 0:
            at.append(i)
        kinds.add(f[3])
        shape = f[1:3]
        i, n = i + f[0], n + 1
    return at, n, shape, kinds, toc, head


def files(who):
    place = who.split('-')[0]
    if place in ('nabawi', 'haram'):
        year = int(who.split('-')[1])
        rows = json.loads((ROOT / 'data/mosque-years.json').read_text('utf8'))['mosques']
        row = next(r for r in rows[{'nabawi': 'madinah', 'haram': 'makkah'}[place]] if r['year'] == year)
        return [(n + 1, f'{WORKER}/{place}/{year}/{n + 1}.mp3', size) for n, size in enumerate(row['bytes'])]
    c = json.loads((ROOT / 'data/catalog.json').read_text('utf8'))
    return [(s['surah'], s['url'], s.get('bytes')) for s in next(r for r in c['reciters'] if r['id'] == who)['surahs'] if s['url'].startswith('http')]


def fetch(url):
    for left in (3, 2, 1, 0):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=300).read()
        except OSError:
            if not left:
                raise
            time.sleep(10)


if __name__ == '__main__':
    who = sys.argv[1]
    a, z = (int(x) for x in (sys.argv[2:4] or (1, 114)))
    out = ROOT / 'public/seek' / who
    out.mkdir(parents=True, exist_ok=True)
    for surah, url, known in files(who):
        if not a <= surah <= z:
            continue
        b = fetch(url)
        if known and abs(len(b) - known) > 4000:
            print(f'{who} {surah}: {len(b)} bytes, the catalogue says {known}: its timings may be of another file', flush=True)
        at, n, (rate, samples), kinds, toc, head = table(b)
        if len(kinds) == 1:
            print(who, surah, 'steady', kinds, flush=True)
            continue
        gaps = [q - p for p, q in zip(at, at[1:])]
        assert max(gaps) < 65536, surah
        # The app counts 1,152 samples to a frame; half as many is the same as twice the rate.
        said = rate * 1152 // samples
        (out / f'{surah}.bin').write_bytes(struct.pack(f'<III{len(gaps)}H', at[0], n, said, *gaps))
        total, off, k = n * 1152 / said, 0, 0
        for p in range(100 if toc else 0):
            byte = head + toc[p] / 256 * (len(b) - head)
            while k < len(at) - 1 and at[k] < byte:
                k += 1
            off = max(off, abs(k * 11520 / said - total * p / 100))
        print(who, surah, f'{total:.1f} s, up to {off:.1f} s off by its own table' if toc else f'{total:.1f} s, no table of its own', flush=True)
