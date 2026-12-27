# python -I web/strip.py : s/web/row.png (the new row on top of the grid, with Instagram's side trim) and s/web/swipes.png (each swipe post laid flat)
import os
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));P=lambda k:Image.open(f'{R}/s/web/plates/{k}.png').convert('RGB')
w,h=405,506;S=Image.new('RGB',(5*w,3*(h+8)),'white')
for y,L in enumerate((['c0','c1','c2','c3','c4'],['l0','l1','l2','l3'],['r0','r1','r2'])):
    for x,k in enumerate(L): S.paste(P(k).resize((w,h),1),(x*w,y*(h+8)))
S.save(R+'/s/web/swipes.png')
W,H=540,675;t=round(W*34/1080);g=W-2*t;O=Image.new('RGB',(3*g+8,2*(H+4)),'white')
for y,L in enumerate((['l0','r0','c0'],['00','10','20'])):
    for x,k in enumerate(L):
        f=P(k) if y==0 else Image.open(f'{R}/final/{k}/{k}.png').convert('RGB');O.paste(f.resize((W,H),1).crop((t,0,W-t,H)),(x*(g+4),y*(H+4)))
O.save(R+'/s/web/row.png')
