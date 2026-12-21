/**
 * The points of the Haramain hero scene, in metres, y up, the Kaaba (Makkah) or the Green Dome (Madinah) at
 * the origin. Ported from the prototype the owner approved (docs/rebuild/scene-prototype/scene2.js); the
 * renderer is scene.ts.
 *
 * Every point has two homes: one in the Makkah scene and one in the Madinah scene, and moves between them
 * when the mosque changes. Each home carries a group, which tells the shader how the point behaves:
 */
export const G = {
  dust: 0,
  structure: 1,
  /** People circling the Kaaba counter-clockwise; p1 is the angular speed. */
  tawaf: 2,
  floorMakkah: 3,
  floorMadinah: 4,
  /** The courtyard umbrellas, folded until a recitation plays; p1, p2 are the pole's x and z. */
  umbrella: 5,
  /** Worshippers sitting in rows in the Madinah courtyard. */
  rows: 6,
  /** Light rising from the Kaaba or the dome while a recitation plays. */
  noor: 7,
} as const

/** One point: position, colour, alpha, group and two values the group uses. */
export type Pt = [x: number, y: number, z: number, r: number, g: number, b: number, a: number, group: number, p1: number, p2: number]
type RGB = [number, number, number]
type V3 = [number, number, number]

const C = {
  cloth: [0.3, 0.29, 0.28],
  gold: [0.96, 0.76, 0.34],
  goldDim: [0.55, 0.42, 0.18],
  marble: [0.93, 0.91, 0.87],
  cream: [0.93, 0.88, 0.78],
  silver: [0.82, 0.84, 0.87],
  white: [0.96, 0.95, 0.92],
  dark: [0.26, 0.25, 0.27],
  green: [0.3, 0.68, 0.36],
  greenHi: [0.56, 0.86, 0.5],
  lamp: [1, 0.82, 0.5],
  clockGreen: [0.45, 0.95, 0.55],
} satisfies Record<string, RGB>

// The Kaaba, after the measured walls: 11.03 m along the door face, 12.86 m deep, 13.1 m high.
export const KW = 11.03 / 2
export const KD = 12.86 / 2
export const KH = 13.1
// The Green Dome: roof level, drum radius and top, and the pointed (two-centred) profile, whose arcs have a
// radius 1.8 times the drum's, so the dome rises upright from the drum and meets at a point.
export const RY = 13
export const DR = 7.2
export const D0 = RY + 7
export const RHO = DR * 1.8
const THM = Math.acos((RHO - DR) / RHO)
export const DH = RHO * Math.sin(THM)

/** The dome's outline as [radius, height] from the drum (theta 0) to the tip (theta THM). */
export function domeProfile(steps = 24): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const th = (i / steps) * THM
    return [Math.max(0, DR - RHO + RHO * Math.cos(th)), D0 + RHO * Math.sin(th)]
  })
}

/** Park-Miller, so the scene is the same on every load and in the tests. */
function seeded(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/** Builds one mosque's points with the drawing helpers the generators share. */
function painter(rnd: () => number) {
  const P: Pt[] = []
  const add = (x: number, y: number, z: number, c: RGB, a: number, g: number, p1 = 0, p2 = 0) => P.push([x, y, z, c[0], c[1], c[2], a, g, p1, p2])
  const line = (a: V3, b: V3, n: number, c: RGB, al: number) => {
    for (let i = 0; i < n; i++) {
      const t = rnd()
      add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, c, al, G.structure)
    }
  }
  const ring = (cx: number, y: number, cz: number, r: number, n: number, c: RGB, al: number) => {
    for (let i = 0; i < n; i++) {
      const t = rnd() * 6.2832
      add(cx + Math.cos(t) * r, y, cz + Math.sin(t) * r, c, al, G.structure)
    }
  }
  const cyl = (cx: number, cz: number, r: number, y0: number, y1: number, n: number, c: RGB, al: number) => {
    for (let i = 0; i < n; i++) {
      const t = rnd() * 6.2832
      add(cx + Math.cos(t) * r, y0 + rnd() * (y1 - y0), cz + Math.sin(t) * r, c, al, G.structure)
    }
  }
  const crescent = (cx: number, y: number, cz: number, s: number, n: number, c: RGB) => {
    for (let i = 0; i < n; i++) {
      const t = -0.4 + rnd() * 3.94
      const k = rnd() < 0.5 ? 1 : 0.72
      add(cx + Math.cos(t) * s * k, y + Math.sin(t) * s * k + (k < 1 ? s * 0.18 : 0), cz, c, 1, G.structure)
    }
  }
  return { P, add, line, ring, cyl, crescent }
}

