"""
When each word of a khutbah is said, from the Presidency's own transcript and sound (haramain.prh.gov.sa).

    python scripts/khutbah/align.py out 24434 [id ...]

Writes out/<id>.json: {p: [[start of each word, in seconds]], whole: the same without their paragraph times, official:
[their time of each paragraph]}. A text of our own, from khutabaa.com, is read from own/<id>.json instead, in the same shape
with its sound and where the khutbah ends (the prayer follows in the same recording). Where p and whole agree, two different runs heard the word at the same place.
"""
import html
import json
import re
import subprocess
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
    return bool(re.match(r'(ال)?خطبة( |$)|الدعاء:?$', ' '.join(words))) and len(words) < 12


def windows(paras, official, end):
    """
    [(from, to, [paragraph, ...])]: each paragraph the site gives a time to, with the unheaded untimed ones after it, and
    the sound up to the next time. The aligner then cannot carry a slip past a paragraph.
    """
    out = []
    for n, p in enumerate(paras):
        if official[n] is not None:
            if out:
                out[-1][1] = official[n]
            out.append([official[n], end, [n]])
        elif out and not heading(p):
            out[-1][2].append(n)
    return [(max(0, a - .7), min(end, b + .4), ns) for a, b, ns in out]


if __name__ == '__main__':
    import ctc

    ctc.MODEL = MODEL
    own = Path(__file__).parent / 'own'
    sound = {} if all((own / f'{i}.json').exists() for i in sys.argv[2:]) else {x['id']: x['audio'] for x in json.loads(get(re.search(r'/assets/speeches_live-[a-z0-9]+\.json', Path('assets.txt').read_text())[0]))['items']}
    said = json.loads((Path(__file__).parent / 'extra.json').read_text())
    out = Path(sys.argv[1])
    out.mkdir(exist_ok=True)
    emissions = ctc.emissions
    for i in sys.argv[2:]:
        mine = own / f'{i}.json'
        t = json.loads(mine.read_text('utf8') if mine.exists() else get(f'/transcripts/speeches/{i}.json'))
        paras, official = paragraphs(t['html']), t['sync']['t']
        if len(official) != len(paras):
            print(f'KHUTBAH {i} NOT DONE: {len(paras)} paragraphs against their {len(official)}', flush=True)
            continue
        with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
            f.write(get(t.get('audio') or sound[i][0]))
            f.flush()
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-ac', '1', '-ar', '16000', f.name + '.wav'], check=True)
            lp, s = emissions(ctc.read_audio(f.name + '.wav'))
        end = min(len(lp) * s, t.get('end', 1e9))
        extra = {}
        for n, w in said.get(i, ()):
            extra.setdefault(n, []).append(w)

        def times(a, b, ns):
            """The start of every word of these paragraphs, heard between two seconds."""
            ctc.emissions = lambda _: (lp[int(a / s):int(b / s)], s)
            words, breaks = [], []
            for n in ns:
                breaks.append(len(words))
                words += [bare(w) for w in paras[n]]
            # The imam says more than the text holds (a blessing, a longer quotation): there other speech may stand, or
            # the words beside it are squeezed together. Not between any two words: that scattered some over the speech.
            more = {k + w for k, n in zip(breaks, ns) for w in extra.get(n, ())}
            got = [round(a + x, 2) for x in ctc.align_words(None, words, sorted(set(breaks) | more))]
            return {n: got[k:k + len(paras[n])] for k, n in zip(breaks, ns)}

        parts = windows(paras, official, end)
        whole = times(0, end, [n for w in parts for n in w[2]])
        p, failed = {}, []
        for a, b, ns in parts:
            try:
                p |= times(a, b, ns)
            except Exception as e:  # too many letters for the seconds: the text was not all said there
                failed.append([ns, str(e)[:80]])
        far = sum(abs(x - y) > 1 for n in p for x, y in zip(p[n], whole[n]))
        (out / f'{i}.json').write_text(json.dumps({'p': [p.get(n, []) for n in range(len(paras))],
                                                   'whole': [whole.get(n, []) for n in range(len(paras))],
                                                   'official': official, 'end': round(end, 1), 'failed': failed}))
        print(f'KHUTBAH {i} {sum(map(len, p.values()))} words, {far} over 1 s from the whole run; failed {failed}', flush=True)
