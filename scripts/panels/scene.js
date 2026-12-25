// One scene, eight pictures wide, cut into the pictures of a store page: the ribbon runs through all of them.
import * as THREE from 'three'
const q = new URLSearchParams(location.search)
const LANG = q.get('lang') ?? 'en', PLAY = q.has('play'), AR = LANG === 'ar'
const W = 1320, H = PLAY ? 2346 : 2868, N = 8, FULL = W * N
document.documentElement.dir = AR ? 'rtl' : 'ltr'
document.documentElement.classList.toggle('play', PLAY)

// [headline, with the word under glass in brackets; the line beneath]
const WORDS = {
  en: [
    ['[Read.] Recite.|Remember.', 'The Quran, with everything you need around it'],
    ['Every [page,]|as printed', 'All 604 pages of the King Fahd mushaf, online and offline'],
    ['It [follows]|your voice', 'Recite aloud and the page keeps your place. Beta'],
    ['Mend each|[mistake]', 'It stays on your list until you read it rightly. Beta'],
    ['[Makkah,]|prayer by prayer', 'Hear the prayers after they are posted, or watch live'],
    ['[Madinah,]|year after year', 'Taraweeh from both mosques, back to the 1410s AH'],
    ['The voices|you [love]', '44 reciters and 73 recordings, to stream or to keep'],
    ['Free. For|[everyone.]', 'No adverts and no account'],
  ],
  ar: [
    ['[اقرأ.] اتلُ.|احفظ.', 'القرآن الكريم وكل ما تحتاجه معه'],
    ['كل [صفحة]|كما طُبعت', 'صفحات مصحف الملك فهد كلها، بالإنترنت وبدونه'],
    ['[يتبع]|صوتك', 'اتلُ بصوتك فتحفظ الصفحة موضعك. تجريبي'],
    ['صحّح كل|[خطأ]', 'يبقى في قائمتك حتى تقرأه صحيحًا. تجريبي'],
    ['[مكة]|صلاةً بصلاة', 'استمع إلى الصلوات بعد نشرها أو شاهد البث المباشر'],
    ['[المدينة]|عامًا بعد عام', 'تراويح المسجدين منذ العقد الثاني بعد ١٤٠٠هـ'],
    ['أصوات|[تحبها]', '٤٤ قارئًا و٧٣ تسجيلًا، للاستماع أو الحفظ'],
    ['مجاني|[للجميع]', 'بلا إعلانات ولا حساب'],
  ],
}[LANG]
// Panel, across and down in it (0 to 1), size: chips of glass.
const CHIPS = {
  en: [[7, 0.29, 0.86, 'Tajweed colours'], [7, 0.73, 0.80, 'Tafsir'], [7, 0.70, 0.92, 'Word by word']],
  ar: [[7, 0.29, 0.86, 'ألوان التجويد'], [7, 0.73, 0.80, 'التفسير'], [7, 0.70, 0.92, 'كلمة كلمة']],
}[LANG]
// Empty lenses that lie across the cut between two pictures: panels, down, size.
const LENSES = [[1.0, 0.79, 300, 300], [3.0, 0.905, 420, 190], [6.0, 0.83, 330, 330]]

// Colour along the way, top and foot.
const SKY = [
  [0.0, '#4a3512', '#080603'], [0.5, '#8a6424', '#120c05'], [1.5, '#b98a3a', '#2a1a08'], [2.5, '#5b6fd6', '#10143a'],
  [3.5, '#8a5a86', '#1c0f26'], [4.5, '#c08a34', '#160e05'], [5.5, '#2f9a72', '#052019'], [6.5, '#3f73dd', '#081538'], [7.5, '#c79a45', '#140d04'], [8, '#7d5a20', '#080603'],
].map(([x, a, b]) => [x, new THREE.Color(a), new THREE.Color(b)])
const sky = (u) => {
  let i = 0
  while (i < SKY.length - 2 && u > SKY[i + 1][0]) i++
  const [a, b] = [SKY[i], SKY[i + 1]], k = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))), s = k * k * (3 - 2 * k)
  return [a[1].clone().lerp(b[1], s), a[2].clone().lerp(b[2], s)]
}

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src })
const at = (u, v, z = 0) => new THREE.Vector3(u * W, H - v * 2868 * (PLAY ? 0.86 : 1), z)

