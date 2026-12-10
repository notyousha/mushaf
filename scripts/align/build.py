"""
Builds data/timings-<reciter>.json by aligning a recitation to the text.

Same output shape as the Quranic Universal Audio export the Barhaji timings
came from — per-surah, per-ayah word start times in milliseconds — so the app
reads both without knowing which is which.

Alignment is slow on a CPU: roughly real time, so a full mushaf is a day or
more of compute. The job is therefore resumable. Each surah is written to its
own file under .cache/timings/<reciter>/ as it finishes, and the final JSON is
assembled from whatever is present, so it can be stopped and restarted
without losing work and can publish partial coverage.

Usage:
  python scripts/align/build.py <reciter> <route> [surah ...]
  python scripts/align/build.py dosari d 78 79 80
  python scripts/align/build.py dosari d           # everything in the catalog
  python scripts/align/build.py haram-1447 auto 78-114
  python scripts/align/build.py <reciter> auto all --plan 8   # shard matrix (JSON)
  python scripts/align/build.py <reciter> auto --merge        # reassemble only

Route `auto` is the catalog's own URL for a studio reciter (the exact file the
app plays) and the Worker's haram/YYYY or nabawi/YYYY for a mosque year.
"""

import io
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

PART_DIR = os.path.join('.cache', 'timings')
MOSQUE = re.compile(r'^(haram|nabawi)-(\d{4})$')
# Surahs ctc.py refused as too large for forced_align, learned from real runs
# and committed by the workflow, so no run downloads them again.
REFUSED = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'refused.json')
# Roughly the model's vocabulary: letters, harakat, small marks, waqf signs.
# Tatweel (U+0640) is dropped by ctc.normalise, so it is excluded here too.
TOKEN = re.compile('[\u0621-\u063A\u0641-\u0653\u0670\u0671\u06D6-\u06DC\u06E9]')


def align_surah(path, surah, words):
    """Per-ayah word start times in ms."""
    from ctc import align_words, read_audio
    from evaluate import BASMALA

    ayahs = words[surah]
    order = sorted(ayahs)
    flat, index = [], []
    for a in order:
        for i, w in enumerate(ayahs[a]):
            flat.append(w)
            index.append((a, i))
    # The basmala is recited before every surah but Al-Fatiha, where it is
    # ayah 1 already, and At-Tawba, which has none. Aligning it explicitly
    # keeps it from being charged to the surah's first words.
    lead = [] if surah in (1, 9) else BASMALA.split()
    times = align_words(read_audio(path), lead + flat)[len(lead):]

    out = {}
    for (a, i), t in zip(index, times):
        out.setdefault(a, []).append(int(round(t * 1000)))
    # A forced path is monotonic in tokens but a dropped word inherits the
    # previous time, so clamp to non-decreasing for safety downstream.
    for a in out:
        run = 0
        for i, v in enumerate(out[a]):
            run = max(run, v)
            out[a][i] = run
    return out


def check(result, surah, words):
    """
    Refuse a surah that came out obviously wrong.

    A part file is written once and never recomputed, so anything let through
    here is permanent. These are cheap structural checks — the accuracy of the
    aligner itself is measured separately by `eval_ctc.py`.
    """
    want = len(words[surah])
    if len(result) != want:
        raise ValueError(f'{len(result)} ayahs, expected {want}')
    flat = [t for _, v in sorted(result.items(), key=lambda kv: int(kv[0])) for t in v]
    if not flat:
        raise ValueError('no word times')
    if any(b < a for a, b in zip(flat, flat[1:])):
        raise ValueError('times are not monotonic')
    if flat[-1] <= 0:
        raise ValueError('every word landed at zero — the alignment collapsed')


def sizes(reciter):
    """surah -> bytes, for every surah the app can play for this recitation."""
    m = MOSQUE.match(reciter)
    if m:
        doc = json.load(io.open('data/mosque-years.json', encoding='utf-8'))
        place = 'makkah' if m[1] == 'haram' else 'madinah'
        for row in doc['mosques'][place]:
            if row['year'] == int(m[2]):
                return {i + 1: b for i, b in enumerate(row['bytes']) if b}
        raise SystemExit(f'no {place} year {m[2]} in data/mosque-years.json')
    cat = json.load(io.open('data/catalog.json', encoding='utf-8'))
    for r in cat['reciters']:
        if r['id'] == reciter:
            return {s['surah']: s.get('bytes') or 0 for s in r['surahs']}
    raise SystemExit(f'no reciter {reciter} in the catalog or data/mosque-years.json')


