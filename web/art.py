# python web/art.py LAND.geojson : the Arabic lines (Cairo, shaped by HarfBuzz), Safari's bar, the phone's status bar and the land of the globe, into a/w/
import json,os,sys,math,skia,uharfbuzz as hb
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/');A=R+'/a/';O=A+'w/';os.makedirs(O,exist_ok=True)
AR={'c0':'موقعنا متاح الآن','c1':'موقعنا الرسمي','c2':'على مكتبك وفي يدك','c3':'خذ جولة في الموقع','c4':'خطوة أقرب إلى القرآن',
 'l0':'لا تكتفِ بالمشاهدة. جرّب.','l1':'لكل حرف حقه','l2':'هل تستطيع أن تكملها؟','l3':'آيتك التالية بانتظارك',
 'r0':'ماذا لو عدت بالزمن؟','r1':'أصوات نشأت عليها','r2':'أي رمضان تختار؟',
 'x0':'مكة من الأعلى','x1':'المدينة من الأعلى','x2':'أحدث الصلوات بين يديك','x3':'كل سورة أقرب إليك','x4':'نظرة واحدة على الحرمين',
 'y0':'كل آية بتلة','y1':'اتبع البتلات تجد آيتك','y2':'لكل سورة زهرة','y3':'تكتسي ذهبًا كلما استمعت','y4':'أي سورة تختار؟',
 'z0':'افهم الخطبة','z1':'كلمة كلمة أو جملة جملة','z2':'بالإنجليزية أو الأردية','z3':'أدعية الوتر في مكان واحد','z4':'أنصت أكثر هذه الجمعة'}
INK={'c1':'#8A5E22','l1':'#8A5E22','r1':'#8A5E22','c3':'#6D1F2F','x1':'#8A5E22','x3':'#8A5E22','y1':'#8A5E22','y3':'#6D1F2F','z1':'#8A5E22'}   # champagne gold on every other wall
def col(h,a=255): return skia.Color(int(h[1:3],16),int(h[3:5],16),int(h[5:7],16),a)
tf=skia.Typeface.MakeFromFile(A+'cairo-full600.ttf');hf=hb.Font(hb.Face(hb.Blob.from_file_path(A+'cairo-full600.ttf')));EM=240;fig=lambda s,w=600:skia.Font(skia.Typeface.MakeFromFile(A+f'fig{w}.ttf'),s)
def save(s,n): s.makeImageSnapshot().save(O+n,skia.kPNG)
for k,t in AR.items():
    b=hb.Buffer();b.add_str(t);b.guess_segment_properties();hb.shape(hf,b);u=EM/hf.face.upem;x=0;P=skia.Path();f=skia.Font(tf,EM);f.setHinting(skia.FontHinting.kNone)
    for i,p in zip(b.glyph_infos,b.glyph_positions):
        assert i.codepoint,(k,t);q=f.getPath(i.codepoint)
        if q: P.addPath(q,x+p.x_offset*u,-p.y_offset*u)
        x+=p.x_advance*u
    r=P.computeTightBounds();W=int(r.width())+16;H=2*EM;s=skia.Surface(W,H);c=s.getCanvas();c.translate(8-r.left(),EM*1.3);c.drawPath(P,skia.Paint(AntiAlias=True,Color=col(INK.get(k,'#E9CB92'))));save(s,f'ar-{k}.png')
# Safari on the Mac: 1440 x 56
s=skia.Surface(1440,56);c=s.getCanvas();c.clear(col('#232326'));p=lambda h,a=255,**k:skia.Paint(AntiAlias=True,Color=col(h,a),**k)
for i,h in enumerate(('#ff5f57','#febc2e','#28c840')): c.drawCircle(28+i*22,28,6.5,p(h))
st=dict(Style=skia.Paint.kStroke_Style,StrokeWidth=2,StrokeCap=skia.Paint.kRound_Cap)
for x,d in ((132,1),(168,-1)): q=skia.Path();q.moveTo(x+4*d,21);q.lineTo(x-3*d,28);q.lineTo(x+4*d,35);c.drawPath(q,p('#e8e8ea',220 if d>0 else 90,**st))
c.drawRoundRect(skia.Rect.MakeXYWH(440,10,560,36),18,18,p('#3a3a3f'));f=fig(17,500);t='www.almauiza.app';w=f.measureText(t);c.drawString(t,720-w/2+9,34,f,p('#f3f3f5'))
x=720-w/2-10;c.drawRoundRect(skia.Rect.MakeXYWH(x-5,26,11,9),2,2,p('#b9b9bf'));c.drawArc(skia.Rect.MakeXYWH(x-3,20,7,11),180,180,False,p('#b9b9bf',**{**st,'StrokeWidth':1.6}));save(s,'safari.png')
# the phone's status bar: 880 x 108, black words and white words
for n,h in (('w','#ffffff'),('k','#14141a')):
    s=skia.Surface(880,108);c=s.getCanvas();c.scale(2,2);c.drawRoundRect(skia.Rect.MakeXYWH(158,12,124,36),18,18,p('#000000'));c.drawString('9:41',54,37,fig(17),p(h))
    for i in range(4): c.drawRoundRect(skia.Rect.MakeXYWH(334+i*5,35-4-i*2.6,3.4,4+i*2.6),1,1,p(h))
    for i in range(3): c.drawArc(skia.Rect.MakeLTRB(367-10+i*3.6,35-10-1+i*3.6,367+10-i*3.6,35+10-1-i*3.6),225,90,i==2,p(h) if i==2 else p(h,**{**st,'StrokeWidth':2.3,'StrokeCap':skia.Paint.kButt_Cap}))
    c.drawRoundRect(skia.Rect.MakeXYWH(382.5,23.5,24,12),3.8,3.8,p(h,110,**{**st,'StrokeWidth':1}));c.drawRoundRect(skia.Rect.MakeXYWH(384.5,25.5,20,8),2.2,2.2,p(h));c.drawRoundRect(skia.Rect.MakeXYWH(407.7,27.5,1.6,4),.8,.8,p(h,110));save(s,f'status-{n}.png')
# the land, Natural Earth (public domain), as an equirectangular mask
W,H=2160,1080;s=skia.Surface(W,H);c=s.getCanvas();c.clear(skia.ColorBLACK);q=skia.Path();q.setFillType(skia.PathFillType.kEvenOdd)
for f in json.load(open(sys.argv[1]))['features']:
    g=f['geometry']
    for poly in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates']):
        if len(poly[0])<12: continue        # specks of islands would only look like dust
        for ring in poly: q.addPoly([skia.Point((a+180)/360*W,(90-b)/180*H) for a,b,*_ in ring],True)
c.drawPath(q,skia.Paint(AntiAlias=True,Color=skia.ColorWHITE));save(s,'land.png')
