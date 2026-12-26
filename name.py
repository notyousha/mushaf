# The Arabic name in its own type (Cairo, with its vowel marks), shaped by HarfBuzz, with the book at its head.
import uharfbuzz as hb, numpy as np
from PIL import Image, ImageDraw
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
T=''.join(map(chr,(0x627,0x644,0x652,0x645,0x64E,0x648,0x652,0x639,0x650,0x638,0x64E,0x629)))
F=TTFont('a/cairo600.ttf');gs=F.getGlyphSet();f=hb.Font(hb.Face(hb.Blob.from_file_path('a/cairo600.ttf')));b=hb.Buffer();b.add_str(T);b.guess_segment_properties();hb.shape(f,b)
K=.8;SS=3;x=0;C=[];order=F.getGlyphOrder()
for i,p in zip(b.glyph_infos,b.glyph_positions):
    assert i.codepoint; pen=DecomposingRecordingPen(gs);gs[order[i.codepoint]].draw(pen);c=[]
    for op,a in pen.value:
        if op=='moveTo': c=[a[0]]
        elif op=='lineTo': c.append(a[0])
        elif op=='qCurveTo':
            q=[c[-1]]+list(a)
            for k in range(1,len(q)-1):
                e=q[-1] if k==len(q)-2 else ((q[k][0]+q[k+1][0])/2,(q[k][1]+q[k+1][1])/2);s=c[-1];c+=[tuple((1-t)**2*s[j]+2*t*(1-t)*q[k][j]+t*t*e[j] for j in (0,1)) for t in np.linspace(0,1,13)[1:]]
        elif op=='curveTo': s=c[-1];c+=[tuple((1-t)**3*s[j]+3*t*(1-t)**2*a[0][j]+3*t*t*(1-t)*a[1][j]+t**3*a[2][j] for j in (0,1)) for t in np.linspace(0,1,17)[1:]]
        elif op=='closePath': C.append([(u+x+p.x_offset,v+p.y_offset) for u,v in c])
    x+=p.x_advance
A=np.concatenate(C);x0,y0=A.min(0);x1,y1=A.max(0);k=K*1000/F['head'].unitsPerEm*SS;W,H=int((x1-x0)*k)+1,int((y1-y0)*k)+1
from shapely.geometry import LineString
from shapely.ops import unary_union, polygonize
def winding(px,py):
    n=0
    for c in C:
        for (ax,ay),(bx,by) in zip(c,c[1:]+c[:1]):
            if (ay<=py)!=(by<=py) and ax+(py-ay)*(bx-ax)/(by-ay)>px: n+=1 if by>ay else -1
    return n
im=Image.new('L',(W,H));dr=ImageDraw.Draw(im);to=lambda q:[((u-x0)*k,(y1-v)*k) for u,v in q.coords]
ok=unary_union([g for g in polygonize(unary_union([LineString(c+c[:1]) for c in C])) if (lambda p:winding(p.x,p.y))(g.representative_point())])
for g in getattr(ok,'geoms',[ok]):
    dr.polygon(to(g.exterior),fill=255)
    for h in g.interiors: dr.polygon(to(h),fill=0)
wind=np.asarray(im)
t=Image.fromarray(wind).resize((W//SS,H//SS),Image.LANCZOS);w,h=t.size
# letters as white as the reference's, a shade cooler toward the foot
g=np.linspace(0,1,h)[:,None,None];col=np.broadcast_to((1-g)*np.array([255,255,255])+g*np.array([226,228,238]),(h,w,3)).astype(np.uint8)
txt=Image.merge('RGBA',(*Image.fromarray(col).split(),t))
base=int((y1-0)*K*1000/F['head'].unitsPerEm);cap=int(F['OS/2'].sCapHeight*K*1000/F['head'].unitsPerEm) if F['OS/2'].sCapHeight else int(700*K)
mk=Image.open('a/mark.png').convert('RGBA');mh=int(cap*1.12);mk=mk.resize((mk.width*mh//mk.height,mh),Image.LANCZOS);gap=int(cap*.30);cv=Image.new('RGBA',(w+gap+mk.width,h))
cv.paste(txt,(0,0));cv.paste(mk,(w+gap,base-cap-int(cap*.03)));
# centred on the line of letters, not on the marks above it
mid=base-cap//2;pad=max(mid,h-mid);o=Image.new('RGBA',(cv.width,2*pad));o.paste(cv,(0,pad-mid));o.save('a/name.png');z=Image.new('RGB',o.size,'black');z.paste(o,mask=o.split()[3]);z.resize((o.width//3,o.height//3)).save('in/n.png');print(o.size)
