// ---------- renderer + recitation-reactive light ----------
const { A, B, N } = buildScene()
const VS = `precision highp float;
attribute vec3 aA, aB; attribute vec4 aCA, aCB, aR, aX;
uniform mat4 uPV; uniform float uT, uM, uI, uPR, uK, uLvl, uBeat, uPlay, uOpen;
varying vec4 vC;
float ez(float t){ return t < .5 ? 4.*t*t*t : 1. - pow(-2.*t + 2., 3.) / 2.; }
bool is(float g, float k){ return abs(g - k) < .5; }
void main(){
  float d = aR.x, gA = aR.z, gB = aR.w;
  vec3 a = aA;
  if (is(gA, 2.)) { float r = uT * aX.x, c = cos(r), s = sin(r); a = vec3(c*a.x + s*a.z, a.y, -s*a.x + c*a.z); }
  if (is(gA, 7.)) a.y = 13. + mod(aA.y - 13. + uT * (1.6 + fract(d*17.) * 2.2), 36.);
  vec3 b = aB;
  if (is(gB, 5.)) { vec3 c = vec3(aX.z, 14., aX.w); vec3 o = aB - c; float r = length(o.xz); b = c + mix(vec3(o.x*.05, -r*.82, o.z*.05), o, uOpen); }
  if (is(gB, 7.)) b.y = 30. + mod(aB.y - 30. + uT * (1.4 + fract(d*17.) * 2.), 32.);
  float e = ez(clamp((uM - d * .38) / .62, 0., 1.));
  vec3 p = mix(a, b, e);
  p += normalize(vec3(sin(d*91.7), .55 + fract(d*13.1), cos(d*57.3))) * sin(3.14159*e) * (5. + 14. * fract(d*7.7));
  float fl = ((is(gA,2.) || is(gA,3.)) ? 1. - e : 0.) + ((is(gB,4.) || is(gB,6.)) ? e : 0.);
  float rr = length(p.xz);
  float wave = exp(-pow((rr - 6. - uBeat * 20.) / 3.2, 2.)) * exp(-uBeat * .7) * uPlay;
  float calm = (sin(rr * .32 - uT * 1.7) * .5 + .5) * uLvl * uPlay;
  p.y += (wave * 1.1 + calm * .35) * fl;
  bool du = gA < .5 && gB < .5;
  if (du) p += vec3(sin(uT*.13 + d*40.), sin(uT*.11 + d*20.) * .6, cos(uT*.12 + d*30.)) * 4.;
  float i = ez(clamp((uI - d * .45) / .55, 0., 1.));
  p = mix(vec3(sin(d*123.4) * 150., 30. + fract(d*45.6) * 90., cos(d*77.7) * 150.), p, i);
  vec4 c = mix(aCA, aCB, e);
  float bright = 1. + (wave * 1.8 + calm * .7) * fl;
  float gold = smoothstep(.3, .45, c.r - c.b);
  bright += gold * uPlay * (.25 + uLvl * 1.3) * (sin(p.x*.6 + p.z*.6 + p.y*.45 - uT*2.6) * .5 + .5);
  float al = c.a;
  float noor = (is(gA,7.) ? 1. - e : 0.) + (is(gB,7.) ? e : 0.);
  if (noor > .5) { float h = is(gA,7.) ? (p.y - 13.) / 36. : (p.y - 30.) / 32.; al *= uPlay * (.25 + uLvl * 1.6) * smoothstep(0., .1, h) * (1. - h); }
  if (du) al *= .6 + .4 * sin(uT*1.3 + d*60.);
  vec4 w = uPV * vec4(p, 1.);
  gl_Position = w;
  gl_PointSize = clamp((.6 + aR.y * .8) * uPR * uK / w.w, 1., 9. * uPR);
  vC = vec4(c.rgb * bright, al * i);
}`
const FS = `precision mediump float; varying vec4 vC;
void main(){ vec2 q = gl_PointCoord - .5; float a = (exp(-dot(q,q)*12.8) - .04) * vC.a; if (a <= 0.) discard; gl_FragColor = vec4(vC.rgb * a, a); }`

