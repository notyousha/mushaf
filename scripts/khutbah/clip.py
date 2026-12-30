"""
Places a hearing was not sure of, heard again alone by the strongest model, each in three windows.

    python scripts/khutbah/clip.py out 138229@278-290=/media/uploads/x.mp4 [...]

Writes out/clips.txt: for each place, what was heard in each window. No text goes in with it, so that nothing is suggested.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

SITE = 'https://haramain.prh.gov.sa'

if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(exist_ok=True)
    model = WhisperModel('large-v3', device='cpu', compute_type='int8', cpu_threads=4)
    lines, sound = [], {}
    for x in sys.argv[2:]:
        place, path = x.split('=', 1)
        i, span = place.split('@')
        a, b = map(float, span.split('-'))
        if path not in sound:
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-user_agent', 'Mozilla/5.0', '-i', SITE + path, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], check=True, stdout=subprocess.PIPE).stdout
            sound = {path: np.frombuffer(raw, np.float32)}
        for before, after in ((0, 0), (4, 2), (8, 8)):
            s, e = max(0, a - before), b + after
            parts, _ = model.transcribe(sound[path][int(s * 16000):int(e * 16000)], language='ar', word_timestamps=True, beam_size=10, condition_on_previous_text=False)
            lines.append(f'{i} {s:.0f}-{e:.0f}: ' + ' '.join(f'{w.word.strip()}@{s + w.start:.1f}({w.probability:.2f})' for p in parts for w in p.words or []))
            print(lines[-1], flush=True)
        (out / 'clips.txt').write_text('\n'.join(lines) + '\n', 'utf8')
