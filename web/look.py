# python -I web/look.py CLIP N COLS : a contact sheet of a filmed clip
import sys,glob,os
from PIL import Image
n,k,c=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);os.chdir(os.path.dirname(os.path.abspath(__file__))+'/../s/web');F=sorted(glob.glob(n+'/*.jpg'));F=[F[round(i*(len(F)-1)/(k-1))] for i in range(k)]
I=[Image.open(f) for f in F];w=1560//c;h=I[0].height*w//I[0].width;o=Image.new('RGB',(c*(w+4),-(-k//c)*(h+4)),(255,0,255))
for i,m in enumerate(I): o.paste(m.convert('RGB').resize((w,h),1),(i%c*(w+4),i//c*(h+4)))
o.save(n+'.png')
