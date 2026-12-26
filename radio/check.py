# Every final frame against its neighbours: missing, wrong size, a wall or light that drops out, a jump, a repeat. python check.py
import os, numpy as np
from PIL import Image
D = 's/f/'; C = 's/small.npz'; z = dict(np.load(C)) if os.path.exists(C) else {}
for f in sorted(os.listdir(D)):
    if f[:4] in z: continue
    im = Image.open(D+f); assert im.size == (1440, 2560), (f, im.size); z[f[:4]] = np.asarray(im.convert('RGB').resize((90, 160), Image.BOX), np.float32)
np.savez(C, **z); K = sorted(z); have = [int(k) for k in K]; miss = [n for n in range(1029) if n not in set(have)]; print(len(K), 'frames; missing', len(miss), miss[:12])
CUT = {99, 177, 246, 318, 510, 672, 909}      # where one scene meets the next
d = {n: float(np.abs(z['%04d' % n]-z['%04d' % (n-1)]).mean()) for n in have if n-1 in set(have)}
edge = lambda n: float(np.concatenate([z['%04d' % n][:6].ravel(), z['%04d' % n][-6:].ravel()]).mean())
for n in d:
    near = [d[m] for m in range(n-3, n+4) if m != n and m in d]; med = np.median(near) if near else d[n]
    if d[n] > 2.5*med+1.5 and not any(abs(n-c) <= 1 for c in CUT): print('jump', n, round(n/30, 2), 's', round(d[n], 2), 'near', round(float(med), 2))
    if d[n] < .003: print('repeat', n)
    if n-1 in d or True:
        a, b = edge(n), edge(n-1)
        if a < .5*b and b > 8 and not any(abs(n-c) <= 1 for c in CUT): print('dark edge', n, round(b, 1), '->', round(a, 1))
print('at the scene changes:', {c: round(d[c], 1) for c in CUT if c in d})
