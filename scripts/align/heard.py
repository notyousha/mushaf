"""
Is this file the surah it claims to be, whole and read once?

    python scripts/align/heard.py <surah> <url> [<surah> <url> ...]

Decodes the audio with the aligner's model and matches the letters heard against the Quran text. Prints the share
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

import torch

from ctc import emissions, load_model, read_audio

FOLD = str.maketrans({**dict.fromkeys('أإآٱٰ', 'ا'), 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي'})


def letters(s):
    return re.sub('[^ء-ي]', '', s.translate(FOLD)).replace('ء', '')


def heard(url):
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
        f.write(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'curl/8'}), timeout=300).read())
    x = read_audio(f.name)
    os.unlink(f.name)
    lp, frame = emissions(x)
    proc, _ = load_model()
    ids = torch.unique_consecutive(lp.argmax(-1)).tolist()
    return letters(''.join(proc.tokenizer.convert_ids_to_tokens(i) for i in ids if i != proc.tokenizer.pad_token_id)), len(x) / 16000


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
            said, secs = heard(url)
        except Exception as e:  # one dead link must not hide the others' results
            print(f'HEARD {surah} FAILED {type(e).__name__}: {e} {url}', flush=True)
            failed = 1
            continue
        ayahs = [letters(a) for a in quran[surah]]
        share, worst, extra = match(said, ayahs)
        other = match(said, [letters(a) for a in quran[str(int(surah) % 114 + 1)]])[0]
        more = f'{len(extra[0])} letters at {extra.start() / len(said):.0%}' if extra else 'none'
        print(f'HEARD {surah} {share:.1%} of text, heard/text {len(said) / sum(map(len, ayahs)):.2f}, {secs:.0f}s, weakest {worst}, extra {more}, control {other:.1%} {url}', flush=True)
        print(f'  opens: {said[:70]}\n  closes: {said[-70:]}', flush=True)
    sys.exit(failed)
