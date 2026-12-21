import { D0, DR, KD, KH, KW, RY, STRIDE, buildScene, domeProfile } from './sceneGeometry'
import type { Heard } from './listen'

/**
 * The Haramain hero scene: the Kaaba, the mataf and the Haram in points of light, which move point by point
 * into the Prophet's Mosque and its Green Dome. Ported from the prototype the owner approved
 * (docs/rebuild/scene-prototype/render2.js). Plain WebGL 1, no library.
 *
 * Solid bodies sit under the points (the Kaaba near black, the Green Dome and its base dark green). They are
 * drawn first and fill the depth buffer, so the points behind them are hidden and neither looks see-through.
 *
 * While a recitation plays: ripples run out across the floor and the worshippers on each beat, a shimmer
 * sweeps the gold, a ring of light circles the Kaaba on the galleries' top floor (or rises from the dome), the umbrellas open and the camera comes 14%
 * closer. Beats and level come from the real audio where it can be read (listen.ts); elsewhere the scene
 * knows only that something is playing, and shows a gentle constant with no beats.
 *
 * Kept light for an iPhone: the point count is cut for phones and cards (dust and floor first), the pixel
 * ratio is capped at 2 on a phone and lowered whenever frames run slow, and nothing is drawn while the scene
 * is off screen or the page hidden. Under Reduce Motion, and on cards, it draws one still frame.
 */

const VERT = `precision highp float;
attribute vec3 aA, aB; attribute vec4 aCA, aCB, aR, aX;
uniform mat4 uPV;
uniform float uT, uM, uI, uPR, uK, uLvl, uBeat, uPlay, uOpen, uPulse, uDay;
varying vec4 vC;
float ez(float t) { return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }
bool is(float g, float k) { return abs(g - k) < .5; }
void main() {
  float d = aR.x, gA = aR.z, gB = aR.w;
  // Tawaf: Makkah's people turn counter-clockwise round the Kaaba.
  vec3 a = aA;
  if (is(gA, 2.)) { float r = uT * aX.x, c = cos(r), s = sin(r); a = vec3(c * a.x + s * a.z, a.y, -s * a.x + c * a.z); }
  // Makkah's noor: the ring on the galleries' top floor turns slowly round the Kaaba.
  if (is(gA, 7.)) { float r = uT * .12, c = cos(r), s = sin(r); a = vec3(c * a.x + s * a.z, a.y, -s * a.x + c * a.z); }
  // Madinah's umbrellas fold down round their poles until a recitation plays; its noor rises from the dome.
  vec3 b = aB;
  if (is(gB, 5.)) { vec3 c = vec3(aX.z, 14., aX.w); vec3 o = aB - c; float r = length(o.xz); b = c + mix(vec3(o.x * .05, -r * .82, o.z * .05), o, uOpen); }
  if (is(gB, 7.)) b.y = 30. + mod(aB.y - 30. + uT * (1.4 + fract(d * 17.) * 2.), 32.);
  // Each point leaves on its own delay and arcs on its own path, so the change sweeps through the cloud.
  float e = ez(clamp((uM - d * .38) / .62, 0., 1.));
  vec3 p = mix(a, b, e);
  p += normalize(vec3(sin(d * 91.7), .55 + fract(d * 13.1), cos(d * 57.3))) * sin(3.14159 * e) * (5. + 14. * fract(d * 7.7));
  // The recitation on the floor and the worshippers: a ring on each beat, and a calm swell with the level.
  float fl = ((is(gA, 2.) || is(gA, 3.)) ? 1. - e : 0.) + ((is(gB, 4.) || is(gB, 6.)) ? e : 0.);
  float rr = length(p.xz);
  float wave = exp(-pow((rr - 6. - uBeat * 20.) / 3.2, 2.)) * exp(-uBeat * .7) * uPlay;
  float calm = (sin(rr * .32 - uT * 1.7) * .5 + .5) * uLvl * uPlay;
  // Only the floor ripples; the people brighten with it but never leave the ground.
  float fy = (is(gA, 3.) ? 1. - e : 0.) + (is(gB, 4.) ? e : 0.);
  p.y += (wave * .7 + calm * .25) * fy;
  bool du = gA < .5 && gB < .5;
  if (du) p += vec3(sin(uT * .13 + d * 40.), sin(uT * .11 + d * 20.) * .6, cos(uT * .12 + d * 30.)) * 4.;
  // The first arrival: in from a wide scattered shell.
  float i = ez(clamp((uI - d * .45) / .55, 0., 1.));
  p = mix(vec3(sin(d * 123.4) * 150., 30. + fract(d * 45.6) * 90., cos(d * 77.7) * 150.), p, i);
  vec4 c = mix(aCA, aCB, e);
  float bright = (1. + (wave * 1.8 + calm * .7) * fl) * (1. + uPulse * .35);
  // A shimmer sweeping across the gold.
  float gold = smoothstep(.3, .45, c.r - c.b);
  bright += gold * uPlay * (.25 + uLvl * 1.3) * (sin(p.x * .6 + p.z * .6 + p.y * .45 - uT * 2.6) * .5 + .5);
  float al = c.a;
  float noor = (is(gA, 7.) ? 1. - e : 0.) + (is(gB, 7.) ? e : 0.);
  if (noor > .5) {
    if (is(gA, 7.)) { float arc = pow(.5 + .5 * cos(atan(a.z, a.x) - uT * 1.1), 6.); al *= uPlay * (.3 + uLvl * 1.6) * (.3 + .9 * arc); }
    else { float h = (p.y - 30.) / 32.; al *= uPlay * (.25 + uLvl * 1.6) * smoothstep(0., .1, h) * (1. - h); }
  }
  if (du) al *= .6 + .4 * sin(uT * 1.3 + d * 60.);
  vec4 w = uPV * vec4(p, 1.);
  gl_Position = w;
  gl_PointSize = clamp((.6 + aR.y * .8) * uPR * uK / w.w, 1., 9. * uPR);
  // Day (Mushaf paper): the pale points turn to ink; gold and green keep their hue, deepened to read on paper.
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  vec3 day = mix(vec3(.17, .14, .1), c.rgb * .62, smoothstep(.1, .28, sat));
  vC = vec4(mix(c.rgb, day, uDay) * bright, al * i * (1. + uDay * .8));
}`

