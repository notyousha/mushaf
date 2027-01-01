import json
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon
from shapely.ops import unary_union
F=TTFont('a/fig600.ttf');gs=F.getGlyphSet();cm=F.getBestCmap();out={}
def pts(ch):
    p=DecomposingRecordingPen(gs);gs[cm[ord(ch)]].draw(p);C=[];c=[]
    for op,a in p.value:
        if op=='moveTo': c=[a[0]]
        elif op=='lineTo': c.append(a[0])
        elif op=='qCurveTo':
            q=[c[-1]]+list(a)
            for i in range(1,len(q)-1):
                e=q[-1] if i==len(q)-2 else ((q[i][0]+q[i+1][0])/2,(q[i][1]+q[i+1][1])/2);s=c[-1]
                c+=[((1-t)**2*s[0]+2*t*(1-t)*q[i][0]+t*t*e[0],(1-t)**2*s[1]+2*t*(1-t)*q[i][1]+t*t*e[1]) for t in [k/10 for k in range(1,11)]]
        elif op=='curveTo':
            s=c[-1];c+=[tuple((1-t)**3*s[j]+3*t*(1-t)**2*a[0][j]+3*t*t*(1-t)*a[1][j]+t**3*a[2][j] for j in (0,1)) for t in [k/12 for k in range(1,13)]]
        elif op=='closePath': C.append(c)
    return C,gs[cm[ord(ch)]].width
area=lambda c:sum(c[i][0]*c[(i+1)%len(c)][1]-c[(i+1)%len(c)][0]*c[i][1] for i in range(len(c)))/2
for word in ('$0','1447','114','55'):
    x=0;L=[]
    for ch in word:
        C,w=pts(ch);big=max(C,key=lambda c:abs(area(c)));sg=area(big)>0
        s=unary_union([Polygon(c).buffer(0) for c in C if (area(c)>0)==sg])
        for c in C:
            if (area(c)>0)!=sg: s=s.difference(Polygon(c).buffer(0))
        s=s.buffer(-14).buffer(28).buffer(-14)     # corners eased, as poured glass has
        for g in (s.geoms if s.geom_type=='MultiPolygon' else [s]):
            r=lambda q:[(round((a+x)/1000,4),round(b/1000,4)) for a,b in list(q.simplify(.6).coords)[:-1]]
            L.append([r(g.exterior)]+[r(h) for h in g.interiors])
        x+=w*.95
    out[word]={'w':x/1000,'s':L}; print(word,[(len(p),[len(q) for q in p]) for p in L],F['head'].unitsPerEm)
json.dump(out,open('a/letters.json','w'))
