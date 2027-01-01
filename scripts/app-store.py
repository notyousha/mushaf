"""Fills the draft page of the iPhone app in App Store Connect from docs/release/STORE_LISTING_*.md. Never submits it, and
never touches pictures or the build. The log is public: names of fields and states only."""
import json, os, re, time, urllib.error, urllib.request
import jwt

SITE = 'https://notyousha.github.io/mushaf/'
now = int(time.time())
TOKEN = jwt.encode({'iss': os.environ['ISS'], 'iat': now, 'exp': now + 900, 'aud': 'appstoreconnect-v1'}, os.environ['KEY'], algorithm='ES256', headers={'kid': os.environ['KID']})
bad = []

def call(method, path, body=None):
    r = urllib.request.Request('https://api.appstoreconnect.apple.com' + path, method=method, data=body and json.dumps(body if 'data' in body else {'data': body}).encode(), headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json'})
    try:
        t = urllib.request.urlopen(r, timeout=40).read()
        return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        if method == 'GET' and e.code == 404: return {}
        for x in json.load(e).get('errors', []): print('  REFUSED', method, path.split('?')[0].split('/')[2], x.get('code'), x.get('detail', '')[:200])
        bad.append(path); return {}

def put(what, kind, id, attrs=None, rel=None):
    b = {'type': kind, 'id': id}
    if attrs: b['attributes'] = attrs
    if rel: b['relationships'] = rel
    if call('PATCH', f'/v1/{kind}/{id}', b): print('filled', what)

def to(kind, id): return {'data': {'type': kind, 'id': id}}

def text(lang, head):
    s = open(f'docs/release/STORE_LISTING_{lang}.md', encoding='utf-8').read()
    return re.search(r'## ' + re.escape(head) + r'[^\n]*\n\n```\n(.*?)\n```', s, re.S).group(1)

app = call('GET', '/v1/apps?filter[bundleId]=com.almauiza.quran')['data'][0]['id']
version = next(v for v in call('GET', f'/v1/apps/{app}/appStoreVersions')['data'] if v['attributes']['appVersionState'] == 'PREPARE_FOR_SUBMISSION')['id']
info = next(i for i in call('GET', f'/v1/apps/{app}/appInfos')['data'] if i['attributes']['state'] == 'PREPARE_FOR_SUBMISSION')['id']
def langs(path): return {l['attributes']['locale']: l['id'] for l in call('GET', path)['data']}

for loc, lang in (('en-CA', 'ENGLISH'), ('ar-SA', 'ARABIC')):
    for what, kind, path, parent, attrs in (
        ('name', 'appInfoLocalizations', f'/v1/appInfos/{info}/appInfoLocalizations', ('appInfo', 'appInfos', info), {'name': text(lang, 'App Store name'), 'subtitle': text(lang, 'Subtitle'), 'privacyPolicyUrl': SITE + 'privacy.html'}),
        ('texts', 'appStoreVersionLocalizations', f'/v1/appStoreVersions/{version}/appStoreVersionLocalizations', ('appStoreVersion', 'appStoreVersions', version), {'description': text(lang, 'App Store description'), 'keywords': text(lang, 'Keywords'), 'promotionalText': text(lang, 'Promotional text'), 'supportUrl': SITE + 'support.html', 'marketingUrl': 'https://www.almauiza.app'}),
    ):
        have = langs(path)  # asked again each time: Apple adds a language to both places at once
        if loc in have: put(f'{what} {loc}', kind, have[loc], attrs)
        elif call('POST', f'/v1/{kind}', {'type': kind, 'attributes': {'locale': loc, **attrs}, 'relationships': {parent[0]: to(*parent[1:])}}): print('added', what, loc)
put('categories', 'appInfos', info, rel={'primaryCategory': to('appCategories', 'REFERENCE'), 'secondaryCategory': to('appCategories', 'BOOKS')})
put('copyright', 'appStoreVersions', version, {'copyright': '2027 Yousha Ahmed'})
put('content rights', 'apps', app, {'contentRightsDeclaration': 'USES_THIRD_PARTY_CONTENT'})

# Everywhere but mainland China, which asks for a licence of its own for an app with the Quran in it.
if not call('GET', f'/v1/apps/{app}/appAvailabilityV2').get('data'):
    lands = [t['id'] for t in call('GET', '/v1/territories?limit=200')['data']]
    body = {'data': {'type': 'appAvailabilities', 'attributes': {'availableInNewTerritories': True}, 'relationships': {'app': to('apps', app), 'territoryAvailabilities': {'data': [{'type': 'territoryAvailabilities', 'id': '${%s}' % t} for t in lands]}}},
            'included': [{'type': 'territoryAvailabilities', 'id': '${%s}' % t, 'attributes': {'available': t != 'CHN'}, 'relationships': {'territory': to('territories', t)}} for t in lands]}
    if call('POST', '/v2/appAvailabilities', body): print('filled countries', len(lands) - 1)

# Nothing here to rate: no violence, no chat, no open web, no adverts. Each question gets the "none" its own kind takes.
age = call('GET', f'/v1/appInfos/{info}/ageRatingDeclaration')['data']
yes_no = {'advertising', 'ageAssurance', 'datingAndRelationships', 'gambling', 'healthOrWellnessTopics', 'lootBox', 'messagingAndChat', 'parentalControls', 'sharedLocation', 'socialMedia', 'socialMediaAgeRestricted', 'unrestrictedWebAccess', 'userGeneratedContent'}
skip = {'kidsAgeBand', 'ageRatingOverride', 'ageRatingOverrideV2', 'koreaAgeRatingOverride', 'developerAgeRatingInfoUrl', 'gracRatingClassificationNumber'}
put('age rating', 'ageRatingDeclarations', age['id'], {k: False if k in yes_no else 'NONE' for k in age['attributes'] if k not in skip})

contact = {'contactFirstName': os.environ['FIRST'], 'contactLastName': os.environ['LAST'], 'contactPhone': os.environ['PHONE'], 'contactEmail': os.environ['EMAIL'], 'demoAccountRequired': False, 'notes': text('ENGLISH', 'App Store review notes')}
review = call('GET', f'/v1/appStoreVersions/{version}/appStoreReviewDetail').get('data')
if review: put('review contact and notes', 'appStoreReviewDetails', review['id'], contact)
elif call('POST', '/v1/appStoreReviewDetails', {'type': 'appStoreReviewDetails', 'attributes': contact, 'relationships': {'appStoreVersion': to('appStoreVersions', version)}}): print('added review contact and notes')
print('REFUSED:' if bad else 'all filled', len(bad))
raise SystemExit(bool(bad))
