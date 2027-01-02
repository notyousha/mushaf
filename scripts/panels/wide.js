// The same gold ribbon past wider screens: connected pictures for foldables, tablets and laptops, and the film.
import * as THREE from 'three'
import { ALL, forApple } from './words.js'
import { androidBar, black, dust, flat, load, ribbon, room, rounded, titan } from './parts.js'
const q = new URLSearchParams(location.search)
const LANG = q.get('lang') ?? 'en', SET = q.get('set') ?? 'tablet', AR = LANG !== 'en', ONLY = LANG === 'ar', FILM = SET === 'film'
document.documentElement.lang = LANG
document.documentElement.dir = AR ? 'rtl' : 'ltr'
const H = 1440

// [headline, the word under glass in brackets; the line beneath]
const FILM_WORDS = {
  en: {
    mark: ["[Al Mau'iza]", 'The Quran, with everything you need around it'],
    page: ['Every [page,]|as printed', 'All 604 pages of the King Fahd mushaf, online and offline'],
    spread: ['Two [pages,]|side by side', 'All 604 pages of the King Fahd mushaf, open as you hold it'],
    recite: ['It [follows]|your voice', 'Recite aloud and the page keeps your place. Beta'],
    mistakes: ['Mend each|[mistake]', 'It stays on your list until you have read it right three times. Beta'],
    makkah: ['[Makkah,]|prayer by prayer', 'Hear the prayers after they are posted, or watch live'],
    madinah: ['[Madinah,]|from anywhere', 'The prayers, the imams and the Taraweeh of the Prophet’s Mosque'],
    archive: ['Taraweeh,|year by [year]', 'Makkah since 1414 AH and Madinah since 1416'],
    studio: ['The voices|you [love]', '44 reciters and 73 recordings, to stream or to keep'],
    words: ['Know every|[word]', 'Its meaning beneath it, in the same page order'],
    home: ['No adverts.|No [account.]', 'Open it and read'],
    end: ['No adverts.|No [account.]', "Al Mau'iza"],
  },
  ar: {
    mark: ['[الموعظة]', 'القرآن الكريم وكل ما تحتاجه معه'],
    page: ['كل [صفحة]|كما طُبعت', 'صفحات مصحف الملك فهد كلها، بالإنترنت وبدونه'],
    spread: ['صفحتان|[متقابلتان]', 'صفحات مصحف الملك فهد كلها، مفتوحة بين يديك'],
    recite: ['[يتبع]|صوتك', 'اتلُ بصوتك فتحفظ الصفحة موضعك. تجريبي'],
    mistakes: ['صحّح كل|[خطأ]', 'يبقى في قائمتك حتى تقرأه صحيحًا ثلاث مرات. تجريبي'],
    makkah: ['[مكة]|صلاةً بصلاة', 'استمع إلى الصلوات بعد نشرها أو شاهد البث المباشر'],
    madinah: ['[المدينة]|أينما كنت', 'صلوات المسجد النبوي وأئمته وتراويحه'],
    archive: ['التراويح|[عامًا] بعد عام', 'مكة منذ ١٤١٤هـ والمدينة منذ ١٤١٦هـ'],
    studio: ['أصوات|[تحبها]', '٤٤ قارئًا و٧٣ تسجيلًا، للاستماع أو الحفظ'],
    player: ['استمع|[آيةً] آية', 'الآية المتلوة أمامك وأنت تستمع'],
    home: ['بلا إعلانات|[وبلا حساب]', 'افتحه واقرأ'],
    end: ['بلا إعلانات|[وبلا حساب]', 'الموعظة'],
  },
}[LANG]
const WORDS = FILM ? FILM_WORDS : Object.fromEntries(Object.entries(ALL).filter(([, v]) => v[LANG]).map(([k, v]) => [k, ['ipad', 'duo', 'duoc'].includes(SET) ? forApple(v[LANG]).map((s) => (SET === 'ipad' ? s.replace('your phone', 'your iPad').replace('هاتفك', 'جهازك') : s)) : v[LANG]]))
// The colour each one stands in: top, foot.
const SKY = {
  mark: ['#6b4c1a', '#0d0803'], page: ['#94692a', '#1c1106'], spread: ['#94692a', '#1c1106'], recite: ['#3f51b0', '#0a0d2a'], mistakes: ['#6d3f72', '#150a1e'], makkah: ['#9a6a24', '#100a03'],
  madinah: ['#1f7a58', '#03150f'], archive: ['#1d5f6b', '#04141a'], studio: ['#2c57b4', '#060f2a'], words: ['#5a3f86', '#110a22'], player: ['#5a3f86', '#110a22'], home: ['#a07a32', '#0f0a03'], end: ['#a07a32', '#0f0a03'],
}
if (!FILM) for (const [k, v] of Object.entries(ALL)) SKY[k] = v.sky
const LIGHT = ['page', 'recite', 'mistakes', 'translation']
// Which screen each shows. No English meanings in the Arabic pictures.
const SCREEN = { spread: 'page', end: 'home', ...(FILM ? {} : { khutbah: ONLY ? 'khutbah-arabic' : 'khutbah-said', dua: ONLY ? 'dua-arabic' : 'dua', makkah: 'home', fath: 'fath' }) }
const know = ONLY ? 'player' : 'translation'
// The Arabic player on a wide screen has lost its flower (seen 2 January 2027): the archive stands there instead.
const wideOf = (k) => (ONLY && k === 'player' ? 'archive' : k)
const SETS = {
  tablet: ['makkah', 'khutbah', 'dua', know, ONLY ? 'spread' : 'player', 'who', 'recite', 'fath'].map((k) => [wideOf(k), 2560, 'tablet', 1800]),
  desk: ['makkah', 'khutbah', 'dua', know, ONLY ? 'spread' : 'player', 'who', 'recite', 'fath'].map((k) => [wideOf(k), 2560, 'desk', 1690]),
  // From the app itself (new-iphone.yml).
  ipad: ['makkah', 'khutbah', 'dua', 'fath', 'who', know, 'page', 'archive'].map((k) => [k, 1080, 'ipad', 690]),
  // Open: two pages when held on its side, one when upright. Closed: as a phone, wider.
  duo: [['spread', 1013, 'duos', 905], ...['khutbah', 'dua', 'fath', 'who', know, 'makkah', 'archive'].map((k) => [k, 1013, 'duo', 690])],
  duoc: ['makkah', 'khutbah', 'dua', 'fath', 'who', know, 'page', 'archive'].map((k) => [k, 990, 'duoc', 690]),
  // Google Play's feature graphic, 1024 by 500.
  banner: [['banner', 2949, 'banner', 0]],
  // Play asks for one open in 4:3, one open in 1:1, one closed in 10:16; the others are as it likes.
  fold: [['khutbah', 1920, 'fold', 900], ['dua', 1440, 'fold', 730], ['who', 900, 'raw', 500], ['spread', 1920, 'fold', 900], [know, 1440, 'fold', 730], ['fath', 900, 'raw', 500], ['makkah', 1920, 'fold', 900], ['archive', 1440, 'fold', 730]],
  film: ['mark', 'page', 'recite', 'mistakes', 'makkah', 'madinah', 'archive', 'studio', 'end'].map((k) => [k, 2700, k === 'mark' ? 'mark' : 'raw', 585]),
}
let sum = 0
const P = SETS[SET].map(([key, w, dev, dw], i) => ({ i, key, w, dev, dw, x: (sum += w) - w, kind: w < 1600 ? 'top' : 'side' }))
// Play asks for no words but the app's own on tablets and laptops: there the screen stands alone, in the middle.
const BARE = SET === 'tablet' || SET === 'desk'
const FULL = sum, VW = FILM ? 2560 : Math.max(...P.map((p) => p.w))
const across = (x) => (AR ? FULL - x : x)
const at = (x, v, z = 0) => new THREE.Vector3(across(x), H - v * H, z)

