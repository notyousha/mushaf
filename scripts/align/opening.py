"""
The opening letters (Alif Lam Mim, Ha Mim...) timed by their names, as they are said, not as they are written.

    python scripts/align/opening.py score <shard>/<of>     against published times of other recordings; prints SCORE lines
    python scripts/align/opening.py <id> [<id> ...]        writes opening/<id>.json; nothing is changed
    python -I scripts/align/opening.py accept <folder>     puts the new first ayahs into data/timings-<id>.json

The aligner looked for the three letters written and passed over the six seconds in which their names are drawn out:
in a third of the recordings the ayah was left a tenth of a second. Here the sound up to the first ayah that is not
letters is aligned again with the names, with and without a basmala, and the likeliest path is taken. The names serve
to find the sound only; no text of the Quran is made or changed.
"""
import glob
import json
import os
import re
import subprocess
import sys

NAMES = {'ا': 'الف', 'ل': 'لام', 'م': 'ميم', 'ص': 'صاد', 'ر': 'را', 'ك': 'كاف', 'ه': 'ها', 'ي': 'يا', 'ع': 'عين', 'ط': 'طا', 'س': 'سين', 'ح': 'حا', 'ق': 'قاف', 'ن': 'نون'}
# Words of letters: the first of these surahs, and the second ayah of Ash-Shura.
SURAHS = [2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68]
LETTERS = {(s, 1) for s in SURAHS} | {(42, 2)}


def named(word):
    return ''.join(NAMES[c] for c in re.sub('[^ا-ي]', '', word.replace('ٱ', 'ا').replace('ـ', '')))


