import json,re,sys,glob,difflib,os
S=sys.argv[1]; R=''
st=json.load(open(S+'/cut/starts.json')); T=json.load(open(R+'data/quran-text.json',encoding='utf8'))
def text(s):
    v=T[str(s)] if isinstance(T,dict) and str(s) in T else T[s-1]
    v=v.get('verses',v) if isinstance(v,dict) else v
    f=v[0] if isinstance(v,list) else v['1']
    g=v[1] if isinstance(v,list) else v.get('2','')
    f=f if isinstance(f,str) else f.get('text') or f.get('t'); g=g if isinstance(g,str) else g.get('text') or g.get('t')
    return f,g
def n(x):
    x=re.sub('[ً-ْٓ-ٰٕۖ-ۭـ]','',x.replace('ٰ','ا')); x=re.sub('[أإآٱا]','ا',x); x=x.replace('ى','ي').replace('ئ','ي').replace('ؤ','و').replace('ة','ه').replace('ء',''); return re.sub('[^ء-ي ]','',x).strip()
NAMES=dict(zip('المصرطسحقنهيعك','الف لام ميم صاد را طا سين حا قاف نون ها يا عين كاف'.split()))
MUQ={2,3,7,10,11,12,13,14,15,19,20,26,27,28,29,30,31,32,36,38,40,41,42,43,44,45,46,50,68}
def target(s):
    f,g=text(s); f=n(f).split(); g=n(g).split()
    if s not in(1,9) and f[0]=='بسم': f=f[4:]
    if s in MUQ: f=[NAMES.get(c,c) for c in f[0]]+f[1:]
    return (f+g)[:7]
za=lambda x:x.replace('ا','')
sim=lambda a,b:difflib.SequenceMatcher(None,za(a),za(b),False).ratio()
out={}
for p in sorted(glob.glob(S+'/cuts/*/*.out.json')):
    r=os.path.basename(p)[:-9]; d=json.load(open(p,encoding='utf8')); out[r]={}; weak=[]; nob=[]
    last={}
    for s,pg in sorted(((int(k),v) for t in('top','mid') for k,v in st[t].items())):
        w=[(a,b,n(x)) for a,b,x in d[str(pg)]['words']]; w=[x for x in w if x[2]]
        tg=target(s); T_=''.join(tg); best=(0,0)
        for i in range(last.get(pg,0),len(w)):
            for L in range(max(1,len(tg)-3),len(tg)+3):
                q=sim(''.join(x[2] for x in w[i:i+L]),T_)
                if q>best[0]+.001: best=(q,i)
        q,i=best; last[pg]=i+1; j=i
        for k in range(1,7):
            if i-k>=0 and sim(w[i-k][2],'بسم')>=.65 and sim(''.join(x[2] for x in w[i-k:i]),'بسماللهالرحمنالرحيم')>.6: j=i-k;break
        if j==i: nob.append(s)
        prev=w[j-1][1] if j else None
        out[r][s]=dict(page=pg,q=round(q,2),bas=j<i,at=w[j][0],end=w[j][1],prev=prev,was=w[j-1][0] if j else None,before=' '.join(x[2] for x in w[max(0,j-3):j]),head=' '.join(x[2] for x in w[j:i+4]))
        if q<.72: weak.append((s,round(q,2),''.join(tg)[:22],' '.join(x[2] for x in w[i:i+6])))
    lead=[(s,o['before'][-25:],o['at']) for s,o in out[r].items() if str(s) in st['top'] and o['prev'] is not None]
    print(r,'weak',weak,'\n  no basmalah',len(nob),nob[:12],'\n  top but not first',len(lead),lead[:6])
json.dump(out,open(S+'/w/found.json','w',encoding='utf8'),ensure_ascii=False,indent=0)
