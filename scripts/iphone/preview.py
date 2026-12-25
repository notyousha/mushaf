"""The App Store preview from the simulator's film: preview.py <dir with dark.mp4, light.mp4> en|ar out.mp4
886x1920, 30 a second, H.264 High 4.0, about 11 Mbit, AAC stereo 256k 48 kHz: what Apple's page asks."""
import os, subprocess, sys, tempfile
from PIL import Image
FF = 'ffmpeg'
src, lang, out = sys.argv[1:4]
W, H, FADE = 886, 1920, 0.3
F = os.getcwd() + '/src/v2/fonts/'
# clip, theme, seconds long, words before it. The sound is made for these lengths.
PLAN = [
    ('home', 'dark', 2.6, None),
    ('page', 'light', 2.0, ('Every page, as printed', 'كل صفحة كما طُبعت')),
    ('words', 'light', 2.6, None),
    ('recite', 'light', 4.2, ('Recite, and it follows', 'اتلُ فتتبعك الصفحة')),
    ('makkah', 'dark', 3.0, ('Makkah and Madinah', 'مكة والمدينة')),
    ('madinah', 'dark', 2.8, None),
    ('rings', 'dark', 3.2, ('Taraweeh, year by year', 'التراويح سنةً بعد سنة')),
    ('studio', 'dark', 2.4, None),
    ('player', 'dark', 2.6, ('No adverts. No account.', 'بلا إعلانات وبلا حساب')),
]
# Where each begins, in seconds of the film on a steady clock, chosen by eye: the simulator's recorder counts from the first
# thing that moves and keeps no still moments, so the script's own times do not hold.
AT = {
    'en': {'home': 15.6, 'page': 55.5, 'words': 62.7, 'recite': 77.0, 'makkah': 21.5, 'madinah': 28.1, 'rings': 41.7, 'studio': 33.4, 'player': 106.2},
    'ar': {'home': 15.0, 'page': 55.0, 'words': 57.9, 'recite': 73.5, 'makkah': 21.2, 'madinah': 27.2, 'rings': 40.4, 'studio': 33.0, 'player': 104.6},
}[lang]
CARD = 1.15


def card(text, path):
    # Drawn by the browser: it joins the Arabic letters and has the app's own fonts.
    ar = lang == 'ar'
    html = path[:-3] + 'html'
    open(html, 'w', encoding='utf8').write(f"""<!doctype html><meta charset=utf8><style>
@font-face{{font-family:A;src:url('file://{F}{'cairo-arabic' if ar else 'figtree-latin'}.woff2');font-weight:200 1000}}
body{{margin:0;height:100vh;display:grid;place-items:center;background:radial-gradient(90% 50% at 50% 50%,#2a2010,#0b0c10);color:#f1e3c0;font:700 92px/1.28 A;text-align:center;direction:{'rtl' if ar else 'ltr'};text-wrap:balance}}p{{margin:0;width:700px}}</style><p>{text}</p>""")
    subprocess.run(['google-chrome', '--no-sandbox', '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--user-data-dir={tmp}/chrome', f'--window-size={W},{H}', '--virtual-time-budget=1500', f'--screenshot={path}', 'file://' + html], check=True, capture_output=True, timeout=60)
    assert Image.open(path).size == (W, H), Image.open(path).size


tmp, args, lens, cards, names = tempfile.mkdtemp(), [], [], [], []
# A scene filmed again on its own lies beside them under its own name.
again = [n for n in AT if os.path.exists(f'{src}/{n}.mp4')]
for t in ['dark', 'light', *again]:
    subprocess.run([FF, '-v', 'error', '-y', '-i', f'{src}/{t}.mp4', '-an', '-vf', f'fps=30:start_time=0,scale={W}:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', f'{tmp}/{t}.mp4'], check=True)
for name, theme, long, words in PLAN:
    if words:
        p = f'{tmp}/{name}.png'; card(words[lang == 'ar'], p)
        args += ['-loop', '1', '-framerate', '30', '-t', str(CARD), '-i', p]; cards.append(len(lens)); lens.append(CARD); names.append('title')
    args += ['-ss', str(AT[name]), '-t', str(long), '-i', f'{tmp}/{name if name in again else theme}.mp4']; lens.append(long); names.append(name)
g = [f'[{i}:v]setpts=PTS-STARTPTS,fps=30,tpad=stop_mode=clone:stop_duration=1,trim=duration={lens[i]},scale={W}:-2:flags=lanczos,crop={W}:{H},setsar=1,format=yuv420p,fps=30,settb=1/30[c{i}]' for i in range(len(lens))]
last, at, cues = 'c0', 0, [0]
for i in range(1, len(lens)):
    at += lens[i - 1] - FADE
    # Nothing is ever drawn over the Quran's words, not even in passing: a title goes out before the page comes, and a page slides.
    # In Arabic both shots are of the same still page: a fade between them does not show.
    how = 'fadeblack' if i in cards or i - 1 in cards else ('fade' if lang == 'ar' else 'slideleft') if names[i] == 'words' else 'fade'
    g.append(f'[{last}][c{i}]xfade=transition={how}:duration={FADE}:offset={at:.3f}[x{i}]'); last = f'x{i}'; cues.append(at)
total = at + lens[-1]
assert 15 <= total <= 29.9, total
g.append(f'[{len(lens)}:a]volume=5dB,alimiter=limit=0.84:level=disabled:attack=2:release=80,afade=t=out:st={total - 1:.3f}:d=1,aresample=48000[a]')
print(round(total, 2), 's')
score = 'scripts/iphone/preview.m4a'  # made for exactly these cuts: air at each change, struck glass as words come
subprocess.run([FF, '-v', 'error', '-y', *args, '-i', score, '-filter_complex', ';'.join(g), '-map', f'[{last}]', '-map', '[a]', '-r', '30', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'slow',
                '-profile:v', 'high', '-level', '4.0', '-b:v', '11M', '-maxrate', '12M', '-bufsize', '20M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-c:a', 'aac', '-b:a', '256k', '-ac', '2', '-ar', '48000', '-t', f'{total:.3f}', '-movflags', '+faststart', out], check=True)
