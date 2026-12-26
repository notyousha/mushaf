# "What if you could go back in time?"  One radio, four sheikhs, eleven changes.
# blender-python film.py PART PARTS STEP SCALE SAMPLES : draws every STEP-th frame, PART of PARTS, into out/
import sys, os, math, random, json
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); os.chdir(H)
import numpy as np
from kit import *
PART, PARTS, STEP, SCALE, SPP = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]), int(sys.argv[5])
FPS = 30; W, HH = 1440, 2560; ART = H+'/a/'; LEVEL = np.load(ART+'level.npy')
SHOTS = [('radio', 0, 3.3), ('cassette', 3.3, 5.9), ('tape', 5.9, 8.2), ('desk', 8.2, 10.6), ('counter', 10.6, 17.0), ('morph', 17.0, 22.4), ('phone', 22.4, 30.3), ('coin', 30.3, 34.3)]
cl = lambda x, a=0, b=1: max(a, min(b, x))
def S(t, a, b, p=0): x = cl((t-a)/(b-a)); return x*x*x*(x*(6*x-15)+10)          # smooth, still at both ends
def out(t, a, b): x = cl((t-a)/(b-a)); return 1-(1-x)**4
def inn(t, a, b): x = cl((t-a)/(b-a)); return x**3
def mix(a, b, k): return tuple(p+(q-p)*k for p, q in zip(a, b)) if isinstance(a, (tuple, list)) else a+(b-a)*k
MOVE = []; EACH = []
def move(o, f): MOVE.append((o, f)); return o              # f(t) -> dict(loc, rot in degrees, s)
def pose(o, d):
    if 'loc' in d: o.location = d['loc']
    if 'rot' in d: o.rotation_euler = [math.radians(r) for r in d['rot']]
    if 's' in d: o.scale = (d['s'],)*3 if not isinstance(d['s'], tuple) else d['s']
# ---------------------------------------------------------------- materials
def tex(t, img, **k):
    i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(img, check_existing=True); i.extension = 'EXTEND'; return i
def wood(name='wood', a='#2c130a', b='#7a4322', along=1):
    """Walnut: long grain, darker rings, a thin old lacquer."""
    m, t, o = mat(name); N, K = t.nodes.new, t.links.new; c = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); s = [7, 7, 7]; s[along] = .55; mp.inputs['Scale'].default_value = s; K(c.outputs['Object'], mp.inputs[0])
    n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.1; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .62; n.inputs['Distortion'].default_value = 1.1; K(mp.outputs[0], n.inputs[0])
    f = N('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 14; f.inputs['Detail'].default_value = 4; K(mp.outputs[0], f.inputs[0])
    r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = .34, .68; e[0].color, e[1].color = lin(a), lin(b); x = e.new(.5); x.color = lin('#532a14'); K(n.outputs[0], r.inputs[0])
    mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = .45; K(r.outputs[0], mu.inputs[6]); K(f.outputs[1], mu.inputs[7])
    p = N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = .42; p.inputs['Coat Weight'].default_value = .7; p.inputs['Coat Roughness'].default_value = .12; K(mu.outputs[2], p.inputs[0])
    bu = N('ShaderNodeBump'); bu.inputs[0].default_value = .12; bu.inputs['Distance'].default_value = .02; K(f.outputs[0], bu.inputs['Height']); K(bu.outputs[0], p.inputs['Normal']); K(p.outputs[0], o.inputs[0]); return m
def brass(name='brass', c='#C2924C', rough=.24, spun=False):
    m, t, o = mat(name); p = t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs[0].default_value = lin(c); p.inputs['Metallic'].default_value = 1; p.inputs['Roughness'].default_value = rough
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 6; r = t.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value = rough*.7; r.inputs[4].default_value = rough*1.7; t.links.new(n.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], p.inputs['Roughness'])
    if spun: p.inputs['Anisotropic'].default_value = .85; g = t.nodes.new('ShaderNodeTangent'); g.direction_type = 'RADIAL'; g.axis = 'Z'; t.links.new(g.outputs[0], p.inputs['Tangent'])
    t.links.new(p.outputs[0], o.inputs[0]); return m
def printed(name, img, rough=.55, coat=.25, lit=0):
    m, t, o = mat(name); i = tex(t, img); p = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(i.outputs[0], p.inputs[0]); p.inputs['Roughness'].default_value = rough; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .2
    if lit: t.links.new(i.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = lit
    t.links.new(p.outputs[0], o.inputs[0]); m['p'] = p.name; return m
def shader(m): return m.node_tree.nodes[m['p']]
def wall(c0, c1, z=-3, size=60):
    """The burgundy the film lives in; it can turn to black. Its own colour is lit by the lamps."""
    m, t, o = mat('wall'); p = t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = .62; t.links.new(p.outputs[0], o.inputs[0]); sheet([(-size, -size), (size, -size), (size, size), (-size, size)], m, z=z)
    EACH.append(lambda t: p.inputs[0].__setattr__('default_value', mix(lin(c0), lin(c1), DARK_(t)))); return m
def DARK_(t): return S(t, 15.6, 17.8)
def lamp(kind, e, loc, look, size=1, col='#ffffff', name='l', spot=50, blend=.8):
    l = bpy.data.lights.new(name, kind); l.energy = e; l.color = lin(col)[:3]
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size if isinstance(size, tuple) else (size, size)
    if kind == 'SPOT': l.spot_size = math.radians(spot); l.spot_blend = blend; l.shadow_soft_size = size
    o = link(bpy.data.objects.new(name, l)); o.location = loc; o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def warm(k=1, look=(0, 0, 0)):
    lamp('AREA', 2300*k, (-6, 7, 8), look, (3, 6), '#ffd9a6'); lamp('AREA', 800*k, (7, 1, 6), look, (2, 7), '#ffb27a'); lamp('SPOT', 2600*k, (3, 10, -1.5), look, .6, '#ffe2b8', spot=60)
def cool(k=1, look=(0, 0, 0)):
    lamp('AREA', 1900*k, (-6, 6, 8), look, (2, 7), '#fff1dc'); lamp('AREA', 1300*k, (7, 3, 5), look, (1.2, 8), '#ffe9c9'); lamp('AREA', 900*k, (0, -9, 4), look, (7, 1.5), '#e4c58a')
def halo(c, r, loc, k):
    m, t, o = mat('halo'); uv = t.nodes.new('ShaderNodeUVMap'); g = t.nodes.new('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-1, -1, 0); mp.inputs['Scale'].default_value = (2, 2, 1); t.links.new(uv.outputs[0], mp.inputs[0]); t.links.new(mp.outputs[0], g.inputs[0]); p = t.nodes.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 1.7; t.links.new(g.outputs[0], p.inputs[0]); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = lin(c); q = t.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = k; t.links.new(p.outputs[0], q.inputs[0]); t.links.new(q.outputs[0], e.inputs[1]); tr = t.nodes.new('ShaderNodeBsdfTransparent'); a = t.nodes.new('ShaderNodeAddShader'); t.links.new(e.outputs[0], a.inputs[0]); t.links.new(tr.outputs[0], a.inputs[1]); t.links.new(a.outputs[0], o.inputs[0]); o = sheet(rect(2*r, 2*r), m); o.location = loc; o.visible_shadow = False; return q
def world(c='#1a0d08', k=.35, env=.55):
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; b = t.nodes['Background']; b.inputs[0].default_value = lin(c); b.inputs[1].default_value = k
    # brass and glass are only as good as the room they mirror: a warm studio that the lens itself never sees
    g = t.nodes.new('ShaderNodeTexGradient'); co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, -math.pi/2); mp.inputs['Location'].default_value = (.5, 0, 0); mp.inputs['Scale'].default_value = (.5, .5, .5); r = t.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = lin('#1a0c07'); e[1].color = lin('#ffe7bd'); e[0].position, e[1].position = .30, .95; m = e.new(.62); m.color = lin('#7a4a26')
    t.links.new(co.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], g.inputs[0]); t.links.new(g.outputs[0], r.inputs[0]); h = t.nodes.new('ShaderNodeBackground'); h.inputs[1].default_value = env; t.links.new(r.outputs[0], h.inputs[0]); lp = t.nodes.new('ShaderNodeLightPath'); x = t.nodes.new('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Camera Ray'], x.inputs[0]); t.links.new(h.outputs[0], x.inputs[1]); t.links.new(b.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], t.nodes['World Output'].inputs[0])
