'use strict'
// Al Mauiza: the Haramain as points of light. Units are metres, origin at the Kaaba / the Green Dome, y up.
// Each point record: [x, y, z, r, g, b, a, group, p1, p2]
// Groups: 0 dust, 1 structure, 2 tawaf (Makkah), 3 floor, 4 floor (Madinah), 5 umbrella, 6 worshippers in rows, 7 noor (rises while recitation plays)

let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const C = {
  cloth: [0.3, 0.29, 0.28], gold: [0.96, 0.76, 0.34], goldDim: [0.55, 0.42, 0.18], marble: [0.93, 0.91, 0.87],
  cream: [0.93, 0.88, 0.78], silver: [0.82, 0.84, 0.87], white: [0.96, 0.95, 0.92], dark: [0.26, 0.25, 0.27],
  green: [0.3, 0.68, 0.36], greenHi: [0.56, 0.86, 0.5], greenDk: [0.2, 0.47, 0.26], lamp: [1, 0.82, 0.5], clockGreen: [0.45, 0.95, 0.55],
}
const add = (arr, x, y, z, c, a, g, p1 = 0, p2 = 0) => arr.push([x, y, z, c[0], c[1], c[2], a, g, p1, p2])
const line = (arr, a, b, n, c, al, g = 1) => { for (let i = 0; i < n; i++) { const t = rnd(); add(arr, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, c, al, g) } }
const ring = (arr, cx, y, cz, r, n, c, al, g = 1) => { for (let i = 0; i < n; i++) { const t = rnd() * 6.2832; add(arr, cx + Math.cos(t) * r, y, cz + Math.sin(t) * r, c, al, g) } }
const cyl = (arr, cx, cz, r, y0, y1, n, c, al, g = 1) => { for (let i = 0; i < n; i++) { const t = rnd() * 6.2832; add(arr, cx + Math.cos(t) * r, y0 + rnd() * (y1 - y0), cz + Math.sin(t) * r, c, al, g) } }
const crescent = (arr, cx, y, cz, s, n, c) => { for (let i = 0; i < n; i++) { const t = -0.4 + rnd() * 3.94; const k = rnd() < 0.5 ? 1 : 0.72; add(arr, cx + Math.cos(t) * s * k, y + Math.sin(t) * s * k + (k < 1 ? s * 0.18 : 0), cz, c, 1, 1) } }

