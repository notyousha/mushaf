# Shapes and materials shared with the Instagram posts (from ig.py).
import bpy, json, math, os, sys
from mathutils import Vector, Matrix
A = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/a/'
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
