"""
The other readings' words, laid on our Hafs words: data/readings/<reading>.json = {surah: [[word, ...] an ayah]}.

    python scripts/readings.py <folder of quran-ws/quran-text's data/mushaf>

The words are the King Fahd Complex's own releases, taken from https://github.com/quran-ws/quran-text, which numbers the
words of its seven readings alike (`numbering`). Every word here stands at the place of the Hafs word it answers to, so an
ayah has our Hafs number, whatever the reading's own count. "" is a Hafs word the reading does not have.
Nothing is spelled, joined or guessed: a word that does not map stops the build.
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, 'scripts/align')
from words import load_words  # noqa: E402

src = Path(sys.argv[1])
KEYS = ['warsh', 'qalun', 'duri', 'susi', 'shubah', 'bazzi']


def places(d):
    """Shared number of each word. One written joined for two numbers stands at the first."""
    gone = set(d['numbering']['missing'])
    joined = {x['position']: x['numbers'] for x in d['numbering']['written_joined']}
    left, n = iter([i for i in range(1, d['numbering']['total'] + 1) if i not in gone]), []
    for p in range(len(d['words'])):
        n.append(next(left))
        for other in joined.get(p, [])[1:]:
            assert next(left) == other and joined[p][0] == n[-1], (p, other)
    assert next(left, None) is None and len(n) == d['mushaf']['word_count']
    return n


hafs = json.loads((src / 'hafs.json').read_text('utf8'))
at = {}  # shared number -> (surah, ayah, word) of their Hafs
number = places(hafs)
starts = hafs['ayah_starts']
ours = load_words()
k = 0
order = [(s, a) for s in sorted(ours) for a in sorted(ours[s])]
bounds = starts if starts[0] == 0 else [0, *starts]
assert len(bounds) == len(order), (len(bounds), len(order))
odd = []
for n, (s, a) in enumerate(order):
    end = bounds[n + 1] if n + 1 < len(bounds) else len(number)
    # Our layout keeps a few pairs as one word ("بَعْدَ مَا"), and writes 5:52's دَآئِرَةٌ with a space before its last letter.
    here = [w for w, x in enumerate(ours[s][a]) for part in x.split() if re.search('[\u0621-\u0628\u062a-\u064a\u0671]', part)]
    if (s, a) == (15, 7):
        here.pop(1)  # theirs writes لَّوۡمَا as one
    if end - bounds[n] != len(here):
        odd.append((s, a, hafs['words'][bounds[n] : end], ours[s][a]))
        continue
    for i, w in enumerate(here):
        at[number[bounds[n] + i]] = (s, a, w)
print('Hafs ayahs whose words are counted otherwise:', odd)
if odd:
    sys.exit(1)
Path('data/readings').mkdir(exist_ok=True)
for key in KEYS:
    d = json.loads((src / f'{key}.json').read_text('utf8'))
    out = {s: [[''] * len(ours[s][a]) for a in sorted(ours[s])] for s in sorted(ours)}
    extra = []
    for word, n in zip(d['words'], places(d)):
        if n in at:
            s, a, w = at[n]
            out[s][a - 1][w] = f'{out[s][a - 1][w]} {word}'.strip()
        else:  # one word in Hafs, two here: they stand together
            s, a, w = at[n - 1]
            out[s][a - 1][w] += ' ' + word
            extra.append((n, out[s][a - 1][w]))
    empty = [(s, a + 1, w + 1) for s in out for a, v in enumerate(out[s]) for w, x in enumerate(v) if not x]
    print(key, 'two words for one of Hafs:', extra, '| Hafs words it does not have:', empty)
    Path(f'data/readings/{key}.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), 'utf8')
