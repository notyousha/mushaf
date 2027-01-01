# python -I swipe.py make CAPTION URL... : a swipe post on Instagram, unpublished.  python -I swipe.py publish ID : makes it public, once.
import sys,os,json,time,urllib.request as u,urllib.parse as q,urllib.error
sys.stdout and sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import stats as s
def post(path,**d):
    try: return json.load(u.urlopen(u.Request(f'https://graph.facebook.com/v24.0/{s.IG}/{path}',q.urlencode(d).encode(),{'Authorization':'Bearer '+s.KEY}),timeout=60))
    except urllib.error.HTTPError as e: sys.exit('refused: '+e.read().decode()[:500].replace(s.KEY,'<key>'))
def ready(i):
    for _ in range(20):
        t=s.get(i,fields='status_code,status')
        if t.get('status_code')=='FINISHED': return i
        if t.get('status_code')!='IN_PROGRESS': break
        time.sleep(3)
    sys.exit(f'not ready: {t}')
def make(file,urls):
    cap=open(file,encoding='utf-8').read().strip(); assert 2<=len(urls)<=10 and len(cap)<=2200
    kids=[ready(post('media',image_url=x,is_carousel_item='true')['id']) for x in urls]
    return ready(post('media',media_type='CAROUSEL',children=','.join(kids),caption=cap)['id'])
if __name__=='__main__':
    if sys.argv[1]=='make': print('draft',make(sys.argv[2],sys.argv[3:]))
    else:
        r=post('media_publish',creation_id=sys.argv[2]); print(r); print(s.get(r['id'],fields='permalink,timestamp,media_type,caption'))