const R = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), alpha: true, antialias: true, preserveDrawingBuffer: true })
R.setPixelRatio(Number(q.get('ss') ?? 2))
R.setSize(W, H, false)
R.shadowMap.enabled = true
R.shadowMap.type = THREE.PCFSoftShadowMap
R.toneMapping = THREE.ACESFilmicToneMapping
R.toneMappingExposure = 1.05
const scene = new THREE.Scene()
const FAR = 30000
const cam = new THREE.PerspectiveCamera((2 * Math.atan(H / 2 / FAR) * 180) / Math.PI, FULL / H, 1000, 60000)
cam.position.set(FULL / 2, H / 2, FAR)
cam.lookAt(FULL / 2, H / 2, 0)

// The room the gold mirrors: dark, with long soft lamps.
{
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x1a120a)
  const lamp = (x, y, z, w, h, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m)
  }
  lamp(0, 9, 3, 16, 4, '#fff1d0', 9); lamp(-9, 1, 4, 3, 12, '#ffd98a', 5); lamp(9, 2, 5, 2.5, 12, '#fff', 6)
  lamp(0, 0, 11, 9, 2, '#ffe7b5', 2.6); lamp(3, -9, 3, 14, 3, '#a8661c', 3); lamp(-4, 4, 9, 2, 5, '#fff6e0', 4)
  const p = new THREE.PMREMGenerator(R)
  scene.environment = p.fromScene(room, 0.03).texture
}
const sun = new THREE.DirectionalLight('#fff3dc', 2.2)
sun.castShadow = true
sun.shadow.mapSize.set(4096, 4096)
sun.shadow.radius = 9
sun.shadow.bias = -0.0008
Object.assign(sun.shadow.camera, { left: -2100, right: 2100, top: 2300, bottom: -2300, near: 100, far: 9000 })
scene.add(sun, sun.target)

const wall = new THREE.Mesh(new THREE.PlaneGeometry(FULL * 1.3, H * 1.6), new THREE.ShadowMaterial({ opacity: 0.5 }))
wall.position.set(FULL / 2, H / 2, -900)
wall.receiveShadow = true
scene.add(wall)

// ---- the ribbon
const path = new THREE.CatmullRomCurve3([
  [0.42, 0.52, -260], [0.1, 0.62, -160], [0.22, 0.79, 120], [0.62, 0.865, 220], [0.98, 0.76, 60], [1.16, 0.52, -380], [1.5, 0.37, -620], [1.93, 0.40, -560],
  [2.13, 0.57, -420], [2.25, 0.80, -420], [2.62, 0.90, -500], [2.98, 0.76, -420], [3.12, 0.50, -500], [3.5, 0.36, -620], [3.88, 0.46, -400], [4.03, 0.70, -60],
  [4.14, 0.90, -200], [4.55, 0.80, -640], [4.86, 0.50, -660], [5.02, 0.36, -640], [5.3, 0.40, -640], [5.8, 0.52, -560], [6.0, 0.72, -160], [6.2, 0.90, 330],
  [6.62, 0.905, 420], [6.98, 0.74, 200], [7.12, 0.50, -420], [7.45, 0.36, -620], [7.88, 0.44, -520], [8.12, 0.66, -300],
].map(([u, v, z]) => at(u, v, z)), false, 'centripetal')
const gold = new THREE.MeshPhysicalMaterial({ color: '#e2ad55', metalness: 1, roughness: 0.27, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide, envMapIntensity: 1.15 })
const edge = new THREE.MeshPhysicalMaterial({ color: '#ffe3a0', metalness: 1, roughness: 0.16, envMapIntensity: 1.7 })
{
  const n = 2600, m = 20, wide = 128
  const pos = [], idx = [], rims = [[], []]
  for (let i = 0; i <= n; i++) {
    const s = i / n, c = path.getPointAt(s), t = path.getTangentAt(s)
    // Flat to the eye, rolling over as it goes.
    const side = new THREE.Vector3(-t.y, t.x, 0).normalize()
    const turn = 0.62 * Math.sin(s * Math.PI * 11.5) + 0.42 * Math.sin(s * Math.PI * 5 + 1)
    side.applyAxisAngle(t, turn)
    const nor = new THREE.Vector3().crossVectors(t, side).normalize()
    for (let j = 0; j <= m; j++) {
      const k = (j / m) * 2 - 1
      const p = c.clone().addScaledVector(side, k * wide).addScaledVector(nor, 16 * (1 - k * k))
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
  scene.add(band)
  for (const r of rims) {
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r.filter((_, i) => i % 4 === 0)), 2600, 6.5, 10), edge)
    tube.castShadow = true
    scene.add(tube)
  }
}
// Points of light about it, as on the app's own Home.
{
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pos = [], col = [], size = []
  for (let i = 0; i < 5200; i++) {
    const c = path.getPointAt(rnd()), r = 60 + 520 * rnd() ** 2.2, a = rnd() * 6.283
    pos.push(c.x + r * Math.cos(a), c.y + r * Math.sin(a) * 0.8, c.z - 120 + 300 * (rnd() - 0.5))
    const b = 0.35 + 0.65 * rnd()
    col.push(1 * b, 0.86 * b, 0.56 * b); size.push(rnd() < 0.05 ? 13 : 3 + 4 * rnd())
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1))
  scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: R.getPixelRatio() } },
    vertexShader: 'attribute float size;attribute vec3 color;varying vec3 c;uniform float px;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*px;}',
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.2,d);gl_FragColor=vec4(c*a,a*.75);}',
  })))
}

