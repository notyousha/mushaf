"""
What is said in khutbahs the Presidency gives no text for, with the second of each word, by one speech model.

    python scripts/khutbah/hear.py large-v3 out 146868=/media/uploads/prh/yt/6DiHbevtuUM.mp4 [...]

Writes out/<id>.<model>.json: [{s, e, t, w: [[word, start, how sure]]}]. Run it with two models: each drops lines the
imam repeats, and never the same ones, so the text is only taken where both are looked at.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

SITE = 'https://haramain.prh.gov.sa'

if __name__ == '__main__':
    name, out = sys.argv[1], Path(sys.argv[2])
    out.mkdir(exist_ok=True)
    model = WhisperModel(name, device='cpu', compute_type='int8', cpu_threads=4)
    for x in sys.argv[3:]:
        i, path = x.split('=', 1)
        # Decoded here: faster-whisper's own reader breaks with newer PyAV.
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-user_agent', 'Mozilla/5.0', '-i', SITE + path, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], check=True, stdout=subprocess.PIPE).stdout
        # Without the text before it: a loop in one window would otherwise carry on to the end.
        parts, about = model.transcribe(np.frombuffer(raw, np.float32), language='ar', word_timestamps=True, condition_on_previous_text=False, vad_filter=True)
        got = [{'s': round(p.start, 2), 'e': round(p.end, 2), 't': p.text.strip(),
                'w': [[w.word.strip(), round(w.start, 2), round(w.probability, 2)] for w in p.words or []]} for p in parts]
        (out / f'{i}.{name}.json').write_text(json.dumps(got, ensure_ascii=False), 'utf8')
        print(f'HEARD {i} {name}: {sum(len(p["w"]) for p in got)} words in {about.duration:.0f} s', flush=True)
