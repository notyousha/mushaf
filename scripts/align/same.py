"""
Is another host's recording the one we have times for? python scripts/align/same.py <id> <folder url> <shard>/<of>

A line a surah: seconds the other runs behind ours at the start, middle and end (waveforms laid over each other; the
peak's height beside it, 1 is the same sound), and how alike the other's two channels are (-1: they cancel).
"""
import os
import subprocess
import sys
import tempfile
import urllib.request

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from channels import mix
from clips import url_of

HZ = 8000


def pcm(url, *how):
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
        f.write(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=300).read())
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f.name, '-map', '0:a', *(how or mix(f.name)), '-ar', str(HZ), '-f', 'f32le', '-'], capture_output=True).stdout
    os.unlink(f.name)
    return np.frombuffer(raw, 'f4')


def shift(a, b, t, secs=15, most=3):
    """Where `secs` of a from t lie in b, in seconds from the same place, and how well."""
    x, lo = a[int(t * HZ):int((t + secs) * HZ)], max(0, int((t - most) * HZ))
    y = b[lo:int((t + secs + most) * HZ)]
    if len(y) <= len(x):
        y = np.pad(y, (0, len(x) - len(y) + HZ * most))
    n = 1 << (len(y) + len(x)).bit_length()
    c = np.fft.irfft(np.fft.rfft(y, n) * np.conj(np.fft.rfft(x, n)), n)[:len(y) - len(x) + 1]
    total = np.concatenate([[0], np.cumsum(y.astype('f8') ** 2)])
    e = np.sqrt((total[len(x):] - total[:-len(x)]) * float((x.astype('f8') ** 2).sum())) + 1e-9
    r = np.abs(c) / e[:len(c)]
    i = int(r.argmax())
    return (i + lo) / HZ - t, float(r[i])


if __name__ == '__main__':
    rid, folder, part = sys.argv[1:4]
    k, of = map(int, part.split('/'))
    for s in range(k + 1, 115, of):
        try:
            a, st = pcm(url_of(rid, s)), pcm(f'{folder}{s:03d}.mp3', '-ac', '2').reshape(-1, 2)
            b, end = st.mean(1), len(a) / HZ
            at = [0] if end < 20 else [0, max(0, end / 2 - 7), end - 16]
            print('SAME', s, f'{end:.2f} {len(b) / HZ:.2f} s', *(f'{d:+.3f}({r:.2f})' for d, r in (shift(a, b, t, min(15, end - 1)) for t in at)), 'channels', round(float(np.corrcoef(st[:HZ * 60].T)[0, 1]), 2), flush=True)
        except Exception as e:  # One bad file must not hide the others' results.
            print('SAME', s, 'FAILED', type(e).__name__, str(e)[:100], flush=True)
