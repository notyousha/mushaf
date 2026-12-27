// cine/app/sceneGeometry.ts
var TAU = Math.PI * 2;
var FLOOR = 13200;
var BODY = 17e3;
var AROUND = 12500;
var DUST = 500;
var GOLD = [1, 0.81, 0.47];
var CREAM = [0.97, 0.91, 0.79];
var CLOTH = [0.5, 0.5, 0.62];
var MARBLE = [0.97, 0.95, 0.9];
var SILVER = [0.86, 0.9, 0.96];
var LAMP = [1, 0.83, 0.52];
var GREEN = [0.24, 0.88, 0.5];
var GREENHI = [0.55, 0.97, 0.63];
var PALE = [0.74, 0.92, 0.8];
var WHITE = [0.95, 0.98, 1];
var STONE = [0.93, 0.8, 0.68];
var ROSE = [0.92, 0.6, 0.45];
var LAPIS = [0.45, 0.66, 1];
var ICE = [0.8, 0.88, 1];
var G = { dust: 0, solid: 1, floor: 2, umbrella: 3, bar: 4, tower: 5, lamp: 6, road: 7, leaf: 8 };
var STRIDE = 11;
function rng(seed) {
  let b = seed;
  return () => {
    let a = b = b + 1831565813 >>> 0;
    a = Math.imul(a ^ a >>> 15, 1 | a);
    a ^= a + Math.imul(a ^ a >>> 7, 61 | a);
    return ((a ^ a >>> 14) >>> 0) / 4294967296;
  };
}
var DOMEP = [1, 0.994, 0.978, 0.945, 0.89, 0.805, 0.69, 0.555, 0.41, 0.255, 0.1];
var leg = (s, t) => [s * 3.7 * (1 - t), 0.3 + 1.2 * t, 0.36 + 0.84 * (1 - t) ** 1.3];
var page = (side, u, v) => [side * (0.03 + 1.5 * u), 1.58 + 0.66 * u + 0.2 * Math.sin(u * 2.9), v * (0.74 + 0.36 * u)];
function rock(x, z) {
  const r = Math.hypot(x * 0.92, z * 1.08), a = Math.atan2(z, x);
  const cone = 2.9 * Math.max(0, 1 - r / 3.9) ** 1.35 + 0.5 * Math.exp(-((r / 0.62) ** 2));
  const rib = 0.16 * Math.sin(a * 7 + r * 1.7) + 0.09 * Math.sin(a * 13 - r * 3.1) + 0.05 * Math.sin(x * 9.1 + z * 7.3) + 0.035 * Math.sin(x * 17 - z * 13);
  return Math.max(0, cone + rib * Math.min(1, cone));
}
var CAVE = [-0.34, 0.62];
function starAt(n) {
  const a = (n - 1) * 2.39996, r = 2.75 * Math.sqrt((n - 0.4) / 114);
  return [r * Math.cos(a) * 1.12, 2.45 + r * Math.sin(a) * 0.86, -0.12 * r * r];
}
function buildWorld(name, k = 1, finished = /* @__PURE__ */ new Set(), lanterns = false) {
  const c = rng({ mk: 8287, md: 9264, st: 7310, hi: 6105, sk: 1140 }[name]);
  const out = [];
  const put = (x, y, z, col, a, g = G.solid, spin = 0, px = 0, pz = 0) => void out.push([x, y, z, col[0], col[1], col[2], a, g, spin, px, pz]);
  const sect = (n, fn) => {
    const end = out.length + Math.round(n * k);
    let guard = 0;
    while (out.length < end && guard++ < n * 6) fn();
    out.length = Math.min(out.length, end);
  };
  const pick = (list) => {
    let u = c() * list.reduce((t, l) => t + l[0], 0);
    for (const [p, fn] of list) {
      if (u < p) return fn();
      u -= p;
    }
    return list[0][1]();
  };
  const rnd = (a, b) => a + (b - a) * c();
  const lit = (nx, ny, nz) => (0.42 + 0.58 * Math.max(0, 0.42 * nx + 0.58 * ny + 0.7 * nz)) * (nz < -0.25 ? 0.3 : 1);
  const crescent = (x, y, z, s) => {
    let u, v;
    do {
      u = rnd(-s, s);
      v = rnd(-s, s);
    } while (u * u + v * v > s * s || u * u + (v - 0.42 * s) ** 2 < s * s * 0.7);
    put(x + u, y + v, z, GOLD, 1);
  };
  const arch = (w, foot, h, top) => {
    const e = (top - h) * 1.25, t = c() * (2 * (h - foot) + 2 * e);
    if (t < h - foot) return [-w / 2, foot + t];
    if (t < h - foot + e) {
      const q = (t - h + foot) / e;
      return [-(w / 2) * (1 - q * q * 0.9 - q * 0.1), h + (top - h) * (1 - (1 - q) ** 1.6)];
    }
    if (t < h - foot + 2 * e) {
      const q = (t - h + foot - e) / e;
      return [w / 2 * (1 - (1 - q) ** 2 * 0.9 - (1 - q) * 0.1), h + (top - h) * (1 - q ** 1.6)];
    }
    return [w / 2, foot + (t - (h - foot) - 2 * e)];
  };
  const RINGS = 24, PER = Math.round(FLOOR * k / RINGS);
  if (name === "mk") {
    for (let r = 0; r < RINGS; r++) {
      const R = 2.72 + 0.285 * r, d = r / (RINGS - 1), spin = r < 11 ? 0.16 * (1 - r / 15) : 0.03;
      for (let i = 0; i < PER; i++) {
        const t = (i + 0.6 * c()) / PER * TAU, q = R + (c() - 0.5) * 0.06;
        put(Math.cos(t) * q, 0.02 + 0.03 * c(), Math.sin(t) * q, [1, 0.94 - 0.08 * d, 0.82 - 0.15 * d], 0.56 - 0.26 * d, G.floor, spin);
      }
    }
    const w = 1, D = 0.87, H = 2.25, S = 0.6;
    const face = (f, s, o = 0) => f === 0 ? [s * w, D + o] : f === 1 ? [-s * w, -D - o] : f === 2 ? [w + o, -s * D] : [-w - o, s * D];
    const on = (f, s, y, col, a, o = 8e-3) => {
      const [x, z] = face(f, s, o);
      put(x, y, z, col, a, G.solid, 0, S);
    };
    const weave = (a, b) => Math.sin(a * 61 + Math.sin(b * 90) * 1.6) * Math.sin(b * 150 + Math.sin(a * 37) * 2) + Math.sin(a * 23 + b * 61) * 0.7;
    const box = (f, x0, x1, y0, y1, col, a) => {
      const h = c() < (x1 - x0) / (x1 - x0 + y1 - y0);
      on(f, h ? rnd(x0, x1) : c() < 0.5 ? x0 : x1, h ? c() < 0.5 ? y0 : y1 : rnd(y0, y1), col, a);
    };
    const fill = (f, x0, x1, y0, y1, col, a) => {
      const x = rnd(x0, x1), y = rnd(y0, y1);
      if (weave(x, y) > 0) on(f, x, y, col, a);
    };
    const lampion = (f, x, y) => {
      const t = c() * TAU, q = c() < 0.6 ? 1 : c();
      on(f, x + Math.sin(t) * 0.042 * q * (1 - 0.35 * Math.cos(t)), y + Math.cos(t) * 0.075 * q, GOLD, 0.85);
    };
    const DX = -0.475, gap = (y) => y < 0.7 ? 0.15 * (1 - (y - 0.13) / 0.57) : 0;
    const curtain = () => {
      const L = DX - 0.285, Rr = DX + 0.285, B = 0.15, T = 1.37, l = L + 0.075, r = Rr - 0.075, u = c();
      const clear = (x2, y2, col, a) => {
        if (Math.abs(x2 - DX) > gap(y2) + 0.012) on(0, x2, y2, col, a, 0.014);
      };
      const edge = (x0, x1, y02, y12, a = 0.85) => {
        const h = c() < (x1 - x0) / (x1 - x0 + y12 - y02);
        clear(h ? rnd(x0, x1) : c() < 0.5 ? x0 : x1, h ? c() < 0.5 ? y02 : y12 : rnd(y02, y12), GOLD, a);
      };
      if (u < 0.17) return c() < 0.55 ? edge(L, Rr, B, T) : edge(l, r, B, T - 0.07, 0.7);
      if (u < 0.25) {
        const n = 13 * c() | 0, t = c() * TAU;
        return clear((c() < 0.5 ? L : Rr - 0.075) + 0.0375 + Math.cos(t) * 0.024, B + 0.05 + n * 0.096 + Math.sin(t) * 0.032, GOLD, 0.75);
      }
      if (u < 0.32) return clear(rnd(l, r), [1.26, 1.19, 1.02, 0.95, 0.74, 0.69, 0.52, 0.43, 0.34, 0.25][10 * c() | 0], GOLD, 0.7);
      if (u < 0.43) {
        const n = 4 * c() | 0, [a, y2] = arch(0.085, 0, 0.07, 0.13), q = c() < 0.55 ? 1 : c();
        return clear(DX - 0.153 + n * 0.102 + a * q, 1.04 + y2 * q, SILVER, 0.9);
      }
      if (u < 0.57) {
        const x2 = rnd(-0.185, 0.185), y2 = rnd(0.775, 0.925);
        if (c() < 0.4) {
          const t = c() * TAU, k2 = 0.11 * Math.sign(Math.cos(t));
          return clear(DX + k2 + Math.cos(t) * 0.085, 0.85 + Math.sin(t) * 0.078, SILVER, 0.8);
        }
        if (weave(x2 * 1.3, y2) > 0.1) clear(DX + x2 * 0.93, y2, SILVER, 0.95);
        return;
      }
      if (u < 0.69) {
        const t = c() * TAU, q = [1, 0.68, 0.3][3 * c() | 0];
        return clear(DX + (c() < 0.5 ? -0.132 : 0.132) + Math.cos(t) * 0.066 * q, 0.605 + Math.sin(t) * 0.07 * q, q < 0.7 ? SILVER : GOLD, 0.9);
      }
      if (u < 0.77) {
        const y2 = rnd(B, 0.7), k2 = c() < 0.5 ? -1 : 1;
        return on(0, DX + k2 * (gap(y2) + 6e-3), y2, GOLD, 0.95, 0.014);
      }
      const [y0, y1] = [[1.27, 1.33], [1.2, 1.25], [0.955, 1.01], [0.7, 0.735], [0.44, 0.51], [0.35, 0.42], [0.26, 0.33], [0.165, 0.24]][8 * c() | 0], x = rnd(l, r), y = rnd(y0, y1);
      if (weave(x, y) > -0.1) clear(x, y, y0 < 0.2 ? SILVER : GOLD, 0.7);
    };
    sect(BODY, () => pick([
      // the kiswa: black cloth with its woven chevrons only just showing
      [0.12, () => {
        const f = 4 * c() | 0, s = rnd(-1, 1), row = Math.floor(c() * 22), y = (row + 0.5 + 0.32 * (Math.abs((s * 16 % 1 + 1) % 1 - 0.5) * 2)) * (H / 22.6);
        on(f, s, y, CLOTH, 0.2, 0);
      }],
      [0.13, () => {
        const e = 12 * c() | 0, t = c();
        if (e < 4) put(e & 1 ? w : -w, t * H, e & 2 ? D : -D, CREAM, 0.5, G.solid, 0, 0.8);
        else if (e < 6) put(rnd(-w, w), H, e === 4 ? D : -D, CREAM, 0.5, G.solid, 0, 0.8);
        else if (e < 8) put(e === 6 ? w : -w, H, rnd(-D, D), CREAM, 0.5, G.solid, 0, 0.8);
        else {
          const f = e - 8, [x, z] = face(f, rnd(-1.02, 1.02), c() < 0.5 ? 0.09 : 0.03);
          put(x, z ? 0.03 + 0.06 * Number(c() < 0.5) : 0, z, MARBLE, 0.45, G.solid, 0, 0.8);
        }
      }],
      // the hizam: ruled borders, four long panels to a face, strokes of gold between
      [0.24, () => {
        const f = 4 * c() | 0, s = rnd(-1, 1), u = c();
        if (u < 0.3) return on(f, s, [1.42, 1.44, 1.6, 1.62][4 * c() | 0], GOLD, 0.85);
        if (u < 0.36) {
          const t = c() * TAU;
          return on(f, -1 + 0.5 * (5 * c() | 0) + Math.cos(t) * 0.022, 1.52 + Math.sin(t) * 0.07, GOLD, 0.9);
        }
        fill(f, -1, 1, 1.452, 1.588, GOLD, 0.8);
      }],
      [0.25, curtain],
      // under the band: lamps, a long panel, and squares that turn the corners
      [0.1, () => {
        const f = 4 * c() | 0, u = c();
        if (f === 0) {
          if (u < 0.22) return lampion(0, [-0.86, -0.1, 0.875][3 * c() | 0], 1.27);
          if (u < 0.45) return box(0, 0, 0.8, 1.19, 1.345, GOLD, 0.8);
          if (u < 0.86) return fill(0, 0.015, 0.785, 1.205, 1.33, GOLD, 0.75);
        } else {
          if (u < 0.22) return lampion(f, [-0.33, 0.33][2 * c() | 0], 1.27);
          const k3 = [-0.62, 0, 0.62][3 * c() | 0];
          if (u < 0.45) return box(f, k3 - 0.2, k3 + 0.2, 1.19, 1.345, GOLD, 0.7);
          if (u < 0.86) return fill(f, k3 - 0.19, k3 + 0.19, 1.205, 1.33, GOLD, 0.65);
        }
        const k2 = c() < 0.5 ? -1 : 0.93;
        c() < 0.5 ? box(f, k2, k2 + 0.07, 1.18, 1.34, GOLD, 0.85) : fill(f, k2, k2 + 0.07, 1.18, 1.34, GOLD, 0.8);
      }],
      // the pendants that run down the corner of the Black Stone
      [0.02, () => {
        const n = 5 * c() | 0, t = rnd(-Math.PI / 2, Math.PI / 2), q = c() < 0.7 ? 1 : c();
        const f = c() < 0.7 ? 0 : 3;
        on(f, (f ? -1 : 1) * (-1 + Math.cos(t) * 0.04 * q), 1.02 - n * 0.195 + Math.sin(t) * 0.062 * q, GOLD, 0.85);
      }],
      // the golden door, two leaves with their panels and ring
      [0.05, () => {
        const y = rnd(0.13, 0.69), g = gap(y);
        if (c() < 0.3) return on(0, DX + (c() < 0.4 ? 0 : (c() < 0.5 ? -1 : 1) * g * 0.55), y, GOLD, 1, 0.01);
        if (c() < 0.25) return on(0, DX + rnd(-1, 1) * 0.19, c() < 0.5 ? 0.1 : 0.13, GOLD, 0.9, 0.02);
        on(0, DX + rnd(-1, 1) * g, y, GOLD, 0.55 + 0.35 * Number(Math.sin(y * 70) > 0), 0.01);
      }],
      [0.012, () => {
        const t = c() * TAU, r = 0.05 + 0.022 * c(), k2 = Math.cos(t) * r;
        put(-w - 0.012 + Math.max(0, k2), 0.27 + Math.sin(t) * r * 1.15, D + 0.012 + Math.min(0, k2), SILVER, 1, G.solid, 0, S);
      }],
      // Hijr Ismail curves out from the wall to the right of the door; the Mizab, the gold spout, is above it
      [0.05, () => {
        const t = rnd(-1.45, 1.45), u = c(), q = u < 0.45 ? 1 : u < 0.8 ? 0.9 : 1;
        put(w + 0.3 + 1.16 * q * Math.cos(t), u < 0.8 ? 0.25 : 0.25 * c(), 0.9 * q * Math.sin(t), MARBLE, u < 0.8 ? 0.6 : 0.3, G.solid, 0, 0.8);
      }],
      [0.01, () => {
        const t = c();
        put(w + 0.24 * t, H - 0.07 - 0.04 * t + (c() < 0.5 ? 0.04 : 0), rnd(-0.035, 0.035), GOLD, 1, G.solid, 0, S);
      }],
      // Maqam Ibrahim: eight gilded sides, a sloping roof, a drum, a dome, a crescent
      [0.05, () => {
        const x0 = 0.92, z0 = D + 1.02, u = c(), k2 = 0.92;
        let y, r, t = c() * TAU, col = GOLD, a = 0.85;
        const side = (q) => {
          const f = Math.floor(t / (TAU / 8)) * (TAU / 8) + TAU / 16;
          return q * Math.cos(TAU / 16) / Math.cos(t - f);
        };
        if (u < 0.2) {
          t = Math.floor(c() * 8) / 8 * TAU;
          y = 0.05 + 0.3 * c();
          r = 0.17;
        } else if (u < 0.42) {
          y = rnd(0.09, 0.32);
          r = side(0.168);
          if (weave(t * 0.3, y) < 0.1) return;
          a = 0.6;
        } else if (u < 0.56) {
          y = [0.05, 0.35, 0.36][3 * c() | 0];
          r = side(0.178);
        } else if (u < 0.72) {
          const h = c();
          y = 0.36 + 0.09 * h;
          t = c() < 0.5 ? t : Math.floor(t / (TAU / 8)) / 8 * TAU;
          r = side(0.178 - 0.105 * h);
          col = CREAM;
          a = 0.7;
        } else if (u < 0.82) {
          y = 0.45 + 0.07 * c();
          r = 0.062;
        } else if (u < 0.94) {
          const h = c();
          y = 0.52 + 0.075 * h;
          r = 0.062 * Math.sqrt(1 - h * h);
        } else if (u < 0.97) {
          y = 0.595 + 0.07 * c();
          r = 4e-3;
        } else {
          r = 0.022;
          const q = rnd(0.5, 5.8) + Math.PI / 2;
          return put(x0 + Math.cos(q) * r, (0.69 + Math.sin(q) * r) * k2, z0, GOLD, 1, G.solid, 0, S);
        }
        put(x0 + Math.cos(t) * r, y * k2, z0 + Math.sin(t) * r, col, a * (Math.sin(t) < -0.2 ? 0.3 : 1), G.solid, 0, S);
      }],
      [0.02, () => put(rnd(-w, w), H, rnd(-D, D), CLOTH, 0.14, G.solid, 0, S)]
    ]));
    sect(AROUND, () => pick([
      // the galleries: three storeys of 64 arches, fainter as they rise
      [0.6, () => {
        const R = 10.6, n = 64, i = n * c() | 0, st = Math.min(2, 3.4 * c() * c() | 0), y0 = st * 1.32;
        if (c() < 0.1) {
          const t2 = (i + 0.5) / n * TAU;
          return put(Math.cos(t2) * R, y0 + 0.72, Math.sin(t2) * R, LAMP, 0.9 - st * 0.2, G.lamp, 0, i % 16);
        }
        if (c() < 0.16) {
          const t2 = c() * TAU;
          return put(Math.cos(t2) * R, y0 + 1.22, Math.sin(t2) * R, MARBLE, 0.24);
        }
        const [s, y] = arch(0.8, 0, 0.62, 1.04), t = (i + 0.5 + s / 1.02) / n * TAU;
        put(Math.cos(t) * R, y0 + y, Math.sin(t) * R, st ? MARBLE : GOLD, 0.26 - st * 0.06);
      }],
      // the minarets of the Haram, in pairs
      [0.33, () => {
        const m = 6 * c() | 0, t = [-0.42, -0.62, -1.24, -1.5, -2.1, -2.62][m], R = 14, x = Math.cos(t) * R, z = Math.sin(t) * R, a = c() * TAU, u = c();
        if (u < 0.6) {
          const h = c();
          put(x + Math.cos(a) * 0.22, 7.2 * h, z + Math.sin(a) * 0.22, MARBLE, 0.2, G.tower, 0, h * 0.8);
        } else if (u < 0.86) {
          const b = [4.1, 5.6, 7.2][3 * c() | 0];
          put(x + Math.cos(a) * 0.36, b + 0.1 * c(), z + Math.sin(a) * 0.36, GOLD, 0.5, G.tower, 0, b / 9);
        } else if (u < 0.96) {
          const h = c();
          put(x + Math.cos(a) * 0.18 * (1 - h), 7.2 + 1.1 * h, z + Math.sin(a) * 0.18 * (1 - h), GOLD, 0.6);
        } else crescent(x, 8.5, z, 0.12);
      }],
      [0.07, () => {
        const t = c() * TAU, r = Math.sqrt(rnd(100, 210));
        put(Math.cos(t) * r, 0.02, Math.sin(t) * r, MARBLE, 0.1);
      }]
    ]));
  }
  if (name === "md") {
    for (let r = 0; r < RINGS; r++) {
      const z = -1.5 + 0.29 * r, d = r / (RINGS - 1);
      for (let i = 0; i < PER; i++) put(((i + 0.5) / PER - 0.5) * 15 + (c() - 0.5) * 0.02, 0.02 + 0.03 * c(), z + (c() - 0.5) * 0.045, [0.86, 1, 0.92], 0.5 - 0.18 * d, G.floor);
    }
    const Z = -3.7, S = 0.62, R = 1.14, YB = 0.93, Y1 = YB + 0.52, Y2 = Y1 + 0.42, Y3 = Y2 + 0.28, Y4 = Y3 + 0.22;
    const PROF = DOMEP, prof = (h) => {
      const q = Math.min(0.9999, h) * (PROF.length - 1), i = q | 0;
      return PROF[i] + (PROF[i + 1] - PROF[i]) * (q - i);
    }, HD = 1.145 * R;
    const lay = (r, y, a, ny, col, al, size = S) => put(r * Math.cos(a), y, Z + r * Math.sin(a), col, al * lit(Math.cos(a), ny, Math.sin(a)), G.solid, 0, size);
    const N16 = TAU / 16, flat = (r, a) => r * Math.cos(N16 / 2) / Math.cos(a - Math.floor(a / N16) * N16 - N16 / 2);
    const round = (wd, h) => {
      const e = Math.PI * wd / 2, t = c() * (2 * h + e);
      if (t < h) return [-wd / 2, t];
      if (t < h + e) {
        const q = Math.PI - (t - h) / e * Math.PI;
        return [wd / 2 * Math.cos(q), h + wd / 2 * Math.sin(q)];
      }
      return [wd / 2, t - h - e];
    };
    const a16 = () => N16 / 2 + Math.floor(16 * c()) * N16;
    sect(BODY, () => pick([
      [0.17, () => {
        let h;
        do
          h = c();
        while (c() > prof(h));
        lay(R * prof(h), Y4 + HD * h, c() * TAU, 0.2 + 0.7 * h, GREEN, 0.4);
      }],
      // the seams of the lead sheets, thinning out towards the point
      [0.24, () => {
        const h = c() ** 1.15 * 0.985, n = h > 0.8 ? 24 : 48;
        lay(R * prof(h) + 6e-3, Y4 + HD * h, Math.floor(n * c()) / n * TAU, 0.2 + 0.7 * h, GREENHI, 0.72);
      }],
      // scalloped band
      [0.075, () => {
        const a0 = Math.floor(56 * c()) / 56 * TAU, t = c() * Math.PI, q = 0.5 * (TAU / 56);
        c() < 0.7 ? lay(R * 1.045, Y3 + 0.09 + 0.075 * Math.sin(t), a0 + q * Math.cos(t), 0, GREENHI, 0.85) : lay(R * 1.045, Y3 + 0.09 * c(), a0 + q, 0, GREENHI, 0.55);
      }],
      // paired arches
      [0.085, () => {
        const [s, y] = round(0.085, 0.1);
        lay(R * 1.07 + 6e-3, Y2 + 0.07 + y, a16() + ((c() < 0.5 ? -0.078 : 0.078) + s) / R, 0, GREENHI, 0.95);
      }],
      // the drum's sixteen blind arches, a warm light inside each
      [0.085, () => {
        const [s, y] = round(0.17, 0.13), a = a16() + s / 1.33;
        lay(flat(1.345, a), Y1 + 0.09 + y, a, 0, GREENHI, 1);
      }],
      [0.03, () => {
        const a0 = a16(), a = a0 + rnd(-1, 1) * 0.065 / 1.33;
        put(flat(1.34, a) * Math.cos(a), Y1 + 0.1 + 0.17 * c(), Z + flat(1.34, a) * Math.sin(a), LAMP, 0.75 * lit(Math.cos(a), 0, Math.sin(a)), G.lamp, 0, (a0 / N16 | 0) % 16);
      }],
      [0.035, () => {
        const a = c() < 0.45 ? Math.floor(16 * c()) * N16 : c() * TAU;
        lay(flat(1.335, a), rnd(Y1, Y2), a, 0, GREEN, 0.5);
      }],
      // green walls of the two bands
      [0.05, () => lay(R * 1.05, rnd(Y2, Y4), c() * TAU, 0, GREEN, 0.38)],
      // the mouldings between them
      [0.085, () => {
        const a = c() * TAU, [r, y] = [[R * 1.01, Y4 + 0.012], [R * 1.055, Y3 + 0.2], [R * 1.08, Y3], [1.345, Y2]][4 * c() | 0];
        lay(r === 1.345 ? flat(r, a) : r, y, a, 0.4, GREENHI, 0.9);
      }],
      // the green ledge, then white
      [0.035, () => {
        const a = c() * TAU;
        lay(flat(1.52 - 0.05 * c(), a), Y1 - 0.015 - (c() < 0.4 ? 0.035 : 0), a, 0.3, GREENHI, 0.85);
      }],
      [0.1, () => {
        const a = c() < 0.3 ? Math.floor(16 * c()) * N16 : c() * TAU;
        lay(flat(1.47, a), c() < 0.35 ? Y1 - 0.075 : rnd(YB, Y1 - 0.07), a, 0.3, WHITE, 0.85);
      }],
      // the small white pyramids that stand round the base
      [0.09, () => {
        const n = 10 * c() | 0, a0 = (n + 0.5) * (TAU / 10), h = c(), edge = c() < 0.6, e = Math.floor(c() * 5) / 5 * TAU, q = 0.23 * (h < 0.45 ? 1 : 1 - (h - 0.45) / 0.55), t = edge ? e : c() * TAU;
        put(1.53 * Math.cos(a0) + q * Math.cos(t), YB + 0.42 * h, Z + 1.53 * Math.sin(a0) + q * Math.sin(t), WHITE, (edge ? 1 : 0.6) * lit(Math.cos(a0), 0.3, Math.sin(a0)), G.solid, 0, S);
      }],
      // the round green grille, facing us
      [0.012, () => {
        const t = c() * TAU, q = c() < 0.6 ? 1 : c(), sp = q === 1 ? t : Math.floor(t / TAU * 12) / 12 * TAU;
        put(0.115 * q * Math.cos(sp), YB + 0.2 + 0.115 * q * Math.sin(sp), Z + 1.5, GREENHI, 1, G.solid, 0, S);
      }],
      // the finial: a fluted gold cap, five orbs growing smaller, the crescent
      [0.045, () => {
        const u = c(), T = Y4 + HD, a = c() * TAU;
        if (u < 0.35) {
          const h = c();
          return put(0.115 * Math.cos(h * 1.45) * Math.cos(Math.floor(a / TAU * 12) / 12 * TAU), T - 0.045 + 0.13 * Math.sin(h * 1.45), Z + 0.115 * Math.cos(h * 1.45) * Math.sin(Math.floor(a / TAU * 12) / 12 * TAU), GOLD, 0.95, G.solid, 0, S);
        }
        if (u < 0.75) {
          const o = 4 * c() | 0, r = [0.045, 0.036, 0.03, 0.024][o], b = Math.acos(rnd(-1, 1));
          return put(Math.sin(b) * Math.cos(a) * r, T + [0.13, 0.225, 0.31, 0.385][o] + Math.cos(b) * r, Z + Math.sin(b) * Math.sin(a) * r, GOLD, 0.95, G.solid, 0, S);
        }
        if (u < 0.83) return put(0, T + 0.08 + 0.38 * c(), Z, GOLD, 0.8, G.solid, 0, S);
        const q = rnd(0.55, 5.73) + Math.PI / 2;
        put(Math.cos(q) * 0.07, T + 0.52 + Math.sin(q) * 0.07, Z, GOLD, 1, G.solid, 0, S);
      }]
    ]));
    const umb = [], F = Z + 1.8;
    for (const x of [0.92, 2.5]) umb.push([x, 0.1], [-x, 0.1], [x, 0.1], [-x, 0.1]);
    for (const x of [3.1, 4.75, 6.4, 8.05]) umb.push([x, -1.05], [-x, -1.05]);
    const minaret = (x, y0, z, k2) => {
      const u = c(), a = c() * TAU, P = (r, y, col, al, t = a) => put(x + k2 * r * Math.cos(t), y0 + k2 * y, z + k2 * r * Math.sin(t), col, al * lit(Math.cos(t), 0, Math.sin(t)), G.tower, 0, y / 5.2);
      const sq = (q2, y, col, al) => {
        const f = 4 * c() | 0, e = c() < 0.35 ? c() < 0.5 ? -q2 : q2 : rnd(-q2, q2);
        put(x + k2 * (f < 2 ? e : f === 2 ? q2 : -q2), y0 + k2 * y, z + k2 * (f < 2 ? f ? -q2 : q2 : e), col, al * (f === 1 || f === 3 ? 0.35 : 1), G.tower, 0, y / 5.2);
      };
      const o8 = (r, t) => r * Math.cos(TAU / 16) / Math.cos(t - Math.floor(t / (TAU / 8)) * (TAU / 8) - TAU / 16);
      if (u < 0.13) return sq(0.41, rnd(0, 1.62), STONE, 0.42);
      if (u < 0.19) {
        const [s, y] = arch(0.24, 0, 0.5, 0.72);
        return put(x + k2 * s, y0 + k2 * (0.7 + y), z + k2 * 0.42, CREAM, 0.8, G.tower, 0, 0.2);
      }
      if (u < 0.29) {
        const h = 4 * c() | 0;
        return sq(0.42 + 0.02 * h, 1.62 + 0.06 * h + 0.03 * Math.abs(Math.sin(c() * 40)), CREAM, 0.75);
      }
      if (u < 0.33) return sq(0.48, rnd(1.86, 2.02), STONE, 0.5);
      if (u < 0.36) return P(o8(0.29, a), rnd(2.02, 2.1), STONE, 0.6);
      if (u < 0.55) {
        const row = 7 * c() | 0, zz = Math.abs(a / TAU * 18 % 1 - 0.5) * 2;
        return P(0.285, 2.12 + row * 0.082 + zz * 0.06, row % 2 ? ROSE : CREAM, 0.85);
      }
      if (u < 0.65) {
        const h = 3 * c() | 0;
        return P(0.29 + 0.03 * h, 2.76 + 0.06 * h, CREAM, 0.75);
      }
      if (u < 0.69) return P(0.375, rnd(2.95, 3.06), c() < 0.5 ? LAMP : STONE, 0.7);
      if (u < 0.76) return P(o8(0.25, a), rnd(3, 3.55), STONE, 0.5, c() < 0.4 ? Math.floor(8 * c()) / 8 * TAU : a);
      if (u < 0.83) {
        const h = 3 * c() | 0;
        return P(0.25 + 0.028 * h, 3.55 + 0.05 * h, CREAM, 0.75);
      }
      if (u < 0.86) return P(0.32, rnd(3.7, 3.79), c() < 0.5 ? LAMP : STONE, 0.7);
      if (u < 0.91) return P(0.2, rnd(3.74, 4.05), c() < 0.4 ? LAMP : CREAM, 0.75, Math.floor(8 * c()) / 8 * TAU + rnd(-0.12, 0.12));
      if (u < 0.93) return P(0.22, 4.07, CREAM, 0.8);
      if (u < 0.98) {
        const h = c();
        return P(0.165 * (h < 0.6 ? 1 : Math.sqrt(Math.max(0, 1 - ((h - 0.6) / 0.4) ** 2)) * 0.8 + 0.2), 4.08 + 0.5 * h, STONE, 0.6);
      }
      if (c() < 0.4) return P(0.012, 4.58 + 0.24 * c(), GOLD, 0.9);
      const q = rnd(0.55, 5.73) + Math.PI / 2;
      put(x + k2 * Math.cos(q) * 0.075, y0 + k2 * (4.9 + Math.sin(q) * 0.075), z, GOLD, 1, G.tower, 0, 0.98);
    };
    sect(AROUND, () => pick([
      // the courtyard umbrellas, kept from our scene; they open as you arrive
      [0.3, () => {
        const [x, z] = umb[umb.length * c() | 0], u = c();
        if (u < 0.12) return put(x, 1.15 * c(), z, SILVER, 0.5);
        let a = rnd(-1, 1), b = rnd(-1, 1);
        if (u < 0.5) {
          const s = 4 * c() | 0;
          a = s < 2 ? a : s === 2 ? 1 : -1;
          b = s < 2 ? s ? 1 : -1 : b;
        } else if (u < 0.72) b = c() < 0.5 ? a : -a;
        const m = Math.max(Math.abs(a), Math.abs(b));
        put(x + a * 0.7, 1.15 + 0.26 * m ** 1.6, z + b * 0.7, u < 0.72 ? MARBLE : PALE, u < 0.5 ? 0.85 : u < 0.72 ? 0.55 : 0.35, G.umbrella, 0, x, z);
      }],
      // the wall: a row of small merlons, two ruled courses, and round arches filled with lattice
      [0.07, () => {
        const i = Math.floor(rnd(-52, 52)), t = c() * TAU;
        put(i * 0.17 + 0.05 * Math.cos(t) * (Math.sin(t) > 0 ? 1 - 0.6 * Math.sin(t) : 1), YB + 0.05 + 0.055 * Math.sin(t), F, WHITE, 0.62 * Math.exp(-Math.abs(i) / 46), G.solid, 0, S);
      }],
      [0.06, () => {
        const x = rnd(-9, 9);
        put(x, [YB - 0.02, 0.74, 0.7][3 * c() | 0], F, STONE, 0.5 * Math.exp(-Math.abs(x) / 8), G.solid, 0, S);
      }],
      [0.17, () => {
        const i = Math.floor(rnd(-14, 14)) + 0.5, x = i * 0.62, k2 = Math.exp(-Math.abs(x) / 8);
        if (c() < 0.55) {
          const [s2, y2] = round(c() < 0.6 ? 0.46 : 0.38, 0.34);
          return put(x + s2, y2, F + 0.01, CREAM, 0.7 * k2, G.solid, 0, S);
        }
        const s = rnd(-0.18, 0.18), y = rnd(0.24, 0.52);
        if (Math.hypot(s, Math.max(0, y - 0.34)) < 0.18 && (Math.abs((s + y) * 18 % 1) < 0.3 || Math.abs((s - y) * 18 % 1) < 0.3)) put(x + s, y, F + 0.01, LAMP, 0.7 * k2, G.lamp, 0, (i + 32) % 16 | 0);
      }],
      // the silver dome beside it, ribbed, on its low white drum
      [0.09, () => {
        const h = c(), a = c() < 0.6 ? Math.floor(32 * c()) / 32 * TAU : c() * TAU, u = c(), X = -2.85, r = 0.74;
        if (u < 0.2) {
          const y = c() < 0.4 ? YB + 0.2 : rnd(YB, YB + 0.2);
          return put(X + r * 1.05 * Math.cos(a), y, Z + r * 1.05 * Math.sin(a), WHITE, 0.6 * lit(Math.cos(a), 0, Math.sin(a)), G.solid, 0, S);
        }
        if (u < 0.25) return put(X, YB + 0.2 + 0.86 * R * 0.72 + 0.18 * c(), Z, GOLD, 0.9, G.solid, 0, S);
        put(X + r * prof(h) * Math.cos(a), YB + 0.2 + 0.8 * h, Z + r * prof(h) * Math.sin(a), SILVER, 0.72 * lit(Math.cos(a), h, Math.sin(a)), G.solid, 0, S);
      }],
      [0.27, () => minaret(2.75, YB, Z - 0.5, 0.92)],
      [0.14, () => {
        const m = [[-1.75, 0.9, -8.2, 0.72], [-5.4, 0.9, -7.4, 0.78], [6.6, 0.9, -7.6, 0.78], [9.4, 0.9, -6.5, 0.85]][4 * c() | 0];
        minaret(m[0], m[1], m[2], m[3]);
      }]
    ]));
  }
  if (name === "st") {
    for (let r = 0; r < RINGS; r++) {
      const d = r / (RINGS - 1);
      for (let i = 0; i < PER; i++) {
        const x = ((i + 0.5 * c()) / PER - 0.5) * 18, far = Math.min(1, Math.max(0, (Math.abs(x) - 1.9) / 2.2));
        if (Math.abs(x) > 1.72) {
          const z = 4.6 - 13 * d + 0.55 * Math.sin(x * 0.62 + r * 0.5) + (c() - 0.5) * 0.04;
          const crest = (0.5 + 0.5 * Math.sin(x * 0.75 + z * 0.5 + Math.sign(x))) ** 1.5;
          const back = Math.min(1, Math.max(0.2, (0.6 - z) / 3));
          put(x, 0.02 + far * back * (0.2 + 0.95 * crest), z, [1, 0.72 + 0.14 * crest, 0.42 + 0.2 * crest], (0.24 + 0.5 * crest) * (1 - 0.35 * d), G.floor, 0);
          continue;
        }
        const away = c() < 0.5 ? -1 : 1, lane = 4 * c() | 0, edge = c() < 0.16;
        if (edge) {
          put(away * (c() < 0.5 ? 0.17 : 1.66), 0.02, rnd(-9, 9), WHITE, 0.4, G.road);
          continue;
        }
        const car = 5 * c() | 0, tail = c() ** 1.6, dir = away > 0 ? -1 : 1;
        put(away * (0.36 + lane * 0.36) + rnd(-0.03, 0.03), 0.05 + 0.02 * c(), -9 + car * 3.6 + lane * 1.27 - dir * tail * 1.15, away > 0 ? [1, 0.36, 0.26] : [1, 0.93, 0.78], 0.85 * (1 - 0.8 * tail), G.road, 0, dir * (0.9 + 0.13 * lane));
      }
    }
    const slab = (t) => 0.13 + 0.15 * (1 - t);
    const BLUE = [0.42, 0.62, 1], LIME = [1, 0.88, 0.66];
    sect(BODY, () => pick([
      // the four long edges of each leg
      [0.13, () => {
        const s = c() < 0.5 ? -1 : 1, t = c(), [x, y, w] = leg(s, t), z = c() < 0.68 ? 1 : -1;
        put(x, y + (c() < 0.6 ? 0 : -slab(t)), z * w, LIME, z > 0 ? 0.5 : 0.25);
      }],
      // the blue lamps along them
      [0.055, () => {
        const s = c() < 0.5 ? -1 : 1, t = ((20 * c() | 0) + 0.5) / 20, [x, y, w] = leg(s, t), a = c() * TAU, q = 0.035 * c();
        put(x + Math.cos(a) * q, y + 0.045 + Math.sin(a) * q, (c() < 0.6 ? 1 : -1) * w, BLUE, 0.55);
      }],
      // the front face: a band of chevrons between two lines
      [0.07, () => {
        const s = c() < 0.5 ? -1 : 1, t = c(), h = c(), [x, y, w] = leg(s, t);
        if (Math.abs((t * 34 + Math.abs(h - 0.5) * 2) % 1 - 0.5) > 0.2) return;
        put(x, y - (0.14 + 0.72 * h) * slab(t), w + 4e-3, SILVER, 0.34);
      }],
      // the top of each leg, tiled, with its long skylight
      [0.14, () => {
        const s = c() < 0.5 ? -1 : 1, t = c() * 0.97, v = rnd(-0.94, 0.94), [x, y, w] = leg(s, t);
        const sky = t > 0.3 && t < 0.72 && Math.abs(v) < 0.42;
        if (sky ? Math.min(t * 46 % 1, (v + 1) * 9 % 1) > 0.2 : Math.sin(t * 74) * Math.sin(v * w * 30) < 0.25) return;
        put(x, y + 4e-3, v * w, sky ? BLUE : CREAM, sky ? 0.7 : 0.24, sky ? G.lamp : G.solid, 0, sky ? (t - 0.3) * 38 | 0 : 0);
      }],
      // the glass of its underside: green, blue and gold panes
      [0.07, () => {
        const s = c() < 0.5 ? -1 : 1, i = 15 * c() | 0, j = 9 * c() | 0, t = 0.14 + (i + rnd(0.12, 0.88)) / 15 * 0.5, v = ((j + rnd(0.12, 0.88)) / 9 - 0.5) * 1.5, [x, y, w] = leg(s, t), n = (i * 7 + j * 5) % 6;
        put(x, y - slab(t) - 0.012, v * w, n < 2 ? GREEN : n < 4 ? BLUE : n < 5 ? LAMP : PALE, 0.8, G.lamp, 0, i);
      }],
      // the halls the legs stand on, with their lit windows
      [0.08, () => {
        const s = c() < 0.5 ? -1 : 1, x = 3.7 + 0.45 * c(), z = rnd(-1.18, 1.18);
        if (c() < 0.45) {
          const n = 9 * c() | 0;
          put(s * rnd(3.72, 4.14), rnd(0.1, 0.2), -1.05 + n * 0.262 + rnd(-0.07, 0.07), LAMP, 0.7);
        } else if (c() < 0.5) put(s * x, c() < 0.5 ? 0.32 : 0.02, c() < 0.7 ? 1.2 : -1.2, WHITE, 0.5);
        else put(s * (c() < 0.5 ? 3.7 : 4.15), c() < 0.5 ? 0.32 : 0.02, z, WHITE, 0.45);
      }],
      // the stand opening again under the book
      [0.06, () => {
        const s = c() < 0.5 ? -1 : 1, u = c(), e = c() < 0.55, z = e ? c() < 0.7 ? 1 : -1 : rnd(-1, 1), [x, y, w] = page(s, u, z);
        if (!e && Math.sin(u * 40) * Math.sin(z * 24) < 0.2) return;
        put(x * 0.92, y - 0.11, w * 0.94, e ? LIME : SILVER, e ? 0.42 : 0.2);
      }],
      // the pages: ruled lines of dots, never letters
      // one loose leaf lies on the left page and turns over to the right when the surah changes
      [0.06, () => {
        const l = 11 * c() | 0, edge = c() < 0.3, v = edge ? (c() < 0.5 ? -1 : 1) * 0.93 : rnd(-0.8, 0.8), u = edge ? rnd(0.09, 0.95) : 0.17 + l / 10 * 0.68;
        put(...page(-1, u, v), edge ? GOLD : CREAM, edge ? 0.5 : 0.3, G.leaf);
      }],
      [0.2, () => {
        const s = c() < 0.5 ? -1 : 1, l = 11 * c() | 0, v = rnd(-0.8, 0.8), u = 0.17 + l / 10 * 0.68;
        if (Math.sin(v * 31 + l * 9.7) > 0.93) return;
        put(...page(s, u, v), CREAM, 0.44, G.solid, 0, 0.7);
      }],
      // their gold border, and the white lamps round the rim
      [0.075, () => {
        const s = c() < 0.5 ? -1 : 1, e = 4 * c() | 0, t = c();
        put(...page(s, e === 0 ? 0.09 : e === 1 ? 0.93 : 0.09 + 0.84 * t, e < 2 ? -0.9 + 1.8 * t : e === 2 ? -0.9 : 0.9), GOLD, 0.75);
      }],
      [0.06, () => {
        const s = c() < 0.5 ? -1 : 1, e = c(), n = ((14 * c() | 0) + 0.5) / 14, lamp = c() < 0.45, k2 = lamp ? n : e, [x, y, z] = c() < 0.4 ? page(s, 1, k2 * 2 - 1) : page(s, k2, c() < 0.6 ? 1 : -1);
        put(x, y + (lamp ? 0.03 * c() : 0), z, lamp ? WHITE : LIME, lamp ? 0.7 : 0.3);
      }]
    ]));
    sect(AROUND, () => pick([
      // a calm crown of light on the horizon; while something plays each bar is one band of the voice
      [0.55, () => {
        const n = 120, i = n * c() | 0, t = i / n * TAU, R = 9.6, h = 0.9 + 0.7 * Math.sin(t * 5) * Math.sin(t * 3 + 1);
        put(Math.cos(t) * R, c() * h * 1.7, Math.sin(t) * R, c() < 0.5 ? LAPIS : ICE, 0.3, G.bar, 0, i);
      }],
      // palms down the middle of the road and along both sides
      [0.45, () => {
        const row = 3 * c() | 0, i = 9 * c() | 0, x = [-2.02, 0, 2.02][row], z = -7.6 + i * 1.8 + (row === 1 ? 0.9 : 0), h = 0.62 + 0.13 * Math.sin(i * 5.1 + row * 2);
        if (Math.abs(z) < 1.5 || z > 3.4) return;
        if (c() < 0.25) return put(x + rnd(-0.018, 0.018), c() * h, z, STONE, 0.4);
        const f = 11 * c() | 0, a = f / 11 * TAU + i, q = c() ** 0.7;
        put(x + Math.cos(a) * q * 0.32, h + 0.13 * Math.sin(q * 2.5) - 0.2 * q * q, z + Math.sin(a) * q * 0.32, GREENHI, 0.34);
      }]
    ]));
  }
  if (name === "hi" || name === "sk") {
    for (let r = 0; r < RINGS; r++) {
      const R = 1.6 + 0.36 * r, d = r / (RINGS - 1);
      for (let i = 0; i < PER; i++) {
        const t = (i + 0.5 * c()) / PER * TAU, q = R + (c() - 0.5) * 0.05;
        put(Math.cos(t) * q, 0.02, Math.sin(t) * q, name === "hi" ? [1, 0.86, 0.64] : [0.62, 0.74, 1], 0.4 - 0.24 * d, G.floor);
      }
    }
  }
  if (name === "hi") {
    const [cx, cz] = CAVE, cy = rock(cx, cz);
    sect(BODY, () => pick([
      // The rock, lit by the moon from the upper right; along its ribs a little brighter.
      [0.76, () => {
        const a = c() * TAU, r = 4 * c() ** 0.62, x = r * Math.cos(a), z = r * Math.sin(a), y = rock(x, z), e = 0.04;
        if (y < 0.03) return;
        const nx = (rock(x - e, z) - rock(x + e, z)) / (2 * e), nz = (rock(x, z - e) - rock(x, z + e)) / (2 * e), n = Math.hypot(nx, nz, 1), moon = Math.max(0, (0.62 * nx + 0.5 + 0.35 * nz) / n);
        const near = Math.exp(-(((x - cx) / 0.5) ** 2 + ((z - cz - 0.45) / 0.55) ** 2)) * (z > cz ? 1 : 0);
        if (near > c()) return put(x, y + 0.01, z, LAMP, 0.25 + 0.5 * near, G.lamp, 0, 3);
        put(x, y + 8e-3, z, [0.8, 0.8, 0.84], 0.08 + 0.62 * moon * moon);
      }],
      // The mouth: two slabs leaning together, and the one light inside.
      [0.06, () => {
        const t = c(), s = c() < 0.5 ? -1 : 1;
        put(cx + s * 0.15 * (1 - t) + rnd(-0.012, 0.012), cy + 0.36 * t, cz + 0.05, [1, 0.86, 0.62], 0.7);
      }],
      [0.04, () => {
        const t = c() ** 1.5, w = 0.13 * (1 - t);
        put(cx + rnd(-w, w), cy + 0.33 * t, cz + 0.03 + 0.03 * c(), LAMP, 0.4, G.lamp, 0, 4 * c() | 0);
      }],
      // The way up.
      [0.06, () => {
        const t = c(), n = 7, k2 = t * n, leg2 = k2 | 0, f = k2 - leg2, w = 1.25 * (1 - t) + 0.12, x = cx + (leg2 % 2 ? 1 - 2 * f : 2 * f - 1) * w, z = cz + 0.1 + 2.7 * (1 - t);
        if (k2 * 9 % 1 > 0.45) return;
        put(x, rock(x, z) + 0.03, z, CREAM, 0.42);
      }]
    ]));
    sect(AROUND, () => pick([
      [0.6, () => {
        const t = c() * TAU, R = rnd(8.2, 9.6), h = 0.5 + 0.35 * Math.sin(t * 5 + 1) + 0.22 * Math.sin(t * 11);
        put(Math.cos(t) * R, Math.max(0, h) * c() ** 0.4, Math.sin(t) * R, [0.6, 0.68, 0.86], 0.2);
      }],
      [0.4, () => {
        const t = c() * TAU, y = 1.6 + 7 * c(), R = rnd(9, 14);
        put(Math.cos(t) * R, y, Math.sin(t) * R, c() < 0.8 ? ICE : GOLD, 0.2 + 0.5 * c() ** 4, G.dust);
      }]
    ]));
  }
  if (name === "sk") {
    sect(BODY, () => {
      const n = 1 + (114 * c() | 0), [x, y, z] = starAt(n), on = finished.has(n), a = c() * TAU;
      if (!on) return put(x + Math.cos(a) * 0.035, y + Math.sin(a) * 0.035, z, ICE, 0.028);
      const u = c();
      if (u < 0.35) {
        const r2 = 0.035 * c();
        return put(x + r2 * Math.cos(a), y + r2 * Math.sin(a), z, [1, 0.94, 0.78], 0.8, G.lamp, 0, n % 16);
      }
      if (u < 0.8) {
        const q2 = 4 * c() | 0, r2 = 0.17 * c() ** 1.7, b = q2 * Math.PI / 2;
        return put(x + r2 * Math.cos(b), y + r2 * Math.sin(b), z, GOLD, 0.75 * (1 - r2 / 0.19), G.lamp, 0, n % 16);
      }
      let m = n + 1;
      while (m <= 114 && !finished.has(m)) m++;
      if (m > 114) return put(x + 0.05 * Math.cos(a), y + 0.05 * Math.sin(a), z, GOLD, 0.3);
      const [p, q, r] = starAt(m), t = c();
      put(x + (p - x) * t, y + (q - y) * t, z + (r - z) * t, LAPIS, 0.22);
    });
    sect(AROUND, () => pick([
      [0.3, () => {
        const t = c() * TAU, R = rnd(8.2, 9.6), h = 0.42 + 0.3 * Math.sin(t * 4) + 0.2 * Math.sin(t * 9 + 2);
        put(Math.cos(t) * R, Math.max(0, h) * c() ** 0.4, Math.sin(t) * R, LAPIS, 0.22);
      }],
      // A river of faint stars across the sky.
      [0.7, () => {
        const t = rnd(-1, 1), w = (c() + c() + c() - 1.5) * 1.5;
        put(t * 11, Math.max(0.6 * c(), 3.4 + t * 2.6 + w), -9 + rnd(-1, 1), c() < 0.85 ? ICE : ROSE, 0.1 + 0.3 * c() ** 3, G.dust);
      }]
    ]));
  }
  const want = PER * RINGS + Math.round(BODY * k) + Math.round(AROUND * k);
  while (out.length < want) out.push(out[out.length * c() | 0].slice());
  const hung = lanterns ? 432 : 0;
  for (let i = 0; i < hung; i++) {
    const n = i % 9, x = (n - 4) * 1.35, y = 3.5 + 0.05 * (n - 4) ** 2 - 0.28 * (n % 2), z = 1.5 - 0.09 * (n - 4) ** 2, h = c(), a = Math.floor(6 * c()) / 6 * TAU, r = 0.13 * Math.sin(Math.PI * (0.16 + 0.72 * h));
    if (h > 0.9) put(x, y + 0.2 + 0.6 * c(), z, GOLD, 0.35, G.solid);
    else put(x + r * Math.cos(a), y - 0.2 + 0.4 * h, z + r * Math.sin(a), LAMP, 0.9, G.lamp, 0, n * 5 % 16);
  }
  for (let i = hung; i < DUST; i++) put(rnd(-15, 15), rnd(0.4, 9), rnd(-11, 8), CREAM, 0, G.dust);
  const data = new Float32Array(out.length * STRIDE);
  out.forEach((p, i) => data.set(p, i * STRIDE));
  return { data, count: out.length };
}
var body = {
  mk() {
    const v = [], w = 0.985, d = 0.855, h = 2.235, q = (a, s) => [0, 1, 2, 0, 2, 3].forEach((i) => v.push(...a[i], s));
    q([[-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d]], 0.9);
    q([[w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d]], 0.2);
    q([[w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d]], 0.45);
    q([[-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d]], 0.6);
    q([[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]], 0.1);
    return v;
  },
  md() {
    const v = [], Z = -3.7, Y4 = 2.37, tri = (a, b, c, d, s) => [a, b, c, a, c, d].forEach((p) => v.push(...p, s));
    const lathe = (pr, x2, z2, mat, n = 48) => {
      for (let i = 0; i < pr.length - 1; i++) for (let k = 0; k < n; k++) {
        const a = k / n * TAU, b = (k + 1) / n * TAU, P = (j, t) => [x2 + pr[j][0] * Math.cos(t), pr[j][1], z2 + pr[j][0] * Math.sin(t)], S = (t) => mat * 10 + Math.max(0, Math.min(1, 0.42 * Math.cos(t) + 0.6 * Math.sin(t) + 0.3));
        for (const [j, t] of [[i, a], [i + 1, a], [i + 1, b], [i, a], [i + 1, b], [i, b]]) v.push(...P(j, t), S(t));
      }
    };
    const dome = (r, y, h) => DOMEP.map((p, i) => [r * p, y + h * i / (DOMEP.length - 1)]).concat([[0, y + h * 1.01]]);
    lathe([[1.43, 0.9], [1.43, 1.42]], 0, Z, 1);
    lathe([[1.48, 1.39], [1.5, 1.44], [1.29, 1.45], [1.29, 1.87], [1.19, 1.88], [1.19, 2.15], [1.165, 2.16], [1.165, 2.36], ...dome(1.12, Y4, 1.29)], 0, Z, 0);
    lathe([[0.75, 0.9], [0.75, 1.13], ...dome(0.72, 1.13, 0.79)], -2.85, Z, 1);
    const F = Z + 1.79, X = 12, Y = 0.92;
    tri([-X, 0, F], [X, 0, F], [X, Y, F], [-X, Y, F], 20.6);
    tri([-X, Y, F], [X, Y, F], [X, Y, F - 4], [-X, Y, F - 4], 20.2);
    const q = 0.37, x = 2.75, z = Z - 0.5;
    tri([x - q, 0.9, z + q], [x + q, 0.9, z + q], [x + q, 2.75, z + q], [x - q, 2.75, z + q], 20.9);
    tri([x - q, 0.9, z - q], [x - q, 0.9, z + q], [x - q, 2.75, z + q], [x - q, 2.75, z - q], 20.4);
    lathe([[0.25, 2.75], [0.25, 3.6], [0.21, 3.65], [0.21, 4.3], [0.15, 4.35], [0.14, 4.95], [0.05, 5.1]], x, z, 2, 20);
    return v;
  },
  // Nothing hides behind a star.
  sk: () => [],
  hi() {
    const v = [], n = 46, S = 4.2, at = (i, j) => {
      const x = i / n * 2 * S - S, z = j / n * 2 * S - S;
      return [x, rock(x, z) - 0.02, z];
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      if (Math.max(a[1], b[1], c[1], d[1]) < 0) continue;
      const s = 40 + Math.max(0, Math.min(1, 0.45 + ((a[1] - b[1]) * 0.62 + (a[1] - d[1]) * 0.35) / (2 * S / n) / 2));
      for (const p of [a, d, c, a, c, b]) v.push(...p, s);
    }
    return v;
  },
  // The gate's own body (material 3: white by day, moonlit by night), so the far leg is hidden by the near one.
  st() {
    const v = [], quad = (a, b, c, d, s) => [a, b, c, a, c, d].forEach((p) => v.push(...p, 30 + s));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const ring = (t) => {
          const [x, y, w] = leg(s, t), h = 0.13 + 0.15 * (1 - t), o = 0.012;
          return [[x, y - o, w - o], [x, y - o, o - w], [x, y - h + o, o - w], [x, y - h + o, w - o]];
        };
        const a = ring(i / 10), b = ring((i + 1) / 10);
        quad(a[0], b[0], b[1], a[1], 0.95);
        quad(a[1], b[1], b[2], a[2], 0.3);
        quad(a[2], b[2], b[3], a[3], 0.15);
        quad(a[3], b[3], b[0], a[0], 0.6);
        for (const [dy, k, l] of [[-0.02, 1, 1], [-0.12, 0.93, 0.25]]) {
          const at = (u, z) => {
            const [x, y, w] = page(s, u, z);
            return [x * k, y + dy, w * k];
          };
          quad(at(i / 10, 1), at((i + 1) / 10, 1), at((i + 1) / 10, -1), at(i / 10, -1), l);
        }
      }
      const x0 = s * 3.71, x1 = s * 4.14;
      quad([x0, 0, 1.19], [x1, 0, 1.19], [x1, 0.31, 1.19], [x0, 0.31, 1.19], 0.6);
      quad([x0, 0.31, 1.19], [x1, 0.31, 1.19], [x1, 0.31, -1.19], [x0, 0.31, -1.19], 0.9);
      quad([x1, 0, 1.19], [x1, 0, -1.19], [x1, 0.31, -1.19], [x1, 0.31, 1.19], 0.4);
      quad([x0, 0, 1.19], [x0, 0, -1.19], [x0, 0.31, -1.19], [x0, 0.31, 1.19], 0.35);
    }
    return v;
  }
};