// ---------------- Makkah ----------------
const KW = 11.03 / 2, KD = 12.86 / 2, KH = 13.1
function kaabaFacePoint(face, s, y) {
  // face 0: +z (the door face), 1: -z (Hijr Ismail side), 2: +x, 3: -x. s is metres along the face.
  if (face === 0) return [s, y, KD + 0.03]
  if (face === 1) return [-s, y, -KD - 0.03]
  if (face === 2) return [KW + 0.03, y, -s]
  return [-KW - 0.03, y, s]
}
function kaabaColour(face, s, y) {
  const half = face < 2 ? KW : KD
  // The hizam: the gold band of Quranic script two thirds of the way up.
  if (y > 8.55 && y < 9.75) {
    if (y < 8.66 || y > 9.64) return [C.gold, 1]
    const script = Math.sin(s * 6.3) * Math.sin(y * 15) + Math.sin(s * 2.7 + y * 9) * 0.8 + Math.sin(s * 13.1) * 0.35
    return script > -0.15 ? [C.gold, 1] : [C.goldDim, 0.55]
  }
  // The door and its curtain, the sitara, on the north-east face, nearer the Black Stone corner.
  if (face === 0) {
    const dx = Math.abs(s - 2.35)
    if (dx < 0.95 && y > 2.2 && y < 5.55) return [C.gold, 1]
    if (dx < 1.7 && y > 1.85 && y < 7.9) {
      const pat = Math.sin(s * 9) * Math.sin(y * 7) + Math.sin((s + y) * 4)
      return pat > 0 ? [C.gold, 0.95] : [C.goldDim, 0.7]
    }
  }
  // Lamp motifs (qanadil) and the corner panels under the band.
  if (y > 6.05 && y < 7.95) {
    for (const cx of [-half * 0.62, 0, half * 0.62]) {
      if (face === 0 && Math.abs(cx - 2.35) < 2.2) continue
      const dx = s - cx
      if (Math.hypot(dx, (y - 7.25) * 1.15) < 0.42 || (Math.abs(dx) < 0.07 && y < 6.85) || (Math.abs(dx) < 0.3 && Math.abs(y - 6.82) < 0.06)) return [C.gold, 1]
    }
  }
  // The cloth: black with the faint woven script; folds catch a little light.
  const weave = 0.75 + 0.25 * Math.sin(s * 11 + Math.sin(y * 3) * 2) * Math.sin(y * 17)
  return [[C.cloth[0] * weave + 0.05, C.cloth[1] * weave + 0.05, C.cloth[2] * weave + 0.055], 0.9]
}
function makkah() {
  const P = []
  // Kaaba walls, with extra points where the gold is, so the script reads.
  for (let i = 0; i < 7600; i++) {
    const face = i % 4, half = face < 2 ? KW : KD
    let s = (rnd() * 2 - 1) * half, y = 0.35 + rnd() * (KH - 0.35)
    if (i % 3 === 0) y = 8.55 + rnd() * 1.2
    if (i % 7 === 0 && face === 0) { s = 2.35 + (rnd() * 2 - 1) * 1.7; y = 1.85 + rnd() * 6.05 }
    const [x, yy, z] = kaabaFacePoint(face, s, y), [c, a] = kaabaColour(face, s, y)
    add(P, x, yy, z, c, a, 1)
  }
  // Roof edge and roof.
  for (let i = 0; i < 380; i++) { const t = rnd() * 4, f = Math.floor(t), u = (t - f) * 2 - 1
    const [x, , z] = kaabaFacePoint(f, u * (f < 2 ? KW : KD), 0); add(P, x, KH, z, C.cream, 0.55, 1) }
  for (let i = 0; i < 160; i++) add(P, (rnd() * 2 - 1) * KW, KH, (rnd() * 2 - 1) * KD, C.cloth, 0.5, 1)
  // Corner edges, so the cube holds its shape.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(P, [sx * KW, 0.3, sz * KD], [sx * KW, KH, sz * KD], 70, [0.42, 0.4, 0.38], 0.9)
  // Shadharwan: the sloping marble skirt.
  for (let i = 0; i < 520; i++) { const t = rnd() * 4, f = Math.floor(t), u = (t - f) * 2 - 1, out = rnd() * 0.45
    const [x, , z] = kaabaFacePoint(f, u * (f < 2 ? KW : KD), 0), nx = f === 2 ? 1 : f === 3 ? -1 : 0, nz = f === 0 ? 1 : f === 1 ? -1 : 0
    add(P, x + nx * out, 0.35 - out * 0.7, z + nz * out, C.marble, 0.75, 1) }
  // The Black Stone in its silver frame, on the eastern corner.
  for (let i = 0; i < 70; i++) { const t = rnd() * 6.2832, r = 0.34 + rnd() * 0.06
    add(P, KW + 0.1 + Math.cos(t) * r * 0.7, 1.5 + Math.sin(t) * r, KD + 0.1 + Math.cos(t) * r * 0.7, C.silver, 1, 1) }
  // The golden rain spout (Mizab) over Hijr Ismail.
  line(P, [0, KH - 0.15, -KD], [0, KH - 0.4, -KD - 1.1], 50, C.gold, 1)
  // Hijr Ismail: the low semicircular marble wall.
  for (let i = 0; i < 1200; i++) {
    const phi = Math.PI * (0.08 + rnd() * 0.84), w = (rnd() * 2 - 1) * 0.75
    const rx = 5.4 + w, rz = 8.2 + w, top = rnd() < 0.35
    add(P, Math.cos(phi) * rx, top ? 1.32 : rnd() * 1.3, -KD - 0.4 - Math.sin(phi) * rz, C.marble, top ? 0.95 : 0.6, 1)
  }
  // Maqam Ibrahim: the gilded cage with its small dome, in front of the door.
  const mx = 2.35, mz = KD + 10.5
  cyl(P, mx, mz, 0.95, 0, 0.35, 70, C.marble, 0.8)
  for (let k = 0; k < 10; k++) { const t = (k / 10) * 6.2832; line(P, [mx + Math.cos(t) * 0.62, 0.35, mz + Math.sin(t) * 0.62], [mx + Math.cos(t) * 0.62, 2.0, mz + Math.sin(t) * 0.62], 12, C.gold, 1) }
  for (const y of [0.4, 1.2, 2.0]) ring(P, mx, y, mz, 0.64, 40, C.gold, 1)
  for (let i = 0; i < 120; i++) { const t = rnd() * 6.2832, h = rnd(), r = 0.64 * Math.sqrt(1 - h * h)
    add(P, mx + Math.cos(t) * r, 2.0 + h * 0.6, mz + Math.sin(t) * r, C.gold, 1, 1) }
  line(P, [mx, 2.6, mz], [mx, 3.0, mz], 14, C.gold, 1)
  // The mataf floor: white marble, faint.
  for (let i = 0; i < 2400; i++) { const r = Math.sqrt(rnd() * (48 * 48 - 7 * 7) + 49), t = rnd() * 6.2832
    add(P, Math.cos(t) * r, 0, Math.sin(t) * r, C.marble, 0.1, 3) }
  // Tawaf: people circling counter-clockwise, slower further out. Three points each: feet, body, head.
  for (let n = 0; n < 2500; n++) {
    const r = 8.6 + 35 * Math.pow(rnd(), 1.5), t = rnd() * 6.2832, x = Math.cos(t) * r, z = Math.sin(t) * r
    if (z < -KD && Math.abs(x) < 6.2 && z > -KD - 9.4) continue
    if (Math.hypot(x - mx, z - mz) < 1.8) continue
    const speed = (0.62 / Math.pow(r, 0.72)) * (0.85 + rnd() * 0.3), dark = rnd() < 0.2
    for (const y of [0.3, 0.95, 1.55]) add(P, x + (rnd() - 0.5) * 0.25, y + (rnd() - 0.5) * 0.15, z + (rnd() - 0.5) * 0.25, dark ? C.dark : C.white, dark ? 0.45 : 0.78, 2, speed)
  }
  // The mataf galleries: three levels of arches in a ring, lamps glowing under each.
  const bays = 64
  for (let b = 0; b < bays; b++) {
    const t0 = (b / bays) * 6.2832, t1 = ((b + 1) / bays) * 6.2832, R = 53
    for (const y0 of [0, 9, 18]) {
      const p = (t) => [Math.cos(t) * R, Math.sin(t) * R]
      const [x0, z0] = p(t0)
      line(P, [x0, y0, z0], [x0, y0 + 6, z0], 9, C.cream, 0.6)
      for (let i = 0; i < 13; i++) { const u = rnd(), t = t0 + (t1 - t0) * u, rise = 2.6 * Math.pow(Math.sin(Math.PI * u), 0.6)
        const [x, z] = p(t); add(P, x, y0 + 6 + rise, z, C.cream, 0.55, 1) }
      for (let i = 0; i < 6; i++) { const t = t0 + (t1 - t0) * rnd(), [x, z] = p(t); add(P, x, y0 + 8.7, z, C.cream, 0.4, 1) }
      const [lx, lz] = p((t0 + t1) / 2); add(P, lx * 0.985, y0 + 4.8, lz * 0.985, C.lamp, 1, 1)
    }
  }
  // The minarets of Masjid al-Haram (heights drawn shorter than life so they fit the frame).
  for (let k = 0; k < 6; k++) {
    const t = (k / 6) * 6.2832 + 0.26, cx = Math.cos(t) * 80, cz = Math.sin(t) * 80
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(P, [cx + sx * 3, 0, cz + sz * 3], [cx + sx * 3, 18, cz + sz * 3], 14, C.cream, 0.6)
    cyl(P, cx, cz, 2.3, 18, 62, 110, C.cream, 0.6)
    for (const y of [32, 47, 62]) { ring(P, cx, y, cz, 3.3, 30, C.gold, 0.95); ring(P, cx, y + 1.2, cz, 3.3, 18, C.cream, 0.7) }
    cyl(P, cx, cz, 1.5, 63, 69, 24, C.cream, 0.7)
    for (let i = 0; i < 30; i++) { const h = rnd(), a = rnd() * 6.2832, r = 1.5 * (1 - h); add(P, cx + Math.cos(a) * r, 69 + h * 6, cz + Math.sin(a) * r, C.gold, 1, 1) }
    crescent(P, cx, 77, cz, 0.9, 16, C.gold)
  }
  // The clock tower behind the Haram: the shaft, four clock faces, the gilded spire and crescent.
  const tx = -74, tz = -152
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(P, [tx + sx * 14, 0, tz + sz * 14], [tx + sx * 13, 150, tz + sz * 13], 90, C.cream, 0.5)
  for (let i = 0; i < 340; i++) { const f = rnd() * 4 | 0, u = rnd() * 2 - 1, y = rnd() * 150, s = 14 - y / 150
    const x = f < 2 ? u * s : f === 2 ? s : -s, z = f < 2 ? (f ? s : -s) : u * s
    if (Math.floor(y / 4) % 2 === 0 && rnd() < 0.6) add(P, tx + x, y, tz + z, C.lamp, 0.45, 1) }
  for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const cx = tx + nx * 13.2, cz = tz + nz * 13.2, side = [nz, -nx]
    for (let i = 0; i < 160; i++) { const t = rnd() * 6.2832, r = rnd() < 0.7 ? 10.5 : 9.6; add(P, cx + side[0] * Math.cos(t) * r, 128 + Math.sin(t) * r, cz + side[1] * Math.cos(t) * r, C.white, 0.9, 1) }
    for (let h = 0; h < 12; h++) { const t = (h / 12) * 6.2832; for (let j = 0; j < 4; j++) { const r = 8 + j * 0.4; add(P, cx + side[0] * Math.cos(t) * r, 128 + Math.sin(t) * r, cz + side[1] * Math.cos(t) * r, C.clockGreen, 1, 1) } }
  }
  for (let i = 0; i < 160; i++) { const h = rnd(), a = rnd() * 6.2832, r = 6 * Math.pow(1 - h, 1.4); add(P, tx + Math.cos(a) * r, 150 + h * 38, tz + Math.sin(a) * r, C.gold, 0.95, 1) }
  crescent(P, tx, 193, tz, 3.2, 40, C.gold)
  // Noor: light that rises from the Kaaba while the recitation plays.
  for (let i = 0; i < 800; i++) { const t = rnd() * 6.2832, r = Math.sqrt(rnd()) * 9
    add(P, Math.cos(t) * r * 0.8, KH + rnd() * 34, Math.sin(t) * r, rnd() < 0.5 ? C.gold : C.cream, 0.85, 7) }
  return P
}

