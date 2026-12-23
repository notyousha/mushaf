import json,sys
S=sys.argv[1]; H=json.load(open(S+'/w/heads.json')); D=json.load(open(S+'/w/refined.json')); st=json.load(open(S+'/cut/starts.json'))
IDS=dict(warsh='warsh',qalun='qalun',bazzi='bazzi',qunbul='qunbul',**{'duri':'douri-abuamr'},susi='susi',hisham='hisham',dhakwan='ibndhakwan',shubah='shuba',khalaf='khalaf',khallad='khallad',harith='abulharith',**{'duri-kisai':'douri-kisai'},wardan='ibnwardan',jammaz='ibnjammaz',ruways='ruways',rawh='rawh',idris='idris')
J=json.load(open(S+'/w/joins.json')); out={}
for i,r in IDS.items():
    h=[H[f'{r}/{p:03}'][0] for p in range(1,605)]; s=[H[f'{r}/{p:03}'][1] for p in range(1,605)]
    at=[[D[f'{r}/{n}']['page'],D[f'{r}/{n}']['frame']] for n in range(1,115)]; at[0]=[1,0]
    for n,x in J.get(i,{}).items(): at[int(n)-1]=x  # where the voice runs on: join.py's cut
    out[i]=dict(item='almasrawi-qiraat-'+r,h=h,s=s,at=at)
json.dump(out,open('worker/src/masrawi.json','w',newline='\n'),separators=(',',':'))
print(len(out))
