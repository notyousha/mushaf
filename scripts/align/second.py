"""
A second aligner, which shares nothing with the first: uabbas79/quran-phoneme-w2v-bert (MIT), a much larger model that was
also trained on telephone and noisy recitation, and that writes sounds (short vowels, lengths) rather than letters.

    python scripts/align/second.py emit <shard>/<of> <id>:<surah>,... [byAyah]     writes second/<id>-<surah>.npz
    python scripts/align/second.py times <folder of those> <folder>               writes <folder>/timings-<id>.json
    python scripts/align/second.py mix <out> <timings> <their clips> <other timings> <their clips> ...     the better of two, clip by clip
    python scripts/align/second.py take <folder of timings> <folder of clips.py's outputs> ...     into data/, what passed

`emit` keeps what the model made of every 40 ms, so that every way of aligning can be tried afterwards without hearing the
recording again. The sounds of each word come from the model's own table (obadx/quran-transcript, MIT): they are only
ever matched against the recording, never shown, and the count of words stays that of our pinned text.
"""
import json
import os
import re
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
MODEL, REVISION = 'uabbas79/quran-phoneme-w2v-bert', '4b1eb3282d0c271ca9aedd9eaaf530208845b6bf'
SR = 16000
FRAME = 0.04
WINDOW, EDGE = 24.0, 2.0  # Seconds heard at once, and of those how many at each side only give the rest its context.


