import json, sys, time, urllib.request, os
from concurrent.futures import ThreadPoolExecutor
S = sys.argv[1]; M = json.load(open(S + '/masr.json')); O = S + '/w/heads.json'
H = json.load(open(O)) if os.path.exists(O) else {}
todo = []
for r in M:
    if r == 'warsh2': continue
    m = M[r]
    for f in m['files']:
        if f['name'].endswith('.mp3') and f"{r}/{f['name'][5:8]}" not in H:
            todo.append((r, f['name'], int(f['size']), m.get('d1') or m['server'], m['dir']))
print(len(todo), flush=True)
def one(j):
    r, n, size, srv, d = j
    for k in range(5):
        try:
            u = f'https://{srv}{d}/{n}' if k % 2 == 0 else f'https://archive.org/download/almasrawi-qiraat-{r}/{n}'
            b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-9'}), timeout=30).read()
            h = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]) if b[:3] == b'ID3' else 0
            return f'{r}/{n[5:8]}', h, size
        except Exception as e: time.sleep(2 * k + 1)
    return f'{r}/{n[5:8]}', None, size
t = time.time()
with ThreadPoolExecutor(20) as p:
    for i, (k, h, s) in enumerate(p.map(one, todo)):
        if h is not None: H[k] = [h, s]
        if i % 500 == 0: print(i, round(time.time() - t), flush=True); json.dump(H, open(O, 'w'))
json.dump(H, open(O, 'w')); bad = [k for k, (h, s) in H.items() if (s - 128 - h) % 261]
print('done', len(H), 'of', 19 * 604, 'not whole frames', len(bad), bad[:8])