const LUT = (() => {
  const lin = (k) => SKY[k].map((c) => new THREE.Color(c).toArray()), stops = P.map((p) => [p.x + p.w / 2, lin(p.key)])
  return Array.from({ length: Math.ceil(FULL / 8) + 600 }, (_, n) => {
    const x = across((n - 300) * 8)
    let i = 0
    while (i < stops.length - 2 && x > stops[i + 1][0]) i++
    const [a, b] = [stops[i], stops[i + 1] ?? [stops[i][0] + 1, stops[i][1]]], k = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))), s = k * k * (3 - 2 * k)
    return [0, 1].map((e) => a[1][e].map((v, c) => v + (b[1][e][c] - v) * s))
  })
})()
function paint(x0, w) {
  const b = document.getElementById('bg'), c = 640, r = 360
  // Soft colour, so a small picture made larger is enough; the grain is laid on by wide.py.
  b.width = c; b.height = r
  const g = b.getContext('2d'), im = g.createImageData(c, r)
  for (let y = 0; y < r; y++)
    for (let x = 0; x < c; x++) {
      const [a, z] = LUT[Math.max(0, Math.round((x0 + (x / c) * w + 700 * (0.5 - y / r)) / 8) + 300)] ?? LUT.at(-1), k = (y / r) ** 0.85, o = (y * c + x) * 4
      for (let n = 0; n < 3; n++) { const l = a[n] + (z[n] - a[n]) * k; im.data[o + n] = 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) + 0.5 }
      im.data[o + 3] = 255
    }
  g.putImageData(im, 0, 0)
}

