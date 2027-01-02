// One scene, eight pictures wide, cut into the pictures of a store page: the ribbon runs through all of them.
import * as THREE from 'three'
import { ALL, forApple } from './words.js'
import { androidBar, black, dust, flat, island, load, ribbon, room, rounded, titan } from './parts.js'
const q = new URLSearchParams(location.search)
const LANG = q.get('lang') ?? 'en', PLAY = q.has('play'), AR = LANG !== 'en', ONLY = LANG === 'ar' // right to left; Arabic alone, without meanings
document.documentElement.lang = LANG
document.documentElement.dir = AR ? 'rtl' : 'ltr'
document.documentElement.classList.toggle('play', PLAY)

// Google Play takes eight, Apple ten.
const ORDER = ONLY ? ['mark', 'khutbah', 'dua', 'fath', 'who', 'player', 'madinah', ...(PLAY ? ['day'] : ['page', 'day', 'archive'])] : PLAY ? ['mark', 'khutbah', 'dua', 'fath', 'who', 'translation', 'madinah', 'day'] : ['mark', 'khutbah', 'dua', 'fath', 'who', 'translation', 'madinah', 'page', 'day', 'archive']
if (PLAY) ORDER.length = 8
const WORDS = ORDER.map((k) => (PLAY ? ALL[k][LANG] : forApple(ALL[k][LANG])))
const W = 1320, H = PLAY ? 2347 : 2868, N = ORDER.length, FULL = W * N
window.pictures = ORDER
// Colour along the way, top and foot.
const SKY = [[-0.4, ['#2c1f0a', '#060402']], ...ORDER.map((k, i) => [i + 0.5, ALL[k].sky]), [N + 0.4, ['#2c1f0a', '#060402']]].map(([x, [a, b]]) => [x, new THREE.Color(a), new THREE.Color(b)])
const sky = (u) => {
  let i = 0
  while (i < SKY.length - 2 && u > SKY[i + 1][0]) i++
  const [a, b] = [SKY[i], SKY[i + 1]], k = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))), s = k * k * (3 - 2 * k)
  return [a[1].clone().lerp(b[1], s), a[2].clone().lerp(b[2], s)]
}

// The colours lean, so that no picture is a stripe.
const LUT = Array.from({ length: (N + 1) * 400 }, (_, n) => sky(AR ? N - (n / 400 - 0.4) : n / 400 - 0.4).map((c) => c.toArray()))

// Arabic runs from right to left, and so does its row of pictures in a store: the first stands at the right.
const across = (u) => (AR ? N - u : u)
const at = (u, v, z = 0) => new THREE.Vector3(across(u) * W, H - v * 2868 * (PLAY ? 0.86 : 1), z)

const R = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), alpha: true, antialias: true, preserveDrawingBuffer: true })
R.setPixelRatio(PLAY ? 3 : 2)
R.setSize(W, H, false)
R.shadowMap.enabled = true
R.shadowMap.type = THREE.VSMShadowMap
R.toneMapping = THREE.ACESFilmicToneMapping
R.toneMappingExposure = 1.05
const scene = new THREE.Scene()
const FAR = 30000
const cam = new THREE.PerspectiveCamera((2 * Math.atan(H / 2 / FAR) * 180) / Math.PI, FULL / H, 1000, 60000)
cam.position.set(FULL / 2, H / 2, FAR)
cam.lookAt(FULL / 2, H / 2, 0)

room(R, scene)
const sun = new THREE.DirectionalLight('#fff3dc', 2.2)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.radius = 26
sun.shadow.blurSamples = 25
sun.shadow.bias = -0.0006
Object.assign(sun.shadow.camera, { left: -2100, right: 2100, top: 2300, bottom: -2300, near: 100, far: 9000 })
scene.add(sun, sun.target)

const wall = new THREE.Mesh(new THREE.PlaneGeometry(FULL * 1.3, H * 1.6), new THREE.ShadowMaterial({ opacity: 0.42 }))
wall.position.set(FULL / 2, H / 2, -900)
wall.receiveShadow = true
scene.add(wall)

