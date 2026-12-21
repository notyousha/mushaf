import { STRIDE, buildScene } from './sceneGeometry'

/**
 * The Haramain hero scene: a cloud of soft points that is the Kaaba and the mataf in Makkah and morphs into
 * the Green Dome, its minarets and the courtyard rows in Madinah. Plain WebGL 1, no library.
 *
 * Kept light for an iPhone: about 7,000 points on a phone (14,000 on a large screen), the pixel ratio capped
 * at 1.5 on a phone and lowered by a fifth whenever frames run slow, and no frames at all while the scene
 * is off screen, the page is hidden, or (Reduce Motion, or `still`) after the one frame it needs.
 */

const VERT = `precision highp float;
attribute vec3 aA; attribute vec3 aB; attribute vec3 aCA; attribute vec3 aCB; attribute vec4 aR;
uniform mat4 uPV;
uniform float uTime, uMorph, uIntro, uLevel, uPulse, uPR, uScale, uStill;
uniform vec3 uTint;
varying vec3 vC; varying float vA;
float ease(float t) { return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }
void main() {
  float d = aR.x, g = aR.z;
  // Each point leaves on its own delay, so the change sweeps through the cloud.
  float m = ease(clamp((uMorph - d * .4) / .6, 0., 1.));
  vec3 p = mix(aA, aB, m);
  // and arcs out on its own direction on the way.
  p += normalize(vec3(sin(d * 91.7), .6 + fract(d * 13.1), cos(d * 57.3))) * sin(3.14159 * m) * (.4 + 1.2 * fract(d * 7.7));
  // The first arrival: in from a wide scattered shell.
  float i = ease(clamp((uIntro - d * .45) / .55, 0., 1.));
  p = mix(vec3(sin(d * 123.4) * 14., 4. + fract(d * 45.6) * 8., cos(d * 77.7) * 14.), p, i);
  float wave = 0.;
  if (g > 1.5) {
    // The ground ripples outwards from the Kaaba, or along the rows in Madinah.
    wave = sin(mix(length(aA.xz), aB.z + 4., m) * 2.1 - uTime * 2.4) * .5 + .5;
    p.y += wave * (.03 + uLevel * .16) * (1. - uStill);
  }
  if (g < .5) p += vec3(sin(uTime * .13 + d * 40.), sin(uTime * .11 + d * 20.) * .6, cos(uTime * .12 + d * 30.)) * .35 * (1. - uStill);
  vec4 c = uPV * vec4(p, 1.);
  gl_Position = c;
  gl_PointSize = clamp((.55 + aR.y) * uPR * uScale / max(c.w, .1), 1., 12. * uPR);
  vec3 col = mix(aCA, aCB, m);
  if (g < .5 || g > 1.5) col = mix(col, uTint, .4);
  float twinkle = g < .5 ? .55 + .45 * sin(uTime * 1.3 + d * 60.) * (1. - uStill) : 1.;
  vA = i * twinkle * (g < .5 ? .5 : 1.) * (.8 + wave * uLevel * .9 + uPulse * .35);
  vC = col;
}`

const FRAG = `precision mediump float;
varying vec3 vC; varying float vA;
void main() {
  vec2 q = gl_PointCoord - .5;
  float a = (exp(-dot(q, q) * 12.8) - .04) * vA;
  if (a <= 0.) discard;
  gl_FragColor = vec4(vC * a, a);
}`

// ——— Small matrix helpers (column-major, as WebGL wants) ———

