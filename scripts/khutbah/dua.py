"""
The Presidency's Qunut duas written down in Arabic by two speech models, to be compared by a reader.

    python scripts/khutbah/dua.py out 132374 [id ...]

Writes out/<id>-<model>.json: [[start, end, word]]. A draft, never shown as it is: a dua quotes the Quran too.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

from latest import SITE, get

if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(exist_ok=True)
    at = next(m[0] for s in sorted(set(re.findall(r'/assets/[\w-]+\.js', get('/ar/speeches'))), key=lambda s: 'sections' not in s)
              if (m := re.search(r'/assets/qunut_live-\w+\.json', get(s))))
    found = {x['id']: x for x in json.loads(get(at))['items']}
    for i in sys.argv[2:]:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-user_agent', 'Mozilla/5.0', '-i', SITE + found[i]['videoUrl'], '-vn', '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], check=True, capture_output=True).stdout
        sound = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
        for m in ('large-v3', 'large-v3-turbo'):
            segs, _ = WhisperModel(m, device='cpu', compute_type='int8').transcribe(sound, language='ar', beam_size=5, word_timestamps=True, condition_on_previous_text=False)
            words = [[round(float(w.start), 2), round(float(w.end), 2), w.word.strip()] for s in segs for w in s.words]
            (out / f'{i}-{m}.json').write_text(json.dumps(words, ensure_ascii=False), encoding='utf8')
            print(i, m, len(words), 'words', flush=True)
