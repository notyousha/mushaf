# python -I web/pull.py RUN : brings whatever a cloud run has finished so far (stills to s/web/plates, globe frames to s/web/globe)
import subprocess,json,sys,os,glob,shutil
R='C:/Users/yoush/mauiza-ig/s/web/';run=sys.argv[1];G=lambda *a:subprocess.run(['gh',*a],capture_output=True,text=True,timeout=90)
n=[a['name'] for a in json.loads(G('api',f'repos/notyousha/mushaf/actions/runs/{run}/artifacts?per_page=100').stdout)['artifacts']];d=f'{R}pull-{run}';os.makedirs(d,exist_ok=True);os.makedirs(R+'plates',exist_ok=True);os.makedirs(R+'globe',exist_ok=True)
new=[x for x in n if not os.path.isdir(f'{d}/{x}')]
P=[subprocess.Popen(['gh','run','download',run,'-R','notyousha/mushaf','-n',x,'-D',f'{d}/{x}.part']) for x in new[:6]]
for x,p in zip(new,P):
    if p.wait()==0: os.rename(f'{d}/{x}.part',f'{d}/{x}')
for f in glob.glob(d+'/web-*[0-9]/*'): b=os.path.basename(f);shutil.copy(f,R+('globe/' if b[0]=='g' else 'plates/')+b)
print('ready',len(n),'left to fetch',len(new)-len(P),'globe',len(os.listdir(R+'globe')),sorted(x[4:6] for x in n if x.count('-')==3))
