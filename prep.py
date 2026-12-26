# Real screens, given the iPhone's own status bar and Dynamic Island.
import os
from PIL import Image,ImageDraw,ImageFont
H=os.path.expanduser('~');S=H+'/AppData/Local/Temp/claude/s/770591620132/scratchpad/raw/';A=H+'/Al-Mauiza-Campaign/Assets/hi/'
def bar(im,ink):
    d=ImageDraw.Draw(im);f=ImageFont.truetype('a/fig600.ttf',50);d.text((228,100),'9:41',font=f,fill=ink,anchor='mm')
    d.rounded_rectangle((470,42,850,154),56,fill=(0,0,0))
    for i,h in enumerate((14,21,28,35)): d.rounded_rectangle((1000+i*16,116-h,1011+i*16,116),3,fill=ink)
    for r in (34,22,10): d.pieslice((1100-r,113-r,1100+r,113+r),225,315,fill=ink) if r==10 else d.arc((1100-r,113-r,1100+r,113+r),225,315,fill=ink,width=8)
    d.rounded_rectangle((1150,82,1212,115),10,outline=ink,width=4);d.rounded_rectangle((1156,88,1206,109),5,fill=ink);d.rounded_rectangle((1215,92,1220,105),2,fill=ink)
    return im
for n in 'archive hifz home madinah makkah mistakes page-dark page player recite reciters studio words'.split():
    im=Image.open(S+f'phone/en/raw-{n}.png').convert('RGB');lum=sum(im.getpixel((60,90)))
    bar(im,(20,20,22) if lum>380 else (255,255,255)).save(f'a/p-{n}.jpg',quality=94)
for n in ('dark-taj604','dark-hue-black-green','dark-theme-black-violet','dark-theme-blue-blue'):
    im=Image.open(A+n+'.png').convert('RGB');im=im.resize((1320,round(im.height*1320/im.width)),3)
    c=im.getpixel((8,im.height-8)) if 'blue-blue' not in n else im.getpixel((8,4))
    o=Image.new('RGB',(1320,2868),c);o.paste(im,(0,2868-im.height))
    bar(o,(20,20,22) if sum(c)>380 else (255,255,255)).save('a/p-'+n[5:]+'.jpg',quality=94)
for n in 'home madinah makkah page studio archive recite'.split(): Image.open(S+f'desk/en/desk-{n}.png').convert('RGB').save(f'a/d-{n}.jpg',quality=93)
Image.open(H+'/mauiza-reveal/assets/mark.png').save('a/mark.png')
for a,n in (('black-rose-recite5','rosedark'),('black-violet-recite3','violetdark'),('rose-rose-recite5','rose'),('rose-violet-recite5','roseviolet'),('rose-rose-card','rosecard'),('black-violet-card','violetcard'),('black-rose-card','rosedarkcard')):
    im=Image.open(f's/shots-{"-".join(a.split("-")[:2])}/{a}.png').convert('RGB');assert im.size==(1320,2868),im.size
    bar(im,(20,20,22) if a.startswith('rose') else (255,255,255)).save(f'a/p-{n}.jpg',quality=94)