def resolve_route(reciter, route):
    if route != 'auto':
        return route
    m = MOSQUE.match(reciter)
    return f'{m[1]}/{m[2]}' if m else 'catalog'


def audio(reciter, route, surah):
    """Local path of the recording, downloaded once."""
    if route == 'catalog':
        from gaps import fetch as fetch_catalog

        return fetch_catalog(reciter, surah)
    from evaluate import fetch

    return fetch(route, surah)


def source_of(reciter, route):
    if route == 'catalog':
        where = f"the catalog's URLs for {reciter}"
    else:
        from evaluate import WORKER

        where = f'{WORKER}/{route}/{{surah}}.mp3'
    return f'forced alignment (wav2vec2 CTC) against the Uthmani text; audio: {where}'


def parse_surahs(tokens):
    """'all' or nothing -> None; '78-114 1' -> [78..114, 1]."""
    out = []
    for tok in ' '.join(tokens).replace(',', ' ').split():
        if tok == 'all':
            return None
        lo, _, hi = tok.partition('-')
        out += range(int(lo), int(hi or lo) + 1)
    return out or None


def ours(path):
    """True when the committed file is this aligner's output, not a published set."""
    t = json.load(io.open(path, encoding='utf-8'))
    return t.get('source', '').startswith('forced alignment')


def seed(reciter, part_dir):
    """
    Surahs already committed count as done, so a fresh runner (no .cache)
    skips them and the reassembled file never loses them.
    """
    path = f'data/timings-{reciter}.json'
    if not os.path.exists(path) or not ours(path):
        return
    t = json.load(io.open(path, encoding='utf-8'))
    for n, verses in t['surahs'].items():
        part = os.path.join(part_dir, f'{int(n):03d}.json')
        if not os.path.exists(part):
            json.dump({str(a): v for a, v in verses}, io.open(part, 'w', encoding='utf-8'))


def refused(reciter):
    if not os.path.exists(REFUSED):
        return {}
    return json.load(io.open(REFUSED, encoding='utf-8')).get(reciter, {})


def bytes_per_second(url):
    """
    An MP3's bytes per second of audio, from its first frame header (one
    ranged read): the Xing frame count when the encoder wrote one, else the
    bitrate. None when the header cannot be read.
    """
    import urllib.request

    def get(a, b):
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Range': f'bytes={a}-{b}'})
        with urllib.request.urlopen(req, timeout=60) as r:
            total = r.headers.get('Content-Range', '').rpartition('/')[2]
            return r.read(), int(total) if total.isdigit() else None

    head, total = get(0, 9)
    off = 0
    if head[:3] == b'ID3':
        off = 10 + ((head[6] & 0x7f) << 21 | (head[7] & 0x7f) << 14 | (head[8] & 0x7f) << 7 | head[9] & 0x7f)
    buf, _ = get(off, off + 65535)
    i = next((i for i in range(len(buf) - 4) if buf[i] == 0xff and buf[i + 1] & 0xe0 == 0xe0), None)
    if i is None or not total:
        return None
    ver, layer = (buf[i + 1] >> 3) & 3, (buf[i + 1] >> 1) & 3
    br_i, sr_i = buf[i + 2] >> 4, (buf[i + 2] >> 2) & 3
    if ver == 1 or layer != 1 or br_i in (0, 15) or sr_i == 3:
        return None
    br = ([0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] if ver == 3
          else [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[br_i] * 1000
    sr = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]}[ver][sr_i]
    x = i + 4 + ((17 if buf[i + 3] >> 6 == 3 else 32) if ver == 3 else (9 if buf[i + 3] >> 6 == 3 else 17))
    if buf[x:x + 4] in (b'Xing', b'Info') and int.from_bytes(buf[x + 4:x + 8], 'big') & 1:
        frames = int.from_bytes(buf[x + 8:x + 12], 'big')
        return (total - off) / (frames * (1152 if ver == 3 else 576) / sr)
    return br / 8