def features(x):
    """The model's own preparation (its inference.py, v4): each band evened out, no more than the middle band allows."""
    import torch
    import torchaudio

    f = torchaudio.compliance.kaldi.fbank(x[None] * 32768.0, num_mel_bins=80, frame_length=25.0, frame_shift=10.0, dither=0.0, preemphasis_coefficient=0.97, remove_dc_offset=True, window_type='povey', round_to_power_of_two=True, low_freq=20.0, high_freq=0.0, use_energy=False, snip_edges=True, sample_frequency=SR)
    var = f.var(0, keepdim=True)
    f = (f - f.mean(0, keepdim=True)) / torch.sqrt(var.clamp(min=float(var.median())) + 1e-7)
    return f[:len(f) // 2 * 2].reshape(1, -1, 160)


def emissions(x, model):
    """-10 x the log-probability of every sound, a row each 40 ms."""
    import torch

    n = int(round(len(x) / SR / FRAME))
    out = np.full((n, model.config.vocab_size), 255, np.uint8)
    out[:, 0] = 0  # Nothing said, unless heard otherwise.
    step = WINDOW - 2 * EDGE
    for k in range(max(1, int(np.ceil((len(x) / SR - 2 * EDGE) / step)))):
        t0 = k * step
        part = x[int(t0 * SR):int((t0 + WINDOW) * SR)]
        if len(part) < SR // 2:
            break
        with torch.inference_mode():
            lp = torch.log_softmax(model(input_features=features(part)).logits[0].float(), -1).numpy()
        a = 0 if k == 0 else int(EDGE / FRAME)
        at = int(round(t0 / FRAME)) + a
        rows = np.clip(np.round(-10 * lp[a:]), 0, 255).astype(np.uint8)[:n - at]
        out[at:at + len(rows)] = rows  # The next window writes over this one's last seconds.
    return out


def emit(part, *named):
    import glob
    import tempfile
    import urllib.request

    import torch
    from build import whole
    from clips import url_of
    from ctc import read_audio
    from transformers import Wav2Vec2BertForCTC

    k, of = map(int, part.split('/'))
    T = {os.path.basename(f)[8:-5]: json.load(open(f, encoding='utf8')) for f in glob.glob('data/timings-*.json')}
    todo = [(r, int(s)) for r, s in (x.split(':') for n in named if n != 'byAyah' for x in n.split(','))]
    if 'byAyah' in named:
        todo += [(r, s) for r in sorted(T) for s in T[r].get('byAyah', [])]
    size = {(r, s): T[r]['surahs'][str(s)][-1][1][-1] for r, s in todo}
    # The longest first, each to whichever part has least; then the shortest first, so that most is done if time runs out.
    parts = [[0, []] for _ in range(of)]
    for x in sorted(size, key=lambda x: -size[x]):
        p = min(parts, key=lambda p: p[0])
        p[0] += size[x]
        p[1].append(x)
    model = Wav2Vec2BertForCTC.from_pretrained(MODEL, revision=REVISION).eval()
    model = torch.ao.quantization.quantize_dynamic(model, {torch.nn.Linear}, dtype=torch.qint8)
    os.makedirs('second', exist_ok=True)
    for rid, s in sorted(parts[k][1], key=lambda x: size[x]):
        began = time.time()
        try:
            with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
                f.write(urllib.request.urlopen(urllib.request.Request(url_of(rid, s), headers={'User-Agent': 'curl/8'}), timeout=300).read())
            x = read_audio(whole(f.name))
            os.unlink(f.name)
            os.unlink(f.name + '.wav')
            np.savez_compressed(f'second/{rid}-{s}.npz', lp=emissions(x, model))
            print(f'EMIT {rid} {s}: {len(x) / SR:.0f} s of sound in {time.time() - began:.0f} s', flush=True)
        except Exception as e:  # One bad file must not hide the others' results.
            print(f'EMIT {rid} {s} FAILED {type(e).__name__}: {e}', flush=True)


def sounds():
    """{surah: {ayah: [the four ways of saying each of our words: {(going on from the word before, stopping after): sounds}]}}."""
    import gzip
    import urllib.request
    from words import letters, load_words

    path = os.path.join(os.environ.get('ALIGN_CACHE', os.path.join('.cache', 'align')), 'quran_lattice.json.gz')
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        urllib.request.urlretrieve(f'https://huggingface.co/{MODEL}/resolve/{REVISION}/quran_lattice.json.gz', path)
    table = json.load(gzip.open(path, 'rt', encoding='utf8'))['ayat']
    out = {}
    for s, ayahs in load_words().items():
        out[s] = {}
        for a, ours in ayahs.items():
            theirs = []
            for w in table[f'{s}:{a}']['lattice']['words']:
                form = {}
                for f in w['forms']:
                    form.setdefault((f['L'] == 'wasl', f['R'] == 'waqf'), re.sub('[ ' + chr(0x6E2) + ']', '', f['mu']))  # Spaces between the letters that open a surah, and a mark the model has no sound for.
                # The first word of an ayah is listed only as a start, its last only as a stop: the nearest answers for the rest.
                theirs.append({(l, r): next(form[k] for k in ((l, r), (not l, r), (l, not r), (not l, not r)) if k in form) for l in (False, True) for r in (False, True)})
            # In four ayahs two of their words are one of ours, with a space in it.
            merged, k = [], 0
            for w in ours:
                n = sum(letters(x) > 0 for x in w.split()) if len(theirs) != len(ours) else 1
                merged.append({(l, r): ''.join(theirs[k + j][l or j > 0, r and j == n - 1] for j in range(n)) for l in (False, True) for r in (False, True)})
                k += n
            assert k == len(theirs), (s, a)
            out[s][a] = merged
    return out


def onset(w):
    """Which of a word's sounds it begins with. Where the word before runs into it (an assimilation: سِرَاجًا وَهَّاجًا) its first
    sound is written as often as it is held, and the word is where that lets go, as the published times have it."""
    return len(w) - len(w.lstrip(w[0])) - 1


# What a frame of sound that is none of the words costs between two words. Where he goes back and says a few words again,
# leaving them out has to be cheaper than finding room for the next words among them.
AGAIN = 3.0


def follow(lp, said, vocab, breaks):
    """(first frame of each word, last frame of each word) on the cheapest path through `said`, a string of sounds a word."""
    from ctc import OTHER_PER_S, viterbi

    other, again = lp.shape[1], lp.shape[1] + 1
    tokens, owner, starts, gaps = [], [], {}, {}
    for i, w in enumerate(said):
        if i in breaks:
            tokens.append(other)
            owner.append(-1)
        gaps[len(tokens)] = again
        starts[len(tokens) + onset(w)] = i
        tokens += [vocab[ch] for ch in w]
        owner += [i] * len(w)
    tokens.append(other)
    owner.append(-1)
    path = viterbi(np.column_stack([lp, lp.max(1) + OTHER_PER_S * FRAME, np.maximum(lp[:, 0], lp.max(1) - AGAIN)]), tokens, 0, gaps)
    path[path == again] = 0
    first, last = np.full(len(said), -1), np.full(len(said), -1)
    k, was = -1, 0
    for t, tok in enumerate(path):
        if tok and tok != was:
            k += 1
            if k in starts:
                first[starts[k]] = t
        if tok and owner[k] >= 0:
            last[owner[k]] = t
        was = tok
    return first, last


PAUSE = 0.5  # Seconds from a word's last sound to the next one's first: a breath, where the ends of words change.


def align(lp, ayahs, vocab, lead=()):
    """({ayah: [seconds at which each word begins]}, {ayah: [how clearly each word was heard there, 0 to 1]})."""
    lp = -lp.astype(np.float32) / 10
    if len(lead):
        # The basmalah is not in every recording: a Taraweeh imam may say it to himself.
        _, heard = align_all(lp[:int(180 / FRAME)], [*lead, *ayahs[min(ayahs)]], {0, len(lead)}, vocab)
        lead = lead if np.mean(heard[:len(lead)]) > 0.4 else ()
    words, breaks = [*lead], {0}
    for a in sorted(ayahs):
        breaks.add(len(words))
        words += ayahs[a]
    first, heard = align_all(lp, words, breaks, vocab)
    times, sure, k = {}, {}, len(lead)
    for a in sorted(ayahs):
        m = len(ayahs[a])
        times[a], sure[a] = [float(f) * FRAME for f in first[k:k + m]], heard[k:k + m]
        k += m
    return times, sure


def align_all(lp, words, breaks, vocab):
    n = len(words)
    stop = {b - 1 for b in breaks}
    for _ in range(2):  # Once to find where he breathes, and once with the words as they are said there.
        said = [w[i > 0 and i - 1 not in stop, i in stop or i == n - 1] for i, w in enumerate(words)]
        first, last = follow(lp, said, vocab, breaks)
        stop = {i for i in range(n - 1) if (first[i + 1] - last[i]) * FRAME >= PAUSE}
    heard = []
    for w, f, l in zip(said, first, last):
        near = lp[max(0, f - 2):l + 3]
        heard.append(round(float(np.mean([np.exp(near[:, vocab[c]].max()) for c in set(w)])), 2))
    return first, heard


def one(job):
    """One surah's (id, surah, rows as data/timings-*.json has them, or why not)."""
    f, rid, s, rows, said, lead, vocab = job
    try:
        out, sure = align(np.load(f)['lp'], said, vocab, lead)
        flat = [t for a in sorted(out) for t in out[a]]
        if min(flat) < 0 or any(b < a for a, b in zip(flat, flat[1:])):
            return rid, s, 'a word found no place'
        return rid, s, [[a, [int(round(t * 1000)) for t in out[a]]] for a, _ in rows]
    except Exception as e:  # One bad file must not hide the others' results.
        return rid, s, f'{type(e).__name__}: {e}'


def times(heard, folder):
    """Every recording in `heard` (what emit wrote), timed: folder/timings-<id>.json with these times in the place of ours."""
    import glob
    from multiprocessing import Pool

    from huggingface_hub import hf_hub_download

    vocab = json.load(open(hf_hub_download(MODEL, 'vocab.json', revision=REVISION), encoding='utf8'))['phonemes']
    say, jobs, T = sounds(), [], {}
    other = {r['id'] for r in json.load(open('data/catalog.json', encoding='utf8'))['reciters'] if r.get('riwayah')}
    for f in sorted(glob.glob(f'{heard}/**/*.npz', recursive=True)):
        rid, _, s = os.path.basename(f)[:-4].rpartition('-')
        if rid in other:  # The table of sounds is Hafs.
            print(f'TIMES {rid} {s} left out: not Hafs', flush=True)
            continue
        T.setdefault(rid, json.load(open(f'data/timings-{rid}.json', encoding='utf8')))
        rows = T[rid]['surahs'][s]
        jobs.append((f, rid, int(s), rows, {a: say[int(s)][a] for a, _ in rows}, [] if int(s) in (1, 9) else say[1][1], vocab))
    done = {}
    with Pool() as pool:
        for rid, s, rows in pool.imap_unordered(one, sorted(jobs, key=lambda j: -os.path.getsize(j[0]))):
            if isinstance(rows, str):
                print(f'TIMES {rid} {s} FAILED {rows}', flush=True)
                continue
            was = [t for _, ats in T[rid]['surahs'][str(s)] for t in ats]
            if [len(ats) for _, ats in T[rid]['surahs'][str(s)]] != [len(ats) for _, ats in rows]:
                print(f'TIMES {rid} {s} left out: its times are by the ayah alone', flush=True)
                continue
            off = np.abs(np.array([t for _, ats in rows for t in ats]) - was)
            known = s not in T[rid].get('byAyah', [])
            print(f"TIMES {rid} {s} {'known' if known else 'new'}: {len(was)} words, within 0.3 s of ours {np.mean(off <= 300):.1%}, 0.5 s {np.mean(off <= 500):.1%}", flush=True)
            done.setdefault(rid, {})[s] = rows
    os.makedirs(folder, exist_ok=True)
    for rid, got in done.items():
        t = T[rid]
        t['byAyah'] = [s for s in t.get('byAyah', []) if s in got]
        t['surahs'] = {str(s): rows for s, rows in got.items()}
        json.dump(t, open(f'{folder}/timings-{rid}.json', 'w', encoding='utf8'), ensure_ascii=False)


def mix(out, timed, heard, were, *heard_were):
    """Of the surahs that failed by the times in `timed` (clips.py's answers: `heard`): where a clip was wrong by those and
    every clip over the same words right by the times in `were` (answers: `heard_were`), the times of `were`. To be heard
    twice before it is believed, as it was put together by what the listener said: by clips.py, and by its `other` cut."""
    import glob

    from clips import passes, right

    def answers(folders):
        got = {}
        for f in (f for x in folders for f in glob.glob(f'{x}/**/*.json', recursive=True)):
            d = json.load(open(f, encoding='utf8'))
            if 'clips' in d:
                got[d['id'], d['surah']] = d['clips']
        return got

    first, other, T = answers([heard]), answers(heard_were), {}
    for (rid, s), clips in sorted(first.items()):
        if passes(clips) or (rid, s) not in other:
            continue
        new, old = (json.load(open(f'{x}/timings-{rid}.json', encoding='utf8')) for x in (timed, were))
        rows, flat = new['surahs'][str(s)], [t for _, ats in old['surahs'][str(s)] for t in ats]
        t, n = [x for _, ats in rows for x in ats], 0
        for i, j, *_ in (c for c in clips if not right(c)):
            over = [c for c in other[rid, s] if c[0] < j and c[1] > i]
            # Only where the two join without a word going back in time.
            if over and all(map(right, over)) and flat[i] >= (t[i - 1] if i else 0) and flat[j - 1] <= (t[j] if j < len(t) else flat[j - 1]):
                t[i:j], n = flat[i:j], n + 1
        if n:
            at = iter(t)
            T.setdefault(rid, {**new, 'surahs': {}, 'byAyah': []})
            T[rid]['surahs'][str(s)] = [[a, [next(at) for _ in ats]] for a, ats in rows]
            T[rid]['byAyah'].append(s)
            print(f'MIX {rid} {s}: {n} of {sum(not right(c) for c in clips)} wrong clips have the other times', flush=True)
    os.makedirs(out, exist_ok=True)
    for rid, t in T.items():
        json.dump(t, open(f'{out}/timings-{rid}.json', 'w', encoding='utf8'), ensure_ascii=False)


def take(timed, *judged):
    """Into data/: the new times of the surahs still in `byAyah` that the listener let pass by them, and nothing else."""
    import glob

    from clips import passes
    from words import load_words

    ok, text = {}, load_words()
    for folder in judged:
        for f in glob.glob(f'{folder}/**/*.json', recursive=True):
            d = json.load(open(f, encoding='utf8'))
            if 'clips' in d and not d['late']:
                ok.setdefault(d['id'], {}).setdefault(d['surah'], []).append(passes(d['clips']))
    moved = left = 0
    for p in sorted(glob.glob('data/timings-*.json')):
        rid, t = os.path.basename(p)[8:-5], json.load(open(p, encoding='utf8'))
        new = [s for s in t.get('byAyah', []) if all(ok.get(rid, {}).get(s, [False]))]  # Heard twice: passed twice.
        left += len(t.get('byAyah', [])) - len(new)
        if not new:
            continue
        got = json.load(open(f'{timed}/timings-{rid}.json', encoding='utf8'))['surahs']
        for s in map(str, new):
            # A time for every word of the pinned text, whether there was one before or only the ayah's.
            assert [(a, len(w)) for a, w in got[s]] == [(a, len(w)) for a, w in sorted(text[int(s)].items())], (rid, s)
            t['surahs'][s] = got[s]
        t['byAyah'] = [s for s in t['byAyah'] if s not in new]
        open(p, 'w', encoding='utf8', newline='\n').write(json.dumps(t, ensure_ascii=False))
        moved += len(new)
        print(rid, 'now by the word', new, '| still by the ayah', t['byAyah'])
    print(moved, 'moved,', left, 'left')


if __name__ == '__main__':
    {'emit': emit, 'times': times, 'mix': mix, 'take': take}[sys.argv[1]](*sys.argv[2:])
