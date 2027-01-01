"""Google Play by its own API (androidpublisher v3).

    python scripts/play.py status                      what is on every track, and the languages of the page
    python scripts/play.py listing <upload folder>     texts and pictures, tried only: Google checks them, nothing is kept
    python scripts/play.py package <upload folder>     the package to the internal testers, tried only
    ... --send                                         the same, kept

Production is not reached from here. The key is play-api.json beside the signing key, or $PLAY_KEY; it is never printed."""
import base64, glob, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

APP = 'com.almauiza.quran'
API = f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{APP}'
UP = f'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{APP}'
LANGS = {'English (en-US, default)': 'en-US', 'Arabic (ar)': 'ar'}
# folder of pictures -> where the API puts them. It has no place for foldables: those go in by hand.
KINDS = {'Phone': ['phoneScreenshots'], 'Tablet': ['sevenInchScreenshots', 'tenInchScreenshots']}
# The package that opens the test site must never go out.
NEVER = {26122400}


def token():
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    path = os.environ.get('PLAY_KEY') or os.path.expanduser('~/mushaf-android/play-api.json')
    if not os.path.exists(path):
        sys.exit(f'no key at {path}')
    k = json.load(open(path, encoding='utf8'))
    b = lambda x: base64.urlsafe_b64encode(x).rstrip(b'=')
    now = int(time.time())
    what = b(b'{"alg":"RS256","typ":"JWT"}') + b'.' + b(json.dumps({
        'iss': k['client_email'], 'scope': 'https://www.googleapis.com/auth/androidpublisher',
        'aud': 'https://oauth2.googleapis.com/token', 'iat': now, 'exp': now + 3000}).encode())
    sig = serialization.load_pem_private_key(k['private_key'].encode(), None).sign(what, padding.PKCS1v15(), hashes.SHA256())
    body = urllib.parse.urlencode({'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': (what + b'.' + b(sig)).decode()})
    with urllib.request.urlopen('https://oauth2.googleapis.com/token', body.encode(), timeout=60) as r:
        return json.load(r)['access_token']


def call(method, url, body=None, kind='application/json'):
    data = json.dumps(body).encode() if isinstance(body, dict) else body
    if data is None and method == 'POST':
        data = b''
    q = urllib.request.Request(url, data, {'Authorization': f'Bearer {TOKEN}', 'Content-Type': kind}, method=method)
    try:
        with urllib.request.urlopen(q, timeout=600) as r:
            return json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        try:
            why = json.load(e)['error']['message']
        except Exception:
            why = e.reason
        raise SystemExit(f'Google said {e.code} to {method} {url.split(APP)[-1]}: {why}')


def text(folder, lang, word):
    f = [x for x in glob.glob(os.path.join(glob.escape(folder), '2 Store text', glob.escape(lang), '*.txt')) if word in os.path.basename(x).lower()]
    if len(f) != 1:
        sys.exit(f'{lang}: {len(f)} files for "{word}"')
    return open(f[0], encoding='utf8').read().strip()


def status(at):
    for t in call('GET', f'{at}/tracks').get('tracks', []):
        for r in t.get('releases', []) or [{}]:
            print(f"{t['track']:12} {r.get('status', 'empty'):11} {r.get('name', '')} {','.join(r.get('versionCodes', []))} {r.get('userFraction', '')}")
    for x in call('GET', f'{at}/listings').get('listings', []):
        print('page', x['language'], '|', x.get('title'), '|', x.get('shortDescription'))


def listing(at, folder):
    for name, lang in LANGS.items():
        call('PUT', f'{at}/listings/{lang}', {'language': lang, 'title': text(folder, name, 'name'),
             'shortDescription': text(folder, name, 'short'), 'fullDescription': text(folder, name, 'full')})
        pics = os.path.join(folder, '3 Pictures')
        sets = {k: sorted(glob.glob(os.path.join(glob.escape(os.path.join(pics, name, d)), '*.png'))) for d, ks in KINDS.items() for k in ks}
        sets['featureGraphic'] = glob.glob(os.path.join(glob.escape(os.path.join(pics, name)), 'Feature graphic*.png'))
        sets['icon'] = glob.glob(os.path.join(glob.escape(pics), 'App icon*.png'))
        for k, files in sets.items():
            if not files:
                sys.exit(f'{name}: no pictures for {k}')
            call('DELETE', f'{at}/listings/{lang}/{k}')
            for f in files:
                call('POST', f'{at.replace(API, UP)}/listings/{lang}/{k}?uploadType=media', open(f, 'rb').read(), 'image/png')
            print('ok', lang, k, len(files))


def package(at, folder):
    files = glob.glob(os.path.join(glob.escape(folder), '1 App package', '*.aab'))
    if len(files) != 1 or 'TEST-ONLY' in files[0]:
        sys.exit(f'one package is wanted, found {files}')
    code = call('POST', f'{at.replace(API, UP)}/bundles?uploadType=media', open(files[0], 'rb').read(), 'application/octet-stream')['versionCode']
    if code in NEVER:
        sys.exit(f'{code} opens the test site')
    notes = [{'language': lang, 'text': text(folder, name, 'release notes')} for name, lang in LANGS.items()]
    name = re.search(r'almauiza-([\d.]+)-', os.path.basename(files[0]))[1]
    call('PUT', f'{at}/tracks/internal', {'track': 'internal', 'releases': [{'name': name, 'versionCodes': [str(code)], 'status': 'completed', 'releaseNotes': notes}]})
    print('ok', code, 'for the internal testers')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    send = '--send' in sys.argv
    a = [x for x in sys.argv[1:] if x != '--send']
    if not a or a[0] not in ('status', 'listing', 'package') or (a[0] != 'status' and len(a) != 2):
        sys.exit(__doc__)
    TOKEN = token()
    edit = call('POST', f'{API}/edits', {})['id']
    at, kept = f'{API}/edits/{edit}', False
    try:
        if a[0] == 'status':
            status(at)
        else:
            {'listing': listing, 'package': package}[a[0]](at, a[1])
            call('POST', f'{at}:validate')
            if send:
                call('POST', f'{at}:commit')
                kept = True
            print('sent' if send else 'Google accepts it; nothing was kept')
    finally:
        if not kept:
            call('DELETE', at)
