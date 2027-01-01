# Al Mau'iza, nine connected Instagram posts: one studio, one ribbon, nine pictures of it.
# python ig.py TILE SCALE SAMPLES   (TILE is column+row, "00" to "22"; needs bpy 4.5)
import bpy, json, math, os, sys
from mathutils import Vector, Matrix
tile, scale, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
HERE = os.path.dirname(os.path.abspath(__file__)); A = HERE + '/a/'
SET = 'W' if tile[0] in 'lcrxyz' and len(tile) == 2 else 'B' if tile[0] == 'b' else 'A' if tile[0].isdigit() else 'C'   # C: slides 1 to 4 of the swipe posts d, a, m and h, whose covers are tiles of A
PX, PY = (9.375 if SET != 'B' else 10), 12.5   # Instagram's grid shows the middle 1012 of 1080 across: that is the step between posts
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def link(o): col.objects.link(o); return o

# ---------------------------------------------------------------- materials
def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    return m, t, t.nodes.new('ShaderNodeOutputMaterial')
def pbr(name, c, rough=.5, metal=0, coat=0):
    m, t, o = mat(name); p = t.nodes.new('ShaderNodeBsdfPrincipled')
    p.inputs['Base Color'].default_value = lin(c); p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    t.links.new(p.outputs[0], o.inputs[0]); return m
def glow(name, c=None, img=None, k=1, alpha=False, gloss=0):
    m, t, o = mat(name); e = t.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = k; out = e.outputs[0]
    if img:
        i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(img, check_existing=True); i.extension = 'EXTEND'
        t.links.new(i.outputs[0], e.inputs[0])
        if alpha:
            tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader')
            t.links.new(i.outputs[1], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(out, mx.inputs[2]); out = mx.outputs[0]
    else: e.inputs[0].default_value = lin(c)
    if gloss:
        g = t.nodes.new('ShaderNodeBsdfGlossy'); g.inputs[0].default_value = (gloss,)*3+(1,); g.inputs['Roughness'].default_value = .04
        ad = t.nodes.new('ShaderNodeAddShader'); t.links.new(out, ad.inputs[0]); t.links.new(g.outputs[0], ad.inputs[1]); out = ad.outputs[0]
    t.links.new(out, o.inputs[0]); return m
def glass_nodes(t, tint, spread=.035, rough=0, ior=1.46, milk=0):
    """Red, green and blue each bent by its own amount: that is the coloured edge of real glass."""
    last = None
    for k in range(3):
        g = t.nodes.new('ShaderNodeBsdfGlass'); c = [0, 0, 0, 1]; c[k] = tint[k]
        g.inputs['Color'].default_value = c; g.inputs['IOR'].default_value = ior+(k-1)*spread; g.inputs['Roughness'].default_value = rough
        if last: a = t.nodes.new('ShaderNodeAddShader'); t.links.new(last, a.inputs[0]); t.links.new(g.outputs[0], a.inputs[1]); last = a.outputs[0]
        else: last = g.outputs[0]
    if milk:   # a breath of white inside, so that it shows on a dark wall
        d = t.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = tint; b = t.nodes.new('ShaderNodeMixShader'); b.inputs[0].default_value = milk
        t.links.new(last, b.inputs[1]); t.links.new(d.outputs[0], b.inputs[2]); last = b.outputs[0]
    lp = t.nodes.new('ShaderNodeLightPath'); tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader')
    tr.inputs[0].default_value = tuple(.88*x**.8 for x in tint[:3])+(1,)
    t.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); t.links.new(last, mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2])
    return mx.outputs[0]
def glass(name, c='#ffffff', **k):
    m, t, o = mat(name); t.links.new(glass_nodes(t, lin(c), **k), o.inputs[0]); return m
def gold_nodes(t):
    p = t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = lin('#E8BE72'); p.inputs['Metallic'].default_value = 1
    p.inputs['Roughness'].default_value = .17; return p.outputs[0]
TITAN = pbr('titan', '#8d8a86', .28, 1); SILVER = pbr('silver', '#d9dade', .3, 1); DARK = pbr('dark', '#3a3a3e', .3, 1); BLACK = pbr('black', '#050506', .12, 0, .4)
KEY = pbr('key', '#141416', .55); DECK = pbr('deck', '#c9cace', .38, 1)

# ---------------------------------------------------------------- shapes
def group(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    e = link(bpy.data.objects.new(name, None)); e.location = loc; e.rotation_euler = [math.radians(r) for r in rot]; e.parent = parent; return e
def rr(w, h, r, n=14):
    P = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n+1): a = math.radians(a0+90*i/n); P.append((cx+r*math.cos(a), cy+r*math.sin(a)))
    return P