// ---- phones
const rounded = (w, h, r) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y).lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return s
}
const flat = (w, h, r) => {
  const g = new THREE.ShapeGeometry(rounded(w, h, r), 40), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5)
  return g
}
const titan = new THREE.MeshPhysicalMaterial({ color: '#8d8478', metalness: 1, roughness: 0.32, envMapIntensity: 1.1 })
const black = new THREE.MeshPhysicalMaterial({ color: '#050505', metalness: 0.2, roughness: 0.25 })
async function phone(name, u, v, z, w, [rx, ry, rz], dark) {
  const img = await load(`/raw/${LANG}/raw-${name}.png`).catch(() => (console.error('MISSING SCREEN', name), load(`/raw/${LANG}/raw-makkah.png`)))
  const c = document.createElement('canvas'); c.width = 1320; c.height = 2868
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, 1320, 2868)
  // The phone's own bar, over the room the app leaves for it.
  x.fillStyle = dark ? '#fff' : '#111'; x.font = '600 51px Fig'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('9:41', 218, 102)
  ;[14, 21, 28, 36].forEach((h, i) => { x.beginPath(); x.roundRect(1010 + i * 15, 119 - h, 10, h, 3); x.fill() })
  x.lineWidth = 8; x.strokeStyle = x.fillStyle; x.lineCap = 'butt'
  ;[13, 25, 37].forEach((r) => { x.beginPath(); x.arc(1112, 121, r - 4, -Math.PI * 0.75, -Math.PI * 0.25); x.stroke() })
  x.globalAlpha = 0.45; x.lineWidth = 3; x.beginPath(); x.roundRect(1160, 83, 72, 37, 11); x.stroke(); x.globalAlpha = 1
  x.beginPath(); x.roundRect(1165, 88, 62, 27, 7); x.fill()
  x.fillStyle = '#000'; x.beginPath(); x.roundRect(472, 42, 376, 111, 56); x.fill()
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; tex.generateMipmaps = true
  const h = (w * 2868) / 1320, r = w * 0.142, g = new THREE.Group()
  const bodyG = new THREE.ExtrudeGeometry(rounded(w + 34, h + 34, r + 17), { depth: 62, bevelEnabled: true, bevelSize: 12, bevelThickness: 12, bevelSegments: 8, curveSegments: 40 })
  bodyG.translate(0, 0, -76)
  const body = new THREE.Mesh(bodyG, titan); body.castShadow = body.receiveShadow = true
  const rim = new THREE.Mesh(flat(w + 36, h + 36, r + 18), black); rim.position.z = 0
  const screen = new THREE.Mesh(flat(w, h, r), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.z = 1.5
  const shade = new THREE.Mesh(flat(w, h, r), new THREE.ShadowMaterial({ opacity: 0.42 })); shade.position.z = 3; shade.receiveShadow = true
  g.add(body, rim, screen, shade)
  for (const [yy, l, s] of [[0.30, 120, -1], [0.20, 190, -1], [0.11, 190, -1], [0.19, 300, 1]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, l * w / 900, 30), titan); b.position.set(s * (w / 2 + 32), h * yy, -45); g.add(b)
  }
  g.rotation.set(rx, ry, rz)
  g.position.copy(at(u, v, z))
  scene.add(g)
}

// ---- the mark, just as it is
async function mark(u, v, w) {
  const tex = new THREE.Texture(await load('mark.webp')); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; tex.anisotropy = 16
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 1167) / 1600), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, toneMapped: false }))
  m.position.copy(at(u, v, 420)); scene.add(m)
}