def camera(f):
    """f(t) -> eye, look, lens(mm), focus point, f-stop, roll"""
    c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c)); c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.dof.use_dof = True; c.dof.aperture_blades = 0; sc.camera = o
    def go(t):
        e, l, mm, fo, fs, ro = f(t); e, l = Vector(e), Vector(l); z = (e-l).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); q = Matrix((x, y, z)).transposed().to_quaternion()
        o.location = e; o.rotation_mode = 'QUATERNION'; r = q @ Matrix.Rotation(math.radians(ro), 3, 'Z').to_quaternion()
        if o.rotation_quaternion.dot(r) < 0: r.negate()
        o.rotation_quaternion = r; c.lens = mm; c.dof.focus_distance = max(.1, (Vector(fo)-e).length); c.dof.aperture_fstop = fs
    CAM.append((o, go))
CAM = []
def dust(n, box, r=.012, seed=1):
    g = random.Random(seed); m = glow('dust', '#ffd9a0', k=1.6)
    for i in range(n):
        p = [g.uniform(-b, b) for b in box]; v = [g.uniform(-.12, .12) for _ in p]; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r*g.uniform(.5, 1.5)); o = bpy.context.object; o.data.materials.append(m)
        move(o, lambda t, p=p, v=v, a=g.random()*6: dict(loc=(p[0]+v[0]*t, p[1]+v[1]*t+.05*math.sin(t+a), p[2]+3+v[2]*t)))
