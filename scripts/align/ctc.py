"""
Word-level forced alignment of a recitation to the Quran text.

The energy-and-letter-count approach in `segment.py` gets ayah boundaries
roughly right on a four-ayah surah and drifts by ten seconds on a forty-ayah
one, because time per letter is not constant: `عَمَّ يَتَسَاءَلُونَ` is ten
letters and takes nearly nine seconds. Nothing that ignores the audio's
content can fix that.

So this listens. A CTC acoustic model fine-tuned on Quran recitation gives a
per-frame distribution over Arabic letters; because we already know exactly
what is being recited, the alignment is a forced one — the cheapest path
through the trellis that spells the known text — which is far easier than
recognition and correspondingly more accurate.

Runs on CPU. The model is 94M parameters, which is slow but not impossibly
so, and the result is cached, so the cost is paid once per recording.
"""

import os

import numpy as np
import torch
import torchaudio
import soundfile as sf

MODEL = 'HamzaSidhu786/wav2vec2-base-word-by-word-quran-asr'
SR = 16000
# Dynamic int8 quantisation of the Linear layers. Measured on this project's
# reference machine (Ryzen 3 3250U, 2 cores, no CUDA) against Barhaji's known
# word timings: 1.27 s of wall clock per second of audio in fp32 against
# 0.94 s/s in int8, a 1.35x speedup, with the accuracy unchanged — median word
# error 50 ms against 52 ms, p90 159 ms in both, 92% of words within 300 ms.
# The weights are only ever used to argmax a path through a trellis, so the
# quantisation noise is far below the resolution the timings are read at.
# Set ALIGN_FP32=1 to turn it off.
INT8 = os.environ.get('ALIGN_FP32') != '1'
# Long files are run in windows: emissions are local to their frames, so
# windowing and concatenating gives the same answer as one pass, with bounded
# memory. The overlap is discarded from both sides and only exists so no word
# straddles a seam with half its context missing.
WINDOW_S = 40.0
OVERLAP_S = 2.0
# forced_align's trellis indexes past 2**31 cells and segfaults (exit 139).
# Measured on Makkah 1447: every surah up to 2.03e9 cells aligned, every one
# from 2.65e9 crashed. Above this, align_words uses viterbi() instead; set it
# to 0 to force viterbi() on any surah.
TRELLIS_CELLS = int(os.environ.get('ALIGN_TRELLIS_CELLS', 2**31 - 1))

_cache = {}


def load_model():
    if 'm' not in _cache:
        from transformers import AutoModelForCTC, AutoProcessor

        proc = AutoProcessor.from_pretrained(MODEL)
        model = AutoModelForCTC.from_pretrained(MODEL).eval()
        if INT8:
            model = torch.ao.quantization.quantize_dynamic(
                model, {torch.nn.Linear}, dtype=torch.qint8
            )
        # Two physical cores, four threads. Four measured faster than two
        # (0.94 s/s against 1.15 s/s), so take whatever torch defaults to.
        torch.set_num_threads(max(1, torch.get_num_threads()))
        _cache['m'] = (proc, model)
    return _cache['m']


def read_audio(path):
    data, sr = sf.read(path, dtype='float32', always_2d=True)
    x = torch.from_numpy(data.mean(axis=1))
    if sr != SR:
        x = torchaudio.functional.resample(x, sr, SR)
    return x


@torch.inference_mode()
def emissions(x):
    """Log-probabilities per frame, and the seconds one frame covers."""
    proc, model = load_model()
    win = int(WINDOW_S * SR)
    hop = int((WINDOW_S - OVERLAP_S) * SR)
    outs = []
    ratio = None
    for start in range(0, max(1, len(x)), hop):
        chunk = x[start:start + win]
        if len(chunk) < SR // 4:
            break
        feats = proc(chunk.numpy(), sampling_rate=SR, return_tensors='pt')
        logits = model(feats.input_values).logits[0]
        lp = torch.log_softmax(logits, dim=-1)
        if ratio is None:
            ratio = len(chunk) / lp.shape[0]
        # The previous window already covered the whole overlap, so drop all
        # of it. Dropping half leaves the other half duplicated, which
        # stretches the timeline by a second per window — invisible on a short
        # surah and minutes of drift across a long one.
        drop = 0 if start == 0 else int(round(OVERLAP_S * SR / ratio))
        outs.append(lp[drop:])
        if start + win >= len(x):
            break
    return torch.cat(outs, dim=0), ratio / SR


def normalise(text, vocab):
    """Reduce Uthmani orthography to the letters the model was trained on."""
    subs = {'ٱ': 'ا', 'ـ': ''}
    out = []
    for ch in text:
        ch = subs.get(ch, ch)
        if ch and ch in vocab:
            out.append(ch)
    return ''.join(out)


