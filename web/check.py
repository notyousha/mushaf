# python web/check.py : every delivered video: size, length, frame rate, frames that jump, the loop, and the edges that join the next slide
import cv2,glob,os,numpy as np,subprocess,imageio_ffmpeg
D=os.path.expanduser('~/Downloads/Al-Mauiza Instagram/5 - Website launch')
for f in sorted(glob.glob(D+'/*/*.mp4')):
    c=cv2.VideoCapture(f);n=0;p=None;d=[];first=None;e=0
    while True:
        ok,m=c.read()
        if not ok: break
        s=cv2.resize(m,(180,225),interpolation=cv2.INTER_AREA).astype(np.float32);first=s if first is None else first
        if p is not None: d.append(np.abs(s-p).mean())
        e=max(e,np.abs(s[:,[0,-1]]-first[:,[0,-1]]).mean());p=s;n+=1
    print(os.path.relpath(f,D)[:22],int(c.get(3)),int(c.get(4)),round(c.get(5),2),'fps',n,'frames',round(n/c.get(5),1),'s | biggest step',round(max(d),1),'at',int(np.argmax(d)),'usual',round(float(np.median(d)),2),'| loop',round(float(np.abs(p-first).mean()),2),'| edges move',round(float(e),2))
