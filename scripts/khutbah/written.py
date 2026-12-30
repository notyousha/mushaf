"""
The written Arabic of a new khutbah, from khutabaa.com, which the owner has permission to use.

    python scripts/khutbah/written.py out [have.txt]   out/<our id>.json {id, title, theirs, url, given, paras}
    python scripts/khutbah/written.py test             the self-check, no network

A text is taken only when the day it was given and the preacher are both the same as in our own list, and only one
of ours fits. have.txt names the ids already done. The site
lists its newest 20 only, about four days of them, so this is run every day. Nothing here is shown to anyone: the translation and checks follow.
"""
import gzip
import html
import json
import re
import sys
import time
import urllib.request
from pathlib import Path
from urllib.parse import quote, unquote

SITE = 'https://khutabaa.com'
OURS = 'https://mauiza-khutbah.mushaftarteel.workers.dev/khutbahs'
MONTHS = 'محرم|صفر|ربيع الاول|ربيع الاخر|جمادي الاولي|جمادي الاخره|رجب|شعبان|رمضان|شوال|ذو القعده|ذو الحجه'.split('|')
OTHER = {'ربيع الثاني': 4, 'جمادي الثانيه': 6, 'ذي القعده': 11, 'ذي الحجه': 12}
SKIP = {'بن', 'الشيخ', 'د', 'ال', 'الدكتور'}


def plain(s):
    s = re.sub('[\u064b-\u0652\u0640]', '', s).translate(str.maketrans('أإآٱىئة٠١٢٣٤٥٦٧٨٩', 'ااااييه0123456789'))
    return re.sub(r'\s+', ' ', re.sub('[^\u0621-\u064a0-9 ]', ' ', s)).strip()


def day(s):
    """'١٦ رجب ١٤٤٨' as (1448, 7, 16)"""
    m = re.match(r'(\d+) (.+) (\d{4})', plain(s))
    n = m and (MONTHS.index(m[2]) + 1 if m[2] in MONTHS else OTHER.get(m[2]))
    return (int(m[3]), n, int(m[1])) if n else None


def same(a, b):
    """One preacher under two spellings: the family names agree, and so does the first name."""
    x, y = ([w for w in plain(n).replace('عبد ال', 'عبدال').split() if w not in SKIP] for n in (a, b))
    return bool(x and y) and x[0] == y[0] and x[-1].removeprefix('ال') == y[-1].removeprefix('ال')


def get(url):
    for n in range(4):
        time.sleep(2 + 8 * n)
        try:
            q = urllib.request.Request(quote(url, safe=':/?=&%'), headers={'User-Agent': 'Mozilla/5.0', 'Accept-Encoding': 'gzip'})
            r = urllib.request.urlopen(q, timeout=60)
            b = r.read()
            return (gzip.decompress(b) if r.headers.get('Content-Encoding') == 'gzip' else b).decode('utf8')
        except Exception as e:
            why = e
    raise SystemExit(f'not read: {url} {why}')


clean = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', s))).strip()


def rows(page):
    """[address, title, the rest of its row: preacher and dates]"""
    for r in re.findall(r'(?s)<tr[^>]*>(.*?)</tr>', page):
        a = re.search(r'(?s)href="(?:https://khutabaa\.com)?(/ar/article/[^"]+)"[^>]*>(.*?)</a>', r)
        if a and clean(a[2]):
            yield unquote(html.unescape(a[1])), clean(a[2]), clean(r[r.index(a[0]) + len(a[0]):])


def article(page):
    """(the day it was given, its paragraphs)"""
    given = re.search(r'تاريخ الإلقاء\s*:\s*[\d-]+\s*-\s*(\d{4})/(\d\d)/(\d\d)', clean(page))
    a = page.find('class="subject-content"')
    if not given or a < 0:
        return None, []
    a = page.index('>', a) + 1
    deep = 1
    for m in re.finditer(r'<(/?)div\b', page[a:]):
        deep += -1 if m[1] else 1
        if not deep:
            break
    s = re.sub(r'(?s)<(script|style).*?</\1>', '', page[a:a + m.start()])
    s = re.sub(r'(?i)<br\s*/?>|</(p|div|h\d|li)>', '\n', s)
    p = [re.sub(r'\s+', ' ', x).strip() for x in html.unescape(re.sub('<[^>]+>', '', s)).split('\n')]
    return tuple(map(int, given.groups())), [x for x in p if x]


def whole(paras):
    return sum(len(p.split()) for p in paras) >= 500 and any('الخطبة الثانية' in p for p in paras)


def main(out, have=()):
    ours = json.loads(get(OURS))
    todo = [x for x in ours['items'] if str(x[0]) not in have and day(x[2])]
    names = {x[0]: [ours['sheikhs'][i]['n'] for i in x[5]] for x in todo}
    out.mkdir(exist_ok=True)
    for url, title, rest in rows(get(f'{SITE}/ar/khutub')):
        who = re.split(r'\d{4}-\d\d-\d\d', rest)[0].strip()
        mine = [x for x in todo if any(same(who, s) for s in names[x[0]])]
        if not mine:
            continue
        given, paras = article(get(SITE + url))
        mine = [x for x in mine if day(x[2]) == given]
        if len(mine) != 1 or not whole(paras):
            print('left', title, who, given, len(mine), 'of ours', len(paras), 'paragraphs', flush=True)
            continue
        x = {'id': str(mine[0][0]), 'title': mine[0][1], 'theirs': title, 'url': SITE + url, 'given': given, 'paras': paras}
        (out / f"{x['id']}.json").write_text(json.dumps(x, ensure_ascii=False, indent=1), 'utf8')
        print('found', x['id'], title, sum(len(p.split()) for p in paras), 'words', flush=True)


def test():
    assert day('١٦ رجب ١٤٤٨') == (1448, 7, 16) and day('٢٤ جمادى الآخرة ١٤٤٨') == (1448, 6, 24) and day('خطبة') is None
    assert same('عبدالباري بن عواض الثبيتي', 'الشيخ عبد البارئ الثبيتي') and not same('علي الحذيفي', 'أحمد الحذيفي')
    page = '<i>تاريخ الإلقاء : 2026-12-25 - 1448/07/16</i><div class="subject-content"><div><p>أ ب</p></div>ج<br>د</div><p>هـ</p>'
    assert article(page) == ((1448, 7, 16), ['أ ب', 'ج', 'د'])
    print('ok')


if __name__ == '__main__':
    if sys.argv[1] == 'test':
        test()
    else:
        main(Path(sys.argv[1]), Path(sys.argv[2]).read_text('utf8').split() if len(sys.argv) > 2 else ())