// ---------------- Madinah ----------------
function madinah() {
  const P = []
  const RY = 13 // roof level
  const DR = 7.2, D0 = RY + 7, RHO = DR * 1.8, THM = Math.acos((RHO - DR) / RHO), DH = RHO * Math.sin(THM)
  // The Green Dome over the Prophet's chamber, peace be upon him: square base, octagonal drum, the tall dome, ribs, finial.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(P, [sx * 9, RY, sz * 9], [sx * 9, RY + 2, sz * 9], 12, C.cream, 0.7)
  for (let i = 0; i < 260; i++) { const f = rnd() * 4 | 0, u = (rnd() * 2 - 1) * 9, y = RY + rnd() * 2
    add(P, f < 2 ? u : f === 2 ? 9 : -9, y, f < 2 ? (f ? 9 : -9) : u, C.green, 0.85, 1) }
  // Drum: octagonal, with tall arched windows, lit from inside.
  for (let i = 0; i < 900; i++) {
    const k = rnd() * 8, f = Math.floor(k), u = k - f, a0 = (f / 8) * 6.2832, a1 = ((f + 1) / 8) * 6.2832, R = DR + 0.05
    const x = Math.cos(a0) * R * (1 - u) + Math.cos(a1) * R * u, z = Math.sin(a0) * R * (1 - u) + Math.sin(a1) * R * u, y = RY + 2 + rnd() * (D0 - RY - 2)
    const wy = y - (RY + 3.2), win = Math.abs(u - 0.5) < 0.13 && wy > 0 && (wy < 2.2 || Math.hypot((u - 0.5) / 0.13, (wy - 2.2) / 0.9) < 1)
    add(P, x, y, z, win ? C.lamp : C.green, win ? 1 : 0.85, 1)
  }
  ring(P, 0, D0, 0, DR + 0.25, 160, C.gold, 0.9)
  // The dome: a pointed (two-centred) profile, vertical where it meets the drum, rising to its point.
  for (let i = 0; i < 3800; i++) {
    const th = Math.sqrt(rnd()) * THM, a = rnd() * 6.2832
    const r = DR - RHO + RHO * Math.cos(th), y = D0 + RHO * Math.sin(th)
    const lit = 0.72 + 0.28 * Math.max(0, Math.cos(a - 0.8)) * (0.6 + 0.4 * Math.cos(th)), rib = Math.abs(((a / 6.2832) * 24) % 1 - 0.5) > 0.47
    const c = rib ? [C.green[0] * 1.25, C.green[1] * 1.2, C.green[2] * 1.2] : [C.green[0] * lit, C.green[1] * lit, C.green[2] * lit]
    add(P, Math.cos(a) * (r + 0.04), y, Math.sin(a) * (r + 0.04), c, 0.95, 1)
  }
  const TOP = D0 + DH
  line(P, [0, TOP, 0], [0, TOP + 4.2, 0], 40, C.gold, 1)
  for (const [y, r] of [[TOP + 1.3, 0.5], [TOP + 2.6, 0.38]]) for (let i = 0; i < 40; i++) { const a = rnd() * 6.2832, b = Math.acos(rnd() * 2 - 1)
    add(P, Math.cos(a) * Math.sin(b) * r, y + Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r, C.gold, 1, 1) }
  crescent(P, 0, TOP + 4.9, 0, 0.75, 30, C.gold)
  // The silver dome beside it.
  cyl(P, -15, -2, 4, RY, RY + 2.2, 120, C.silver, 0.6)
  for (let i = 0; i < 700; i++) { const t = rnd(), a = rnd() * 6.2832, r = 4 * Math.pow(1 - t, 0.55)
    add(P, -15 + Math.cos(a) * r, RY + 2.2 + t * 5.5, -2 + Math.sin(a) * r, C.silver, 0.75, 1) }
  line(P, [-15, RY + 7.7, -2], [-15, RY + 9.2, -2], 14, C.gold, 1)
  // The roof: faint, with rows of the small sliding domes.
  for (let i = 0; i < 1300; i++) add(P, -52 + rnd() * 70, RY, -48 + rnd() * 57.5, C.cream, 0.08, 4)
  for (let gx = -46; gx <= -22; gx += 8) for (let gz = -42; gz <= -10; gz += 8) for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.2832, h = rnd(), r = 3 * Math.sqrt(1 - h * h); add(P, gx + Math.cos(a) * r, RY + h * 2, gz + Math.sin(a) * r, C.silver, 0.6, 1) }
  // The parapet's stepped crenellations along the front and the side.
  const merlon = (x, z, dirX) => { for (let i = 0; i < 9; i++) { const u = rnd() - 0.5, h = 1.4 * (1 - Math.abs(u) * 1.8) * (Math.abs(u) < 0.18 ? 1 : 0.62)
    add(P, x + (dirX ? u * 1.4 : 0), RY + rnd() * h, z + (dirX ? 0 : u * 1.4), C.cream, 0.75, 1) } }
  for (let x = -52; x <= 18; x += 1.6) merlon(x, 9.5, true)
  for (let z = -48; z <= 9.5; z += 1.6) merlon(18.5, z, false)
  // The front facade: two tiers of pointed arches, a lamp in each.
  for (let bx = -52; bx < 18; bx += 6) {
    line(P, [bx, 0, 9.5], [bx, 6, 9.5], 12, C.cream, 0.6)
    for (let i = 0; i < 22; i++) { const u = rnd(), x = bx + 6 * u, rise = 2.2 * Math.pow(Math.sin(Math.PI * u), 0.55); add(P, x, 6 + rise, 9.5, C.cream, 0.6, 1) }
    for (let i = 0; i < 10; i++) { const u = rnd(), x = bx + 1.5 + 3 * u, rise = 1 * Math.pow(Math.sin(Math.PI * u), 0.5); add(P, x, 10.6 + rise, 9.5, C.cream, 0.5, 1) }
    line(P, [bx, 9, 9.5], [bx + 6, 9, 9.5], 10, C.cream, 0.4)
    add(P, bx + 3, 4.6, 9.3, C.lamp, 1, 1); add(P, bx + 3, 10.4, 9.3, C.lamp, 0.8, 1)
  }
  // The minarets: square base, octagonal shaft, three balconies, then a slim top with the gold crescent (drawn shorter than life).
  for (const [cx, cz] of [[12, -15], [-52, 9.5], [18.5, 9.5], [-30, -48]]) {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(P, [cx + sx * 2.6, 0, cz + sz * 2.6], [cx + sx * 2.6, 17, cz + sz * 2.6], 14, C.cream, 0.7)
    for (let i = 0; i < 120; i++) { const k = rnd() * 8, f = Math.floor(k), u = k - f, a0 = (f / 8) * 6.2832, a1 = ((f + 1) / 8) * 6.2832
      add(P, cx + (Math.cos(a0) * (1 - u) + Math.cos(a1) * u) * 2.2, 17 + rnd() * 23, cz + (Math.sin(a0) * (1 - u) + Math.sin(a1) * u) * 2.2, C.cream, 0.65, 1) }
    for (const [y, r] of [[40, 3.4], [54, 3], [62, 2.4]]) { ring(P, cx, y, cz, r, 34, C.gold, 0.95); ring(P, cx, y + 1.1, cz, r, 20, C.cream, 0.75) }
    cyl(P, cx, cz, 1.9, 41, 54, 44, C.cream, 0.65); cyl(P, cx, cz, 1.5, 55, 62, 26, C.cream, 0.65); cyl(P, cx, cz, 1.1, 63, 66.5, 16, C.cream, 0.7)
    for (let i = 0; i < 40; i++) { const h = rnd(), a = rnd() * 6.2832, r = 1.25 * Math.sqrt(1 - h * h); add(P, cx + Math.cos(a) * r, 66.5 + h * 2.4, cz + Math.sin(a) * r, C.cream, 0.9, 1) }
    line(P, [cx, 68.9, cz], [cx, 71, cz], 10, C.gold, 1); crescent(P, cx, 71.8, cz, 0.7, 16, C.gold)
  }
  // The courtyard umbrellas: drawn open; while nothing plays they fold down around their poles.
  for (const cz of [22, 36, 50]) for (const cx of [-42, -28, -14, 0, 14]) {
    line(P, [cx, 0, cz], [cx, 13.5, cz], 26, C.silver, 0.7)
    for (let i = 0; i < 230; i++) {
      let u = (rnd() * 2 - 1) * 9, v = (rnd() * 2 - 1) * 9
      const rib = rnd() < 0.3
      if (rib) { if (rnd() < 0.5) v = u * (rnd() < 0.5 ? 1 : -1); else v = 0 }
      const m = Math.max(Math.abs(u), Math.abs(v)) / 9
      add(P, cx + u, 14 + 2.6 * Math.pow(m, 1.35), cz + v, rib ? C.white : C.cream, rib ? 0.85 : 0.5, 5, cx, cz)
    }
  }
  // Worshippers sitting in straight rows across the courtyard.
  for (let z = 13; z < 58; z += 1.3) for (let i = 0; i < 34; i++) {
    const x = -52 + rnd() * 74; if (rnd() < 0.15) continue
    add(P, x, 0.35, z, C.white, 0.6, 6); add(P, x, 0.85, z, C.white, 0.7, 6)
  }
  // Noor rising from the Green Dome while the recitation plays.
  for (let i = 0; i < 800; i++) { const t = rnd() * 6.2832, r = Math.sqrt(rnd()) * 8
    add(P, Math.cos(t) * r, D0 + DH + rnd() * 30, Math.sin(t) * r, rnd() < 0.5 ? C.greenHi : C.cream, 0.85, 7) }
  return P
}

function dust(n) { const P = []; for (let i = 0; i < n; i++) add(P, (rnd() - 0.5) * 220, rnd() * 110, (rnd() - 0.5) * 220, C.cream, 0.28, 0); return P }

function buildScene() {
  const A = makkah(), B = madinah(), N = Math.max(A.length, B.length) + 1200
  A.push(...dust(N - A.length)); B.push(...dust(N - B.length))
  for (let i = N - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = B[i]; B[i] = B[j]; B[j] = t }
  return { A, B, N }
}
if (typeof module !== 'undefined') module.exports = { buildScene }
