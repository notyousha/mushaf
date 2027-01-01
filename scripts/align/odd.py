"""
Ayahs that take far more or far less of their surah than they do with every other voice: a repeat by the reciter, or times that went astray?

    python -I scripts/align/odd.py list                lists them: recording, surah, ayah, its seconds, the usual seconds
    python scripts/align/odd.py hear <shard>/<of>      hears each in windows of five seconds and says which words are said there
    python scripts/align/odd.py at <id>:<surah>:<ayah> ...      the same of the ayahs named

Of `hear`, a line a window: the time, where the timings are (ayah:word), where the voice is, and how well that fits. A
reciter's repeat shows as the same words again with the next ayah in its place; times gone astray show as other ayahs.
"""
import collections
import glob
import json
import os
import statistics as st
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def odd():
    T = {os.path.basename(f)[8:-5]: json.load(open(f, encoding='utf8'))['surahs'] for f in glob.glob('data/timings-*.json')}
    usual, rows = collections.defaultdict(list), {}
    for r, t in T.items():
        for s, a in t.items():
            span = max(a[-1][1][-1] - a[0][1][0], 1)
            d = [(y[1][0] - x[1][0]) / span for x, y in zip(a, a[1:])]
            rows[r, s] = d, span, a
            usual[s, len(a)].append(d)
    for (r, s), (d, span, a) in sorted(rows.items()):
        others = usual[s, len(a)]
        if len(others) < 15:
            continue
        for i, x in enumerate(d):
            secs, mid = x * span / 1000, st.median(o[i] for o in others) * span / 1000
            if mid > 2 and (secs > mid * 3 + 12 or secs < mid * 0.25 - 0.3):
                yield r, int(s), a[i][0], round(secs, 1), round(mid, 1)


def hear_them(k, of, only=()):
    import tempfile

    from build import whole
    from clips import letters, like, listener, url_of
    from ctc import read_audio
    from words import words_of

    by = collections.defaultdict(list)
    for r, s, a, secs, mid in only or odd():
        by[r, s].append((a, secs, mid))
    hear = listener()
    for r, s in sorted(by)[k::of]:
        try:
            a = json.load(open(f'data/timings-{r}.json', encoding='utf8'))['surahs'][str(s)]
            words = words_of(r)[s]
            flat = [(at, n, w, letters(x)) for n, ats in a for w, (at, x) in enumerate(zip(ats, words[n], strict=True))]
            with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
                f.write(urllib.request.urlopen(urllib.request.Request(url_of(r, s), headers={'User-Agent': 'curl/8'}), timeout=300).read())
            x = read_audio(whole(f.name))
            os.unlink(f.name)
            os.unlink(f.name + '.wav')
            first = {n: ats[0] for n, ats in a}
            for n, secs, mid in by[r, s]:
                t0, t1 = first[n] - 10000, first.get(n + 1, flat[-1][0]) + 10000
                at = list(range(max(0, t0), min(t1, t0 + 270000, len(x) // 16 - 2000), 5000))
                said = [letters(h) for h in hear([x[t * 16:(t + 5000) * 16].numpy() for t in at])]
                near = [i for i, y in enumerate(flat) if abs(y[1] - n) <= 5]
                line = []
                for t, h in zip(at, said):
                    here = max((y for y in flat if y[0] <= t + 300), default=flat[0], key=lambda y: y[0])
                    best = max(((like(h, ''.join(y[3] for y in flat[i:j])), i, j) for i in near for j in range(i + 1, min(i + 16, near[-1] + 2))), default=(0, 0, 1)) if len(h) > 3 else (0, 0, 1)
                    line.append(f'{t // 1000}s {here[1]}:{here[2]}>' + (f'{flat[best[1]][1]}:{flat[best[1]][2]}-{flat[best[2] - 1][1]}:{flat[best[2] - 1][2]} {best[0]:.2f}' if best[0] > 0.55 else '-' if len(h) < 4 else f'? {best[0]:.2f} of {len(h)} letters'))
                print(f'ODD {r} {s}:{n} {secs} s, usually {mid} | ' + ' | '.join(line), flush=True)
        except Exception as e:  # One bad file must not hide the others' results.
            print(f'ODD {r} {s} FAILED {type(e).__name__}: {e}', flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'list':
        found = list(odd())
        for x in found:
            print(*x)
        print(len(found), 'ayahs')
    elif sys.argv[1] == 'at':
        hear_them(0, 1, [(r, int(s), int(a), 0, 0) for r, s, a in (x.split(':') for x in sys.argv[2:])])
    else:
        hear_them(*map(int, sys.argv[2].split('/')))
