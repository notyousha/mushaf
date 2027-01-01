# bash app2/drafts.sh RUN OUT : a run's pictures into s5/d, all on one sheet
rm -rf s5/dl; mkdir -p s5/dl s5/d; gh run download $1 -R NotYousha/mushaf -D s5/dl; find s5/dl -name '*.png' -exec cp {} s5/d/ \;
python -I - $2 $(find s5/dl -name '*.png' | sort) <<'P'
import sys,os
from PIL import Image
f=sys.argv[2:]; c=6; s=Image.new('RGB',(c*400,-(-len(f)//c)*500))
for i,x in enumerate(f): s.paste(Image.open(x).convert('RGB').resize((400,500),1),(i%c*400,i//c*500))
s.save(sys.argv[1]); print([os.path.basename(x)[:-4] for x in f])
P
