// The cine reel: one page, one shot, a pure function of the time. seek(t) draws it. Units: 1 = 100 px of the app's 440 x 956 screen.
import * as T from './three.module.js'
import { filmScene, mix } from './scene.js'
const W = innerWidth, H = innerHeight, PR = devicePixelRatio, PH = H * PR, TAU = Math.PI * 2
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x) => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10) }, on = (t, a, b) => ss((t - a) / (b - a)), win = (t, a, b, c, d) => on(t, a, b) * (1 - on(t, c, d))
/** Smooth keys without overshoot (monotone cubic): keys [t, ...values]. */
function track(K) {
  const n = K.length, m = K[0].length - 1, D = [], S = []
  for (let c = 1; c <= m; c++) {
    const d = [], s = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][c] - K[i][c]) / (K[i + 1][0] - K[i][0]))
    for (let i = 0; i < n; i++) { if (!i || i === n - 1 || d[i - 1] * d[i] <= 0) s.push(0); else { const h0 = K[i][0] - K[i - 1][0], h1 = K[i + 1][0] - K[i][0]; s.push(3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i])) } }
    D.push(d); S.push(s)
  }
  return (t) => { t = cl(t, K[0][0], K[n - 1][0]); let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, a = u * u * (3 - 2 * u); return S.map((s, c) => K[i][c + 1] * (1 - a) + K[i + 1][c + 1] * a + h * u * (1 - u) * ((1 - u) * s[i] - u * s[i + 1])) }
}
// ------------------------------------------------------------------ sound: the app's own easing (scene.ts hear), at 60 a second
const [levels, verses] = await Promise.all(['levels.json', 'verses.json'].map((u) => fetch(u).then((r) => r.json())))
const SND = []
{ let o = 0, v = 0, lag = 0; const h = new Float32Array(32), b = new Float32Array(16), dt = 1 / 60
  for (let i = 0; i < levels.length * 2; i++) {
    const L = levels[i >> 1], N = levels[Math.min(levels.length - 1, (i >> 1) + 1)], q = (c) => i & 1 && N[0] >= 0 ? (L[c] + N[c]) / 2 : L[c], play = L[0] >= 0, l = play ? q(0) : 0
    o += ((play ? 1 : 0) - o) * Math.min(1, dt * 2.5); v += (l - v) * Math.min(1, dt * (l > v ? 14 : 4))
    for (let k = 0; k < 16; k++) { const x = play ? q(k + 1) : 0; b[k] += (x - b[k]) * Math.min(1, dt * (x > b[k] ? 16 : 5)) }
    lag += dt / .075; while (lag >= 1) { lag--; h.copyWithin(1, 0, 31) } h[0] = v
    SND.push({ on: o, voice: v, lag, hist: h.slice(), bands: b.slice() })
  } }
const sndAt = (t) => SND[cl(Math.round(t * 60), 0, SND.length - 1)]
// ------------------------------------------------------------------ the renderer
T.ColorManagement.enabled = false
const cv = document.getElementById('c'), R = new T.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true }); R.outputColorSpace = T.LinearSRGBColorSpace; R.setPixelRatio(PR); R.setSize(W, H, false); R.autoClear = false
const X = W * PR, Y = H * PR, rt = (w, h, s = 0) => new T.WebGLRenderTarget(w, h, { samples: s, depthBuffer: s > 0 }), rtA = rt(X, Y, 4), rtB = rt(X, Y, 4), bl = [rt(X >> 2, Y >> 2), rt(X >> 2, Y >> 2), rt(X >> 3, Y >> 3), rt(X >> 3, Y >> 3)]
const A = new T.Scene(), G = new T.Scene(), cam = new T.PerspectiveCamera(30, W / H, .3, 260)
const tex = async (u) => { const x = await new T.TextureLoader().loadAsync('a/' + u); x.anisotropy = 8; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter; return x }
const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -TAU / 4, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, TAU / 4); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, TAU / 4, TAU / 2); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, TAU / 2, TAU * .75); return s }
const flat = (w, h, r, u0 = 0, u1 = 1) => { const g = new T.ShapeGeometry(rr(w, h, r), 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, mix(u0, u1, p.getX(i) / w + .5), p.getY(i) / h + .5); return g }
const basic = (o) => new T.MeshBasicMaterial({ transparent: true, toneMapped: false, ...o })
const pre = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }
/** Dark titanium under studio strips of light, worked out from the face's own direction. uK: the colour of the picture nearby. */
const metal = new T.ShaderMaterial({ uniforms: { uK: { value: new T.Color(1, .8, .5) }, uA: { value: 1 }, uF: { value: 1 } }, transparent: true, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: 'varying vec3 n,v;uniform vec3 uK;uniform float uA,uF;void main(){vec3 N=normalize(n),r=reflect(normalize(v),N);float a=smoothstep(.1,.0,abs(r.x-.55))*smoothstep(-.6,.2,r.y),b=smoothstep(.09,.0,abs(r.x+.62)),c=smoothstep(.25,.9,r.y);vec3 k=vec3(.075,.073,.07)+vec3(.95,.92,.86)*(a*.75+b*.5)*uF+vec3(.6,.56,.5)*c*.45+uK*.16*pow(1.-abs(N.z),2.);gl_FragColor=vec4(k,uA);}' })
const body = (w, h, r, d) => { const g = new T.ExtrudeGeometry(rr(w - .1, h - .1, r - .05), { depth: d - .1, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 6, curveSegments: 28 }); g.translate(0, 0, -d + .05); return g }
// ------------------------------------------------------------------ the phone
const phone = new T.Group(); A.add(phone)
{ phone.add(new T.Mesh(body(4.66, 9.82, .78, .5), metal)); const bz = new T.Mesh(flat(4.58, 9.74, .74), basic({ color: 0x030303, transparent: false })); bz.position.z = .002; phone.add(bz)
  for (const [y, h, x] of [[1.9, .9, 2.35], [2.2, .55, -2.35], [1.35, .55, -2.35], [3.1, .3, -2.35]]) { const m = new T.Mesh(body(.1, h, .05, .16), metal); m.position.set(x, y, -.16); phone.add(m) } }