def ring(r, n=96, x=0, y=0): return [(x+r*math.cos(2*math.pi*i/n), y+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def rect(w, h, x=0, y=0): return [(x-w/2, y-h/2), (x+w/2, y-h/2), (x+w/2, y+h/2), (x-w/2, y+h/2)]
# ---------------------------------------------------------------- the radio
RW, RH, RD = 4.4, 6.9, 2.0; KY = -2.15; DY = -.62; GY = 1.62
YX = lambda y: -1.75*1+(150+(y-1400)*42)/2400*3.5          # where a year sits on the dial
def knob(r, parent, d=.5, teeth=60):
    g = group('knob', parent=parent); B, SP = brass('kb'), brass('ks', '#D2A45C', .2, True)
    P = [((r+(.028*r if i % 2 else 0))*math.cos(math.pi*i/teeth), (r+(.028*r if i % 2 else 0))*math.sin(math.pi*i/teeth)) for i in range(2*teeth)]
    solid(P, d, .035*r, B, g, z=d/2, res=3); solid(ring(r*.86), .05, .02, SP, g, z=d+.012); tube(ring(r*.90), .022*r, B, g, z=d+.03, cyclic=True)
    solid(ring(r*.36), .10, .03, B, g, z=d+.05); tube(ring(r*.36), .014*r, pbr('kd', '#2a0f0c', .5), g, z=d+.095, cyclic=True); solid(rect(.055*r, .34*r, 0, r*.62), .03, .008, pbr('kp', '#5a1420', .3, 0, .6), g, z=d+.05); return g
def radio(split=False):
    """Returns the parts, so that the last time we see it they can come apart."""
    P = {}; WD = wood(); WV = wood('woodv', '#241009', '#653519', 0); B = brass(); root = group('radio')
    def part(n, f, c=(0, 0, 0)): g = group(n, c, parent=root); f(g); P[n] = g; return g
    # the case: two cheeks, a crown, a foot, and two front boards
    part('left', lambda g: solid(rr(.34, RH, .15), RD, .06, WD, g), (-RW/2+.17, 0, -RD/2)); part('right', lambda g: solid(rr(.34, RH, .15), RD, .06, WD, g), (RW/2-.17, 0, -RD/2))
    part('crown', lambda g: solid(rr(RW-.5, .42, .18), RD, .06, WV, g), (0, RH/2-.21, -RD/2)); part('foot', lambda g: solid(rr(RW-.5, .42, .18), RD, .06, WV, g), (0, -RH/2+.21, -RD/2))
    part('board1', lambda g: solid(rr(RW-.66, 3.17, .1), .3, .04, WD, g, holes=[ring(1.38, 96, 0, GY-1.485)]), (0, 1.485, -.22)); part('board2', lambda g: solid(rr(RW-.66, 3.27, .1), .3, .04, WD, g, holes=[rr2(3.36, .88, .1, 0, DY+1.735)]), (0, -1.735, -.22))
    def grille(g):
        solid(ring(1.44), .1, .02, pbr('cloth', '#3a0f16', .95), g, z=-.32); tube(ring(1.40), .055, B, g, z=.0, cyclic=True); tube(ring(1.28), .018, B, g, z=.0, cyclic=True)
    part('grille', grille, (0, GY, 0)); bars = []
    for i in range(11):
        x = (i-5)*.226; h = 2*math.sqrt(1.28**2-x*x)*.97; b = group('bar', (x, GY, -.06), parent=root); q = solid(rr(.085, 1, .04), .09, .03, B, b); q.scale.y = h; q.name = 'slat'; bars.append((b, q, h))
    P['bars'] = bars
    m = printed('dial', ART+'dial.jpg', .35, .2, 1.15); shader(m)
    part('dial', lambda g: (sheet(rect(3.4, .907), m, g), solid(rr(3.5, 1.02, .1), .05, .015, glass('dg', '#fff4de', spread=0, ior=1.2), g, z=.10), tube(rr(3.44, .98, .1), .045, B, g, z=.02, cyclic=True)), (0, DY, -.12)); P['dialm'] = m
    part('needle', lambda g: solid(rect(.026, .78), .03, .008, glow('needle', '#ff3a1e', k=2.2), g), (0, DY, -.05))
    P['knob'] = knob(.86, root); P['knob'].location = (0, KY, -.05); P['k1'] = knob(.34, root, .34, 34); P['k1'].location = (-1.42, KY, -.05); P['k2'] = knob(.34, root, .34, 34); P['k2'].location = (1.42, KY, -.05); P['root'] = root; return P
def rr2(w, h, r, x, y): return [(a+x, b+y) for a, b in rr(w, h, r)]
def turn(t): return -210*S(t, .15, 2.5)-70*max(0, t-2.0)
def shot_radio():
    world('#2a120b', .4); wall('#4A101B', '#080706', z=-2.4); warm(1.0, (0, -1, 0)); P = radio(); lamp('POINT', 26, (0, DY, .5), (0, 0, 0), col='#ffc777')
    solid(rect(40, .3, 0, -RH/2-.15), 12, .05, wood('table', '#160806', '#371509', 0), z=0)
    move(P['knob'], lambda t: dict(rot=(0, 0, turn(t)))); move(P['needle'], lambda t: dict(loc=(YX(mix(1447, 1408, S(t, .15, 2.5))), DY, -.05))); dust(46, (2.4, 3.4, 1.6))
    def cam(t):
        k = inn(t, 2.2, 3.35); a = S(t, 0, 2.4); e = mix((mix(-1.3, .5, a), mix(-1.7, -.9, a), mix(6.6, 6.0, a)), (0, KY, 2.02), S(t, 2.0, 3.35)); l = mix((0, -.75, 0), (0, KY, 0), S(t, 1.8, 2.8)); return e, l, 38, mix((0, KY+.2, .5), (0, KY, .5), a), mix(1.4, 5, S(t, 2.2, 3.2)), 0
    camera(cam)
# ---------------------------------------------------------------- the cassette
def shot_cassette():
    world('#2a120b', .45); wall('#4A101B', '#080706', z=-3.2); warm(1.0); dust(30, (3, 4, 1.6), seed=4); g = group('c'); w, h = 6.3, 4.0; SH = pbr('shell', '#1c0c0b', .32, 0, .6); WIN = rr2(2.9, 1.0, .3, 0, -.25)
    solid(rr(w, h, .22), .16, .05, SH, g, z=.20, holes=[WIN]); solid(rr(w, h, .22), .5, .05, SH, g, z=-.2)
    solid([(-2.3, -2.0), (2.3, -2.0), (2.0, -1.25), (-2.0, -1.25)], .2, .04, SH, g, z=.32); L = rect(5.5, 2.48, 0, .52)
    m = printed('label', ART+'label.jpg', .7, .05); me = sheet_hole(L, WIN, m, g, .292)
    solid(rr2(2.96, 1.06, .32, 0, -.25), .04, .01, glass('wg', '#fff2dc', spread=0, ior=1.12), g, z=.285); IV = pbr('hub', '#efe3cb', .4, 0, .3)
    for s, r in ((-1, .98), (1, .62)):
        solid(ring(r, 96), .1, .01, pbr('pack', '#2b140c', .25, 0, .5), g, z=.13).location.x = s*1.02; g.children[-1].location.y = -.25
        hb = group('hub', (s*1.02, -.25, .2), parent=g); solid(ring(.36, 72), .1, .02, IV, hb, holes=[ring(.27, 72)])
        for k in range(6): q = solid(rect(.07, .13, 0, .22), .1, .01, IV, hb); q.rotation_euler.z = k*math.pi/3
        move(hb, lambda t: dict(rot=(0, 0, turn(t)*1.0)))
    for x in (-2.95, 2.95):
        for y in (-1.8, 1.8): o = solid(ring(.09, 24), .05, .015, brass('sc', '#a8a29a', .3), g, z=.29); o.location.x, o.location.y = x, y
    # the tape comes loose from the mouth and falls towards the next picture
    rib = ribbon([(.9, -1.6, .3), (.75, -2.3, .55), (.35, -3.2, 1.0), (.0, -4.6, 1.2), (0, -7, 1.3), (0, -12, 1.3)], .34, pbr('tape', '#7a4526', .22, .35, .6), g)
    drop = lambda t: S(t, 4.6, 5.7); move(rib, lambda t: dict(loc=(0, 3.6*(1-drop(t)), -1.2*(1-drop(t))))); move(g, lambda t: dict(rot=(mix(0, -7, S(t, 3.4, 4.8)), mix(0, 7, S(t, 3.4, 5.4)), mix(0, 3, S(t, 3.4, 5.2)))))
    def cam(t):
        a = out(t, 3.25, 4.6); k = S(t, 4.7, 5.95); e = mix((-1.02, -.25, 1.25), (0, .1, 13.6), a); l = mix((-1.02, -.25, 0), (0, .1, 0), a); e = mix(e, (.53, -7.4, 3.9), k); l = mix(l, (.53, -7.6, 1.2), k); return e, l, 38, mix((-1.02, -.25, .25), (0, 0, .3), a) if k < .5 else (.53, -7, 1.3), 4, 0
    camera(cam)
def sheet_hole(P, Q, m, parent, z):
    xs = [p[0] for p in P]; ys = [p[1] for p in P]; o = solid(P, .012, .002, m, parent, z=z, res=1, holes=[Q]); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.uv_layers.clear() if hasattr(me.uv_layers, 'clear') else None
    u = me.uv_layers[0] if me.uv_layers else me.uv_layers.new()
    for l in me.loops: v = me.vertices[l.vertex_index].co; u.data[l.index].uv = ((v.x-min(xs))/(max(xs)-min(xs)), (v.y-min(ys))/(max(ys)-min(ys)))
    n = link(bpy.data.objects.new('lab', me)); n.parent = parent; n.location.z = z; bpy.data.objects.remove(o); return n
def ribbon(P, w, m, parent=None, n=240, wf=None):
    """A flat strip along a path; its picture runs from the first point (top) to the last."""
    Q = [Vector(p) for p in P]; ext = [Q[0]*2-Q[1]]+Q+[Q[-1]*2-Q[-2]]; C = []
    for i in range(n+1):
        u = i/n*(len(Q)-1); k = min(int(u), len(Q)-2); f = u-k; a, b, c, d = ext[k:k+4]; C.append(.5*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3))
    D = [0]
    for i in range(n): D.append(D[-1]+(C[i+1]-C[i]).length)
    V, F_ = [], []
    for i, c in enumerate(C): ww = (wf(D[i]/D[-1]) if wf else w)/2; V += [c+Vector((-ww, 0, 0)), c+Vector((ww, 0, 0))]
    for i in range(n): F_.append((2*i, 2*i+2, 2*i+3, 2*i+1))
    me = bpy.data.meshes.new('r'); me.from_pydata(V, [], F_); u = me.uv_layers.new()
    for l in me.loops: v = l.vertex_index; u.data[l.index].uv = (v % 2, 1-D[v//2]/D[-1])
    me.materials.append(m); o = link(bpy.data.objects.new('r', me)); o.parent = parent; [setattr(p, 'use_smooth', True) for p in me.polygons]; return o
# ---------------------------------------------------------------- tape into film
SW, SL = 3.0, 27.0; KA = 4292; KC = SL/2-(KA+481)/9000*SL          # the Kaaba's frame, up and down the strip
def shot_tape():
    world('#2a120b', .4); wall('#2E0A11', '#080706', z=-3.5); warm(1.5, (0, 3, 0)); lamp('AREA', 1500, (-4, 13, 7), (0, 10, 0), (3, 6), '#ffd9a6'); dust(24, (2.5, 6, 1.5), seed=9)
    m, t, o = mat('film'); a, e = tex(t, ART+'strip.png'), tex(t, ART+'strip-lit.png'); p = t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = .5; p.inputs['Coat Weight'].default_value = 0; p.inputs['Specular IOR Level'].default_value = .2; K = t.links.new; K(a.outputs[0], p.inputs[0]); K(a.outputs[0], p.inputs['Emission Color'])
    mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 1.0; K(e.outputs[0], mu.inputs[0]); K(mu.outputs[0], p.inputs['Emission Strength']); tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); K(a.outputs[1], mx.inputs[0]); K(tr.outputs[0], mx.inputs[1]); K(p.outputs[0], mx.inputs[2]); K(mx.outputs[0], o.inputs[0])
    yk = KC; pts = [(0, SL/2-i*SL/12, .55*math.sin(i*1.25)*max(0, 1-abs(SL/2-i*SL/12-yk)/2.2 if abs(SL/2-i*SL/12-yk) < 2.2 else 1)) for i in range(13)]
    ribbon([(0, SL/2-i*SL/12, 0) for i in range(13)], SW, m, wf=lambda u: mix(.55, SW, S(u, .06, .34)))
    def cam(t):
        k = S(t, 5.7, 7.35); y = mix(SL/2-1.5, yk, k); z = mix(3.4, 8.2, math.sin(math.pi*min(1, k*1.02))**1.0*.75+.25*k); d = S(t, 7.25, 8.22); z = mix(z, 2.83, d); sway = math.sin(k*math.pi)*1.3; return (sway, y-1.1*math.sin(k*math.pi), z), (0, y, 0), 38, (0, y, 0), 3.2, 3*math.sin(k*math.pi)
    camera(cam)
# ---------------------------------------------------------------- the desk
def photo(img, w, parent=None):
    im = bpy.data.images.load(ART+img, check_existing=True); h = w*im.size[1]/im.size[0]; g = group(img, parent=parent); solid(rr(w, h, .03), .03, .008, pbr('pb', '#e9dcc0', .7), g, z=-.02); sheet(rect(w*.998, h*.998), printed(img, ART+img, .4, .5), g, z=-.003); return g, h
CN = (-1.0, -5.05, .12)                                        # where the date card lies: the counter begins there
def shot_desk():
    world('#2a120b', .5); wall('#4A101B', '#080706', z=-.02); warm(.62, (0, -1, 0)); dust(20, (3, 4, 1), seed=12)
    a, h = photo('print-kaaba.jpg', 3.9); a.location = (-.15, 1.3, .06); a.rotation_euler.z = math.radians(-2.5); km = shader([c for c in a.children if c.name.startswith('f')][0].data.materials[0]); km.id_data.links.new([n for n in km.id_data.nodes if n.type == 'TEX_IMAGE'][0].outputs[0], km.inputs['Emission Color']); EACH.append(lambda t: km.inputs['Emission Strength'].__setattr__('default_value', .75*(1-S(t, 8.2, 9.2))))
    j, _ = photo('print-jaber.jpg', 3.35); land = lambda t, u: 1-out(t, u, u+.55)
    move(j, lambda t: dict(loc=(mix(.75, 5, land(t, 8.65)), mix(-3.35, -5.5, land(t, 8.65)), .14+2.2*land(t, 8.65)), rot=(0, 0, mix(5, 38, land(t, 8.65)))))
    c, _ = photo('card.jpg', 2.9); move(c, lambda t: dict(loc=(CN[0], mix(CN[1], -9, land(t, 9.1)), .24+1.5*land(t, 9.1)), rot=(0, 0, mix(-3, -30, land(t, 9.1)))))
    lift = lambda t: 0      # the digits stay on the card, the camera goes to them
    for i, d in enumerate('1408'):
        o = words(d, 'DMSerif.ttf', .74, brass('dg', '#8c2a30', .4) if 0 else pbr('dg', '#7a1c24', .35, 0, .6), None, (0, 0, 0), extrude=.012, bevel=.006)
        move(o, lambda t, i=i: dict(loc=(CN[0]+(i-1.5)*mix(.46, .92, lift(t)), mix(CN[1], -9, land(t, 9.1))-.1+(1.5-i)*-.024*(1-lift(t)), .28+1.5*land(t, 9.1)+1.5*lift(t)), rot=(0, 0, mix(-3, 0, lift(t))), s=mix(1, 1.62, lift(t))))
    def cam(t):
        a_ = out(t, 8.15, 9.3); k = S(t, 9.6, 10.65); e = mix((-.15, 1.5, 4.62), (0, -1.0, 13.4), a_); l = (e[0], e[1], 0); e = mix(e, (CN[0], CN[1]-.1, 4.3), k); l = mix(l, (CN[0], CN[1]-.1, .28), k); return e, l, 38, (l[0], l[1], .2+.08*k), 4, mix(-2.5, 0, a_)
    camera(cam)
def words(s, font, size, m, parent, loc, align='CENTER', extrude=0, bevel=0):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.font = bpy.data.fonts.load(A+font, check_existing=True); cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'; cu.extrude = extrude; cu.bevel_depth = bevel; cu.bevel_resolution = 3; cu.materials.append(m); o = link(bpy.data.objects.new('t', cu)); o.parent = parent; o.location = loc; return o
# ---------------------------------------------------------------- the year counter: brass, then glass
YEARS = [(10.6, 1408), (11.25, 1410), (15.9, 1410), (17.0, 1414)]
def yearat(t):
    y = YEARS[0][1]
    for (a, p), (b, q) in zip(YEARS, YEARS[1:]):
        if t >= a: y = mix(p, q, S(t, a, b))
    return y
def shot_counter():
    world('#2a120b', .45); wall('#4A101B', '#080706', z=-3.4); warm(.7, (0, .8, 0)); L = [lamp('AREA', 0, p, (0, .8, 0), s, '#ffe9c9') for p, s in (((-6, 5, 6), (1.4, 8)), ((6, 2, 6), (1, 8)), ((0, -8, 5), (7, 1.2)))]; EACH.append(lambda t: [setattr(l.data, 'energy', 1300*DARK_(t)) for l in L]); dust(22, (3, 4, 1.4), seed=21)
    G = lambda t: S(t, 15.3, 16.9); g = group('ctr'); r, w = 1.02, .86
    # each drum carries the digits round it; old enamel gives way to glass with gold figures
    m, t, o = mat('drum'); N, K = t.nodes.new, t.links.new; a, b = tex(t, ART+'drum-old.png'), tex(t, ART+'drum-new.png'); p = N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = .3; p.inputs['Coat Weight'].default_value = .6; K(a.outputs[0], p.inputs[0])
    gl = glass_nodes(t, lin('#fbeccb'), spread=.03, ior=1.3); em = N('ShaderNodeBsdfPrincipled'); em.inputs[0].default_value = lin('#E4C58A'); em.inputs['Metallic'].default_value = 1; em.inputs['Roughness'].default_value = .2; em.inputs['Emission Color'].default_value = lin('#E4B868'); em.inputs['Emission Strength'].default_value = .75
    m1 = N('ShaderNodeMixShader'); ge = N('ShaderNodeNewGeometry'); sz = N('ShaderNodeSeparateXYZ'); K(ge.outputs['Normal'], sz.inputs[0]); gt = N('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .12; K(sz.outputs[2], gt.inputs[0]); ff = N('ShaderNodeMath'); ff.operation = 'MULTIPLY'; K(gt.outputs[0], ff.inputs[0]); K(b.outputs[0], ff.inputs[1]); bk = N('ShaderNodeMath'); bk.operation = 'SUBTRACT'; bk.inputs[0].default_value = 1; K(ge.outputs['Backfacing'], bk.inputs[1]); fb = N('ShaderNodeMath'); fb.operation = 'MULTIPLY'; K(ff.outputs[0], fb.inputs[0]); K(bk.outputs[0], fb.inputs[1]); K(fb.outputs[0], m1.inputs[0]); K(gl, m1.inputs[1]); K(em.outputs[0], m1.inputs[2]); m2 = N('ShaderNodeMixShader'); K(p.outputs[0], m2.inputs[1]); K(m1.outputs[0], m2.inputs[2]); K(m2.outputs[0], o.inputs[0]); EACH.append(lambda t: m2.inputs[0].__setattr__('default_value', G(t)))
    n = 160; V = [(x, r*math.cos(2*math.pi*k/n), r*math.sin(2*math.pi*k/n)) for k in range(n) for x in (-w/2, w/2)]; F_ = [(2*k, 2*k+1, (2*k+3) % (2*n), (2*k+2) % (2*n)) for k in range(n)]
    for i in range(4):
        me = bpy.data.meshes.new('d'); me.from_pydata(V, [], F_); u = me.uv_layers.new()
        for f in me.polygons:
            for l in f.loop_indices:
                v = me.loops[l].vertex_index; k = v//2; k = n if (k == 0 and f.index == n-1) else k; u.data[l].uv = (v % 2, 1-k/n)
            f.use_smooth = True
        me.materials.append(m); d = link(bpy.data.objects.new('d', me)); d.parent = g; x = (i-1.5)*.94
        def ang(t, i=i):
            y = yearat(t); q = 10**(3-i); lo = y/q; dgt = math.floor(lo) % 10+(cl((y % q)-(q-1)) if q > 1 else y % 1); return dict(loc=(x_(i), 0, 0), rot=(TURN(dgt), 0, 0))
        move(d, ang)
        for s in (-1, 1): q = tube([(x+s*.45, r*1.012*math.cos(a_), r*1.012*math.sin(a_)) for a_ in np.linspace(0, 2*math.pi, 90)[:-1]], .022, METAL(G), g, cyclic=True)
    fr = solid(rr(4.5, 1.86, .34), .5, .12, METAL(G), g, z=.72, holes=[rr(3.86, 1.24, .12)]); solid(rr(4.5, 1.86, .34), .2, .06, METAL(G), g, z=-1.2); move(g, lambda t: dict(loc=(0, mix(0, 2.05, S(t, 11.1, 12.3)), 0), rot=(mix(0, 5, S(t, 11, 12.6))-5*S(t, 16.2, 17), 0, 0)))
    j, _ = photo('print-ayyub.jpg', 3.7); move(j, lambda t: dict(loc=(-9*inn(t, 15.0, 15.9), mix(-9.5, -2.05, out(t, 11.0, 12.1)), .2), rot=(-4, mix(26, -5, out(t, 11, 12.3))+3*math.sin(t*.8), mix(-14, -3, out(t, 11, 12.2)))))
    s, _ = photo('print-sudais.jpg', 3.7); move(s, lambda t: dict(loc=(0, mix(-9.8, -2.05, out(t, 15.55, 16.6)), .2), rot=(-4, mix(-24, 5, out(t, 15.6, 16.9)), mix(12, 2.5, out(t, 15.6, 16.7)))))
    def cam(t): z = mix(9.2, 12.9, S(t, 10.9, 12.4)); z -= 1.0*S(t, 12.0, 15.3)-1.0*S(t, 15.2, 16.6); return (mix(0, .5*math.sin((t-12)*.45), S(t, 11.5, 13)), mix(0, -.1, S(t, 11, 12.4)), z), (0, mix(0, -.1, S(t, 11, 12.4)), 0), 38, (0, 0, 1), 5.6, 0
    camera(cam)
x_ = lambda i: (i-1.5)*.94
TURN = lambda d: 90-((9-d)+.5)/10*360*1                    # digit d faces us
_M = {}
def METAL(G):
    if 'm' in _M: return _M['m']
    m, t, o = mat('metal'); p = t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs[0].default_value = lin('#B78A4A'); p.inputs['Metallic'].default_value = 1; p.inputs['Roughness'].default_value = .27; g = glass_nodes(t, lin('#f6e2b4'), spread=.03, ior=1.4); x = t.nodes.new('ShaderNodeMixShader'); t.links.new(p.outputs[0], x.inputs[1]); t.links.new(g, x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0]); EACH.append(lambda t: x.inputs[0].__setattr__('default_value', G(t))); _M['m'] = m; return m
# ---------------------------------------------------------------- the phone's screen: two real pictures, one sliding over the other
PW = 2.9; PH = PW*2868/1320
def screen(name):
    m, t, o = mat(name); N, K = t.nodes.new, t.links.new; uv = N('ShaderNodeUVMap'); s = N('ShaderNodeSeparateXYZ'); K(uv.outputs[0], s.inputs[0]); w = N('ShaderNodeValue'); w.outputs[0].default_value = 0; a, b = N('ShaderNodeTexImage'), N('ShaderNodeTexImage'); a.extension = b.extension = 'EXTEND'
    ma = N('ShaderNodeMapping'); mb = N('ShaderNodeMapping'); K(uv.outputs[0], ma.inputs[0]); K(uv.outputs[0], mb.inputs[0]); K(ma.outputs[0], a.inputs[0]); K(mb.outputs[0], b.inputs[0]); g = N('ShaderNodeMath'); g.operation = 'GREATER_THAN'; K(s.outputs[0], g.inputs[0]); sub = N('ShaderNodeMath'); sub.operation = 'SUBTRACT'; sub.inputs[0].default_value = 1; K(w.outputs[0], sub.inputs[1]); K(sub.outputs[0], g.inputs[1])
    x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(g.outputs[0], x.inputs[0]); K(a.outputs[0], x.inputs[6]); K(b.outputs[0], x.inputs[7]); e = N('ShaderNodeEmission'); K(x.outputs[2], e.inputs[0]); K(e.outputs[0], o.inputs[0])
    def show(p, q=None, k=0, lit=1):
        a.image = bpy.data.images.load(ART+p, check_existing=True); b.image = bpy.data.images.load(ART+(q or p), check_existing=True); w.outputs[0].default_value = k; ma.inputs['Location'].default_value[0] = k*.35; mb.inputs['Location'].default_value[0] = k-1; e.inputs[1].default_value = lit
    return m, show
def phone(parent=None):
    g = group('phone', parent=parent); w, h = PW, PH; r = w*.158; b = w*.026; FR = pbr('fr', '#c9b28a', .26, 1); solid(rr(w+2*b, h+2*b, r+b), w*.112, w*.026, FR, g, z=-w*.056); solid(rr(w+1.35*b, h+1.35*b, r+.7*b), w*.012, w*.005, BLACK, g, z=w*.002)
    m, show = screen('scr'); sheet(rr(w, h, r), m, g, z=w*.0095)
    for y, l, s in ((.30, .10, -1), (.205, .165, -1), (.105, .165, -1), (.185, .25, 1)): o = solid(rr(w*.03, l*w*1.05, w*.012), w*.045, w*.01, FR, g, z=-w*.056); o.location.x = s*(w/2+b+w*.002); o.location.y = h*y
    return g, show
# ---------------------------------------------------------------- the radio comes apart; the phone was inside it
def shot_morph():
    world('#120a07', .35); wall('#080706', '#080706', z=-6); cool(1.15); hq = halo('#7a2a1e', 8, (0, 0, -5.5), .5); P = radio(); ph, show = phone(); T0, T1 = 18.55, 20.7; O = lambda t, d=0: S(t, T0+d, T1+d*.6); lp = lamp('POINT', 26, (0, DY, .5), (0, 0, 0), col='#ffc777'); EACH.append(lambda t: setattr(lp.data, 'energy', 26*(1-O(t))))
    show('s-play00.jpg'); move(ph, lambda t: dict(loc=(0, 0, mix(-1.0, 0, S(t, 19.4, 21.0))), rot=(0, mix(0, 10, S(t, 20.6, 22.4)), 0))); EACH.append(lambda t: show('s-play%02d.jpg' % PLAY(t), lit=S(t, 20.1, 20.95)))
    fly = dict(left=((-7.5, 1.0, 2.5), (10, -70, 25)), right=((7.5, -1.2, 2.5), (-12, 75, -22)), crown=((.8, 9.5, 3), (60, 10, -18)), foot=((-.6, -9.8, 3.5), (-70, -8, 14)), board1=((-3.2, 9.8, 5), (35, -40, 30)), board2=((3.5, -9.8, 5.5), (-40, 35, -30)), k1=((-4.8, -7, 5), (60, 40, 200)), k2=((4.8, -6.4, 5.4), (50, -50, -220)), grille=((0, 0, 0), (0, 0, 0)))
    for i, (n, (d, r)) in enumerate(fly.items()):
        if n == 'grille': continue
        o = P[n]; b = tuple(o.location); dl = {'board1': .12, 'board2': .18, 'left': .22, 'right': .26, 'crown': .1, 'foot': .3, 'k1': 0, 'k2': .06}[n]; pop = {'k1': 1.4, 'k2': 1.5}.get(n, .5)
        def f(t, b=b, d=d, r=r, dl=dl, pop=pop): a = S(t, T0-.25+dl, T0+.55+dl)*pop; k = inn(t, T0+.35+dl, T0+1.75+dl); return dict(loc=(b[0]+d[0]*k+(.25*a*(1 if b[0] > 0 else -1 if b[0] < 0 else 0)), b[1]+d[1]*k+(.22*a*(1 if b[1] > 0 else -1)), b[2]+a+d[2]*k), rot=tuple(q*(k+.05*a) for q in r))
        move(o, f)
    # speaker: the slats sound with the voice itself, then gather into the player's line
    ps = lambda px, py: ((px/1320-.5)*PW, (.5-py/2868)*PH, .07)
    LX0, LX1, LY = ps(88, 0)[0], ps(1232, 0)[0], ps(0, 2076)[1]; gr = P['grille']; move(gr, lambda t: dict(loc=(0, GY, mix(0, 1.2, S(t, T0-.1, T0+.8))-0), s=max(.001, 1-S(t, T0+.7, T0+1.35)), rot=(0, 0, 90*S(t, T0+.4, T0+1.4))))
    gold = brass('gb', '#E4C58A', .2)
    for i, (b, q, h) in enumerate(P['bars']):
        def f(t, i=i, h=h):
            a = S(t, T0, T0+.9); c = S(t, 19.45, 20.1); x = (i-5)*mix(mix(.226, .27, a), (LX1-LX0)/10, c); y = mix(mix(GY, 1.15, a), LY, c); return dict(loc=(x, y, (-.06+1.2*S(t, T0-.1, T0+.8)+.25*a)*(1-c)+.05*c), s=1.0)
        move(b, f)
        def lv(t, q=q, h=h, i=i): a = S(t, T0, T0+.9); c = S(t, 19.45, 20.1); v = float(LEVEL[int(cl((t-abs(i-5)*.045)*FPS, 0, len(LEVEL)-1))]); return dict(s=(mix(1, .35, c), max(.002, mix(mix(h, .34+1.6*v*(1-abs(i-5)*.09), a), .02, c)), mix(1, .1, c)))
        move(q, lv); EACH.append(lambda t, b=b: setattr(b.children[0], 'hide_render', t > 21.5))
    # dial: its years shrink to the playing line; its needle is where we are in the recording
    dl, nd = P['dial'], P['needle']; move(dl, lambda t: dict(loc=mix((0, DY, -.12), (0, LY, .06), S(t, 19.9, 21.2)) if t > 19.9 else (0, DY, -.12+1.0*S(t, T0, T0+.8)*(1-S(t, 19.4, 19.9)) if t < 19.4 else -.12+1.0*(1-S(t, 19.4, 19.9))), s=(mix(1, (LX1-LX0)/3.4, S(t, 19.9, 21.1)), max(.001, mix(1, .012, S(t, 20.0, 21.1))), max(.001, mix(1, .02, S(t, 20, 21.1))))))
    EACH.append(lambda t: [setattr(c, 'hide_render', t > 21.25) for c in dl.children]); EACH.append(lambda t: [setattr(c, 'hide_render', t > 21.45) for c in nd.children])
    move(nd, lambda t: dict(loc=(mix(YX(yearat(t) if t < 17 else 1414), ps(148, 0)[0], S(t, 19.9, 21.2)), mix(DY, LY, S(t, 19.9, 21.2)), mix(-.05, .1, S(t, 19.9, 21.2))+1.0*S(t, T0, T0+.8)*(1-S(t, 19.4, 19.9))), s=(1, mix(1, .12, S(t, 20, 21.2)), 1)))
    # the great knob becomes the play button
    kx, ky, _ = ps(660, 2340); kn = P['knob']; move(kn, lambda t: dict(loc=mix((0, KY, -.05+1.9*S(t, T0-.2, T0+.7)), (kx, ky, .03), S(t, 19.9, 21.3)), rot=(mix(0, 24, S(t, T0, T0+.8))*(1-S(t, 20.2, 21.2)), 0, 300*S(t, T0-.2, 21.3)), s=(mix(1, .30, S(t, 19.9, 21.3)), mix(1, .30, S(t, 19.9, 21.3)), mix(1, .06, S(t, 20.3, 21.3))))); EACH.append(lambda t: [setattr(c, 'hide_render', t > 21.4) for c in kn.children])
    def cam(t): k = S(t, 16.9, 18.4); e = mix((mix(0, YX(1414), 1)*.6, DY+.25, 5.4), (0, .62, 12.2), k); e = mix(e, (.0, .25, 11.0), S(t, 20.4, 22.4)); l = mix((YX(1414)*.6, DY, 0), (0, .62, 0), k); l = mix(l, (0, .75, 0), S(t, 20.4, 22.4)); return e, l, 38, (0, 0, .3), 5.6, 0
    camera(cam)
def PLAY(t): return int(cl(round(12+(t-21.0)*1.0), 10, 16))      # the app's own screen on ayah 7, as it is being recited
# ---------------------------------------------------------------- the app
FLOW = [(22.4, 23.7, 'play'), (23.7, 27.0, 'years'), (27.0, 28.1, 'madinah'), (28.1, 29.2, 'reciters'), (29.2, 30.3, 'list')]
def frame_of(n, t):
    if n == 'play': return 's-play%02d.jpg' % PLAY(t)
    if n == 'years': k = int(round(33*(1-S(t, 24.1, 26.6)))); return 's-years%02d.jpg' % {32: 33, 31: 33, 14: 15, 9: 10}.get(k, k)
    return {'madinah': 's-listen-madinah.jpg', 'reciters': 's-reciters.jpg', 'list': 's-y1414.jpg'}[n]
def shot_phone():
    world('#120a07', .35); wall('#080706', '#080706', z=-6); cool(1.15); halo('#7a2a1e', 8, (0, 0, -5.5), .5); ph, show = phone()
    def scr(t):
        i = max(k for k, f in enumerate(FLOW) if t >= f[0] or k == 0); n = FLOW[i][2]; k = S(t, FLOW[i][1]-.34, FLOW[i][1]) if i+1 < len(FLOW) else 0; show(frame_of(n, t), frame_of(FLOW[i+1][2], t) if k else None, k)
    EACH.append(scr)
    P0 = dict(loc=(0, 0, 0), rot=(0, 10, 0)); ry = lambda t: 10*math.cos((t-22.4)*.62)+2*math.sin((t-22.4)*1.3)
    move(ph, lambda t: dict(loc=(0, mix(0, -1.1, S(t, 22.4, 24)), 0), rot=(mix(0, -5, S(t, 22.4, 24)), mix(ry(t), 90, S(t, 29.6, 30.32)), 0)))
    camera(lambda t: ((0, .25, mix(11.0, 10.6, S(t, 22.4, 24.4))), (0, mix(.75, .2, S(t, 22.4, 24)), 0), 38, (0, 0, .3), 5.6, 0))
# ---------------------------------------------------------------- edge, coin, zero
def shot_coin():
    world('#120a07', .35); wall('#080706', '#080706', z=-6); cool(1.25); hz = halo('#a8542c', 8, (0, 0, -5.5), .5); EACH.append(lambda t: hz.inputs[1].__setattr__('default_value', mix(.5, .8, S(t, 31.2, 32.4))*(1-S(t, 33.6, 34.2)))); GD = brass('coin', '#E2B45E', .22); E0 = PH/2+PW*.026; c = group('coin'); R0 = 2.35
    P = [((R0+(.03 if i % 2 else 0))*math.cos(math.pi*i/90), (R0+(.03 if i % 2 else 0))*math.sin(math.pi*i/90)) for i in range(180)]; solid(P, .32, .04, GD, c, res=3)
    for s in (1, -1):
        f = group('face', (0, 0, s*.165), (0, 0 if s > 0 else 180, 0), c); tube(ring(R0*.9, 128), .05, GD, f, cyclic=True); [ball_(.045, GD, f, (R0*.97*math.cos(k*math.pi/36), R0*.97*math.sin(k*math.pi/36), 0)) for k in range(72)]; o = sheet(rect(2.9, 2.9*1208/1655), glow('mk', img=A+'mark.png', alpha=True, k=.95), f, z=.06)
        for q in (0, 45): star = solid(rect(R0*1.22, R0*1.22), .03, .012, brass('st', '#D9A548', .5), f, z=.002+q*.0004); star.rotation_euler.z = math.radians(q)
    spin = lambda t: 90-90*S(t, 30.3, 31.0)-90*S(t, 31.45, 32.0)
    move(c, lambda t: dict(loc=(0, mix(-1.1, 0, S(t, 30.3, 31.0)), 0), rot=(0, spin(t), 0), s=mix(E0/R0, 1, S(t, 30.3, 30.9)))); EACH.append(lambda t: hide(c, t >= 32.0))
    d = json.load(open(A+'letters.json'))['$0']; GL = glass('g0', '#fff6e4', spread=.06, ior=1.46); sz = 4.6; f = lambda q, x0: [((x-x0)*sz, (y)*sz) for x, y in q]; Q = []
    for p, *hs in d['s']: xs = [a[0] for a in p]; ys = [a[1] for a in p]; cx = (min(xs)+max(xs))/2; cy = (min(ys)+max(ys))/2; g = group('q'); solid([((x-cx)*sz, (y-cy)*sz) for x, y in p], .85, .3, GL, g, res=14, holes=[[((x-cx)*sz, (y-cy)*sz) for x, y in h] for h in hs]); Q.append((g, cx*sz, (max(xs)-min(xs))*sz))
    (dg, dx, dw), (zg, zx, zw) = Q; mid = (dx+zx)/2; fin = lambda t: S(t, 33.55, 34.25)
    move(zg, lambda t: dict(loc=(mix(0, zx-mid, S(t, 32.45, 33.0))*(1-fin(t)), 0, 0), rot=(0, 90-90*out(t, 32.0, 32.7)+4*math.sin(t*2)*(1-fin(t)), 0), s=(mix(1, .30, fin(t)), mix(1, .21, fin(t)), mix(1, .3, fin(t))))); EACH.append(lambda t: hide(zg, t < 32.0))
    move(dg, lambda t: dict(loc=(mix(-6.5, dx-mid, out(t, 32.4, 33.05))-7*inn(t, 33.5, 34.1), 0, 0), rot=(0, mix(-120, 0, out(t, 32.4, 33.2))-80*inn(t, 33.5, 34.1), 0))); EACH.append(lambda t: hide(dg, t < 32.35))
    camera(lambda t: ((0, mix(.25, 0, S(t, 30.3, 31)), mix(10.6, 12.4, S(t, 30.3, 31.2))), (0, mix(.2, 0, S(t, 30.3, 31)), 0), 38, (0, 0, .2), 8, 0))
def ball_(r, m, parent, loc): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r); o = bpy.context.object; o.parent = parent; o.location = loc; o.data.materials.append(m); return o
def hide(o, k):
    o.hide_render = k
    for c in o.children: hide(c, k)
# ---------------------------------------------------------------- drawing
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 12; cy.transmission_bounces = 12; cy.glossy_bounces = 5; cy.diffuse_bounces = 3; cy.transparent_max_bounces = 12; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 4
rd = sc.render; rd.resolution_x, rd.resolution_y = round(W*SCALE), round(HH*SCALE); rd.use_persistent_data = False; rd.use_motion_blur = SCALE > .4; rd.motion_blur_shutter = .5; rd.image_settings.file_format = 'PNG'; rd.image_settings.color_depth = '16' if SCALE > .4 else '8'; rd.fps = FPS; sc.view_settings.view_transform = 'Khronos PBR Neutral'
def clean():
    for c in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.worlds): [c.remove(x) for x in list(c)]
    MOVE.clear(); EACH.clear(); CAM.clear(); _M.clear()
