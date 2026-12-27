# The cine reel's sound: the three verses exactly as recorded (level only), and small sounds of glass made here, never under a verse. No music, no narrator.
import os, subprocess as P, numpy as np, sys
from scipy.io import wavfile
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, 'cine')
import voice as V
SR = 48000; LEN = V.LEN; N = int(LEN*SR); TAU = 2*np.pi; F0 = 60.9; db = lambda x: 10**(x/20)
v, _ = V.build(); v = v[:N].astype(np.float64); fx = np.zeros((N, 2))
def put(at, x, level, pan=0):
    i = int(at*SR); x = x/np.abs(x).max()*db(level); j = min(N, i+len(x)); x = x[:j-i]; fx[i:j, 0] += x*np.sqrt((1-pan)/2)*1.414; fx[i:j, 1] += x*np.sqrt((1+pan)/2)*1.414
def noise(d, lo, hi, seed=0):
    n = int(d*SR); X = np.fft.rfft(np.random.default_rng(seed).standard_normal(n)); f = np.fft.rfftfreq(n, 1/SR); X *= np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/(np.log(hi/lo)/2))**2); x = np.fft.irfft(X, n); return x/np.abs(x).max()
def hit(d, parts, seed=0, nl=0, lo=800, hi=5000):
    t = np.arange(int(d*SR))/SR; x = sum(a*np.sin(TAU*f*t+i)*np.exp(-t/q) for i, (f, a, q) in enumerate(parts)); x += nl*noise(d, lo, hi, seed)*np.exp(-t/.008); return x*np.minimum(1, t/.0006)*np.minimum(1, (d-t)/.01)
def swell(d, lo, hi, peak=.5, seed=0): t = np.linspace(0, 1, int(d*SR)); return noise(d, lo, hi, seed)*np.where(t < peak, (t/peak)**1.8, ((1-t)/(1-peak))**1.6)
glass = lambda f, d=1.6: hit(d, [(f, 1, d*.28), (f*2.76, .32, d*.14), (f*5.4, .10, d*.07)])
tap = lambda s: hit(.14, [(1500, .5, .014), (2700, .25, .009), (380, .7, .024)], s, .7)
# Makkah to Madinah, in the breath between the two sheikhs
put(13.42, swell(1.0, 350, 2600, .55, 1), -25); put(14.02, glass(1318.5, 1.1), -24, .25)
# the microphone settles into the button
put(35.15, swell(1.5, 500, 4200, .6, 3), -24); put(35.35, glass(880, 1.4), -25, -.1); put(36.88, tap(4), -15); put(36.9, glass(1174.7, 1.3), -20)
for i, a in enumerate(np.linspace(37.3, 39.5, 11)): put(a, glass((1567.98, 1760, 1975.5)[i % 3], .35), -33, (-1)**i*.25)
put(39.7, swell(.6, 300, 2200, .5, 5), -27); put(40.25, hit(.7, [(392, 1, .16), (466.2, .6, .13)], 6), -20); put(41.75, tap(7), -17); put(42.0, swell(1.3, 160, 900, .45, 8), -33); put(43.33, tap(9), -18)
put(48.85, swell(.6, 500, 3000, .4, 10), -25); put(50.1, swell(1.0, 250, 2400, .6, 11), -22); put(51.42, tap(12), -12); put(51.46, glass(1046.5, 1.6), -17); put(51.6, glass(1568, 1.4), -22, .2)
put(53.0, swell(1.2, 220, 1800, .6, 13), -21); put(54.7, swell(1.1, 180, 1200, .7, 14), -24); put(55.75, hit(.4, [(210, 1, .07), (480, .5, .04), (1250, .25, .02)], 15, .5, 300, 2500), -13); put(55.8, glass(784, 1.6), -22)
# gold and emerald come together, then the glass logo's own sound
put(57.9, swell(3.1, 180, 3800, .88, 16), -17); [put(58.3+i*.28, glass(f, 1.3), -27+i*.6, (-1)**i*.5) for i, f in enumerate((523.25, 659.26, 783.99, 1046.5, 1318.5, 1568, 1975.5, 2093))]
_, g = wavfile.read('out/glass-end.wav'); g = g.astype(np.float64)/32768 if g.dtype == np.int16 else g.astype(np.float64); g = g if g.ndim == 2 else np.stack([g, g], 1); i = int(F0*SR); j = min(N, i+len(g)); fx[i:j] += g[:j-i]*db(-3)
put(63.95, glass(1318.5, 1.8), -24, -.15); put(64.65, glass(1760, 1.8), -22, .15)
m = v+fx; k = int(.6*SR); m[-k:] *= np.linspace(1, 0, k)[:, None]
def meter(x):
    wavfile.write('s/cine/m.wav', SR, x.astype(np.float32)); r = P.run([V.FF, '-i', 's/cine/m.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, errors='ignore').stderr.split('Summary:')[-1]
    return float(r.split('I:')[1].split('LUFS')[0]), float(r.split('Peak:')[1].split('dBFS')[0])
L, K = meter(m); q = min(-14-L, -1.2-K); m *= db(q); print('gain', round(q, 2), 'dB; now', meter(m), 'LUFS, peak'); os.replace('s/cine/m.wav', 's/cine/mix.wav')
for a, b in ((.5, 13.1), (15.2, 34.9), (43.5, 48.7)): e = fx[int(a*SR):int(b*SR)]; print('small sounds under the verse at', a, round(20*np.log10(np.sqrt((e**2).mean())+1e-9), 1), 'dB')
