import { Rng } from '../core/util';
import type { Collision } from './collision';
import { as, mul, rgb, type Col, type Geo } from './geo';
import { Chunk, SHOP_SIGNS } from './mats';
import { drawBike } from '../play/rides';
import { SURF } from './surface';

export interface Ctx {
  col: Collision;
  rng: Rng;
  /** Cars left in car parks; drawn by the traffic system so they can use its light and heavy versions. */
  parked?: { x: number; z: number; a: number; c: number }[];
}
type V3 = [number, number, number];
const LEAF = [0x3f8f3a, 0x4fa045, 0x2f7d3c, 0x5cad4a, 0x3a9150];
/** Looks only: kept apart from the city's own dice so decoration never moves a wall. */
const fx = new Rng(77);

/** A puff of leaf cards lit as if it were one round crown. */
export function crown(g: Geo, x: number, y: number, z: number, rx: number, ry: number, n: number, size: number, col: Col, floor = -0.5) {
  const c = rgb(col), G = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const dy = 1 - ((i + 0.5) / n) * (1 - floor), r = Math.sqrt(1 - dy * dy), a = i * G + fx.range(-0.3, 0.3), dx = Math.sin(a) * r, dz = Math.cos(a) * r, k = fx.range(0.66, 0.96);
    const px = x + dx * rx * k, py = y + dy * ry * k, pz = z + dz * rx * k;
    // Tilt each card off the surface so the outline stays ragged from every side
    let nx = dx + fx.range(-0.75, 0.75), ny = dy * 0.8 + fx.range(-0.45, 0.6), nz = dz + fx.range(-0.75, 0.75), l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const t = fx.range(0, 6.3);
    let ux = Math.cos(t), uy = Math.sin(t), uz = Math.sin(t * 1.7);
    const d = ux * nx + uy * ny + uz * nz;
    ux -= nx * d; uy -= ny * d; uz -= nz * d;
    l = Math.hypot(ux, uy, uz) || 1;
    ux /= l; uy /= l; uz /= l;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux, s = size * fx.range(0.82, 1.18), shade = (0.62 + 0.42 * (dy * 0.5 + 0.5)) * fx.range(0.88, 1.12);
    const C: [number, number, number] = [Math.min(1, c[0] * shade), Math.min(1, c[1] * shade), Math.min(1, c[2] * shade)], u0 = fx.chance(0.5) ? 0 : 0.5, b = g.nv;
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const X = px + (ux * p + vx * q) * s, Y = py + (uy * p + vy * q) * s, Z = pz + (uz * p + vz * q) * s;
      const ox = (X - x) / rx, oy = (Y - y) / ry + 0.25, oz = (Z - z) / rx, ol = Math.hypot(ox, oy, oz) || 1;
      g.vert(X, Y, Z, ox / ol, oy / ol, oz / ol, C, u0 + (p + 1) * 0.25, 0.5 + (q + 1) * 0.25);
    }
    g.tri(b, b + 1, b + 2);
    g.tri(b, b + 2, b + 3);
  }
}

export function tree(ch: Chunk, k: Ctx, x: number, z: number, s = 1, y = 0.1) {
  const c = k.rng.pick(LEAF), g = ch.solid, wide = k.rng.next(), h = (2.3 + fx.range(0, 0.7)) * s, turn = fx.range(0, 6.3);
  // Mostly spreading angsana, some rounder shade trees, now and then a tecoma in pink bloom
  const pink = fx.chance(0.07), col: Col = pink ? 0xffa9d2 : mul(c, 1.25), bark = as(SURF.bark, pink ? 0x8a7a6c : 0x7a5f45), rx = (wide > 0.45 ? 2.35 : 1.9) * s, ry = (wide > 0.45 ? 1.15 : 1.5) * s;
  g.lathe(x, y, z, [[0.3 * s, 0], [0.2 * s, 0.35 * s], [0.16 * s, h]], bark, { seg: 7, exact: true, smooth: true, cap: false });
  for (let i = 0; i < 3; i++) {
    const a = turn + i * 2.1, e: V3 = [x + Math.sin(a) * rx * 0.62, y + h + ry * 0.75, z + Math.cos(a) * rx * 0.62];
    g.tube([x, y + h * 0.88, z], e, 0.075 * s, bark, 4);
  }
  crown(ch.leaf, x, y + h + ry * 0.95, z, rx, ry, 17, 1.02 * s, col);
  for (let i = 0; i < 2; i++) {
    const a = turn + 1 + i * 2.8;
    crown(ch.leaf, x + Math.sin(a) * rx * 0.62, y + h + ry * (i ? 0.55 : 1.35), z + Math.cos(a) * rx * 0.62, rx * 0.62, ry * 0.7, 8, 0.86 * s, mul(col, i ? 0.92 : 1.1));
  }
  k.col.circle(x, z, 0.32 * s, y + 4 * s);
}