function perspective(fovY: number, aspect: number, near: number, far: number, shiftX: number): Float32Array {
  const f = 1 / Math.tan(fovY / 2)
  const nf = 1 / (near - far)
  // shiftX moves the picture sideways on screen without turning the camera.
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shiftX, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0])
}
function lookAt(eye: number[], at: number[]): Float32Array {
  let zx = eye[0] - at[0],
    zy = eye[1] - at[1],
    zz = eye[2] - at[2]
  const zl = Math.hypot(zx, zy, zz)
  zx /= zl
  zy /= zl
  zz /= zl
  // x = up(0,1,0) × z; y = z × x
  let xx = zz,
    xz = -zx
  const xl = Math.hypot(xx, xz) || 1
  xx /= xl
  xz /= xl
  const yx = zy * xz,
    yy = zz * xx - zx * xz,
    yz = -zy * xx
  return new Float32Array([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0, -(xx * eye[0] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1])
}
function multiply(a: Float32Array, b: Float32Array): Float32Array {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}

const TINT: Record<'mk' | 'md', [number, number, number]> = { mk: [0.89, 0.71, 0.29], md: [0.56, 0.8, 0.35] }
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

export type SceneOptions = {
  city: 'mk' | 'md'
  /** One frame and no motion: Reduce Motion, or the small cards on Home. */
  still: boolean
  /** The hero (text on the left on a wide screen) or a card. */
  place: 'hero' | 'card'
  /** 0-1, how much the ground ripples: see HaramainScene for what drives it. */
  level?: () => number
  /** 0-1, the prayer pulse (sceneGeometry.prayerPulse). */
  pulse?: (t: number) => number
}

export type Scene = { setCity: (c: 'mk' | 'md') => void; destroy: () => void }

/** Puts the scene in `host` (filled, behind its content). Null where WebGL is not available, so the page keeps its gradient. */
export function mountScene(host: HTMLElement, opts: SceneOptions): Scene | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'hr-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!gl) return null

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    return s
  }
  let prog: WebGLProgram
  try {
    prog = gl.createProgram()!
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
  } catch (e) {
    console.warn('Haramain scene', e)
    return null
  }
  gl.useProgram(prog)

  const phone = Math.min(innerWidth, innerHeight) < 600
  const { data, count } = buildScene(opts.place === 'card' ? 4000 : phone ? 7000 : 14000)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  ;(
    [
      ['aA', 3, 0],
      ['aB', 3, 3],
      ['aCA', 3, 6],
      ['aCB', 3, 9],
      ['aR', 4, 12],
    ] as const
  ).forEach(([name, size, offset]) => {
    const loc = gl.getAttribLocation(prog, name)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, offset * 4)
  })
  const U = Object.fromEntries(['uPV', 'uTime', 'uMorph', 'uIntro', 'uLevel', 'uPulse', 'uPR', 'uScale', 'uStill', 'uTint'].map((n) => [n, gl.getUniformLocation(prog, n)]))
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE) // additive: points glow where they gather

  host.prepend(canvas)

  // State
  let city = opts.city
  let morph = city === 'md' ? 1 : 0 // shown position, 0 Makkah, 1 Madinah
  let from = morph
  let to = morph
  let since = 1 // progress of the current change, 0-1 over 1.4 s
  let intro = opts.still ? 1 : 0
  let time = 0
  let level = 0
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
    pr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75) * ratioScale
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
    time += dt
    if (since < 1) {
      since = opts.still ? 1 : Math.min(1, since + dt / 1.4)
      morph = from + (to - from) * since
    }
    if (intro < 1) intro = Math.min(1, intro + dt / 2.6)
    level += ((opts.level?.() ?? 0) - level) * Math.min(1, dt * 6)

    const aspect = w / h
    const wide = aspect > 1.05
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1
    const hero = opts.place === 'hero'
    const fov = (40 * Math.PI) / 180
    const dist = (wide ? 12.5 : 15) * (1 + 0.1 * morph)
    // A slow orbit, swinging the other way for Madinah; the hero leans as the page scrolls.
    const yaw = (((opts.still ? 0 : 6 * Math.sin(time * 0.05)) + (hero && wide ? -10 * (1 - morph) * dir : 0) + 8 * morph * dir) * Math.PI) / 180
    const pitch = ((17 + (hero ? 22 * scrollTilt : 0) + 2 * morph) * Math.PI) / 180
    const at = [0.2 * morph, 0.95 + 0.4 * morph, -1.4 - 1.8 * morph]
    const eye = [at[0] + Math.sin(yaw) * Math.cos(pitch) * dist, at[1] + Math.sin(pitch) * dist, at[2] + Math.cos(yaw) * Math.cos(pitch) * dist]
    const pv = multiply(perspective(fov, aspect, 0.1, 120, hero && wide ? 0.42 * dir : 0), lookAt(eye, at))
    const tint = TINT.mk.map((v, k) => v + (TINT.md[k] - v) * easeInOut(morph)) as [number, number, number]

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniformMatrix4fv(U.uPV, false, pv)
    gl.uniform1f(U.uTime, time)
    gl.uniform1f(U.uMorph, morph)
    gl.uniform1f(U.uIntro, intro)
    gl.uniform1f(U.uLevel, level)
    gl.uniform1f(U.uPulse, opts.still ? 0 : (opts.pulse?.(time) ?? 0))
    gl.uniform1f(U.uPR, pr)
    gl.uniform1f(U.uScale, (h / (2 * Math.tan(fov / 2))) * 0.072)
    gl.uniform1f(U.uStill, opts.still ? 1 : 0)
    gl.uniform3fv(U.uTint, tint)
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
      if (c === city) return
      city = c
      from = morph
      to = c === 'md' ? 1 : 0
      since = 0
      if (opts.still) {
        morph = to
        draw(performance.now(), true)
      }
    },
    destroy: () => {
      cancelAnimationFrame(raf)
      raf = 0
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