def too_large(reciter):
    """
    Surahs whose trellis would exceed ctc.py's limit, so the plan never
    downloads them. A mosque year's durations are in data/mosque-years.json;
    a studio reciter's are estimated from file size and the bitrate of his
    surah 1, with a margin so a borderline surah is left to ctc.py's exact
    check (and to REFUSED) rather than skipped on an estimate.
    """
    from words import load_words

    m = MOSQUE.match(reciter)
    limit = int(os.environ.get('ALIGN_TRELLIS_CELLS', 2**31 - 1))  # as ctc.TRELLIS_CELLS
    if m:
        doc = json.load(io.open('data/mosque-years.json', encoding='utf-8'))
        row = next(r for r in doc['mosques']['makkah' if m[1] == 'haram' else 'madinah'] if r['year'] == int(m[2]))
        secs = {i + 1: s for i, s in enumerate(row['secs']) if s}
    else:
        cat = json.load(io.open('data/catalog.json', encoding='utf-8'))
        files = next(r for r in cat['reciters'] if r['id'] == reciter)['surahs']
        try:
            bps = bytes_per_second(files[0]['url'])
        except OSError:
            bps = None
        if not bps:
            return set()
        secs = {f['surah']: f['bytes'] / bps for f in files if f.get('bytes')}
        limit *= 1.15
    words = load_words()
    out = set()
    for surah, sec in secs.items():
        if surah not in words:
            continue
        tokens = sum(len(TOKEN.findall(w)) for ws in words[surah].values() for w in ws)
        if sec * 50 * (2 * tokens + 1) > limit:
            out.add(surah)
    return out


def remember_refusals(reciter, part_dir):
    """Record trellis refusals from this run's stats in REFUSED."""
    found = {}
    for name in os.listdir(part_dir):
        if name.startswith('stats-') and name.endswith('.jsonl'):
            for line in io.open(os.path.join(part_dir, name), encoding='utf-8'):
                row = json.loads(line) if line.strip() else {}
                if str(row.get('error', '')).startswith('trellis'):
                    found[str(row['surah'])] = row['error']
    if not found:
        return
    doc = json.load(io.open(REFUSED, encoding='utf-8')) if os.path.exists(REFUSED) else {}
    doc.setdefault(reciter, {}).update(found)
    json.dump(doc, io.open(REFUSED, 'w', encoding='utf-8'), indent=1, sort_keys=True)
    print(f'recorded {len(found)} refused surahs in scripts/align/refused.json')


def plan(todo, size, n):
    """
    Longest surah onto the lightest shard, so shards finish together; each
    shard then runs shortest-first, so coverage grows fastest if it is cut off.
    """
    shards, load = [[] for _ in range(n)], [0] * n
    for s in sorted(todo, key=lambda s: -size.get(s, 0)):
        i = load.index(min(load))
        shards[i].append(s)
        load[i] += size.get(s, 0)
    return [
        {'shard': i, 'surahs': ' '.join(str(s) for s in sorted(sh, key=lambda s: size.get(s, 0)))}
        for i, sh in enumerate(shards)
        if sh
    ]


def summarise(part_dir):
    """Cost per MB from every shard's stats file."""
    rows = []
    for name in os.listdir(part_dir):
        if name.startswith('stats-') and name.endswith('.jsonl'):
            rows += [json.loads(l) for l in io.open(os.path.join(part_dir, name), encoding='utf-8') if l.strip()]
    ok = [r for r in rows if r.get('ok')]
    bad = [r for r in rows if not r.get('ok')]
    if ok:
        mb = sum(r['bytes'] for r in ok) / 1e6
        secs = sum(r['align_s'] for r in ok)
        audio_s = sum(r['audio_s'] for r in ok)
        print(f'aligned {len(ok)} surahs: {mb:.1f} MB, {audio_s / 60:.1f} min of audio, '
              f'{secs / 60:.1f} min compute = {secs / mb:.1f} s/MB, '
              f'{secs / audio_s:.2f}x real time; downloads {sum(r["fetch_s"] for r in ok):.0f} s')
    for r in bad:
        print(f'  FAILED {r["surah"]}: {r["error"]}')