// ---- the ribbon
const path = new THREE.CatmullRomCurve3([
  [0.50, 0.50, -200], [0.17, 0.545, -120], [0.055, 0.70, 60], [0.14, 0.87, 160], [0.44, 0.945, 220], [0.78, 0.91, 200], [1.0, 0.77, 60], [1.13, 0.56, -380], [1.30, 0.435, -560], [1.56, 0.385, -640], [1.84, 0.43, -600],
  [2.06, 0.58, -520], [2.24, 0.82, -480], [2.62, 0.90, -560], [2.97, 0.78, -200], [3.08, 0.58, -480], [3.25, 0.44, -600], [3.52, 0.385, -660], [3.79, 0.44, -600], [3.93, 0.56, -420], [4.02, 0.72, -60],
  [4.14, 0.91, -260], [4.55, 0.80, -660], [4.86, 0.55, -720], [5.10, 0.42, -760], [5.42, 0.378, -760],
  // A long, easy wave from here on.
  ...Array.from({ length: Math.ceil((N - 5.4) / 0.3) + 2 }, (_, i) => [5.75 + i * 0.3, 0.425 + 0.047 * Math.sin((i * Math.PI) / 2), -760]),
].map(([u, v, z]) => at(u, v, z)), false, 'centripetal')
scene.add(ribbon(path), dust(path, R.getPixelRatio(), 5200, (x, y) => y > H * 0.68))

// ---- phones
async function phone(name, u, v, z, w, [rx, ry, rz], dark) {
  const img = await load(`/raw/${LANG}/${PLAY ? 'raw' : 'iphone'}-${name}.png`)
  const c = document.createElement('canvas'); c.width = 1320; c.height = 2868
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, 1320, 2868)
  ;(PLAY ? androidBar : island)(x, dark)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; tex.generateMipmaps = true
  const h = (w * 2868) / 1320, r = w * (PLAY ? 0.095 : 0.142), g = new THREE.Group()
  const bodyG = new THREE.ExtrudeGeometry(rounded(w + 34, h + 34, r + 17), { depth: 62, bevelEnabled: true, bevelSize: 12, bevelThickness: 12, bevelSegments: 8, curveSegments: 40 })
  bodyG.translate(0, 0, -76)
  const body = new THREE.Mesh(bodyG, titan); body.castShadow = body.receiveShadow = true
  const rim = new THREE.Mesh(flat(w + 36, h + 36, r + 18), black); rim.position.z = 0
  const screen = new THREE.Mesh(flat(w, h, r), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.z = 1.5
  const shade = new THREE.Mesh(flat(w, h, r), new THREE.ShadowMaterial({ opacity: 0.42 })); shade.position.z = 3; shade.receiveShadow = true
  g.add(body, rim, screen, shade)
  for (const [yy, l, s] of PLAY ? [[0.21, 150, 1], [0.08, 330, 1]] : [[0.30, 120, -1], [0.20, 190, -1], [0.11, 190, -1], [0.19, 300, 1]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, l * w / 900, 30), titan); b.position.set(s * (w / 2 + 32), h * yy, -45); g.add(b)
  }
  g.rotation.set(rx, AR ? -ry : ry, AR ? -rz : rz)
  g.position.copy(at(u, v, z))
  scene.add(g)
}

// ---- the mark, just as it is
async function mark(u, v, w) {
  const tex = new THREE.Texture(await load('mark.webp')); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; tex.anisotropy = 16
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 1167) / 1600), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, toneMapped: false }))
  m.position.copy(at(u, v, 420)); m.castShadow = true; scene.add(m)
}

document.getElementById('tx').innerHTML = WORDS.map(([h, p], i) => `<div class="t" data-u="${i}"><h1>${h.replace(/\[(.+?)\]/, '<span data-lens>$1</span>').replace('|', '<br>')}</h1><p>${p}</p></div>`).join('')