export function palm(ch: Chunk, k: Ctx, x: number, z: number, s = 1, y = 0.1) {
  const g = ch.solid, h = k.rng.range(5, 7.5) * s, lean = k.rng.range(-0.5, 0.5), turn = k.rng.range(0, 6), bark = as(SURF.bark, 0xa08a6a), L = ch.leaf;
  const at = (t: number): V3 => [x + lean * t * t, y + h * t, z];
  for (let i = 0; i < 4; i++) g.tube(at(i / 4), at((i + 1.04) / 4), (0.2 - i * 0.018 + (i ? 0 : 0.04)) * s, bark, 7);
  g.ball(x + lean, y + h + 0.05, z, 0.24 * s, 0.34 * s, 0x6f8a3c, 7, 4, { exact: true });
  const ox = x + lean, oy = y + h + 0.2 * s, n = 13;
  for (let i = 0; i < n; i++) {
    // Each frond: a drooping midrib with two leaf blades folded down along it
    const a = turn + (i / n) * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a), up = i % 2 ? 0.95 : 0.35, len = fx.range(2.7, 3.2) * s, w = 0.72 * s, c = rgb(i % 3 ? 0x6fb04c : 0x4f9a40), mid: V3[] = [];
    for (let j = 0; j <= 4; j++) { const t = j / 4; mid.push([ox + sx * len * t * (1 - 0.14 * t), oy + (up * t * 1.5 - (1.5 + up * 0.75) * t * t) * s, z + cz * len * t * (1 - 0.14 * t)]); }
    for (const side of [-1, 1]) {
      const b = L.nv;
      for (let j = 0; j <= 4; j++) {
        const t = j / 4, m = mid[j], ex = cz * side * w, ez = -sx * side * w, q = 0.6 + t * 0.5, C: [number, number, number] = [c[0] * q, c[1] * q, c[2] * q];
        L.vert(m[0], m[1], m[2], sx * 0.35, 0.93, cz * 0.35, C, t, 0.25);
        L.vert(m[0] + ex, m[1] - 0.3 * s, m[2] + ez, cz * side * 0.5 + sx * 0.3, 0.8, -sx * side * 0.5 + cz * 0.3, C, t, side > 0 ? 0.01 : 0.49);
      }
      for (let j = 0; j < 4; j++) L.tri(b + j * 2, b + j * 2 + 1, b + j * 2 + 2), L.tri(b + j * 2 + 1, b + j * 2 + 3, b + j * 2 + 2);
    }
  }
  k.col.circle(x, z, 0.28 * s, y + h);
}

export function bush(ch: Chunk, k: Ctx, x: number, z: number, s = 1, y = 0.1) {
  const c = k.rng.pick(LEAF), bloom = k.rng.next() < 0.3;
  crown(ch.leaf, x, y + 0.3 * s, z, 0.72 * s, 0.55 * s, 9, 0.46 * s, c, -0.1);
  if (bloom) crown(ch.leaf, x, y + 0.42 * s, z, 0.7 * s, 0.52 * s, 6, 0.26 * s, fx.pick([0xe0447c, 0xf08a24, 0xf6d23c, 0xffffff]), 0.1);
}

/** Street lamp whose arm reaches along local +z. */
export function lamp(ch: Chunk, k: Ctx, x: number, z: number, rot: number) {
  ch.stamp('lamp', x, 0.1, z, rot);
  ch.at(x, 0.1, z, rot, () => {
    ch.glow.box(0, 6.74, 1.78, 0.22, 0.04, 0.56, 0xffe2ac);
    ch.lightPool(0, 2.4, 8.5, 0xffb866, 0.05);
  });
  k.col.circle(x, z, 0.16, 6);
}

export function bench(ch: Chunk, k: Ctx, x: number, z: number, along: 'x' | 'z') {
  ch.stamp('bench', x, 0.12, z, along === 'x' ? Math.PI / 2 : 0);
  along === 'x' ? k.col.ledge(x, z, 2.2, 0.55, 0.55) : k.col.ledge(x, z, 0.55, 2.2, 0.55);
}

