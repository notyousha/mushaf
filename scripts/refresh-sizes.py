"""Brings the file sizes in data/catalog.json up to what the hosts now hold, for the reciters named on the command line.
Sizes only. A publisher who sends his files up again changes them; scripts/verify-hosts.mjs says for whom."""
import json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

P = 'data/catalog.json'
raw = open(P, encoding='utf8', newline='').read()
doc = json.loads(raw)
rows = [(r['id'], s) for r in doc['reciters'] if r['id'] in sys.argv[1:] for s in r['surahs'] if s.get('url', '').startswith('http')]

def size(row):
    for _ in range(3):
        try:
            q = urllib.request.Request(row[1]['url'], headers={'Range': 'bytes=0-1', 'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(q, timeout=30) as f:
                return int(f.headers['Content-Range'].split('/')[1])
        except Exception as e:
            err = e
    print('unread', row[0], row[1]['surah'], err)

with ThreadPoolExecutor(6) as p:
    now = list(p.map(size, rows))
changed = 0
for (rid, s), n in zip(rows, now):
    if n and n != s['bytes']:
        old = f'"url": {json.dumps(s["url"])}' if f'"url": {json.dumps(s["url"])}' in raw else f'"url":{json.dumps(s["url"])}'
        at = raw.index(old)
        raw, k = raw[:at] + re.sub(r'("bytes":\s*)\d+', rf'\g<1>{n}', raw[at:], count=1), 1
        changed += k
new = json.loads(raw)
for (rid, s), n in zip(rows, now):
    got = next(x for r in new['reciters'] if r['id'] == rid for x in r['surahs'] if x['surah'] == s['surah'])
    assert got == {**s, 'bytes': n or s['bytes']}, (rid, s['surah'])
open(P, 'w', encoding='utf8', newline='').write(raw)
print(len(rows), 'read,', changed, 'sizes changed')
