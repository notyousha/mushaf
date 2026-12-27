// The app's Haramain scene (scene.ts, its shaders and its points untouched) drawn as a pure function of a state, for the film.
import { VS, FS, MV, MF, LOOK, FILL } from './scene'
import { STRIDE, rng } from './sceneGeometry'
import { placeBuilt } from './worlds'
const HALF = Math.tan(20 * Math.PI / 180), PART = .56 // on the player's card the scene is the top 56 per cent
const mix = (a, b, t) => a + (b - a) * t, ez = (t) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
export { mix }
export function filmScene(canvas, density) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true })
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p }
  // The film's own additions: uX, the floor answers each pitch in its own direction (the buildings never move); uFd, the card's fade at the foot.
  const swap = (s, a, b) => { if (!s.includes(a)) throw Error('gone: ' + a); return s.replace(a, () => b) }
  let vs = swap(VS, 'p.y+=ht*.3;', 'p.y+=ht*(.3+.22*uX)+fl*uX*uOn*.34*band(abs(atan(p.x,p.z))*5.09)*exp(-.1*length(p.xz));')
  vs = swap(vs, 'uniform vec4 uGo;', 'uniform vec4 uGo;uniform float uX;')
  const foot = (s) => swap(swap(s, 'void main()', 'uniform highp float uFd,uPx;void main()'), /vec4\(c\*a,a\);}/.test(s) ? 'vec4(c*a,a);}' : 'mix(a*max(vC.r,max(vC.g,vC.b)),a,uDay));}', (/vec4\(c\*a,a\);}/.test(s) ? 'vec4(c*a,a)' : 'mix(a*max(vC.r,max(vC.g,vC.b)),a,uDay))') + '*mix(1.,clamp((gl_FragCoord.y/uPx-.44)/.252,0.,1.),uFd);}')
  const pts = prog(vs, foot(FS)), msh = prog(MV, foot(MF))
  const u = (p) => { const m = {}; return (n) => m[n] ??= gl.getUniformLocation(p, n) }, U = u(pts), M = u(msh)
  const buf = (d) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b }
  const W = {}; let count = 0
  for (const n of ['mk', 'md']) { const b = placeBuilt(n, density, false); count = Math.max(count, b.count); let top = 0; for (let i = 1; i < b.solid.length; i += 4) top = Math.max(top, b.solid[i]); W[n] = { b: buf(b.data), solid: buf(b.solid), corners: b.solid.length / 4, top, count: b.count, data: b.data } }
  const r = rng(5), rnd = buf(Float32Array.from({ length: count * 2 }, r))
  gl.enable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
  const attr = (p, n, k, st, o) => { const l = gl.getAttribLocation(p, n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st * 4, o * 4) }, off = () => { for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i) }
  /** The camera the app's own card has, with its slow drift. */
  const home = (from, to, e, time) => {
    const a = LOOK[from], b = LOOK[to], far = (n) => Math.max(LOOK[n].d * .92, 3.15 * (LOOK[n].d / 10.4) / (HALF / PART))
    const at = [0, 1, 2].map((i) => mix(a.at[i], b.at[i], e)), d = mix(far(from), far(to), e), yaw = (-mix(a.yaw, b.yaw, e) * .6 + 4 * Math.sin(time * .07)) * Math.PI / 180, pit = mix(a.pit, b.pit, e) * Math.PI / 180
    return { at, eye: [at[0] + Math.sin(yaw) * Math.cos(pit) * d, at[1] + Math.sin(pit) * d, at[2] + Math.cos(yaw) * Math.cos(pit) * d], zoom: PART, sy: .44 + .02 * PART }
  }
  /** s: px, from, to, morph, intro, time, snd{hist,bands,lag,voice,on}, open, x, fade, fine, cam{eye,at,zoom,sy}, free (0 the app's camera, 1 cam) */
  function draw(s) {
    const e = ez(s.morph), H = home(s.from, s.to, e, s.time), k = s.free, L = (a, b) => a.map((v, i) => mix(v, b[i], k)), at = k ? L(H.at, s.cam.at) : H.at, eye = k ? L(H.eye, s.cam.eye) : H.eye
    const zoom = k ? H.zoom * (s.cam.zoom / H.zoom) ** k : H.zoom, sy = k ? mix(H.sy, s.cam.sy, k) : H.sy, f = zoom / HALF, N = .05, F = 120, px = s.px
    const P = new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, -sy, (F + N) / (N - F), -1, 0, 0, 2 * F * N / (N - F), 0])
    const raw = eye.map((v, i) => v - at[i]), len = Math.hypot(...raw), z = raw.map((v) => v / len), fl = Math.hypot(z[2], z[0]), x = [z[2] / fl, 0, -z[0] / fl], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], dot = (q) => q[0] * eye[0] + q[1] * eye[1] + q[2] * eye[2]
    const V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x), -dot(y), -dot(z), 1])
    gl.viewport(0, 0, px, px); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, px + 2, px + 2); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(msh); off(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniformMatrix4fv(M('uP'), false, P); gl.uniformMatrix4fv(M('uV'), false, V); gl.uniform1f(M('uDay'), 0); gl.uniform1f(M('uSw'), 9); gl.uniform1f(M('uT'), s.time); gl.uniform1f(M('uMir'), 0); gl.uniform1f(M('uFd'), s.fade); gl.uniform1f(M('uPx'), px)
    const ss = (q) => q * q * (3 - 2 * q), part = (q, a, b) => ss(Math.max(0, Math.min(1, (q - a) / (b - a)))), got = part(s.intro, .3, 1)
    for (const [n, q] of s.from === s.to ? [[s.to, part(s.morph, .5, 1)]] : [[s.from, 1 - part(s.morph, 0, .45)], [s.to, part(s.morph, .5, 1)]]) {
      const w = W[n]; if (q * got < .005) continue
      gl.uniform1f(M('uGrow'), q * got); gl.uniform1f(M('uTop'), w.top); gl.uniform1f(M('uA'), FILL[n][2] * (s.dim ?? 1)); gl.uniform3fv(M('uC'), FILL[n][0]); gl.depthMask(true)
      gl.bindBuffer(gl.ARRAY_BUFFER, w.solid); attr(msh, 'aP', 3, 4, 0); attr(msh, 'aS', 1, 4, 3); gl.drawArrays(gl.TRIANGLES, 0, w.corners)
    }
    gl.useProgram(pts); off(); gl.depthMask(false)
    for (const [n, c] of [[s.from, 'A'], [s.to, 'B']]) { gl.bindBuffer(gl.ARRAY_BUFFER, W[n].b); attr(pts, 'a' + c, 3, STRIDE, 0); attr(pts, 'c' + c, 4, STRIDE, 3); attr(pts, 'g' + c, 4, STRIDE, 7) }
    gl.bindBuffer(gl.ARRAY_BUFFER, rnd); attr(pts, 'aR', 2, 2, 0)
    const S = s.snd, one = (n, v) => gl.uniform1f(U(n), v)
    gl.uniformMatrix4fv(U('uP'), false, P); gl.uniformMatrix4fv(U('uV'), false, V)
    one('uT', s.time); one('uM', s.morph); one('uI', s.intro); one('uPR', px / 310); one('uK', 310 * f / 2 * .07 * s.fine); one('uDay', 0); one('uOpen', s.open * (1 - .24 * S.on * (1 - Math.min(1, S.voice * 1.4)))); one('uTurn', 0); one('uDim', s.dim ?? 1); one('uNear', k ? .9 : len); one('uLvl', .35); one('uBk', 1); one('uWr', 1); one('uMir', 0); one('uMk', 0); one('uX', s.x); one('uFd', s.fade); one('uPx', px); one('uHo', 1 - S.lag); one('uS', S.voice); one('uOn', S.on); one('uCz', mix(s.from === 'md' ? -3.7 : 0, s.to === 'md' ? -3.7 : 0, e))
    gl.uniform4f(U('uGo'), 0, 0, 0, 0); gl.uniform1fv(U('uH'), S.hist); gl.uniform1fv(U('uB'), S.bands)
    gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE); gl.drawArrays(gl.POINTS, 0, Math.min(W[s.from].count, W[s.to].count)); gl.finish()
  }
  return { draw, gl, W }
}