export function planter(ch: Chunk, k: Ctx, x: number, z: number, w: number, d: number) {
  ch.solid.box(x, 0.1, z, w, 0.4, d, 0xc9c2b6, { top: 0x5b4632, shade: 0.8 });
  ch.fine.box(x, 0.44, z, w + 0.1, 0.11, d + 0.1, 0xe5dfd4, { top: 0x5b4632 });
  const n = Math.max(1, Math.round(Math.max(w, d) / 1.2)), m = Math.min(w, d);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5, c = k.rng.pick(LEAF), X = x + (w >= d ? t * w : 0), Z = z + (w >= d ? 0 : t * d);
    crown(ch.leaf, X, 0.72, Z, Math.max(0.5, m * 0.42), 0.42, 7, 0.44, c, 0);
    if (fx.chance(0.35)) crown(ch.leaf, X, 0.82, Z, Math.max(0.45, m * 0.4), 0.4, 5, 0.22, fx.pick([0xe0447c, 0xf6d23c, 0xffffff, 0xd6336c]), 0.2);
  }
  k.col.ledge(x, z, w, d, 0.55);
}

export function bin(ch: Chunk, k: Ctx, x: number, z: number) {
  ch.stamp('bin', x, 0.1, z, fx.range(0, 6));
  k.col.circle(x, z, 0.3, 0.95);
}

export function table(ch: Chunk, k: Ctx, x: number, z: number, col: number) {
  ch.stamp('table', x, 0.12, z, fx.range(0, 6), col);
  k.col.circle(x, z, 0.62, 0.85);
}

/** Hawker stall, counter facing local +z. */
export function stall(ch: Chunk, k: Ctx, x: number, z: number, rot: number, sign: string, awning: number, food = true) {
  ch.stamp('stall', x, 0.12, z, rot, awning, 'fine', 1, food ? '' : 'case food greens pot soup');
  ch.at(x, 0.12, z, rot, () => {
    // Striped canvas roof, sagging slightly, with a scalloped front
    const g = ch.solid, n = 10, roof = (t: number): [number, number] => [1.35 - t * 2.1, 2.2 + 0.5 * t - 0.09 * Math.sin(t * Math.PI)];
    for (let i = 0; i < n; i++) {
      const a = -1.5 + (i * 3) / n, b = a + 3 / n, c = i % 2 ? 0xfbf7ee : awning;
      for (let j = 0; j < 3; j++) { const [z0, y0] = roof(j / 3), [z1, y1] = roof((j + 1) / 3); g.quad2([a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1], c); }
      g.quad2([a + 0.03, 1.98, 1.36], [b - 0.03, 1.98, 1.36], [b, 2.2, 1.35], [a, 2.2, 1.35], c);
    }
    ch.fine.box(0, 2.63, 0.16, 2.72, 0.7, 0.08, 0x2b2f33);
    ch.sign(sign, 0, 2.98, 0.22, 2.6, 0.62, 0, true);
    ch.glow.box(0, 2.1, 0.3, 1.6, 0.05, 0.07, 0xfff1cf);
    ch.lightPool(0, 1.2, 3.4, 0xffd9a0, 0.06);
  });
  const side = Math.abs(Math.sin(rot)) > 0.7;
  k.col.box(x, z, side ? 1.3 : 2.7, side ? 2.7 : 1.3, 3);
}

const FACADE = [0xe9c46a, 0xf4a261, 0x8ecae6, 0xa8dadc, 0xf7cad0, 0xb5e48c, 0xffd6a5, 0xcdb4db, 0xe5e5e5, 0xf28482, 0x84a59d, 0xfaedcd, 0x90be6d];
const SHUTTER = [0x2a6f97, 0x386641, 0x9b2226, 0x5f0f40, 0x006d77, 0x7f4f24];
const TILE = [0xa9472b, 0x8f3f29, 0xb65a35, 0x7f3b2a];

