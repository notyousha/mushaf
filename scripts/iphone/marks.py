"""Ink that drops out of the recited ayahs and comes back within a tenth of a second, in the film of the simulator."""
import collections, subprocess
import numpy as np
from PIL import Image
f = 'sim/marks.mp4'
w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], text=True).strip().split(',')[:2])
W, H = w // 2, h // 2
top, end = int(H * 0.14), int(H * 0.86)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'scale={W}:{H}', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE, bufsize=1 << 24)
q, n, still, drops, moved = collections.deque(maxlen=9), 0, 0, [], 0
while len(b := p.stdout.read(W * H)) == W * H:
    q.append(np.frombuffer(b, 'u1').reshape(H, W)[top:end]); n += 1
    if len(q) < 9: continue
    a, t, later = q[0], q[1], list(q)[2:]
    if (abs(t.astype('i2') - a) > 60).mean() > 0.01: moved += 1; continue
    still += 1
    hit = (a < 185) & (t > 222) & (np.min(later, 0) < 185)
    # One solid patch, not the thin edge of a letter: 3 x 3 all dropped.
    s = np.lib.stride_tricks.sliding_window_view(hit, (3, 3)).all((2, 3)).sum()
    if s: drops.append((int(s), n, np.concatenate([a, t, later[0], later[2]], 1)))
drops.sort(key=lambda x: -x[0])
print(f'MARKS {n} frames, {still} still, {moved} scrolling; ink dropped out in {len(drops)}', [(s, k) for s, k, _ in drops[:12]])
for i, (_, k, im) in enumerate(drops[:4]): Image.fromarray(im).save(f'sim/drop-{i}-{k}.png')
