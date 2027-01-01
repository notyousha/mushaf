# python -I post/ready.py NAME LETTER : five finals to Instagram's size, one check sheet
import glob,sys
from PIL import Image,ImageCms
n,t=sys.argv[1:]; sr=ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes(); s=Image.new('RGB',(5*440,550)); z=Image.new('RGB',(2000,1400))
for i in range(5):
    im=Image.open(glob.glob(f's5/fin/{t}{i}/**/{t}{i}.png',recursive=True)[0]).convert('RGB'); assert im.size==(2160,2700)
    im.resize((1440,1800),Image.LANCZOS).save(f'post/{n}-{i+1}.jpg',quality=96,subsampling=0,icc_profile=sr); s.paste(im.resize((440,550),1),(i*440,0))
    if i<4: z.paste(im.crop((580,1400,1580,2100)),(i%2*1000,i//2*700))
s.save(f's5/f-{n}.png'); z.save(f's5/z-{n}.png'); print('made',n)