/** One KL shophouse, front at local z = d/2 facing +z. Mouldings, ledges and air-conditioners go in the near-only layer. */
export function shophouse(ch: Chunk, rng: Rng, x: number, z: number, rot: number, w: number, d: number, floors = 2, y = 0.12) {
  ch.at(x, y, z, rot, () => {
    const g = ch.solid, f = ch.fine, c = rng.pick(FACADE), trim = 0xfaf7f0, sh = rng.pick(SHUTTER), f0 = 3.4, fh = 3, zf = d / 2, h = f0 + fh * (floors - 1), W = w / 2, zi = zf - 2.18;
    // Five-foot way: ground floor set back behind pillars.
    g.box(0, 0, -1.1, w, f0, d - 2.2, mul(c, 0.82), { noTop: true });
    const shut = rng.chance(0.3);
    g.quad([-W + 0.4, 0.05, zi], [W - 0.4, 0.05, zi], [W - 0.4, 2.75, zi], [-W + 0.4, 2.75, zi], shut ? as(SURF.shutter, fx.pick([0x8a949b, 0x9aa7ad, 0x6f8f86])) : 0x2b3439);
    if (rng.chance(0.75) && !shut) {
      const n = 4, x0 = -W + 0.55, step = (w - 1.1) / n;
      ch.glow.quad([x0, 0.55, zi + 0.02], [W - 0.55, 0.55, zi + 0.02], [W - 0.55, 2.6, zi + 0.02], [x0, 2.6, zi + 0.02], fx.pick([0xe8c98d, 0xf0dbb0, 0xd9e6ea, 0xeac79c]));
      for (let i = 0; i <= n; i++) f.box(x0 + i * step, 0.05, zi + 0.05, 0.09, 2.65, 0.08, sh);
      f.box(0, 2.05, zi + 0.05, w - 1.1, 0.07, 0.07, sh);
      // Goods on display
      for (let i = 0; i < 5; i++) f.box(x0 + 0.4 + i * ((w - 1.8) / 5) + fx.range(0, 0.3), 0.05, zi + fx.range(0.35, 0.6), fx.range(0.4, 0.75), fx.range(0.35, 0.95), 0.4, fx.pick([0xe2383f, 0xffc61a, 0x1c6dd0, 0x2a9d8f, 0xf4f1ea, 0xb98a56, 0xff7f11]), { shade: 0.7 });
    }
    f.box(0, 2.75, zi + 0.1, w - 0.8, 0.2, 0.25, trim);
    for (const s of [-1, 1]) {
      g.box(s * (W - 0.22), 0, zf - 0.22, 0.44, f0, 0.44, trim, { noTop: true, shade: 0.86 });
      f.box(s * (W - 0.24), 0, zf - 0.22, 0.54, 0.34, 0.54, mul(c, 0.7));
      f.box(s * (W - 0.26), f0 - 0.42, zf - 0.22, 0.56, 0.16, 0.6, trim);
      f.box(s * (W - 0.14), f0, zf + 0.05, 0.28, h - f0, 0.14, trim, { noTop: true });
    }
    g.box(0, f0, 0, w, h - f0, d, c, { shade: 0.94 });
    f.box(0, f0 - 0.12, zf + 0.02, w, 0.2, 0.34, trim, { shade: 0.85 });
    f.box(0, h - 0.22, zf + 0.08, w, 0.24, 0.42, trim, { shade: 0.85 });
    for (let fl = 0; fl < floors - 1; fl++) {
      const y0 = f0 + fl * fh + 0.75;
      if (fl) f.box(0, y0 - 0.86, zf + 0.04, w, 0.12, 0.2, trim);
      for (let i = 0; i < 3; i++) {
        const xx = (i - 1) * (w / 3.3), sl = as(SURF.shutter, sh), dark = 0x33434c;
        g.quad([xx - 0.75, y0, zf + 0.02], [xx + 0.75, y0, zf + 0.02], [xx + 0.75, y0 + 1.7, zf + 0.02], [xx - 0.75, y0 + 1.7, zf + 0.02], trim);
        g.quad([xx - 0.62, y0 + 0.08, zf + 0.035], [xx + 0.62, y0 + 0.08, zf + 0.035], [xx + 0.62, y0 + 1.6, zf + 0.035], [xx - 0.62, y0 + 1.6, zf + 0.035], dark);
        // Louvred shutters, some thrown open
        const open = fx.chance(0.35);
        for (const s of [-1, 1]) open ? f.box(xx + s * 0.86, y0 + 0.08, zf + 0.09, 0.46, 1.52, 0.05, sl) : f.box(xx + s * 0.31, y0 + 0.08, zf + 0.06, 0.58, 1.52, 0.06, sl);
        f.box(xx, y0 - 0.1, zf + 0.13, 1.7, 0.1, 0.26, trim, { shade: 0.8 });
        f.box(xx, y0 + 1.7, zf + 0.12, 1.64, 0.13, 0.24, trim);
      }
      if (rng.chance(0.35) && fl) {
        ch.stamp('ac', w * 0.33, y0 - 0.78, zf + 0.3, 0);
        f.tube([w * 0.42, y0 - 0.5, zf + 0.12], [w * 0.42, 0.1, zf + 0.06], 0.025, 0xd9d9d4, 4);
      }
    }
    f.tube([-W + 0.1, 0, zf + 0.12], [-W + 0.1, h, zf + 0.12], 0.05, 0xb9b4a8, 5);
    if (rng.chance(0.55)) {
      g.gable(0, h - 0.06, 0, w + 0.06, 2.1, d + 1.1, rng.pick(TILE), c);
      g.box(-W, h, 0, 0.3, 1.1, d, trim);
      f.box(0, h + 1.98, 0, w, 0.14, 0.3, 0x8f3f29);
    } else {
      g.box(0, h, zf - 0.2, w, 1, 0.4, trim);
      g.box(0, h + 1, zf - 0.2, w * 0.45, 0.7, 0.4, trim);
      f.box(0, h + 0.92, zf - 0.2, w + 0.1, 0.12, 0.56, mul(c, 0.9));
      f.box(0, h + 1.66, zf - 0.2, w * 0.5, 0.12, 0.56, mul(c, 0.9));
      const tx = rng.range(-2, 2);
      g.cyl(tx, h, -1, 0.75, 0.75, 1.5, 0x4d8fb0, 10);
      g.quad([-W, h + 0.02, zf - 0.4], [W, h + 0.02, zf - 0.4], [W, h + 0.02, -d / 2], [-W, h + 0.02, -d / 2], 0xc9c8c1);
    }
    if (rng.chance(0.86)) {
      f.box(0, f0 - 0.43, zf + 0.2, w * 0.88, 1.04, 0.14, 0x2b2f33);
      ch.sign(rng.pick(SHOP_SIGNS), 0, f0 + 0.09, zf + 0.28, w * 0.86, 0.98);
    }
    if (rng.chance(0.22)) {
      const s = rng.pick(SHOP_SIGNS);
      ch.sign(s, W - 0.3, f0 + 2.2, zf + 1, 1.9, 0.6, Math.PI / 2, true);
      f.tube([W - 0.3, f0 + 2.56, zf], [W - 0.3, f0 + 2.56, zf + 1.95], 0.03, 0x3a4147);
    }
  });
}

