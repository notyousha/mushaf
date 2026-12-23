"""
Where one surah ends and the next begins when a riwayah runs them together without a pause or a basmalah.

A transcript's word times are too loose for that (half a second), so the known words either side of the join are
force-aligned to the sound, letter by letter, and the cut goes at the quietest point between the last letter of one
surah and the first of the next. Reads the surahs as the Worker serves them now; writes how many frames each cut has to
move. Runs in CI beside scripts/align/ctc.py: python join.py khalaf
"""
import json, subprocess, sys, time, urllib.request
import numpy as np, torch
from ctc import SR, emissions, load_model, normalise, viterbi

R = sys.argv[1]
URL = f'https://mushaf-audio.mushaftarteel.workers.dev/masrawi/{R}/%d.mp3'
FRAME, FT, SIDE = 261, 576 / 22050, 800  # 21 s either side
WORDS = 8  # with only four, a phrase that comes twice near a join could match in the wrong place
Q = json.load(open('quran-text.json', encoding='utf8'))
JOINS = json.load(open('joins.json'))[R]  # the surahs find.py heard no basmalah before
# These open with letters read by name, which the model was never taught: they are left as anything at all, and the cut
# follows the last letter of the surah before.
NAMED = {2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68}


def get(url, rng):
    for t in range(8):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Range': rng}), timeout=60).read()
        except Exception as e:
            err = e; time.sleep(3 * t + 2)
    raise err


proc, _ = load_model()
vocab = proc.tokenizer.get_vocab()
blank = vocab.get('[PAD]', vocab.get('<pad>', 0))
out = {}
for s in JOINS:
    before = ' '.join(Q[str(s - 1)]).split()[-WORDS:]
    after = ' '.join(Q[str(s)]).split()[0 if s == 9 else 4:]  # ayah 1 carries the basmalah in this file
    a = get(URL % (s - 1), f'bytes=-{SIDE * FRAME}'); b = get(URL % s, f'bytes=0-{SIDE * FRAME - 1}')
    pcm = subprocess.run(['ffmpeg', '-v', 'quiet', '-f', 'mp3', '-i', '-', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], input=a + b, stdout=subprocess.PIPE).stdout
    x = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
    lp, fs = emissions(torch.from_numpy(x.copy()))
    lp = lp.numpy()
    star = lp.shape[1]
    lp = np.concatenate([lp, np.zeros((len(lp), 1), np.float32)], 1)  # anything may be said before and after these words
    A = [vocab[c] for w in before for c in normalise(w, vocab)]
    B = [vocab[c] for w in (after[1:WORDS] if s in NAMED else after[:WORDS]) for c in normalise(w, vocab)]
    path = viterbi(lp, [star] + A + ([star] if s in NAMED else []) + B + [star], blank)
    prev, at = blank, []
    for f, t in enumerate(path):
        if t != blank and t != prev: at.append([f, f])
        elif t != blank: at[-1][1] = f
        prev = t
    end = at[len(A)][1]
    start = end + round(.45 / fs) if s in NAMED else at[len(A) + 1][0]
    score = float(np.mean([lp[f, path[f]] for f in range(at[1][0], end + 1)]))
    t0, t1 = end * fs, start * fs + .03
    hop = int(SR * .01); n = len(x) // hop
    e = np.convolve((x[:n * hop].reshape(n, hop) ** 2).mean(1), np.ones(3) / 3, 'same')
    i0, i1 = int(t0 / .01), max(int(t0 / .01) + 1, int(t1 / .01) + 1)
    cut = (i0 + int(np.argmin(e[i0:i1])) + .5) * .01
    here = len(a) // FRAME
    out[s] = dict(move=round(cut / FT) - here, gap=round(t1 - t0, 2), score=round(score, 2))
    print(s, out[s], flush=True)
json.dump(out, open(f'j-{R}.json', 'w'))
