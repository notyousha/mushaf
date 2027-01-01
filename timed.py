# pythonw -I timed.py CAPTION NOT_AFTER(ISO) DRAFT URL... : publishes one swipe post, once. Windows starts it at the hour. --dry checks and stops.
import sys,os,time,datetime as dt
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H); import swipe,stats as s
dry='--dry' in sys.argv; cap,end,draft,*urls=[a for a in sys.argv[1:] if a!='--dry']
def log(*a):
    with open(H+'/s5/timed.log','a',encoding='utf-8') as f: print(dt.datetime.now().isoformat(' ','seconds'),*a,file=f)
text=' '.join(open(cap,encoding='utf-8').read().split())
def live():      # the same caption already up? None when Instagram does not answer, and then nothing is published
    d=s.get(s.IG+'/media',fields='permalink,caption',limit=10)
    return None if 'data' not in d else next((m['permalink'] for m in d['data'] if ' '.join(m.get('caption','').split())==text),'')
while dt.datetime.now()<dt.datetime.fromisoformat(end):
    try:
        up=live()
        if up: log('LIVE',up); break
        if dry: log('dry run: would publish',draft,'live check said',repr(up)); break
        if up=='':
            draft=draft or swipe.make(cap,urls); d,draft=draft,''      # a draft is used once; after any failure a new one is made
            r=swipe.post('media_publish',creation_id=d); log('PUBLISHED',r,s.get(r['id'],fields='permalink').get('permalink')); break
    except (Exception,SystemExit) as e: log('failed',str(e)[:300])
    time.sleep(180)      # long enough for a post that did go up to show in the list
else: log('GAVE UP: too late')
