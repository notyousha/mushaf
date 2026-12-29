"""
Every khutbah the Presidency of Religious Affairs publishes (haramain.prh.gov.sa), as one small file for the app's list.

    python scripts/khutbah/list.py public/khutbah/list.json [their-list.json]

{fetched, places, sheikhs: [{n, e, p}], topics: [{n, e}], items: [[id, title, Hijri date, place, kind, [sheikhs], [topics],
sound, video, seconds, English title]]}, newest first as they have it. The English title is there when <id>.json, its words, is. `kind`: 0 Friday, 1 Eid, 2 rain, 3 eclipse, 4 a Qunut or
khatm dua (after the khutbahs, from the feed that keeps them, khutbah-feed on branch khutbah-live). A path without its host.
It stops rather than write a list shorter than the one it replaces.
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

SITE = 'https://haramain.prh.gov.sa'
DUAS = 'https://mauiza-khutbah.mushaftarteel.workers.dev/duas'
KINDS = {'الجمعة': 0, 'العيدان': 1, 'الاستسقاء': 2, 'الخسوف والكسوف': 3}
SHEIKHS = {
    'علي بن عبدالرحمن الحذيفي': 'Ali Al-Hudhaify', 'عبدالرحمن بن عبدالعزيز السديس': 'Abdul Rahman As-Sudais',
    'عبدالبارئ بن عواض الثبيتي': 'Abdul Bari Ath-Thubaiti', 'حسين بن عبدالعزيز آل الشيخ': 'Hussain Al Ash-Sheikh',
    'صالح بن عبدالله بن حميد': 'Saleh bin Humaid', 'عبدالمحسن بن محمد القاسم': 'Abdul Muhsin Al-Qasim',
    'صلاح بن محمد البدير': 'Salah Al-Budair', 'أسامة بن عبدالله خياط': 'Usamah Khayyat',
    'عبدالله بن عبدالرحمن البعيجان': 'Abdullah Al-Buayjan', 'عبدالله بن عواد الجهني': 'Abdullah Al-Juhany',
    'بندر بن عبدالعزيز بليلة': 'Bandar Baleelah', 'ماهر بن حمد المعيقلي': 'Maher Al-Muaiqly',
    'فيصل بن جميل غزاوي': 'Faisal Ghazzawi', 'أحمد بن علي الحذيفي': 'Ahmad Al-Hudhaify',
    'خالد بن سليمان المهنا': 'Khalid Al-Muhanna', 'ياسر بن راشد الدوسري': 'Yasser Al-Dosari',
    'صالح بن عواد بن صالح المغامسي': 'Saleh Al-Maghamsi', 'محمد بن أحمد برهجي': 'Muhammad Burhaji', 'الوليد بن خالد الشمسان': 'Al-Waleed Ash-Shamsan',
    'بدر بن محمد التركي': 'Badr At-Turki', 'عبدالله بن عبد المحسن القرافي': 'Abdullah Al-Qarafi',
}
TOPICS = {
    'تربية إيمانية': 'Growing in faith', 'أسرة ومجتمع': 'Family and society', 'المناهي الشرعية': 'What Islam forbids', 'رقائق': 'Softening the heart',
    'عقيدة': 'Belief', 'شهر رمضان': 'Ramadan', 'قضايا معاصرة': 'Issues of our time', 'آداب وأخلاق': 'Manners and character', 'فضائل': 'Virtues',
    'تاريخ وسيرة': 'History and Seerah', 'الدنيا والآخرة': 'This life and the next', 'الدعوة والدعاة': 'Calling to Islam', 'تفكر واعتبار': 'Reflection',
    'الحج والعمرة': 'Hajj and Umrah', 'العشر الأواخر': 'Last ten nights', 'مناسبات': 'Occasions', 'أدعية وأذكار': 'Dua and dhikr', 'تفسير وتدبر': 'Tafsir',
    'العيدان': 'The two Eids', 'سنن ومبتدعات': 'Sunnah and innovation', 'محاسن الإسلام': 'The beauty of Islam', 'الصلاة': 'Prayer', 'العالم والمتعلم': 'Seeking knowledge',
    'القرآن وعلومه': 'The Quran', 'حقوق وواجبات': 'Rights and duties', 'نصائح وتوجيهات': 'Advice', 'بداية العام': 'New year', 'عشر ذي الحجة': 'Ten days of Dhul Hijjah',
    'تراجم ومناقب': 'Lives of the righteous', 'فرق ومذاهب': 'Sects and schools', 'الإجازة الصيفية': 'Summer holidays', 'قضايا الشباب': 'Youth', 'قضايا المرأة': 'Women',
    'تربية الأولاد': 'Raising children', 'الصيام': 'Fasting', 'سياسة شرعية': 'Governance', 'فقه الوظائف': 'Work', 'الحديث وعلومه': 'Hadith', 'الأشهر الحرم': 'Sacred months',
    'نوازل معاصرة': 'New questions', 'الزكاة': 'Zakat', 'أصول الفقه': 'Principles of fiqh', 'الطهارة': 'Purity', 'اللغة العربية': 'Arabic', 'البيوع': 'Trade',
    'أحكام المساجد': 'Mosques', 'عاشوراء': 'Ashura', 'الاعتكاف': 'Itikaf', 'الأضاحي': 'Sacrifice', 'الأيمان والنذور': 'Oaths and vows', 'الجنائز': 'Funerals',
}
PLACES = ['المسجد الحرام', 'المسجد النبوي']


def get(path):
    q = urllib.request.Request(path if path.startswith('https:') else SITE + path, headers={'User-Agent': 'Mozilla/5.0'})
    return urllib.request.urlopen(q, timeout=90).read().decode()


def their_list():
    """Its address changes with each release of their site: the page names its scripts, and those name the list."""
    seen, todo = set(), re.findall(r'/assets/[\w-]+\.js', get('/ar/speeches'))
    while todo:
        path = todo.pop(0)
        if path in seen:
            continue
        seen.add(path)
        text = get(path)
        hit = re.search(r'/assets/speeches_live-[a-z0-9]+\.json', text)
        if hit:
            return json.loads(get(hit[0]))
        todo += [f'/{x}' for x in re.findall(r'assets/(?:SectionList|sections)-[\w-]+\.js', text)]
    raise SystemExit('their list was not found')


def bare(name):
    return re.sub(r'^(فضيلة|معالي|سماحة|الشيخ|الأستاذ|الدكتور|\s)+', '', name).strip()


def path(url):
    return (url or '').removeprefix(SITE)


def small(doc, duas, beside):
    sheikhs, topics, items = [], [], []

    def index(rows, name, row):
        at = next((i for i, x in enumerate(rows) if x['n'] == name), -1)
        if at < 0:
            rows.append(row)
        return at if at >= 0 else len(rows) - 1

    for x in doc['items']:
        sound = path((x.get('audio') or [None])[0])
        video = path(x.get('videoUrl'))
        if not sound and not video:
            continue
        who = [index(sheikhs, bare(s['name']), {'n': bare(s['name']), 'e': SHEIKHS.get(bare(s['name']), ''), 'p': path(s.get('avatar'))}) for s in x['scholars']]
        about = [index(topics, t, {'n': t, 'e': TOPICS.get(t, '')}) for t in x.get('topics') or []]
        items.append([x['id'], x['title'].strip(), re.sub(r'\s*هـ$', '', x.get('date') or ''), PLACES.index(x['place']), KINDS.get((x.get('kinds') or ['الجمعة'])[0], 0), who, about, sound, video, round((x.get('durations') or [0])[0] or 0)])
    for x in duas['items']:
        if not re.fullmatch(r'\d+', x[0]) or not (x[7] or x[8]).startswith('/media/'):
            continue
        who = [duas['sheikhs'][i] for i in x[5]]
        items.append([*x[:3], PLACES.index(duas['places'][x[3]]), 4, [index(sheikhs, s['n'], {'n': s['n'], 'e': SHEIKHS.get(s['n'], ''), 'p': s['p']}) for s in who], [], *x[7:10]])
    for x in items:
        words = beside / f'{x[0]}.json'
        if words.exists():
            x.append(json.loads(words.read_text('utf8'))['en'])
    return {'fetched': doc.get('fetched'), 'places': PLACES, 'sheikhs': sheikhs, 'topics': topics, 'items': items}


if __name__ == '__main__':
    out = Path(sys.argv[1])
    new = small(json.loads(Path(sys.argv[2]).read_text('utf8')) if len(sys.argv) > 2 else their_list(), json.loads(get(DUAS)), out.parent)
    had = len(json.loads(out.read_text('utf8'))['items']) if out.exists() else 0
    assert len(new['items']) >= max(had, 2800), f"{len(new['items'])} khutbahs, and we had {had}"
    out.write_text(json.dumps(new, ensure_ascii=False, separators=(',', ':')), 'utf8', newline='\n')
    print(len(new['items']), 'khutbahs;', out.stat().st_size, 'bytes; no English name for:', [x['n'] for x in new['sheikhs'] + new['topics'] if not x['e']])
