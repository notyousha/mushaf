from PIL import Image,ImageDraw;import glob
fs=sorted(glob.glob('in/film/*.png'))[4:100];S=Image.new('RGB',(10*240,5*214));d=ImageDraw.Draw(S)
for i,f in enumerate((fs[:20]+fs[20:80:2])[:50]):
    a=Image.open(f);w,h=a.size;a=a.crop((0,h//2-w*4//9,w,h//2+w*4//9)).resize((240,213),3);S.paste(a,(i%10*240,i//10*214));d.text((i%10*240+4,i//10*214+2),f[-8:-4],fill='#888')
S.save('s/film-sheet.png')
