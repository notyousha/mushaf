import glob,os
from PIL import Image
W,H=430,537;S=Image.new('RGB',(W*3+8,H*3+8),'white')
for c in range(3):
    for r in range(3):
        f=f'in/ig-{c}{r}/{c}{r}.png'
        if not os.path.exists(f): print('missing',f);continue
        a=Image.open(f).convert('RGB');w,h=a.size;x=round(w*(1-1012.5/1080)/2);S.paste(a.crop((x,0,w-x,h)).resize((W,H),3),(c*(W+4),r*(H+4)))
S.save('in/grid.png')
S=Image.new('RGB',(430*5,537),'white')
for i in range(5):
    f=f'in/ig-b{i}/b{i}.png'
    if os.path.exists(f): S.paste(Image.open(f).convert('RGB').resize((430,537),3),(i*430,0))
S.save('in/swipe.png')
