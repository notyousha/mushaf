# reads the finished reel back: streams, length, loudness over time, and frames beside the reference
import subprocess as P,glob,os,numpy as np,cv2,re
FF="C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"
f=glob.glob(os.path.expanduser('~/Downloads/Al-Mauiza Instagram/3*/*1080x1920*.mp4'))[0]
t=P.run([FF,'-i',f,'-af','volumedetect,ebur128=peak=true','-f','null','-'],capture_output=True,text=True,errors='ignore').stderr
print('\n'.join(l.strip() for l in t.splitlines() if re.search(r'Duration|Stream #0:.*(Video|Audio)|max_volume|mean_volume|I: |Peak: ',l) and 'pcm' not in l and 'wrapped' not in l)[-900:])
def pcm(p): return np.frombuffer(P.run([FF,'-v','error','-i',p,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32)
for n,p in (('mine',f),('ref','s/ref.mp4')):
    a=pcm(p); r=[20*np.log10(np.sqrt((a[i:i+12000]**2).mean())+1e-6) for i in range(0,len(a)-6000,12000)]; print(n,round(len(a)/48000,2),'s',' '.join('%d'%x for x in r[:20]))
S=np.zeros((2*480,8*270,3),np.uint8)
for row,p in enumerate((f,'s/ref.mp4')):
    c=cv2.VideoCapture(p); d=c.get(7)/c.get(5); print(p[-12:],c.get(3),c.get(4),c.get(5),c.get(7))
    for i,s in enumerate((.3,.75,1.2,1.6,2.0,2.5,3.1,3.9)):
        c.set(cv2.CAP_PROP_POS_MSEC,s*1000); ok,im=c.read()
        if ok: h,w=im.shape[:2]; k=min(270/w,480/h); im=cv2.resize(im,(int(w*k),int(h*k))); S[row*480:row*480+im.shape[0],i*270:i*270+im.shape[1]]=im
cv2.imwrite('s/z.png',S)