const R = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), alpha: true, antialias: true, preserveDrawingBuffer: true })
R.setPixelRatio(Number(q.get('ss') ?? 2))
R.shadowMap.enabled = true
R.shadowMap.type = THREE.VSMShadowMap
R.toneMapping = THREE.ACESFilmicToneMapping
R.toneMappingExposure = 1.05
const scene = new THREE.Scene()
room(R, scene)
const FAR = FILM ? 3400 : 30000
const cam = new THREE.PerspectiveCamera((2 * Math.atan(H / 2 / FAR) * 180) / Math.PI, 1, FILM ? 60 : 1000, 60000)
const sun = new THREE.DirectionalLight('#fff3dc', 2.2)
sun.castShadow = true
sun.shadow.mapSize.set(4096, 2048)
sun.shadow.radius = 22
sun.shadow.blurSamples = 25
sun.shadow.bias = -0.0006
Object.assign(sun.shadow.camera, { left: -4200, right: 4200, top: 2300, bottom: -2300, near: 100, far: 9000 })
scene.add(sun, sun.target)
const wall = new THREE.Mesh(new THREE.PlaneGeometry(FULL * 2, H * 5), new THREE.ShadowMaterial({ opacity: 0.4 }))
wall.position.set(FULL / 2, H / 2, -900)
wall.receiveShadow = true
scene.add(wall)

