"""
The second at which the khutbah starts in each sound-only copy: they open with the broadcast's greeting and the adhan.

    python scripts/khutbah/start.py in/ sounds.json      reads in/**/<id>-<lang>.mp3

Every khutbah opens by praising Allah and the adhan has no such word, so the start is the first word of praise. One not
found is 0 and printed, never guessed. ("Whoever praises Him", حمده, is
said in the prayer after it, and "and praise", والحمد, in the takbir of Eid before it.) The opening is Arabic whatever the
language after it, and a model told to expect Urdu leaves it out, so each is heard as Arabic too.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

PRAISE = re.compile(r'(?<![\u0621-\u064a\u0679-\u06d3])(?:(?:ال|ن)حمد|حمد(?![\u0621-\u064a\u0679-\u06d3])|تعریف|تعرف(?= *$))|praise|\bel?hamd|al-?hamd|хвал|louange|প্রশংসা|হামদ|šlov|pujian|puji|alabanza|புகழ்|赞|讚', re.I)


def start(words):
    """[start, word] of each word heard; the first that praises, or None."""
    for i, (a, w) in enumerate(words):
        if not PRAISE.search(w):
            continue
        # Past the usual adhan, praise may be the sermon's own; it is the opening only straight after a long silence.
        if a > 400 and not any(words[j][0] - words[j - 1][0] > 15 for j in range(max(1, i - 2), i + 1)):
            continue
        # A word drawn out over a silence was said at the end of it.
        return words[i + 1][0] - 1 if i + 1 < len(words) and words[i + 1][0] - a > 8 else a


if __name__ == '__main__':
    assert start([[3, 'الله'], [9, 'أكبر'], [240.5, 'الحمد'], [241, 'لله']]) == 240.5 and start([[1, 'والحمد'], [2, 'محمد'], [1503, 'حمده']]) is None
    assert start([[7, 'محمد'], [236, 'تعریف']]) == 236 and start([[191, 'حمد']]) == 191  # Urdu, as it is often heard
    assert start([[688, 'پر'], [691, 'تعریف']]) is None and start([[508, 'الفلاح'], [587, 'إن'], [588, 'الحمد']]) == 588 and start([[123, 'تعریف'], [277, 'رب']]) == 276
    import numpy as np
    from faster_whisper import WhisperModel

    model = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')
    out = {}
    for f in sorted(Path(sys.argv[1]).rglob('*.mp3')):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-t', '780', '-i', str(f), '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], check=True, capture_output=True).stdout
        sound = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
        found = []
        for lang in {'ar', f.stem.split('-')[1]}:
            segs, _ = model.transcribe(sound, language=lang, beam_size=2, vad_filter=True, word_timestamps=True, condition_on_previous_text=False)
            words = [[float(w.start), w.word.strip()] for s in segs for w in s.words]
            found.append((start(words) or 9e9, words))
        at, words = min(found, key=lambda x: x[0])
        at = at if at < 9e9 else None
        out[f.stem] = max(0, round(at - 0.6, 1)) if at is not None else 0
        print(f.stem, at, ' '.join(w for a, w in words if at is not None and at <= a < at + 6) if at is not None else 'NOT FOUND ' + ' '.join(w for _, w in words)[-300:], flush=True)
        Path(sys.argv[2]).write_text(json.dumps(out), encoding='utf8')
