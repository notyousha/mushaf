// What every picture here is made of: the gold, the light on it, the ribbon, the dust, the glass front of a phone.
import * as THREE from 'three'

export const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src })

// The room the gold mirrors: dark, with long soft lamps.
export function room(R, scene) {
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x1a120a)
  const lamp = (x, y, z, w, h, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m)
  }
  lamp(0, 9, 3, 16, 4, '#fff1d0', 9); lamp(-9, 1, 4, 3, 12, '#ffd98a', 5); lamp(9, 2, 5, 2.5, 12, '#fff', 6)
  lamp(0, 0, 11, 9, 2, '#ffe7b5', 2.6); lamp(3, -9, 3, 14, 3, '#d9a050', 2.2); lamp(-4, 4, 9, 2, 5, '#fff6e0', 4)
  const p = new THREE.PMREMGenerator(R)
  scene.environment = p.fromScene(room, 0.03).texture
}
export const gold = new THREE.MeshPhysicalMaterial({ color: '#eabb6c', metalness: 1, roughness: 0.27, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide, envMapIntensity: 1.15 })
const edge = new THREE.MeshPhysicalMaterial({ color: '#ffe3a0', metalness: 1, roughness: 0.16, envMapIntensity: 1.7 })
/** `upto`: how much of it is drawn, 0 to 1; there it narrows to a round end. */
export function ribbon(path, { soft = 0, wide: full = 128, rolls = 9, n: all = 2600, upto = 1 } = {}) {
  const n = Math.max(40, Math.round(all * upto)), long = path.getLength()
  const m = 20, group = new THREE.Group()
  const pos = [], idx = [], rims = [[], []]
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * upto, k0 = upto < 1 ? Math.min(1, ((upto - s) * long) / (full * 3)) : 1, wide = Math.max(1, full * Math.sqrt(k0 * (2 - k0)))
    const c = path.getPointAt(s), t = soft ? path.getPointAt(Math.min(1, s + soft / long)).sub(path.getPointAt(Math.max(0, s - soft / long))).normalize() : path.getTangentAt(s)
    // Flat to the eye, rolling over as it goes.
    const side = new THREE.Vector3(-t.y, t.x, 0).normalize()
    const turn = 0.46 * Math.sin(s * Math.PI * rolls) + 0.26 * Math.sin(s * Math.PI * rolls * 0.44 + 1)
    side.applyAxisAngle(t, turn)
    const nor = new THREE.Vector3().crossVectors(t, side).normalize()
    for (let j = 0; j <= m; j++) {
      const k = (j / m) * 2 - 1
      const p = c.clone().addScaledVector(side, k * wide).addScaledVector(nor, wide * 0.125 * (1 - k * k))
      pos.push(p.x, p.y, p.z)
      if (j === 0) rims[0].push(p)
      if (j === m) rims[1].push(p)
      if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  const band = new THREE.Mesh(g, gold)
  band.castShadow = band.receiveShadow = true
  group.add(band)
  for (const r of rims) {
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r.filter((_, i) => i % 4 === 0)), n, full * 0.05, 10), edge)
    tube.castShadow = true
    group.add(tube)
  }
  return group
}
// Points of light about it, as on the app's own Home.
export function dust(path, px, n = 5200) {
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pos = [], col = [], size = []
  for (let i = 0; i < n; i++) {
    const c = path.getPointAt(rnd()), r = 60 + 520 * rnd() ** 2.2, a = rnd() * 6.283
    pos.push(c.x + r * Math.cos(a), c.y + r * Math.sin(a) * 0.8, c.z - 120 + 300 * (rnd() - 0.5))
    const b = 0.35 + 0.65 * rnd()
    col.push(1 * b, 0.86 * b, 0.56 * b); size.push(rnd() < 0.05 ? 13 : 3 + 4 * rnd())
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1))
  return new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { px: { value: px } },
    vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float px;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*px;}',
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.2,d);gl_FragColor=vec4(c*a,a*.75);}',
  }))
}

export const rounded = (w, h, r) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y).lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return s
}
export const flat = (w, h, r) => {
  const g = new THREE.ShapeGeometry(rounded(w, h, r), 40), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5)
  return g
}
export const titan = new THREE.MeshPhysicalMaterial({ color: '#8d8478', metalness: 1, roughness: 0.32, envMapIntensity: 1.1 })
export const black = new THREE.MeshPhysicalMaterial({ color: '#050505', metalness: 0.2, roughness: 0.25 })
/** The same room at the top as Android fills it: the time to the left, a round camera, signal and battery to the right. */
export function androidBar(x, dark) {
  x.fillStyle = dark ? '#fff' : '#1b1b1b'; x.font = '600 46px Fig'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('10:00', 96, 92)
  x.beginPath(); x.moveTo(1094, 110); x.lineTo(1094, 72); x.lineTo(1056, 110); x.fill()
  x.beginPath(); x.moveTo(1136, 112); x.arc(1136, 112, 42, -Math.PI * 0.74, -Math.PI * 0.26); x.fill()
  x.beginPath(); x.roundRect(1188, 74, 24, 38, 6); x.roundRect(1194, 68, 12, 8, 2); x.fill()
  x.fillStyle = '#000'; x.beginPath(); x.arc(660, 86, 36, 0, 7); x.fill()
  x.fillStyle = '#10141f'; x.beginPath(); x.arc(660, 86, 17, 0, 7); x.fill()
}
export function clockBar(x, dark) {
  // The phone's own bar, over the room the app leaves for it.
  x.fillStyle = dark ? '#fff' : '#111'; x.font = '600 51px Fig'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('9:41', 218, 102)
  ;[14, 21, 28, 36].forEach((h, i) => { x.beginPath(); x.roundRect(1010 + i * 15, 119 - h, 10, h, 3); x.fill() })
  x.lineWidth = 8; x.strokeStyle = x.fillStyle; x.lineCap = 'butt'
  ;[13, 25, 37].forEach((r) => { x.beginPath(); x.arc(1112, 121, r - 4, -Math.PI * 0.75, -Math.PI * 0.25); x.stroke() })
  x.globalAlpha = 0.45; x.lineWidth = 3; x.beginPath(); x.roundRect(1160, 83, 72, 37, 11); x.stroke(); x.globalAlpha = 1
  x.beginPath(); x.roundRect(1165, 88, 62, 27, 7); x.fill()
  x.fillStyle = '#000'; x.beginPath(); x.roundRect(472, 42, 376, 111, 56); x.fill()
}