// ---- the ribbon: beneath the words, up behind the screen, over it and down into the next picture
const near = FILM ? 420 : 60
// It comes in from outside the first picture, so that no cut end is seen.
const path = new THREE.CatmullRomCurve3([...(FILM ? [] : [at(-520, BARE ? 0.40 : 0.60, -260)]), ...P.flatMap((p, i) => {
  const to = (l) => l.map(([u, v, z]) => at(p.x + u * p.w, v, z))
  if (p.dev === 'mark') return to([[0.30, 0.52, -200], [0.15, 0.60, -160], [0.16, 0.84, 60], [0.34, 0.95, 160], [0.56, 0.87, 60], [0.80, 0.82, 160]])
  if (BARE) return to([[0.0, 0.62, near], [0.07, 0.86, 40], [0.20, 0.965, -300], [0.42, 0.72, -760], [0.62, 0.30, -760], [0.80, 0.06, -500], [0.93, 0.22, -160]])
  if (p.kind === 'top') return to([[0.0, 0.76, -120], [0.10, 0.80, -240], [0.30, 0.70, -640], [0.5, 0.52, -760], [0.74, 0.50, -700], [0.92, 0.60, -420]])
  return to([[0.0, 0.76, near], [0.12, 0.89, 60], [0.28, 0.93, 40], [0.45, 0.76, -420], [0.55, 0.36, -640], [0.67, 0.105, -640], [0.82, 0.10, -640], [0.94, 0.36, -300]])
}), at(FULL + 60, 0.78, near), at(FULL + 500, 0.9, 0)], false, 'centripetal')
const RIBBON = { soft: 130, wide: FILM ? 92 : 84, rolls: P.length * 1.15, n: 700 * P.length }
let band = ribbon(path, RIBBON)
const specks = dust(path, R.getPixelRatio(), 1000 * P.length, (x, y) => {
  if (FILM || BARE) return false
  const a = across(x), v = 1 - y / H, p = P.find((p) => a >= p.x && a < p.x + p.w)
  return !!p && (p.kind === 'top' ? v < 0.35 : a - p.x < p.w * 0.47 && v > 0.27 && v < 0.74)
})
scene.add(band, specks)
// How far along the ribbon each place is, for drawing it on.
const reach = Array.from({ length: 2001 }, (_, i) => path.getPointAt(i / 2000)).map((p) => across(p.x))
const upTo = (x) => { let i = 2000; while (i > 0 && reach[i] > x) i--; return i / 2000 }

