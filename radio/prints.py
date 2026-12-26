# The film's printed pieces: radio dial, cassette label, film strip, photographs, date card, number drums, coin, and the words on screen.
import os, json, math, numpy as np, uharfbuzz as hb
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageOps
import freetype
H=os.path.expanduser('~'); O='a/'; R=np.random.default_rng(7)
def ar(s,font,size,ink):
    """Arabic shaped by HarfBuzz, drawn by FreeType: an RGBA picture cut to its ink."""
    f=hb.Font(hb.Face(hb.Blob.from_file_path(font))); f.scale=(size*64,size*64); b=hb.Buffer(); b.add_str(s); b.guess_segment_properties(); hb.shape(f,b)
    face=freetype.Face(font); face.set_pixel_sizes(0,size); W=sum(p.x_advance for p in b.glyph_positions)//64+size*2; M=np.zeros((size*4,W),np.uint8); x=size*64
    for i,p in zip(b.glyph_infos,b.glyph_positions):
        assert i.codepoint,s; face.load_glyph(i.codepoint,freetype.FT_LOAD_RENDER|freetype.FT_LOAD_NO_HINTING); g=face.glyph.bitmap
        if g.width:
            a=np.array(g.buffer,np.uint8).reshape(g.rows,g.pitch)[:,:g.width]; X=(x+p.x_offset)//64+face.glyph.bitmap_left; Y=size*5//2-p.y_offset//64-face.glyph.bitmap_top; q=M[Y:Y+g.rows,X:X+g.width]; np.maximum(q,a,out=q)
        x+=p.x_advance
    im=Image.new('RGBA',(M.shape[1],M.shape[0]),ink); im.putalpha(Image.fromarray(M)); return im.crop(im.getbbox())