const names = ['p-makkah', 'p-madinah', ...Array.from({ length: 12 }, (_, i) => 'y' + (22 + i)), ...Array.from({ length: 29 }, (_, i) => 'r' + (11 + i)), 'm1', 'm2', 'm3', 'hifz', 'duo-l', 'duo-r', 'duo-shut'], TX = {}
await Promise.all(names.map(async (n) => (TX[n] = await tex(n + '.jpg'))))
const scr = [0, 1].map((i) => { const m = new T.Mesh(flat(4.4, 9.56, .62), basic({ map: TX['p-makkah'] })); m.position.z = .006 + i * .004; m.renderOrder = 1 + i; phone.add(m); return m })
const island = new T.Mesh(flat(1.26, .37, .185), basic({ color: 0 })); island.position.set(0, 4.78 - .325, .02); island.renderOrder = 9; phone.add(island)
const sheen = new T.Mesh(flat(4.4, 9.56, .62), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { s: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float s;void main(){float d=u.x*.9+u.y*.5-s;gl_FragColor=vec4(vec3(1.,.97,.9)*.055*smoothstep(.32,.0,abs(d)),1.);}' })); sheen.position.z = .03; sheen.renderOrder = 10; phone.add(sheen)
// the card with the live scene
const CS = Math.ceil(PH * 1.1), sc = document.createElement('canvas'); sc.width = sc.height = CS
const film = filmScene(sc, 1.5), st = new T.CanvasTexture(sc); st.generateMipmaps = false; st.minFilter = T.LinearFilter; st.premultiplyAlpha = true
const card = new T.Group(); card.position.set(0, 1.77, .02); phone.add(card)
const dark = new T.Mesh(flat(3.1, 3.1, .36), basic({ color: 0 })), live = new T.Mesh(flat(3.1, 3.1, .36), basic({ map: st, premultipliedAlpha: true, ...pre })), lett = new T.Mesh(new T.PlaneGeometry(3.1, 3.1), basic({ map: null }))
const LT = { mk: await tex('l-makkah.png'), md: await tex('l-madinah.png') }; dark.renderOrder = 4; live.renderOrder = 5; lett.renderOrder = 6; live.position.z = .004; lett.position.z = .008; lett.material.map = LT.mk; card.add(dark, live, lett)
// the light the picture throws round the phone
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.4})`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new T.CanvasTexture(c) })()
const halo = new T.Mesh(new T.PlaneGeometry(24, 24), basic({ map: soft, blending: T.AdditiveBlending, depthWrite: false })); halo.position.z = -3; A.add(halo)
// ------------------------------------------------------------------ lettering in space
await Promise.all(['600 60px Fig', '500 60px Fig', '60px Cai', '60px DM', '60px Amq'].map((f) => document.fonts.load(f, 'Aا')))
const word = (lines, w, h, res = 260) => { const c = document.createElement('canvas'); c.width = w * res; c.height = h * res; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'
  for (const [s, font, size, y, col, px = .5, max = w * .98] of lines) { let z = size; x.font = `${font.replace('$', z * res + 'px')}`; const m = x.measureText(s).width / res; if (m > max) { z *= max / m; x.font = `${font.replace('$', z * res + 'px')}` } x.fillStyle = col; x.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; x.fillText(s, w * res * px, y * h * res) }
  const t = new T.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; const m = new T.Mesh(new T.PlaneGeometry(w, h), basic({ map: t, depthWrite: false })); return m }
const cut = (v, a, b) => v.split(' ').slice(a, b).join(' ')
// the ayah as the app's player shows it, under the artwork; times are the film's: a phrase comes with its first word
const AY = [[.5, 3.6, 'a', 0, 5], [3.6, 7.6, 'a', 0, 5], [5.54, 13.4, 'a', 5, 99], [15.2, 24.9, 'b', 0, 6], [25.55, 35.2, 'b', 7, 99]]
const stage = [['a', 5, 99, 10, 13.25], ['b', 0, 6, 22.6, 25.45], ['b', 7, 99, 25.5, 26.6], ['c', 0, 99, 40.95, 48.15]].map(([v, a, b, t0, t1]) => { const m = word([[cut(verses[v], a, b), '$ Amq', .3, .5, '#f3eee6']], 3.9, .9); m.position.set(0, v === 'c' ? 1.7 : -.55, .03); m.renderOrder = v === 'c' ? 10 : 8; if (v === 'c') m.scale.setScalar(1.75); phone.add(m); return { m, t0, t1 } })
// ------------------------------------------------------------------ glass: a lens over what is behind it
const glassV = 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const glassF = `varying vec2 p;uniform sampler2D uS;uniform mat4 uM;uniform vec2 uH;uniform float uR,uA,uB,uPw,uF;uniform vec4 uT;uniform vec3 uG;
float sd(vec2 q){vec2 d=abs(q)-uH+uR;return length(max(d,0.))+min(max(d.x,d.y),0.)-uR;}
vec3 at(vec2 q){vec4 c=uM*vec4(q,0.,1.);return texture2D(uS,clamp(c.xy/c.w*.5+.5,.001,.999)).rgb;}
void main(){float d=sd(p);float aa=fwidth(d);if(d>0.){float g=exp(-d*5.)*.34*uA;gl_FragColor=vec4(uG*g*smoothstep(.62,.0,d),g*.12);return;}
vec2 e=vec2(.004,0.),n=normalize(vec2(sd(p+e.xy)-sd(p-e.xy),sd(p+e.yx)-sd(p-e.yx))+1e-5);float k=clamp(-d/uB,0.,1.),b=pow(1.-k,2.2);
vec2 o=-n*b*uPw-p*.05;vec3 c=vec3(0.);for(int i=0;i<5;i++){vec2 j=uF*vec2(cos(float(i)*2.4),sin(float(i)*2.4))*sqrt(float(i)/5.);c+=vec3(at(p+o*1.10+j).r,at(p+o+j).g,at(p+o*.90+j).b);}c/=5.;
c=mix(c,uT.rgb,uT.a);c+=uG*.06;float l=dot(n,normalize(vec2(-.55,.84))),rim=smoothstep(.035,.0,abs(d+.022));
c+=vec3(1.,.98,.93)*rim*(.16+.75*pow(max(l,0.),3.)+.5*pow(max(-l,0.),4.));c+=vec3(1.,.98,.94)*b*(.10+.20*max(l,0.));c+=.05*smoothstep(.1,1.,p.y/uH.y);
float a=uA*smoothstep(0.,-aa*1.2,d);gl_FragColor=vec4(c*a,a);}`
const panes = []
const glass = (w, h, o = {}) => { const m = new T.Mesh(new T.PlaneGeometry(w + 1.4, h + 1.4), new T.ShaderMaterial({ transparent: true, depthWrite: false, ...pre, vertexShader: glassV, fragmentShader: glassF, uniforms: { uS: { value: rtA.texture }, uM: { value: new T.Matrix4() }, uH: { value: new T.Vector2(w / 2, h / 2) }, uR: { value: o.r ?? h / 2 }, uA: { value: 1 }, uB: { value: o.b ?? .22 }, uPw: { value: o.p ?? .5 }, uF: { value: o.f ?? .02 }, uT: { value: new T.Vector4(...(o.t ?? [1, 1, 1, .05])) }, uG: { value: new T.Color(...(o.g ?? [1, .8, .5])) } } })); m.userData.geo = [w, h]; panes.push(m); return m }
const size = (m, w, h, r = h / 2) => { m.material.uniforms.uH.value.set(w / 2, h / 2); m.material.uniforms.uR.value = Math.min(r, h / 2, w / 2); const [a, b] = m.userData.geo; if (w > a || h > b) { m.geometry.dispose(); m.geometry = new T.PlaneGeometry(w * 1.3 + 1.4, h * 1.3 + 1.4); m.userData.geo = [w * 1.3, h * 1.3] } }
// Makkah and Madinah
const sel = new T.Group(); G.add(sel); const selP = glass(4.7, 1.0, { p: .7, b: .3, t: [.06, .06, .07, .28] }), selK = glass(2.2, .82, { p: .45, b: .22, t: [.96, .8, .5, .3] })
const sw = [['Makkah', 'مكة', -1.14], ['Madinah', 'المدينة', 1.14]].map(([e, a, x]) => { const m = word([[e, '600 $ Fig', .3, .33, '#fffaf0'], [a, '$ Cai', .27, .72, '#fffaf0']], 2.1, .9); m.position.set(x, 0, .06); return m }); selK.position.z = .03; sel.add(selP, selK, ...sw); [selP, selK, ...sw].forEach((m, i) => (m.renderOrder = i))
// the road of years: the player's own bar, drawn out into space
const X2 = 38, road = new T.Group(); A.add(road)
const bar = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { a: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 u;varying float x;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);x=w.x;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 u;varying float x;uniform float a,k;void main(){float d=abs(u.y-.5)*2.;vec3 c=mix(vec3(.25,.9,.63),vec3(.96,.82,.54),smoothstep(4.,34.,x));gl_FragColor=vec4(c*(smoothstep(.2,.12,d)*.95+exp(-d*d*9.)*.33)+vec3(1.)*exp(-pow((x-k)*.9,2.))*smoothstep(.25,.1,d),1.)*a;}` })); road.add(bar)
const knob = new T.Mesh(flat(.3, .2, .1), basic({ color: 0xffffff })); road.add(knob)
{ const n = 34 * 9, p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = 3 + i * (X2 - 5) / n; p.set([x, -2.36, .8], i * 3); const q = cl((x - 4) / 30); c.set([mix(.3, .96, q), mix(.9, .82, q), mix(.63, .54, q)], i * 3) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); road.dots = new T.Points(g, new T.PointsMaterial({ size: .06, vertexColors: true, transparent: true, map: soft, depthWrite: false, blending: T.AdditiveBlending })); road.add(road.dots) }
const YE = [1447, 1440, 1435, 1430, 1425, 1420, 1414], arN = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])
const plates = YE.map((y, i) => { const q = i / (YE.length - 1), g = new T.Group(), hue = [mix(.42, .93, q), mix(.86, .78, q), mix(.65, .55, q)], gl = glass(3.5, 2.3, { r: .55, b: .34, p: .7, t: [.05, .06, .06, .3], g: hue }), w = word([[String(y), '600 $ Fig', 1.12, .4, `rgb(${hue.map((v) => Math.round(v * 255))})`], [arN(y) + ' هـ', '$ Cai', .5, .79, '#fff6e2']], 3.3, 2.1, 200); w.position.z = .05; w.renderOrder = 2; gl.renderOrder = 1; g.add(gl, w); g.position.set(4.6 + i * 4.85, -.75 + (i % 2) * .22, .8 - (i % 2) * .5); G.add(g); return { g, gl, w } })
// ------------------------------------------------------------------ grains that fly: from the archive's rings to a microphone; and at the end into the logo
let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const soar = (n, from, to, col0, col1) => { const g = new T.BufferGeometry(), f = (k, fn) => { const a = new Float32Array(n * k); for (let i = 0; i < n; i++) a.set(fn(i), i * k); return new T.BufferAttribute(a, k) }
  g.setAttribute('position', f(3, from)); g.setAttribute('b', f(3, to)); g.setAttribute('c0', f(3, col0)); g.setAttribute('c1', f(3, col1)); g.setAttribute('r', f(4, () => [rnd(), rnd(), rnd(), rnd()]))
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneMinusDstColorFactor, blendDst: T.OneFactor, uniforms: { k: { value: 0 }, s: { value: 0 }, a: { value: 1 }, z: { value: 1 }, sw: { value: 1 }, sp: { value: 0 }, bn: { value: new Float32Array(16) }, px: { value: PH }, im: { value: 0 }, tm: { value: 0 }, spin: { value: 0 }, off: { value: new T.Vector3() }, orb: { value: 1 }, lo: { value: .4 }, big: { value: 1 } },
    vertexShader: `attribute vec3 b,c0,c1;attribute vec4 r;uniform float k,s,z,sw,px,im,tm,spin,sp,orb,lo,big;uniform float bn[16];uniform vec3 off;varying vec3 c;varying float o;
void main(){float e=clamp(k*1.7-r.x*.7,0.,1.);e=e*e*e*(e*(6.*e-15.)+10.);vec3 t=b;float w=bn[int(r.y*15.9)];t+=normalize(b+.001)*w*s*(.05+.22*r.z*r.z);t+=.03*vec3(sin(tm*1.3+r.x*40.),cos(tm*1.1+r.y*40.),sin(tm+r.z*40.))*s;
float cs=cos(spin),sn=sin(spin);t=vec3(cs*t.x+sn*t.z,t.y,-sn*t.x+cs*t.z)*z;t=mix(t,normalize(vec3(r.x-.5,r.y-.5,r.z-.5)+.0001)*pow(r.w,.33)*orb,im);t+=off;
vec3 q=mix(position,t,e);float h=e*(1.-e)*4.,a=6.283*r.y+tm*1.2;q+=vec3(cos(a),sin(a)*.8,.6+sin(a*1.7))*h*sw*(.35+r.z);
if(sp>0.){vec2 d=q.xy-off.xy;float g=(1.-e)*sp;q.xy=off.xy+mat2(cos(g),sin(g),-sin(g),cos(g))*d;}
vec4 v=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.022+.03*r.w)*(1.+w*s)*big*mix(1.,1.,e)*px*1.87/-v.z,1.3,px*.012);c=mix(c0,c1,smoothstep(.45,.95,e))*(1.+.9*w*s+.5*h);o=(.45+.55*r.z)*smoothstep(0.,.05,k)*mix(lo,1.,e);}`,
    fragmentShader: 'varying vec3 c;varying float o;uniform float a;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q),f=(.85*smoothstep(.12,.04,d)+.3*max(0.,exp(-d*11.)-.064))*o*a;if(f<.004)discard;gl_FragColor=vec4(min(c,vec3(1.))*f,f);}' })); m.frustumCulled = false; G.add(m); return m }
