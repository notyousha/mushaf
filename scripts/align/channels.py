"""
Two channels into one, and not where they cancel: Al-Juhany's Hafs has one the other's opposite, and its mix is a hollow
whisper, 15 dB down, that no aligner or listener made anything of (1 Jan 2027; the only one of 132 voices and years).
`mix` gives ffmpeg's arguments for a recording. By hand, one surah of every voice: python scripts/align/channels.py <id>:<surah> ...: levels (dB) of left, right, their mix, and their correlation.
"""
import os
import subprocess
import sys
import tempfile
import urllib.request

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def mix(path=None, sound=None):
    """For ffmpeg, in place of `-ac 1`: a file's (or its bytes') channels made one, or the left alone where they are opposites."""
    raw = subprocess.run([os.environ.get('FFMPEG', 'ffmpeg'), '-v', 'quiet', '-t', '60', '-i', path or '-', '-map', '0:a', '-ac', '2', '-ar', '8000', '-f', 'f32le', '-'], input=sound, capture_output=True).stdout
    x = np.frombuffer(raw[:len(raw) // 8 * 8], 'f4').reshape(-1, 2)
    opposite = len(x) > 8000 and float((x[:, 0] * x[:, 1]).mean()) < -0.3 * float((x ** 2).mean() + 1e-12)
    return ['-af', 'pan=mono|c0=c0'] if opposite else ['-ac', '1']


if __name__ == '__main__':
    from clips import url_of


db = lambda x: round(float(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)), 1)


def look(who):
    r, s = who.split(':')
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
        f.write(urllib.request.urlopen(urllib.request.Request(url_of(r, int(s)), headers={'User-Agent': 'curl/8'}), timeout=300).read())
    print('CH', who, subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels,channel_layout,bit_rate,duration', '-of', 'csv=p=0', f.name], capture_output=True, text=True).stdout.strip())
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-map', '0:a', '-ac', '2', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True)
    print('CH', who, 'decoder said', len(raw.stderr.splitlines()), 'things', raw.stderr.decode()[:300].replace('\n', ' / '))
    x = np.frombuffer(raw.stdout, 'f4').reshape(-1, 2)
    for t in range(0, min(len(x) // 16000, 20), 10):
        y = x[t * 16000:(t + 10) * 16000]
        print('CH', who, t, 's left', db(y[:, 0]), 'right', db(y[:, 1]), 'mix', db(y.mean(1)), 'alike', round(float(np.corrcoef(y.T)[0, 1]), 2), flush=True)
    os.unlink(f.name)


for who in sys.argv[1:] if __name__ == '__main__' else ():
    try:
        look(who)
    except Exception as e:  # One bad file must not hide the others' results.
        print('CH', who, 'FAILED', type(e).__name__, str(e)[:120], flush=True)