def sound(url, seconds):
    import numpy as np
    import torch

    from channels import mix

    raw = subprocess.run(['ffmpeg', '-v', 'error', '-user_agent', 'curl/8', '-i', url, '-t', f'{seconds:.2f}', '-map', '0:a', *mix(url), '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True, timeout=240).stdout
    return torch.from_numpy(np.frombuffer(raw, np.float32).copy())


def path_of(lp, frame_s, words, breaks):
    """(log-probability of the whole path, each word's start in ms). Any sound may stand before a break and at the end."""
    import torch
    import torchaudio

    from ctc import OTHER_PER_S, load_model, normalise

    vocab = load_model()[0].tokenizer.get_vocab()
    blank = vocab.get('[PAD]', vocab.get('<pad>', 0))
    other, tokens, owner = lp.shape[1], [], []
    for i, w in enumerate(words):
        if i == 0 or i in breaks:
            tokens.append(other)
            owner.append(None)
        for ch in normalise(w, vocab):
            tokens.append(vocab[ch])
            owner.append(i)
    tokens.append(other)
    full = torch.cat([lp, lp.max(dim=1, keepdim=True).values + OTHER_PER_S * frame_s], dim=1)
    paths, scores = torchaudio.functional.forced_align(full.unsqueeze(0), torch.tensor([tokens], dtype=torch.int32), blank=blank)
    starts, n, prev = {}, -1, blank
    for f, t in enumerate(paths[0].tolist()):
        if t != blank and t != prev:
            n += 1
            if n < len(owner) and owner[n] is not None:
                starts.setdefault(owner[n], f)
        prev = t
    return float(scores.sum()), [round(starts[i] * frame_s * 1000) for i in range(len(words))]


def first(surah, words, url, until):
    """{variant: (score, rows)} for the ayahs up to the first whole one after the letters, `until` ms into the file."""
    from ctc import emissions
    from evaluate import BASMALA

    upto = 3 if surah == 42 else 2
    lp, frame_s = emissions(sound(url, until / 1000))
    out = {}
    for spelt in ('names', 'written'):
        flat = [(a, named(w) if spelt == 'names' and (surah, a) in LETTERS and i == 0 else w) for a in range(1, upto + 1) for i, w in enumerate(words[surah][a])]
        for lead in (BASMALA.split(), []):
            all_ = lead + [w for _, w in flat]
            breaks = {len(lead) + n for n, (a, _) in enumerate(flat) if n == 0 or flat[n - 1][0] != a}
            score, at = path_of(lp, frame_s, all_, breaks)
            rows = {}
            for (a, _), t in zip(flat, at[len(lead):]):
                rows.setdefault(a, []).append(t)
            out[f"{spelt}{'+basmala' if lead else ''}"] = (round(score, 1), [[a, v] for a, v in rows.items()])
    return out


def score(k, of):
    import urllib.request

    from words import load_words

    src = open('src/mushaf/data.ts', encoding='utf8').read()
    codes = dict(re.findall(r"^  '([\w-]+)': '([\w-]+/r\d)',", src, re.M))
    parted = dict(re.findall(r"^  '([\w-]+)': '([\d,]+)'", src, re.M))
    cat = {r['id']: {s['surah']: s['url'] for s in r['surahs']} for r in json.load(open('data/catalog.json', encoding='utf8'))['reciters']}
    words = load_words()
    jobs = [(r, s) for s in SURAHS for r in codes if str(s) not in parted.get(r, '').split(',') and s in cat[r]]
    for r, s in jobs[k::of]:
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.mp3quran.net/v4/recitations/{codes[r]}/surahs/{s}/word-timings', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60))
            true = {}
            for a, w, at, *_ in d['data']['words']:
                if w == 1:
                    true.setdefault(a, at)
            end = 4 if s == 42 else 3
            if not {1, 2, end} <= set(true) or true[end] > 240000:
                continue
            got = first(s, words, cat[r][s], true[end])
            off = lambda rows: [round((v[0] - true[a]) / 1000, 2) for a, v in rows]
            print('SCORE', json.dumps({'r': r, 's': s, 'true': [true[a] for a in range(1, end + 1)], 'got': {k: [v[0], off(v[1])] for k, v in got.items()}}), flush=True)
        except Exception as e:
            print(f'FAILED {r} {s} {type(e).__name__}: {str(e)[:120]}', flush=True)


def main(ids):
    from clips import url_of
    from words import words_of

    os.makedirs('opening', exist_ok=True)
    for rid in ids:
        t, words, out = json.load(open(f'data/timings-{rid}.json', encoding='utf8'))['surahs'], words_of(rid), {}
        for s in SURAHS:
            rows, end = t.get(str(s)), 4 if s == 42 else 3
            if not rows or len(rows) < end:
                continue
            try:
                got = first(s, words, url_of(rid, s), rows[end - 1][1][0])
                out[s] = {'was': rows[:end - 1], 'next': rows[end - 1][1][0], 'now': {k: got[k][1] for k in ('names+basmala', 'names')}}
                print(f"OPENING {rid} {s} was {[r[1][0] / 1000 for r in rows[:end]]} now {[v[0] / 1000 for _, v in got['names+basmala'][1]]}", flush=True)
            except Exception as e:
                print(f'FAILED {rid} {s} {type(e).__name__}: {str(e)[:120]}', flush=True)
        json.dump(out, open(f'opening/{rid}.json', 'w'))


def usual():
    """Seconds the opening letters last, by surah: the middle of our recordings, those squeezed to nothing left out."""
    got = {}
    for f in glob.glob('data/timings-*.json'):
        for s, rows in json.load(open(f, encoding='utf8'))['surahs'].items():
            if int(s) in SURAHS and len(rows) > 1 and rows[1][1][0] - rows[0][1][0] > 1500:
                got.setdefault(int(s), []).append(rows[1][1][0] - rows[0][1][0])
    return {s: sorted(v)[len(v) // 2] for s, v in got.items()}


def accept(folder):
    """An opening is changed only where it was far shorter than usual and its new length is not (a slow reading's long one is
    right). Against published times
    of 25 others (1 Jan 2027) such openings were a second or less off in 77%, and in 15% as they had been."""
    most = usual()
    like = lambda s, rows, n=1.6: 0.6 * most[s] <= rows[1][1][0] - rows[0][1][0] <= n * most[s]
    for f in sorted(glob.glob(f'{folder}/**/*.json', recursive=True)):
        rid = os.path.basename(f)[:-5]
        p = f'data/timings-{rid}.json'
        t, done, left = json.load(open(p, encoding='utf8')), [], []
        for s, d in json.load(open(f, encoding='utf8')).items():
            rows = t['surahs'][s]
            # A word of letters alone: in Sad, Qaf and Nun the ayah goes on after it.
            if int(s) in (38, 50, 68) or any(abs(a[1][0] - b[1][0]) > 1300 for a, b in zip(rows, d['was'])) or rows[1][1][0] - rows[0][1][0] >= 0.6 * most[int(s)]:
                continue
            new = next((d['now'][k] for k in ('names+basmala', 'names') if like(int(s), d['now'][k]) and d['now'][k][-1][1][-1] <= rows[len(d['was'])][1][0]), None)
            if new and all(len(a[1]) == len(b[1]) for a, b in zip(new, d['was'])):
                t['surahs'][s] = new + rows[len(new):]
            (done if new else left).append(int(s))
        if done:
            open(p, 'w', encoding='utf8', newline='\n').write(json.dumps(t, ensure_ascii=False))
        print(rid, 'mended', done, 'still odd', left)


if sys.argv[1:2] == ['test']:
    assert named('الٓمٓ') == 'الفلامميم' and named('حمٓ') == 'حاميم' and named('طه') == 'طاها' and named('عٓسٓقٓ') == 'عينسينقاف'
    print('ok')
elif sys.argv[1:2] == ['score']:
    score(*map(int, sys.argv[2].split('/')))
elif sys.argv[1:2] == ['accept']:
    accept(sys.argv[2])
elif len(sys.argv) > 1:
    main(sys.argv[1:])