const FRAG = `precision mediump float; varying vec4 vC;
void main() { vec2 q = gl_PointCoord - .5; float a = (exp(-dot(q, q) * 12.8) - .04) * vC.a; if (a <= 0.) discard; gl_FragColor = vec4(vC.rgb * a, a); }`

const MESH_VERT = `precision highp float; attribute vec3 aP, aN; uniform mat4 uPV; varying float vL;
void main() { vL = .55 + .45 * max(0., dot(normalize(aN), normalize(vec3(.5, .7, .6)))); gl_Position = uPV * vec4(aP, 1.); }`
const MESH_FRAG = `precision mediump float; varying float vL; uniform vec3 uCol; uniform float uA;
void main() { gl_FragColor = vec4(uCol * vL * uA, uA); }`

// ——— The solid bodies: position and normal per vertex ———

/** A box standing on y = y0, half-width w, height h, half-depth d, without its floor. */
function box(w: number, h: number, d: number, y0 = 0): number[] {
  const v: number[] = []
  const q = (a: number[], b: number[], c: number[], e: number[], n: number[]) => v.push(...a, ...n, ...b, ...n, ...c, ...n, ...a, ...n, ...c, ...n, ...e, ...n)
  const t = y0 + h
  q([-w, y0, d], [w, y0, d], [w, t, d], [-w, t, d], [0, 0, 1])
  q([w, y0, -d], [-w, y0, -d], [-w, t, -d], [w, t, -d], [0, 0, -1])
  q([w, y0, d], [w, y0, -d], [w, t, -d], [w, t, d], [1, 0, 0])
  q([-w, y0, -d], [-w, y0, d], [-w, t, d], [-w, t, -d], [-1, 0, 0])
  q([-w, t, d], [w, t, d], [w, t, -d], [-w, t, -d], [0, 1, 0])
  return v
}

