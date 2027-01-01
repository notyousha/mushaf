"""
When each word is said, for a recording whose ayah starts are already published: each ayah is aligned inside its own
stretch of sound, so a slip cannot pass an ayah (the whole surah at once lost its place in Al-Juhany's echo).

    python scripts/align/inside.py score <surah> ...                the same way, on a recording whose words are known
    python scripts/align/inside.py <id> <shard>/<of> [<surah> ...]  writes inside/<id>/<surah>.json
    python scripts/align/inside.py merge <id> <folder>              into data/timings-<id>.json

The published start stays the ayah's start. What the aligner heard as the first word is held against it: a surah where
the two part goes on being followed by the ayah. (The check by ear cannot clear it: that hears where ayahs begin, and
these begin where they were published to.)
"""
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
LEAD, TAIL = 0.3, 0.15  # Seconds of sound before the ayah and after the next one begins.


def inside(x, surah, starts, ayahs, only=None):
    """({ayah: [ms of each word]}, [seconds between the first word as heard and as published]). `starts`: {ayah: ms}."""
    from ctc import SR, align_words
    from evaluate import BASMALA

    out, off = {}, []
    order = sorted(ayahs)
    for a in only or order:
        words, at = ayahs[a], starts[a] / 1000
        end = starts[a + 1] / 1000 if a + 1 in starts else len(x) / SR
        # A first ayah published from the very beginning has the basmalah in it. One published later begins where it says:
        # Al-Juhany's files open on the last second of it, and asked for all of it, the aligner put it over the ayah.
        lead = BASMALA.split() if a == order[0] and at < 1 and surah not in (1, 9) else []
        t0 = 0 if lead else max(0, at - LEAD)
        t = [t0 + s for s in align_words(x[int(t0 * SR):int(min(len(x), (end + TAIL) * SR))], lead + words)[len(lead):]]
        if not lead:
            off.append(t[0] - at)
        if not lead or abs(t[0] - at) < 1:
            t[0] = at
        run = t[0]
        for i, s in enumerate(t):
            run = t[i] = max(run, min(s, end - 0.02))
        out[a] = [round(s * 1000) for s in t]
    return out, off


def agrees(off):
    """Nine ayahs in ten start where they are published to."""
    off = [abs(o) for o in off] or [0]
    return sum(o <= 0.6 for o in off) >= 0.9 * len(off)


def main():
    from build import align_surah, audio, sizes, whole
    from ctc import read_audio
    from words import load_words, words_of

    if sys.argv[1] == 'score':
        import numpy as np
        from evaluate import fetch

        truth = json.load(open('data/timings-burhaji-nabawi.json', encoding='utf-8'))['surahs']
        words, every = load_words(), []
        for s in map(int, sys.argv[2:]):
            ref = {a: v for a, v in truth[str(s)]}
            got, off = inside(read_audio(fetch('b', s)), s, {a: v[0] for a, v in ref.items()}, words[s])
            err = [abs(p - r) / 1000 for a in got if len(got[a]) == len(ref[a]) for p, r in zip(got[a][1:], ref[a][1:])]
            every += err
            print(f'SCORE {s}: {len(err)} words after the first, median {np.median(err):.3f} s, 90% within {np.percentile(err, 90):.3f} s, within 0.3 s {np.mean(np.array(err) < .3):.1%}; agrees {agrees(off)}', flush=True)
        print(f'SCORE all: {len(every)} words, median {np.median(every):.3f} s, within 0.3 s {np.mean(np.array(every) < .3):.1%}')
        return
    who, part = sys.argv[1], sys.argv[2]
    shard, of = map(int, part.split('/'))
    size, words = sizes(who), words_of(who)
    only = [1] if os.environ.get('FIRST') else None  # The first ayahs again, and nothing else.
    have = json.load(open(f'data/timings-{who}.json', encoding='utf-8'))['surahs']
    todo = sorted(map(int, sys.argv[3:]) if sys.argv[3:] else size, key=lambda s: -size[s])
    # Dealt out there and back, so the machines finish together.
    mine = [s for i, s in enumerate(todo) if shard == (i % (2 * of) if i % (2 * of) < of else 2 * of - 1 - i % (2 * of))]
    os.makedirs(f'inside/{who}', exist_ok=True)
    for s in reversed(mine):
        path = audio(who, 'catalog', s)
        try:
            x = read_audio(path)
        except Exception:  # noqa: BLE001  A damaged frame: ffmpeg goes past it, keeping the time.
            x = read_audio(whole(path))
        starts = {a: v[0] for a, v in have.get(str(s), [])}
        if set(starts) == set(words[s]):
            times, off = inside(x, s, starts, words[s], only)
            row = {'times': times, 'agrees': agrees(off), 'off': [round(o, 2) for o in off]}
        elif only:
            continue
        else:
            row = {'times': align_surah(path, s, words), 'agrees': None}
        json.dump(row, open(f'inside/{who}/{s}.json', 'w'))
        os.remove(path)
        far = [round(o, 2) for o in row.get('off', []) if abs(o) > .6]
        print(f'INSIDE {who} {s}: {len(row["times"])} ayahs, agrees {row["agrees"]}, {len(far)} apart {far[:8]}', flush=True)


if sys.argv[1:2] == ['merge']:
    who, folder = sys.argv[2:4]
    path = f'data/timings-{who}.json'
    t = json.load(open(path, encoding='utf-8'))
    by = set(t.get('byAyah', [])) if t.get('granularity') != 'ayah' else set(map(int, t['surahs']))
    for f in glob.glob(f'{folder}/**/{who}/*.json', recursive=True):
        s, row = re.search(r'(\d+)\.json$', f)[1], json.load(open(f))
        t['surahs'][s] = [[int(a), v] for a, v in sorted(row['times'].items(), key=lambda x: int(x[0]))]
        if row['agrees'] is None:  # No published starts: nothing holds ours up.
            continue
        by.discard(int(s)) if row['agrees'] else by.add(int(s))
    t.pop('granularity', None)
    t['byAyah'] = sorted(by)
    t['surahs'] = dict(sorted(t['surahs'].items(), key=lambda x: int(x[0])))
    if 'forced alignment' not in t['source']:
        t['source'] = f"forced alignment (wav2vec2 CTC) of the words inside published ayah starts; ayah starts: {t['source']}"
    open(path, 'w', encoding='utf-8', newline='\n').write(json.dumps(t, ensure_ascii=False))
    print(who, len(t['surahs']), 'surahs; by the ayah', t['byAyah'])
elif __name__ == '__main__':
    main()