/** Street art for a bare end wall: sun rays, a hibiscus and a wau. Faces local +z. */
function mural(ch: Chunk, x: number, z: number, rot: number, w: number, h: number) {
  const set = fx.pick([[0xf6c445, 0xf08a24, 0xe2383f, 0x1f8a7c], [0x7fc8e8, 0x1c6dd0, 0xffc61a, 0xe0447c], [0xf4a6a0, 0xd6336c, 0xfff1c9, 0x2a6f97]]), at = (s: number, c: Col) => as(SURF.wall, mul(c, s));
  ch.at(x, 0.12, z, rot, () => {
    const g = ch.mark, d = 0.05, cx = fx.range(-w * 0.12, w * 0.12), cy = h * 0.42, W = w / 2;
    // Rays clipped to the wall
    const edge = (a: number): V3 => { const s = Math.sin(a), c = Math.cos(a), k = Math.min(s > 0 ? (W - cx) / s : s < 0 ? (-W - cx) / s : 1e9, c > 0 ? (h - cy) / c : c < 0 ? -cy / c : 1e9); return [cx + s * k, cy + c * k, d]; };
    const corner = [Math.atan2(W - cx, h - cy), Math.atan2(W - cx, -cy), Math.atan2(-W - cx, -cy), Math.atan2(-W - cx, h - cy)].map((a) => (a + 6.2832) % 6.2832);
    const cuts = [...Array.from({ length: 24 }, (_, i) => (i / 24) * 6.2832), ...corner].sort((a, b) => a - b);
    cuts.forEach((a, i) => { const b = cuts[(i + 1) % cuts.length] + (i === cuts.length - 1 ? 6.2832 : 0), n = Math.floor((((a + b) / 2) / 6.2832) * 24); g.tri3([cx, cy, d], edge(b), edge(a), at(1, n % 2 ? set[0] : set[1])); });
    const R = Math.min(w, h) * 0.34, petal = (px: number, py: number, r: number, a: number, wide: number, c: Col, z1: number) => {
      const s = Math.sin(a), k = Math.cos(a), q = (u: number, v: number): V3 => [px + (s * v + k * u) * r, py + (k * v - s * u) * r, z1], pts = [q(0, 0.05), q(wide * 0.8, 0.45), q(wide, 0.78), q(wide * 0.55, 1), q(0, 0.94), q(-wide * 0.55, 1), q(-wide, 0.78), q(-wide * 0.8, 0.45)];
      for (let i = 1; i < 7; i++) g.tri3(pts[0], pts[i], pts[i + 1], i % 2 ? c : mul(c, 0.93));
    };
    for (const s of [-1, 1]) petal(cx + s * R * 0.7, cy - R * 0.62, R * 0.9, s * 1.9, 0.3, at(1, set[3]), d + 0.02);
    for (let i = 0; i < 5; i++) petal(cx, cy, R * 1.12, 0.3 + (i / 5) * 6.2832, 0.46, at(1, 0xfdf6e6), d + 0.03);
    for (let i = 0; i < 5; i++) petal(cx, cy, R, 0.3 + (i / 5) * 6.2832, 0.44, at(1, set[2]), d + 0.05);
    for (let i = 0; i < 5; i++) petal(cx, cy, R * 0.45, 0.3 + (i / 5) * 6.2832, 0.3, at(0.55, set[2]), d + 0.07);
    g.quad([cx - 0.12, cy, d + 0.09], [cx + 0.12, cy, d + 0.09], [cx + R * 0.62 + 0.1, cy + R * 0.62, d + 0.09], [cx + R * 0.62 - 0.14, cy + R * 0.62 + 0.1, d + 0.09], at(1, 0xffd75e));
    for (let i = 0; i < 5; i++) petal(cx + R * 0.62, cy + R * 0.62, R * 0.16, (i / 5) * 6.2832, 0.42, at(1, 0xffe9a0), d + 0.11);
  });
}

