# python web/comp.py TILE [STEP] : lays the filmed site into the still 3D picture (or the turning globe) and writes s/web/mp4/TILE.mp4, 1440x1800, 30 a second, ending where it began.
import sys,os,glob,json,subprocess,numpy as np,cv2,imageio_ffmpeg
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from screen import screen,R
t=sys.argv[1];step=int(sys.argv[2]) if len(sys.argv)>2 else 1;W,H=1440,1800;D=R+'/s/web/';os.makedirs(D+'mp4',exist_ok=True)
plate=np.asarray(Image.open(f'{D}plates/{t}.png').convert('RGB').resize((W,H),Image.LANCZOS)).astype(np.float32)
if t=='c0':
    F=sorted(glob.glob(D+'globe/g*.png'));w,h=Image.open(F[0]).size;x0=round(.16*W);y0=H-round(.66*H)   # the piece of the picture that was drawn again
    e=np.minimum(np.minimum.outer(np.minimum(np.arange(h),np.arange(h)[::-1]),np.full(w,9999)),np.minimum(np.arange(w),np.arange(w)[::-1])[None]);k=np.clip(e/24,0,1)[...,None].astype(np.float32)
    def pic(i): o=plate.copy();o[y0:y0+h,x0:x0+w]=o[y0:y0+h,x0:x0+w]*(1-k)+np.asarray(Image.open(F[i]).convert('RGB')).astype(np.float32)*k;return o
    order=[(i,None,0) for i in range(len(F))]
else:
    F=sorted(glob.glob(f'{D}{t}/*.jpg'));c=np.float32(next(iter(json.load(open(f'{D}plates/{t}.json')).values())))*[W,H]
    sw,sh=screen(F[0]).size;tw=int(np.hypot(*(c[1]-c[0]))*1.25);th=tw*sh//sw;M=cv2.getAffineTransform(np.float32([[0,0],[tw,0],[0,th]]),np.float32(c))
    r=int(tw*(.158 if sw==880 else .0125));m=np.zeros((th*2,tw*2),np.uint8);cv2.rectangle(m,(2*r,0),(2*(tw-r),2*th),255,-1);cv2.rectangle(m,(0,2*r),(2*tw,2*(th-r)),255,-1)
    for x in (r,tw-r):
        for y in (r,th-r): cv2.circle(m,(2*x,2*y),2*r,255,-1,cv2.LINE_AA)
    k=cv2.warpAffine(cv2.resize(m,(tw,th),interpolation=cv2.INTER_AREA),M,(W,H),flags=cv2.INTER_LINEAR)[...,None].astype(np.float32)/255
    def pic(i): return plate*(1-k)+cv2.warpAffine(np.asarray(screen(F[i]).resize((tw,th),Image.LANCZOS)),M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)*k
    n=len(F);X=15;L=n-X;order=[(i,None,0) for i in range(X,L)]+[(L+i,i,(i+1)/(X+1)) for i in range(X)]     # the last half second melts into the first picture
p=subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(30/step),'-i','-','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-shortest','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','medium','-crf','14','-r','30','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-c:a','aac','-b:a','96k','-movflags','+faststart',f'{D}mp4/{t}.mp4'],stdin=subprocess.PIPE)
for a,b,u in order[::step]:
    o=pic(a)
    if b is not None: o=o*(1-u)+pic(b)*u
    p.stdin.write(o.clip(0,255).round().astype(np.uint8).tobytes())
p.stdin.close();assert p.wait()==0;print(t,len(order),'frames',round(os.path.getsize(f'{D}mp4/{t}.mp4')/1e6,1),'MB')