// none:./mark
var MID = 2.02;
var SIZE = 2.5;
var markBody = () => [];
var buildMark = () => ({});

// cine/app/worlds.ts
function buildPlace(w, density, lanterns, finished) {
  const { data, count } = w === "mz" ? buildMark(density) : buildWorld(w, density, finished, lanterns && (w === "mk" || w === "md"));
  return { data, count, solid: new Float32Array(w === "mz" ? markBody() : body[w]()) };
}
var kept = /* @__PURE__ */ new Map();
var keyOf = (w, density, lanterns) => `${w} ${density} ${lanterns}`;
function placeBuilt(w, density, lanterns, finished) {
  if (w === "sk") return buildPlace(w, density, lanterns, finished);
  const key = keyOf(w, density, lanterns);
  const built = kept.get(key) ?? buildPlace(w, density, lanterns);
  kept.set(key, built);
  return built;
}

// cine/app/scene.ts
var VS = `precision highp float;
attribute vec3 aA,aB; attribute vec4 cA,cB,gA,gB; attribute vec2 aR;
uniform mat4 uP,uV; uniform float uT,uM,uI,uPR,uK,uOpen,uLvl; uniform float uH[32],uB[16],uHo,uS,uOn,uCz,uTurn,uDim,uNear,uBk,uWr,uMir,uMk; uniform vec4 uGo; uniform mediump float uDay; varying vec4 vC;
float band(float i){return uB[int(clamp(i,0.,15.))];}
float past(float x){x=clamp(x,0.,30.);int i=int(x);return mix(uH[i],uH[i+1],fract(x));}
float ez(float t){return t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;}
vec3 live(vec3 p, vec4 g){
if(g.y!=0.){float r=uT*g.y,c=cos(r),s=sin(r);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
if(abs(g.x-3.)<.5){vec3 o=p-vec3(g.z,1.15,g.w);float r=length(o.xz);p=vec3(g.z,1.15,g.w)+mix(vec3(o.x*.24,.18-r*.75,o.z*.24),o,uOpen);}
if(abs(g.x-4.)<.5){float a=atan(p.z,p.x);p.y*=mix(.62+.38*sin(a*4.-uT*.8),.12+1.25*band(abs(mod(g.z,30.)-15.)),uOn);}
if(abs(g.x-8.)<.5&&uTurn>0.){float t=3.14159*uTurn,r=-p.x;p=mix(vec3(mix(p.x,r,uTurn),p.yz),vec3(-r*cos(t),1.62+r*sin(t)*.92,p.z),sin(t));}
if(abs(g.x-7.)<.5&&g.z!=0.)p.z=mod(p.z+uT*g.z+9.,18.)-9.;
return p;}
void main(){
float d=aR.x,e=ez(clamp((uM-d*.38)/.62,0.,1.));
vec3 p=mix(live(aA,gA),live(aB,gB),e);
float dr=6.2832*fract(d*47.);p+=vec3(cos(dr)*.7,.9,sin(dr)*.7)*4.*e*(1.-e)*(.4+d);
float fl=mix(gA.x>1.5&&gA.x<2.5?1.:0.,gB.x>1.5&&gB.x<2.5?1.:0.,e), du=gA.x<.5&&gB.x<.5?1.:0.;
float wv=(sin(length(p.xz)*2.1-uT*1.9)*.5+.5)*fl; p.y+=wv*uLvl*.16*(1.-uOn);
float ht=past((length(p.xz-vec2(0.,uCz))-1.9)*3.1+uHo)*fl*uOn; p.y+=ht*.3;
if(du>.5)p+=vec3(sin(uT*.13+d*40.),sin(uT*.11+d*20.)*.6,cos(uT*.12+d*30.))*.35;
float q=clamp(length(p.xz)/12.,0.,1.),i=ez(clamp((uI-q*.62-d*.05)/.33,0.,1.)),spark=0.;
// The mark's first moments: the Quran opens on its spine, then the ribbon is laid round it, left to right.
if(uWr<1.&&gA.w>.5&&abs(gA.x-1.)<.1){if(gA.w<1.5){float a=(1.-uBk)*1.5,s=abs(p.x);p.x*=cos(a);p.z+=s*sin(a);i=smoothstep(0.,1.,uI*7.-d*.8);}
else{float t=fract(atan(-p.x,${MID.toFixed(2)}-p.y)/6.2832);i=step(t,uWr);spark=i*smoothstep(.09,0.,uWr-t);}}
// The recitation in the mark: grains lift off the ribbon, each stretch of it with its own pitch, and the pages breathe.
if(uMk>0.&&uOn>0.&&gA.w>.5&&gA.w<2.5&&abs(gA.x-1.)<.1){vec2 o=p.xy-vec2(0.,${MID.toFixed(2)});float l=length(o)+.01;
if(gA.w>1.5)p.xy+=o/l*band(abs(atan(o.x,-o.y))*4.9)*(.06+.5*d*d)*uMk*uOn;else p.z+=uS*uOn*uMk*(.05+.3*d*d);}
p=mix(vec3(p.x*.9,p.y-.7,p.z*.9),p,i);
float up=p.y;if(uMir>0.)p.y=-p.y;vec4 v=uV*vec4(p,1.),c=mix(cA,cB,e);c.a+=spark; gl_Position=uP*v;
vec4 gg=e<.5?gA:gB; float sz=gg.x>.5&&gg.x<1.5&&gg.z>0.?gg.z:1.;
gl_PointSize=clamp((.5+aR.y*.8)*sz*(1.+ht*mix(.2,.5,uDay))*uPR*uK/-v.z,1.2,14.*uPR);
float b=c.a*(1.+wv*uLvl*1.1)*i*(du>.5?.6+.4*sin(uT*1.3+d*60.):1.);
if(uMir>0.)b*=fl>.5||du>.5?0.:uMir*max(0.,1.-up/2.4)*(.65+.35*sin(up*26.+p.x*2.+uT*1.7));
float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b)),sat=smoothstep(.16,.4,hi-lo);
if(gg.x>.5&&gg.x<1.5)b*=1.+uS*uOn*mix(.06+.6*sat,.25+1.1*sat,uDay);
if(gg.x>4.5&&gg.x<5.5)b*=1.+uOn*(2.2*smoothstep(.12,-.05,gg.z-uS*1.6+.55*clamp(abs(p.x)/11.,0.,1.))-.25);
if(gg.x>5.5&&gg.x<6.5)b*=mix(1.,.35+1.9*band(gg.z),uOn);
b*=1.+ht*mix(.35,1.4,uDay);
// What stands beside the eye (the near side of the arcade) would hang in the picture as blurred discs.
if(fl<.5)b*=smoothstep(.3,.45,-v.z/uNear);
vec3 lit=mix(c.rgb,pow(c.rgb/max(hi,.01),vec3(2.4))*hi,min(1.,ht*1.2)*(1.-uDay));
// By night plain white is held back and warmed, so lines read as lamplight and only what is coloured shines.
lit*=mix(vec3(.84,.74,.58),vec3(1.),max(sat,uDay));
vec3 ink=mix(vec3(.2,.165,.115),c.rgb*vec3(.66,.56,.42),sat);
if(c.b>c.r+.15)ink=c.rgb*vec3(.32,.42,.62);
vC=vec4(mix(lit,ink,uDay),uDim*mix(b,min(1.,b*(du>.5?.5:1.45)),uDay));
// Leaving the mark: its points stream to the corner and build the small logo there. uGo is that logo's middle, its half height, and how far along.
if(uGo.w>0.){float g=ez(clamp(uGo.w*1.6-aR.x*.6,0.,1.)),as=uP[1][1]/uP[0][0];vec4 s=uP*uV*vec4(aA,1.);vec2 a=s.xy/s.w,t=uGo.xy+vec2(aA.x/as,aA.y-${MID.toFixed(2)})/${(SIZE * 0.73).toFixed(3)}*uGo.z;
a=mix(a,t,g)+vec2(-(t-a).y,(t-a).x)*(aR.y-.35)*.5*sin(3.1416*g);gl_Position=vec4(a,-1.,1.);gl_PointSize=mix(2.6,1.5,g)*uPR;
vC=vec4(mix(vec3(1.,.86,.55),vec3(.66,.45,.13),uDay),gA.w>.5&&gA.w<2.5&&cA.a+aR.y>.55?.75*smoothstep(0.,.08,uGo.w)*(1.-smoothstep(.92,1.,uGo.w)):0.);}}`;
var FS = `precision mediump float; varying vec4 vC; uniform float uDay;
void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q),a=mix(.8*smoothstep(.13,.045,r)+.26*max(0.,exp(-r*11.)-.064),smoothstep(.2,.09,r),uDay)*vC.a;if(a<=0.)discard;
gl_FragColor=vec4(vC.rgb*a,mix(a*max(vC.r,max(vC.g,vC.b)),a,uDay));}`;
var MV = `precision highp float;attribute vec3 aP;attribute float aS;uniform mat4 uP,uV;uniform float uMir;varying float s,h,m;varying vec3 q;void main(){q=aP;m=floor(aS/10.+.01);s=aS-m*10.;h=aP.y;gl_Position=uP*uV*vec4(aP.x,uMir>0.?-aP.y:aP.y,aP.z,1.);}`;
var MF = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying float s,h,m;varying vec3 q;uniform float uA,uDay,uGrow,uTop,uSw,uMir,uT;uniform vec3 uC;void main(){if(uGrow<1.&&fract(sin(dot(floor(q*34.+.37),vec3(12.99,78.23,37.72)))*4375.85)>=uGrow*1.7-.7*clamp(h/uTop,0.,1.))discard;vec3 k=m<.5?uC:m<1.5?mix(vec3(.5,.54,.55),vec3(.99,.98,.94),uDay):mix(vec3(.05,.05,.045),vec3(.86,.76,.64),uDay);if(m>2.5)k=mix(vec3(.13,.15,.21),vec3(.99,.97,.93),uDay);if(m>3.5)k=mix(vec3(.05,.058,.085),vec3(.9,.84,.75),uDay);vec3 c=k*(.55+.45*s)*(m<.5?.8+.12*h:1.);if(m>4.5)c=mix(mix(vec3(.41,.27,.1),vec3(.71,.56,.32),min(1.,s/.47)),mix(vec3(.9,.78,.53),vec3(.99,.91,.73),max(0.,s-.8)/.2),smoothstep(.4,.85,s))+vec3(.6,.55,.42)*exp(-pow(abs(q.x+(q.y-2.)*.42-uSw)*2.,2.));float a=uA;if(uMir>0.)a*=uMir*max(0.,1.-h/2.4)*(.65+.35*sin(h*26.+q.x*2.+uT*1.7));gl_FragColor=vec4(c*a,a);}`;
var LOOK = {
  mz: { d: 10.2, at: [0, 1.55, 0], sx: 0.36, sy: -0.03, py: 0.165, pit: 7, yaw: 0 },
  mk: { d: 9.7, at: [0.1, 1, 0], sx: 0.4, sy: 0.08, py: 0.14, pit: 15, yaw: -24 },
  md: { d: 10.6, at: [0.25, 2.1, -2.6], sx: 0.36, sy: -0.02, py: 0.04, pit: 9, yaw: 5 },
  hi: { d: 9.4, at: [0, 1.55, 0], sx: 0.38, sy: 0.06, py: 0.02, pit: 9, yaw: 14 },
  sk: { d: 9, at: [0, 2.3, 0], sx: 0.36, sy: 0.02, py: 0, pit: 4, yaw: 0 },
  st: { d: 9, at: [0, 1.1, 0], sx: 0.36, sy: 0.08, py: 0.08, pit: 22, yaw: 20 }
};
var FILL = {
  mz: [[0, 0, 0], [0, 0, 0], 1, 1],
  mk: [[0.03, 0.033, 0.04], [0.075, 0.068, 0.06], 1, 1],
  md: [[0.02, 0.1, 0.05], [0.2, 0.42, 0.26], 0.92, 0.92],
  st: [[0, 0, 0], [0, 0, 0], 1, 1],
  hi: [[0, 0, 0], [0, 0, 0], 1, 1],
  sk: [[0, 0, 0], [0, 0, 0], 0, 0]
};
var stood = /* @__PURE__ */ new Set();
if (typeof addEventListener !== "undefined") addEventListener("welcome-done", () => stood.clear());

// cine/app/film.js
var HALF = Math.tan(20 * Math.PI / 180);
var PART = 0.56;
var mix = (a, b, t) => a + (b - a) * t;
var ez = (t) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
function filmScene(canvas, density) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true });
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const o = gl.createShader(t);
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return p;
  };
  const swap = (s, a, b) => {
    if (!s.includes(a)) throw Error("gone: " + a);
    return s.replace(a, () => b);
  };
  let vs = swap(VS, "p.y+=ht*.3;", "p.y+=ht*(.3+.22*uX)+fl*uX*uOn*.34*band(abs(atan(p.x,p.z))*5.09)*exp(-.1*length(p.xz));");
  vs = swap(vs, "uniform vec4 uGo;", "uniform vec4 uGo;uniform float uX;");
  const foot = (s) => swap(swap(s, "void main()", "uniform highp float uFd,uPx;void main()"), /vec4\(c\*a,a\);}/.test(s) ? "vec4(c*a,a);}" : "mix(a*max(vC.r,max(vC.g,vC.b)),a,uDay));}", (/vec4\(c\*a,a\);}/.test(s) ? "vec4(c*a,a)" : "mix(a*max(vC.r,max(vC.g,vC.b)),a,uDay))") + "*mix(1.,clamp((gl_FragCoord.y/uPx-.44)/.252,0.,1.),uFd);}");
  const pts = prog(vs, foot(FS)), msh = prog(MV, foot(MF));
  const u = (p) => {
    const m = {};
    return (n) => m[n] ??= gl.getUniformLocation(p, n);
  }, U = u(pts), M = u(msh);
  const buf = (d) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return b;
  };
  const W = {};
  let count = 0;
  for (const n of ["mk", "md"]) {
    const b = placeBuilt(n, density, false);
    count = Math.max(count, b.count);
    let top = 0;
    for (let i = 1; i < b.solid.length; i += 4) top = Math.max(top, b.solid[i]);
    W[n] = { b: buf(b.data), solid: buf(b.solid), corners: b.solid.length / 4, top, count: b.count, data: b.data };
  }
  const r = rng(5), rnd = buf(Float32Array.from({ length: count * 2 }, r));
  gl.enable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  const attr = (p, n, k, st, o) => {
    const l = gl.getAttribLocation(p, n);
    if (l < 0) return;
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, k, gl.FLOAT, false, st * 4, o * 4);
  }, off = () => {
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
  };
  const home = (from, to, e, time) => {
    const a = LOOK[from], b = LOOK[to], far = (n) => Math.max(LOOK[n].d * 0.92, 3.15 * (LOOK[n].d / 10.4) / (HALF / PART));
    const at = [0, 1, 2].map((i) => mix(a.at[i], b.at[i], e)), d = mix(far(from), far(to), e), yaw = (-mix(a.yaw, b.yaw, e) * 0.6 + 4 * Math.sin(time * 0.07)) * Math.PI / 180, pit = mix(a.pit, b.pit, e) * Math.PI / 180;
    return { at, eye: [at[0] + Math.sin(yaw) * Math.cos(pit) * d, at[1] + Math.sin(pit) * d, at[2] + Math.cos(yaw) * Math.cos(pit) * d], zoom: PART, sy: 0.44 + 0.02 * PART };
  };
  function draw(s) {
    const e = ez(s.morph), H = home(s.from, s.to, e, s.time), k = s.free, L = (a, b) => a.map((v, i) => mix(v, b[i], k)), at = k ? L(H.at, s.cam.at) : H.at, eye = k ? L(H.eye, s.cam.eye) : H.eye;
    const zoom = k ? H.zoom * (s.cam.zoom / H.zoom) ** k : H.zoom, sy = k ? mix(H.sy, s.cam.sy, k) : H.sy, f = zoom / HALF, N = 0.05, F = 120, px = s.px;
    const P = new Float32Array([f, 0, 0, 0, 0, f, 0, 0, 0, -sy, (F + N) / (N - F), -1, 0, 0, 2 * F * N / (N - F), 0]);
    const raw = eye.map((v, i) => v - at[i]), len = Math.hypot(...raw), z = raw.map((v) => v / len), fl = Math.hypot(z[2], z[0]), x = [z[2] / fl, 0, -z[0] / fl], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], dot = (q) => q[0] * eye[0] + q[1] * eye[1] + q[2] * eye[2];
    const V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x), -dot(y), -dot(z), 1]);
    gl.viewport(0, 0, px, px);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, px + 2, px + 2);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(msh);
    off();
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(M("uP"), false, P);
    gl.uniformMatrix4fv(M("uV"), false, V);
    gl.uniform1f(M("uDay"), 0);
    gl.uniform1f(M("uSw"), 9);
    gl.uniform1f(M("uT"), s.time);
    gl.uniform1f(M("uMir"), 0);
    gl.uniform1f(M("uFd"), s.fade);
    gl.uniform1f(M("uPx"), px);
    const ss = (q) => q * q * (3 - 2 * q), part = (q, a, b) => ss(Math.max(0, Math.min(1, (q - a) / (b - a)))), got = 1;
    for (const [n, q] of s.from === s.to ? [[s.to, part(s.morph, 0.5, 1)]] : [[s.from, 1 - part(s.morph, 0, 0.45)], [s.to, part(s.morph, 0.5, 1)]]) {
      const w = W[n];
      if (q * got < 5e-3) continue;
      gl.uniform1f(M("uGrow"), q * got);
      gl.uniform1f(M("uTop"), w.top);
      gl.uniform1f(M("uA"), FILL[n][2] * (s.dim ?? 1));
      gl.uniform3fv(M("uC"), FILL[n][0]);
      gl.depthMask(true);
      gl.bindBuffer(gl.ARRAY_BUFFER, w.solid);
      attr(msh, "aP", 3, 4, 0);
      attr(msh, "aS", 1, 4, 3);
      gl.drawArrays(gl.TRIANGLES, 0, w.corners);
    }
    gl.useProgram(pts);
    off();
    gl.depthMask(false);
    for (const [n, c] of [[s.from, "A"], [s.to, "B"]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, W[n].b);
      attr(pts, "a" + c, 3, STRIDE, 0);
      attr(pts, "c" + c, 4, STRIDE, 3);
      attr(pts, "g" + c, 4, STRIDE, 7);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, rnd);
    attr(pts, "aR", 2, 2, 0);
    const S = s.snd, one = (n, v) => gl.uniform1f(U(n), v);
    gl.uniformMatrix4fv(U("uP"), false, P);
    gl.uniformMatrix4fv(U("uV"), false, V);
    one("uT", s.time);
    one("uM", s.morph);
    one("uI", s.intro);
    one("uPR", px / 310);
    one("uK", 310 * f / 2 * 0.07 * s.fine);
    one("uDay", 0);
    one("uOpen", s.open * (1 - 0.24 * S.on * (1 - Math.min(1, S.voice * 1.4))));
    one("uTurn", 0);
    one("uDim", s.dim ?? 1);
    one("uNear", k ? 0.9 : len);
    one("uLvl", 0.35);
    one("uBk", 1);
    one("uWr", 1);
    one("uMir", 0);
    one("uMk", 0);
    one("uX", s.x);
    one("uFd", s.fade);
    one("uPx", px);
    one("uHo", 1 - S.lag);
    one("uS", S.voice);
    one("uOn", S.on);
    one("uCz", mix(s.from === "md" ? -3.7 : 0, s.to === "md" ? -3.7 : 0, e));
    gl.uniform4f(U("uGo"), 0, 0, 0, 0);
    gl.uniform1fv(U("uH"), S.hist);
    gl.uniform1fv(U("uB"), S.bands);
    gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, Math.min(W[s.from].count, W[s.to].count));
    gl.finish();
  }
  return { draw, gl, W };
}
export {
  filmScene,
  mix
};
