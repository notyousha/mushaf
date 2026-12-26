# bring a draft and lay it out: bash get.sh RUN
cd ~/mauiza-ig/radio; rm -rf s/d s/dl; mkdir -p s/d s/dl; gh run download $1 -R notyousha/mushaf -p 'radio-*' -D s/dl; mv s/dl/*/*.png s/d/; ls s/d | wc -l
python - <<'P'
import os
from PIL import Image,ImageDraw
F=sorted(os.listdir('s/d')); C=16; w,h=135,240
import math
for part in range(math.ceil(len(F)/64)):
    G=F[part*64:part*64+64]; S=Image.new('RGB',(C*w,math.ceil(len(G)/C)*h)); d=ImageDraw.Draw(S)
    for i,f in enumerate(G): S.paste(Image.open('s/d/'+f).convert('RGB').resize((w,h),3),(i%C*w,i//C*h)); d.text((i%C*w+4,i//C*h+3),'%.1f'%(int(f[:4])/30),fill='white')
    S.save(f's/sheet{part}.png'); print(f's/sheet{part}.png',S.size)
P
