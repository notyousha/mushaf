"""
The Arabic texts of the two mosques' imams on khutabaa.com, which the owner has permission to use (docs/rebuild/LICENCES.md).

    python scripts/khutbah/khutabaa.py index out [ids]     every list page of our imams, or of these: out/<preacher>-<n>.html
    python scripts/khutbah/khutabaa.py texts out <list>    the articles named in a file, one address a line

One request at a time with a pause: the site is slow. What it returns is kept as it came and read later.
"""
import gzip
import html
import re
import sys
import time
import urllib.request
from pathlib import Path
from urllib.parse import quote, unquote

SITE = 'https://khutabaa.com'
# Words that must all stand in a preacher's name there.
IMAMS = ['علي الحذيفي', 'أحمد الحذيفي', 'السديس', 'الثبيتي', 'حسين الشيخ', 'صالح حميد', 'المحسن القاسم', 'البدير', 'أسامة خياط', 'البعيجان',
         'الجهني', 'بليلة', 'المعيقلي', 'غزاوي', 'خالد المهنا', 'ياسر الدوسري']
plain = lambda s: re.sub('[\u064b-\u0652ـ]', '', s).translate(str.maketrans('أإآة', 'اااه'))


def get(path):
    for n in range(6):
        time.sleep(2 + 8 * n)
        try:
            q = urllib.request.Request(SITE + quote(path, safe='/?=&%'), headers={'User-Agent': 'Mozilla/5.0', 'Accept-Encoding': 'gzip'})
            r = urllib.request.urlopen(q, timeout=60)
            b = r.read()
            return (gzip.decompress(b) if r.headers.get('Content-Encoding') == 'gzip' else b).decode('utf8', 'replace')
        except Exception as e:
            why = e
    print('NOT READ', path, why, flush=True)
    return ''


def links(page, part):
    """{address: words of the link}"""
    out = {}
    for h, t in re.findall(r'(?s)<a[^>]+href="(?:https://khutabaa\.com)?(/ar/%s/[^"]+)"[^>]*>(.*?)</a>' % part, page):
        t = re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', t))).strip()
        h = unquote(html.unescape(h))
        out[h] = out.get(h) or t
    return out


if __name__ == '__main__':
    out = Path(sys.argv[2])
    out.mkdir(exist_ok=True)
    end = time.time() + 330 * 60
    if sys.argv[1] == 'index':
        ours = {f'/ar/khuteb/{x}': x for x in sys.argv[3:]}
        for n in range(1, 47) if not ours else ():
            for h, t in links(get(f'/ar/khutabaa?page={n}'), 'khuteb').items():
                if any(all(w in plain(t).replace('ال الشيخ', 'الشيخ') for w in plain(x).split()) for x in IMAMS):
                    ours[re.sub(r'/khutub$', '', h)] = t
        print(len(ours), ours, flush=True)
        (out / 'preachers.txt').write_text('\n'.join(f'{h}\t{t}' for h, t in ours.items()), 'utf8')
        for h in ours:
            seen = set()
            for n in range(1, 60):
                page = get(f'{h}/khutub?page={n}')
                new = set(links(page, 'article')) - seen
                if not new:
                    break
                seen |= new
                (out / f'{h.split("/")[-1]}-{n}.html').write_text(page, 'utf8')
            print(h, len(seen), flush=True)
    else:
        for h in Path(sys.argv[3]).read_text('utf8').split('\n'):
            name = out / (re.sub(r'\W+', '-', h.split('/')[-1])[:90] + '.html')
            if h and not name.exists() and time.time() < end and (page := get(h)):
                name.write_text(page, 'utf8')
        print(len(list(out.iterdir())), 'articles')