def viterbi(lp, tokens, blank, gaps=None):
    """
    The path torchaudio's forced_align returns for (T, V) log-probs `lp`, in
    about 2 x sqrt(T) x S memory instead of T x S, S = 2 x len(tokens) + 1.

    The forward pass keeps the score row only every K ~ sqrt(T) frames; the
    backtrack re-runs each stretch from its checkpoint to recover that
    stretch's back-pointers. Same topology, float32 arithmetic and tie order
    as forced_align, so the same path (test_viterbi.py proves it).

    `gaps`: {index of a token: the label of the blank before it}, where that is not to be `blank` (second.py).
    """
    lp = np.asarray(lp, dtype=np.float32)
    T = lp.shape[0]
    tgt = np.asarray(tokens, dtype=np.int64)
    S = 2 * len(tgt) + 1
    labels = np.full(S, blank, dtype=np.int64)
    labels[1::2] = tgt
    for k, label in (gaps or {}).items():
        labels[2 * k] = label
    # A token may skip the blank before it unless it repeats the token before.
    skip = np.zeros(S, dtype=bool)
    skip[3::2] = tgt[1:] != tgt[:-1]
    ninf = np.float32(-np.inf)
    x1 = np.full(S, ninf, dtype=np.float32)
    x2 = np.full(S, ninf, dtype=np.float32)

    def step(prev, t):
        x1[1:] = prev[:-1]
        x2[2:] = prev[:-2]
        x2s = np.where(skip, x2, ninf)
        # forced_align's order: skip if strictly best, else advance if
        # strictly best, else stay. Exact ties therefore stay, as there.
        bp = np.where((x2s > x1) & (x2s > prev), 2, np.where((x1 > prev) & (x1 > x2s), 1, 0))
        best = np.where(bp == 2, x2s, np.where(bp == 1, x1, prev))
        return best + lp[t, labels], bp.astype(np.int8)

    K = max(1, int(np.sqrt(T)))
    alpha = np.full(S, ninf, dtype=np.float32)
    alpha[:2] = lp[0, labels[:2]]
    ckpt = np.empty(((T - 1) // K + 1, S), dtype=np.float32)
    ckpt[0] = alpha
    for t in range(1, T):
        alpha, _ = step(alpha, t)
        if t % K == 0:
            ckpt[t // K] = alpha
    if np.isneginf(alpha[-2:]).all():
        raise ValueError(f'{T} frames cannot spell {len(tgt)} tokens')
    state = S - 1 if alpha[-1] > alpha[-2] else S - 2

    path = np.empty(T, dtype=np.int64)
    for c in range(len(ckpt) - 1, -1, -1):
        t0, t1 = c * K, min(c * K + K, T - 1)
        bps = np.empty((t1 - t0, S), dtype=np.int8)
        a = ckpt[c]
        for t in range(t0 + 1, t1 + 1):
            a, bps[t - t0 - 1] = step(a, t)
        for t in range(t1, t0, -1):
            path[t] = labels[state]
            state -= int(bps[t - t0 - 1, state])
    path[0] = labels[state]
    return path


# What a second of "anything else" earns over holding a word through it: a prayer has long silences, where holding is free.
OTHER_PER_S = 1.0


def align_words(x, words, breaks=(), not_here=()):
    """
    Start time of each word, in seconds.

    `words` is the surah's words in order. Anything the model has no token for
    is dropped from the target but still occupies a slot in the result, so the
    caller's indices line up with the mushaf's word keys.

    At the start, before each word index in `breaks` and at the end, any sound may stand: a Taraweeh recording can hold
    the prayer between two ayahs (Makkah 1435, before 71:28) or after the last (92), and those words were spread over it.
    `not_here`: seconds (from, to) known to hold something else (heard.py, spans).
    """
    proc, _ = load_model()
    vocab = proc.tokenizer.get_vocab()
    other = -1

    tokens, owner = [], []
    for i, w in enumerate(words):
        if i == 0 or i in breaks:
            tokens.append(other)
            owner.append(None)
        n = normalise(w, vocab)
        for ch in n:
            tokens.append(vocab[ch])
            owner.append(i)
    if all(o is None for o in owner):
        raise ValueError('nothing to align')
    lp, frame_s = emissions(x)

    blank = vocab.get('[PAD]', vocab.get('<pad>', 0))
    tokens = [lp.shape[1] if t == other else t for t in tokens + [other]]
    lp = torch.cat([lp, lp.max(dim=1, keepdim=True).values + OTHER_PER_S * frame_s], dim=1)
    for a, b in not_here:
        lp[int(a / frame_s):int(b / frame_s), :-1] -= 50
    # The trellis is T x (2L+1) cells; past TRELLIS_CELLS forced_align crashes
    # the process, so long surahs take the checkpointed Viterbi (same path).
    if lp.shape[0] * (2 * len(tokens) + 1) > TRELLIS_CELLS:
        path = viterbi(lp.numpy(), tokens, blank)
    else:
        targets = torch.tensor([tokens], dtype=torch.int32)
        paths, _scores = torchaudio.functional.forced_align(
            lp.unsqueeze(0), targets, blank=blank
        )
        path = paths[0]

    # The first frame each token is emitted on is where its word begins.
    starts = {}
    t_index = -1
    prev = blank
    for frame, tok in enumerate(path.tolist()):
        if tok == blank:
            prev = blank
            continue
        if tok != prev:
            t_index += 1
            if t_index < len(owner) and owner[t_index] is not None:
                starts.setdefault(owner[t_index], frame)
        prev = tok

    out = []
    last = 0.0
    for i in range(len(words)):
        if i in starts:
            last = starts[i] * frame_s
        out.append(last)
    return out