// the microphone: a caged head, its band, a cradle, a stem and a foot
const micP = (i) => { const q = rnd(), a = rnd() * TAU; const J = () => (rnd() - .5) * .02
  if (q < .56) { const lat = Math.floor(rnd() * 26) / 26, lon = Math.floor(rnd() * 30) / 30 * TAU, u = rnd() < .5 ? [rnd(), lon] : [lat, a], y = u[0] * 3.4 - 1.7, cap = Math.abs(y) - .75, r = cap > 0 ? Math.sqrt(Math.max(0, .95 ** 2 - cap * cap)) : .95; return [r * Math.cos(u[1]), y + 1.1, r * Math.sin(u[1])] }
  if (q < .64) return [.98 * Math.cos(a), 1.02 + Math.floor(rnd() * 3) * .1, .98 * Math.sin(a)]
  if (q < .82) { const t = rnd() * Math.PI, y = -Math.sin(t) * 1.38 + .55, x = Math.cos(t) * 1.38; return [x + .09 * Math.cos(a), y + .09 * Math.sin(a), .16 * Math.sin(a * 2)] }
  if (q < .9) return [.09 * Math.cos(a), -.85 - rnd() * 1.1, .09 * Math.sin(a)]
  const r = .15 + Math.sqrt(rnd()) * .85; return [r * Math.cos(a), -1.95 + J(), r * Math.sin(a)] }