// ——— Makkah ———

/** Where the door's centre is along the door face: left of centre as you face it. */
export const DOOR = -2.35

/** A point on a Kaaba face. Face 0 is +z (the door face), 1 is -z (towards Hijr Ismail), 2 is +x, 3 is -x; s runs along the face. */
function kaabaFacePoint(face: number, s: number, y: number): V3 {
  if (face === 0) return [s, y, KD + 0.03]
  if (face === 1) return [-s, y, -KD - 0.03]
  if (face === 2) return [KW + 0.03, y, -s]
  return [-KW - 0.03, y, s]
}

/** What the kiswa shows at a point: the hizam's script, the door and sitara, the lamp motifs, or the black cloth. */
function kaabaColour(face: number, s: number, y: number): [RGB, number] {
  const half = face < 2 ? KW : KD
  // The hizam: the gold band of Quranic script two thirds of the way up.
  if (y > 8.55 && y < 9.75) {
    if (y < 8.66 || y > 9.64) return [C.gold, 1]
    const script = Math.sin(s * 6.3) * Math.sin(y * 15) + Math.sin(s * 2.7 + y * 9) * 0.8 + Math.sin(s * 13.1) * 0.35
    return script > -0.15 ? [C.gold, 1] : [C.goldDim, 0.55]
  }
  // The door and its curtain, the sitara, on the north-east face: left of centre as you face it, nearer the
  // Black Stone corner, which is also on the left (face 0 is seen from +z, +x to the right).
  if (face === 0) {
    const dx = Math.abs(s - DOOR)
    if (dx < 0.95 && y > 2.2 && y < 5.55) return [C.gold, 1]
    if (dx < 1.7 && y > 1.85 && y < 7.9) return Math.sin(s * 9) * Math.sin(y * 7) + Math.sin((s + y) * 4) > 0 ? [C.gold, 0.95] : [C.goldDim, 0.7]
  }
  // Lamp motifs (qanadil) under the band.
  if (y > 6.05 && y < 7.95) {
    for (const cx of [-half * 0.62, 0, half * 0.62]) {
      if (face === 0 && Math.abs(cx - DOOR) < 2.2) continue
      const dx = s - cx
      if (Math.hypot(dx, (y - 7.25) * 1.15) < 0.42 || (Math.abs(dx) < 0.07 && y < 6.85) || (Math.abs(dx) < 0.3 && Math.abs(y - 6.82) < 0.06)) return [C.gold, 1]
    }
  }
  // The cloth: black with the faint woven script; the folds catch a little light.
  const weave = 0.75 + 0.25 * Math.sin(s * 11 + Math.sin(y * 3) * 2) * Math.sin(y * 17)
  return [[C.cloth[0] * weave + 0.05, C.cloth[1] * weave + 0.05, C.cloth[2] * weave + 0.055], 0.9]
}

/** The Maqam Ibrahim, in front of the door. */
export const MAQAM = { x: DOOR, z: KD + 10.5 }

