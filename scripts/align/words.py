"""
The word inventory the app actually highlights.

Words come from the mushaf layout rather than from `quran-text.json`, for two
reasons. The layout is keyed `surah:ayah:word`, which is exactly what the
renderer and the timings address, so counts cannot drift apart. And the two
sources disagree about the basmala: the text file prepends it to ayah 1 of
every surah, while the printed page treats it as a heading and starts ayah 1
at the first word proper. Aligning against the text file therefore charged the
basmala twice and pushed every boundary late.
"""

import io
import json
import re

_LETTERS = set('ابتثجحخدذرزسشصضطظعغفقكلمنهويىءأإآؤئةٱ')


def letters(text: str) -> int:
    return sum(1 for ch in text if ch in _LETTERS)


def load_words(path='data/mushaf-layout.json'):
    """surah -> ayah -> [word text], in recitation order."""
    layout = json.load(io.open(path, encoding='utf-8'))
    out: dict[int, dict[int, list[str]]] = {}
    for page in layout['pages']:
        for line in page:
            for w in line['w']:
                key = w[1] if len(w) > 1 else None
                if not key:
                    continue
                s, a, i = (int(x) for x in key.split(':'))
                ayahs = out.setdefault(s, {})
                words = ayahs.setdefault(a, [])
                # Keys run 1..n within an ayah and the layout visits them in
                # order, but a word can be split across a line break, so index
                # rather than append.
                while len(words) < i:
                    words.append('')
                words[i - 1] = w[0]
    return out


def file_of(rid, surah):
    """The number of the file that holds a surah, where the recording's own numbers are wrong (src/catalog/otherFile.ts)."""
    row = re.search(rf"'{rid}': {{(.*?)}}", io.open('src/catalog/otherFile.ts', encoding='utf-8').read())
    return dict((int(a), int(b)) for a, b in re.findall(r'(\d+): (\d+)', row[1] if row else '')).get(int(surah), int(surah))


# The catalogue's `riwayahEn` -> data/readings/<key>.json (scripts/readings.py).
READINGS = {
    "Warsh from Nafi'": 'warsh',
    "Qalun from Nafi'": 'qalun',
    'Ad-Duri from Abu Amr': 'duri',
    'Ad-Duri from Abu Amr al-Basri': 'duri',
    'As-Susi from Abu Amr': 'susi',
    "Shu'bah from Asim": 'shubah',
    'Al-Bazzi from Ibn Kathir': 'bazzi',
}


def words_of(reciter):
    """What this reciter says: Hafs, or the reading the catalogue names, each word at the place of the Hafs word it answers to."""
    cat = json.load(io.open('data/catalog.json', encoding='utf-8'))
    named = next((r.get('riwayahEn') for r in cat['reciters'] if r['id'] == reciter and r.get('riwayah')), None)
    if not named:
        return load_words()
    if named not in READINGS:
        raise SystemExit(f'{reciter} recites {named}, and there is no verified text of it here')
    doc = json.load(io.open(f'data/readings/{READINGS[named]}.json', encoding='utf-8'))
    return {int(s): {a: v for a, v in enumerate(ayahs, 1)} for s, ayahs in doc.items()}
