"""
Takes an alignment run into the app: its parts become data/timings-<id>.json, and the surahs whose times part from
the sound (scripts/check-times-by-ear.py ours) are listed in the file's `byAyah`, to be followed by the ayah alone.

    python -I scripts/align/accept.py parts <id> <folder of a run's artifacts>
    python -I scripts/align/accept.py ear <folder of the check's outputs>
"""
import ast
import glob
import json
import os
import re
import sys

name = 'data/timings-%s.json'
write = lambda r, t: open(name % r, 'w', encoding='utf-8', newline='\n').write(json.dumps(t, ensure_ascii=False))


def fits(thirds):
    """Every third of the surah: no shift, or one that hears no better than none (the ayahs run on without a breath)."""
    return all(abs(o) <= 0.2 or best - given < 1 and given > 3 for o, best, given in thirds)


if sys.argv[1:2] == ['parts']:
    r, folder = sys.argv[2:4]
    t = json.load(open(name % r, encoding='utf-8')) if os.path.exists(name % r) else {'surahs': {}}
    ours = t.get('source', '').startswith('forced alignment')
    got = dict(t['surahs']) if ours else {}
    seeds = {k: json.dumps(v) for k, v in got.items()}
    for f in sorted(glob.glob(f'{folder}/**/{r}/*.json', recursive=True)):
        if m := re.fullmatch(r'(\d{3})\.json', os.path.basename(f)):
            rows = [[int(a), v] for a, v in sorted(json.load(open(f, encoding='utf-8')).items(), key=lambda x: int(x[0]))]
            # Each shard uploads what it was seeded with too: only what differs is new.
            if json.dumps(rows) != seeds.get(str(int(m[1]))):
                got[str(int(m[1]))] = rows
    source = t['source'] if ours else f"forced alignment (wav2vec2 CTC) against the Uthmani text; audio: the catalog's URLs for {r}"
    # What is new is followed by the ayah until it has been heard.
    new = {int(k) for k, v in got.items() if json.dumps(v) != seeds.get(k)}
    write(r, {'unit': 'ms', 'source': source, 'surahs': dict(sorted(got.items(), key=lambda x: int(x[0]))), 'byAyah': sorted(new | set(t.get('byAyah', []) if ours else []))})
    print(r, len(got), 'surahs; missing', sorted(set(range(1, 115)) - set(map(int, got))))
elif sys.argv[1:2] == ['ear']:
    bad, seen = {}, {}
    for f in glob.glob(f'{sys.argv[2]}/**/out.txt', recursive=True):
        for line in open(f, encoding='utf-8'):
            if line.startswith('EAR'):
                _, r, s, z = line.rstrip('\n').split('\t')[:4]
                seen.setdefault(r, set()).add(int(s))
                # Under five ayahs there is too little to measure, and too little to go wrong.
                if z != 'few ayahs' and not (z.startswith('[') and fits(ast.literal_eval(z))):
                    bad.setdefault(r, []).append(int(s))
    for r in seen:
        t = json.load(open(name % r, encoding='utf-8'))
        if not t['source'].startswith('forced alignment'):  # A published set: nothing of ours to take in.
            continue
        # What was heard is what is kept: the check had moved starts out of the breath before them (snap.py).
        for f in glob.glob(f'{sys.argv[2]}/**/timings-{r}.json', recursive=True):
            for k, rows in json.load(open(f, encoding='utf-8'))['surahs'].items():
                if [(a, len(w)) for a, w in rows] == [(a, len(w)) for a, w in t['surahs'].get(k, [])]:
                    t['surahs'][k] = rows
        unheard = [int(s) for s in t['surahs'] if int(s) not in seen[r]]
        t['byAyah'] = sorted(set(bad.get(r, []) + unheard))
        write(r, t)
        print(r, 'by the word', len(t['surahs']) - len(t['byAyah']), '| by the ayah', t['byAyah'])
else:
    assert fits([(0.05, 9, 9), (4, 3.4, 3.2)]) and not fits([(0.45, 8.1, 0.8)])
    sys.exit(__doc__)
