"""
Moves an ayah's start out of the breath before it: the aligner now and then begins a word in the silence, and the light
would leave the last word up to half a second early. Only a start that falls in a silence moves, to where the voice returns.

    python scripts/align/snap.py <id> <surah> [<surah> ...]     (needs numpy, and ffmpeg or FFMPEG)
    python scripts/align/snap.py <id> <shard>/<of>              the surahs scripts/check-times-by-ear.py takes in that shard
    python scripts/align/snap.py test
"""
import json
import os
import subprocess
import sys
import urllib.request

import numpy as np

STEP = 20  # ms


def silences(x, rate=8000):
    """[(from, to)] in ms: at least 160 ms, 11 dB under the surah's own voice (a mosque's echo fills a breath)."""
    n = rate * STEP // 1000
    k = len(x) // n
    e = np.convolve(10 * np.log10((x[: k * n].reshape(k, n) ** 2).mean(1) + 1e-9), np.ones(3) / 3, 'same')
    quiet = np.concatenate([[False], e < np.percentile(e, 70) - 11, [False]])
    edge = np.flatnonzero(quiet[1:] != quiet[:-1])
    return [(int(a) * STEP, int(b) * STEP) for a, b in zip(edge[::2], edge[1::2]) if (b - a) * STEP >= 160]


def snap(rows, quiet):
    """[(ayah, ms moved)]; `rows` is changed in place. The first ayah stays: the basmalah is before it."""
    moved = []
    for ayah, words in rows[1:]:
        if any(abs(b - words[0]) <= 120 for _, b in quiet):  # Already where the voice returns.
            continue
        for a, b in quiet:
            # From just before the breath (the last word's fading end) to its end.
            if a - 150 <= words[0] < b - 100 and b - words[0] <= 1500 and (len(words) < 2 or words[1] - b >= 80):
                moved.append((ayah, b - words[0]))
                words[0] = b
                break
    return moved


if sys.argv[1:] == ['test']:
    voice = np.sin(np.arange(8000) * 0.5)
    quiet = silences(np.concatenate([voice, np.zeros(4000), voice]))
    rows = [[1, [100]], [2, [1100, 2000]], [3, [1100, 1550]], [4, [1500]], [5, [2200]]]
    assert [a for a, _ in snap(rows, quiet)] == [2], rows  # Not the crowded, the right, or the one mid-voice.
elif __name__ == '__main__':
    from channels import mix
    from words import file_of

    who, wanted = sys.argv[1], sys.argv[2:]
    path = f'data/timings-{who}.json'
    t = json.load(open(path, encoding='utf-8'))
    urls = {str(s['surah']): s['url'] for r in json.load(open('data/catalog.json', encoding='utf-8'))['reciters'] if r['id'] == who for s in r['surahs']}
    if not urls:  # a Taraweeh year
        urls = {str(s): f"https://mushaf-audio.mushaftarteel.workers.dev/{who.replace('-', '/')}/{file_of(who, s)}.mp3" for s in range(1, 115)}
    if '/' in wanted[0]:
        shard, of = map(int, wanted[0].split('/'))
        wanted = list(t['surahs'])[shard::of]
    for s in wanted:
        sound = urllib.request.urlopen(urllib.request.Request(urls[s], headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
        pcm = subprocess.run([os.environ.get('FFMPEG', 'ffmpeg'), '-v', 'error', '-i', '-', *mix(sound=sound), '-ar', '8000', '-f', 'f32le', '-'], input=sound, capture_output=True, check=True).stdout
        print(s, snap(t['surahs'][s], silences(np.frombuffer(pcm, np.float32))), flush=True)
    open(path, 'w', encoding='utf-8', newline='\n').write(json.dumps(t, ensure_ascii=False))
