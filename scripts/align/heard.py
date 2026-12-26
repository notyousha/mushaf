"""
Is this file the surah it claims to be, whole and read once?

    python scripts/align/heard.py <surah> <url> [<surah> <url> ...]

Transcribes the audio with a Whisper model trained on recitation (tarteel-ai/whisper-base-ar-quran, Apache 2.0) and
matches the letters heard against the Quran text. The aligner's own model cannot do this: it follows a known text but
heard only noise in recordings known to be right, so always run a known one beside those in question. Prints the share
of the text heard, the weakest ayahs, and the longest stretch heard that is not in the text (a repeat, or another
surah in the same file). The last figure is a control: the same audio against a different surah.
"""

import json
import os
import re
import sys
import tempfile
import urllib.request
from difflib import SequenceMatcher

from transformers import pipeline

from build import whole
from ctc import read_audio

# Alif, hamza and the small letters are written differently in the Mushaf and in the model's spelling: left out of both.
FOLD = str.maketrans({**dict.fromkeys('أإآٱاء', ''), 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي'})
_asr = []


def letters(s):
    return re.sub('[^ء-ي]', '', s.translate(FOLD))


def asr():
    if not _asr:
        _asr.append(pipeline('automatic-speech-recognition', model='tarteel-ai/whisper-base-ar-quran', chunk_length_s=30, stride_length_s=5))
    return _asr[0]


def by_fifteen(x):
    n = 15 * 16000
    return [letters(t['text']) for t in asr()([{'raw': x[i:i + n].numpy(), 'sampling_rate': 16000} for i in range(0, max(1, len(x) - 16000), n)])]


def share_of(text, w):
    return sum(n for _, _, n in SequenceMatcher(None, text, w, autojunk=False).get_matching_blocks() if n >= 5) / max(1, len(w))


def spans(parts, text, t0=0.0):
    """Seconds where something other than the surah is said: two stretches running, with words in one of them. Five
    seconds are left free at each end, as the surah may stop or go on inside a stretch."""
    out, run = [], []
    for i, w in enumerate([*parts, None]):
        if w is not None and (len(w) <= 5 or share_of(text, w) < 0.2):
            run.append(i)
            continue
        if len(run) > 1 and any(len(parts[k]) > 5 for k in run):
            out.append((t0 + run[0] * 15 + 5, t0 + run[-1] * 15 + (15 if w is None else 10)))
        run = []
    return out


def heard(url):
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
        f.write(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'curl/8'}), timeout=300).read())
    # Decoded by ffmpeg: read directly, a file stopped where its header said (57% of Makkah 1435's 92).
    x = read_audio(whole(f.name))
    os.unlink(f.name)
    parts = by_fifteen(x)
    return letters(asr()({'raw': x.numpy(), 'sampling_rate': 16000})['text']), len(x) / 16000, parts


def match(said, ayahs):
    text = ''.join(ayahs)
    hit = bytearray(len(text))
    used = bytearray(len(said))
    for a, b, n in SequenceMatcher(None, text, said, autojunk=False).get_matching_blocks():
        if n >= 2:
            hit[a:a + n] = b'\1' * n
            used[b:b + n] = b'\1' * n
    at, per = 0, []
    for i, a in enumerate(ayahs, 1):
        per.append((round(sum(hit[at:at + len(a)]) / max(1, len(a)), 2), i))
        at += len(a)
    extra = max(re.finditer(b'(?:\0+\1{0,3})+', bytes(used)), key=lambda m: len(m[0]), default=None)
    return sum(hit) / len(text), sorted(per)[:5], extra


if __name__ == '__main__':
    quran = json.load(open('data/quran-text.json', encoding='utf8'))
    sys.stdout.reconfigure(encoding='utf8')
    failed = 0
    for surah, url in zip(sys.argv[1::2], sys.argv[2::2]):
        try:
            said, secs, parts = heard(url)
        except Exception as e:  # one dead link must not hide the others' results
            print(f'HEARD {surah} FAILED {type(e).__name__}: {e} {url}', flush=True)
            failed = 1
            continue
        ayahs = [letters(a) for a in quran[surah]]
        share, worst, extra = match(said, ayahs)
        other = match(said, [letters(a) for a in quran[str(int(surah) % 114 + 1)]])[0]
        more = 'none'
        if extra:
            # Verses said again are found in this surah's own text; anything foreign is not.
            piece = said[extra.start():extra.end()]
            own = sum(n for _, _, n in SequenceMatcher(None, ''.join(ayahs), piece, autojunk=False).get_matching_blocks() if n >= 4) / len(piece)
            more = f'{len(piece)} letters at {extra.start() / len(said):.0%}, {own:.0%} of them this surah again'
        # Fifteen seconds at a time, how much of what was heard is this surah, 0 to 9: where it falls to 0 the surah is over.
        text = ''.join(ayahs)
        own = [share_of(text, w) for w in parts]
        print(f'WHERE {surah} each 15 s: ' + ''.join(str(min(9, int(o * 10))) if len(w) > 5 else '.' for o, w in zip(own, parts)), url[-14:], flush=True)
        # What the listener made of each stretch, to be read by a person; never a source of text.
        for n, w in enumerate(parts):
            print(f'SAID {surah} {n * 15}-{n * 15 + 15} s: {w[:220]}', flush=True)
        print(f'HEARD {surah} {share:.1%} of text, heard/text {len(said) / sum(map(len, ayahs)):.2f}, {secs:.0f}s, weakest {worst}, extra {more}, control {other:.1%} {url}', flush=True)
        print(f'  opens: {said[:70]}\n  closes: {said[-70:]}', flush=True)
    sys.exit(failed)
