# bash getig.sh RUN : waits for a run of ig.yml, brings its pictures to s/ig and makes s/ig.png
cd ~/mauiza-ig; until [ "$(gh run view $1 -R notyousha/mushaf --json status --jq .status)" = completed ]; do sleep 12; done
gh run view $1 -R notyousha/mushaf --json jobs --jq '[.jobs[]|select(.conclusion!="success")|.name]'
rm -rf s/ig; mkdir -p s/ig; gh run download $1 -R notyousha/mushaf -D s/ig; python - <<'P'
import glob,os
from PIL import Image
F={os.path.basename(f)[:-4]:f for f in glob.glob('s/ig/*/*.png')};print(sorted(F))
O=[k for k in ['d1','d2','d3','d4','a1','a2','a3','a4','m1','m2','m3','m4','h1','h2','h3','h4','b3','b4'] if k in F]
cov={'d':'10','a':'00','m':'21','h':'20','b':'b3'}
for p in 'damhb':
    L=[f'final/{cov[p]}/{cov[p]}.png']+[F[k] for k in O if k[0]==p]
    if len(L)<2: continue
    S=Image.new('RGB',(432*len(L),540))
    for i,f in enumerate(L): S.paste(Image.open(f).convert('RGB').resize((432,540),1),(432*i,0))
    S.save(f's/set-{p}.png')
P
