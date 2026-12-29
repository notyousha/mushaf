"""
When each word of a khutbah is said, from the Presidency's own transcript and sound (haramain.prh.gov.sa).

    python scripts/khutbah/align.py out 24434 [id ...]

Writes out/<id>.json: {p: [[start of each word, in seconds]], official: [their time of each paragraph]}. Their paragraph
times are never given to the aligner, so the difference printed is a check of it by someone else's ear.
"""
import html
import json
import re
import sys
import tempfile
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / 'align'))

SITE = 'https://haramain.prh.gov.sa'
# Trained on spoken Arabic without vowel marks; the Quran model of scripts/align knows only recitation.
MODEL = 'jonatasgrosman/wav2vec2-large-xlsr-53-arabic'


def get(path):
    q = urllib.request.Request(SITE + urllib.request.quote(path, safe='/%:'), headers={'User-Agent': 'Mozilla/5.0'})
    return urllib.request.urlopen(q, timeout=120).read()


def paragraphs(markup):
    """The transcript's paragraphs, each a list of words. Brackets and ayah numbers standing alone are not words."""
    text = html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'(?i)<br\s*/?>|</(p|h\d|li|div)>', '\n', markup)))
    lines = [re.sub(r'\s+', ' ', x).strip() for x in text.split('\n')]
    return [[w for w in x.split(' ') if not re.fullmatch(r'[﴿﴾\d٠-٩.،:]+', w)] for x in lines if x]


def bare(word):
    return re.sub(r'[^\u0621-\u064a]', '', word.replace('ٱ', 'ا').replace('ـ', ''))


def heading(words):
    """Headings of the page, which no one says."""
    return bool(re.match(r'(ال)?خطبة( |$)', ' '.join(words))) and len(words) < 12


if __name__ == '__main__':
    import ctc

    ctc.MODEL = MODEL
    out = Path(sys.argv[1])
    out.mkdir(exist_ok=True)
    items = {x['id']: x for x in json.loads(get(re.search(r'/assets/speeches_live-[a-z0-9]+\.json', Path('assets.txt').read_text())[0]))['items']}
    for i in sys.argv[2:]:
        t = json.loads(get(f'/transcripts/speeches/{i}.json'))
        paras, official = paragraphs(t['html']), t['sync']['t']
        said = [n for n, p in enumerate(paras) if not heading(p) and not (n < 2 and len(official) == len(paras) and official[n] is None)]
        words, breaks = [], []
        for n in said:
            breaks.append(len(words))
            words += [bare(w) for w in paras[n]]
        with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
            f.write(get(items[i]['audio'][0]))
            f.flush()
            starts = [round(s, 2) for s in ctc.align_words(ctc.read_audio(f.name), words, breaks)]
        p = [[] for _ in paras]
        for k, n in enumerate(said):
            p[n] = starts[breaks[k]:breaks[k] + len(paras[n])]
        (out / f'{i}.json').write_text(json.dumps({'p': p, 'official': official}))
        if len(official) == len(paras):
            off = [round(p[n][0] - official[n], 2) for n in said if official[n] is not None]
            print(f'KHUTBAH {i} {len(words)} words; paragraph starts, ours less theirs: {off}', flush=True)
        else:
            print(f'KHUTBAH {i} {len(words)} words; {len(paras)} paragraphs against their {len(official)}', flush=True)