// ---- the screens
const devices = []
const graphite = new THREE.MeshPhysicalMaterial({ color: '#34363a', metalness: 0.8, roughness: 0.45, envMapIntensity: 0.9 })
async function device(p) {
  const { dev, dw: w } = p, shot = SCREEN[p.key] ?? p.key, dark = !LIGHT.includes(shot)
  const img = await load(`/raw/${LANG}/${dev}-${shot}.png`)
  const c = document.createElement('canvas'), film = FILM && ['recite', 'makkah', 'madinah', 'studio', 'archive'].includes(p.key)
  c.width = img.width; c.height = Math.round((c.width * img.height) / img.width)
  const x = c.getContext('2d')
  const show = (im, a = 1) => { x.globalAlpha = a; x.drawImage(im, 0, 0, c.width, c.height); x.globalAlpha = 1 }
  const finish = (d) => { if (dev !== 'raw') return; x.save(); x.scale(c.width / 1320, c.width / 1320); androidBar(x, d); x.restore() }
  show(img); finish(dark)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16
  const h = (w * c.height) / c.width, g = new THREE.Group()
  const [rim, r, edge, depth] = { raw: [17, w * 0.095, 12, 62], fold: [15, w * 0.045, 9, 34], tablet: [34, w * 0.016, 9, 36], ipad: [24, w * 0.03, 7, 26], desk: [26, w * 0.008, 6, 20], duo: [15, w * 0.07, 9, 30], duos: [15, w * 0.05, 9, 30], duoc: [17, w * 0.09, 10, 62] }[dev]
  const bodyG = new THREE.ExtrudeGeometry(rounded(w + rim * 2, h + rim * 2, r + rim), { depth, bevelEnabled: true, bevelSize: edge, bevelThickness: edge, bevelSegments: 8, curveSegments: 40 })
  bodyG.translate(0, 0, -depth - edge - 2)
  const body = new THREE.Mesh(bodyG, dev === 'desk' ? graphite : titan); body.castShadow = body.receiveShadow = true
  const glass = new THREE.Mesh(flat(w, h, r), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); glass.position.z = 1.5
  const shade = new THREE.Mesh(flat(w, h, r), new THREE.ShadowMaterial({ opacity: 0.4 })); shade.position.z = 4; shade.receiveShadow = true
  g.add(body, new THREE.Mesh(flat(w + rim * 2 + 2, h + rim * 2 + 2, r + rim + 1), black), glass, shade)
  if (dev === 'fold' || dev === 'duos' || dev === 'duo') {
    const up = dev !== 'duo' // the fold runs from top to foot, or across when it is held upright
    // The fold itself: a soft hollow down the middle, and the hinge at its two ends.
    const f = document.createElement('canvas'); f.width = 128; f.height = 4
    const k = f.getContext('2d'), l = k.createLinearGradient(0, 0, 128, 0)
    for (const [o, v] of [[0, 'rgba(0,0,0,0)'], [0.42, 'rgba(0,0,0,.13)'], [0.5, 'rgba(0,0,0,.2)'], [0.56, 'rgba(255,255,255,.13)'], [1, 'rgba(255,255,255,0)']]) l.addColorStop(o, v)
    k.fillStyle = l; k.fillRect(0, 0, 128, 4)
    const m = new THREE.Mesh(new THREE.PlaneGeometry((up ? w : h) * 0.075, up ? h : w), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(f), transparent: true, toneMapped: false })); m.position.z = 3; if (!up) m.rotation.z = Math.PI / 2
    // Between two pages it shows; over the Quran's own words it does not.
    if (p.key === 'spread' || p.key === 'makkah' || p.key === 'archive') g.add(m)
    for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 30), titan); b.position.set(up ? 0 : s * (w / 2 + rim + edge), up ? s * (h / 2 + rim + edge) : 0, -24); if (!up) b.rotation.z = Math.PI / 2; g.add(b) }
  }
  if (dev === 'desk') {
    const b = new THREE.Mesh(new THREE.ExtrudeGeometry(rounded(w * 1.17, 34, 15), { depth: 420, bevelEnabled: true, bevelSize: 3, bevelThickness: 3, bevelSegments: 4 }), graphite)
    b.position.set(0, -h / 2 - rim - 26, -60); b.castShadow = b.receiveShadow = true
    const n = new THREE.Mesh(rounded2(w * 0.16), black); n.position.set(0, -h / 2 - rim - 15, 366); g.add(b, n)
  }
  const [rx, ry, rz] = dev === 'desk' ? [0, 0, 0] : BARE ? [-0.02, p.i % 2 ? 0.09 : -0.09, p.i % 2 ? -0.012 : 0.012] : p.kind === 'top' ? [-0.03, p.i % 2 ? -0.13 : 0.13, p.i % 2 ? 0.02 : -0.02] : FILM ? [-0.04, -0.30, 0.045] : [-0.03, -0.17, 0.02]
  g.rotation.set(rx, AR ? -ry : ry, AR ? -rz : rz)
  g.position.copy(p.kind === 'top' ? at(p.x + p.w / 2, { raw: 0.745, ipad: 0.735, duos: 0.66, duo: 0.73, duoc: 0.715 }[dev] ?? 0.68, 40) : at(p.x + p.w * (BARE ? 0.5 : FILM ? 0.70 : p.w < 2000 ? 0.735 : 0.685), dev === 'desk' ? 0.485 : 0.5, 40))
  scene.add(g)
  let reel = null
  if (film) {
    const names = (await (await fetch(`/list/${LANG}/film-${p.key}`)).json()).sort()
    reel = names.map((n) => ({ ms: parseInt(n, 10), src: `/raw/${LANG}/film-${p.key}/${n}` }))
    if (!reel.length) throw new Error(`no film of ${p.key}`)
  }
  const second = FILM && p.key === 'page' ? await load(`/raw/${LANG}/raw-${AR ? 'page-dark' : 'words'}.png`) : null
  devices.push({
    p, g, base: [g.rotation.x, g.rotation.y, g.rotation.z, g.position.y],
    // The screen as it is some seconds after the camera came to it.
    async play(s) {
      if (second) {
        const k = Math.min(1, Math.max(0, (s - 1.55) / 0.7)), e = k * k * (3 - 2 * k)
        show(img); finish(false)
        if (e) { x.save(); x.beginPath(); x.rect(0, 0, c.width, c.height * e); x.clip(); show(second); finish(true); x.restore() }
      } else if (reel) {
        const ms = Math.max(0, s + 0.5) * 1000 * ({ recite: 1.6, archive: 0.95 }[p.key] ?? 0.9), last = reel.at(-1).ms
        const t = Math.min(ms, last), i = Math.max(0, reel.findLastIndex((f) => f.ms <= t)), a = reel[i], b = reel[Math.min(i + 1, reel.length - 1)]
        a.im ??= load(a.src); b.im ??= load(b.src)
        show(await a.im)
        if (b !== a) show(await b.im, (t - a.ms) / (b.ms - a.ms))
        finish(dark)
      } else return
      tex.needsUpdate = true
    },
  })
  return g
}
const rounded2 = (w) => new THREE.ShapeGeometry(rounded(w, 12, 6), 12)
async function mark(p) {
  const tex = new THREE.Texture(await load('mark.webp')); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; tex.anisotropy = 16
  const m = new THREE.Mesh(new THREE.PlaneGeometry(860, (860 * 1167) / 1600), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, toneMapped: false }))
  m.position.copy(at(p.x + p.w * 0.295, 0.5, 260)); m.castShadow = true; scene.add(m)
}

