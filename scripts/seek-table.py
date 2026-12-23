"""Seek tables for a mushaf whose MP3s vary in bitrate (src/player/exact.ts): the byte of every tenth frame.

    python scripts/seek-table.py burhaji-nabawi

Reads each surah's frames as the app is served it and writes public/seek/<reciter>/<surah>.bin. Prints how far off a
seek by the file's own hundred-place table would be.
"""
import json
import struct
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]


def size(b, i):
    """The length and sample rate of an MPEG-1 layer III frame at i, or None."""
    if b[i] != 0xFF or b[i + 1] & 0xFE != 0xFA or b[i + 2] >> 4 in (0, 15) or b[i + 2] >> 2 & 3 == 3:
        return None
    rate = (44100, 48000, 32000)[b[i + 2] >> 2 & 3]
    return 144000 * RATES[b[i + 2] >> 4] // rate + (b[i + 2] >> 1 & 1), rate


def table(b):
    i = 10 + sum(b[6 + k] << 7 * (3 - k) for k in range(4)) if b[:3] == b'ID3' else 0
    x = b.find(b'Xing', i, i + 300)
    toc = b[x + 16:x + 116] if x > 0 else None
    head = i
    if x > 0:
        i += size(b, i)[0]
    at, n = [], 0
    while i < len(b) - 4 and b[i:i + 3] != b'TAG':
        f = size(b, i)
        if not f:
            i += 1
            continue
        if n % 10 == 0:
            at.append(i)
        i, n, rate = i + f[0], n + 1, f[1]
    return at, n, rate, toc, head


who = sys.argv[1]
c = json.loads((ROOT / 'data/catalog.json').read_text('utf8'))
out = ROOT / 'public/seek' / who
out.mkdir(parents=True, exist_ok=True)
worst = 0
for s in next(r for r in c['reciters'] if r['id'] == who)['surahs']:
    if not s['url'].startswith('http'):
        continue
    b = urllib.request.urlopen(urllib.request.Request(s['url'], headers={'User-Agent': 'Mozilla/5.0'}), timeout=900).read()
    at, n, rate, toc, head = table(b)
    gaps = [q - p for p, q in zip(at, at[1:])]
    assert max(gaps) < 65536, s['surah']
    (out / f"{s['surah']}.bin").write_bytes(struct.pack(f'<III{len(gaps)}H', at[0], n, rate, *gaps))
    if toc:
        total, k = n * 1152 / rate, 0
        off = 0
        for p in range(100):
            byte = head + toc[p] / 256 * (len(b) - head)
            while k < len(at) - 1 and at[k] < byte:
                k += 1
            off = max(off, abs(k * 11520 / rate - total * p / 100))
        worst = max(worst, off)
        print(s['surah'], f'{total:.0f} s, up to {off:.1f} s off by its own table', flush=True)
print('worst', round(worst, 1))
