import sys,glob,os
from PIL import Image
d,o,n=sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else 9
f=sorted(glob.glob(d+'/*.jpg')); 
for s in range(0,len(f),2*n):
    g=f[s:s+2*n]; W=Image.new('RGB',(n*222,2*396),(70,0,0))
    for k,i in enumerate(g): W.paste(Image.open(i).resize((220,391)),((k%n)*222,k//n*396))
    W.save(f'{o}{s//(2*n)}.jpg',quality=92); print(o,s//(2*n),[os.path.basename(x)[:-4] for x in g])