const cv = document.getElementById('cv')
const gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true })
let morph = 0, target = 0, intro = reduce ? 1 : 0, open = 0, lvl = 0, beat = 9, play = 0
let audio = null, actx = null, analyser = null, buf = null, avg = 0.02, sinceBeat = 9
const CLIPS = { mk: '__MK__', md: '__MD__' }
async function blobUrl(data) { return URL.createObjectURL(await (await fetch(data)).blob()) }
const urls = {}
async function togglePlay() {
  const btn = document.getElementById('play')
  if (audio && !audio.paused) { audio.pause(); return }
  if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); analyser = actx.createAnalyser(); analyser.fftSize = 1024; buf = new Float32Array(analyser.fftSize) }
  if (actx.state === 'suspended') await actx.resume()
  if (!audio || audio.dataset.city !== city) {
    if (audio) audio.pause()
    urls[city] = urls[city] || (await blobUrl(CLIPS[city]))
    audio = new Audio(urls[city]); audio.dataset.city = city
    actx.createMediaElementSource(audio).connect(analyser); analyser.connect(actx.destination)
    audio.addEventListener('play', () => app.classList.add('playing')); audio.addEventListener('pause', () => app.classList.remove('playing')); audio.addEventListener('ended', () => app.classList.remove('playing'))
  }
  try { await audio.play() } catch (e) { btn.querySelector('small').textContent = 'Could not play: ' + e.message }
}
document.getElementById('play').onclick = togglePlay

