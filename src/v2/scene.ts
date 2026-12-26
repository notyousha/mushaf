import type { Heard } from './listen'
import { STRIDE, rng } from './sceneGeometry'
import { MID, SIZE, markBody, wound, type Place } from './mark'
import { buildAhead, placeBuilt } from './worlds'

/*
 * The live scene behind Home, the Haramain pages and the player's art: points of light over solid bodies, in
 * plain WebGL 1. One world morphs into the next point for point. The recitation lights the subject as it is
 * heard and travels out over the floor ring by ring; nothing of the Kaaba or the dome itself moves.
 */

const VS = `precision highp float;
attribute vec3 aA,aB; attribute vec4 cA,cB,gA,gB; attribute vec2 aR;
uniform mat4 uP,uV; uniform float uT,uM,uI,uPR,uK,uOpen,uLvl; uniform float uH[32],uB[16],uHo,uS,uOn,uCz,uTurn,uDim,uNear,uBk,uWr,uMir,uMk; uniform vec4 uGo; uniform mediump float uDay; varying vec4 vC;
float band(float i){return uB[int(clamp(i,0.,15.))];}
float past(float x){x=clamp(x,0.,30.);int i=int(x);return mix(uH[i],uH[i+1],fract(x));}
float ez(float t){return t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;}
vec3 live(vec3 p, vec4 g){
if(g.y!=0.){float r=uT*g.y,c=cos(r),s=sin(r);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
if(abs(g.x-3.)<.5){vec3 o=p-vec3(g.z,1.15,g.w);float r=length(o.xz);p=vec3(g.z,1.15,g.w)+mix(vec3(o.x*.24,.18-r*.75,o.z*.24),o,uOpen);}
if(abs(g.x-4.)<.5){float a=atan(p.z,p.x);p.y*=mix(.62+.38*sin(a*4.-uT*.8),.12+1.25*band(abs(mod(g.z,30.)-15.)),uOn);}
if(abs(g.x-8.)<.5&&uTurn>0.){float t=3.14159*uTurn,r=-p.x;p=mix(vec3(mix(p.x,r,uTurn),p.yz),vec3(-r*cos(t),1.62+r*sin(t)*.92,p.z),sin(t));}
if(abs(g.x-7.)<.5&&g.z!=0.)p.z=mod(p.z+uT*g.z+9.,18.)-9.;
return p;}
void main(){
float d=aR.x,e=ez(clamp((uM-d*.38)/.62,0.,1.));
vec3 p=mix(live(aA,gA),live(aB,gB),e);
float dr=6.2832*fract(d*47.);p+=vec3(cos(dr)*.7,.9,sin(dr)*.7)*4.*e*(1.-e)*(.4+d);
float fl=mix(gA.x>1.5&&gA.x<2.5?1.:0.,gB.x>1.5&&gB.x<2.5?1.:0.,e), du=gA.x<.5&&gB.x<.5?1.:0.;
float wv=(sin(length(p.xz)*2.1-uT*1.9)*.5+.5)*fl; p.y+=wv*uLvl*.16*(1.-uOn);
float ht=past((length(p.xz-vec2(0.,uCz))-1.9)*3.1+uHo)*fl*uOn; p.y+=ht*.3;
if(du>.5)p+=vec3(sin(uT*.13+d*40.),sin(uT*.11+d*20.)*.6,cos(uT*.12+d*30.))*.35;
float q=clamp(length(p.xz)/12.,0.,1.),i=ez(clamp((uI-q*.62-d*.05)/.33,0.,1.)),spark=0.;
// The mark's first moments: the Quran opens on its spine, then the ribbon is laid round it, left to right.
if(uWr<1.&&gA.w>.5&&abs(gA.x-1.)<.1){if(gA.w<1.5){float a=(1.-uBk)*1.5,s=abs(p.x);p.x*=cos(a);p.z+=s*sin(a);i=smoothstep(0.,1.,uI*7.-d*.8);}
else{float t=fract(atan(-p.x,${MID.toFixed(2)}-p.y)/6.2832);i=step(t,uWr);spark=i*smoothstep(.09,0.,uWr-t);}}
// The recitation in the mark: grains lift off the ribbon, each stretch of it with its own pitch, and the pages breathe.
if(uMk>0.&&uOn>0.&&gA.w>.5&&gA.w<2.5&&abs(gA.x-1.)<.1){vec2 o=p.xy-vec2(0.,${MID.toFixed(2)});float l=length(o)+.01;
if(gA.w>1.5)p.xy+=o/l*band(abs(atan(o.x,-o.y))*4.9)*(.06+.5*d*d)*uMk*uOn;else p.z+=uS*uOn*uMk*(.05+.3*d*d);}
p=mix(vec3(p.x*.9,p.y-.7,p.z*.9),p,i);
float up=p.y;if(uMir>0.)p.y=-p.y;vec4 v=uV*vec4(p,1.),c=mix(cA,cB,e);c.a+=spark; gl_Position=uP*v;
vec4 gg=e<.5?gA:gB; float sz=gg.x>.5&&gg.x<1.5&&gg.z>0.?gg.z:1.;
gl_PointSize=clamp((.5+aR.y*.8)*sz*(1.+ht*mix(.2,.5,uDay))*uPR*uK/-v.z,1.2,14.*uPR);
float b=c.a*(1.+wv*uLvl*1.1)*i*(du>.5?.6+.4*sin(uT*1.3+d*60.):1.);
if(uMir>0.)b*=fl>.5||du>.5?0.:uMir*max(0.,1.-up/2.4)*(.65+.35*sin(up*26.+p.x*2.+uT*1.7));
float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b)),sat=smoothstep(.16,.4,hi-lo);
if(gg.x>.5&&gg.x<1.5)b*=1.+uS*uOn*mix(.06+.6*sat,.25+1.1*sat,uDay);
if(gg.x>4.5&&gg.x<5.5)b*=1.+uOn*(2.2*smoothstep(.12,-.05,gg.z-uS*1.6+.55*clamp(abs(p.x)/11.,0.,1.))-.25);
if(gg.x>5.5&&gg.x<6.5)b*=mix(1.,.35+1.9*band(gg.z),uOn);
b*=1.+ht*mix(.35,1.4,uDay);
// What stands beside the eye (the near side of the arcade) would hang in the picture as blurred discs.
if(fl<.5)b*=smoothstep(.3,.45,-v.z/uNear);
vec3 lit=mix(c.rgb,pow(c.rgb/max(hi,.01),vec3(2.4))*hi,min(1.,ht*1.2)*(1.-uDay));
// By night plain white is held back and warmed, so lines read as lamplight and only what is coloured shines.
lit*=mix(vec3(.84,.74,.58),vec3(1.),max(sat,uDay));
vec3 ink=mix(vec3(.2,.165,.115),c.rgb*vec3(.66,.56,.42),sat);
if(c.b>c.r+.15)ink=c.rgb*vec3(.32,.42,.62);
vC=vec4(mix(lit,ink,uDay),uDim*mix(b,min(1.,b*(du>.5?.5:1.45)),uDay));
// Leaving the mark: its points stream to the corner and build the small logo there. uGo is that logo's middle, its half height, and how far along.
if(uGo.w>0.){float g=ez(clamp(uGo.w*1.6-aR.x*.6,0.,1.)),as=uP[1][1]/uP[0][0];vec4 s=uP*uV*vec4(aA,1.);vec2 a=s.xy/s.w,t=uGo.xy+vec2(aA.x/as,aA.y-${MID.toFixed(2)})/${(SIZE * 0.73).toFixed(3)}*uGo.z;
a=mix(a,t,g)+vec2(-(t-a).y,(t-a).x)*(aR.y-.35)*.5*sin(3.1416*g);gl_Position=vec4(a,-1.,1.);gl_PointSize=mix(2.6,1.5,g)*uPR;
vC=vec4(mix(vec3(1.,.86,.55),vec3(.66,.45,.13),uDay),gA.w>.5&&gA.w<2.5&&cA.a+aR.y>.55?.75*smoothstep(0.,.08,uGo.w)*(1.-smoothstep(.92,1.,uGo.w)):0.);}}`
const FS = `precision mediump float; varying vec4 vC; uniform float uDay;
void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q),a=mix(.8*smoothstep(.13,.045,r)+.26*max(0.,exp(-r*11.)-.064),smoothstep(.2,.09,r),uDay)*vC.a;if(a<=0.)discard;
gl_FragColor=vec4(vC.rgb*a,mix(a*max(vC.r,max(vC.g,vC.b)),a,uDay));}`
// aS is the light on a face, plus ten times its material: 0 the world's own, 1 white, 2 stone, 5 the logo's gold, measured from it
// A body gathers grain by grain from the ground up as uGrow goes 0 to 1, as its points do.
const MV = `precision highp float;attribute vec3 aP;attribute float aS;uniform mat4 uP,uV;uniform float uMir;varying float s,h,m;varying vec3 q;void main(){q=aP;m=floor(aS/10.+.01);s=aS-m*10.;h=aP.y;gl_Position=uP*uV*vec4(aP.x,uMir>0.?-aP.y:aP.y,aP.z,1.);}`
const MF = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying float s,h,m;varying vec3 q;uniform float uA,uDay,uGrow,uTop,uSw,uMir,uT;uniform vec3 uC;void main(){if(uGrow<1.&&fract(sin(dot(floor(q*34.+.37),vec3(12.99,78.23,37.72)))*4375.85)>=uGrow*1.7-.7*clamp(h/uTop,0.,1.))discard;vec3 k=m<.5?uC:m<1.5?mix(vec3(.5,.54,.55),vec3(.99,.98,.94),uDay):mix(vec3(.05,.05,.045),vec3(.86,.76,.64),uDay);if(m>2.5)k=mix(vec3(.13,.15,.21),vec3(.99,.97,.93),uDay);if(m>3.5)k=mix(vec3(.05,.058,.085),vec3(.9,.84,.75),uDay);vec3 c=k*(.55+.45*s)*(m<.5?.8+.12*h:1.);if(m>4.5)c=mix(mix(vec3(.41,.27,.1),vec3(.71,.56,.32),min(1.,s/.47)),mix(vec3(.9,.78,.53),vec3(.99,.91,.73),max(0.,s-.8)/.2),smoothstep(.4,.85,s))+vec3(.6,.55,.42)*exp(-pow(abs(q.x+(q.y-2.)*.42-uSw)*2.,2.));float a=uA;if(uMir>0.)a*=uMir*max(0.,1.-h/2.4)*(.65+.35*sin(h*26.+q.x*2.+uT*1.7));gl_FragColor=vec4(c*a,a);}`

type Look = { d: number; at: [number, number, number]; sx: number; sy: number; py: number; pit: number; yaw: number }
/** Distance, what is looked at, and how far the picture sits from the centre: aside on a wide screen, up on a phone. */
const LOOK: Record<Place, Look> = {
  mz: { d: 10.2, at: [0, 1.55, 0], sx: 0.36, sy: -0.03, py: 0.165, pit: 7, yaw: 0 },
  mk: { d: 9.7, at: [0.1, 1, 0], sx: 0.4, sy: 0.08, py: 0.14, pit: 15, yaw: -24 },
  md: { d: 10.6, at: [0.25, 2.1, -2.6], sx: 0.36, sy: -0.02, py: 0.04, pit: 9, yaw: 5 },
  hi: { d: 9.4, at: [0, 1.55, 0], sx: 0.38, sy: 0.06, py: 0.02, pit: 9, yaw: 14 },
  sk: { d: 9, at: [0, 2.3, 0], sx: 0.36, sy: 0.02, py: 0, pit: 4, yaw: 0 },
  st: { d: 9, at: [0, 1.1, 0], sx: 0.36, sy: 0.08, py: 0.08, pit: 22, yaw: 20 },
}
/** The bodies' own colour by night and by day, and how solid they are by each. */
const FILL: Record<Place, [number[], number[], number, number]> = {
  mz: [[0, 0, 0], [0, 0, 0], 1, 1],
  mk: [[0.03, 0.033, 0.04], [0.075, 0.068, 0.06], 1, 1],
  md: [[0.02, 0.1, 0.05], [0.2, 0.42, 0.26], 0.92, 0.92],
  st: [[0, 0, 0], [0, 0, 0], 1, 1],
  hi: [[0, 0, 0], [0, 0, 0], 1, 1],
  sk: [[0, 0, 0], [0, 0, 0], 0, 0],
}

/** The way under the gate, from the wide view (null): where the eye is, and what it looks at. */
const ROAD: (number[] | null)[] = [null, [1.0, 1.35, 6.6, 0.1, 1.2, 0], [0.98, 0.62, 3.6, 0.35, 1.05, -1.5], [0.98, 0.46, 0.9, 0.7, 0.75, -5], [0.98, 0.5, -2.2, 0.6, 1.0, -9], [0.98, 0.8, -5.2, 0.2, 1.7, -12]]

export type SceneOptions = {
  world: Place
  /** One frame and no motion: Reduce Motion. */
  still: boolean
  /** The graphics were taken from the page (iOS does, in the background or short of memory): nothing here draws again. */
  onLost?: () => void
  /** The hero (text on the left on a wide screen) or a card. */
  place: 'hero' | 'card'
  /** Each frame: is a recitation playing, and what can be heard of it (listen.ts). */
  sound?: { read: (dt: number) => Heard & { playing: boolean }; rest: () => void }
  /** 0-1, the prayer pulse (sceneGeometry.prayerPulse). */
  pulse?: (t: number) => number
  /** Are the courtyard's umbrellas open? Only while a recitation plays (owner). */
  shade?: () => boolean
  /** How the phone is held, -1 to 1 each way: the eye leans with it. */
  lean?: () => readonly [number, number]
  /** Surahs heard to their end: their stars are lit (world 'sk'). */
  finished?: () => ReadonlySet<number>
  /** Ramadan: lanterns hang over the courtyard. */
  lanterns?: boolean
  /** The light theme: ink points on paper. */
  day?: boolean
  /** On an upright screen, how many pixels at the foot are words: the subject stands in the middle of what is left above them. */
  foot?: number
}

export type Scene = {
  setWorld: (w: Place) => void
  /** Under a finger: part of the way (0-1) towards another world, then let go, there or back. */
  drag: (w: Place, k: number) => void
  drop: (there: boolean) => void
  /** Where the mark stands in the picture: its middle, and half its width, in pixels. */
  mark: () => { x: number; y: number; k: number } | null
  /** Closer to the subject, 0 to 1; 0 steps back. */
  near: (k: number) => void
  /** One ring of light from the subject outward. */
  ring: () => void
  /** One leaf of the gate's open Quran turns over. */
  turn: () => void
  /** A surah was just finished: hang its star. */
  relight: () => void
  setDay: (on: boolean) => void
  /** A copy of the scene as it stands now, by day or by night. Nothing on screen changes. */
  picture: (day: boolean) => HTMLCanvasElement
  destroy: () => void
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** The heroes that have gathered already: come back to, they stand whole, as they were left. */
const stood = new Set<Place>()
/** The welcome is over (Welcome.tsx): Home opens as the app does, with the ribbon. */
if (typeof addEventListener !== 'undefined') addEventListener('welcome-done', () => stood.clear())

/** Puts the scene in `host` (filled, behind its content). Null where WebGL is not available, so the host shows its still picture. */
export function mountScene(host: HTMLElement, opts: SceneOptions): Scene | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'hr-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  // The buffer is kept: a screen change photographs the page between frames, and an unkept one comes out blank, a flash.
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power', preserveDrawingBuffer: true })
  if (!gl) return null

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program')
    return p
  }
  const points = program(VS, FS)
  const mesh = program(MV, MF)
  const names = (p: WebGLProgram, list: string) => Object.fromEntries(list.split(' ').map((n) => [n, gl.getUniformLocation(p, n)]))
  const U = names(points, 'uH uB uHo uS uOn uCz uTurn uDim uNear uP uV uT uM uI uPR uK uDay uOpen uLvl uBk uWr uMir uMk uGo')
  const MU = names(mesh, 'uP uV uA uC uDay uGrow uTop uSw uMir uT')

  const buffer = (d: Float32Array) => {
    const b = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW)
    return b
  }
  // A phone gets three points in four; a card is small, so half.
  const density = opts.place === 'card' ? 0.5 : Math.min(screen.width, screen.height) < 700 ? 0.72 : 1
  const worlds: Partial<Record<Place, { b: WebGLBuffer; solid: WebGLBuffer; corners: number; top: number }>> = {}
  let count = 0
  const world = (w: Place) => {
    const had = worlds[w]
    if (had) return had
    const built = placeBuilt(w, density, !!opts.lanterns, opts.finished?.())
    count = built.count
    const { solid } = built
    let top = 0
    for (let i = 1; i < solid.length; i += 4) top = Math.max(top, solid[i])
    return (worlds[w] = { b: buffer(built.data), solid: buffer(solid), corners: solid.length / 4, top })
  }
  world(opts.world)
  if (opts.place === 'hero' && !opts.still) buildAhead(['mz', 'mk', 'md', 'st'], density, !!opts.lanterns)
  const r = rng(5)
  const random = buffer(Float32Array.from({ length: count * 2 }, r))
  gl.enable(gl.BLEND)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  host.appendChild(canvas)

  const again = opts.place === 'hero' && stood.has(opts.world)
  let from: Place = opts.world
  let to: Place = opts.world
  let morph = 1
  let held = false
  let back = false
  let intro = opts.still || again ? 1 : 0
  /** The ribbon lies where it belongs; until then its body is sent again for every picture. */
  let settled = opts.still
  // The mark's flight to the header's logo (1.6 s).
  let flight = 1
  let corner = [0, 0, 0]
  const logo = () => document.querySelector('.h-mark')
  const fly = () => {
    const l = logo()?.getBoundingClientRect()
    if (!l || opts.still) return
    logo()?.setAttribute('data-coming', '')
    const c = canvas.getBoundingClientRect()
    // A wide header has the whole name, in a row 36 of its 78 high, the book a little left of its middle.
    const name = l.width > 100
    const high = name ? l.height * (36 / 78) : l.height
    corner = [((l.left + (name ? l.width * 0.368 : high * 0.685) - c.left) / c.width) * 2 - 1, 1 - ((l.top + high / 2 - c.top) / c.height) * 2, high / c.height]
    flight = 0
  }
  // The Quran opens slowly, once, when the app does.
  const opening = opts.world === 'mz' ? 5.4 : 2.8
  if (opts.place === 'hero') stood.add(opts.world)
  let time = opts.still ? 2 : 0
  let open = 0
  let day = opts.day ? 1 : 0
  let on = 0
  let voice = 0
  let lag = 0
  let flash = 0
  let tilt = 0
  let close = 0
  let closeTo = 0
  let turn = 1
  /** The drive under the gate, 0 to 1 once a play begins; 1 is home again. */
  let drive = 1
  let wasPlaying = false
  const hist = new Float32Array(32)
  const bands = new Float32Array(16)
  let w = 0
  let h = 0
  let pr = 1
  let sharp = 1
  let slow = 16
  let slowFrames = 0
  let began = 0
  let last = 0
  let raf = 0
  let seen = true

  const HALF = Math.tan((20 * Math.PI) / 180)
  // The room the mark has on a phone: under the header, over the words.
  const roof = 116
  const sill = () => h - (opts.foot ?? 0) + 8
  /** The picture beside the words. On a screen under 900 it lay behind them, an open folding phone on its side; a screen too short to stack them keeps it. */
  const beside = () => opts.place === 'hero' && w / h > 1.05 && (innerWidth >= 900 || innerHeight < 520)
  /** How far the eye stands. The mark needs 4.3 units between the header and the words, so on a short phone it steps back. */
  const stand = (n: Place, wide: boolean) => {
    const { d } = LOOK[n]
    const near = wide ? d : Math.max(d * 0.92, (3.15 * (d / 10.4)) / (HALF * (w / h)))
    return n === 'mz' && opts.foot && !wide ? near * Math.max(1, (4.3 * h) / (2 * HALF * near) / Math.max(120, sill() - roof)) : near
  }
  /** The mark's middle above the point looked at, and how many pixels one unit is there. */
  const markAt = (wide: boolean) => {
    const pit = (LOOK.mz.pit * Math.PI) / 180
    const up = MID - LOOK.mz.at[1]
    const one = h / (2 * HALF * (stand('mz', wide) - up * Math.sin(pit)))
    return { up: up * Math.cos(pit) * one, one }
  }
  /** How far the picture sits above the centre. On a phone the mark stands midway between the header and the words. */
  const rise = (n: Place, wide: boolean) => {
    if (opts.place === 'card') return 0.02
    if (wide) return LOOK[n].sy
    if (!opts.foot) return LOOK[n].py
    if (n === 'mz') return 1 - (2 * ((roof + Math.max(roof + 120, sill())) / 2 + markAt(wide).up)) / h
    return LOOK[n].py + 0.76 - (h - opts.foot + 32) / h
  }

  const resize = () => {
    w = host.clientWidth
    h = host.clientHeight
    if (!w || !h) return
    // The screen's own sharpness, within what a phone's GPU fills every frame.
    pr = Math.min(devicePixelRatio || 1, 3, Math.sqrt(2.2e6 / (w * h))) * sharp
    canvas.width = Math.round(w * pr)
    canvas.height = Math.round(h * pr)
    draw(performance.now(), true)
  }

  /** What is heard, eased: up quickly, down slowly. The floor keeps the last two and a half seconds of it. */
  const hear = (dt: number) => {
    const got = opts.sound?.read(dt)
    if (got?.playing && !wasPlaying && to === 'st' && morph === 1 && intro === 1 && opts.place === 'hero' && drive === 1) drive = 0
    wasPlaying = !!got?.playing
    const pulse = opts.pulse?.(time) ?? 0
    flash = Math.max(0, flash - dt * 1.6)
    // Playing but not heard (a host that will not let its audio be read): the floor's own slow wave carries on, no made-up level.
    const level = got?.playing ? got.level : null
    const light = Math.max(level ?? 0, pulse, flash)
    on += ((level != null || light > 0.01 ? 1 : 0) - on) * Math.min(1, dt * 2.5)
    voice += (light - voice) * Math.min(1, dt * (light > voice ? 14 : 4))
    for (let i = 0; i < 16; i++) {
      const b = level != null && got?.bands ? got.bands[i] : pulse
      bands[i] += (b - bands[i]) * Math.min(1, dt * (b > bands[i] ? 16 : 5))
    }
    lag += dt / 0.075
    while (lag >= 1) {
      lag -= 1
      hist.copyWithin(1, 0, 31)
    }
    hist[0] = voice
  }

  const attr = (p: WebGLProgram, name: string, size: number, stride: number, offset: number) => {
    const l = gl.getAttribLocation(p, name)
    if (l < 0) return
    gl.enableVertexAttribArray(l)
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, offset * 4)
  }
  const attrsOff = () => {
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i)
  }

  function draw(now: number, once = false) {
    if (!gl || !w || !h) return
    // Never below nothing: a clock set back (the store film takes the page's over) left the scene empty.
    const dt = once || !last ? 0 : Math.max(0, Math.min(0.05, (now - last) / 1000))
    if (!once) last = now
    if (dt) {
      // Slow frames: a little less resolution, once or twice. Not in the first seconds, when the app itself is loading:
      // that used to leave the scene blurred for good.
      slow = slow * 0.95 + dt * 1000 * 0.05
      // By the clock on the wall: the scene's own runs slow when its frames do, and a weak phone waited minutes for this.
      if (now - (began ||= now) < 6000) slow = 16
      const crawling = slow > 38
      if (++slowFrames > (crawling ? 20 : 150) && slow > 21 && sharp > (crawling ? 0.45 : 0.75)) {
        sharp *= 0.85
        slowFrames = 0
        slow = 16
        resize()
        return
      }
      time += dt
      intro = Math.min(1, intro + dt / opening)
      if (flight < 1) {
        flight = Math.min(1, flight + dt / 1.6)
        // Most have landed: the logo turns solid (haramain.css).
        if (flight > 0.7) logo()?.removeAttribute('data-coming')
      }
      if (!held && morph < 1) morph = Math.min(1, morph + dt / (back ? 0.9 : 2.2))
      if (morph === 1) back = false
      const shade = to === 'md' && intro > 0.8 && morph > 0.7 && opts.shade?.() ? 1 : 0
      open += (shade - open) * Math.min(1, dt * 1.4)
      hear(dt)
      close += (closeTo - close) * Math.min(1, dt * (closeTo ? 9 : 2.2))
      if (turn < 1) turn = Math.min(1, turn + dt / 1.5)
      // The drive ends early if the scene is changed under it.
      if (drive < 1) drive = to === 'st' ? Math.min(1, drive + dt / 17) : 1
    }

    const aspect = w / h
    const wide = beside()
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1
    const e = morph < 0.5 ? 4 * morph ** 3 : 1 - (-2 * morph + 2) ** 3 / 2
    const a = LOOK[from]
    const b = LOOK[to]
    const at = [0, 1, 2].map((i) => mix(a.at[i], b.at[i], e))
    const tan = HALF
    const dist = mix(stand(from, wide), stand(to, wide), e) * (1 - 0.62 * close)
    const lean = opts.lean?.() ?? [0, 0]
    // Close to the Kaaba the eye rises to the band of gold script.
    if (to === 'mk') at[1] += 0.55 * close
    const sx = wide ? mix(a.sx, b.sx, e) * dir : 0
    const sy = mix(rise(from, wide), rise(to, wide), e)
    const yaw = ((-mix(a.yaw, b.yaw, e) * (wide ? 1 : 0.6) + (opts.still ? 0 : 4 * Math.sin(time * 0.07) + 7 * lean[0])) * Math.PI) / 180
    const pit = ((mix(a.pit, b.pit, e) + 14 * tilt + 4 * lean[1]) * Math.PI) / 180
    const eye = [at[0] + Math.sin(yaw) * Math.cos(pit) * dist, at[1] + Math.sin(pit) * dist, at[2] + Math.cos(yaw) * Math.cos(pit) * dist]
    let dim = 1
    if (drive < 1) {
      // Down to the road, under the book and out the other side, then a breath of dark and the wide view again.
      const s = Math.min(1, drive / 0.92) * (ROAD.length - 1)
      const i = Math.min(ROAD.length - 2, Math.floor(s))
      const u = s - i
      const at4 = (n: number, j: number) => {
        const q = ROAD[Math.max(0, Math.min(ROAD.length - 1, n))]
        return q ? q[j] : j < 3 ? eye[j] : at[j - 3]
      }
      const go = Array.from({ length: 6 }, (_, j) => {
        const [p0, p1, p2, p3] = [at4(i - 1, j), at4(i, j), at4(i + 1, j), at4(i + 2, j)]
        return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)))
      })
      const back = drive > 0.92
      if (!back) for (let j = 0; j < 3; j++) (eye[j] = go[j]), (at[j] = go[j + 3])
      dim = drive > 0.84 ? Math.min(1, back ? (drive - 0.92) / 0.08 : (0.92 - drive) / 0.08) : 1
    }
    const f = 1 / tan
    const N = 0.1
    const F = 120
    const P = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (F + N) / (N - F), -1, 0, 0, (2 * F * N) / (N - F), 0])
    const raw = eye.map((v, i) => v - at[i])
    const len = Math.hypot(raw[0], raw[1], raw[2])
    const z = raw.map((v) => v / len)
    const flat = Math.hypot(z[2], z[0])
    const x = [z[2] / flat, 0, -z[0] / flat]
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
    const dot = (q: number[]) => q[0] * eye[0] + q[1] * eye[1] + q[2] * eye[2]
    const V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x), -dot(y), -dot(z), 1])
    const A = world(from)
    const B = world(to)

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.depthMask(true)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    // The bodies first. Each gathers in grains from the ground up once its points have begun to, and scatters as they leave:
    // faded in all at once, the Kiswah's black simply appeared over the lights.
    gl.useProgram(mesh)
    attrsOff()
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniformMatrix4fv(MU.uP, false, P)
    gl.uniformMatrix4fv(MU.uV, false, V)
    gl.uniform1f(MU.uDay, day)
    const fade = dim
    const ease = (k: number) => k * k * (3 - 2 * k)
    const part = (k: number, a: number, b: number) => ease(Math.max(0, Math.min(1, (k - a) / (b - a))))
    const gathered = part(intro, 0.3, 1)
    const show: [Place, number][] = from === to ? [[to, part(morph, 0.5, 1)]] : [[from, 1 - part(morph, 0, 0.45)], [to, part(morph, 0.5, 1)]]
    // On the mark the book opens first, then the ribbon goes round it, then one light passes over the gold.
    const book = part(intro, 0.06, 0.36)
    const lay = Math.max(0, Math.min(1, (intro - 0.24) / 0.6))
    const wrap = wound(lay)
    const shine = -4.4 + 8.8 * part(intro, 0.82, 1)
    const water = from === to ? (to === 'mz' ? 1 : 0) : from === 'mz' ? 1 - part(morph, 0, 0.45) : to === 'mz' ? part(morph, 0.6, 1) : 0
    gl.uniform1f(MU.uSw, shine)
    gl.uniform1f(MU.uT, time)
    for (const [n, k] of show) {
      const al = fade * FILL[n][day ? 3 : 2]
      const s = world(n)
      if (al < 0.02 || !s.corners || k * gathered < 0.005) continue
      const grown = n === 'mz' ? k : k * gathered
      gl.uniform1f(MU.uGrow, grown)
      gl.uniform1f(MU.uTop, s.top)
      gl.depthMask(al > 0.45)
      gl.uniform1f(MU.uA, al)
      gl.uniform3fv(MU.uC, FILL[n][day ? 1 : 0])
      gl.bindBuffer(gl.ARRAY_BUFFER, s.solid)
      if (n === 'mz' && !settled) {
        gl.bufferData(gl.ARRAY_BUFFER, markBody(lay, time), gl.DYNAMIC_DRAW)
        settled = lay === 1
      }
      attr(mesh, 'aP', 3, 4, 0)
      attr(mesh, 'aS', 1, 4, 3)
      gl.uniform1f(MU.uMir, 0)
      gl.drawArrays(gl.TRIANGLES, 0, s.corners)
      if (n === 'mz') {
        // Its reflection in the water.
        gl.uniform1f(MU.uMir, day ? 0.3 : 0.42)
        gl.drawArrays(gl.TRIANGLES, 0, s.corners)
      }
    }

    // Then the points, tested against the bodies but not writing depth, so they blend among themselves.
    gl.useProgram(points)
    attrsOff()
    gl.depthMask(false)
    for (const [s, k] of [[A, 'A'], [B, 'B']] as const) {
      gl.bindBuffer(gl.ARRAY_BUFFER, s.b)
      attr(points, `a${k}`, 3, STRIDE, 0)
      attr(points, `c${k}`, 4, STRIDE, 3)
      attr(points, `g${k}`, 4, STRIDE, 7)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, random)
    attr(points, 'aR', 2, 2, 0)
    gl.uniformMatrix4fv(U.uP, false, P)
    gl.uniformMatrix4fv(U.uV, false, V)
    gl.uniform1f(U.uT, time)
    gl.uniform1f(U.uM, morph)
    gl.uniform1f(U.uI, intro)
    gl.uniform1f(U.uPR, pr)
    gl.uniform1f(U.uK, (h / (2 * tan)) * 0.07 * (density < 1 ? 1.12 : 1))
    gl.uniform1f(U.uDay, day)
    // Open, the canopies rise and sink a little with the voice.
    gl.uniform1f(U.uOpen, open * (1 - 0.24 * on * (1 - Math.min(1, voice * 1.4))))
    gl.uniform1f(U.uTurn, turn < 1 ? (turn < 0.5 ? 2 * turn * turn : 1 - (-2 * turn + 2) ** 2 / 2) : 0)
    gl.uniform1f(U.uDim, dim)
    // On the drive the eye does pass close to things.
    gl.uniform1f(U.uNear, drive < 1 ? 0.01 : dist)
    gl.uniform1f(U.uLvl, 0.35)
    gl.uniform1f(U.uBk, book)
    gl.uniform1f(U.uWr, wrap)
    gl.uniform1f(U.uMir, 0)
    gl.uniform4f(U.uGo, 0, 0, 0, 0)
    gl.uniform1fv(U.uH, hist)
    gl.uniform1fv(U.uB, bands)
    gl.uniform1f(U.uHo, 1 - lag)
    gl.uniform1f(U.uS, voice)
    gl.uniform1f(U.uMk, water)
    gl.uniform1f(U.uOn, on)
    gl.uniform1f(U.uCz, mix(from === 'md' ? -3.7 : 0, to === 'md' ? -3.7 : 0, e))
    // By night light adds up but never past the colour of the lamp itself (a screen blend), so crossings do not burn white.
    gl.blendFunc(day ? gl.ONE : gl.ONE_MINUS_DST_COLOR, day ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE)
    gl.drawArrays(gl.POINTS, 0, count)
    if (water > 0.01) {
      gl.uniform1f(U.uMir, 0.4 * water)
      gl.drawArrays(gl.POINTS, 0, count)
    }
    if (flight < 1) {
      gl.uniform1f(U.uMir, 0)
      gl.uniform4f(U.uGo, corner[0], corner[1], corner[2], Math.max(0.001, flight))
      gl.bindBuffer(gl.ARRAY_BUFFER, world('mz').b)
      attr(points, 'aA', 3, STRIDE, 0)
      attr(points, 'cA', 4, STRIDE, 3)
      attr(points, 'gA', 4, STRIDE, 7)
      gl.drawArrays(gl.POINTS, 0, count)
    }
  }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    // While screens slide the scene holds still, and the whole frame is theirs.
    if (document.documentElement.dataset.nav) last = 0
    else draw(now)
  }
  const run = () => {
    // Taken while the app was away, Safari does not always say so.
    if (gl.isContextLost()) return void (canvas.isConnected && lost(new Event('webglcontextlost')))
    const go = seen && !document.hidden && !opts.still
    if (go && !raf) {
      last = 0
      raf = requestAnimationFrame(frame)
    } else if (!go && raf) {
      cancelAnimationFrame(raf)
      raf = 0
      opts.sound?.rest()
    }
  }
  const onScroll = () => {
    const r = host.getBoundingClientRect()
    tilt = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)))
  }

  const ro = new ResizeObserver(resize)
  ro.observe(host)
  const io = new IntersectionObserver((es) => {
    seen = es.some((e) => e.isIntersecting)
    run()
  })
  io.observe(host)
  document.addEventListener('visibilitychange', run)
  if (opts.place === 'hero') addEventListener('scroll', onScroll, { passive: true })
  const lost = (e: Event) => {
    e.preventDefault()
    cancelAnimationFrame(raf)
    raf = 0
    canvas.remove()
    opts.onLost?.()
  }
  canvas.addEventListener('webglcontextlost', lost)
  resize()
  run()

  return {
    setWorld: (n) => {
      if (n === to) return
      world(n)
      if (to === 'mz') fly()
      from = to
      to = n
      morph = opts.still ? 1 : 0
      back = false
      if (opts.still) draw(performance.now(), true)
    },
    drag: (n, k) => {
      if (opts.still) return
      if (!held || n !== to) {
        world(n)
        if (held) from = from === n ? to : from
        else from = to
        to = n
        held = true
      }
      morph = Math.max(0, Math.min(0.96, k))
    },
    drop: (there) => {
      if (!held) return
      held = false
      if (there) {
        if (from === 'mz') fly()
        return
      }
      const n = from
      from = to
      to = n
      morph = 1 - morph
      back = true
    },
    mark: () => {
      if (!w || !h) return null
      const wide = beside()
      const { up, one } = markAt(wide)
      const side = wide ? LOOK.mz.sx * (document.documentElement.dir === 'rtl' ? -1 : 1) : 0
      return { x: w * (0.5 + side / 2), y: h * (0.5 - rise('mz', wide) / 2) - up, k: SIZE * one }
    },
    near: (k) => {
      if (!opts.still) closeTo = k
    },
    ring: () => {
      flash = 1
    },
    turn: () => {
      if (!opts.still && to === 'st') turn = 0
    },
    relight: () => {
      delete worlds.sk
      if (to === 'sk') flash = 1
    },
    // At once and drawn now, so the theme sweep's new snapshot already holds the recoloured scene.
    setDay: (lit) => {
      day = lit ? 1 : 0
      draw(performance.now(), true)
    },
    picture: (lit) => {
      const was = day
      day = lit ? 1 : 0
      draw(performance.now(), true)
      const copy = document.createElement('canvas')
      // A little over half the sharpness: it shows for a second, moving, and is quick to encode.
      copy.width = Math.max(1, Math.round(canvas.width * 0.6))
      copy.height = Math.max(1, Math.round(canvas.height * 0.6))
      copy.getContext('2d')?.drawImage(canvas, 0, 0, copy.width, copy.height)
      day = was
      draw(performance.now(), true)
      return copy
    },
    destroy: () => {
      logo()?.removeAttribute('data-coming')
      cancelAnimationFrame(raf)
      raf = 0
      opts.sound?.rest()
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', run)
      removeEventListener('scroll', onScroll)
      canvas.removeEventListener('webglcontextlost', lost)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    },
  }
}
