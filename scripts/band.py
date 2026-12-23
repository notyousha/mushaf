# The surah band: an own drawing in the manner of printed mushafs. Vine scrolls from Archimedean spirals, leaves, two rosettes.
import math
def smooth(p):
    d=f"M{p[0][0]:.1f} {p[0][1]:.1f}"
    for i in range(len(p)-1):
        a=p[max(0,i-1)];b=p[i];c=p[i+1];e=p[min(len(p)-1,i+2)]
        d+=f"C{b[0]+(c[0]-a[0])/6:.1f} {b[1]+(c[1]-a[1])/6:.1f} {c[0]-(e[0]-b[0])/6:.1f} {c[1]-(e[1]-b[1])/6:.1f} {c[0]:.1f} {c[1]:.1f}"
    return d
def spiral(cx,cy,r0,r1,a0,turns,flip):
    n=int(8*turns)+1
    return [(cx+(r0+(r1-r0)*i/n)*math.cos(a0+flip*turns*2*math.pi*i/n),cy+(r0+(r1-r0)*i/n)*math.sin(a0+flip*turns*2*math.pi*i/n)) for i in range(n+1)]
def leaf(x,y,a,l,w):
    c,s=math.cos(a),math.sin(a); f=lambda u,v:f"{x+u*c-v*s:.1f} {y+u*s+v*c:.1f}"
    return f"M{f(0,0)}C{f(l*.2,-w)} {f(l*.7,-w)} {f(l,0)}C{f(l*.7,w*.75)} {f(l*.25,w*.8)} {f(0,0)}Z"
def flower(x,y,r):
    return "".join(leaf(x,y,k*math.pi*2/5+.3,r,r*.42) for k in range(5))
def scroll(cx,cy,flip,up):
    """One curl with leaves outside it and a flower at its heart."""
    a0=.6*flip
    p=spiral(cx,cy,2.6,9.6,a0,1.45,flip*up)
    line=smooth(p); fill=flower(cx,cy,4.1)
    for i in range(3,len(p)-1,2):
        x,y=p[i]; t=math.atan2(p[i+1][1]-p[i-1][1],p[i+1][0]-p[i-1][0]); out=-flip*up
        fill+=leaf(x,y,t+out*.75,5.2 if i>5 else 3.4,1.35)
        if i>6: fill+=leaf(x,y,t-out*2.35,3.6,1.1)
    return line,fill,p[-1]
def panel(x0,x1):
    L=F=""; n=4; w=(x1-x0)/n; prev=None
    # a vine runs along the panel, one curl above and one below by turns
    vine=[(x0+w*n*i/32,30+7.5*math.sin(i/32*math.pi*n)) for i in range(33)]
    L+=smooth(vine)
    for i in range(n):
        cx=x0+w*(i+.5); s=1 if i%2 else -1
        a,b,_=scroll(cx,30+s*-8.2 if False else 30-s*10.5,1 if i%2 else -1,1); L+=a;F+=b
        # what is left on the vine's other side
        y=30+s*14; F+=leaf(cx,y+s*5,-math.pi/2*s,11,2.6)+leaf(cx,y+s*3,-math.pi/2*s-1,8,2)+leaf(cx,y+s*3,-math.pi/2*s+1,8,2)
        F+=leaf(cx-w*.36,y+s*3.4,-s*.9,6.5,1.7)+leaf(cx+w*.36,y+s*3.4,math.pi+s*.9,6.5,1.7)
    return L,F
def svg():
    s='<rect x="1.3" y="1.3" width="497.4" height="57.4" stroke-width="2.4"/><rect x="4.8" y="4.8" width="490.4" height="50.4" stroke-width=".8"/>'
    c='M158 8.4H342C346 12.6 351 13.2 357 13.2C371 14.4 380 21 384 30C380 39 371 45.6 357 46.8C351 46.8 346 47.4 342 51.6H158C154 47.4 149 46.8 143 46.8C129 45.6 120 39 116 30C120 21 129 14.4 143 13.2C149 13.2 154 12.6 158 8.4Z'
    c2='M160 11.6H340C345 16 351 16.4 356.6 16.4C368 17.4 376 22.6 379.6 30C376 37.4 368 42.6 356.6 43.6C351 43.6 345 44 340 48.4H160C155 44 149 43.6 143.4 43.6C132 42.6 124 37.4 120.4 30C124 22.6 132 17.4 143.4 16.4C149 16.4 155 16 160 11.6Z'
    s+=f'<path d="{c}" stroke-width="1.6"/><path d="{c2}" stroke-width=".7"/>'
    F=''
    for m in(1,-1):
        X=lambda x:x if m==1 else 500-x
        x=X(98)
        s+=f'<circle cx="{x}" cy="30" r="15.4" stroke-width="1.5"/><circle cx="{x}" cy="30" r="12.6" stroke-width=".7"/><circle cx="{x}" cy="30" r="3.4" stroke-width=".8"/>'
        s+='<path d="'+"".join(leaf(x+3.6*math.cos(k*math.pi/6),30+3.6*math.sin(k*math.pi/6),k*math.pi/6,8.6,1.9) for k in range(12))+'" stroke-width=".6"/>'
        F+=f'M{x-1.4} 30a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0'
        for sy in(1,-1):
            y=lambda v:30+sy*v
            F+=leaf(x,y(24.4),-sy*math.pi/2 if False else 0,9,2.2)+leaf(x,y(24.4),math.pi,9,2.2)+leaf(x,y(23.6),-sy*math.pi/2,6,1.8)
            F+=leaf(x+m*19.5,y(20.5),-sy*.7 if m==1 else math.pi+sy*.7,11,2.3)+leaf(x+m*19.5,y(20.5),(math.pi/2*sy)+m*-.3,4,1.5)+leaf(x+m*16.6,y(16),sy*.95 if m==1 else math.pi-sy*.95,8,1.9)
    L1,F1=panel(8,79)
    s+=f'<g id="p"><path d="{L1}" stroke-width=".95"/><path d="{F1}" fill="black" stroke="none"/></g><g transform="matrix(-1 0 0 1 500 0)"><path d="{L1}" stroke-width=".95"/><path d="{F1}" fill="black" stroke="none"/></g>'
    s+=f'<path d="{F}" fill="black" stroke="none"/><path d="M81.4 5V55M418.6 5V55" stroke-width=".8"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 60" preserveAspectRatio="none" fill="none" stroke="black">{s}</svg>'
if __name__ == '__main__':
    open('src/v2/band.svg', 'w', newline='\n').write(svg())
