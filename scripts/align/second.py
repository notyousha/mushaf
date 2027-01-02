"""
A second aligner, which shares nothing with the first: uabbas79/quran-phoneme-w2v-bert (MIT), a much larger model that was
also trained on telephone and noisy recitation, and that writes sounds (short vowels, lengths) rather than letters.

    python scripts/align/second.py emit <id> <shard>/<of> <surahs or byAyah>     writes second/<id>-<surah>.npz

`emit` keeps what the model made of every 40 ms, so that every way of aligning can be tried afterwards without hearing the
recording again. The sounds of each word come from the model's own table (obadx/quran-transcript, MIT): they are only
ever matched against the recording, never shown, and the count of words stays that of our pinned text.
"""
import json
import os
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


def emit(rid, part, surahs):
    import tempfile
    import urllib.request

    import torch
    from build import whole
    from clips import url_of
    from ctc import read_audio
    from transformers import Wav2Vec2BertForCTC

    k, of = map(int, part.split('/'))
    t = json.load(open(f'data/timings-{rid}.json', encoding='utf8'))
    todo = t.get('byAyah', []) if surahs == 'byAyah' else [int(s) for s in surahs.split(',')]
    size = {s: t['surahs'][str(s)][-1][1][-1] for s in todo}
    parts = [[0, []] for _ in range(of)]
    for s in sorted(todo, key=lambda s: -size[s]):
        p = min(parts, key=lambda p: p[0])
        p[0] += size[s]
        p[1].append(s)
    model = Wav2Vec2BertForCTC.from_pretrained(MODEL, revision=REVISION).eval()
    model = torch.ao.quantization.quantize_dynamic(model, {torch.nn.Linear}, dtype=torch.qint8)
    os.makedirs('second', exist_ok=True)
    for s in sorted(parts[k][1], key=lambda s: size[s]):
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


if __name__ == '__main__':
    emit(*sys.argv[2:5])
