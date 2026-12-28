"""Voice fingerprints of every reciter, for the reciter detector.

    python scripts/ear/listen.py <shard> <of> <out.npz> <model.onnx>...

Short pieces of each recording are fetched, never whole surahs. `enrol` pieces make a reciter's profile; `test` ones come
from other surahs. `mosque` ones are Makkah 1446 and 1447, where data/segments.json says which imam is reciting when:
a different recording, in the mosque, on another day, of men who also have a studio mushaf. That is the honest test.
"""
import concurrent.futures as cf
import json
import subprocess
import sys

import kaldi_native_fbank as knf
import numpy as np
import onnxruntime as ort

RATE = 16000
shard, of, out, models = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4:]


def read(name):
    with open(f'data/{name}.json', encoding='utf8') as f:
        return json.load(f)


def jobs():
    all_ = []
    for r in read('catalog')['reciters']:
        # One man in twenty readings: one of them is his voice.
        if r['id'].startswith('maasrawi-'):
            continue
        s = {x['surah']: x['url'] for x in r['surahs'] if x.get('url')}
        for kind, surahs in (('enrol', (12, 19, 36, 56)), ('test', (18, 55, 67))):
            for n in surahs:
                for k, at in enumerate((60, 150, 260)):
                    if n in s:
                        all_.append(('studio', r['id'], kind, n, k, s[n], at))
    for year, surahs in read('segments').items():
        y = year.split('-')[1]
        seen = {}
        for n, parts in surahs.items():
            for i, (t, who) in enumerate(parts):
                end = parts[i + 1][0] if i + 1 < len(parts) else t + 200
                if end - t < 150 or seen.get(who, 0) >= 12:
                    continue
                seen[who] = seen.get(who, 0) + 1
                for k, share in enumerate((0.3, 0.65)):
                    all_.append((f'haram{y}', who, 'mosque', int(n), k, f'https://mushaf-audio.mushaftarteel.workers.dev/haram/{y}/{int(n)}.mp3', t + (end - t) * share))
    return all_


def sound(job):
    url, at = job[5], job[6]
    for _ in range(2):
        try:
            p = subprocess.run(['ffmpeg', '-v', 'error', '-user_agent', 'Mozilla/5.0', '-ss', str(at), '-i', url, '-t', '22', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, timeout=100)
        except subprocess.TimeoutExpired:  # A slow host loses its piece, not the whole share; the count of lost ones is printed.
            continue
        x = np.frombuffer(p.stdout, np.float32)
        if len(x) >= 11 * RATE and np.sqrt((x**2).mean()) > 0.003:
            return job, x / np.abs(x).max() * 0.7
    return job, None


rng = np.random.default_rng(100 + shard)


def room(x):
    """A phone held up in a room: echo, no deep bass or air, and noise 12 dB below the voice."""
    n = int(RATE * rng.uniform(0.3, 0.7))
    h = rng.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n) * 0.12
    h[0] = 1
    size = len(x) + n
    y = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(h, size), size)[: len(x)]
    f = np.fft.rfftfreq(len(y), 1 / RATE)
    y = np.fft.irfft(np.fft.rfft(y) / (1 + (250 / np.maximum(f, 1)) ** 4) / (1 + (f / 6000) ** 6), len(y))
    w = np.fft.rfft(rng.standard_normal(len(y)))
    w[1:] /= np.sqrt(np.arange(1, len(w)))
    w = np.fft.irfft(w, len(y))
    return (y + w * np.sqrt((y**2).mean() / (w**2).mean()) * 10 ** (-12 / 20)).astype(np.float32)


def frames(x, window, high):
    o = knf.FbankOptions()
    o.frame_opts.dither = 0
    o.frame_opts.window_type = window
    o.mel_opts.num_bins = 80
    o.mel_opts.high_freq = high
    f = knf.OnlineFbank(o)
    f.accept_waveform(RATE, x.tolist())
    a = np.stack([f.get_frame(i) for i in range(f.num_frames_ready)])
    return (a - a.mean(0)).astype(np.float32)


sessions = [ort.InferenceSession(m, providers=['CPUExecutionProvider']) for m in models]
# The last way is the app's own: the features its engine already makes (povey window, up to 7600 Hz).
ways = [(i, 'hamming', 0) for i in range(len(models))] + [(0, 'povey', -400)]
rows, marks = [], [[] for _ in ways]
mine = jobs()[shard::of]
lost = 0
with cf.ThreadPoolExecutor(4) as pool:
    for job, x in pool.map(sound, mine):
        if x is None:
            lost += 1
            continue
        kind = job[2]
        plan = [(10, 0, 'clean'), (10, 0, 'room')] + ([] if kind == 'enrol' else [(5, 0, 'clean'), (5, 0, 'room')])
        if len(x) >= 21 * RATE:
            plan += [(10, 1, 'clean')] + ([] if kind == 'enrol' else [(20, 0, 'clean'), (20, 0, 'room')])
        for secs, j, how in plan:
            y = x[j * secs * RATE : (j + 1) * secs * RATE]
            y = room(y) if how == 'room' else y
            rows.append((*map(str, job[:5]), str(secs), how))
            for w, (m, window, high) in enumerate(ways):
                s = sessions[m]
                e = s.run(None, {s.get_inputs()[0].name: frames(y, window, high)[None]})[0][0]
                marks[w].append(e / np.linalg.norm(e))
np.savez(out, R=np.array(rows), **{f'E{w}': np.array(e, np.float32) for w, e in enumerate(marks)})
print(f'{len(mine)} pieces, {lost} lost, {len(rows)} fingerprints each way')
