"""
The Presidency's khutbahs as light files: sound only, and its spoken translations written down (haramain.prh.gov.sa).

    python scripts/khutbah/latest.py plan                    the jobs, as JSON for the workflow
    python scripts/khutbah/latest.py new                     Urdu, and the newest in English, not yet on our server
    python scripts/khutbah/latest.py send out sounds.json    adds them there; run by the timer repo only
    python scripts/khutbah/latest.py make out 146605-ur ...  <id>-<lang>.mp3; with TEXT=1 also <id>-<lang>.json

Their files are whole broadcasts of about 400 MB. The JSON is {id, lang, text: [[start, end, sentence]]}: what a speech
model heard the Presidency's own interpreter say. It is a draft. No Arabic from here may be shown as it is, since a
khutbah quotes the Quran and Quran text comes only from the verified source.
"""
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

SITE = 'https://haramain.prh.gov.sa'
OURS = 'https://mauiza-khutbah.mushaftarteel.workers.dev'
NEWEST = 2  # khutbahs whose every language is written down


def get(path):
    q = urllib.request.Request(SITE + path, headers={'User-Agent': 'Mozilla/5.0'})
    return urllib.request.urlopen(q, timeout=120).read().decode()


def khutbahs():
    """Those with a spoken translation, newest first."""
    for s in sorted(set(re.findall(r'/assets/[\w-]+\.js', get('/ar/speeches'))), key=lambda s: 'sections' not in s):
        at = re.search(r'/assets/speeches_live-\w+\.json', get(s))
        if at:
            return [x for x in json.loads(get(at[0]))['items'] if x.get('translations') and x.get('videoUrl')]
    raise SystemExit('their page no longer names its list of khutbahs')


def recordings(x):
    return {'ar': x['videoUrl'], **{t['lang']: t['url'] for t in x['translations']}}


def plan(items):
    text = [f"{x['id']}-{lang}" for x in items[:NEWEST] for lang in recordings(x)]
    urdu = [f"{x['id']}-ur" for x in items if 'ur' in recordings(x) and f"{x['id']}-ur" not in text]
    return [{'text': '1', 'what': w} for w in text] + [{'text': '', 'what': ' '.join(urdu[i::6])} for i in range(6)]


def new(items, held):
    """At most four a run, newest first; the next run takes the rest."""
    want = [f"{x['id']}-{lang}" for n, x in enumerate(items) for lang in ('ur', 'en') if lang in recordings(x) and (lang == 'ur' or n < 8)]
    return [w for w in want if w not in held][:4]


def send(folder, starts):
    ask = os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'] + '&audience=mauiza-khutbah'
    for name, start in starts.items():
        q = urllib.request.Request(ask, headers={'Authorization': 'Bearer ' + os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
        token = json.loads(urllib.request.urlopen(q, timeout=60).read())['value']  # lasts minutes, so one for each
        q = urllib.request.Request(f'{OURS}/sound/{name}.mp3?start={start}', method='PUT', data=(folder / f'{name}.mp3').read_bytes(),
                                   headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'audio/mpeg', 'User-Agent': 'Mozilla/5.0'})
        print(name, start, urllib.request.urlopen(q, timeout=300).read().decode(), flush=True)


def sentences(words):
    """[start, end, word] into [start, end, sentence]; a very long one is cut at a pause."""
    out, now = [], []
    for i, (a, b, w) in enumerate(words):
        now.append((a, b, w))
        pause = words[i + 1][0] - b if i + 1 < len(words) else 9
        if re.search(r'[.!?؟۔。！？।]["”»’)]*$', w.strip()) or pause > 1.5 or (len(now) > 28 and pause > 0.35):
            out.append([round(now[0][0], 2), round(now[-1][1], 2), ''.join(x[2] for x in now).strip()])
            now = []
    if now:
        out.append([round(now[0][0], 2), round(now[-1][1], 2), ''.join(x[2] for x in now).strip()])
    return out


def make(out, names):
    found = {x['id']: recordings(x) for x in khutbahs()}
    for name in names:
        i, lang = name.split('-')
        mp3 = out / f'{name}.mp3'
        path = urllib.request.quote(found[i][lang], safe='/%:')
        url = path if path.startswith('http') else SITE + path
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-user_agent', 'Mozilla/5.0', '-reconnect', '1', '-reconnect_streamed', '1',
                        '-i', url, '-vn', '-ac', '1', '-ar', '22050', '-b:a', '32k', str(mp3)], check=True, timeout=1500)
        print(name, round(mp3.stat().st_size / 1e6, 1), 'MB', flush=True)
        if os.environ.get('TEXT'):
            import numpy as np
            from faster_whisper import WhisperModel
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(mp3), '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], check=True, capture_output=True).stdout
            sound = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
            model = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')
            segs, _ = model.transcribe(sound, language=lang, beam_size=2, vad_filter=True, word_timestamps=True, condition_on_previous_text=False)
            text = sentences([[w.start, w.end, w.word] for s in segs for w in s.words])
            (out / f'{name}.json').write_text(json.dumps({'id': i, 'lang': lang, 'text': text}, ensure_ascii=False), encoding='utf8')
            print(name, len(text), 'sentences', flush=True)


if __name__ == '__main__':
    assert sentences([[0, 1, 'A'], [1, 2, ' b.'], [2, 3, ' C'], [9, 10, ' d']]) == [[0, 2, 'A b.'], [2, 3, 'C'], [9, 10, 'd']]
    if sys.argv[1] == 'plan':
        print(json.dumps(plan(khutbahs())))
    elif sys.argv[1] == 'new':
        one = {'id': '9', 'videoUrl': 'v', 'translations': [{'lang': 'ur', 'url': 'u'}, {'lang': 'en', 'url': 'e'}, {'lang': 'tr', 'url': 't'}]}
        assert new([one], {}) == ['9-ur', '9-en'] and new([one] * 5, {'9-ur': 0, '9-en': 3}) == []
        q = urllib.request.Request(OURS + '/khutbahs', headers={'User-Agent': 'Mozilla/5.0'})
        held = json.loads(urllib.request.urlopen(q, timeout=60).read())['sounds']
        assert len(held) >= 53, 'our own list of sounds could not be read'  # or everything would be copied again
        print(' '.join(new(khutbahs(), held)))
    elif sys.argv[1] == 'send':
        send(Path(sys.argv[2]), json.loads(Path(sys.argv[3]).read_text(encoding='utf8')))
    else:
        folder = Path(sys.argv[2])
        folder.mkdir(exist_ok=True)
        make(folder, sys.argv[3:])
