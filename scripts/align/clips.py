"""
Are the words said where the timings say they are? A second listener, which is not the aligner, hears each surah in clips.

    python scripts/align/clips.py <id> <shard>/<of> [surahs] [late seconds]     writes clips/<id>-<surah>.json
    python scripts/align/clips.py all <shard>/<of> <surahs, as id:surah, or byAyah> <late> <folder of timings> [other]     the same of many recordings, by other times than those in data
    python -I scripts/align/clips.py accept <folder of the outputs>             takes what passed out of `byAyah`

Every surah is cut at its own word times into clips of about five seconds, end to end, and each clip is written down by
a Whisper model trained on recitation (tarteel-ai/whisper-base-ar-quran, Apache 2.0). A clip is right when what was
heard fits its own words at least as well as the same words with one more or one fewer at either end. The check by ear
(check-times-by-ear.py) hears only loudness at the ayahs' starts, and cannot tell where ayahs are short or run on.
`late` moves every time by that much: the control, which has to fail. What is heard is compared, never shown or kept.
"""
import glob
import json
import os
import re
import sys
import tempfile
import time
import urllib.request
from difflib import SequenceMatcher

SECONDS = 5.0
FOLD = str.maketrans({**dict.fromkeys('أإآٱاءٰ', ''), 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي'})


def letters(s):
    return re.sub('[^ء-ي]', '', s.translate(FOLD))


def cut(times, least=3):
    """[from word, to word) end to end, each at least `SECONDS` long and `least` words; what is left joins the last."""
    out, i = [], 0
    for j in range(1, len(times)):
        if times[j] - times[i] >= SECONDS * 1000 and j - i >= least:
            out.append([i, j])
            i = j
    if out and (len(times) - i < least or times[-1] - times[i] < 1500):
        out[-1][1] = len(times)
    else:
        out.append([i, len(times)])
    return out


def clips_of(times, other=False):
    """A surah cut as above. One too short for four clips is cut a second time, half a clip further on. `other`: cut there
    alone, for a hearing that shares no clip with the first."""
    first = cut(times)
    m = max(1, first[0][1] // 2)
    if other:
        return [[i + m, j + m] for i, j in cut(times[m:])]
    if len(first) >= 4:
        return first
    return first + [x for x in ([i + m, j + m] for i, j in cut(times[m:])) if x not in first]


def like(a, b):
    return SequenceMatcher(None, a, b, autojunk=False).ratio() if a or b else 1.0


def judge(said, words, i, j):
    """(fit of its own words, fit of the best with an end moved, which move)."""
    own = like(said, ''.join(words[i:j]))
    best, move = own, (0, 0)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            if (di or dj) and i + di >= 0 and j + dj <= len(words) and i + di < j + dj:
                r = like(said, ''.join(words[i + di:j + dj]))
                if r > best + 1e-9:
                    best, move = r, (di, dj)
    return round(own, 3), round(best, 3), move


def right(c):
    """A clip of a judge's answer: its own words, or so near them that the difference is a letter."""
    return c[2] >= 0.5 and c[3] - c[2] <= 0.03


def passes(clips):
    """Three clips in four right, and never four wrong in a row. Measured on 1 Jan 2027: of Fares Abbad's and As-Sudais's
    surahs, known to fit, 88% and 86% of clips were right and 25 of 28 surahs pass; with every time half a second late
    26 to 40%, and not one of 50 surahs. A surah so short that it was cut twice has to be right in every clip: by three in
    four, 37 of 48 known ones pass but 4 of them half a second late do too; by all, 29 and none."""
    bad = ''.join('.' if right(c) else 'x' for c in clips)
    if any(0 < b[0] < a[1] for a, b in zip(clips, clips[1:])):
        return len(bad) >= 4 and 'x' not in bad
    return len(bad) >= 4 and bad.count('.') >= len(bad) * 0.75 and 'xxxx' not in bad


def url_of(rid, surah):
    from words import file_of

    cat = json.load(open('data/catalog.json', encoding='utf8'))['reciters']
    for r in cat:
        if r['id'] == rid:
            return next((s['url'] for s in r['surahs'] if s['surah'] == surah), None)
    place, year = rid.split('-')
    return f'https://mushaf-audio.mushaftarteel.workers.dev/{place}/{year}/{file_of(rid, surah)}.mp3'


def listener(window=10):
    """Writes down clips of up to `window` seconds. Whisper takes in thirty seconds whatever it is given; its encoder is
    cut to the window here, which is most of the work saved."""
    import torch
    from transformers import WhisperForConditionalGeneration, WhisperProcessor

    name = 'tarteel-ai/whisper-base-ar-quran'
    proc, model = WhisperProcessor.from_pretrained(name), WhisperForConditionalGeneration.from_pretrained(name).eval()
    enc, n = model.model.encoder, window * 50
    enc.embed_positions = torch.nn.Embedding.from_pretrained(enc.embed_positions.weight[:n].clone())
    enc.config.max_source_positions = enc.max_source_positions = n
    model = torch.ao.quantization.quantize_dynamic(model, {torch.nn.Linear}, dtype=torch.qint8)

    @torch.inference_mode()
    def hear(clips):
        out = []
        for k in range(0, len(clips), 8):
            x = proc.feature_extractor([c[:window * 16000] for c in clips[k:k + 8]], sampling_rate=16000, return_tensors='pt').input_features[:, :, :n * 2]
            ids = model.generate(x, max_new_tokens=100, num_beams=1, do_sample=False)
            out += proc.tokenizer.batch_decode(ids, skip_special_tokens=True)
        return out

    return hear


def main():
    from build import whole
    from ctc import read_audio
    from words import words_of

    rid, (k, of) = sys.argv[1], map(int, sys.argv[2].split('/'))
    late = float(sys.argv[4]) if len(sys.argv) > 4 else 0
    folder = sys.argv[5] if len(sys.argv) > 5 else 'data'
    T = {os.path.basename(f)[8:-5]: json.load(open(f, encoding='utf8')) for f in glob.glob(f'{folder}/timings-{"*" if rid == "all" else rid}.json')}
    asked = sys.argv[3] if len(sys.argv) > 3 else 'byAyah'
    if asked == 'byAyah':
        todo = [(r, s) for r in sorted(T) for s in T[r].get('byAyah', [])]
    else:
        todo = [(r or rid, int(s)) for r, _, s in (x.rpartition(':') for x in asked.split(','))]
    size = {(r, s): T[r]['surahs'][str(s)][-1][1][-1] for r, s in todo if r in T and str(s) in T[r]['surahs']}
    # The longest first, each to whichever part has least.
    parts = [[0, []] for _ in range(of)]
    for s in sorted(size, key=lambda s: -size[s]):
        p = min(parts, key=lambda p: p[0])
        p[0] += size[s]
        p[1].append(s)
    texts = {}
    hear = listener()
    os.makedirs('clips', exist_ok=True)
    for rid, s in parts[k][1]:
        began = time.time()
        try:
            if rid not in texts:
                texts[rid] = words_of(rid)
            rows, words = T[rid]['surahs'][str(s)], texts[rid]
            flat = [(at, letters(w)) for a, ats in rows for at, w in zip(ats, words[s][a], strict=True)]
            with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f:
                f.write(urllib.request.urlopen(urllib.request.Request(url_of(rid, s), headers={'User-Agent': 'curl/8'}), timeout=300).read())
            x = read_audio(whole(f.name))
            os.unlink(f.name)
            os.unlink(f.name + '.wav')
            at = [a for a, _ in flat]
            spans = clips_of(at, 'other' in sys.argv[6:])
            ends = [at[j] if j < len(at) else min(at[j - 1] + 6000, len(x) / 16) for _, j in spans]
            pick = [x[int((at[i] + late * 1000) * 16):int((min(e, at[j - 1] + 8000) + late * 1000) * 16)].numpy() for (i, j), e in zip(spans, ends)]
            pick = [p if len(p) > 1600 else None for p in pick]
            heard = iter(hear([p for p in pick if p is not None]))
            clips = []
            for (i, j), p in zip(spans, pick):
                own, best, move = judge(letters(next(heard)) if p is not None else '', [w for _, w in flat], i, j)
                clips.append([i, j, own, best, move])
            bad = ''.join('.' if right(c) else 'x' for c in clips)
            json.dump({'id': rid, 'surah': s, 'late': late, 'clips': clips}, open(f'clips/{rid}-{s}.json', 'w'))
            secs = time.time() - began
            fit = sorted(c[2] for c in clips)[len(clips) // 2]
            print(f"CLIPS {rid} {s} late {late} {'PASS' if passes(clips) else 'no'} {bad.count('.')}/{len(bad)} middle fit {fit} in {secs:.0f} s {bad[:120]}", flush=True)
        except Exception as e:  # One bad file must not hide the others' results.
            print(f'CLIPS {rid} {s} late {late} FAILED {type(e).__name__}: {e}', flush=True)


def accept(folder):
    got = {}
    for f in glob.glob(f'{folder}/**/*.json', recursive=True):
        d = json.load(open(f, encoding='utf8'))
        if not d['late'] and passes(d['clips']):
            got.setdefault(d['id'], set()).add(d['surah'])
    for rid, ok in sorted(got.items()):
        p = f'data/timings-{rid}.json'
        t = json.load(open(p, encoding='utf8'))
        was = t.get('byAyah', [])
        t['byAyah'] = [s for s in was if s not in ok]
        open(p, 'w', encoding='utf8', newline='\n').write(json.dumps(t, ensure_ascii=False))
        print(rid, 'by the ayah', len(was), '->', len(t['byAyah']), t['byAyah'])


if __name__ == '__main__':
    if sys.argv[1:2] == ['accept']:
        accept(sys.argv[2])
    elif sys.argv[1:2] == ['test']:
        w = ['ابت', 'حخد', 'رزس', 'صضط', 'عغف']
        assert judge('حخدرزس', w, 1, 3)[2] == (0, 0) and judge('رزسصضط', w, 1, 3)[2] == (1, 1)
        assert cut([0, 1000, 2000, 5200, 6000, 7000, 10300, 10400]) == [[0, 3], [3, 8]]
        assert clips_of([0, 2000, 4000, 6000, 8000, 10000, 12000]) == [[0, 3], [3, 7], [1, 4], [4, 7]] and len(clips_of([2000 * i for i in range(20)])) == 6
        assert not passes([[0, 3, 0.9, 0.9, 0]] * 40 + [[0, 3, 0.5, 0.9, 0]] * 4) and passes([[0, 3, 0.9, 0.9, 0]] * 40 + [[0, 3, 0.5, 0.9, 0]])
        print('ok')
    else:
        main()