/** Row of shophouses centred at (x,z), fronts facing rot. */
export function shopRow(ch: Chunk, k: Ctx, x: number, z: number, rot: number, len: number, d = 14, maxFloors = 3) {
  const n = Math.max(1, Math.round(len / 7)), w = len / n;
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * w - len / 2;
    const floors = k.rng.int(2, maxFloors);
    shophouse(ch, k.rng, x + t * c, z - t * s, rot, w, d, floors);
    // Paint the exposed gable ends; the back half only, clear of the walkway
    for (const e of [-1, 1]) if (i === (e < 0 ? 0 : n - 1) && fx.chance(0.75)) {
      const o = e * (len / 2 + 0.01), b = -d * 0.1;
      mural(ch, x + o * c + b * s, z - o * s + b * c, rot + (e * Math.PI) / 2, d * 0.72, 3.4 + 3 * (floors - 1) - 0.4);
    }
  }
  const side = Math.abs(s) > 0.7;
  // Colliders leave the five-foot way walkable.
  const off = -1.1, bx = x + s * off, bz = z + c * off;
  k.col.box(bx, bz, side ? d - 2.2 : len, side ? len : d - 2.2, 11);
}

const GLASS = [0x9fc3d6, 0x86aebf, 0xb7ccd6, 0x7fa6b8, 0xa9c7bd, 0xc3cfd6, 0x8fb8cf];
const PAINT = [0xf1e9da, 0xe8d9c5, 0xd9e2e4, 0xf3dcc9, 0xe3e6d4, 0xdcd3e0, 0xf5efe6];

