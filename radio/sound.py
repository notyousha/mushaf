# The radio reel's sound: the four tapes exactly as recorded (level only), and small mechanical sounds made here, kept well under them. No music.
import os, subprocess as P, sys
import numpy as np
from scipy.io import wavfile
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR = 48000; LEN = float(sys.argv[1]) if len(sys.argv) > 1 else 41.2; END = 34.3; N = int(LEN*SR); TAU = 2*np.pi; rng = np.random.default_rng(7)
_, voice = wavfile.read('s/voice.wav'); v = np.zeros((N, 2)); k = min(N, len(voice)); v[:k] = voice[:k]
fx = np.zeros((N, 2)); db = lambda x: 10**(x/20)
def put(at, x, level, pan=0):
    """level: peak in dBFS"""
    i = int(at*SR); x = x/np.abs(x).max()*db(level); j = min(N, i+len(x)); x = x[:j-i]; fx[i:j, 0] += x*np.sqrt((1-pan)/2)*1.414; fx[i:j, 1] += x*np.sqrt((1+pan)/2)*1.414
def noise(d, lo, hi, seed=0):
    n = int(d*SR); X = np.fft.rfft(np.random.default_rng(seed).standard_normal(n)); f = np.fft.rfftfreq(n, 1/SR); X *= np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/(np.log(hi/lo)/2))**2); x = np.fft.irfft(X, n); return x/np.abs(x).max()
def hit(d, parts, seed=0, nl=0, lo=800, hi=5000):
    """a struck thing: a few ringing modes and a grain of noise; parts = (Hz, amount, decay s)"""
    t = np.arange(int(d*SR))/SR; x = sum(a*np.sin(TAU*f*t+i)*np.exp(-t/q) for i, (f, a, q) in enumerate(parts)); x += nl*noise(d, lo, hi, seed)*np.exp(-t/.008); return x*np.minimum(1, t/.0006)*np.minimum(1, (d-t)/.01)
def swell(d, lo, hi, peak=.5, seed=0): t = np.linspace(0, 1, int(d*SR)); e = np.where(t < peak, (t/peak)**1.8, ((1-t)/(1-peak))**1.6); return noise(d, lo, hi, seed)*e
click = lambda s: hit(.12, [(1900, .5, .012), (3300, .3, .008), (420, .6, .02)], s, 1.0)
tick = lambda s: hit(.06, [(2600, .5, .006), (4100, .3, .004)], s, .8, 1500, 7000)
paper = lambda s: swell(.22, 900, 6000, .16, s)
knock = lambda f, s: hit(.35, [(f, 1, .06), (f*2.3, .5, .035), (f*4.1, .25, .02)], s, .5, 300, 2500)
glass = lambda f, d=1.6: hit(d, [(f, 1, d*.28), (f*2.76, .32, d*.14), (f*5.4, .10, d*.07)])
swipe = lambda s: swell(.42, 500, 3500, .45, s)
# tuning, and only before he recites
put(.03, click(1), -13)
n = int(1.12*SR); t = np.arange(n)/SR; st = noise(1.12, 500, 5200, 2)*(.55+.45*np.abs(np.interp(t, np.linspace(0, 1.12, 14), rng.uniform(.1, 1, 14)))); f = np.interp(t, [0, .35, .6, .85, 1.12], [2100, 900, 1500, 500, 180]); st += .10*np.sin(TAU*np.cumsum(f)/SR); st *= np.minimum(1, t/.05)*np.clip((1.12-t)/.22, 0, 1)**1.5; put(.06, st, -17)
for i, a in enumerate((1.35, 1.52, 1.69, 1.86, 2.03, 2.2)): put(a, tick(10+i), -31)
put(3.38, click(20), -24); put(3.46, knock(190, 21), -25); put(4.75, swell(1.2, 250, 1500, .6, 22), -31)
for i in range(30): put(5.95+i/18, tick(30+i % 5), -38)                      # the projector
put(7.25, swell(1.0, 200, 1200, .55, 23), -33)
for i, a in enumerate((8.35, 8.95, 9.45)): put(a, paper(40+i), -27, (-.2, .25, -.25)[i])
for i, a in enumerate(np.linspace(10.72, 11.25, 7)): put(a, click(50+i), -30)
put(11.62, paper(60), -27, .1)
for i, a in enumerate(np.linspace(15.95, 16.95, 11)): put(a, click(70+i), -31)
put(16.05, paper(61), -28, -.1)
for i, (a, f) in enumerate(((18.95, 170), (19.2, 215), (19.42, 145), (19.62, 190), (19.85, 130))): put(a, knock(f, 80+i), -25, (-.3, .3, -.2, .25, 0)[i])
put(19.3, swell(1.3, 200, 1400, .5, 86), -31); put(20.75, glass(1318.5), -27); put(21.3, glass(1975.5, 1.2), -31, .2)
for i, a in enumerate((23.55, 26.8, 28.0, 29.0)): put(a, swipe(90+i), -31)
for i, a in enumerate(24.35+2.0*np.linspace(0, 1, 18)**.9): put(a, tick(100+i), -33)
put(29.9, swell(.9, 400, 2600, .5, 95), -30); put(31.0, hit(1.6, [(2217, 1, .4), (3520, .6, .3), (5274, .35, .2), (7040, .2, .12)]), -29); put(32.05, glass(1046.5), -28); put(33.75, swell(.55, 300, 2400, .8, 96), -29)
# the glass logo's own sound, then one quiet bell for the address
_, g = wavfile.read('../out/glass.wav'); g = g/32768*db(-3); i = int(END*SR); j = min(N, i+len(g)); fx[i:j] += g[:j-i]; put(38.45, glass(1760, 1.8), -22); put(38.6, glass(2637, 1.4), -27, .2)
m = v+fx; m[-int(.25*SR):] *= np.linspace(1, 0, int(.25*SR))[:, None]
FF = "C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"
def measure(x):
    wavfile.write('s/m.wav', SR, x.astype(np.float32)); r = P.run([FF, '-i', 's/m.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, errors='ignore').stderr.split('Summary:')[-1]
    return float(r.split('I:')[1].split('LUFS')[0]), float(r.split('Peak:')[1].split('dBFS')[0])
if __name__ == '__main__':
    L, Pk = measure(m); gain = min(-14-L, -1.3-Pk); m *= db(gain); L, Pk = measure(m); print('gain', round(gain, 2), 'dB; now', L, 'LUFS, peak', Pk)
    a, b = int(1.2*SR), int(34.0*SR); r = lambda x: 20*np.log10(np.sqrt((x**2).mean())); print('voice', round(r(v[a:b]), 1), 'dB; small sounds under it', round(r(fx[a:b]), 1), 'dB')
    os.replace('s/m.wav', 's/mix.wav')
