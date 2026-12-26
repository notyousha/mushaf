"""Ayahs held far longer than the same ayah in the other recordings, set against how each reciter reads that surah.

A file that goes on after its surah (a prayer, the next surah) can stretch the last words over what follows; a whole
surah's pace hides that. Prints `ENDING recording surah:ayah seconds expected`, worst first.  python scripts/align/endings.py [all]
"""
import glob
import json
import re
import statistics as st
import sys

lens = {}
for f in glob.glob('data/timings-*.json'):
    d = json.load(open(f, encoding='utf8'))
    if not isinstance(d, dict) or 'surahs' not in d:
        continue
    y = re.search('timings-(.*).json', f)[1]
    for s, v in d['surahs'].items():
        at = [(a[0], a[1]) for a in v if len(a[1])]
        # An ayah lasts to the start of its last word: what comes after that word is not in the file.
        lens[y, s] = {a: (w[-1] - w[0]) / 1000 for a, w in at if len(w) > 1}
med = {}
for (y, s), v in lens.items():
    for a, n in v.items():
        med.setdefault((s, a), []).append(n)
med = {k: st.median(v) for k, v in med.items() if len(v) > 5}
out = []
for (y, s), v in lens.items():
    pace = [n / med[s, a] for a, n in v.items() if med.get((s, a), 0) > 1]
    if not pace:
        continue
    p = st.median(pace)
    last = max(v)
    for a, n in v.items():
        want = med.get((s, a), 0) * p
        if want and n > 2.5 * want and n - want > 15 and ('all' in sys.argv or a >= last - 2):
            out.append((n - want, y, s, a, n, want))
for over, y, s, a, n, want in sorted(out, reverse=True):
    print(f'ENDING {y} {s}:{a} {n:.0f} s, expected about {want:.0f}')
print(len(out), 'of', len(lens), 'surahs of', len({y for y, _ in lens}), 'recordings')