if (gl) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o }
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr)
  app.dataset.gl = gl.getProgramParameter(pr, gl.LINK_STATUS) ? 'ok' : 'fail'
  const R = A.map(() => Math.random())
  const binds = []
  const attr = (name, size, f) => { const data = new Float32Array(N * size); for (let k = 0; k < N; k++) { const v = f(k); for (let j = 0; j < size; j++) data[k * size + j] = v[j] }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, name); binds.push(() => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0) }); binds[binds.length - 1]() }
  attr('aA', 3, (k) => A[k].slice(0, 3)); attr('aB', 3, (k) => B[k].slice(0, 3))
  attr('aCA', 4, (k) => A[k].slice(3, 7)); attr('aCB', 4, (k) => B[k].slice(3, 7))
  attr('aR', 4, (k) => [R[k], (R[k] * 7.31) % 1, A[k][7], B[k][7]])
  attr('aX', 4, (k) => [A[k][8], 0, B[k][8], B[k][9]])

  // Solid bodies under the dots, so the Kaaba's cloth and the Green Dome are not see-through: they fill the
  // depth buffer, and dots behind them are hidden.
  const MVS = `precision highp float; attribute vec3 aP; attribute vec3 aN; uniform mat4 uPV; varying float vL;
  void main(){ vL = .55 + .45 * max(0., dot(normalize(aN), normalize(vec3(.5, .7, .6)))); gl_Position = uPV * vec4(aP, 1.); }`
  const MFS = `precision mediump float; varying float vL; uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(uCol * vL * uA, uA); }`
  const mp = gl.createProgram(); gl.attachShader(mp, sh(gl.VERTEX_SHADER, MVS)); gl.attachShader(mp, sh(gl.FRAGMENT_SHADER, MFS)); gl.linkProgram(mp)
  const MU = { uPV: gl.getUniformLocation(mp, 'uPV'), uCol: gl.getUniformLocation(mp, 'uCol'), uA: gl.getUniformLocation(mp, 'uA') }
  const box = (w, h, d) => { const v = [], q = (a, b, c, e, n) => v.push(...a, ...n, ...b, ...n, ...c, ...n, ...a, ...n, ...c, ...n, ...e, ...n)
    q([-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d], [0, 0, 1]); q([w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d], [0, 0, -1])
    q([w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d], [1, 0, 0]); q([-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d], [-1, 0, 0])
    q([-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d], [0, 1, 0]); return v }
  const lathe = (prof, seg = 48) => { const v = []; for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * 6.2832, a1 = ((k + 1) / seg) * 6.2832, [r0, y0] = prof[i], [r1, y1] = prof[i + 1]
      const P = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r], N = (a) => [Math.cos(a), 0.4, Math.sin(a)]
      v.push(...P(r0, y0, a0), ...N(a0), ...P(r1, y1, a0), ...N(a0), ...P(r1, y1, a1), ...N(a1), ...P(r0, y0, a0), ...N(a0), ...P(r1, y1, a1), ...N(a1), ...P(r0, y0, a1), ...N(a1)) }
    return v }
  const DR = 7.2, RY = 13, D0 = RY + 7, RHO = DR * 1.8, THM = Math.acos((RHO - DR) / RHO)
  const domeProf = [[DR + 0.3, RY], [DR, RY + 0.01], [DR, D0]]
  for (let i = 1; i <= 24; i++) { const th = (i / 24) * THM; domeProf.push([Math.max(0.001, DR - RHO + RHO * Math.cos(th)), D0 + RHO * Math.sin(th)]) }
  const mkBuf = (v) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b, n: v.length / 6 } }
  const meshes = [
    { ...mkBuf(box(11.03 / 2, 13.1, 12.86 / 2)), col: [0.035, 0.034, 0.036], scene: 0 },
    { ...mkBuf(lathe(domeProf)), col: [0.05, 0.16, 0.08], scene: 1 },
    { ...mkBuf(box(9, 2, 9).map((x, i) => (i % 6 === 1 ? x + 13 : x))), col: [0.05, 0.12, 0.07], scene: 1 },
  ]
  const drawMeshes = (pv, m, intro) => {
    gl.useProgram(mp); gl.uniformMatrix4fv(MU.uPV, false, pv)
    const aP = gl.getAttribLocation(mp, 'aP'), aN = gl.getAttribLocation(mp, 'aN')
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 2)
    for (const me of meshes) {
      const vis = me.scene === 0 ? Math.max(0, 1 - m * 3) : Math.max(0, (m - 0.66) * 3), a = vis * intro
      if (a < 0.02) continue
      gl.depthMask(a > 0.5); gl.uniform3fv(MU.uCol, me.col); gl.uniform1f(MU.uA, a)
      gl.bindBuffer(gl.ARRAY_BUFFER, me.b); gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 24, 0)
      gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.TRIANGLES, 0, me.n)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disableVertexAttribArray(aN)
    gl.useProgram(pr); gl.depthMask(false)
  }
  const U = Object.fromEntries(['uPV', 'uT', 'uM', 'uI', 'uPR', 'uK', 'uLvl', 'uBeat', 'uPlay', 'uOpen'].map((n) => [n, gl.getUniformLocation(pr, n)]))
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
  const persp = (f, a, n, fr) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, (2 * fr * n) / (n - fr), 0] }
  const look = (e, c) => { let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; const zl = Math.hypot(...z); z = z.map((v) => v / zl)
    let x = [z[2], 0, -z[0]]; const xl = Math.hypot(...x); x = x.map((v) => v / xl); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1] }
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o }
  const lerp = (a, b, t) => a + (b - a) * t
  let last = performance.now(), time = window.__T || 0, raf = 0
  const frame = (now) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!reduce) time += dt
    morph += (target - morph) * (reduce ? 1 : Math.min(1, dt / 0.5)); if (Math.abs(target - morph) < 0.002) morph = target
    if (intro < 1) intro = Math.min(1, intro + dt / 2.8)
    const playing = audio && !audio.paused ? 1 : 0
    play += (playing - play) * Math.min(1, dt * 1.5)
    open += ((window.__OPEN ?? playing) - open) * Math.min(1, dt / 2.2)
    if (analyser && playing) { analyser.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const rms = Math.sqrt(s / buf.length)
      lvl += (Math.min(1, rms * 6) - lvl) * Math.min(1, dt * 8); avg += (rms - avg) * Math.min(1, dt * 0.8); sinceBeat += dt
      if (rms > avg * 1.45 && rms > 0.03 && sinceBeat > 0.45) { beat = 0; sinceBeat = 0 } } else lvl += (0 - lvl) * Math.min(1, dt * 3)
    beat += dt
    const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const m = morph, close = 1 - 0.14 * play
    const yaw = lerp(0.45, 0.12, m) + (reduce ? 0 : 0.32 * Math.sin(time * 0.045)), pitch = lerp(0.36, 0.5, m), dist = lerp(82, 112, m) * close
    const tgt = [lerp(0, -10, m), lerp(9, 10, m), lerp(0, 18, m)]
    const eye = [tgt[0] + Math.sin(yaw) * Math.cos(pitch) * dist, tgt[1] + Math.sin(pitch) * dist, tgt[2] + Math.cos(yaw) * Math.cos(pitch) * dist]
    const PV = new Float32Array(mul(persp((42 * Math.PI) / 180, w / h, 1, 900), look(eye, tgt)))
    drawMeshes(PV, morph, intro); for (const f of binds) f()
    gl.uniformMatrix4fv(U.uPV, false, PV)
    gl.uniform1f(U.uT, time); gl.uniform1f(U.uM, morph); gl.uniform1f(U.uI, intro); gl.uniform1f(U.uPR, dpr); gl.uniform1f(U.uK, 190)
    gl.uniform1f(U.uLvl, window.__LVL ?? lvl); gl.uniform1f(U.uBeat, window.__BEAT ?? beat); gl.uniform1f(U.uPlay, window.__PLAY ?? play); gl.uniform1f(U.uOpen, open)
    gl.drawArrays(gl.POINTS, 0, N)
  }
  window.__frame = frame
  raf = requestAnimationFrame(frame)
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame) } })
}
