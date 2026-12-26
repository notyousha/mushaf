# The finished reel's pictures: the 3D film, its words, the vintage grade that clears as the radio becomes the app, the glass logo, the address.
# python join.py OUT.mp4 W FRAMES_DIR PRESET   (frames NNNN.png at 30 fps; missing ones repeat, so a draft can be joined too)
import glob, os, subprocess as P, sys
import numpy as np
from PIL import Image, ImageFilter
os.chdir(os.path.dirname(os.path.abspath(__file__)))
out, W, D, preset = sys.argv[1], int(sys.argv[2]), sys.argv[3], (sys.argv[4:] or ['slow'])[0]; H = W*16//9; FPS = 30; END = 34.3; LEN = 41.2; NF = int(LEN*FPS)
A, B = (int(float(x)*FPS) for x in sys.argv[5].split('-')) if len(sys.argv) > 5 else (0, NF)
F = {int(os.path.basename(f)[:4]): f for f in glob.glob(D+'/**/*.png', recursive=True)}; K = sorted(F); LF = max(K)
S = lambda t, a, b: (lambda x: x*x*(3-2*x))(min(1, max(0, (t-a)/(b-a))))
def crop(n, box=None):
    im = Image.open(f'a/w-{n}.png').convert('RGBA'); b = im.getbbox(); return im.crop(b)
def fit(im, w): return im.resize((round(w*W), round(im.height*w*W/im.width)), Image.LANCZOS)
def year(n):
    """only the line with the year: his name is already printed under his picture"""
    im = Image.open(f'a/w-{n}.png').convert('RGBA').crop((0, 2066, 1440, 2560)); a = np.array(im); a[:16, :, 3] = (a[:16, :, 3]*np.linspace(0, 1, 16)[:, None]).astype(np.uint8); im = Image.fromarray(a); return im.crop(im.getbbox())     # below the last mark of the Arabic line
# word, width (of the frame), centre height, in, out
CUES = [(crop('hook'), .82, .185, -.5, 3.0), (crop('v-jaber'), .70, .19, 3.9, 5.1), (year('v-ayyub'), .62, .145, 11.9, 15.3), (crop('v-sudais'), .69, .165, 17.9, 19.45),
        (crop('now'), .74, .17, 21.0, 23.3), (crop('decades'), .80, .175, 23.8, 26.4), (crop('v-shuraim'), .69, .18, 26.8, 29.8), (crop('free'), .72, .25, 32.35, 33.75), (crop('soon'), .76, .728, 37.75, 99)]
CUES = [(fit(i, w), y, a, b) for i, w, y, a, b in CUES]
url = Image.open('a/url.png').convert('RGB'); url = fit(url, .62); URLY = .628
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); vig = 1-.34*np.clip(((xx/W-.5)**2*1.5+(yy/H-.5)**2*1.25)*2.2-.12, 0, 1)[..., None]; top = np.clip(1-(yy/H-.30)/.16, 0, 1)[..., None]
rng = np.random.default_rng(3); GR = [np.asarray(Image.fromarray((np.clip(rng.standard_normal((H//2, W//2))*36+128, 0, 255)).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32)[..., None]/255-.5 for _ in range(6)]
def film(n):
    f = F.get(n) or F[max([k for k in K if k <= n] or [K[0]])]; im = Image.open(f).convert('RGB'); return np.asarray(im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS), np.float32)/255
def logo(n): return np.asarray(Image.open(f'../s/film/{min(246, max(0, n)):04d}.png').convert('RGB').resize((W, H), Image.LANCZOS), np.float32)/255
def frame(i):
    t = i/FPS
    if t < END+.2:
        x = film(min(i, LF)); old = 1-S(t, 17.4, 21.2)     # the old look, until the radio becomes the app
        if old > 0:
            l = x@np.array([.2126, .7152, .0722], np.float32); sep = l[..., None]*np.array([1.10, .93, .72], np.float32); y = x*(1-.24*old)+sep*.24*old; y = y*(1-.05*old)+.035*old*np.array([1, .72, .5], np.float32)
            j = 1+.012*old*np.sin(i*2.1)*np.sin(i*.73); x = y*j+GR[i*5 % 6][:, ::(-1 if i % 2 else 1)]*.085*old
        x = x*(1-(1-vig)*(.45+.55*old)); hk = S(-t, -3.1, -2.6)
        if hk > 0: x = x*(1-.50*hk*top)
    else: x = 0
    if t >= END-.1: k = S(t, END-.1, END+.2); x = x*(1-k)+logo(round((t-END)*60))*k
    im = np.clip(x, 0, 1)
    k = S(t, 37.35, 38.2)
    if k > 0:     # black behind it already, so the lighter of the two is the glass alone
        u = np.asarray(url, np.float32)/255*k; h, w = u.shape[:2]; y0 = round(H*URLY-h/2+H*.012*(1-k)); x0 = (W-w)//2; im = im.copy(); im[y0:y0+h, x0:x0+w] = np.maximum(im[y0:y0+h, x0:x0+w], u)
    for o, cy, a, b in CUES:
        k = S(t, a, a+.45)*(1-S(t, b, b+.35))
        if k <= 0: continue
        q = np.asarray(o, np.float32)/255; h, w = q.shape[:2]; y0 = round(H*cy-h/2+H*.008*(1-S(t, a, a+.6))); x0 = (W-w)//2; al = q[..., 3:]*k; im = im.copy(); im[y0:y0+h, x0:x0+w] = im[y0:y0+h, x0:x0+w]*(1-al)+q[..., :3]*al
    e = S(t, LEN-.3, LEN-.02); im = im*(1-e)
    return (np.clip(im+(rng.random((H, W, 1), np.float32)-.5)/255, 0, 1)*255+.5).astype(np.uint8)
if __name__ == '__main__':
    FF = "C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"
    p = P.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', preset, '-crf', '13', '-threads', '4', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-g', '30', out], stdin=P.PIPE)
    for i in range(A, B): p.stdin.write(frame(i).tobytes())
    p.stdin.close(); sys.exit(p.wait())
