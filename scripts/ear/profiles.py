"""Writes the reciter detector's voices and prints how well exactly those voices and those bars do.

    python scripts/ear/profiles.py <dir of listen.py's files> <out dir>

ears.bin (float32, little end first): the mean fingerprint (512), the weighing (512 x 512, by rows), then 512 a man.
ears.json: the men in that order, and the two bars. The recipe is score.py's "and Makkah 1446, weighed" with CAM++ LM.
"""
import hashlib
import json
import sys

import numpy as np

sys.argv, out = sys.argv[:2], sys.argv[2]
from score import D, SAME, R, how, kind, m46, m47, secs, src, studio, unit, who, within  # noqa: E402

E = np.concatenate([d['E0'] for d in D]).astype(np.float64)
enrol = (secs == '10') & ((kind == 'enrol') | m46)
mu, W = within(E[enrol], who[enrol], 0.2)
M = unit((E - mu) @ W)
people = sorted(set(who[enrol]))
ix = {p: i for i, p in enumerate(people)}
C = unit(np.stack([M[enrol & (who == p)].mean(0) for p in people]))


def sure(S):
    z = np.sort(S, 1)
    return z[:, -1] + (z[:, -1] - z[:, -2])


tried = ~enrol & np.isin(who, people) & (studio | m47)
S = M @ C.T
y = np.array([ix.get(w, -1) for w in who])
T = S.copy()
T[np.arange(len(y))[y >= 0], y[y >= 0]] = -9
# One bar for every length and room. Set on half the men as strangers, tried on the other half.
half = y % 2 == 0
bars = {k: float(np.quantile(sure(T[tried & half & (secs != '5')]), 1 - q)) for k, q in (('likely', 0.01), ('maybe', 0.10))}
print(f'\n## The voices the app is given: {len(people)}\n\nBars: {bars}\n')
print('| Heard | Length | n | Very likely, right | Very likely, WRONG | Maybe, right | Maybe, WRONG | Stranger called very likely | Stranger called maybe |\n|---|---|---|---|---|---|---|---|---|')
for lab, q in (('Studio', studio), ('Makkah 1447', m47)):
    for c in ('clean', 'room'):
        for s in ('5', '10', '20'):
            m = tried & q & (how == c) & (secs == s)
            if m.sum() < 10:
                continue
            u, first = sure(S[m]), S[m].argmax(1) == y[m]
            a, b = u > bars['likely'], (u > bars['maybe']) & (u <= bars['likely'])
            k = m & ~half
            t = sure(T[k])
            f = lambda x: f'{x.mean():.1%}'
            print(f"| {lab}, {c} | {s} s | {m.sum()} | {f(a & first)} | {f(a & ~first)} | {f(b & first)} | {f(b & ~first)} | {f(t > bars['likely'])} | {f((t > bars['maybe']) & (t <= bars['likely']))} |")
raw = np.concatenate([mu, W.ravel(), C.ravel()]).astype('<f4').tobytes()
open(out + '/ears.bin', 'wb').write(raw)
# One fingerprint and its answer, for the app's own arithmetic to be held against (tests/ear-voices.test.ts).
i = int(np.flatnonzero(tried)[0])
sample = {'e': [round(float(v), 5) for v in E[i]], 'who': people[S[i].argmax()], 'sure': round(float(sure(S[i : i + 1])[0]), 4)}
json.dump({'people': people, **bars, 'sha256': hashlib.sha256(raw).hexdigest()}, open(out + '/ears.json', 'w', newline='\n'), indent=1)
json.dump(sample, open(out + '/ear-sample.json', 'w', newline='\n'))