export function office(ch: Chunk, k: Ctx, x: number, z: number, w: number, d: number, h: number) {
  const r = k.rng, col = r.pick(GLASS), frame = r.pick([0xdfe5e8, 0x4d5a63, 0xc7b89a, 0xeceff1]);
  const pod = r.range(5, 9);
  ch.glass.box(x, 0.12, z, w, pod, d, mul(col, 0.85), { uv: [14, 14], top: 0xb8bec2, shade: 0.8 });
  ch.solid.box(x, 0.12 + pod, z, w + 0.6, 0.5, d + 0.6, frame);
  // Entrance canopy and a colonnade around the base
  for (const s of [-1, 1]) {
    ch.solid.box(x, 3.6, z + s * (d / 2 + 1.1), 9, 0.3, 2.4, frame);
    ch.glow.box(x, 3.54, z + s * (d / 2 + 1.1), 8, 0.05, 0.25, 0xfff4da);
    for (let i = -3; i <= 3; i++) if (i) ch.fine.box(x + (i * w) / 6.6, 0.12, z + s * (d / 2 + 0.16), 0.5, pod, 0.4, frame, { noTop: true });
    for (let i = -3; i <= 3; i++) ch.fine.box(x + s * (w / 2 + 0.16), 0.12, z + (i * d) / 6.6, 0.4, pod, 0.5, frame, { noTop: true });
  }
  const y = 0.62 + pod, tw = w * r.range(0.68, 0.86), td = d * r.range(0.68, 0.86);
  const style = r.int(0, 3);
  if (style === 0) {
    ch.glass.box(x, y, z, tw, h, td, col, { uv: [14, 14], top: 0x9aa4aa });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ch.solid.box(x + (sx * tw) / 2, y, z + (sz * td) / 2, 1, h + 1.6, 1, frame);
    ch.solid.box(x, y + h, z, tw * 0.5, 3, td * 0.5, frame);
  } else if (style === 1) {
    ch.glass.box(x, y, z, tw, h * 0.7, td, col, { uv: [14, 14], top: 0x9aa4aa });
    ch.glass.box(x, y + h * 0.7, z, tw * 0.7, h * 0.3, td * 0.7, col, { uv: [14, 14], top: 0x9aa4aa });
    ch.solid.cyl(x, y + h, z, 0.25, 0.08, 9, 0xe2383f, 5);
  } else if (style === 2) {
    const q = Math.min(tw, td) * 0.5;
    ch.glass.cyl(x, y, z, q, q, h, col, 14, { uv: [14, 14], smooth: true });
    ch.solid.cyl(x, y + h, z, q * 1.05, q * 0.85, 2, frame, 14);
  } else {
    ch.flat.box(x, y, z, tw, h, td, r.pick(PAINT), { uv: [13, 13], top: 0xa7adb0 });
    ch.solid.box(x, y + h, z, tw + 0.8, 0.8, td + 0.8, frame);
    ch.solid.box(x + tw * 0.2, y + h + 0.8, z, 4, 2.4, 4, 0xb8c0c4);
  }
  k.col.box(x, z, w, d, 99);
}

export function condo(ch: Chunk, k: Ctx, x: number, z: number, w: number, d: number, h: number) {
  const r = k.rng, c = r.pick(PAINT), acc = r.pick([0xc8553d, 0x588b8b, 0x2a6f97, 0xe9a03b, 0x7f5539]);
  ch.solid.box(x, 0.12, z, w + 2, 3.6, d + 2, 0xcfc8bc, { shade: 0.8 });
  ch.flat.box(x, 3.72, z, w, h, d, c, { uv: [13, 12.4], top: 0xaab0b2 });
  ch.solid.box(x - w * 0.5, 3.72, z, 0.9, h + 2, d * 0.4, acc);
  ch.solid.box(x + w * 0.5, 3.72, z, 0.9, h + 2, d * 0.4, acc);
  ch.solid.box(x, 3.72 + h, z, w * 0.5, 2.6, d * 0.6, mul(c, 0.9));
  const step = 3.1 * 2;
  for (let y = 5; y < h; y += step) ch.solid.box(x, y, z, w * 0.7, 0.35, d + 1.8, 0xf5f2ec);
  // Glass-fronted balconies with washing out to dry
  const long = w >= d;
  for (let y = 6.9; y < h; y += 3.1)
    for (const s of [-1, 1]) for (const o of [-0.22, 0.22]) {
      const bx = long ? x + o * w : x + s * (w / 2 + 0.5), bz = long ? z + s * (d / 2 + 0.5) : z + o * d, bw = long ? w * 0.2 : 1, bd = long ? 1 : d * 0.2;
      ch.solid.box(bx, y, bz, bw, 0.16, bd, 0xf5f2ec, { shade: 0.7 });
      ch.fine.box(long ? bx : bx + s * 0.46, y + 0.16, long ? bz + s * 0.46 : bz, long ? bw : 0.05, 0.85, long ? 0.05 : bd, 0xa9cbd6);
      if (y < 24 && fx.chance(0.35)) for (let i = 0; i < 4; i++) ch.fine.box(long ? bx - bw * 0.35 + i * bw * 0.2 : bx + s * 0.3, y + 0.75, long ? bz + s * 0.3 : bz - bd * 0.35 + i * bd * 0.2, long ? 0.45 : 0.04, 0.8, long ? 0.04 : 0.45, fx.pick([0xe2383f, 0xf4f1ea, 0x1c6dd0, 0xffc61a, 0x7a8f9a]));
    }
  k.col.box(x, z, w + 2, d + 2, 99);
}

