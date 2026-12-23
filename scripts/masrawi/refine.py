import json,sys,subprocess,urllib.request,time,os
import numpy as np, imageio_ffmpeg
from concurrent.futures import ThreadPoolExecutor
S=sys.argv[1]; FF=imageio_ffmpeg.get_ffmpeg_exe(); FT=576/22050
F=json.load(open(S+'/w/found.json',encoding='utf8')); H=json.load(open(S+'/w/heads.json')); M=json.load(open(S+'/masr.json'))
st=json.load(open(S+'/cut/starts.json')); C=S+'/w/refined.json'; done=json.load(open(C)) if os.path.exists(C) else {}
def one(j):
    r,s,o=j; k=f'{r}/{s}'
    if k in done: return k,done[k]
    pg=o['page']; top=s in st['top']
    if s=='1' or (o['prev'] is None): return k,dict(page=pg,frame=0,how='top')
    if top and o['q']<.72: return k,dict(page=pg,frame=0,how='weak-top')
    a=max(0,min(o['was']+.25,o['at']-.5)); b=max(o['end'],o['at']+.4)+.1; h,size=H[f'{r}/{pg:03}']; tot=(size-128-h)//261
    f0=max(0,int((a-2)/FT)-12); f1=min(tot,int((b+2)/FT)+4)
    for t in range(6):
        try:
            m=M[r]; srv=m.get('d1') or m['server']
            u=f"https://{srv}{m['dir']}/Page_{pg:03}.mp3" if t%2==0 else f'https://archive.org/download/almasrawi-qiraat-{r}/Page_{pg:03}.mp3'
            d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0','Range':f'bytes={h+f0*261}-{h+f1*261-1}'}),timeout=40).read(); break
        except Exception as e: time.sleep(2*t+1)
    else: return k,None
    x=np.frombuffer(subprocess.run([FF,'-v','quiet','-f','mp3','-i','-','-f','s16le','-ac','1','-ar','22050','-'],input=d,stdout=subprocess.PIPE).stdout,np.int16).astype(float)
    hop=288; n=len(x)//hop; e=(x[:n*hop].reshape(n,hop)**2).mean(1)+1; e=10*np.log10(np.convolve(e,np.ones(7)/7,'same'))
    i0=int((a/FT-f0)*2); i1=min(n-3,int((b/FT-f0)*2)); w=e[i0:i1]; lo=w.min(); low=w<max(lo+5,np.percentile(e[24:],80)-24); best=(0,0);i=0
    while i<len(w):
        if low[i]:
            q=i
            while q<len(w) and low[q]: q+=1
            if q-i>best[0]: best=(q-i,i)
            i=q
        else: i+=1
    mid=i0+best[1]+best[0]/2
    return k,dict(page=pg,frame=int(round(f0+mid/2)),how='cut',drop=round(float(np.percentile(e,85)-lo),1),run=round(best[0]*hop/22050,2),bas=o['bas'],t=round((f0+mid/2)*FT,2),prev=o['prev'],at=o['at'])
jobs=[(r,s,o) for r in F for s,o in F[r].items()]
with ThreadPoolExecutor(8) as p:
    for k,v in p.map(one,jobs):
        if v: done[k]=v
json.dump(done,open(C,'w'))
for r in F:
    v={s:done.get(f'{r}/{s}') for s in F[r]}; cut=[x for x in v.values() if x and x['how']=='cut']
    print(r,'missing',[s for s in v if not v[s]],'weak top',[s for s in v if v[s] and v[s]['how']=='weak-top'],'cuts',len(cut),'shallow',[(s,x['drop'],x['run'],x['prev'],x['t'],x['at']) for s,x in v.items() if x and x['how']=='cut' and (x['drop']<14 or x['run']<.12)][:8])