def solid(P, depth, bevel, m, parent=None, z=0, res=8, holes=()):
    """An outline pushed to a depth with round edges; it keeps the outline's own size."""
    cu = bpy.data.curves.new('s', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for Q in (P, *holes):
        s = cu.splines.new('POLY'); s.points.add(len(Q)-1); s.use_cyclic_u = True
        for i, (x, y) in enumerate(Q): s.points[i].co = (x, y, 0, 1)
    cu.extrude = max(0, depth/2-bevel); cu.bevel_depth = bevel; cu.bevel_resolution = res; cu.offset = -bevel; cu.materials.append(m)
    o = link(bpy.data.objects.new('s', cu)); o.parent = parent; o.location.z = z; return o
def sheet(P, m, parent=None, z=0, uv=None):
    xs = [p[0] for p in P]; ys = [p[1] for p in P]; x0, x1, y0, y1 = uv or (min(xs), max(xs), min(ys), max(ys))
    me = bpy.data.meshes.new('f'); me.from_pydata([(x, y, 0) for x, y in P], [], [list(range(len(P)))]); u = me.uv_layers.new()
    for l in me.loops: x, y = P[l.vertex_index]; u.data[l.index].uv = ((x-x0)/(x1-x0), (y-y0)/(y1-y0))
    me.materials.append(m); o = link(bpy.data.objects.new('f', me)); o.parent = parent; o.location.z = z; return o
def smooth(P, n=3):
    for _ in range(n):
        Q = []
        for i in range(len(P)):
            a, b = P[i], P[(i+1) % len(P)]; Q += [(a[0]*.75+b[0]*.25, a[1]*.75+b[1]*.25), (a[0]*.25+b[0]*.75, a[1]*.25+b[1]*.75)]
        P = Q
    return P
def words(s, font, size, m, parent, loc, align='CENTER', extrude=0, bevel=0, track=.965, maxw=None, line=.98):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.font = bpy.data.fonts.load(A+font, check_existing=True); cu.size = size; cu.align_x = align
    cu.space_character = track; cu.space_line = line; cu.extrude = extrude; cu.bevel_depth = bevel; cu.bevel_resolution = 8; cu.resolution_u = 24; cu.materials.append(m)
    o = link(bpy.data.objects.new('t', cu)); o.parent = parent; o.location = loc
    if not extrude: o.visible_shadow = False
    if maxw:
        bpy.context.view_layer.update()
        if o.dimensions.x > maxw: cu.size = size*maxw/o.dimensions.x
    return o
def glass_word(s, size, m, parent, loc, depth, bevel):
    """Letters from one clean outline each (outlines.py): crossing strokes would show through glass."""
    d = json.load(open(A+'letters.json'))[s]; g = group('word', loc, (0, 0, 0), parent)
    for p, *holes in d['s']: f = lambda q: [((x-d['w']/2)*size, y*size) for x, y in q]; solid(f(p), depth, bevel, m, g, res=14, holes=[f(h) for h in holes])
def heart(r, m, parent):
    """The old heart surface, (x2 + 9/4 y2 + z2 - 1)3 = x2 z3 + 9/80 y2 z3, found along each ray from its middle."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=1); o = bpy.context.object
    for v in o.data.vertices:
        x, z, y = v.co.normalized(); a, b = 0, 2.2     # turned to face us
        for _ in range(40):
            k = (a+b)/2; X, Y, Z = x*k, y*k, z*k; F = (X*X+2.25*Y*Y+Z*Z-1)**3-X*X*Z**3-.1125*Y*Y*Z**3
            a, b = (a, k) if F > 0 else (k, b)
        v.co = Vector((x, z, y))*a*r
    n = o.modifiers.new('s', 'SMOOTH'); n.factor = .5; n.iterations = 10; o.data.materials.append(m); bpy.ops.object.shade_smooth(); o.parent = parent; return o
def ball(r, m, parent, loc, s=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=r); o = bpy.context.object; o.parent = parent; o.location = loc; o.scale = s
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def tube(P, r, m, parent, z=0, cyclic=False):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; s = cu.splines.new('POLY'); s.points.add(len(P)-1); s.use_cyclic_u = cyclic
    for i, p in enumerate(P): s.points[i].co = (*p, 0, 1) if len(p) == 2 else (*p, 1)
    cu.bevel_depth = r; cu.bevel_resolution = 12; cu.use_fill_caps = True; cu.materials.append(m)
    o = link(bpy.data.objects.new('c', cu)); o.parent = parent; o.location.z = z; return o

def iphone(img, w, loc, rot, parent, frame=TITAN):
    g = group('iphone', loc, rot, parent); h = w*2868/1320; r = w*.158; b = w*.026
    solid(rr(w+2*b, h+2*b, r+b), w*.112, w*.026, frame, g, z=-w*.056)
    solid(rr(w+1.35*b, h+1.35*b, r+.7*b), w*.012, w*.005, BLACK, g, z=w*.002)
    sheet(rr(w, h, r), glow('scr'+img, img=A+img), g, z=w*.0095)
    for y, l, s in ((.30, .10, -1), (.205, .165, -1), (.105, .165, -1), (.185, .25, 1)):
        o = solid(rr(w*.03, l*w*1.05, w*.012), w*.045, w*.01, frame, g, z=-w*.056); o.location.x = s*(w/2+b+w*.002); o.location.y = h*y
    return g
def macbook(img, w, loc, rot, parent, open_=104):
    """The lid stands at the hinge; the group's own turn tips the whole machine towards the camera."""
    g = group('mac', loc, rot, parent); h = w*.645; lid = group('lid', (0, 0, 0), (0, 0, 0), g)
    o = solid(rr(w, h, w*.026), w*.014, w*.005, SILVER, lid, z=-w*.009); o.location.y = h/2
    o = solid(rr(w*.992, h*.988, w*.023), w*.004, w*.0015, BLACK, lid); o.location.y = h/2
    sw = w*.962; sh = sw/1.6; o = sheet(rr(sw, sh, w*.012), glow('scr'+img, img=A+img), lid, z=w*.0025); o.location.y = h*.985-sh/2-w*.012
    base = group('base', (0, 0, 0), (-open_, 0, 0), g); d = w*.70; off = -d/2-w*.004   # its top faces up the lid
    base.rotation_euler = (math.radians(-(180-open_)), 0, 0)
    P = [(x, y+off) for x, y in rr(w, d, w*.03)]; solid(P, w*.026, w*.009, SILVER, base, z=-w*.013)
    kb = lambda x, y, a, b: solid([(p+x, q+y) for p, q in rr(a, b, w*.004, 5)], w*.004, w*.001, KEY, base, z=w*.0015, res=2)
    solid([(p, q-w*.235) for p, q in rr(w*.80, w*.285, w*.008)], w*.001, w*.0003, pbr('well', '#0b0b0d', .7), base, z=w*.0004)
    for r_ in range(6):
        n = 14; rowh = w*.0415; y = -w*.12-r_*w*.0465
        if r_ == 5:
            for x, a in ((-.352, .045), (-.299, .045), (-.246, .045), (-.186, .058), (-.02, .258), (.147, .058), (.2, .036), (.262, .046), (.312, .046), (.362, .046)): kb(x*w, y, a*w, rowh)
        else:
            u = w*.782/n
            for k in range(n): kb((k-(n-1)/2)*u, y, u*.9, rowh)
    solid([(p, q-w*.535) for p, q in rr(w*.37, w*.24, w*.012)], w*.0012, w*.0004, pbr('pad', '#c2c3c7', .3, 1), base, z=w*.0006)
    return g
def mark(w, parent, loc):
    h = w*1208/1655; return sheet([(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)], glow('mark', img=A+'mark.png', alpha=True), parent).__setattr__('location', loc)

# ---------------------------------------------------------------- the ribbon: out of the logo, once round every post
def T(c, r): return Vector((c*PX, -r*PY, 0))
def L(c, r, x, y, z, roll, w=1.55): return (*(T(c, r)+Vector((x, y, z))), roll, w)
PATH = [L(1,1,.6,.6,.7,0,1.3), L(1,1,-1.0,-.4,.7,15,1.4), L(1,1,-2.7,-1.9,.9,35), L(1,1,-4.3,-1.9,1.5,75),
  L(0,1,3.2,-1.0,1.9,140), L(0,1,.6,-1.6,1.1,185), L(0,1,-2.3,-1.0,1.4,215), L(0,1,-4.1,1.6,1.8,275), L(0,1,-4.35,4.6,1.7,340),
  L(0,0,-4.1,-4.6,1.6,365), L(0,0,-3.3,-1.0,1.5,410), L(0,0,-.6,.9,.9,470), L(0,0,2.6,.2,.9,530), L(0,0,4.7,-1.2,1.3,560),
  L(1,0,-2.4,-2.4,1.2,600), L(1,0,.4,-1.0,.9,650), L(1,0,3.0,.4,1.2,705), L(1,0,4.9,.3,1.5,735),
  L(2,0,-2.6,-1.4,1.4,770), L(2,0,.2,-2.6,.9,820), L(2,0,3.0,-2.3,1.1,880), L(2,0,4.3,-4.6,1.5,930),
  L(2,1,4.35,4.6,1.6,965), L(2,1,4.0,1.4,1.5,1010), L(2,1,2.6,-.1,.8,1070), L(2,1,3.4,-1.4,.8,1090), L(2,1,4.95,-3.0,1.4,1120), L(2,1,5.05,-5.2,1.6,1150),
  L(2,2,4.7,4.6,1.6,1165), L(2,2,3.6,1.4,1.4,1215), L(2,2,.8,-.4,.9,1270), L(2,2,-2.4,.6,1.0,1330), L(2,2,-4.6,.9,1.4,1365),
  L(1,2,2.4,-.6,1.2,1410), L(1,2,-.4,-2.6,.8,1465), L(1,2,-3.2,-1.6,1.1,1525), L(1,2,-4.8,-.4,1.4,1555),
  L(0,2,2.6,.6,1.2,1600), L(0,2,-.2,-.6,.8,1660), L(0,2,-2.8,-3.2,1.2,1715), L(0,2,-5.6,-4.4,1.6,1760), L(0,2,-9,-4,1.6,1800)]
COVER = {'d': (1, 0, 20), 'a': (0, 0, 16), 'm': (2, 1, 30), 'h': (2, 0, 24)}     # the cover's tile, and how many of its ribbon's points still shape it there
WAVE = {'d': [(12.6, -1.4), (15, .3), (17.6, -.4), (20, -2.4), (22.6, -3.2), (25, -1.4), (27.6, .2), (30, -.6), (32.6, -2.6), (35, -3.4)],
        'a': [(12.6, .2), (15, .2), (17.6, -1.4), (20, -3), (22.6, -2.6), (25, -.8), (27.6, .4), (30, -.4), (32.6, -2.2), (35, -3)],
        'm': [(7.4, -11.6), (10.2, -8), (11.8, -3.9), (14.2, -1.3), (17.6, 0), (20, -1), (22.6, -2.8), (25, -3.2), (27.6, -1.4), (30, .3), (32.6, -.6), (35, -2.4)],
        'h': [(7.4, -11.8), (10.0, -8.4), (11.7, -4.4), (14.4, -2.2), (17.6, -.6), (20, .2), (22.6, -.8), (25, -2.6), (27.6, -3.3), (30, -1.6), (32.6, .2), (35, -.8)]}
if SET == 'C' and tile != 'url':
    cx, cy, n = COVER[tile[0]]; o = T(cx, cy); PATH_C = [(x-o.x, y-o.y, z, r, w) for x, y, z, r, w in PATH[max(0, n-9):n]]
    for i, (x, y) in enumerate(WAVE[tile[0]]+[(37.4, -2.6), (39.2, -1.5), (40.6, -1.0)]): PATH_C.append((x, y, [1.0, .8, 1.1, 1.3][i % 4], PATH_C[-1][3]+55, 1.5))
    PX = 10
# ---------------------------------------------------------------- the website's row: three swipe posts above the nine, one gold ribbon through the three covers and on through every swipe
WEB = {'l': (0, 3), 'c': (2, 4), 'r': (1, 2), 'x': (0, 4), 'y': (1, 4), 'z': (2, 4)}     # the cover's place in the row, and its last slide
ROW = [(-9.6, -3.4), (-7.2, -3.0), (-4.8, -1.4), (-2.4, -.2), (0, -.6), (2.4, -2.2), (4.7, -3.0), (7.1, -2.2), (9.4, -.8), (11.8, -.5), (14.1, -1.8), (16.4, -3.0), (18.8, -2.0), (21.1, -.2), (23.4, .1), (25.8, -1.5), (28.2, -3.0), (30.6, -3.4)]
if SET == 'W':
    c0, last = WEB[tile[0]]; o = c0*9.375; deep = [1.0, .8, 1.1, 1.3]; end = last*10
    P = [(x-o, y, deep[i % 4], 40+i*55, 1.5) for i, (x, y) in enumerate(ROW)]
    if tile[1] != '0':       # shared with the cover until well past its edge, then its own way
        P = [q for q in P if q[0] < 10.4]
        for x, y in [q for q in ((12.6, -1.9), (15, -.4), (17.5, -.6), (20, -2.3), (22.5, -3.2), (25, -1.8), (27.5, -.1), (30, -.6), (32.5, -2.4), (35, -3.2)) if q[0] < end-3.4]+[(end-2.6, -3.0), (end-.8, -2.0), (end+.6, -1.5)]: P.append((x, y, deep[len(P) % 4], P[-1][3]+55, 1.5))
    PATH_W = P; PX = 10
def crom(P, n=26):
    out = []
    for i in range(len(P)-1):
        p0, p1, p2, p3 = P[max(0, i-1)], P[i], P[i+1], P[min(len(P)-1, i+2)]
        for k in range(n):
            t = k/n; out.append([.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3) for a, b, c, d in zip(p0, p1, p2, p3)])
    return out+[list(P[-1])]
