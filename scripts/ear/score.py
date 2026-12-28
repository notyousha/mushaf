"""How well the reciter detector knows a voice, and how it treats one it has never heard.

    python scripts/ear/score.py <dir of listen.py's files>
"""
import glob
import sys
from collections import Counter

import numpy as np

SAME = {'qdc-afasy': 'afasy', 'qdc-sudais': 'sudais', 'qdc-husary': 'husary', 'qdc-minshawi': 'minshawi', 'minshawi-mujawwad': 'minshawi',
        'abdulbasit-mujawwad': 'abdulbasit', 'husary-muallim': 'husary', 'husary-warsh': 'husary', 'husary-duri': 'husary', 'husary-qalun': 'husary',
        'juhany-hafs': 'juhany'}
NAMES = ['CAM++ LM', 'CAM++', 'ResNet34 LM', 'CAM++ LM, the app\'s own features']
D = [np.load(f) for f in sorted(glob.glob(sys.argv[1] + '/**/*.npz', recursive=True))]
R = np.concatenate([d['R'] for d in D])
who = np.array([SAME.get(w, w) for w in R[:, 1]])
src, kind, secs, how = R[:, 0], R[:, 2], R[:, 5], R[:, 6]
unit = lambda a: a / np.linalg.norm(a, axis=-1, keepdims=True)


def within(X, y, shrink):
    """Directions in which one man's own voice varies count for less."""
    S = np.zeros((X.shape[1],) * 2)
    k = 0
    for p in set(y):
        Z = X[y == p]
        if len(Z) > 2:
            Z = Z - Z.mean(0)
            S += Z.T @ Z
            k += len(Z)
    S /= k
    S = (1 - shrink) * S + shrink * np.eye(len(S)) * np.trace(S) / len(S)
    return X.mean(0), np.linalg.cholesky(np.linalg.inv(S))


def run(title, E, enrol, shrink, rows):
    M = E
    if shrink:
        mu, W = within(E[enrol], who[enrol], shrink)
        M = unit((E - mu) @ W)
    people = sorted(set(who[enrol]))
    ix = {p: i for i, p in enumerate(people)}
    C = unit(np.stack([M[enrol & (who == p)].mean(0) for p in people]))
    print(f'\n#### {title} ({len(people)} voices)\n\n| Heard | Length | n | Right first | In first 3 | Named at 2% strangers | Wrongly named |\n|---|---|---|---|---|---|---|')
    for lab, q in rows:
        for c in ('clean', 'room'):
            for s in ('5', '10', '20'):
                m = q & (how == c) & (secs == s) & np.isin(who, people) & ~enrol
                if m.sum() < 10:
                    continue
                S = M[m] @ C.T
                y = np.array([ix[w] for w in who[m]])
                o = np.argsort(-S, 1)
                first = o[:, 0] == y
                T = S.copy()
                T[np.arange(len(y)), y] = -9  # the same voices, were they not in the list
                sure = lambda Z: (lambda z: z[:, -1] + (z[:, -1] - z[:, -2]))(np.sort(Z, 1))
                bar = np.quantile(sure(T), 0.98)
                named = sure(S) > bar
                print(f'| {lab}, {c} | {s} s | {m.sum()} | {first.mean():.1%} | {(o[:, :3] == y[:, None]).any(1).mean():.1%} | {(named & first).mean():.1%} | {(named & ~first).mean():.1%} |')
    m = (how == 'clean') & (secs == '10') & ~enrol & np.isin(who, people)
    o = (M[m] @ C.T).argmax(1)
    print('\nMost confused:', ', '.join(f'{a} as {b} ({n})' for (a, b), n in Counter((a, people[b]) for a, b in zip(who[m], o) if a != people[b]).most_common(10)))


studio = kind == 'test'
m46, m47 = src == 'haram1446', src == 'haram1447'
base = (kind == 'enrol') & (secs == '10')
every = [('Studio', studio), ('Makkah 1446', m46), ('Makkah 1447', m47)]
print(f'{len(R)} fingerprints of {len(set(who))} men')
for i, name in enumerate(NAMES):
    E = np.concatenate([d[f'E{i}'] for d in D])
    run(f'{name}: studio profiles, clean', E, base & (how == 'clean'), 0, every)
    run(f'{name}: studio profiles with room copies, weighed', E, base, 0.2, every)
    run(f'{name}: and Makkah 1446, weighed', E, base | (m46 & (secs == '10')), 0.2, [('Studio', studio), ('Makkah 1447', m47)])
