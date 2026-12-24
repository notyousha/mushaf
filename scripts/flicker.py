"""Finds flashes in the films from flicker.mjs: a part of the screen that jumps in brightness and comes straight back."""
import glob, json, os, subprocess
import numpy as np
from PIL import Image

FPS, W, H, JUMP = 25, 96, 208, 0.09
lines = ['| Film | Action | Flashes | Worst jump | At |', '|---|---|---|---|---|']
for f in sorted(set(glob.glob('flicker/*.webm')) - set(glob.glob('flicker/marks-*.webm'))):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, 'u1').reshape(-1, H, W).astype('f4') / 255
    # 6 x 13 tiles of 16 px: big enough that moving points average out.
    g = v.reshape(len(v), 13, 16, 6, 16).mean((2, 4)).reshape(len(v), -1)
    marks = json.load(open(f[:-4] + 'json')) + [['end', 1e9]]
    for (what, a), (_, b) in zip(marks, marks[1:]):
        i, j = int(a * FPS), min(len(g), int(b * FPS))
        worst, at, n = 0, 0, 0
        for t in range(max(1, i), j - 1):
            best = 0
            for k in range(1, 6):
                if t + k >= j: break
                out, home = g[t] - g[t - 1], g[t + k] - g[t]
                back = np.where(np.sign(out) == -np.sign(home), np.minimum(abs(out), abs(home)), 0)
                # A flash is a sizeable patch, not one tile.
                best = max(best, np.sort(back)[-8])
            if best > JUMP: n += 1
            if best > worst: worst, at = best, t
        lines.append(f'| {os.path.basename(f)[:-5]} | {what} | {n} | {worst:.2f} | {at / FPS:.2f} s |')
        if worst > JUMP:
            s = v[max(0, at - 3):at + 6]
            Image.fromarray((np.concatenate(list(s), 1) * 255).astype('u1')).save(f"{f[:-5]}-{what.replace(' ', '_')}.png")
# Ink that drops out of a followed word and comes back within a fifth of a second, at full size.
for f in sorted(glob.glob('flicker/marks-*.webm')):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f'fps={FPS}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, 'u1').reshape(-1, 844, 390)[int(json.load(open(f[:-4] + 'json'))[0][1] * FPS):, 100:740]
    drops = []
    for t in range(1, len(v) - 5):
        ink = v[t - 1] < 185
        # The page scrolling moves everything: only a picture that is otherwise still counts.
        if (abs(v[t].astype('i2') - v[t - 1]) > 60).mean() > 0.01: continue
        back = (v[t + 1:t + 6] < 185).any(0)
        drops.append((int((ink & (v[t] > 225) & back).sum()), t))
    drops.sort(reverse=True)
    lines.append(f'| {os.path.basename(f)[:-5]} | ink dropped | {sum(n > 12 for n, _ in drops)} | {drops[0][0] if drops else 0} px | of {len(drops)} still frames |')
    for i, (n, t) in enumerate(drops[:2]):
        Image.fromarray(np.concatenate(list(v[t - 1:t + 3]), 1)).save(f'{f[:-5]}-{i}.png')
open('flicker/REPORT.md', 'w').write('\n'.join(lines))
print('\n'.join(lines))
