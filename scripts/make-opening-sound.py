"""The opening's sound (public/opening.mp3), made from nothing but sine waves and filtered noise: no sample, no licence.

    python scripts/make-opening-sound.py <ffmpeg>

A short cut of the logo film's sound. Its beats are those of src/v2/opening.css: a breath as the book opens, a soft deep
landing with a wide chord at HIT, a glide as the book settles into the name, and one last glass touch. Needs numpy, scipy.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

SR, DUR, HIT, DOCK = 44100, 3.4, 0.80, 1.15
N = int(SR * DUR)
rng = np.random.default_rng(4)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
at = lambda d: np.arange(int(d * SR)) / SR
note = lambda k: 73.416 * 2 ** (k / 12)


def add(x, t, g, pan=0.0, w=0.3):
    i = int(t * SR)
    x = x[: N - i]
    if x.ndim == 1:
        p = np.linspace(*pan, len(x)) if isinstance(pan, tuple) else np.full(len(x), pan)
        x = np.c_[x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)] * 1.3
    dry[i : i + len(x)] += x * g
    wet[i : i + len(x)] += x * g * w


def air(d, f0, f1, peak):
    """A silky band of air gliding from f0 to f1."""
    n, B, q = int(d * SR), 4096, 0.38
    x, o, w = rng.standard_normal(n + 2 * B), np.zeros(n + 2 * B), np.hanning(B)
    F = np.maximum(np.fft.rfftfreq(B, 1 / SR), 20)
    for i in range(0, n, B // 4):
        f = f0 * (f1 / f0) ** (i / n)
        o[i : i + B] += np.fft.irfft(np.fft.rfft(x[i : i + B] * w) * np.exp(-((np.log2(F / f) / q) ** 2))) * w
    o = o[:n] / np.sqrt((o[:n] ** 2).mean())
    k = np.linspace(0, 1, n)
    return o * np.sin(np.pi / 2 * np.clip(k / peak, 0, 1)) ** 2 * np.sin(np.pi / 2 * np.clip((1 - k) / (1 - peak), 0, 1)) ** 2


def hum(notes, env, bright):
    """A warm voice-like tone: a few detuned voices a note, their harmonics shaped as by a mouth."""
    n, t = len(env), np.arange(len(env)) / SR
    o = np.zeros((n, 2))
    for k, g in notes:
        f = note(k)
        for v in range(4):
            ph = 2 * np.pi * f * 2 ** (rng.uniform(-7, 7) / 1200) * t + rng.random() * 6
            s = 0
            for h in range(1, 13):
                fh = f * h
                if fh > 4200:
                    break
                a = np.exp(-(((fh - 430) / 330) ** 2)) + (0.1 + 0.55 * bright) * np.exp(-(((fh - 900) / 420) ** 2)) + 0.25 * (h == 1)
                s = s + a / h**0.35 * np.sin(h * ph)
            p = (v / 3 * 2 - 1) * 0.8
            o += np.c_[s * np.cos((p + 1) * np.pi / 4), s * np.sin((p + 1) * np.pi / 4)] * g
    return o * env[:, None] / (len(notes) * 1.5)


def glass(d, k, dec):
    t = at(d)
    return sum(a * np.sin(2 * np.pi * note(k) * q * t) * np.exp(-t * dec * (1 + 0.7 * i)) for i, (a, q) in enumerate(((1, 1), (0.35, 2), (0.16, 3.01)))) * np.sin(np.pi / 2 * np.clip(t / 0.012, 0, 1))


u = at(HIT + 0.08)
add(hum([(0, 1), (7, 0.8), (12, 0.7)], np.interp(u, [0, HIT * 0.9, HIT + 0.08], [0, 1, 0]) ** 1.4, u / HIT), 0, 0.17, 0.0, 0.5)
add(air(HIT + 0.15, 420, 1900, 0.8), 0, 0.045, (-0.5, 0.3), 0.6)
u = at(2.2)
add(np.sin(2 * np.pi * (46 * u + 28 * (1 - np.exp(-u * 13)) / 13)) * np.exp(-u * 2.6) * np.sin(np.pi / 2 * np.clip(u / 0.008, 0, 1)), HIT, 0.4, 0.0, 0.1)
# Small speakers cannot sound the one above: this is the part of the landing a phone plays.
add(np.sin(2 * np.pi * (147 * u + 40 * (1 - np.exp(-u * 20)) / 20)) * np.exp(-u * 5) * np.clip(u / 0.005, 0, 1), HIT, 0.16, 0.0, 0.3)
u = at(2.5)
add(hum([(0, 0.7), (7, 0.8), (12, 0.8), (16, 0.6), (19, 0.6), (26, 0.35)], np.interp(u, [0, 0.09, 0.7, 2.5], [0, 1, 0.6, 0]), np.interp(u, [0, 0.3, 2.5], [1, 0.8, 0.1])), HIT, 0.25, 0.0, 0.7)
for k, p, g in ((36, -0.4, 0.05), (43, 0.4, 0.04), (50, 0.0, 0.024)):
    add(glass(2.4, k, 1.9), HIT, g, p, 1)
add(air(0.8, 1500, 520, 0.4), DOCK - 0.05, 0.022, (0.3, -0.3), 0.5)
for i, (k, p) in enumerate(((36, -0.4), (43, 0.4), (48, 0.0))):
    add(glass(1.6, k, 3), DOCK + 0.35 + i * 0.09, 0.022, p, 1)

L = int(2 * SR)
k = np.arange(L) / SR
ir = rng.standard_normal((L, 2)) * np.exp(-k * 2.8)[:, None] * np.clip(k / 0.03, 0, 1)[:, None]
ir = sosfilt(butter(1, [180, 4800], 'band', fs=SR, output='sos'), ir, axis=0)
ir /= np.sqrt((ir**2).sum(0))
m = dry + np.c_[fftconvolve(wet[:, 0], ir[:, 0])[:N], fftconvolve(wet[:, 1], ir[:, 1])[:N]] * 0.7
m = sosfiltfilt(butter(2, 28, 'high', fs=SR, output='sos'), m, axis=0)
m *= np.sin(np.pi / 2 * np.clip((DUR - np.arange(N) / SR) / 1.0, 0, 1))[:, None] ** 1.5
m = np.tanh(m / np.abs(m).max() * 1.3)
m *= 0.5 / np.abs(m).max()  # soft: it comes unasked
out = Path(__file__).resolve().parent.parent / 'public' / 'opening.mp3'
subprocess.run([sys.argv[1], '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', str(out)],
               input=(m * 32767).astype('<i2').tobytes(), check=True)
print(out.stat().st_size, 'bytes; level each 0.2 s:', ' '.join('%.0f' % (20 * np.log10(np.sqrt((m[int(i * 0.2 * SR) : int((i + 1) * 0.2 * SR)] ** 2).mean()) + 1e-6)) for i in range(int(DUR / 0.2))))
