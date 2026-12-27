# Finds an ayah in a long recording and writes its words with times: python hear.py NAME URL SHARE
import subprocess as P, sys
from faster_whisper import WhisperModel
n, url, share = sys.argv[1], sys.argv[2], float(sys.argv[3])
P.run(['curl', '-sL', '-A', 'Mozilla/5.0', '-o', n+'.mp3', url], check=True)
d = float(P.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', n+'.mp3'], capture_output=True, text=True).stdout); a = max(0, d*share-200)
P.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-t', '400', '-i', n+'.mp3', '-ac', '2', '-ar', '48000', f'out/{n}.flac'], check=True)
W = WhisperModel('small', compute_type='int8', cpu_threads=4); s, _ = W.transcribe(f'out/{n}.flac', language='ar', beam_size=1, word_timestamps=True, condition_on_previous_text=False)
with open(f'out/{n}.txt', 'w') as f:
    print('length', d, 'window from', a, file=f)
    for g in s: print(' '.join(f'{w.word.strip()}[{w.start:.1f}-{w.end:.1f}]' for w in g.words), file=f, flush=True)