document.getElementById('tx').innerHTML = WORDS.map(([h, p], i) => `<div class="t" data-u="${i}"><h1>${h.replace(/\[(.+?)\]/, '<span data-lens>$1</span>').replace('|', '<br>')}</h1><p>${p}</p></div>`).join('')
document.getElementById('ch').innerHTML = CHIPS.map(([p, x, y, t]) => `<div class="c" data-u="${p + x}" data-v="${y}">${t}</div>`).join('')

await document.fonts.load('700 100px Fig'); await document.fonts.load('600 100px Fig'); await document.fonts.load('700 100px Cai', 'مكة')
await Promise.all([
  mark(0.5, 0.505, 1010),
  phone('page', 1.62, 0.80, 0, 860, [-0.05, -0.30, 0.055], false),
  phone('recite', 2.52, 0.79, 60, 900, [-0.04, 0.24, -0.04], false),
  phone('mistakes', 3.60, 0.81, 0, 860, [-0.05, -0.30, 0.06], false),
  phone('makkah', 4.56, 0.78, 40, 900, [-0.03, 0.22, -0.03], true),
  phone('madinah', 5.13, 0.93, -420, 760, [-0.05, -0.36, 0.10], true),
  phone('rings', 5.62, 0.79, 80, 860, [-0.04, -0.20, 0.03], true),
  phone('reciters', 6.27, 0.86, -300, 760, [-0.05, 0.34, -0.09], true),
  phone('player', 6.66, 0.79, 80, 860, [-0.04, -0.24, 0.05], true),
  phone('page-dark', 7.5, 0.80, 0, 880, [-0.05, 0.0, 0], true),
])

window.panel = (i) => {
  cam.setViewOffset(FULL, H, i * W, 0, W, H)
  const cx = (i + 0.5) * W
  sun.target.position.set(cx, H / 2, 0); sun.position.set(cx - 1100, H / 2 + 2300, 3600)
  // The sky of this picture.
  const b = document.getElementById('bg'); b.width = W; b.height = H
  const x = b.getContext('2d'), im = x.createImageData(W, H)
  let s = 99 + i
  for (let c = 0; c < W; c++) {
    const [a, z] = sky(i + c / W)
    for (let r = 0; r < H; r++) {
      const k = (r / H) ** 0.85, o = (r * W + c) * 4
      s = (s * 16807) % 2147483647
      const d = (s / 2147483647 - 0.5) * 2.2 // no bands
      for (let n = 0; n < 3; n++) {
        const p = a.toArray()[n], f = z.toArray()[n], l = p + (f - p) * k
        im.data[o + n] = 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) + d
      }
      im.data[o + 3] = 255
    }
  }
  x.putImageData(im, 0, 0)
  // Light behind what stands in it.
  const g = x.createRadialGradient(W / 2, H * 0.52, 0, W / 2, H * 0.52, W * 0.5)
  g.addColorStop(0, 'rgba(255,240,205,.20)'); g.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H)
  R.render(scene, cam)
  const lens = []
  document.querySelectorAll('.t').forEach((t) => { t.style.left = `${(t.dataset.u - i) * W}px` })
  document.querySelectorAll('.t [data-lens]').forEach((e) => {
    const r = e.getBoundingClientRect(), h1 = parseFloat(getComputedStyle(e).fontSize)
    if (r.right > 0 && r.left < W) lens.push({ x: r.left - h1 * 0.33, y: r.top + (r.height - h1 * 1.12) / 2, w: r.width + h1 * 0.66, h: h1 * 1.12, k: 'word' })
  })
  document.querySelectorAll('.c').forEach((e) => {
    e.style.cssText = `height:128px;padding:0 58px`
    const r = e.getBoundingClientRect(), l = (e.dataset.u - i) * W - r.width / 2, t = e.dataset.v * H - 64
    e.style.left = `${l}px`; e.style.top = `${t}px`; e.style.right = 'auto'
    if (l + r.width > -200 && l < W + 200) lens.push({ x: l, y: t, w: r.width, h: 128, k: 'chip' })
  })
  for (const [u, v, w, h] of LENSES) { const l = (u - i) * W - w / 2; if (l + w > -60 && l < W + 60) lens.push({ x: l, y: v * H - h / 2, w, h, k: 'orb' }) }
  return lens
}
window.ready = true