await document.fonts.load('700 100px Fig'); await document.fonts.load('600 100px Fig'); await document.fonts.load('700 100px Cai', 'مكة')
// Whose screen stands in each, and the one behind it, between it and the picture before.
const SCREEN = { mark: 'home', khutbah: ONLY ? 'khutbah-arabic' : 'khutbah-said', dua: ONLY ? 'dua-arabic' : 'dua', fath: 'fath', who: 'who', translation: 'translation', player: 'player', madinah: 'madinah', archive: 'archive', page: 'page', recite: 'recite', day: 'day' }
const BEHIND = { dua: 'khutbahs', who: 'duas', translation: 'words', madinah: 'home', page: 'page-dark', recite: 'ruler', day: PLAY ? 'page-dark' : null }
const LIGHT = ['translation', 'page', 'recite']
await Promise.all([
  mark(0.5, PLAY ? 0.47 : 0.445, 760),
  phone('home', 0.5, 0.985, -330, 860, [-0.04, 0, 0], true),
  ...ORDER.flatMap((k, i) => {
    if (!i) return []
    const r = i % 2 ? [1, 0.05] : [-1, 0.04]
    return [
      phone(SCREEN[k], i + (i % 2 ? 0.58 : 0.53), 0.795, 60, 880, [-0.04, -0.24 * r[0], r[1] * r[0]], !LIGHT.includes(SCREEN[k])),
      ...(BEHIND[k] ? [phone(BEHIND[k], i + 0.08, 0.93, -420, 740, [-0.05, 0.34, -0.09], true)] : []),
    ]
  }),
])

// Arabic's tails and dots reach further out, and must lie where the glass is flat.
const LENS = AR ? 1.72 : 1.46, SIDE = AR ? 0.62 : 0.42
window.panel = (i) => {
  document.getElementById('tx').style.display = ''
  cam.setViewOffset(FULL, H, i * W, 0, W, H)
  const cx = (i + 0.5) * W
  sun.target.position.set(cx, H / 2, 0); sun.position.set(cx - 1100, H / 2 + 2300, 3600)
  // The sky of this picture.
  const b = document.getElementById('bg'); b.width = W; b.height = H
  const x = b.getContext('2d'), im = x.createImageData(W, H)
  let s = 99 + i
  for (let c = 0; c < W; c++) {
    for (let r = 0; r < H; r++) {
      const [a, z] = LUT[Math.round((i + c / W + 0.34 * (0.5 - r / H) + 0.4) * 400)]
      const k = (r / H) ** 0.85, o = (r * W + c) * 4
      s = (s * 16807) % 2147483647
      const d = (s / 2147483647 - 0.5) * 2.2 // no bands
      for (let n = 0; n < 3; n++) {
        const l = a[n] + (z[n] - a[n]) * k
        im.data[o + n] = 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) + d
      }
      im.data[o + 3] = 255
    }
  }
  x.putImageData(im, 0, 0)
  // Light behind what stands in it.
  const g = x.createRadialGradient(W / 2, H * 0.52, 0, W / 2, H * 0.52, W * 0.5)
  g.addColorStop(0, 'rgba(255,236,196,.16)'); g.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H)
  R.render(scene, cam)
  const lens = []
  document.querySelectorAll('.t').forEach((t) => { t.style.left = `${((AR ? N - 1 - t.dataset.u : t.dataset.u) - i) * W}px` })
  document.querySelectorAll('.t [data-lens]').forEach((e) => {
    const r = e.getBoundingClientRect(), h1 = parseFloat(getComputedStyle(e).fontSize)
    if (r.right > 0 && r.left < W) lens.push({ x: r.left - h1 * SIDE, y: r.top + (r.height - h1 * LENS) / 2 + h1 * (AR ? 0.03 : 0.07), w: r.width + h1 * SIDE * 2, h: h1 * LENS })
  })
  return lens
}
window.ready = true