/** A body of revolution from a [radius, height] outline. */
function lathe(prof: [number, number][], seg = 48): number[] {
  const v: number[] = []
  const P = (r: number, y: number, a: number) => [Math.cos(a) * r, y, Math.sin(a) * r]
  const N = (a: number) => [Math.cos(a), 0.4, Math.sin(a)]
  for (let i = 0; i < prof.length - 1; i++)
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2
      const a1 = ((k + 1) / seg) * Math.PI * 2
      const [r0, y0] = prof[i]
      const [r1, y1] = prof[i + 1]
      v.push(...P(r0, y0, a0), ...N(a0), ...P(r1, y1, a0), ...N(a0), ...P(r1, y1, a1), ...N(a1), ...P(r0, y0, a0), ...N(a0), ...P(r1, y1, a1), ...N(a1), ...P(r0, y0, a1), ...N(a1))
    }
  return v
}

// ——— Small matrix helpers (column-major, as WebGL wants) ———

function perspective(fovY: number, aspect: number, near: number, far: number, shiftX: number): Float32Array {
  const f = 1 / Math.tan(fovY / 2)
  const nf = 1 / (near - far)
  // shiftX moves the picture sideways on screen without turning the camera.
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shiftX, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0])
}
function lookAt(e: number[], c: number[]): Float32Array {
  let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]
  const zl = Math.hypot(z[0], z[1], z[2])
  z = z.map((v) => v / zl)
  let x = [z[2], 0, -z[0]]
  const xl = Math.hypot(x[0], x[2]) || 1
  x = x.map((v) => v / xl)
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
  const dot = (a: number[]) => a[0] * e[0] + a[1] * e[1] + a[2] * e[2]
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x), -dot(y), -dot(z), 1])
}
function multiply(a: Float32Array, b: Float32Array): Float32Array {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export type SceneOptions = {
  city: 'mk' | 'md'
  /** One frame and no motion: Reduce Motion, or the small cards on Home. */
  still: boolean
  /** The hero (text on the left on a wide screen) or a card. */
  place: 'hero' | 'card'
  /** Each frame: is a recitation playing, and what can be heard of it (listen.ts). */
  sound?: { read: (dt: number) => Heard & { playing: boolean }; rest: () => void }
  /** 0-1, the prayer pulse (sceneGeometry.prayerPulse). */
  pulse?: (t: number) => number
  /** The light theme: ink points on paper. */
  day?: boolean
  /** On an upright screen, metres to look above the subject, so it sits lower, clear of a title over it. */
  lift?: number
}

export type Scene = { setCity: (c: 'mk' | 'md') => void; setDay: (on: boolean) => void; destroy: () => void }

/** Puts the scene in `host` (filled, behind its content). Null where WebGL is not available, so the page keeps its gradient. */
export function mountScene(host: HTMLElement, opts: SceneOptions): Scene | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'hr-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: true, powerPreference: 'low-power' })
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
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
    return p
  }
  let pts: WebGLProgram
  let mesh: WebGLProgram
  try {
    pts = program(VERT, FRAG)
    mesh = program(MESH_VERT, MESH_FRAG)
  } catch (e) {
    console.warn('Haramain scene', e)
    return null
  }

  // The points. A phone gets about three quarters of the full cloud (31,000), a card a quarter.
  const phone = Math.min(innerWidth, innerHeight) < 600
  const { data, count } = buildScene(opts.place === 'card' ? 8000 : phone ? 24000 : Infinity)
  const pointBuf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuf)
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  const ATTRS = [
    ['aA', 3, 0],
    ['aB', 3, 3],
    ['aCA', 4, 6],
    ['aCB', 4, 10],
    ['aR', 4, 14],
    ['aX', 4, 18],
  ] as const
  const attrLocs = ATTRS.map(([name]) => gl.getAttribLocation(pts, name))
  const U = Object.fromEntries(['uPV', 'uT', 'uM', 'uI', 'uPR', 'uK', 'uLvl', 'uBeat', 'uPlay', 'uOpen', 'uPulse', 'uDay'].map((n) => [n, gl.getUniformLocation(pts, n)]))

  // The solid bodies: the Kaaba and the Green Dome on its drum.
  const meshBuf = (v: number[]) => {
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
    return { b, n: v.length / 6 }
  }
  const bodies = [
    // dayCol: by day the dome is its own muted green, not night's near-black.
    { ...meshBuf(box(KW, KH, KD)), col: [0.035, 0.034, 0.036], dayCol: [0.07, 0.065, 0.06], makkah: true },
    { ...meshBuf(lathe([[DR + 0.3, RY], [DR, RY + 0.01], [DR, D0], ...domeProfile(24).slice(1)])), col: [0.06, 0.12, 0.09], dayCol: [0.3, 0.44, 0.34], makkah: false },
  ]
  const MU = { uPV: gl.getUniformLocation(mesh, 'uPV'), uCol: gl.getUniformLocation(mesh, 'uCol'), uA: gl.getUniformLocation(mesh, 'uA') }
  const aP = gl.getAttribLocation(mesh, 'aP')
  const aN = gl.getAttribLocation(mesh, 'aN')

  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)

  host.prepend(canvas)

  // State
  let morph = opts.city === 'md' ? 1 : 0 // shown position, 0 Makkah, 1 Madinah
  let from = morph
  let to = morph
  let since = 1 // progress of the current change, 0-1 over 1.4 s, with the page's colour fade
  let intro = opts.still ? 1 : 0
  let time = 0
  let day = opts.day ? 1 : 0
  let play = 0
  let open = 0
  let lvl = 0
  let beat = 9
  let ratioScale = 1
  let slow = 0
  let slowFrames = 0
  let w = 1
  let h = 1
  let pr = 1
  let raf = 0
  let last = 0
  let seen = true
  let scrollTilt = 0

  const resize = () => {
    const r = host.getBoundingClientRect()
    w = Math.max(1, r.width)
    h = Math.max(1, r.height)
    pr = Math.min(devicePixelRatio || 1, phone ? 2 : 1.75) * ratioScale
    canvas.width = Math.round(w * pr)
    canvas.height = Math.round(h * pr)
    draw(performance.now(), true)
  }

  const draw = (now: number, still = false) => {
    const dt = last && !still ? Math.min(0.05, (now - last) / 1000) : 0
    if (!still) last = now
    // Slow frames: lower the resolution by a fifth, down to 60% at most.
    if (dt && !opts.still) {
      slow = slow * 0.95 + dt * 1000 * 0.05
      if (++slowFrames > 90 && slow > 24 && ratioScale > 0.6) {
        ratioScale *= 0.8
        slowFrames = 0
        slow = 16
        resize()
        return
      }
    }
    if (!opts.still) time += dt
    if (since < 1) {
      since = opts.still ? 1 : Math.min(1, since + dt / 1.4)
      morph = from + (to - from) * since
    }
    if (intro < 1) intro = Math.min(1, intro + dt / 2.8)

    // The recitation: playing or not, and its real level and beats where they can be heard.
    const heard = dt && opts.sound ? opts.sound.read(dt) : null
    const playing = heard?.playing ? 1 : 0
    play += (playing - play) * Math.min(1, dt * 1.5)
    open += (playing - open) * Math.min(1, dt / 2.2)
    // Only known: playing, so a gentle constant and no beats.
    const level = heard?.level ?? (playing ? 0.25 : 0)
    lvl += (level - lvl) * Math.min(1, dt * (playing ? 8 : 3))
    beat = heard?.beat ? 0 : beat + dt

    const aspect = w / h
    const wide = aspect > 1.05
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1
    const hero = opts.place === 'hero'
    const m = morph
    // Wide hero: the picture sits on the side away from the text. Upright screens need to stand further back.
    const yaw = (lerp(0.45, 0.12, m) + (opts.still ? 0 : 0.32 * Math.sin(time * 0.045))) * dir
    const pitch = lerp(0.36, 0.5, m) + (hero ? 0.38 * scrollTilt : 0)
    const dist = lerp(82, 112, m) * (1 - 0.14 * play) * (aspect < 1 ? 1 + 0.55 * (1 - aspect) : 1)
    // Madinah looks at the Green Dome itself (centred on x 0, between the roof and its finial), so on a wide screen it sits clear of the edge.
    const at = [lerp(0, -4, m) * dir, lerp(9, 19, m) + (hero && !wide ? (opts.lift ?? 0) * lerp(0.5, 1, m) : 0), lerp(0, 8, m)]
    const eye = [at[0] + Math.sin(yaw) * Math.cos(pitch) * dist, at[1] + Math.sin(pitch) * dist, at[2] + Math.cos(yaw) * Math.cos(pitch) * dist]
    const pv = multiply(perspective((42 * Math.PI) / 180, aspect, 1, 900, hero && wide ? lerp(0.42, 0.3, m) * dir : 0), lookAt(eye, at))

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    // The bodies first, each fading with its own mosque, nudged back so the points on their faces stay in front.
    gl.useProgram(mesh)
    gl.uniformMatrix4fv(MU.uPV, false, pv)
    for (const l of attrLocs) gl.disableVertexAttribArray(l)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(2, 2)
    for (const b of bodies) {
      // The solid body fills in only once its points have gathered, so the arrival is all particles.
      const k = Math.min(1, Math.max(0, (intro - 0.8) / 0.2))
      const a = (b.makkah ? Math.max(0, 1 - m * 3) : Math.max(0, (m - 0.66) * 3)) * k * k * (3 - 2 * k)
      if (a < 0.02) continue
      gl.depthMask(a > 0.5)
      gl.uniform3fv(MU.uCol, day ? b.dayCol : b.col)
      gl.uniform1f(MU.uA, Math.min(1, a))
      gl.bindBuffer(gl.ARRAY_BUFFER, b.b)
      gl.enableVertexAttribArray(aP)
      gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 24, 0)
      gl.enableVertexAttribArray(aN)
      gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 24, 12)
      gl.drawArrays(gl.TRIANGLES, 0, b.n)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.disableVertexAttribArray(aP)
    gl.disableVertexAttribArray(aN)

    // Then the points, tested against the bodies but not writing depth, so they blend among themselves.
    gl.useProgram(pts)
    gl.depthMask(false)
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuf)
    ATTRS.forEach(([, size, offset], k) => {
      gl.enableVertexAttribArray(attrLocs[k])
      gl.vertexAttribPointer(attrLocs[k], size, gl.FLOAT, false, STRIDE * 4, offset * 4)
    })
    gl.uniformMatrix4fv(U.uPV, false, pv)
    gl.uniform1f(U.uT, time)
    gl.uniform1f(U.uM, m)
    gl.uniform1f(U.uI, intro)
    gl.uniform1f(U.uPR, pr)
    // The prototype's 190 was tuned on a ~760 px tall window; a card's points shrink with it.
    gl.uniform1f(U.uK, 190 * Math.min(1.2, Math.max(0.45, h / 760)))
    gl.uniform1f(U.uLvl, lvl)
    gl.uniform1f(U.uBeat, beat)
    gl.uniform1f(U.uPlay, play)
    gl.uniform1f(U.uOpen, open)
    gl.uniform1f(U.uPulse, opts.still ? 0 : (opts.pulse?.(time) ?? 0))
    gl.uniform1f(U.uDay, day)
    gl.drawArrays(gl.POINTS, 0, count)
  }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    draw(now)
  }
  const run = () => {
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
    scrollTilt = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height)))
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
  }
  canvas.addEventListener('webglcontextlost', lost)
  resize()
  run()

  return {
    setCity: (c) => {
      const next = c === 'md' ? 1 : 0
      if (next === to) return
      from = morph
      to = next
      since = 0
      if (opts.still) {
        morph = to
        draw(performance.now(), true)
      }
    },
    // At once and drawn now, so the theme sweep's new snapshot already holds the recoloured scene.
    setDay: (on) => {
      day = on ? 1 : 0
      draw(performance.now(), true)
    },
    destroy: () => {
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
