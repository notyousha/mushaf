# python -I web/deliver.py : the finished posts, in order, into Downloads
import os,shutil
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));D=os.path.expanduser('~/Downloads/Al-Mauiza Instagram/5 - Website launch (3 swipe posts)');os.makedirs(D,exist_ok=True)
for f,L in (('1 - RIGHT - post this first',('r0','r1','r2')),('2 - MIDDLE - post this second',('c0','c1','c2','c3','c4')),('3 - LEFT - post this last',('l0','l1','l2','l3'))):
    os.makedirs(f'{D}/{f}',exist_ok=True)
    for i,k in enumerate(L,1):
        v=f'{R}/s/web/mp4/{k}.mp4'
        if k in ('c2','c4','l3','r2'): Image.open(f'{R}/s/web/plates/{k}.png').convert('RGB').save(f'{D}/{f}/{i}.jpg',quality=95,subsampling=0)
        else: shutil.copy(v,f'{D}/{f}/{i}.mp4')
shutil.copy(R+'/web/captions.txt',D+'/READ ME - order and captions.txt')
for a,b in (('row','How the new row sits on your grid'),('swipes','How each swipe post joins')): Image.open(f'{R}/s/web/{a}.png').save(f'{D}/{b}.jpg',quality=92)
for p,_,F in os.walk(D):
    for x in F: print(os.path.relpath(os.path.join(p,x),D),round(os.path.getsize(os.path.join(p,x))/1e6,1),'MB')