const N1 = 15000, mic = soar(N1, () => { const j = Math.floor(rnd() * 34), q = .13 + .87 * j / 33, a = rnd() * TAU; return [X2 + 1.96 * q * Math.cos(a), .29 + 1.22 * q * Math.sin(a), .05] }, micP, () => [.93, .77, .5], (i) => { const v = rnd(); return [mix(.18, .55, v), mix(.42, .8, v), 1] })
const gem = new T.Mesh(new T.CapsuleGeometry(.9, 1.5, 24, 48), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;uniform float a;void main(){vec3 N=normalize(n),r=reflect(normalize(v),N);float f=pow(1.-abs(dot(N,normalize(v))),2.6);vec3 c=vec3(.16,.42,1.)*(f*.85+.07)+vec3(.8,.9,1.)*(smoothstep(.08,.0,abs(r.x+.5))*.3*smoothstep(-.4,.6,r.y)+smoothstep(.05,.0,abs(r.x-.62))*.22);gl_FragColor=vec4(c*a,1.);}' })); G.add(gem)
// the logo, from the mark itself
const mk = await (async () => { const im = new Image(); im.src = 'a/mark.png'; await im.decode(); const c = document.createElement('canvas'); c.width = 414; c.height = 302; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 414, 302); const d = x.getImageData(0, 0, 414, 302).data, P = []; for (let y = 0; y < 302; y++) for (let q = 0; q < 414; q++) { const i = (y * 414 + q) * 4; if (d[i + 3] > 120) P.push([(q / 414 - .5) * 5.2, (.5 - y / 302) * 3.79, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]) } return P })()
const N2 = 26000, pick = Array.from({ length: N2 }, () => mk[Math.floor(rnd() * mk.length)]), left = (i) => i % 2
const end = soar(N2, (i) => { const s = left(i) ? 1 : -1; return [X2 + s * (4 + 9.5 * Math.sqrt(rnd())), 1.3 + (rnd() - .5) * 17, (rnd() - .3) * 6] }, (i) => [pick[i][0], pick[i][1], (rnd() - .5) * .1], (i) => left(i) ? [.25, .9, .63] : [.96, .82, .54], (i) => pick[i].slice(2).map((v) => .15 + .85 * v))
// ------------------------------------------------------------------ Airplane Mode
const air = new T.Group(); G.add(air); const airP = glass(4.4, 1.9, { p: .9, b: .5, t: [.15, .45, 1, .2], g: [.38, .62, 1] })
const airK = (() => { const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'); const g = x.createRadialGradient(s * .4, s * .34, 10, s / 2, s / 2, s * .48); g.addColorStop(0, '#fff'); g.addColorStop(.8, '#eef3fb'); g.addColorStop(1, '#c9d6ea'); x.fillStyle = g; x.beginPath(); x.arc(s / 2, s / 2, s * .47, 0, TAU); x.fill(); x.translate(s / 2, s / 2); x.rotate(TAU / 4); x.scale(13.5, 13.5); x.translate(-12, -12); x.fillStyle = '#1762e8'; x.fill(new Path2D('M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z')); const t = new T.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return new T.Mesh(new T.PlaneGeometry(1, 1), basic({ map: t, depthWrite: false })) })(); airP.renderOrder = 20; airK.renderOrder = 21; air.add(airP, airK)
// ------------------------------------------------------------------ iPhone Duo: two halves on a hinge, 475 x 669 each, the outer display on the back of the left one
const duo = new T.Group(); A.add(duo); const DW = 4.75, DH = 6.69, half = (s) => { const g = new T.Group(), b = new T.Mesh(body(DW + .1, DH + .24, .42, .26), metal), z = new T.Mesh(flat(DW + .06, DH + .18, .38), basic({ color: 0x030303, transparent: false })), m = new T.Mesh(new T.PlaneGeometry(DW, DH), basic({ map: TX[s < 0 ? 'duo-l' : 'duo-r'] })); b.position.x = z.position.x = m.position.x = s * (DW + .02) / 2; z.position.z = .002; m.position.z = .01; g.add(b, z, m); g.m = m; return g }
const dl = half(-1), dr = half(1), outer = new T.Mesh(flat(4.6, 6.7, .34), basic({ map: TX['duo-shut'] })), obz = new T.Mesh(flat(DW + .04, DH + .18, .38), basic({ color: 0x030303, transparent: false })); for (const [m, z] of [[obz, -.264], [outer, -.27]]) { m.rotation.y = Math.PI; m.position.set(-(DW + .02) / 2, 0, z); dl.add(m) } duo.add(dl, dr)
// ------------------------------------------------------------------ full-screen passes
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), Q = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); Q.add(quad); quad.frustumCulled = false
const pass = (f, u) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + f })
const copy = pass('uniform sampler2D s;void main(){gl_FragColor=texture2D(s,u);}', { s: { value: null } }), blur = pass('uniform sampler2D s;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/18.);vec3 q=texture2D(s,u+d*float(i)).rgb;q*=mix(1.,smoothstep(.22,.75,max(q.r,max(q.g,q.b))),th);c+=q*g;w+=g;}gl_FragColor=vec4(c/w,1.);}', { s: { value: null }, d: { value: new T.Vector2() }, th: { value: 0 } })
const last = pass(`uniform sampler2D s,b1,b2;uniform float g,f,tm;float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23))+tm)*43758.5);}void main(){vec3 c=texture2D(s,u).rgb,b=texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.6;c=1.-(1.-c)*(1.-min(b*g,vec3(1.)));vec2 q=u-.5;c*=1.-.32*smoothstep(.35,.85,length(q*vec2(.8,1.)));c*=f;c+=(h(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(c,1.);}`, { s: { value: rtB.texture }, b1: { value: bl[1].texture }, b2: { value: bl[3].texture }, g: { value: .5 }, f: { value: 1 }, tm: { value: 0 } })
const run = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(Q, oc) }
// ================================================================== THE FILM
const CY = 4.78 - 7.365; export const LEN = 69
// look at x, y, log distance, yaw, pitch (degrees), z
const L = Math.log, CAM = track([[0, 0, 1.77, L(5.5), 0, 0, 0], [7.7, 0, 1.77, L(5.4), 0, 0, 0], [8.6, 0, 1.75, L(8.5), 5, 1.5, 0], [10.4, 0, 1.55, L(29.5), 15, 3, 0], [12.3, 0, 1.35, L(28), -6, 1, 0], [13.4, 0, .75, L(18.5), -5, 0, 0], [14.2, 0, .9, L(15.5), 0, 0, 0], [15.7, 0, 1.77, L(5.5), 0, 0, 0], [21.2, 0, 1.77, L(5.4), 0, 0, 0], [22.2, 0, 1.7, L(9), -13, -4, 0], [23.9, 0, 1.45, L(29.5), -24, -3, 0], [25.7, 0, 1.3, L(28), 4, 2, 0], [27.0, .3, -1.7, L(9.5), 8, 4, 0], [28.2, 5.6, -.9, L(14), -24, 7, .4], [31.6, 33, -.8, L(15), -31, 8, .4], [33.2, X2, 1.2, L(28), -7, 2, 0], [34.7, X2, 1.35, L(29.5), 5, 1, 0], [36.6, X2, 1.4, L(28.5), -4, 1, 0], [38.3, X2, 1.6, L(26.5), 5, 1, 0], [39.8, X2, 1.5, L(27.5), 3, 0, 0], [41.6, X2, 1.6, L(27), -4, 0, 0], [48, X2, 1.6, L(26.6), 5, 0, 0], [49, X2, 1.5, L(27.5), 3, 1, 0], [50.1, X2, 1.5, L(28), -4, 1, 0], [53, X2, 1.5, L(28), 3, 1, 0], [54.8, X2, 1.0, L(34), 0, 2, 0], [58, X2, 1.0, L(34), 0, 0, 0], [59, X2, 1.3, L(29.9), 0, 0, 0], [70, X2, 1.3, L(29.9), 0, 0, 0]])
// inside the artwork: the eye, what it looks at, how wide, how high it sits; how far it is from the app's own camera
const MK = track([[0, .62, 1.72, 1.5, .1, 1.62, 0, 1.05, .05], [2.3, .95, 1.75, 2.7, .05, 1.5, 0, 1.0, .05], [4.0, 2.7, 2.7, 8.0, 0, 1.0, 0, .92, .09], [7.6, 3.0, 3.7, 9.3, 0, .95, 0, .92, .09]])
const MD = track([[15.2, -4.2, .8, 4.8, .3, 2.3, -3.6, .8, -.02], [17.2, -2.6, 1.1, 5.0, .2, 2.4, -3.7, .78, -.03], [19.4, 2.2, 1.9, 6.0, .5, 2.35, -3.5, .78, -.03], [21.4, 1.8, 2.9, 7.4, .5, 2.2, -3.2, .78, .04]])
const chip = (e, a) => `${e}<div class="ar">${a}</div>`
const TXT = [ // from, to, top (share of the height), class, words
  [-.6, 2.55, .135, 'big', chip('What if you could see<br>the sound of the Haramain?', 'ماذا لو استطعت أن ترى<br>صدى تلاوات الحرمين؟')],
  [4.2, 7.7, .135, 'big', chip('Sheikh Ali Jaber', 'الشيخ علي جابر رحمه الله')],
  [.5, 5.4, .775, '', `<div class="q">${cut(verses.a, 0, 5)}</div><div class="m">Indeed, the first House [of worship] established for mankind</div><div class="m rf">3:96 · Saheeh International</div>`], [5.52, 8.1, .775, '', `<div class="q">${cut(verses.a, 5, 99)}</div><div class="m">was that at Makkah - blessed and a guidance for the worlds.</div><div class="m rf">3:96 · Saheeh International</div>`],
  [9.7, 12.7, .165, 'big', chip('This is Al Mau’iza.', 'هذا هو تطبيق الموعظة')],
  [10.1, 12.7, .9, 'sm', '<span>Opening: a cinematic view of the player’s artwork<br>البداية: مشهد سينمائي لغلاف المشغّل</span>'],
  [16.4, 21.0, .135, 'big g', chip('Sheikh Ali Al-Hudhaify', 'الشيخ علي الحذيفي حفظه الله')],
  [15.35, 21.6, .775, 'g', `<div class="q">${cut(verses.b, 0, 6)}</div><div class="m">Indeed, Allah confers blessing upon the Prophet, and His angels [ask Him to do so].</div><div class="m rf">33:56 · Saheeh International</div>`],
  [23.0, 25.95, .165, 'g', chip('Two sacred cities. One experience.', 'الحرمان الشريفان في تطبيق واحد')],
  [27.6, 32.1, .165, '', chip('Decades of Ramadan.<br>At your fingertips.', 'عقود من تراويح الحرمين بين يديك')],
  [26.35, 34.9, .775, '', `<div class="q" style="font-size:calc(54*var(--u))">${cut(verses.b, 7, 99)}</div><div class="m">O you who have believed, ask [Allah to confer] blessing upon him and ask [Allah to grant him] peace.</div><div class="m rf">33:56 · Saheeh International</div>`],
  [34.95, 37.0, .165, 'b', chip('You’ve listened to them.<br>Now it’s your turn.', 'استمعت إليهم، والآن دورك')],
  [37.35, 39.75, .165, 'b', chip('It follows every word you recite.', 'يتابع تلاوتك كلمةً كلمة')],
  [39.95, 41.8, .165, '', chip('It marks your mistake.', 'يحدّد لك موضع الخطأ')], [41.8, 43.45, .165, '', chip('Hear yourself.', 'اسمع تلاوتك أنت')], [43.45, 48.4, .165, '', chip('Then hear the reciter.', 'ثم اسمعها من القارئ')],
  [40.1, 48.4, .9165, 'sm', '<span>Beta, can be wrong · نسخة تجريبية قد تخطئ</span>'],
  [48.35, 50.45, .165, '', chip('Hifz mode: recite from memory.', 'وضع الحفظ: اقرأ من حفظك')],
  [50.6, 53.15, .165, 'b', chip('Even without internet.', 'حتى دون إنترنت')], [50.8, 53.15, .9, 'sm', '<span>After a one-time 48 MB download · بعد تنزيل لمرة واحدة</span>'],
  [53.9, 58, .165, '', chip('Opens like a mushaf on iPhone Duo.', 'يُفتح كالمصحف على iPhone Duo')],
  [10.2, 58.6, .088, 'tag', '<span><b>Al Mau’iza</b>&ensp;<i>الموعظة</i><s></s>Early 2027&ensp;<i>أوائل ٢٠٢٧</i></span>'],
  [63.6, 99, .335, 'nm', 'Al Mau’iza'], [64.0, 99, .575, 'dt', chip('Coming early 2027, In Sha Allah', 'قريبًا أوائل ٢٠٢٧ بإذن الله')], [64.3, 99, .682, 'sm', '<span style="font-size:1.25em">Completely free · <span style="font-family:Cai">مجاني بالكامل</span></span>'],
  [64.6, 99, .742, 'url', '<img src="a/url.png" style="width:62%;mix-blend-mode:lighten">'],
]
const shade = document.getElementById('sh'), box = document.getElementById('t'), TE = TXT.map(([a, b, y, c, h]) => { const d = document.createElement('div'); d.className = c; d.style.top = y * 100 + '%'; d.innerHTML = h; box.append(d); return d })
await Promise.all([...document.images].map((i) => i.decode()))
const show = (m, a) => { m.visible = a > .003; m.material.opacity = a }
function screenAt(t) { // the two pictures on the phone, and how far from one to the next
  if (t < 15.8) return ['p-makkah', 'p-makkah', 0]; if (t < 28.6) return ['p-madinah', 'p-madinah', 0]
  if (t < 36.3) { const i = cl((t - 31.2) / 2.0) * 11; return ['y' + (22 + Math.floor(i)), 'y' + Math.min(33, 23 + Math.floor(i)), cl((i % 1) * 3 - 1)] }
  const rec = (u) => { const i = cl(u, 0, 27.99); return ['r' + (11 + Math.floor(i)), 'r' + (12 + Math.floor(i)), cl((i % 1) * 2.4 - 1.4)] }
  if (t < 36.75) return ['y33', 'r11', on(t, 36.3, 36.7)]; if (t < 39.7) return rec((t - 36.75) * 5.4); if (t < 40.1) return ['r27', 'm1', on(t, 39.7, 40.05)]
  if (t < 41.7) return ['m1', 'm1', 0]; if (t < 43.3) return ['m1', 'm2', on(t, 41.75, 41.95)]; if (t < 48.3) return ['m2', 'm3', on(t, 43.35, 43.55)]; if (t < 50.1) return ['m3', 'hifz', on(t, 48.3, 48.65)]
  if (t < 50.5) return ['hifz', 'r17', on(t, 50.1, 50.45)]; return rec(6 + (t - 50.5) * 5.4)
}
const veil = new T.Mesh(flat(4.38, 7.24, .05), basic({ color: 0x000000 })); veil.position.set(0, -.11, .022); veil.renderOrder = 9; phone.add(veil)
const pop = new T.Mesh(flat(4.1, 2.2, .3).translate(0, -.055, 0), basic({ map: TX.m1 })), pop2 = new T.Mesh(pop.geometry, basic({ map: TX.m2 })), popG = new T.Group(); popG.add(pop, pop2); pop2.position.z = .01; pop.renderOrder = 11; pop2.renderOrder = 12; popG.position.z = .05; phone.add(popG)
{ const g = pop.geometry, p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, (p.getX(i) + 2.2) / 4.4, (p.getY(i) + CY + 4.78) / 9.56) }
function seek(t) {
  const S = sndAt(t), c = CAM(t), d = Math.exp(c[2]), yw = c[3] * Math.PI / 180, pi = c[4] * Math.PI / 180
  cam.position.set(c[0] + Math.sin(yw) * Math.cos(pi) * d, c[1] + Math.sin(pi) * d, c[5] + Math.cos(yw) * Math.cos(pi) * d); cam.lookAt(c[0], c[1], c[5]); cam.updateMatrixWorld()
  // the phone: at the start of the road until it is out of sight, then at its end
  const far = t > 28.6; phone.position.set(far ? X2 : 0, .05 * Math.sin(t * .9), 0); phone.rotation.set(0, 0, 0); phone.visible = t < 53.85
  metal.uniforms.uF.value = 1 - win(t, 53.3, 53.6, 53.85, 54.1); const turnK = cl((t - 53.05) / .8) ** 2; phone.rotation.y = -turnK * Math.PI / 2; phone.scale.setScalar(1 - .12 * turnK)
  const [a, b, k] = screenAt(t); scr[0].material.map = TX[a]; scr[1].material.map = TX[b]; show(scr[1], k); sheen.material.uniforms.s.value = .9 + 1.0 * Math.sin(yw * 2 + .4)
  const po = win(t, 40.2, 40.5, 48.0, 48.3), pk = win(t, 40.3, 41.1, 47.6, 48.25); popG.visible = po > .003 && k + 0 >= 0 && t > 40.1 && t < 48.3
  if (popG.visible) { pop.material.map = TX[t < 43.3 ? 'm1' : 'm2']; pop2.material.map = TX[t < 43.3 ? 'm2' : 'm3']; const q = t < 43.3 ? on(t, 41.75, 41.95) : on(t, 43.35, 43.55); pop.material.opacity = 1; show(pop2, q); const beat = .012 * (S.voice * S.on) * (t > 43.4 ? 1 : 0); popG.position.set(0, mix(CY, -1.55, pk), mix(.05, 2.2, pk)); popG.scale.setScalar(mix(1, 1.42, pk) + beat) }
  show(veil, Math.max(win(t, 40.55, 41.0, 47.8, 48.2), win(t, 49.75, 50.2, 53.15, 53.5))) // no glass over an ayah: the page rests while the switch is out
  // the artwork
  const md = t > 15.75, cardOn = t < 28.6; card.visible = cardOn
  if (cardOn) {
    const free = Math.max(1 - on(t, 7.4, 10.0), win(t, 14.0, 15.9, 21.1, 23.6)), F = t < 14.5 ? MK(t) : MD(t), morph = cl((t - 13.7) / 2.1), px = Math.round(cl(3.1 / (2 * Math.tan(Math.PI / 12) * d) * PH * 1.12, 260, CS - 4))
    film.draw({ px, from: morph >= 1 ? 'md' : 'mk', to: morph > 0 ? 'md' : 'mk', morph: morph >= 1 || morph <= 0 ? 1 : morph, intro: t < 6 ? mix(.6, 1, on(t, -.6, 3.6)) : 1, time: 3 + t, snd: S, open: on(t, 16, 19.5), x: .35 + .65 * free, fade: 1 - free, fine: mix(1, t < 5 ? mix(.44, .6, on(t, 1, 4.6)) : .6, free), free, dim: mix(.45, 1, on(t, -.1, .6)), cam: { eye: F.slice(0, 3), at: F.slice(3, 6), zoom: F[6], sy: F[7] } })
    st.needsUpdate = true; const g = live.geometry.attributes.uv, p = live.geometry.attributes.position, q = px / CS; for (let i = 0; i < p.count; i++) g.setXY(i, (p.getX(i) / 3.1 + .5) * q, (p.getY(i) / 3.1 + .5) * q); g.needsUpdate = true
    show(dark, Math.max(1 - on(t, 7.9, 9.6), .8 * win(t, 14.3, 15.6, 21.3, 23))); lett.material.map = md ? LT.md : LT.mk; show(lett, Math.max(win(t, 8.5, 9.6, 14.0, 14.7), on(t, 22.0, 23.2)))
  }
  for (const s of stage) show(s.m, win(t, s.t0, s.t0 + .35, s.t1 - .3, s.t1)); 
  const warm = t < 14.4 ? [1, .8, .48] : t < 30 ? [.25, .85, .58] : t < 35.6 ? [.95, .78, .5] : [.3, .52, 1], hk = Math.max(win(t, 8.6, 10.4, 26.4, 27.6), win(t, 32, 33.6, 58, 59.4))
  halo.position.set(c[0], 1.2, -3.5); halo.material.color.setRGB(...warm); show(halo, hk * (.10 + .12 * S.voice * S.on)); metal.uniforms.uK.value.setRGB(...warm)
  // the choice of city: it comes off the glass towards the eye, and the eye goes through it
  const so = win(t, 13.0, 13.45, 14.62, 14.87); sel.visible = so > .003
  if (sel.visible) { const go = on(t, 14.15, 15.05), q = on(t, 13.6, 14.3), st_ = Math.sin(Math.PI * q); sel.position.set(0, mix(mix(-1.6, -.85, on(t, 12.95, 13.5)), 1.0, go), mix(mix(.2, 1.3, on(t, 12.95, 13.55)), 9.2, go * go)); sel.scale.setScalar(mix(.6, .92, on(t, 12.95, 13.5))); selK.position.x = mix(-1.14, 1.14, q); size(selK, 2.2 + 1.25 * st_, .82 - .13 * st_)
    selK.material.uniforms.uT.value.set(mix(.96, .2, q), mix(.78, .82, q), mix(.46, .55, q), .34); selK.material.uniforms.uG.value.setRGB(mix(1, .25, q), mix(.8, .9, q), mix(.5, .63, q)); for (const m of [selP, selK]) m.material.uniforms.uA.value = so; for (const m of sw) show(m, so) }
  // the road of years
  const ro = win(t, 26.3, 26.8, 33.0, 33.9); road.visible = ro > .003
  if (road.visible) { const lift = on(t, 26.5, 27.4), x1 = mix(1.92, X2 + 2, on(t, 26.9, 28.6)), y = -2.13 + .0 * lift, z = .05 + .75 * lift; bar.scale.set(x1 + 1.92, .5, 1); bar.position.set((x1 - 1.92) / 2, y, z); bar.material.uniforms.a.value = ro; const kx = mix(-1.85, c[0], on(t, 26.8, 28.2)); bar.material.uniforms.k.value = kx; knob.position.set(kx, y, z + .01); show(knob, ro * (1 - on(t, 31.45, 31.8))); knob.scale.setScalar(1.25); road.dots.material.opacity = ro * on(t, 27.4, 28.4) }
  for (const p of plates) { const e = win(t, 27.2, 27.9, 32.7, 33.3) * cl(1 - Math.abs(p.g.position.x - c[0]) / 26); p.g.visible = e > .01; p.g.rotation.y = yw * .72; p.gl.material.uniforms.uA.value = e; show(p.w, e) }
  // rings to microphone, microphone to the recording button
  const mk_ = cl((t - 33.4) / 1.9), set = on(t, 35.9, 36.9), M = mic.material.uniforms; mic.visible = t > 33.4 && t < 37.1
  if (mic.visible) { M.k.value = mk_; M.s.value = .35 + .65 * S.voice * S.on; M.bn.value = S.on > .02 ? S.bands : new Float32Array(16).fill(.12); M.tm.value = t; M.spin.value = (t - 34) * .55; M.z.value = mix(1.25, .09, set); M.off.value.set(X2, mix(.5, -4.14, set), mix(3.2, .3, set)); M.a.value = 1 - on(t, 36.75, 37.05); M.sw.value = 1.5 }
  gem.visible = t > 34.6 && t < 37; if (gem.visible) { gem.position.copy(M.off.value); gem.position.y += 1.1 * M.z.value; gem.scale.setScalar(M.z.value); gem.rotation.y = M.spin.value; gem.material.uniforms.a.value = win(t, 34.6, 35.4, 36.6, 36.95) }
  const dimP = win(t, 33.8, 34.8, 36.0, 36.8); for (const s of scr) s.material.color.setScalar(1 - .72 * dimP)
  // the recording button becomes the switch
  const ao = win(t, 50.15, 50.4, 52.75, 53.2), g = on(t, 50.2, 51.2), bk = on(t, 52.6, 53.2); air.visible = ao > .003
  if (air.visible) { const e = g * (1 - .0 * bk), w = mix(1.46, 4.2, e), h = mix(.48, 1.8, e), f = on(t, 51.4, 52); air.position.set(X2, mix(-4.14, -.4, e), mix(.08, 3.4, e)); size(airP, w, h); airP.material.uniforms.uT.value.set(mix(.5, .08, f), mix(.55, .36, f), mix(.62, 1, f), mix(.22, .62, f)); airP.material.uniforms.uA.value = ao; const kd = h * .8; airK.scale.set(kd * (1 + .16 * Math.sin(Math.PI * f)), kd, 1); airK.position.set(mix(-1, 1, f) * (w / 2 - h / 2), 0, .08); show(airK, ao * on(t, 50.4, 50.9)) }
  // iPhone Duo: it comes round shut, as the phone goes, and opens like a book
  duo.visible = t >= 53.85 && t < 59.4; if (duo.visible) { const i = 1 - (1 - cl((t - 53.85) / .8)) ** 2, o = on(t, 54.45, 56.1), out = on(t, 58.1, 59.1); duo.position.set(X2 + mix(-DW / 2, 0, o), .2 - out * 1.5, -out * 14); duo.scale.setScalar(.98); duo.rotation.y = mix(Math.PI * .5, 0, i) + .1 * Math.sin((t - 54.4) * .9) * o; dl.rotation.y = Math.PI * (1 - o) * .999; dl.position.z = .02 * (1 - o); dl.position.x = 0; const q = (1 - out); for (const m of [dl.m, dr.m, outer]) m.material.color.setScalar(q); metal.uniforms.uA.value = 1; duo.visible = out < .98 }
  // gold and emerald come round one another, become the mark, then the drop of glass that opens the outro
  const E = end.material.uniforms; end.visible = t > 57.9 && t < 61.8 || t > 66.5
  if (end.visible) { if (t < 62.4) { E.k.value = cl((t - 57.9) / 2.2); E.sp.value = 5.2; E.sw.value = .8; E.lo.value = 1; E.big.value = mix(2.4, 1, on(t, 57.6, 59)); E.im.value = on(t, 60.4, 61.15); E.orb.value = 1.35; E.a.value = 1 - on(t, 61.02, 61.3) } E.tm.value = t; E.s.value = .1; E.off.value.set(X2, 1.3, 0); if (t > 62.4) end.visible = false }
  // draw: the world, then the glass over it, then the glow
  R.setRenderTarget(rtA); R.setClearColor(0, 1); R.clear(); R.render(A, cam); copy.uniforms.s.value = rtA.texture; R.setRenderTarget(rtB); R.clear(); run(copy, rtB); R.clearDepth()
  G.updateMatrixWorld(); for (const p of panes) if (p.visible) p.material.uniforms.uM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(p.matrixWorld); R.render(G, cam)
  const B = (s, to, x, y, th) => { blur.uniforms.s.value = s; blur.uniforms.d.value.set(x, y); blur.uniforms.th.value = th; run(blur, to) }
  B(rtB.texture, bl[0], 1.5 / (X >> 2), 0, 1); B(bl[0].texture, bl[1], 0, 1.5 / (Y >> 2), 0); B(bl[1].texture, bl[2], 2 / (X >> 3), 0, 0); B(bl[2].texture, bl[3], 0, 2 / (Y >> 3), 0)
  last.uniforms.tm.value = t % 7; last.uniforms.g.value = t > 37 && t < 50.4 ? .22 : .5; run(last, null)
  const sq = Math.max(...TXT.map(([a, b, y]) => y === .775 ? on(t, a, a + .4) * (1 - on(t, b - .35, b + .1)) : 0)); shade.style.opacity = sq; TE.forEach((e, i) => { const [a, b, , cn] = TXT[i], x = on(t, a, a + .55), y = on(t, b - .35, b), o = x * (1 - y); e.style.opacity = o; e.style.display = o > .003 ? '' : 'none'; e.style.transform = `translateY(${(1 - x) * 1.1 - y * .7}vh)`; e.style.filter = o < .995 ? `blur(${(1 - o) * .9}vw)` : '' })
}
Object.assign(window, { seek, LEN }); seek(0); document.documentElement.dataset.ready = '1'
