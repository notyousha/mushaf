# The two verses, whole, cut at the breaths each side; level only, no effect. Writes s/cine/voice.wav, cine/words.json and cine/levels.json (the app's own measure).
import subprocess as P, sys, json, numpy as np
from scipy.io import wavfile
FF = "C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"; SR = 48000
def load(n, a, d): return np.frombuffer(P.run([FF, '-v', 'error', '-ss', str(a), '-t', str(d), '-i', f's/cine/h-{n}/{n}.flac', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
if __name__ == '__main__' and sys.argv[1:] == ['look']:
    for n, a, d in (('jaber', 217, 18), ('hudhaify', 281, 25)):
        x = load(n, a, d); h = SR//10; e = 20*np.log10(np.sqrt((x[:len(x)//h*h].reshape(-1, h*2)**2).mean(1))+1e-6); print(n)
        for i in range(0, len(e), 20): print(round(a+i/10, 1), ' '.join(f'{v:.0f}' for v in e[i:i+20]))
def lufs(x):
    wavfile.write('s/cine/t.wav', SR, x.astype(np.float32)); t = P.run([FF, '-i', 's/cine/t.wav', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True, errors='ignore').stderr; return float(t.split('I:')[-1].split('LUFS')[0])
CUT = [('jaber', 220.56, 233.24, .5), ('hudhaify', 284.13, 303.95, 15.2), ('113', 13.74, 18.98, 43.5)]; LEN = 67.4
def measure(x, fps=30, rate=16000, N=1024):
    """listen.ts measure(): loudness and 16 pitch bands, each against its own loud moments"""
    ed = [round(110*(4200/110)**(i/16)*N/rate) for i in range(17)]; w = .5-.5*np.cos(2*np.pi*np.arange(N)/N); F = int(len(x)/rate*fps); o = np.zeros((F, 17)); y = np.pad(x, (N, N)); db = lambda v: 20*np.log10(v+1e-6)
    for f in range(F):
        a = round(f*rate/fps)-N//2+N; q = np.abs(np.fft.rfft(y[a:a+N]*w))**2; s = 0
        for b in range(16):
            r = q[ed[b]:max(ed[b], ed[b+1]-1)+1]; s += r.sum(); o[f, 1+b] = db(np.sqrt(r.max()))
        o[f, 0] = db(np.sqrt(s))
    for c in range(17): loud = max(-20, np.sort(o[:, c])[int(F*.97)]); o[:, c] = np.clip((o[:, c]-loud+27)/27, 0, 1)**1.35
    return o
def build():
    out = np.zeros((int(LEN*SR), 2), np.float32); L = np.full((int(LEN*30), 17), -1.)
    for n, a, b, at in CUT:
        x = load(n, a, b-a); x *= 10**((-15.5-lufs(x))/20); f = int(.04*SR); r = np.linspace(0, 1, f)[:, None]; x[:f] *= r; g = int(.35*SR); x[-g:] *= np.linspace(1, 0, g)[:, None]
        i = int(at*SR); out[i:i+len(x)] += x; m = measure(np.interp(np.arange(int(len(x)/3))*3, np.arange(len(x)), x.mean(1))); k = round(at*30); L[k:k+len(m)] = m; print(n, 'from', at, 'to', round(at+len(x)/SR, 2), 'peak', round(float(abs(x).max()), 2))
    return out, L
if __name__ == '__main__' and sys.argv[1:] == []:
    o, L = build(); wavfile.write('s/cine/voice.wav', SR, o); json.dump([[round(float(v), 3) for v in r] for r in L], open('cine/levels.json', 'w'), separators=(',', ':'))