document.getElementById('tx').innerHTML = P.map((p) => {
  const [h, s] = WORDS[p.key], f = p.kind === 'top' ? (p.w < 1000 ? 92 : p.w < 1060 ? 98 : 106) : p.dev === 'banner' ? 190 : FILM ? (p.dev === 'mark' ? 176 : 142) : p.w < 2000 ? 106 : 112
  const w = p.kind === 'top' ? p.w * 0.86 : p.w * (p.dev === 'banner' ? 0.36 : FILM ? 0.38 : p.w < 2000 ? 0.41 : 0.30)
  return `<div class="t ${p.kind}" style="--f:${f}px;width:${w}px"><h1>${h.replace(/\[(.+?)\]/, '<span data-lens>$1</span>').replace(/(^|\|)<span/g, '$1<span class="first"').replace('|', '<br>')}</h1><p${FILM && AR ? ' style="max-width:760px"' : ''}>${s}</p></div>`
}).join('')
await document.fonts.load('700 100px Fig'); await document.fonts.load('600 100px Fig'); await document.fonts.load('700 100px Cai', 'مكة'); await document.fonts.load('500 100px Cai', 'مكة')
const only = q.get('only')?.split(',').map(Number)
await Promise.all(P.filter((p) => !only || only.includes(p.i)).map((p) => (p.dev === 'mark' ? mark(p) : p.dev === 'banner' ? Promise.all([['who', 0.885, 0.60, -260, 0.05], ['khutbah', 0.555, 0.60, -260, -0.05], ['makkah', 0.72, 0.56, 60, 0]].map(async ([key, u, v, z, tilt]) => {
  const g = await device({ ...p, key, dev: 'raw', dw: z > 0 ? 560 : 500 })
  g.position.copy(at(p.x + u * p.w, v, z)); g.rotation.set(-0.03, 0, AR ? tilt : -tilt)
})) : device(p))))

const LENS = AR ? 1.72 : 1.46, SIDE = AR ? 0.62 : 0.42
/** Words where the world has them; `seen` 0 to 1 as they come and go. Returns the glass over them. */
function words(place, seen, vw) {
  const lens = []
  document.querySelectorAll('.t').forEach((t, i) => {
    const p = P[i], a = seen(p)
    t.style.display = a > 0.004 ? '' : 'none'
    if (a <= 0.004) return
    const w = t.offsetWidth, h = t.offsetHeight
    const left = p.kind === 'top' ? p.x + (p.w - w) / 2 : p.x + p.w * (p.dev === 'mark' ? 0.545 : FILM ? 0.09 : p.w < 2000 ? 0.065 : 0.065)
    const top = p.kind === 'top' ? H * 0.052 : (H - h) / 2 - 30
    const x = place(AR ? FULL - left - w : left)
    t.style.opacity = a
    t.style.transform = `translate(${x}px, ${top + (1 - a) * 46}px)`
    const e = t.querySelector('[data-lens]'), r = e.getBoundingClientRect(), f = parseFloat(getComputedStyle(e).fontSize)
    if (r.right > 0 && r.left < vw) lens.push({ x: r.left - f * SIDE, y: r.top + (r.height - f * LENS) / 2 + f * (AR ? 0.03 : 0.07), w: r.width + f * SIDE * 2, h: f * LENS, a })
  })
  return lens
}
function lightAt(x) { sun.target.position.set(x, H / 2, 0); sun.position.set(x - 1100, H / 2 + 2300, 3600) }

