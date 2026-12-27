# python cine/join.py DIR tail   lays the glass logo's own film into the last parts;   python cine/join.py DIR film OUT.mp4 [height] [crf]   joins all and adds the sound
import subprocess as P, sys, glob, os, numpy as np
from PIL import Image
FF = "C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"; W, H = 1440, 2560; D = sys.argv[1]; F0 = 3654; A = 3600
C = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']
if sys.argv[2] == 'tail':
    k = int(sys.argv[3]); src = f'{D}/{k:05d}.mp4'  # one part a call, so parts can run side by side
    r = P.Popen([FF, '-v', 'error', '-i', src, '-vf', 'scale=in_color_matrix=bt709', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=P.PIPE)
    w = P.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '2', '-crf', '8', '-pix_fmt', 'yuv444p', *C, f'{D}/{k:05d}-g.mp4'], stdin=P.PIPE)
    i = k; last = None
    while True:
        b = r.stdout.read(W*H*3)
        if len(b) < W*H*3: break
        n = i-F0
        if n >= 0:
            if n <= 246 or last is None: last = np.asarray(Image.open(f's/film/{min(246, n):04d}.png').convert('RGB').resize((W, H), Image.LANCZOS))
            b = np.maximum(np.frombuffer(b, np.uint8).reshape(H, W, 3), last).tobytes()
        w.stdin.write(b); i += 1
    w.stdin.close(); w.wait(); print(k, i-k, 'frames')
else:
    out = sys.argv[3]; h = int(sys.argv[4]) if len(sys.argv) > 4 else H; crf = sys.argv[5] if len(sys.argv) > 5 else '15'
    f = [f'{D}/{k:05d}-g.mp4' if k >= A else f'{D}/{k:05d}.mp4' for k in range(0, 4140, 180)]; miss = [x for x in f if not os.path.exists(x)]; assert not miss, miss
    open(f'{D}/list.txt', 'w').write(''.join(f"file '{os.path.abspath(x).replace(os.sep, '/')}'\n" for x in f))
    sys.exit(P.run([FF, '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{D}/list.txt', '-i', 's/cine/mix.wav', '-vf', f'scale=-2:{h}:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'fast' if h < H else 'medium', '-threads', '3', '-crf', crf, '-maxrate', '45M', '-bufsize', '60M', '-pix_fmt', 'yuv420p', *C, '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', out]).returncode)
