# The new screens, named as the scenes want them. Apple's simulator draws the status bar and island itself; the browser's pictures are given one.
import glob,os
from PIL import Image,ImageDraw
import importlib.util
src=open('prep.py').read().split('\nfor n in')[0]; exec(src)      # bar(): the iPhone's own status bar
F={os.path.basename(f)[:-4]:f for f in glob.glob('s5/ok/*.png')+glob.glob('s5/web-[0-4]/*.png')}   # s5/ok: each file named for what it really shows
SIM={'p-makkah':'dmakkah','n-makkah':'dmakkah','n-madinahdark':'dmadinah','n-madinah':'lmadinah','n-daily':'daily','n-surah':'surah','p-archive':'years','p-years33':'oldest','p-rings':'yearsmd','p-reciters':'reciters',
 'n-flowers':'flowers','n-flowerlist':'flowerlist','n-mulk':'mulk','n-kahf':'kahf','p-play12':'rahman','p-player':'dkahf','n-khutbah':'words','n-sentences':'sent','n-urdu':'urdu','n-duas':'duas','p-ayah':'ayah55','p-who':'who','p-fath':'fath','p-exam':'exam',
 'p-offline':'offline','p-mistakes':'mistakes','p-hifz':'hifz','p-taj604':'taj','p-words':'w562','p-rosecard':'rosecard','p-violetcard':'violetcard'}
WEB={'p-recite':'rec-cream-gold-4','p-rose':'rec-rose-rose-4','p-violetdark':'rec-black-violet-5','p-rosedark':'rec-black-rose-5'}
miss=[]
for k,v in SIM.items():
    if v not in F: miss.append(v); continue
    im=Image.open(F[v]).convert('RGB'); assert im.size==(1320,2868),(v,im.size)
    im.save(f'a/{k}.jpg',quality=96,subsampling=0)
for k,v in WEB.items():
    im=Image.open(F[v]).convert('RGB'); assert im.size==(1320,2868); bar(im,(20,20,22) if sum(im.getpixel((60,90)))>380 else (255,255,255)).save(f'a/{k}.jpg',quality=96,subsampling=0)
Image.open(F['mac-light-page']).convert('RGB').save('a/d-page.jpg',quality=95,subsampling=0)
print('missing',miss)
