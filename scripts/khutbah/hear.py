"""
What is heard, with times, at the front of sounds on our server: to see why start.py found no start.

    python scripts/khutbah/hear.py 136445-ur ...
"""
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel

model = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')
for name in sys.argv[1:]:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-user_agent', 'Mozilla/5.0', '-t', '900', '-i', f'https://mauiza-khutbah.mushaftarteel.workers.dev/sound/{name}.mp3',
                          '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], check=True, capture_output=True).stdout
    sound = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    for lang in ('ar', name.split('-')[1]):
        for s in model.transcribe(sound, language=lang, beam_size=2, vad_filter=True, condition_on_previous_text=False)[0]:
            print(f'HEARD {name} {lang} {s.start:.1f} {s.end:.1f} {s.text.strip()[:110]}', flush=True)
