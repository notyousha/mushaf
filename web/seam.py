# python -I web/seam.py : lifts the cream at the foot of the cover to exactly the colour the post below begins with
import numpy as np
from PIL import Image
f='s/web/pull-52058787125/web-c0-2-110/c0.png';a=np.asarray(Image.open(f).convert('RGB')).astype(np.float32);b=np.asarray(Image.open('final/20/20.png').convert('RGB')).astype(np.float32)
H,W=a.shape[:2];d=b[:8].mean((0,1))-a[-8:,W//4:W*3//4].mean((0,1));y=np.clip((np.arange(H)/H-.885)/.105,0,1);y=(y*y*(3-2*y))[:,None,None];m=np.clip((a[...,2:]-110)/60,0,1)
o=(a+d*y*m).clip(0,255).round().astype(np.uint8);Image.fromarray(o).save('s/web/plates/c0.png');print('step',d.round(1),'left',np.abs(o[-3:,300:-60].astype(float).mean((0))-b[:3,300:-60].mean(0)).max().round(1))
