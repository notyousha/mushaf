import os,glob
from PIL import Image,ImageCms
O=os.path.expanduser('~/Downloads/Al-Mauiza Instagram/');sr=ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
A,B,C=O+'1 - Connected grid, 9 posts/',O+'2 - Burgundy swipe post, 5 slides/',O+'3 - Glass logo reel/'
for d in (A,B,C): os.makedirs(d,exist_ok=True)
grid=[('22','your-quran-your-way'),('12','everything-for-everyone'),('02','every-letter-matters'),('21','two-sacred-cities'),('11','made-for-the-ummah'),('01','it-listens-you-recite'),('20','from-the-page-to-the-heart'),('10','decades-of-ramadan'),('00','airplane-mode')]
def one(k,out):
    a=Image.open(glob.glob(f'final/**/{k}.png',recursive=True)[0]).convert('RGB');assert a.size==(2160,2700),(k,a.size);a.save(out,quality=97,subsampling=0,icc_profile=sr);return a
g=Image.new('RGB',(3*1012+16,3*1350+16),'white')
for i,(k,n) in enumerate(grid,1):
    a=one(k,f'{A}{i} - {n}.jpg').resize((1080,1350),Image.LANCZOS).crop((34,0,1046,1350));g.paste(a,(int(k[0])*1020,int(k[1])*1358))
g.save(O+'How the grid will look.jpg',quality=93)
s=Image.new('RGB',(5*1080,1350))
for i in range(5): s.paste(one(f'b{i}',f'{B}{i+1}.jpg').resize((1080,1350),Image.LANCZOS),(i*1080,0))
s.save(O+'How the swipe post joins.jpg',quality=93)