def put(im,t,cx,cy): im.paste(t,(round(cx-t.width/2),round(cy-t.height/2)),t)
F=lambda n,s: ImageFont.truetype({'fig':'../a/fig600.ttf','fig5':'../a/fig500.ttf','serif':'../a/DMSerif.ttf','type':'a/SpecialElite-Regular.ttf'}[n],s)
RUQ,RUB,CAI='a/ArefRuqaa-Regular.ttf','a/ArefRuqaa-Bold.ttf','../a/cairo600.ttf'
U=lambda *c:''.join(map(chr,c))
JABER='الشيخ علي جابر'; AYYUB='الشيخ محمد أيوب'; SUDAIS='الشيخ عبد الرحمن السديس'; SHURAIM='الشيخ سعود الشريم'; RAH='رحمه الله'; HARAM='الحرم المكي الشريف'
def paper(w,h,c,rough=9,stain=.10):
    n=R.normal(0,1,(h,w)); big=np.asarray(Image.fromarray((R.random((max(2,h//160),max(2,w//160)))*255).astype(np.uint8)).resize((w,h),3)).astype(float)/255-.5
    a=np.array(c,float)[None,None]*(1+big[...,None]*stain)+n[...,None]*rough*.45; return Image.fromarray(a.clip(0,255).astype(np.uint8))
# ---- the dial: Hijri years, not frequencies
def dial():
    W,Hh=2400,640; im=Image.new('RGB',(W,Hh),(246,214,150)); g=np.asarray(im).astype(float); y,x=np.mgrid[0:Hh,0:W]; g*=(1.0-.42*((x/W-.5)*2)**2-.30*((y/Hh-.5)*2)**2)[...,None]; im=Image.fromarray(g.astype(np.uint8)); d=ImageDraw.Draw(im); ink=(58,18,14)
    for k in range(1400,1451):
        X=150+(k-1400)*42; big=k%10==0; mid=k%5==0; d.line((X,300,X,300-(120 if big else 84 if mid else 52)),fill=ink,width=9 if big else 6 if mid else 4)
        if big: d.text((X,372),str(k),font=F('serif',88),fill=ink,anchor='mm')
    d.line((150,300,2250,300),fill=ink,width=6); put(im,ar('رمضان',RUB,120,ink),330,530); put(im,ar('مكة',RUB,110,(122,26,30)),1200,530); put(im,ar('المدينة',RUB,110,(122,26,30)),1640,530); d.text((2110,530),'AH',font=F('serif',92),fill=ink,anchor='mm'); im.save(O+'dial.jpg',quality=95)
# ---- cassette label
def label():
    W,Hh=2000,900; im=paper(W,Hh,(234,217,188)); d=ImageDraw.Draw(im); red=(122,28,36)
    d.rectangle((0,0,W,96),fill=red); d.text((70,50),'SIDE A',font=F('type',56),fill=(240,224,196),anchor='lm'); d.text((W-70,50),'C-60',font=F('type',56),fill=(240,224,196),anchor='rm')
    for y in (330,560): d.line((70,y,W-70,y),fill=(168,138,106),width=4)
    ink=(26,30,70); put(im,ar(JABER,RUB,190,ink).rotate(1.2,expand=True,resample=3),W/2+140,250); put(im,ar(HARAM,RUQ,150,ink).rotate(.6,expand=True,resample=3),W/2+120,470); d.rectangle((0,Hh-40,W,Hh),fill=red); im.save(O+'label.jpg',quality=95)
# ---- photographs
def sepia(im,k=1):
    g=np.asarray(ImageOps.autocontrast(im.convert('L'),cutoff=.6)).astype(float)/255; c=np.stack([np.interp(g,[0,.5,1],v) for v in([24,160,250],[14,122,232],[10,84,196])],-1); return Image.fromarray(c.astype(np.uint8))
def prints():
    P=H+'/mauiza-radio/photo/'; k=Image.open(P+'kaaba.jpg').convert('RGB'); k=k.crop((300,640,3100,4380)); k=k.resize((1500,2004),3); sepia(k).save(O+'kaaba.jpg',quality=95); c=Image.open(P+'city.jpg').convert('RGB'); c=c.crop((40,60,c.width-60,c.height-40)); c=sepia(c.resize((1800,round(1800*c.height/c.width)),3)); c.save(O+'city.jpg',quality=95)
    w,h=1500,2004; W,Hh=w+160,h+330; im=paper(W,Hh,(240,228,204),7,.06); im.paste(Image.open(O+'kaaba.jpg'),(80,80)); d=ImageDraw.Draw(im); d.text((W/2,Hh-128),'Makkah, around 1910',font=F('type',92),fill=(70,40,28),anchor='mm'); im.save(O+'print-kaaba.jpg',quality=95)
    for n,(a,e) in {'jaber':(JABER+' '+RAH,'Sheikh Ali Jaber'),'ayyub':(AYYUB+' '+RAH,'Sheikh Muhammad Ayyub'),'sudais':(SUDAIS,'Sheikh As-Sudais'),'shuraim':(SHURAIM,'Sheikh Ash-Shuraim')}.items():
        s=Image.open(H+f'/mushaf-haramain-src/img/img__imams__sq__{n}.jpg').convert('RGB').resize((1200,1200),3); s=np.asarray(s).astype(float); l=s.mean(2,keepdims=True); s=(l+(s-l)*.62)*np.array([1.04,.97,.84]); s=Image.fromarray(s.clip(0,255).astype(np.uint8))
        W,Hh=1340,1610; im=paper(W,Hh,(241,230,207),7,.06); im.paste(s,(70,70)); t=ar(a,RUB,104,(60,24,22)); t=t if t.width<1200 else t.resize((1200,t.height*1200//t.width),3); put(im,t,W/2,1370); ImageDraw.Draw(im).text((W/2,1512),e,font=F('type',68),fill=(110,72,52),anchor='mm'); im.save(O+f'print-{n}.jpg',quality=95)
    W,Hh=1500,760; im=paper(W,Hh,(234,217,188)); d=ImageDraw.Draw(im); d.rectangle((26,26,W-26,Hh-26),outline=(122,28,36),width=7); put(im,ar('رمضان',RUB,150,(122,28,36)),W/2,170); d.text((W/2,650),'Makkah  .  Ramadan',font=F('type',74),fill=(70,40,28),anchor='mm'); im.save(O+'card.jpg',quality=95)
# ---- the strip: bare tape that turns into film. Runs down the picture.
def strip():
    W,Hh=1000,9000; n=np.asarray(Image.fromarray((R.random((1,W//2))*255).astype(np.uint8)).resize((W,Hh),3)).astype(float)/255; base=(np.array([58,30,18.])[None,None]*(.75+.5*n[...,None])); im=Image.fromarray(base.astype(np.uint8)); a=Image.new('L',(W,Hh),255); d=ImageDraw.Draw(a); Y0=3000
    e=Image.new('L',(W,Hh),0); de=ImageDraw.Draw(e)
    for i,y in enumerate(range(Y0,Hh,150)):
        o=min(1,(i+1)/7)
        for x in (28,W-28-74): d.rounded_rectangle((x,y,x+74,y+88),18,fill=int(255*(1-o)))
    shots=['city.jpg','kaaba.jpg','city.jpg']; y=Y0+700
    for s in shots:
        q=Image.open(O+s); w=W-2*140; h=round(w*q.height/q.width); q=q.resize((w,h),3); m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle((0,0,w,h),26,fill=255); im.paste(q,(140,y),m); e.paste(255,(140,y),m); print(s,'at',y,h); y+=h+90
    im.putalpha(a); im.save(O+'strip.png'); e.save(O+'strip-lit.png')
# ---- one drum of the year counter: 0 to 9 round it
def drum():
    w,h=420,560
    for n,bg,ink in(('old',(236,222,192),(48,16,14)),('new',(0,0,0),(255,255,255))):
        im=paper(w,h*10,bg,6,.05) if n=='old' else Image.new('RGB',(w,h*10),bg); d=ImageDraw.Draw(im)
        for i in range(10):
            d.text((w/2,h*(9-i)+h/2),str(i),font=F('serif' if n=='old' else 'fig',430 if n=='old' else 440),fill=ink,anchor='mm')
            if n=='old': d.line((0,h*i,w,h*i),fill=(150,120,86),width=5)
        im.save(O+f'drum-{n}.png')
# ---- words over the picture, 1440 x 2560
def words():
    W,Hh=1440,2560; iv=(255,245,228); ch=(228,197,138)
    def card(n,L,glowc=(0,0,0)):
        im=Image.new('RGBA',(W,Hh),(0,0,0,0)); d=ImageDraw.Draw(im)
        for y,t,f,c in L:
            if isinstance(f,tuple) and f[0]=='ar': put(im,ar(t,f[1],f[2],c),W/2,y)
            else: d.text((W/2,y),t,font=F(*f),fill=c,anchor='mm')
        s=Image.new('RGBA',(W,Hh),glowc+(0,)); s.putalpha(im.getchannel('A').filter(ImageFilter.GaussianBlur(26)).point(lambda v:min(255,int(v*1.15)))); Image.alpha_composite(s,im).save(O+f'w-{n}.png')
    card('hook',[(390,'What if you could',('serif',138),iv),(545,'go back in time?',('serif',138),iv),(715,'ماذا لو عدت بالزمن؟',('ar',RUB,104),ch)])
    card('makkah',[(330,'Makkah.',('serif',150),iv),(495,'Ramadan 1408',('serif',112),ch)])
    card('now',[(390,'Now you can.',('serif',168),iv)])
    card('decades',[(300,'Decades of Ramadan.',('fig',112),iv),(436,'In your pocket.',('fig',112),ch)])
    card('free',[(560,'Completely free.',('fig',124),iv),(700,'No adverts. No account.',('fig5',64),(214,190,150))])
    card('soon',[(1690,'Coming soon, In Sha Allah.',('fig',70),iv),(1810,'Which Ramadan should we revisit next?',('fig5',54),ch)])
    for n,a,e in(('jaber',JABER+' '+RAH,'Makkah, Ramadan 1408 AH / 1988'),('ayyub',AYYUB+' '+RAH,'Recorded 1410 AH / 1990'),('sudais',SUDAIS,'Makkah, Ramadan 1414 AH / 1994'),('shuraim',SHURAIM,'Makkah, Ramadan 1416 AH / 1996')):
        card('v-'+n,[(1990,a,('ar',RUB,84),ch),(2100,e,('fig5',50),iv)])
if __name__=='__main__':
    import sys
    for f in (sys.argv[1:] or ['dial','label','prints','strip','drum','words']): globals()[f]()
