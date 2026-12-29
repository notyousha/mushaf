"""
The second at which the khutbah starts in each sound-only copy: they open with the broadcast's greeting and the adhan.

    python scripts/khutbah/start.py in/ sounds.json      reads in/**/<id>-<lang>.mp3

Every khutbah opens by praising Allah and the adhan has no such word, so the start is the first word of praise. One not
found is 0 and printed, never guessed. ("Whoever praises Him", حمده, is said in the prayer after it.)
"""
import json
import re
import subprocess
import sys
from pathlib import Path

PRAISE = re.compile(r'(?:ال|ن)حمد|praise|\bel?hamd|al-?hamd|хвал|louange|প্রশংসা|হামদ|šlov|pujian|puji|alabanza|புகழ்|赞|讚', re.I)


def start(words):
    """[start, word] of each word heard; the first that praises, or None."""
    return next((a for a, w in words if PRAISE.search(w)), None)


if __name__ == '__main__':
    assert start([[3, 'الله'], [9, 'أكبر'], [240.5, 'الحمد'], [241, 'لله']]) == 240.5 and start([[1, 'الله'], [1503, 'حمده']]) is None
    import numpy as np
    from faster_whisper import WhisperModel

    model = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')
    out = {}
    for f in sorted(Path(sys.argv[1]).rglob('*.mp3')):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-t', '480', '-i', str(f), '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], check=True, capture_output=True).stdout
        sound = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
        segs, _ = model.transcribe(sound, language=f.stem.split('-')[1], beam_size=1, vad_filter=True, word_timestamps=True, condition_on_previous_text=False)
        words = [[float(w.start), w.word] for s in segs for w in s.words]
        at = start(words)
        out[f.stem] = max(0, round(at - 0.6, 1)) if at is not None else 0
        print(f.stem, at, ' '.join(w for a, w in words if at is not None and at <= a < at + 6) if at is not None else 'NOT FOUND', flush=True)
        Path(sys.argv[2]).write_text(json.dumps(out), encoding='utf8')
