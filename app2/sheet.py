# python -I app2/sheet.py OUT GLOB... : pictures on one sheet, small, with their names
import glob,os,sys
from PIL import Image,ImageDraw
fs=sorted(f for g in sys.argv[2:] for f in glob.glob(g));c=min(9,len(fs));w,h=250,545
s=Image.new('RGB',(c*w,-(-len(fs)//c)*(h+14)),'#555');d=ImageDraw.Draw(s)
for n,f in enumerate(fs):
    im=Image.open(f).convert('RGB');z=im.size;im.thumbnail((w-6,h));s.paste(im,(n%c*w,n//c*(h+14)+13));d.text((n%c*w,n//c*(h+14)),f'{os.path.basename(f)[:-4][:32]} {z[0]}',fill='white')
s.save(sys.argv[1]);print(len(fs))
