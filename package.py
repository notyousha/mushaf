import os,glob
from PIL import Image,ImageCms
O=os.path.expanduser('~/Downloads/Al-Mauiza Instagram/');sr=ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
A,B=O+'1 - Connected grid, 9 posts/',O+'2 - Burgundy swipe post, 5 slides/'
for d in (A,B): os.makedirs(d,exist_ok=True)
grid=[('22','your-quran-your-way'),('12','everything-for-everyone'),('02','every-letter-matters'),('21','two-sacred-cities'),('11','made-for-the-ummah'),('01','it-listens-you-recite'),('20','from-the-page-to-the-heart'),('10','decades-of-ramadan'),('00','airplane-mode')]
SW={'21':'m','20':'h','10':'d','00':'a'}   # these four of the nine are swipe posts: their covers, then four slides
def one(k,out):
    a=Image.open(f'final/{k}/{k}.png').convert('RGB');assert a.size==(2160,2700),(k,a.size);a.save(out,quality=97,subsampling=0,icc_profile=sr);return a.resize((1080,1350),Image.LANCZOS)
def strip(L): s=Image.new('RGB',(len(L)*720,900)); [s.paste(a.resize((720,900),Image.LANCZOS),(i*720,0)) for i,a in enumerate(L)]; return s
g=Image.new('RGB',(3*1012+16,3*1350+16),'white');rows=[]
for i,(k,n) in enumerate(grid,1):
    if k in SW:
        d=f'{A}{i} - {n} (swipe, 5 slides)/';os.makedirs(d,exist_ok=True);old=f'{A}{i} - {n}.jpg'
        L=[one(t,f'{d}{j}.jpg') for j,t in enumerate([k]+[SW[k]+str(q) for q in (1,2,3,4)],1)];a=L[0];rows.append(strip(L))
        if os.path.exists(old): os.remove(old)      # the same cover, now inside its folder as 1.jpg
    else: a=one(k,f'{A}{i} - {n}.jpg')
    g.paste(a.crop((34,0,1046,1350)),(int(k[0])*1020,int(k[1])*1358))
g.save(O+'How the grid will look.jpg',quality=93)
rows.insert(0,strip([one(f'b{i}',f'{B}{i+1}.jpg') for i in range(5)]))
s=Image.new('RGB',(3600,920*len(rows)-20),'white'); [s.paste(r,(0,920*i)) for i,r in enumerate(rows)]
s.save(O+'How the swipe posts join.jpg',quality=93)
if os.path.exists(O+'How the swipe post joins.jpg'): os.remove(O+'How the swipe post joins.jpg')
# the new features, a row of three swipe posts: z sits on the right, so it goes up first
C=O+'8 - New features, 3 posts/';rows=[];row=Image.new('RGB',(3*1012+16,1350),'white')
for i,(t,n) in enumerate((('z','understand-the-khutbah'),('y','every-ayah-is-a-petal'),('x','makkah-from-above')),1):
    d=f'{C}{i} - {n} (swipe, 5 slides)/';os.makedirs(d,exist_ok=True);L=[one(f'{t}{j}',f'{d}{j+1}.jpg') for j in range(5)]
    rows.append(strip(L));row.paste(L[0].crop((34,0,1046,1350)),('xyz'.index(t)*1020,0))
row.save(C+'How the new row will look.jpg',quality=93)
s=Image.new('RGB',(3600,920*3-20),'white'); [s.paste(r,(0,920*i)) for i,r in enumerate(rows)];s.save(C+'How the swipe posts join.jpg',quality=93)
import shutil;shutil.copy('readme.txt',O+'READ ME - order and captions.txt')
