# The logo under Liquid Glass: a ball swells and squares into an icon, the rim drains, a second lens opens on the name.
# Times are in the reference's own 24ths of a second; sizes in pixels of a 1080-wide frame.  python glass_logo.py FROM TO STEP [SCALE]
import sys, os, numpy as np, cv2
from scipy.interpolate import PchipInterpolator as P
S = float(sys.argv[4]) if len(sys.argv) > 4 else 2; FPS = 60; END = 99; N = int(END/24*FPS)
W, H = int(1080*S), int(1920*S); RH = int(1160*S)      # only the middle band is ever lit
cx, cy = W/2, RH/2
def key(*k): x, y = zip(*k); f = P(x, y); return lambda t: float(f(min(max(t, x[0]), x[-1])))
half = key((3, 150), (4, 206), (5, 238), (7, 277), (9, 300), (12, 315), (16, 321), (24, 340), (28, 346), (31, 356), (34, 366))
corner = key((3, 1), (7, 1), (8, .82), (9, .66), (10.5, .52), (12, .47), (34, .45))
bend = key((3, .80), (5, .78), (7, .74), (9, .69), (12, .63), (16, .59), (20, .55), (24, .49), (28, .39), (30, .24), (32, .06), (33, 0))
size1 = key((3, 1.30), (5, 1.24), (7, 1.18), (9, 1.12), (12, 1.06), (16, 1.0), (24, .94), (28, .86), (31, .76), (32.5, .69), (34, .54), (35.4, .22), (35.8, .1))
body = key((3, 0), (4, .55), (5, 1), (27, 1), (30, .5), (33, .12), (35, 0))
half2 = key((35.2, 60), (36, 112), (39, 152), (41, 188), (43, 220), (47, 262), (50, 318), (52, 356), (56, 398), (60, 414), (72, 436))
bend2 = key((35.2, .9), (43, .74), (47, .60), (52, .46), (56, .37), (60, .29), (66, .20), (71, .10), (75, 0))
size2 = key((35.2, 1.75), (40, 1.55), (44, 1.28), (47, 1.04), (50, .955), (56, .965), (75, 1.0))
body2 = key((35.2, .3), (36, 1), (50, 1), (56, .45), (62, .12), (68, 0))
inner = key((35.2, .5), (38, .44), (42, .36), (44.5, .22), (46.5, 0))
side = key((3, 1), (6, .8), (10, .25), (14, 0))
ghost = key((4, 18), (7, 40), (12, 26), (16, 62), (24, 116), (29, 150)); ghostk = key((4, .75), (8, .8), (11, .3), (15, .85), (22, .45), (29, 0))

def art(path):
    a = cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(np.float32)/255; a = a[..., [2, 1, 0, 3]]; a[..., :3] = (a[..., :3]**2.2)*a[..., 3:]; return cv2.copyMakeBorder(a, 4, 4, 4, 4, cv2.BORDER_CONSTANT)