export function makkah(rnd: () => number): Pt[] {
  const { P, add, line, ring, cyl, crescent } = painter(rnd)
  // The walls, with extra points in the band and on the door, so the script and the door read.
  for (let i = 0; i < 7600; i++) {
    const face = i % 4
    const half = face < 2 ? KW : KD
    let s = (rnd() * 2 - 1) * half
    let y = 0.35 + rnd() * (KH - 0.35)
    if (i % 3 === 0) y = 8.55 + rnd() * 1.2
    if (i % 7 === 0 && face === 0) {
      s = DOOR + (rnd() * 2 - 1) * 1.7
      y = 1.85 + rnd() * 6.05
    }
    const [x, yy, z] = kaabaFacePoint(face, s, y)
    const [c, a] = kaabaColour(face, s, y)
    add(x, yy, z, c, a, G.structure)
  }
  // The roof edge and the roof.
  for (let i = 0; i < 380; i++) {
    const t = rnd() * 4
    const f = Math.floor(t)
    const [x, , z] = kaabaFacePoint(f, ((t - f) * 2 - 1) * (f < 2 ? KW : KD), 0)
    add(x, KH, z, C.cream, 0.55, G.structure)
  }
  for (let i = 0; i < 160; i++) add((rnd() * 2 - 1) * KW, KH, (rnd() * 2 - 1) * KD, C.cloth, 0.5, G.structure)
  // The corner edges, so the cube holds its shape.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line([sx * KW, 0.3, sz * KD], [sx * KW, KH, sz * KD], 70, [0.42, 0.4, 0.38], 0.9)
  // The shadharwan: the sloping marble skirt at the foot of the walls.
  for (let i = 0; i < 520; i++) {
    const t = rnd() * 4
    const f = Math.floor(t)
    const out = rnd() * 0.45
    const [x, , z] = kaabaFacePoint(f, ((t - f) * 2 - 1) * (f < 2 ? KW : KD), 0)
    const nx = f === 2 ? 1 : f === 3 ? -1 : 0
    const nz = f === 0 ? 1 : f === 1 ? -1 : 0
    add(x + nx * out, 0.35 - out * 0.7, z + nz * out, C.marble, 0.75, G.structure)
  }
  // The Black Stone in its silver frame, on the eastern corner: left of the door face as you face it.
  for (let i = 0; i < 70; i++) {
    const t = rnd() * 6.2832
    const r = 0.34 + rnd() * 0.06
    add(-KW - 0.1 - Math.cos(t) * r * 0.7, 1.5 + Math.sin(t) * r, KD + 0.1 + Math.cos(t) * r * 0.7, C.silver, 1, G.structure)
  }
  // The golden rain spout, the Mizab, over Hijr Ismail.
  line([0, KH - 0.15, -KD], [0, KH - 0.4, -KD - 1.1], 50, C.gold, 1)
  // Hijr Ismail: the low semicircular marble wall.
  for (let i = 0; i < 1200; i++) {
    const phi = Math.PI * (0.08 + rnd() * 0.84)
    const w = (rnd() * 2 - 1) * 0.75
    const top = rnd() < 0.35
    add(Math.cos(phi) * (5.4 + w), top ? 1.32 : rnd() * 1.3, -KD - 0.4 - Math.sin(phi) * (8.2 + w), C.marble, top ? 0.95 : 0.6, G.structure)
  }
  // The Maqam Ibrahim: the gilded cage with its small dome.
  const { x: mx, z: mz } = MAQAM
  cyl(mx, mz, 0.95, 0, 0.35, 70, C.marble, 0.8)
  for (let k = 0; k < 10; k++) {
    const t = (k / 10) * 6.2832
    line([mx + Math.cos(t) * 0.62, 0.35, mz + Math.sin(t) * 0.62], [mx + Math.cos(t) * 0.62, 2.0, mz + Math.sin(t) * 0.62], 12, C.gold, 1)
  }
  for (const y of [0.4, 1.2, 2.0]) ring(mx, y, mz, 0.64, 40, C.gold, 1)
  for (let i = 0; i < 120; i++) {
    const t = rnd() * 6.2832
    const h = rnd()
    const r = 0.64 * Math.sqrt(1 - h * h)
    add(mx + Math.cos(t) * r, 2.0 + h * 0.6, mz + Math.sin(t) * r, C.gold, 1, G.structure)
  }
  line([mx, 2.6, mz], [mx, 3.0, mz], 14, C.gold, 1)
  // The mataf floor: white marble, faint.
  for (let i = 0; i < 2400; i++) {
    const r = Math.sqrt(rnd() * (48 * 48 - 7 * 7) + 49)
    const t = rnd() * 6.2832
    add(Math.cos(t) * r, 0, Math.sin(t) * r, C.marble, 0.1, G.floorMakkah)
  }
  // Tawaf: people circling counter-clockwise, slower further out. Three points each: feet, body, head.
  for (let n = 0; n < 2500; n++) {
    const r = 8.6 + 35 * Math.pow(rnd(), 1.5)
    const t = rnd() * 6.2832
    const x = Math.cos(t) * r
    const z = Math.sin(t) * r
    if (z < -KD && Math.abs(x) < 6.2 && z > -KD - 9.4) continue // inside Hijr Ismail
    if (Math.hypot(x - mx, z - mz) < 1.8) continue // the Maqam
    const speed = (0.62 / Math.pow(r, 0.72)) * (0.85 + rnd() * 0.3)
    const dark = rnd() < 0.2
    for (const y of [0.3, 0.95, 1.55]) add(x + (rnd() - 0.5) * 0.25, y + (rnd() - 0.5) * 0.15, z + (rnd() - 0.5) * 0.25, dark ? C.dark : C.white, dark ? 0.45 : 0.78, G.tawaf, speed)
  }
  // The mataf galleries: three levels of 64 arches in a ring, a lamp glowing under each.
  const bays = 64
  const R = 53
  const at = (t: number): [number, number] => [Math.cos(t) * R, Math.sin(t) * R]
  for (let b = 0; b < bays; b++) {
    const t0 = (b / bays) * 6.2832
    const t1 = ((b + 1) / bays) * 6.2832
    for (const y0 of [0, 9, 18]) {
      const [x0, z0] = at(t0)
      line([x0, y0, z0], [x0, y0 + 6, z0], 9, C.cream, 0.6)
      for (let i = 0; i < 13; i++) {
        const u = rnd()
        const [x, z] = at(t0 + (t1 - t0) * u)
        add(x, y0 + 6 + 2.6 * Math.pow(Math.sin(Math.PI * u), 0.6), z, C.cream, 0.55, G.structure)
      }
      for (let i = 0; i < 6; i++) {
        const [x, z] = at(t0 + (t1 - t0) * rnd())
        add(x, y0 + 8.7, z, C.cream, 0.4, G.structure)
      }
      const [lx, lz] = at((t0 + t1) / 2)
      add(lx * 0.985, y0 + 4.8, lz * 0.985, C.lamp, 1, G.structure)
    }
  }
  // The six minarets of the Haram (drawn shorter than life, so they fit the frame).
  for (let k = 0; k < 6; k++) {
    const t = (k / 6) * 6.2832 + 0.26
    const cx = Math.cos(t) * 80
    const cz = Math.sin(t) * 80
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line([cx + sx * 3, 0, cz + sz * 3], [cx + sx * 3, 18, cz + sz * 3], 14, C.cream, 0.6)
    cyl(cx, cz, 2.3, 18, 62, 110, C.cream, 0.6)
    for (const y of [32, 47, 62]) {
      ring(cx, y, cz, 3.3, 30, C.gold, 0.95)
      ring(cx, y + 1.2, cz, 3.3, 18, C.cream, 0.7)
    }
    cyl(cx, cz, 1.5, 63, 69, 24, C.cream, 0.7)
    for (let i = 0; i < 30; i++) {
      const h = rnd()
      const a = rnd() * 6.2832
      const r = 1.5 * (1 - h)
      add(cx + Math.cos(a) * r, 69 + h * 6, cz + Math.sin(a) * r, C.gold, 1, G.structure)
    }
    crescent(cx, 77, cz, 0.9, 16, C.gold)
  }
  // The clock tower behind the Haram: the shaft with its lit floors, four clock faces, the spire and crescent.
  const tx = -74
  const tz = -152
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line([tx + sx * 14, 0, tz + sz * 14], [tx + sx * 13, 150, tz + sz * 13], 90, C.cream, 0.5)
  for (let i = 0; i < 340; i++) {
    const f = (rnd() * 4) | 0
    const u = rnd() * 2 - 1
    const y = rnd() * 150
    const s = 14 - y / 150
    const x = f < 2 ? u * s : f === 2 ? s : -s
    const z = f < 2 ? (f ? s : -s) : u * s
    if (Math.floor(y / 4) % 2 === 0 && rnd() < 0.6) add(tx + x, y, tz + z, C.lamp, 0.45, G.structure)
  }
  for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const cx = tx + nx * 13.2
    const cz = tz + nz * 13.2
    const side = [nz, -nx]
    for (let i = 0; i < 160; i++) {
      const t = rnd() * 6.2832
      const r = rnd() < 0.7 ? 10.5 : 9.6
      add(cx + side[0] * Math.cos(t) * r, 128 + Math.sin(t) * r, cz + side[1] * Math.cos(t) * r, C.white, 0.9, G.structure)
    }
    for (let h = 0; h < 12; h++) {
      const t = (h / 12) * 6.2832
      for (let j = 0; j < 4; j++) {
        const r = 8 + j * 0.4
        add(cx + side[0] * Math.cos(t) * r, 128 + Math.sin(t) * r, cz + side[1] * Math.cos(t) * r, C.clockGreen, 1, G.structure)
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const h = rnd()
    const a = rnd() * 6.2832
    const r = 6 * Math.pow(1 - h, 1.4)
    add(tx + Math.cos(a) * r, 150 + h * 38, tz + Math.sin(a) * r, C.gold, 0.95, G.structure)
  }
  crescent(tx, 193, tz, 3.2, 40, C.gold)
  // Noor: while the recitation plays, a ring of light circles the Kaaba along the top floor of the galleries
  // (their roof at y 27, radius 53); scene.ts turns it and sends a brighter arc round it.
  for (let i = 0; i < 800; i++) {
    const t = rnd() * 6.2832
    const r = R - 1 + (rnd() - 0.5) * 2.2
    add(Math.cos(t) * r, 27.4 + (rnd() - 0.5) * 1.4 + Math.pow(rnd(), 3) * 3, Math.sin(t) * r, rnd() < 0.6 ? C.gold : C.cream, 0.9, G.noor)
  }
  return P
}

// ——— Madinah ———

export function madinah(rnd: () => number): Pt[] {
  const { P, add, line, ring, cyl, crescent } = painter(rnd)
  // The Green Dome over the Prophet's chamber, peace be upon him. First its square base on the roof.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line([sx * 9, RY, sz * 9], [sx * 9, RY + 2, sz * 9], 12, C.cream, 0.7)
  for (let i = 0; i < 260; i++) {
    const f = (rnd() * 4) | 0
    const u = (rnd() * 2 - 1) * 9
    add(f < 2 ? u : f === 2 ? 9 : -9, RY + rnd() * 2, f < 2 ? (f ? 9 : -9) : u, C.green, 0.85, G.structure)
  }
  // The drum: octagonal, with tall arched windows lit from inside.
  for (let i = 0; i < 900; i++) {
    const k = rnd() * 8
    const f = Math.floor(k)
    const u = k - f
    const a0 = (f / 8) * 6.2832
    const a1 = ((f + 1) / 8) * 6.2832
    const R = DR + 0.05
    const x = Math.cos(a0) * R * (1 - u) + Math.cos(a1) * R * u
    const z = Math.sin(a0) * R * (1 - u) + Math.sin(a1) * R * u
    const y = RY + 2 + rnd() * (D0 - RY - 2)
    const wy = y - (RY + 3.2)
    const win = Math.abs(u - 0.5) < 0.13 && wy > 0 && (wy < 2.2 || Math.hypot((u - 0.5) / 0.13, (wy - 2.2) / 0.9) < 1)
    add(x, y, z, win ? C.lamp : C.green, win ? 1 : 0.85, G.structure)
  }
  ring(0, D0, 0, DR + 0.25, 160, C.gold, 0.9)
  // The dome itself, on the pointed profile, lit from one side, with 24 lighter ribs.
  for (let i = 0; i < 3800; i++) {
    const th = Math.sqrt(rnd()) * THM
    const a = rnd() * 6.2832
    const r = DR - RHO + RHO * Math.cos(th)
    const y = D0 + RHO * Math.sin(th)
    const lit = 0.72 + 0.28 * Math.max(0, Math.cos(a - 0.8)) * (0.6 + 0.4 * Math.cos(th))
    const rib = Math.abs((((a / 6.2832) * 24) % 1) - 0.5) > 0.47
    const c: RGB = rib ? [C.green[0] * 1.25, C.green[1] * 1.2, C.green[2] * 1.2] : [C.green[0] * lit, C.green[1] * lit, C.green[2] * lit]
    add(Math.cos(a) * (r + 0.04), y, Math.sin(a) * (r + 0.04), c, 0.95, G.structure)
  }
  // The finial: a gold rod with two orbs and the crescent.
  const TOP = D0 + DH
  line([0, TOP, 0], [0, TOP + 4.2, 0], 40, C.gold, 1)
  for (const [y, r] of [
    [TOP + 1.3, 0.5],
    [TOP + 2.6, 0.38],
  ])
    for (let i = 0; i < 40; i++) {
      const a = rnd() * 6.2832
      const b = Math.acos(rnd() * 2 - 1)
      add(Math.cos(a) * Math.sin(b) * r, y + Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r, C.gold, 1, G.structure)
    }
  crescent(0, TOP + 4.9, 0, 0.75, 30, C.gold)
  // The silver dome beside it.
  cyl(-15, -2, 4, RY, RY + 2.2, 120, C.silver, 0.6)
  for (let i = 0; i < 700; i++) {
    const t = rnd()
    const a = rnd() * 6.2832
    const r = 4 * Math.pow(1 - t, 0.55)
    add(-15 + Math.cos(a) * r, RY + 2.2 + t * 5.5, -2 + Math.sin(a) * r, C.silver, 0.75, G.structure)
  }
  line([-15, RY + 7.7, -2], [-15, RY + 9.2, -2], 14, C.gold, 1)
  // The roof, faint, with rows of the small sliding domes.
  for (let i = 0; i < 1300; i++) add(-52 + rnd() * 70, RY, -48 + rnd() * 57.5, C.cream, 0.08, G.floorMadinah)
  for (let gx = -46; gx <= -22; gx += 8)
    for (let gz = -42; gz <= -10; gz += 8)
      for (let i = 0; i < 46; i++) {
        const a = rnd() * 6.2832
        const h = rnd()
        const r = 3 * Math.sqrt(1 - h * h)
        add(gx + Math.cos(a) * r, RY + h * 2, gz + Math.sin(a) * r, C.silver, 0.6, G.structure)
      }
  // The parapet's stepped crenellations along the front and the side.
  const merlon = (x: number, z: number, alongX: boolean) => {
    for (let i = 0; i < 9; i++) {
      const u = rnd() - 0.5
      const h = 1.4 * (1 - Math.abs(u) * 1.8) * (Math.abs(u) < 0.18 ? 1 : 0.62)
      add(x + (alongX ? u * 1.4 : 0), RY + rnd() * h, z + (alongX ? 0 : u * 1.4), C.cream, 0.75, G.structure)
    }
  }
  for (let x = -52; x <= 18; x += 1.6) merlon(x, 9.5, true)
  for (let z = -48; z <= 9.5; z += 1.6) merlon(18.5, z, false)
  // The front facade: two tiers of pointed arches, a lamp in each.
  for (let bx = -52; bx < 18; bx += 6) {
    line([bx, 0, 9.5], [bx, 6, 9.5], 12, C.cream, 0.6)
    for (let i = 0; i < 22; i++) {
      const u = rnd()
      add(bx + 6 * u, 6 + 2.2 * Math.pow(Math.sin(Math.PI * u), 0.55), 9.5, C.cream, 0.6, G.structure)
    }
    for (let i = 0; i < 10; i++) {
      const u = rnd()
      add(bx + 1.5 + 3 * u, 10.6 + Math.pow(Math.sin(Math.PI * u), 0.5), 9.5, C.cream, 0.5, G.structure)
    }
    line([bx, 9, 9.5], [bx + 6, 9, 9.5], 10, C.cream, 0.4)
    add(bx + 3, 4.6, 9.3, C.lamp, 1, G.structure)
    add(bx + 3, 10.4, 9.3, C.lamp, 0.8, G.structure)
  }
  // Four minarets: square base, octagonal shaft, three balconies, a slim top and the gold crescent (shorter than life).
  for (const [cx, cz] of [
    [12, -15],
    [-52, 9.5],
    [18.5, 9.5],
    [-30, -48],
  ]) {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line([cx + sx * 2.6, 0, cz + sz * 2.6], [cx + sx * 2.6, 17, cz + sz * 2.6], 14, C.cream, 0.7)
    for (let i = 0; i < 120; i++) {
      const k = rnd() * 8
      const f = Math.floor(k)
      const u = k - f
      const a0 = (f / 8) * 6.2832
      const a1 = ((f + 1) / 8) * 6.2832
      add(cx + (Math.cos(a0) * (1 - u) + Math.cos(a1) * u) * 2.2, 17 + rnd() * 23, cz + (Math.sin(a0) * (1 - u) + Math.sin(a1) * u) * 2.2, C.cream, 0.65, G.structure)
    }
    for (const [y, r] of [
      [40, 3.4],
      [54, 3],
      [62, 2.4],
    ]) {
      ring(cx, y, cz, r, 34, C.gold, 0.95)
      ring(cx, y + 1.1, cz, r, 20, C.cream, 0.75)
    }
    cyl(cx, cz, 1.9, 41, 54, 44, C.cream, 0.65)
    cyl(cx, cz, 1.5, 55, 62, 26, C.cream, 0.65)
    cyl(cx, cz, 1.1, 63, 66.5, 16, C.cream, 0.7)
    for (let i = 0; i < 40; i++) {
      const h = rnd()
      const a = rnd() * 6.2832
      const r = 1.25 * Math.sqrt(1 - h * h)
      add(cx + Math.cos(a) * r, 66.5 + h * 2.4, cz + Math.sin(a) * r, C.cream, 0.9, G.structure)
    }
    line([cx, 68.9, cz], [cx, 71, cz], 10, C.gold, 1)
    crescent(cx, 71.8, cz, 0.7, 16, C.gold)
  }
  // The courtyard umbrellas, drawn open; the shader folds them round their poles until a recitation plays.
  for (const cz of [22, 36, 50])
    for (const cx of [-42, -28, -14, 0, 14]) {
      line([cx, 0, cz], [cx, 13.5, cz], 26, C.silver, 0.7)
      for (let i = 0; i < 230; i++) {
        const u = (rnd() * 2 - 1) * 9
        let v = (rnd() * 2 - 1) * 9
        const rib = rnd() < 0.3
        if (rib) v = rnd() < 0.5 ? u * (rnd() < 0.5 ? 1 : -1) : 0
        const m = Math.max(Math.abs(u), Math.abs(v)) / 9
        add(cx + u, 14 + 2.6 * Math.pow(m, 1.35), cz + v, rib ? C.white : C.cream, rib ? 0.85 : 0.5, G.umbrella, cx, cz)
      }
    }
  // Worshippers sitting in straight rows across the courtyard.
  for (let z = 13; z < 58; z += 1.3)
    for (let i = 0; i < 34; i++) {
      const x = -52 + rnd() * 74
      if (rnd() < 0.15) continue
      add(x, 0.35, z, C.white, 0.6, G.rows)
      add(x, 0.85, z, C.white, 0.7, G.rows)
    }
  // Noor rising from the Green Dome while the recitation plays.
  for (let i = 0; i < 800; i++) {
    const t = rnd() * 6.2832
    const r = Math.sqrt(rnd()) * 8
    add(Math.cos(t) * r, D0 + DH + rnd() * 30, Math.sin(t) * r, rnd() < 0.5 ? C.greenHi : C.cream, 0.85, G.noor)
  }
  return P
}

function dust(rnd: () => number, n: number): Pt[] {
  return Array.from({ length: n }, () => [(rnd() - 0.5) * 220, rnd() * 110, (rnd() - 0.5) * 220, ...C.cream, 0.28, G.dust, 0, 0] as Pt)
}

/** The two scenes, paired point by point: the shorter is filled with dust, and Madinah is shuffled so each point travels. */
export function pairs(seed = 11): { A: Pt[]; B: Pt[] } {
  const rnd = seeded(seed)
  const A = makkah(rnd)
  const B = madinah(rnd)
  const n = Math.max(A.length, B.length) + 1200
  A.push(...dust(rnd, n - A.length))
  B.push(...dust(rnd, n - B.length))
  for (let i = n - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0
    ;[B[i], B[j]] = [B[j], B[i]]
  }
  return { A, B }
}

/** Dust and the faint floors go first when a phone gets fewer points; the buildings and people stay. */
const THIN: number[] = [G.dust, G.floorMakkah, G.floorMadinah]
const thin = (g: number) => THIN.includes(g)

/** Picks `budget` of the `n` pairs: every pair when it fits; otherwise the thin pairs (down to a fifth of them) then the rest, each evenly spread. */
export function choose(groupsA: number[], groupsB: number[], budget: number): number[] {
  const n = groupsA.length
  if (budget >= n) return Array.from({ length: n }, (_, i) => i)
  const low: number[] = []
  const high: number[] = []
  for (let i = 0; i < n; i++) (thin(groupsA[i]) && thin(groupsB[i]) ? low : high).push(i)
  const lowKeep = Math.min(low.length, Math.max(Math.ceil(low.length * 0.2), budget - high.length))
  const highKeep = Math.min(high.length, budget - lowKeep)
  const every = (list: number[], k: number) => Array.from({ length: k }, (_, i) => list[Math.floor((i * list.length) / k)])
  return [...every(low, lowKeep), ...every(high, highKeep)]
}

// Per point, packed for the GPU: aA xyz, aB xyz, colour A rgba, colour B rgba, aR (delay, size, group A,
// group B), aX (A's p1, 0, B's p1, B's p2).
export const STRIDE = 22

/** The whole cloud, at most `budget` points, ready for the GPU. */
export function buildScene(budget = Infinity, seed = 11): { data: Float32Array; count: number; total: number } {
  const { A, B } = pairs(seed)
  const keep = choose(
    A.map((p) => p[7]),
    B.map((p) => p[7]),
    budget,
  )
  const rnd = seeded(seed + 1)
  const data = new Float32Array(keep.length * STRIDE)
  keep.forEach((k, i) => {
    const a = A[k]
    const b = B[k]
    const d = rnd()
    data.set([a[0], a[1], a[2], b[0], b[1], b[2], a[3], a[4], a[5], a[6], b[3], b[4], b[5], b[6], d, (d * 7.31) % 1, a[7], b[7], a[8], 0, b[8], b[9]], i * STRIDE)
  })
  return { data, count: keep.length, total: A.length }
}

/**
 * How strongly the scene breathes for the prayers: a slow swell from ten minutes before the next one, growing
 * as it nears, and full light for the first minute after a prayer's time. Minutes `wait` (to the next) and
 * `since` (the last began); `t` in seconds.
 */
export function prayerPulse(wait: number, since: number, t: number): number {
  if (since >= 0 && since < 1) return 1
  if (wait > 10 || wait <= 0) return 0
  return (1 - wait / 10) * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 4))
}