window.panels = P.map(({ x, w, key }) => ({ x: AR ? FULL - x - w : x, w, key }))
window.panel = (i) => {
  const { x, w } = window.panels[i]
  R.setSize(w, H, false)
  cam.aspect = w / H
  cam.position.set(x + w / 2, H / 2, FAR); cam.lookAt(x + w / 2, H / 2, 0); cam.updateProjectionMatrix()
  lightAt(x + w / 2)
  paint(x, w)
  R.render(scene, cam)
  return words((v) => v - x, (p) => (p.i === i && !BARE ? 1 : 0), w)
}

// ---- the film: how long at each, and one second between
const STAY = P.map((p) => (p.dev === 'mark' ? 3 : p.key === 'end' ? 4 : p.key === 'mistakes' ? 2.9 : 3.35))
const CUT = STAY.reduce((a, s) => [...a, a.at(-1) + s], [0])
window.seconds = CUT.at(-1)
const MOVE = 1.15
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2 }
const soft = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k) }
const mid = (p) => p.x + p.w / 2
const where = (t) => {
  let x = mid(P[0])
  for (let i = 1; i < P.length; i++) x += (mid(P[i]) - mid(P[i - 1])) * ease((t - CUT[i] + MOVE / 2) / MOVE)
  return x
}
let drawn = 1
window.moment = async (t) => {
  const x = where(t), v = (where(t + 0.02) - where(t - 0.02)) / 0.04
  let i = P.findIndex((_, n) => t < CUT[n + 1]); if (i < 0) i = P.length - 1
  const drift = ((t - CUT[i]) / STAY[i] - 0.5) * 70, dir = AR ? -1 : 1
  R.setSize(2560, H, false)
  cam.aspect = 2560 / H
  // Drawn back and turned a little into the way it goes.
  const speed = Math.min(1, Math.abs(v) / 5200)
  cam.position.set(across(x) + dir * drift, H / 2, FAR - 90 * soft((t - CUT[i]) / STAY[i]) + 520 * speed)
  cam.rotation.set(0, -dir * 0.085 * speed, 0)
  cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  lightAt(across(x))
  const head = 250 + (x + 2300 - 250) * soft((t - 0.15) / 2.3), part = t > 3.2 ? 1 : upTo(head)
  if (part !== drawn) {
    scene.remove(band); band.children.forEach((m) => m.geometry.dispose())
    scene.add((band = ribbon(path, { ...RIBBON, upto: part }))); drawn = part
  }
  specks.geometry.setDrawRange(0, t > 3.2 ? Infinity : 0)
  specks.position.y = 10 * Math.sin(t * 0.8)
  for (const d of devices) {
    d.g.visible = Math.abs(mid(d.p) - x) < 3600
    if (!d.g.visible) continue
    const [rx, ry, rz, y] = d.base, s = t - CUT[d.p.i]
    const come = 1 - soft((s + 0.55) / 1.3)
    d.g.rotation.set(rx + 0.012 * Math.sin(t * 1.1), ry - dir * 0.5 * come + 0.035 * Math.sin(t * 0.8 + d.p.i), rz)
    d.g.position.y = y + 7 * Math.sin(t * 1.3 + d.p.i)
    await d.play(s)
  }
  paint(cam.position.x - 1280, 2560)
  R.render(scene, cam)
  const flatAt = (wx) => (new THREE.Vector3(wx, H / 2, 0).project(cam).x * 0.5 + 0.5) * 2560
  return words(flatAt, (p) => { const n = p.i, a = soft((t - CUT[n] - (n ? 0.18 : 0.5)) / 0.55), z = n === P.length - 1 ? 1 : 1 - soft((t - CUT[n + 1] + 0.62) / 0.36); return a * z }, 2560)
}
window.ready = true