def main():
    args = sys.argv[1:]
    merge = '--merge' in args
    shards = None
    if '--plan' in args:
        i = args.index('--plan')
        shards = int(args[i + 1])
        del args[i:i + 2]
    args = [a for a in args if a != '--merge']
    if len(args) < 2:
        raise SystemExit(__doc__)
    reciter, route = args[0], resolve_route(args[0], args[1])
    size = sizes(reciter)
    wanted = [] if merge else (parse_surahs(args[2:]) or sorted(size))

    out = f'data/timings-{reciter}.json'
    # A published set (QUL) must never be relabelled as ours or replaced by it.
    if os.path.exists(out) and not ours(out):
        raise SystemExit(f'{out} is a published timing set, not ours; refusing to touch it')

    part_dir = os.path.join(PART_DIR, reciter)
    os.makedirs(part_dir, exist_ok=True)
    seed(reciter, part_dir)

    def part_of(surah):
        return os.path.join(part_dir, f'{surah:03d}.json')

    if shards:
        skip = {int(k) for k in refused(reciter)} | too_large(reciter)
        todo = [s for s in wanted if s in size and s not in skip and not os.path.exists(part_of(s))]
        print(json.dumps(plan(todo, size, shards)))
        return

    from words import load_words

    words = load_words() if wanted else None
    stats = os.path.join(part_dir, f"stats-{os.environ.get('ALIGN_SHARD', 'local')}.jsonl")
    # Stop starting new surahs once the budget is spent, so a CI shard ends
    # cleanly and uploads its parts before the runner's hard limit.
    deadline = time.time() + float(os.environ.get('ALIGN_BUDGET_S', 'inf'))
    for surah in wanted:
        part = part_of(surah)
        if os.path.exists(part):
            continue
        if time.time() > deadline:
            print(f'  budget spent, stopping before {surah}', flush=True)
            break
        row = {'surah': surah, 'bytes': size.get(surah, 0), 'ok': False}
        t0 = time.time()
        try:
            path = audio(reciter, route, surah)
            row['fetch_s'] = round(time.time() - t0, 1)
            row['bytes'] = os.path.getsize(path)
            import soundfile

            row['audio_s'] = round(soundfile.info(path).duration, 1)
            t1 = time.time()
            result = align_surah(path, surah, words)
            check(result, surah, words)
            row['align_s'] = round(time.time() - t1, 1)
        except Exception as e:  # noqa: BLE001
            row['error'] = str(e)[:300]
            print(f'  {surah}: FAILED {e}', flush=True)
        else:
            row['ok'] = True
            json.dump(result, io.open(part, 'w', encoding='utf-8'))
            print(f'  {surah}: {len(result)} ayahs, {row["bytes"] / 1e6:.1f} MB, '
                  f'{row["audio_s"]:.0f}s audio, aligned in {row["align_s"]:.0f}s', flush=True)
        with io.open(stats, 'a', encoding='utf-8') as f:
            f.write(json.dumps(row) + '\n')

    surahs = {}
    for name in sorted(os.listdir(part_dir)):
        if not re.fullmatch(r'\d{3}\.json', name):
            continue
        n = int(name[:-5])
        data = json.load(io.open(os.path.join(part_dir, name), encoding='utf-8'))
        surahs[str(n)] = [[int(a), v] for a, v in sorted(data.items(), key=lambda kv: int(kv[0]))]

    summarise(part_dir)
    if merge:
        remember_refusals(reciter, part_dir)
    # An empty file is worse than no file: the app reads it, finds a timings
    # source for the reciter, and then highlights nothing. That is exactly the
    # bug this project already shipped once, from a run that failed on every
    # surah and still wrote its result. Refuse instead.
    if not surahs:
        raise SystemExit(
            f'nothing aligned for {reciter} — refusing to write an empty '
            f'data/timings-{reciter}.json'
        )

    json.dump(
        {
            'unit': 'ms',
            'source': source_of(reciter, route),
            'surahs': surahs,
        },
        io.open(out, 'w', encoding='utf-8'),
        ensure_ascii=False,
    )
    size_kb = os.path.getsize(out)
    missing = sorted(set(range(1, 115)) - {int(k) for k in surahs})
    print(f'wrote {out}: {len(surahs)} surahs, {size_kb / 1024:.0f} KB')
    if missing:
        print(f'  still missing {len(missing)}: {missing}')


if __name__ == '__main__':
    main()