export function parkedCar(_ch: Chunk, k: Ctx, x: number, z: number, rot: number) {
  k.parked?.push({ x, z, a: rot, c: k.rng.pick([0xd7263d, 0xf5f5f5, 0x2e4057, 0xb0b7bc, 0x1b998b, 0xf4d35e, 0x3a86ff]) });
  const s = Math.abs(Math.sin(rot)) > 0.7;
  k.col.box(x, z, s ? 3.6 : 1.6, s ? 1.6 : 3.6, 1.4);
}

/** Hire bikes in a stand. */
export function bikes(ch: Chunk, x: number, z: number, n: number, gap: number) {
  for (let i = 0; i < n; i++) ch.at(x + (i - (n - 1) / 2) * gap, 0.14, z, 0.12, () => drawBike(ch.fine, [0xe2383f, 0xffc61a, 0x2a9d8f][i % 3]));
}

/** Painted bay of hire scooters, all facing local +z. */
export function scooters(ch: Chunk, k: Ctx, x: number, z: number, rot: number) {
  const c = Math.cos(rot), s = Math.sin(rot), at = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
  ch.at(x, 0.12, z, rot, () => {
    ch.solid.box(0, 0, 0, 3.5, 0.035, 1.75, 0xf4f1ea);
    ch.solid.box(0, 0, 0, 3.34, 0.045, 1.59, 0x5a30cc);
    for (let i = 0; i < 4; i++) {
      const u = -1.2 + i * 0.8;
      // A low dock holds each front wheel
      for (const e of [-0.075, 0.075]) ch.fine.tube([u + e, 0.04, 0.68], [u + e, 0.3, 0.6], 0.018, 0xc9d0d6, 6);
      ch.fine.tube([u - 0.075, 0.3, 0.6], [u + 0.075, 0.3, 0.6], 0.018, 0xc9d0d6, 6);
    }
    ch.solid.box(1.95, 0, -0.62, 0.34, 0.12, 0.34, 0x2a2f37);
    ch.solid.box(1.95, 0, -0.62, 0.16, 2.72, 0.16, 0x5a30cc);
    ch.solid.box(1.95, 2.24, -0.6, 1.5, 0.5, 0.1, 0x4a22b8);
  });
  for (let i = 0; i < 4; i++) {
    const [u, v] = at(-1.2 + i * 0.8, 0.02), a = rot + (((i * 3) % 4) - 1.5) * 0.03, y = 0.16, p = (dz: number): [number, number] => [u + Math.sin(a) * dz, v + Math.cos(a) * dz];
    ch.stamp('skuter/far', u, y, v, a, 0x9a72ff);
    ch.stamp('depan/far', u, y, v, a, 0x9a72ff);
    for (const w of [-0.45, 0.485]) ch.stamp('roda/far', p(w)[0], y + 0.112, p(w)[1], a);
  }
  const [px, pz] = at(1.95, -0.54);
  ch.sign('e-SKUTER', px, 2.61, pz, 1.4, 0.4, rot, true);
  k.col.circle(at(1.95, -0.62)[0], at(1.95, -0.62)[1], 0.16, 2.8);
  Math.abs(s) > 0.7 ? k.col.box(x, z, 1.2, 3.2, 1.1) : k.col.box(x, z, 3.2, 1.2, 1.1);
}

/** Lanterns strung between two points. */
export function lanterns(ch: Chunk, a: [number, number, number], b: [number, number, number], n: number, col = 0xff3b30) {
  let px = a[0], py = a[1], pz = a[2];
  for (let i = 1; i <= n + 1; i++) {
    const t = i / (n + 1), sag = Math.sin(t * Math.PI) * 0.7;
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - sag, z = a[2] + (b[2] - a[2]) * t;
    ch.solid.tube([px, py, pz], [x, y, z], 0.02, 0x3a3a3a, 3);
    if (i <= n) {
      ch.glow.lathe(x, y - 0.35, z, [[0.12, -0.26], [0.27, -0.16], [0.31, 0], [0.27, 0.16], [0.12, 0.26]], col, { seg: 9, exact: true, cap: false });
      ch.solid.cyl(x, y - 0.68, z, 0.05, 0.05, 0.1, 0xffc61a, 4);
    }
    px = x;
    py = y;
    pz = z;
  }
}