KEEP = None
def draw(n):
    t = n/FPS
    for o in {id(o): o for o, _ in MOVE}.values(): o.animation_data_clear()
    for o, _ in CAM: o.animation_data_clear(); o.data.animation_data_clear()
    for f in EACH: f(t)
    if rd.use_motion_blur:
        for d in (-1, 0, 1):
            for o, f in MOVE:
                pose(o, f(t+d/FPS)); [o.keyframe_insert(p, frame=n+d) for p in ('location', 'rotation_euler', 'scale')]
            for o, f in CAM: f(t+d/FPS); o.keyframe_insert('location', frame=n+d); o.keyframe_insert('rotation_quaternion', frame=n+d)
        for o in [o for o, _ in MOVE]+[o for o, _ in CAM]:
            for c in o.animation_data.action.fcurves:
                for k in c.keyframe_points: k.interpolation = 'LINEAR'
        [f(t) for _, f in CAM]
    else:
        for o, f in MOVE: pose(o, f(t))
        for _, f in CAM: f(t)
    sc.frame_set(n); rd.filepath = f'{H}/out/{n:04d}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    os.makedirs('out', exist_ok=True); import time; only = os.environ.get('ONLY'); N = [n for n in range(0, round(SHOTS[-1][2]*FPS), STEP)]; RG = [tuple(map(int, q.split('-'))) for q in (os.environ.get('RANGE') or '0-9999').split(',')]; N = [n for n in N if any(a <= n <= b for a, b in RG)]; mine = [n for i, n in enumerate(N) if i % PARTS == PART]
    if only: mine = [int(x) for x in only.split(',')]
    for name, a, b in SHOTS:
        F_ = [n for n in mine if a <= n/FPS+1e-6 < b]
        if not F_: continue
        clean(); TITAN = SILVER = None; BLACK = pbr('black', '#050506', .12, 0, .4); globals()['BLACK'] = BLACK; globals()['shot_'+name]()
        for n in F_: s = time.time(); draw(n); print(name, n, round(time.time()-s, 1), 's', flush=True)
