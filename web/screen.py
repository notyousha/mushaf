# The site's picture with its frame: Safari's bar on the Mac (1440x900), the status bar on the phone (880x1912).
import os,numpy as np
from PIL import Image,ImageFilter
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));A=R+'/a/w/';art={n:Image.open(A+n+'.png').convert('RGBA') for n in ('safari','status-w','status-k')}
def screen(f):
    m=Image.open(f).convert('RGB')
    if m.width==1440: o=Image.new('RGB',(1440,900));o.paste(m,(0,56));o.paste(art['safari'].convert('RGB'),(0,0));return o
    o=Image.new('RGB',(880,1912));top=m.crop((0,0,880,6)).resize((880,1),Image.BOX).resize((880,108));
    if '/c3/' in f.replace(os.sep,'/'): top=top.resize((9,1),Image.BOX).resize((880,108),Image.BICUBIC)     # the tour scrolls: letters under the clock would smear into lines
    o.paste(top,(0,0));o.paste(m,(0,108))   # the page's top row carried up behind the clock
    a=art['status-k' if np.asarray(top.convert('L')).mean()>120 else 'status-w'];o.paste(a,(0,0),a);return o
if __name__=='__main__':     # stills for the 3D scene
    import sys
    for c,f,n in (('c1',0,'c1'),('c1',int(os.environ.get('C2','95')),'c2m'),('c3',0,'c2p'),('c3',0,'c3'),('l0',0,'l0'),('l1',0,'l1'),('l2',0,'l2'),('r0',0,'r0'),('r1',0,'r1')):
        p=f'{R}/s/web/{c}/{f:04d}.jpg'
        if os.path.exists(p): screen(p).save(A+n+'.jpg',quality=93)
        else: print('missing',c,f)
