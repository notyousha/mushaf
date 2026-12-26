# The glass logo reel with the address in a glass pill at its end: python ending.py W OUT.mp4 CRF
import subprocess as P, sys, numpy as np
from PIL import Image
W, out, crf = int(sys.argv[1]), sys.argv[2], sys.argv[3]; H = W*16//9; N = 348      # 5.8 s at 60: the film, then a hold to read the address
FF = "C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"
u = Image.open('radio/a/url.png').convert('RGB'); u = u.resize((round(.62*W), round(u.height*.62*W/u.width)), Image.LANCZOS); u = np.asarray(u, np.float32); h, w = u.shape[:2]
p = P.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '60', '-i', '-', '-i', 'out/glass-end.wav', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-threads', '3', '-crf', crf, '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', out], stdin=P.PIPE)
for i in range(N):
    if i < 247: a = Image.open(f's/film/{i:04d}.png').convert('RGB'); a = a if a.width == W else a.resize((W, H), Image.LANCZOS); a = np.array(a); base = a
    else: a = base.copy()
    k = min(1, max(0, (i-195)/50)); k = k*k*(3-2*k)
    if k: y = round(H*.632-h/2+H*.012*(1-k)); x = (W-w)//2; a[y:y+h, x:x+w] = np.maximum(a[y:y+h, x:x+w], (u*k+.5).astype(np.uint8))
    p.stdin.write(a.tobytes())
p.stdin.close(); sys.exit(p.wait())