def ribbon():
    C = crom({'A': PATH, 'B': globals().get('PATH_B'), 'C': globals().get('PATH_C'), 'W': globals().get('PATH_W')}[SET]); N = 40; V = []; F = []; at = []; prev = None; n = len(C)
    for i, c in enumerate(C):
        p = Vector(c[:3]); a = Vector(C[max(0, i-1)][:3]); b = Vector(C[min(n-1, i+1)][:3]); t = (b-a).normalized()
        s = t.cross(Vector((0, 0, 1))).normalized(); nn = s.cross(t).normalized()
        # it leans one way and the other and shows its face most of the time: never edge-on for long
        ang = .95*math.sin(math.radians(c[3])*1.0); sd = s*math.cos(ang)+nn*math.sin(ang); up = nn*math.cos(ang)-s*math.sin(ang)
        k = 0 if SET == 'W' else i/(n-1) if SET != 'C' else .1+.1*min(1, max(0, (37.7-p.x)/2.3)); g = min(1, max(0, (k-.10)/.10)); w = c[4]/2; h = .05+.13*g
        for j in range(N):
            q = 2*math.pi*j/N; cq, sq = math.cos(q), math.sin(q); e = .32
            V.append(p+sd*(w*math.copysign(abs(cq)**e, cq))+up*(h*math.copysign(abs(sq)**.7, sq))); at.append(k)
        if i:
            for j in range(N): A0 = (i-1)*N; F.append((A0+j, A0+(j+1) % N, A0+N+(j+1) % N, A0+N+j))
    F += [tuple(range(N))[::-1], tuple(range((n-1)*N, n*N))]
    me = bpy.data.meshes.new('ribbon'); me.from_pydata(V, [], F); me.shade_smooth()
    u = me.attributes.new('along', 'FLOAT', 'POINT'); u.data.foreach_set('value', at)
    m, t, o = mat('ribbon'); an = t.nodes.new('ShaderNodeAttribute'); an.attribute_name = 'along'
    r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .105; r.inputs[2].default_value = .165; r.interpolation_type = 'SMOOTHSTEP'
    mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(an.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], mx.inputs[0])
    t.links.new(gold_nodes(t), mx.inputs[1]); t.links.new(glass_nodes(t, lin('#ffffff' if SET != 'B' else '#ffe4e6'), spread=.05), mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
    me.materials.append(m); link(bpy.data.objects.new('ribbon', me))

# ---------------------------------------------------------------- the nine
INK = {'00': ('#F7F7F5', '#101114', '#6b6d73'), '10': ('#5A0F22', '#ffffff', '#e9c3c6'), '20': ('#F3EADB', '#0b3b31', '#5d6f62'),
       '01': ('#0A1B3A', '#ffffff', '#a9bfe6'), '11': ('#070708', '#ffffff', '#b9ab8c'), '21': ('#06382E', '#ffffff', '#a5cdbd'),
       '02': ('#F1D9D6', '#4a1020', '#8a5560'), '12': ('#DDBB82', '#2b1a06', '#6b4c1f'), '22': ('#DAD3F0', '#2a1c57', '#665a94')}
TEXT = {'00': ('Airplane mode.\nRecitation mode.', 'It follows your voice, even offline.*'),
        '10': ('Decades of Ramadan.\nIn your pocket.', 'Taraweeh from Makkah since 1414 AH.'),
        '20': ('From the page.\nTo the heart.', 'Hide the words. Recite from memory.'),
        '01': ('It listens.\nYou recite.', 'The page follows you, word by word. Beta'),
        '11': ('Made for the Ummah.', 'Built as Sadaqah Jariyah.'),
        '21': ('Two sacred cities.\nOne app.', 'Makkah and Madinah, prayer by prayer.'),
        '02': ('Every letter\nmatters.', 'Colour-coded Tajweed.'),
        '12': ('Everything.\nFor everyone.', 'Completely free. No adverts. No account.'),
        '22': ('Your Qur\u2019an.\nYour way.', 'Page, ink and glass, in your colours.')}
RIM = [glow('rim%d' % i, '#fff0d2', k=.03+.026*i) for i in range(48)]
def G(k): g = group(k); g.location = T(int(k[0]), int(k[1])) if k[0].isdigit() else T(int(k[1]), 0); return g

def loupe(img, w, loc, rot, parent, tint='#ffffff'):
    """A piece of the real screen, larger, under a pebble of glass: flat over the words, so no letter is bent; round only at the rim."""
    a = bpy.data.images.load(A+img, check_existing=True).size; h = w*a[1]/a[0]; r = min(h/2-.001, w/2-.001); g = group('loupe', loc, rot, parent)
    sheet(rr(w, h, r, 40), glow('lp'+img, img=A+img, k=1.12), g, z=-.02)
    solid(rr(w+.62, h+.62, r+.31, 40), .62, .3, glass('loupe', tint, spread=.05), g, z=.30, res=16); return g
def objects():
    ribbon()
    # 00 the switch, on
    g = G('00'); iphone('p-recite.jpg', 4.2, (1.6, -4.25, 3.4), (-14, 20, -13), g, SILVER)
    s = group('switch', (-1.85, .15, 5.6), (-10, 16, 14), g)
    solid(rr(4.8, 2.36, 1.179, 40), .95, .46, glass('blue', '#e3f0ff', spread=.06), s, res=16)
    solid(rr(4.3, 1.86, .929, 40), .06, .02, glow('on', '#1c86ff', k=.92), s, z=-.62)
    ball(.93, pbr('knob', '#ffffff', .16, 0, 1), s, (1.2, 0, .12), (1, 1, .62))
    half = [(0, 1.0), (.09, .9), (.12, .62), (.12, .3), (.92, -.2), (.92, -.42), (.12, -.16), (.09, -.62), (.36, -.84), (.36, -1.0), (0, -.88)]
    pl = [(x*.6, y*.6) for x, y in half]+[(-x*.6, y*.6) for x, y in half[-2:0:-1]]
    o = solid(smooth(pl, 2), .05, .02, pbr('planeink', '#0a6cf0', .3), s, z=.71); o.location.x = 1.2; o.rotation_euler.z = math.radians(-45)
    # 10 the year
    g = G('10'); iphone('p-archive.jpg', 3.9, (.35, -4.75, 3.6), (-10, -15, 7), g, DARK)
    glass_word('1447', 3.95, glass('year', '#fff1ee', spread=.06, milk=.13), g, (0, -1.4, 1.7), .62, .13)
    # 20 the heart
    g = G('20'); iphone('p-hifz.jpg', 4.0, (1.0, -3.95, 3.0), (-13, 18, -11), g, DARK)
    heart(1.62, glass('heart', '#a6ecd2', spread=.06), group('heart', (-1.95, -.6, 5.4), (-6, 22, 12), g))
    # 01 the microphone
    g = G('01'); m = group('mic', (-.55, 1.0, 4.6), (-8, 24, -10), g); m.scale = (.82,)*3; b = glass('sapphire', '#e8f1ff', spread=.07)
    solid(rr(2.1, 4.1, 1.049, 40), 2.08, 1.03, b, m, res=20)
    arc = [(1.75*math.cos(a), -.35+1.95*math.sin(a)) for a in [math.pi+math.pi*i/60 for i in range(61)]]
    tube([(-1.75, .5), *arc, (1.75, .5)], .17, b, m); tube([(0, -2.3), (0, -3.15)], .17, b, m); tube([(-.95, -3.2), (.95, -3.2)], .17, b, m)
    # 11 the logo, untouched, before its own tile of glass
    g = G('11'); solid(rr(7.0, 6.3, 1.7, 40), 1.0, .46, glass('clear', '#ffffff', spread=.07), g, z=1.75, res=16).location.y = .1
    # the lit edge, brighter where the light falls
    P = [(a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n) for a, b in [(p, q) for Q in [rr(6.62, 5.92, 1.52, 40)] for p, q in zip(Q, Q[1:]+Q[:1])] for n in [max(1, int(math.dist(a, b)/.05))] for k in range(n)]; lit = lambda x, y: max(0, (-.62*x+.78*y)/4)**1.5+.55*max(0, (.62*x-.78*y)/4)**2
    for i in range(len(P)): e = lit(*P[i]); tube([P[i], P[(i+1) % len(P)]], .016, RIM[min(47, int(e*48))], g, z=2.27).location.y = .1
    mark(5.1, g, (0, .1, 3.0))
    # 21 the two cities
    g = G('21')
    if tile in ('21', '11', '20', '22'): iphone('n-madinah.jpg', 2.95, (1.72, 1.45, 2.8), (-6, -15, -5), g, SILVER); iphone('p-makkah.jpg', 2.95, (-1.72, 1.75, 4.4), (-6, 15, 5), g, TITAN)
    # 02 the words under the glass
    g = G('02'); iphone('p-taj604.jpg', 4.4, (-.9, -4.3, 3.0), (-12, 18, -9), g, SILVER)
    loupe('taj.png', 5.6, (1.25, -2.6, 5.6), (-8, 12, -7), g)
    # 12 the price
    g = G('12'); z = group('zero', (0, -2.75, 2.8), (-10, 20, 4), g)
    glass_word('$0', 7.0, glass('honey', '#fff0cf', spread=.06), z, (0, -2.3, 0), 1.3, .30)
    # 22 three pages, eight glasses
    g = G('22'); iphone('p-violetdark.jpg', 3.1, (-2.95, -3.9, 2.4), (-6, 20, 9), g, DARK); iphone('p-rosecard.jpg', 3.1, (2.95, -4.1, 2.4), (-6, -20, -9), g, SILVER)
    iphone('p-rose.jpg', 3.4, (0, -3.6, 4.0), (-6, 0, 0), g, SILVER); beads(g, .85)
def beads(g, y, r=.36):
    for i, c in enumerate(('#ffffff', '#f7d489', '#ffbf8f', '#ffb0c4', '#cdb8ff', '#a5c9ff', '#97e4e6', '#a3e3bf')):
        ball(r, glass('bead%d' % i, c, spread=.05), g, (-3.32+i*.95, y+.16*math.sin(i*.9), 5.6))
# ---------------------------------------------------------------- the burgundy and white set: five pictures to swipe
PATH_B = [L(4,0,.3,-1.0,.7,0,1.3), L(4,0,-1.2,-2.4,.8,20,1.4), L(4,0,-3.3,-3.2,1.1,45), L(4,0,-4.9,-2.2,1.4,90),
  L(3,0,3.2,-.2,1.0,140), L(3,0,.4,1.0,.8,190), L(3,0,-2.8,.2,1.0,250), L(3,0,-4.8,-2.0,1.4,300),
  L(2,0,3.0,-3.6,1.2,355), L(2,0,.2,-2.6,.8,410), L(2,0,-2.4,-.2,1.0,470), L(2,0,-4.8,.9,1.3,520),
  L(1,0,2.8,.4,1.0,575), L(1,0,.2,-1.4,.8,635), L(1,0,-2.6,-3.4,1.0,690), L(1,0,-4.9,-3.4,1.4,740),
  L(0,0,2.9,-1.6,1.1,790), L(0,0,.4,.2,.8,850), L(0,0,-2.6,-.2,1.0,905), L(0,0,-4.4,-2.6,1.4,950), L(0,0,-7,-4.6,1.6,990)]
def ending(k, tint):
    g = G(k); m = glass('clear', tint, spread=.07); solid(rr(5.7, 5.1, 1.42, 40), 1.0, .44, m, g, z=1.75, res=16).location.y = -1.05
    mark(4.15, g, (0, -1.05, 3.0)); p = group('pill', (0, -4.85, 1.0), (0, 0, 0), g); solid(rr(6.5, 1.36, .66, 40), .62, .3, m, p, res=16)
    words('www.almauiza.app', 'fig600.ttf', .56, glow('url', INK[k][1]), p, (0, -.17, .36), track=1.0)
def gold(): return bpy.data.materials.get("goldobj") or goldobj()
def goldobj(): m, t, o = mat('goldobj'); t.links.new(gold_nodes(t), o.inputs[0]); return m
def disc(r): return [(r*math.cos(2*math.pi*i/192), r*math.sin(2*math.pi*i/192)) for i in range(192)]
def shape(s, size, m, parent, loc, rot, depth, bevel): g = group(s, loc, rot, parent); glass_word(s, size, m, g, (0, 0, 0), depth, bevel); return g
def objects_c():
    ribbon(); p = tile[0]
    if p == 'd':
        g = G('d1'); iphone('p-years33.jpg', 3.9, (1.05, -3.3, 2.6), (-8, -14, 5), g, DARK)
        s = group('slider', (-3.0, -2.6, 5.2), (-8, 14, 84), g); s.scale = (.8,)*3; solid(rr(7.6, 1.1, .549, 40), .8, .36, glass('track', '#fff3e2', spread=.06), s, res=16)
        solid(rr(1.9, .42, .209, 30), .3, .1, gold(), s, z=-.1).location.x = -2.5; ball(.98, glass('knob', '#ffe3b4', spread=.07), s, (-1.75, 0, .35), (1, 1, .7))
        g = G('d2'); iphone('p-ayah.jpg', 4.2, (1.3, -4.15, 3.0), (-11, -16, 7), g, DARK); shape('55', 2.9, glass('n', '#fff1ee', spread=.06, milk=.13), g, (-2.35, -4.3, 5.6), (-8, 16, 8), .62, .13)
        g = G('d3'); iphone('p-play12.jpg', 4.0, (-1.0, -3.65, 3.0), (-10, 16, -6), g, DARK)
        s = group('play', (2.35, -2.6, 5.2), (-10, -20, 6), g); solid(disc(1.75), 1.0, .46, glass('disc', '#ffe9c4', spread=.07), s, res=16)
        o = solid(smooth([(-.5, .78), (-.62, .7), (-.62, -.7), (-.5, -.78), (.76, -.08), (.76, .08)], 3), .3, .09, gold(), s, z=.62); o.location.x = .06
        ending('d4', '#ffe9ea')
    if p == 'a':
        g = G('a1'); iphone('p-offline.jpg', 4.3, (1.6, -4.05, 3.0), (-11, -16, 7), g, SILVER)
        s = shape('cloud', .92, glass('cloud', '#dcebff', spread=.07), g, (-2.95, -.95, 5.4), (-8, 18, 6), 1.3, .56); shape('down', .72, pbr('arrow', '#ffffff', .2, 0, 1), s, (0, -.12, .9), (0, 0, 0), .24, .07)
        g = G('a2'); iphone('p-words.jpg', 4.2, (-1.2, -3.95, 3.0), (-11, 16, -7), g, SILVER)
        s = shape('bubble', 1.02, glass('bub', '#bcd7ff', spread=.06, milk=.1), g, (2.1, -1.15, 5.4), (-8, -16, 7), .8, .24); words('Blessed is', 'fig600.ttf', .60, glow('bubt', '#0b2350'), s, (0, .23, .48), track=.98)
        g = G('a3'); iphone('p-player.jpg', 4.1, (1.2, -3.8, 3.0), (-11, -16, 6), g, DARK)
        s = group('save', (-2.15, -1.6, 5.4), (-9, 18, -8), g); solid(rr(3.2, 3.2, .95, 40), 1.0, .46, glass('tile', '#cfe2ff', spread=.07), s, res=16)
        shape('down', .95, pbr('arrow2', '#ffffff', .2, 0, 1), s, (0, .22, .7), (0, 0, 0), .22, .07); solid(rr(1.5, .3, .149, 20), .22, .07, pbr('tray', '#ffffff', .2, 0, 1), s, z=.7).location.y = -.98
        ending('a4', '#eaf2ff')
    if p == 'm':
        g = G('m1'); iphone('p-rings.jpg', 3.9, (1.15, -3.0, 2.8), (-9, -14, 5), g, DARK)
        s = group('dome', (-2.35, -2.1, 5.2), (14, 0, 5), g); V = []; F = []; q = 128
        prof = [(1.12, -1.35), (1.2, -1.32), (1.24, -1.2), (1.24, -.95), (1.36, -.85), (1.36, -.7)]+[((1.5*math.cos(x)+.1*math.sin(2*x)), 1.75*math.sin(x)-.45) for x in [math.pi/2*i/40 for i in range(40)]]
        prof = smooth(prof[:6], 1)+prof[6:]; prof = [(0, -1.35)]+prof
        for x, y in prof[1:]: V += [(x*math.cos(2*math.pi*j/q), y, x*math.sin(2*math.pi*j/q)) for j in range(q)]
        L_ = len(prof)-1; F += [(i*q+j, (i+1)*q+j, (i+1)*q+(j+1) % q, i*q+(j+1) % q) for i in range(L_-1) for j in range(q)]; V += [(0, -1.35, 0), (0, 1.30, 0)]
        F += [(L_*q, j, (j+1) % q) for j in range(q)]+[(L_*q+1, (L_-1)*q+(j+1) % q, (L_-1)*q+j) for j in range(q)]
        me = bpy.data.meshes.new('dome'); me.from_pydata(V, [], F); me.shade_smooth(); me.materials.append(glass('domeg', '#7fe0b8', spread=.06)); o = link(bpy.data.objects.new('dome', me)); o.parent = s
        tube([(0, 1.2), (0, 2.0)], .05, gold(), s); ball(.17, gold(), s, (0, 1.5, 0)); ball(.11, gold(), s, (0, 1.78, 0))
        shape('moon', 1, gold(), s, (0, 2.24, 0), (0, 0, 0), .1, .02)
        g = G('m2'); iphone('p-reciters.jpg', 4.2, (-1.5, -3.95, 3.0), (-11, 16, -6), g, DARK)
        s = group('phones', (2.75, -2.3, 5.3), (-8, -26, -8), g); b = glass('band', '#c9f2df', spread=.06)
        tube([(1.62*math.cos(t), 1.75*math.sin(t)) for t in [math.radians(-6+192*i/60) for i in range(61)]], .2, b, s)
        for x in (-1, 1): solid(rr(.86, 1.9, .429, 40), 1.5, .4, b, s, res=16).location = (x*1.52, -.75, 0); solid(rr(.34, 1.35, .169, 30), 1.0, .14, gold(), s).location = (x*.98, -.75, 0)
        g = G('m3'); iphone('p-who.jpg', 4.2, (1.2, -3.95, 3.0), (-11, -16, 6), g, DARK)
        s = group('lens', (-2.55, -1.75, 5.3), (-8, 18, 0), g); solid(disc(1.45), .62, .3, glass('lensg', '#e9fff6', spread=.07), s, res=16); tube([(1.5*math.cos(t), 1.5*math.sin(t)) for t in [2*math.pi*i/96 for i in range(96)]], .17, gold(), s, cyclic=True)
        tube([(-1.08, -1.08), (-1.4, -1.4)], .16, gold(), s); tube([(-1.4, -1.4), (-2.35, -2.35)], .3, glass('handle', '#7fe0b8', spread=.05), s)
        ending('m4', '#dff7ec')
    if p == 'h':
        g = G('h1'); iphone('p-exam.jpg', 4.2, (1.0, -3.95, 3.0), (-11, -16, 6), g, DARK); s = group('steps', (-.45, -3.68, 5.4), (-8, 14, 6), g); s.scale = (.92,)*3
        for i in range(5): solid(rr(1.32, .82, .375, 40), .7, .3, glass('st%d' % (i == 0), '#ffc65c' if i == 0 else '#d6f3e6', spread=.06), s, res=14).location.x = (i-2)*1.52
        g = G('h2'); iphone('p-me.jpg', 4.2, (-1.1, -3.95, 3.0), (-11, 16, -6), g, DARK); shape('tick', 1.22, glass('tick', '#8fe6bd', spread=.07), g, (2.2, -1.6, 5.4), (-8, -20, 4), .95, .4)
        g = G('h3'); iphone('p-fath.jpg', 4.4, (1.35, -4.1, 2.8), (-11, -16, 6), g, DARK)
        s = shape('bubble', .74, glass('starg', '#ffe6b0', spread=.07), g, (-3.0, -1.0, 5.4), (-8, 18, -6), .8, .24)
        for x in (-1, 0, 1): ball(.15, gold(), s, (x*.55, 0, .42))
        ending('h4', '#fff2dc')
def objects_b():
    ribbon()
    g = G('b0'); iphone('p-rosedark.jpg', 4.4, (.9, -4.3, 3.0), (-12, 18, -9), g, DARK); loupe('pill.png', 3.9, (-1.75, -1.2, 5.8), (-8, 14, 10), g, '#fff0f2')
    g = G('b1'); iphone('p-rose.jpg', 4.3, (-1.35, -4.0, 3.4), (-10, 16, 6), g, SILVER); iphone('p-rosecard.jpg', 3.7, (2.35, -4.9, 2.2), (-10, -16, -8), g, SILVER)
    g = G('b2'); iphone('p-violetdark.jpg', 4.3, (1.35, -4.0, 3.4), (-10, -16, -6), g, DARK); iphone('p-violetcard.jpg', 3.7, (-2.35, -2.7, 2.2), (-10, 16, 8), g, DARK)
    g = G('b3'); macbook('d-page.jpg', 7.9, (0, -3.95, 2.8), (8, -10, 1.5), g, 100)
    ending('b4', '#ffe9ea')
def globe(r, g):
    """A hollow ball of glass with the land raised on it in gold. The start shows Makkah."""
    m = glass('ball', '#ffe9e4', spread=.05); ball(r, m, g, (0, 0, 0)); o = ball(r*.93, m, g, (0, 0, 0)); o.data.flip_normals()
    im = bpy.data.images.load(A+'w/land.png'); W, H = im.size; import numpy as np
    px = np.empty(W*H*4, 'f'); im.pixels.foreach_get(px); px = px.reshape(H, W, 4)[..., 0]; land = (px+np.roll(px, -1, 1))/2 > .5     # row 0 is the South Pole
    land[:3] = False; land[-3:] = False; j, i = np.nonzero(land); a = lambda j, i: j*W+(i % W); Q = np.stack([a(j, i), a(j, i+1), a(j+1, i+1), a(j+1, i)], 1); u, inv = np.unique(Q, return_inverse=True)
    lat = np.radians((u//W)/H*180-90); lon = np.radians((u % W)/W*360-180-LON0); V = np.stack([np.cos(lat)*np.sin(lon), np.sin(lat), np.cos(lat)*np.cos(lon)], 1)*r*1.004
    me = bpy.data.meshes.new('land'); me.from_pydata(V.tolist(), [], inv.reshape(-1, 4).tolist()); me.materials.append(pbr('landgold', '#F6D596', .3, 1)); o = link(bpy.data.objects.new('land', me)); o.parent = g
    n = o.modifiers.new('s', 'SMOOTH'); n.factor = .5; n.iterations = 4; n = o.modifiers.new('t', 'SOLIDIFY'); n.thickness = r*.022; n.offset = 1; me.shade_smooth(); n = o.modifiers.new('e', 'EDGE_SPLIT'); n.split_angle = math.radians(50)
    o.visible_shadow = False; return o     # its shadow would turn on the wall, and only the ball is drawn again for the film
LON0 = 42; CREAM = '#F3EADB'
def address(g, tint, k, y):
    p = group('pill', (0, y, 1.0), (0, 0, 0), g); solid(rr(6.5, 1.36, .66, 40), .62, .3, glass('clear', tint, spread=.07), p, res=16); words('www.almauiza.app', 'fig600.ttf', .56, glow('url', '#4B0B1C' if k == 'c0' else INK[k][1]), p, (0, -.17, .36), track=1.0)
def creamy():
    """Cream paper that takes the light and shadow higher up, and at the foot is the exact flat colour of the post below."""
    m = pbr('cream', CREAM, .75); t = m.node_tree; p = t.nodes['Principled BSDF']; o = [n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = lin('#F2EADA'); c = t.nodes.new('ShaderNodeTexCoord'); x = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'
    for i, v in enumerate((-4.1, -5.95, .3, 1), 1): r.inputs[i].default_value = v
    k = t.nodes.new('ShaderNodeMixShader'); t.links.new(c.outputs['Object'], x.inputs[0]); t.links.new(x.outputs[1], r.inputs[0]); t.links.new(r.outputs[0], k.inputs[0]); t.links.new(p.outputs[0], k.inputs[1]); t.links.new(e.outputs[0], k.inputs[2]); t.links.new(k.outputs[0], o.inputs[0]); return m
# the new row: Home from above, the surahs' flowers, the khutbahs. Screen, and whether it is a light one
NEW = {'x0': ('makkah', 0), 'x1': ('madinah', 1), 'x2': ('daily', 0), 'x3': ('surah', 1), 'y0': ('mulk', 0), 'y1': ('kahf', 1), 'y2': ('flowerlist', 0), 'y3': ('flowers', 1),
       'z0': ('khutbah', 0), 'z1': ('sentences', 0), 'z2': ('urdu', 0), 'z3': ('duas', 0)}
def objects_w():
    ribbon(); k = tile; g = G(k); ph = lambda img, f=DARK, x=0, t=1: iphone(img if k[0] in 'xyz' else 'w/'+img, 4.0, (x, -3.3, 3.0), (-7, 13*t, -4*t), g, f)
    if k == 'c0':
        s = group('globe', (0, -1.42, 4.4), (24, 0, -9), g); s['turn'] = 1; globe.land = globe(2.72, s); address(g, '#fff6ea', k, -5.2)
        # the cream of the post below ("From the page. To the heart.") rises into this one, with a gold lip
        E = crom([(-6.4, -9.5), (-5.3, -7.2), (-4.45, -5.6), (-3.2, -4.62), (-1.2, -4.3), (1.4, -4.25), (3.4, -3.75), (5.6, -2.7), (8, -1.6)], 24)
        solid([(x, y) for x, y in E]+[(8, -9.5)], .24, .06, creamy(), g, z=.13); tube([(x, y, .26) for x, y in E], .035, gold(), g)
    if k == 'c1': macbook('w/c1.jpg', 8.3, (0, -4.1, 2.8), (8, -9, 1.5), g, 100)
    if k == 'c2': macbook('w/c2m.jpg', 7.7, (-.75, -3.9, 2.6), (8, -9, 1.5), g, 100); iphone('w/c2p.jpg', 2.3, (3.05, -3.15, 9.5), (-6, -15, 4), g, DARK)
    if k == 'c3': ph('c3.jpg')
    if k == 'l0': ph('l0.jpg', SILVER)
    if k == 'l1': macbook('w/l1.jpg', 8.3, (0, -4.1, 2.8), (8, 9, -1.5), g, 100)
    if k == 'l2': ph('l2.jpg', SILVER, 0, -1)
    if k == 'r0': macbook('w/r0.jpg', 7.7, (.12, -3.95, 2.8), (8, -9, 1.5), g, 100)
    if k == 'r1': ph('r1.jpg', DARK, 0, -1)
    if k in NEW and k[0] + k[1] not in ('z0', 'z1', 'z2'): t = 1 if int(k[1]) % 2 == 0 else -1; iphone('n-'+NEW[k][0]+'.jpg', 4.85, (0, -4.22, 3.0), (-7, 11*t, -3.5*t), g, SILVER if NEW[k][1] else DARK)
    elif k in NEW: ph('n-'+NEW[k][0]+'.jpg', SILVER if NEW[k][1] else DARK, 0, 1 if int(k[1]) % 2 == 0 else -1)
    if int(k[1]) == WEB[k[0]][1]:      # a little lower and smaller than the nine's, to leave the Arabic line its air
        tn = {'x': '#e8f1ff', 'z': '#dff7ec'}.get(k[0], '#ffe9ea'); m = glass('clear', tn, spread=.07); solid(rr(5.2, 4.65, 1.3, 40), 1.0, .44, m, g, z=1.75, res=16).location.y = -1.55; mark(3.8, g, (0, -1.55, 3.0)); address(g, tn, k, -5.1)
IVORY, DEEP = ('#F8EFE2', '#4B0B1C', '#8A5E22'), '#FFF8ED'
INK.update({'l0': ('#380816', DEEP, '#e9cb92'), 'l1': IVORY, 'l2': ('#741D36', DEEP, '#e9cb92'), 'l3': ('#500B20', DEEP, '#e9cb92'), 'c0': ('#500B20', DEEP, '#e9cb92'), 'c1': (CREAM, *IVORY[1:]), 'c2': ('#260610', DEEP, '#e9cb92'), 'c3': ('#E5C58A', '#3A0A18', '#6d1f2f'), 'c4': ('#500B20', DEEP, '#e9cb92'), 'r0': ('#380816', DEEP, '#e9cb92'), 'r1': IVORY, 'r2': ('#500B20', DEEP, '#e9cb92')})
TEXT.update({'l0': ('Don\u2019t just watch.\nTry it.', ''), 'l1': ('Tajweed,\nunder glass.', ''), 'l2': ('Can you\ncomplete it?', ''), 'l3': ('Your next ayah\nawaits.', ''),
  'c0': ('We\u2019re live.', ''), 'c1': ('A new home\nfor Al Mau\u2019iza.', ''), 'c2': ('On your desk.\nIn your hand.', ''), 'c3': ('Take a\nlook around.', ''), 'c4': ('One step closer.', ''),
  'r0': ('Turn the dial.\nGo back in time.', ''), 'r1': ('The voices\nyou grew up with.', ''), 'r2': ('Which Ramadan\nwill you hear?', '')})
INK.update({'x0': ('#0A1B3A', DEEP, '#e9cb92'), 'x1': IVORY, 'x2': ('#0F2A5C', DEEP, '#e9cb92'), 'x3': (CREAM, *IVORY[1:]), 'x4': ('#0A1B3A', DEEP, '#e9cb92'),
  'y0': ('#1C1108', '#F6E4C0', '#e9cb92'), 'y1': IVORY, 'y2': ('#380816', DEEP, '#e9cb92'), 'y3': ('#E5C58A', '#3A0A18', '#6d1f2f'), 'y4': ('#500B20', DEEP, '#e9cb92'),
  'z0': ('#06382E', DEEP, '#e9cb92'), 'z1': IVORY, 'z2': ('#1C1108', '#F6E4C0', '#e9cb92'), 'z3': ('#0B3B31', DEEP, '#e9cb92'), 'z4': ('#0B4A3A', DEEP, '#e9cb92')})
TEXT.update({'x0': ('Makkah,\nfrom above.', ''), 'x1': ('Madinah,\nfrom above.', ''), 'x2': ('The latest prayers.\nPress play.', ''), 'x3': ('Every surah,\none swipe away.', ''), 'x4': ('One look.\nBoth mosques.', ''),
  'y0': ('Every ayah\nis a petal.', ''), 'y1': ('Follow the petals.\nFind your ayah.', ''), 'y2': ('114 surahs.\n114 flowers.', ''), 'y3': ('It turns gold\nas you listen.', ''), 'y4': ('Which surah\nwill you choose?', ''),
  'z0': ('Understand\nthe khutbah.', ''), 'z1': ('Word by word,\nor by sentence.', ''), 'z2': ('In English.\nOr in Urdu.', ''), 'z3': ('Witr duas,\nin one place.', ''), 'z4': ('This Friday,\nlisten closer.', '')})
INK.update({'b0': ('#4B0B1C', '#ffffff', '#eac3c8'), 'b1': ('#F3E1DF', '#4B0B1C', '#8c5560'), 'b2': ('#331238', '#ffffff', '#d5bfe6'), 'b3': ('#F8F5F2', '#4B0B1C', '#85616a'), 'b4': ('#5A0F22', '#ffffff', '#eac3c8')})
TEXT.update({'b0': ('The word you\u2019re on,\nunder glass.', 'It moves as you recite. Beta'), 'b1': ('Make it rose.', 'Pages and glass, matched.'), 'b2': ('Make it violet.', 'Eight glass colours to choose from.'),
  'b3': ('Room for\nboth pages.', 'The printed mushaf, side by side on a Mac.'), 'b4': ('Free.\nFor everyone.', 'Built as Sadaqah Jariyah.')})
INK.update({'d1': ('#F4E4D4', '#5A0F22', '#8c5560'), 'd2': ('#3A0915', '#ffffff', '#e0b6bb'), 'd3': ('#150C08', '#F6E4C0', '#b99c72'), 'd4': ('#5A0F22', '#ffffff', '#eac3c8'),
  'a1': ('#0A3A9E', '#ffffff', '#c3d6fb'), 'a2': ('#E3EDFB', '#0b2350', '#55698f'), 'a3': ('#081226', '#ffffff', '#9fb2d6'), 'a4': ('#F7F7F5', '#101114', '#6b6d73'),
  'm1': ('#E4F0E9', '#0b3b31', '#4f7268'), 'm2': ('#0B3B31', '#ffffff', '#a9d3c4'), 'm3': ('#0A100E', '#F3E3BE', '#a5a184'), 'm4': ('#0B4A3A', '#ffffff', '#b4dccd'),
  'h1': ('#0F4438', '#ffffff', '#b4dccd'), 'h2': ('#F7E2D3', '#0b3b31', '#6c6d5d'), 'h3': ('#171009', '#F6E4C0', '#b99c72'), 'h4': ('#F3EADB', '#0b3b31', '#5f7168')})
TEXT.update({'d1': ('Scroll back\nto 1414.', 'Pick the year. Hear that Ramadan.'), 'd2': ('One ayah.\nEvery Ramadan.', 'Ar-Rahman 55:13, year after year.'), 'd3': ('Hear it.\nFollow it.', 'The ayah moves with the recitation.'), 'd4': ('Go back.\nPress play.', 'Free for everyone.'),
  'a1': ('Save it once.\nTake it anywhere.', 'Pages, translations and voice following. Beta'), 'a2': ('Meaning,\nword by word.', 'English under the Arabic.'), 'a3': ('Download tonight.\nListen in the air.', 'One surah, or a whole Ramadan.'), 'a4': ('Wherever\nyou land.', 'Free for everyone.'),
  'm1': ('Madinah,\nyear by year.', 'Taraweeh from 1416 AH to 1447.'), 'm2': ('Voices\nyou know.', 'Full recitations, in one place.'), 'm3': ('Whose voice\nis that?', 'Hold up your phone and find out. Beta'), 'm4': ('Closer to\nboth mosques.', 'Free for everyone.'),
  'h1': ('Could you\ncarry on?', 'It gives you an ayah. You recite the next.'), 'h2': ('Every day\nyou read.', 'Kept on your own calendar.'), 'h3': ('Stuck? He says\nthe next word.', 'Fath, for reciting from memory. Beta'), 'h4': ('Keep it\nin your heart.', 'Free for everyone.')})
# where the light sits on each wall: x, y, radius, colour, strength
HALO = {'00': (-1, 0, 7, '#ffffff', .12), '10': (0, 0, 7.5, '#c23a52', .55), '20': (-1, -.5, 7, '#fff4dc', .15), '01': (-.6, .8, 7, '#2f6fe0', .75), '11': (0, .1, 5.6, '#5a3c12', .22), '21': (0, 1, 8, '#12876b', .5),
  '02': (1, -2, 7, '#ffffff', .15), '12': (0, -2.4, 7, '#fff3d4', .4), '22': (0, -1, 8, '#ffffff', .2), 'b0': (-1, -1, 7.5, '#c23a52', .5), 'b1': (0, -2, 8, '#ffffff', .15), 'b2': (0, -1, 8, '#8a45c4', .5), 'b3': (0, -1, 8, '#ffffff', .1), 'b4': (0, -1.5, 7, '#d04a60', .6)}
HALO.update({'d1': (0, -1, 8, '#ffffff', .15), 'd2': (0, -1, 8, '#c23a52', .5), 'd3': (0, -1, 8, '#a8641e', .4), 'd4': (0, -1.5, 7, '#d04a60', .6), 'a1': (0, -1, 8, '#4f8cff', .6), 'a2': (0, -1, 8, '#ffffff', .15), 'a3': (0, -1, 8, '#2f6fe0', .55), 'a4': (0, -1, 7, '#ffffff', .15),
  'm1': (0, -1, 8, '#ffffff', .15), 'm2': (0, -1, 8, '#12876b', .5), 'm3': (0, -1, 8, '#1d7a5f', .4), 'm4': (0, -1.5, 7, '#1fae86', .5), 'h1': (0, -1, 8, '#1fae86', .5), 'h2': (0, -1, 8, '#ffffff', .15), 'h3': (0, -1, 8, '#a8641e', .4), 'h4': (0, -1.5, 7, '#fff4dc', .2)})
HALO.update({k: (0, -1, 8, '#ffffff', .12) if INK[k][0] == '#F8EFE2' else (0, -1, 8, '#fff3d4', .3) if k == 'c3' else (0, -1.2, 7.5, '#c23a52', .5) for k in INK if k[0] in 'lcrxyz' and k[1].isdigit()})
HALO.update({k: (0, -1.2, 7.5, c, .5) for k, c in (('x0', '#2f5fb8'), ('x2', '#2f5fb8'), ('x4', '#2f5fb8'), ('y0', '#a8641e'), ('y2', '#c23a52'), ('z0', '#12876b'), ('z2', '#a8641e'), ('z3', '#12876b'), ('z4', '#1fae86'))})
def wallmat(k, c):
    """The post's own colour, with a soft light on the wall behind its object for the glass to bend."""
    m = pbr('wall', c, .75); t = m.node_tree; p = t.nodes['Principled BSDF']; x, y, rad, hc, e = HALO[k]
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.vector_type = 'TEXTURE'; mp.inputs['Location'].default_value = (x, y, 0); mp.inputs['Scale'].default_value = (rad,)*3
    gr = t.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'QUADRATIC_SPHERE'; mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = e
    t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], gr.inputs[0]); t.links.new(gr.outputs[1], mu.inputs[0]); t.links.new(mu.outputs[0], p.inputs['Emission Strength']); p.inputs['Emission Color'].default_value = lin(hc)
    return m
def stage(k):
    wall, ink, soft = INK[k]; g = G(k); c, r = (int(k[0]), int(k[1])) if SET == 'A' else (int(k[1]), 0); o0 = T(c, r); dark = sum(lin(wall)[:3]) < .6
    sheet([(-30, -30), (30, -30), (30, 30), (-30, 30)], wallmat(k, wall), g)
    h, s = TEXT[k]; low = r == 1; n = h.count('\n'); I = glow('ink', ink); S = glow('soft', soft)
    top = -3.0 if low else 3.75
    if k == '11': top = -4.25
    head = [words(h, 'fig600.ttf', 1.12, I, g, (0, top, .03), maxw=7.9, track=.95)]
    if SET == 'W':     # one line of Arabic under the English, nothing else
        f = A+f'w/ar-{k}.png'; a = bpy.data.images.load(f, check_existing=True).size; hh = 1.16; w = hh*a[0]/a[1]; o = sheet([(-w/2, -hh/2), (w/2, -hh/2), (w/2, hh/2), (-w/2, hh/2)], glow('ar', img=f, alpha=True), g); o.location = (0, top-1.1*n-.80, .03); o.visible_shadow = False; head.append(o)
    else: head.append(words(s, 'fig500.ttf', .39, S, g, (0, top-1.1*n-.72, .03), maxw=7.9, track=1.0))
    if k == '22' or SET in 'CW':  # the ribbon mirrored the headline as dark shards between the beads
        for o in head: o.visible_glossy = o.visible_transmission = False
    if k == '00': words('*After one 48 MB\ndownload. Beta.', 'fig500.ttf', .22, S, g, (-3.1, -5.68, .03), 'LEFT', track=1.0)
    if k != '11' and not (SET in 'BC' and k[1] == '4') and not (SET == 'W' and k[1] != '0' and int(k[1]) == WEB[k[0]][1]):
        y = 5.5 if not low else -5.72
        words('Al Mau\u2019iza', 'DMSerif.ttf', .40, I, g, (.3, y-.13, .03), track=1.0); mark(.52, g, (-1.0, y, .05))
    # light: a hard-edged sun for the shadow, long soft boxes for the glass and metal to catch
    def light(kind, e, loc, look, size=None, col='#ffffff', **kw):
        l = bpy.data.lights.new('l', kind); l.energy = e; l.color = lin(col)[:3]
        if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size
        for a, b in kw.items(): setattr(l, a, b)
        o = link(bpy.data.objects.new('l', l)); o.location = o0+Vector(loc); o.rotation_euler = (o0+Vector(look)-o.location).to_track_quat('-Z', 'Y').to_euler(); return o
    light('SUN', 2.3 if not dark else 3.0 if k != '11' else 1.2, (-7, 9, 13), (0, 0, 0), angle=math.radians(5))
    f = 1 if not dark else 1.25
    light('AREA', 420*f, (-13, 3, 9), (0, 0, 2), (1.6, 16)); light('AREA', 300*f, (13, 5, 8), (0, 0, 2), (1.2, 14)); light('AREA', 260*f, (0, 14, 9), (0, 0, 1), (14, 1.4)); light('AREA', 160*f, (2, -14, 7), (0, -1, 2), (12, 1))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (1, 1, 1, 1); b.inputs[1].default_value = .42 if not dark else .26 if k != '11' else .07
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 12.5; cam.clip_end = 200; o = link(bpy.data.objects.new('c', cam)); o.location = o0+Vector((0, 0, 60)); sc.camera = o

if tile == 'url':     # the address in its glass pill, on black, for the ends of the films
    sheet([(-30, -30), (30, -30), (30, 30), (-30, 30)], glow('black0', '#000000', k=0)); p = group('pill', (0, 0, 1.2)); solid(rr(6.5, 1.36, .66, 40), .62, .3, glass('urlg', '#ffffff', spread=.05, milk=.05), p, res=16)
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = .5
    Q = rr(6.3, 1.16, .56, 40); P = [(a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n) for a, b in zip(Q, Q[1:]+Q[:1]) for n in [max(1, int(math.dist(a, b)/.04))] for k in range(n)]
    for i in range(len(P)): x, y = P[i]; e = min(1, .10+.9*max(0, -.16*x+.9*y)**1.6+.45*max(0, .16*x-.9*y)**1.6); tube([P[i], P[(i+1) % len(P)]], .011, RIM[int(e*47)], p, z=.31)
    words('www.almauiza.app', 'fig600.ttf', .56, glow('urlt', '#fff6e2'), p, (0, -.17, .36), track=1.0); u = p.children[-1]; u.visible_glossy = u.visible_transmission = False
    for x, y, z, sx, sy, e, c in ((-5, 6, 6, 9, 1, 380, '#fff3da'), (5, 5, 5, 6, .8, 240, '#cfe0ff'), (0, -6, 5, 10, .8, 200, '#ffd9a0')):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.color = lin(c)[:3]; l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; o = link(bpy.data.objects.new('l', l)); o.location = (x, y, z); o.rotation_euler = (Vector((0, 0, 1))-o.location).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 12.5; o = link(bpy.data.objects.new('c', cam)); o.location = (0, 0, 60); sc.camera = o
else: {'A': objects, 'B': objects_b, 'C': objects_c, 'W': objects_w}[SET](); stage(tile)
r = sc.render; r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.adaptive_threshold = .015; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 16; cy.transmission_bounces = 14; cy.transparent_max_bounces = 16; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 6
r.resolution_x, r.resolution_y = int(1080*scale), int(1350*scale); r.image_settings.file_format = 'PNG'; r.image_settings.color_depth = '16'
sc.view_settings.view_transform = 'Khronos PBR Neutral'
os.makedirs(HERE+'/out', exist_ok=True)
if SET == 'W':     # where each screen lies in the picture: three corners, for the film that is laid over it
    bpy.context.view_layer.update(); at = lambda o, x, y: (lambda p: [round((p.x-T(int(tile[1]), 0).x+5)/10, 6), round((6.25-p.y)/12.5, 6)])(o.matrix_world @ Vector((x, y, 0)))
    J = {}
    for o in sc.objects:
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('scr'):
            X = [v.co.x for v in o.data.vertices]; Y = [v.co.y for v in o.data.vertices]; J[o.data.materials[0].name[3:]] = [at(o, min(X), max(Y)), at(o, max(X), max(Y)), at(o, min(X), min(Y))]
    json.dump(J, open(f'{HERE}/out/{tile}.json', 'w'))
if len(sys.argv) > 6:     # python ig.py c0 SCALE SAMPLES PART PARTS FRAMES : the globe turning once, only the part of the picture it covers
    part, parts, N = map(int, sys.argv[4:7]); r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = .16, .84, .12, .66
    for f in range(part, N, parts):
        globe.land.rotation_euler.y = 2*math.pi*f/N; r.filepath = f'{HERE}/out/g{f:04d}.png'; bpy.ops.render.render(write_still=True)
else: r.filepath = f'{HERE}/out/{tile}.png'; bpy.ops.render.render(write_still=True)