HERE = os.path.dirname(os.path.abspath(__file__)); ICON, NAME = art(HERE+'/a/mark.png'), art(HERE+'/a/name.png')
Y, X = np.mgrid[0:RH, 0:W].astype(np.float32); X = (X-cx+.5)/S; Y = (Y-cy+.5)/S
def look(im, x, y, w):
    """The picture w wide about the centre, read at x, y; a smaller copy first when it is shrunk, or it would shimmer."""
    k = im.shape[1]/(w*S)
    while k > 2: im = cv2.pyrDown(im); k /= 2
    f = im.shape[1]/w; return cv2.remap(im, x*f+im.shape[1]/2-.5, y*f+im.shape[0]/2-.5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
def sdf(a, r):
    r = r*a; qx, qy = np.abs(X)-a+r, np.abs(Y)-a+r; ox, oy = np.maximum(qx, 0), np.maximum(qy, 0); o = np.hypot(ox, oy)
    d = o+np.minimum(np.maximum(qx, qy), 0)-r
    # which way is out: at the corners along the arc, inside eased toward the middle so that no crease shows
    e = np.exp(-np.abs(qx-qy)/(a*.10)); fx = np.where(qx > qy, 1, 0)*(1-e)+e*.5
    nx = np.where(o > 1e-4, ox/np.maximum(o, 1e-4), fx); ny = np.where(o > 1e-4, oy/np.maximum(o, 1e-4), 1-fx)
    n = np.hypot(nx, ny)+1e-6; return d, np.sign(X)*nx/n, np.sign(Y)*ny/n
# nine colours of light, each bent by its own amount
WL = np.linspace(-1, 1, 9); RGB = np.stack([np.exp(-((WL+.62)/.42)**2), np.exp(-(WL/.42)**2), np.exp(-((WL-.62)/.42)**2)], 1); RGB /= RGB.sum(0)
line = lambda d, at, w: np.exp(-((d-at)/w)**2)
def lens(im, w, a, r, A, k, bezel, spread, core=0, off=(0, 0)):
    d, nx, ny = sdf(a, r); t = np.clip(1+d/(bezel*a), 0, 1); g = 1-np.sqrt(np.maximum(1-t*t, 0)); g = .30*t**3+.70*g; out = np.zeros((RH, W, 3), np.float32)
    for i, l in enumerate(WL):
        m = A*a*g*(1+spread*l); x, y = X-nx*m, Y-ny*m
        if core > .01:   # the ball's middle turns the whole picture small, as a drop does
            R = np.hypot(X, Y); c = core*a; q = np.clip(R/c, 0, 1); z = np.where(R < c, 1+(w*.62/c-1)*(1-q**2)**.5*(1+.05*l), 1); x, y = x*z, y*z
        s = look(im, (x+off[0]).astype(np.float32), (y+off[1]).astype(np.float32), w); out += s[..., :3]*RGB[i]
    inside = np.clip(.5-d*S, 0, 1)[..., None]; ang = np.arctan2(Y, X)
    hi = .35+.65*np.maximum(np.cos(ang+2.25), 0)**2+.55*np.maximum(np.cos(ang-.9), 0)**3
    rim = (.80*line(d, -1.6, 1.2)+.24*line(d, -8, 1.5)+.05*line(d, -20, 6)+.10*line(d, -30, 1.4))*hi
    if core > .01:
        R = np.hypot(X, Y)/a; rim = rim+(.35*line(R, core, .012)+.28*line(R, core*1.45, .02)+.22*line(R, .8, .02)+.16*line(R, .9, .015))*(.4+hi)
    veil = np.array([.0009, .0013, .0042], np.float32)*(1+2*t[..., None]**4)
    return (out+(rim[..., None]*np.array([.82, .92, 1.0], np.float32)*.55+veil)*k)*inside, d, nx
def frame(t):
    im = np.zeros((RH, W, 3), np.float32)
    if 3 <= t < 35.8:
        w = 480*size1(t); k = body(t); a = half(t)
        if k > .01:
            G, d, nx = lens(ICON, w, a, corner(t), bend(t), k, .95 if t < 7 else max(.62, .95-(t-7)*.05), .17, 0, (70*side(t), 46*side(t)))
            im += G*min(1, k*1.6) if t < 8 else G
            e = ghost(t); g = (line(d, e, 2.0)+.45*line(d, e*.72, 1.6)+.25*line(d, e*.3, 4))*np.abs(nx)**10*ghostk(t)*.30; im += g[..., None]*np.array([.72, .86, 1], np.float32)*(d > 0)[..., None]
        else: im += look(ICON, X, Y, w)[..., :3]
        if t >= 30: q = min(1, (t-30)/3); im = im*(1-q)+look(ICON, X, Y, w)[..., :3]*q
        if t < 5: im *= (t-3)/2
    if t >= 35.4:
        w = 700*size2(t); a = half2(t); q = min(1, max(0, (t-71)/4))
        G, d, nx = lens(NAME, w, a, 1, bend2(t), body2(t), .62 if t > 47 else .8, .20, inner(t)); im += G*(1-q)*min(1, (t-35.2)/.8)
        g = line(d, 26, 2.2)*np.abs(nx)**8*body2(t)*.22; im += (g*(d > 0))[..., None]*np.array([.72, .86, 1], np.float32)
        if q: im += look(NAME, X, Y, w)[..., :3]*q
    # light spills a little, blue as it goes
    small = cv2.resize(im, (W//8, RH//8), interpolation=cv2.INTER_AREA); b = sum(cv2.GaussianBlur(small, (0, 0), s*S/8)*k for s, k in ((10, .05), (34, .055), (90, .05)))
    return im+cv2.resize(b, (W, RH), interpolation=cv2.INTER_CUBIC)*np.array([.72, .86, 1.15], np.float32)
def picture(n):
    ts = [(n+o)/FPS*24 for o in ((0, .125, .25, .375) if n/FPS*24 < 60 else (0,))]; im = sum(frame(t) for t in ts)/len(ts)
    im = np.clip(im, 0, None); im = np.where(im > .8, .8+.2*np.tanh((im-.8)/.2), im); im = im**(1/2.2)*255
    im += np.random.default_rng(n).random(im.shape[:2])[..., None]-.5; full = np.zeros((H, W, 3), np.uint8); y = (H-RH)//2; full[y:y+RH] = np.clip(im+.5*(im > 1), 0, 255); return full
if __name__ == '__main__':
    os.makedirs('film', exist_ok=True)
    for n in range(int(sys.argv[1]), min(N, int(sys.argv[2])), int(sys.argv[3])): cv2.imwrite(f'film/{n:04d}.png', picture(n)[..., ::-1])
