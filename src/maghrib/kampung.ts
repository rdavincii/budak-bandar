/**
 * Kampung Paya, Kampung Baru: real streets and house outlines (© OpenStreetMap contributors), invented houses.
 * x runs east and z south, in metres. "The lane" is Lorong Raja Muda Musa 3, which really does point at the Twin Towers.
 */
import * as THREE from 'three';
import { clamp, Rng } from '../core/util';
import { Cards, fresh, Mesher, type Coat } from './build';
import data from './kampung.json';
import { L } from './paint';

export type P2 = [number, number];
const LANE: P2[] = [[-140.8, 33.8], [-128.8, 48.4], [-112.5, 68.3], [-99.5, 84.1], [-79, 109.2], [-72.7, 116.9], [-48.5, 146.5], [-36.6, 161], [-16.5, 185.5]];
const FIELD: P2[] = [[-114.9, 60], [-40.1, 56.4], [-5.9, 139.8], [-34.7, 157.8]];
/** A spot beside the lane: `s` metres along it from Mak's end, `o` metres to the right when walking to the shop. */
export function along(s: number, o = 0): { x: number; z: number; a: number } {
  for (let i = 0; i < LANE.length - 1; i++) {
    const [ax, az] = LANE[i], [bx, bz] = LANE[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (s <= l || i === LANE.length - 2) { const ux = (bx - ax) / l, uz = (bz - az) / l; return { x: ax + ux * s - uz * o, z: az + uz * s + ux * o, a: Math.atan2(ux, uz) }; }
    s -= l;
  }
  return { x: 0, z: 0, a: 0 };
}
export const laneS = (x: number, z: number) => {
  let best = 1e9, out = 0, run = 0;
  for (let i = 0; i < LANE.length - 1; i++) {
    const [ax, az] = LANE[i], [bx, bz] = LANE[i + 1], l = Math.hypot(bx - ax, bz - az), t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l), 0, 1), d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
    if (d < best) (best = d), (out = run + t * l);
    run += l;
  }
  return { s: out, d: best };
};
const inPoly = (x: number, z: number, p: number[][]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
export const onField = (x: number, z: number) => inPoly(x, z, FIELD);

/* ---------------------------------------------------------------- What you can bump into */
interface Solid { x: number; z: number; hw: number; hd: number; c: number; s: number; r: number; top: number; net?: boolean }
const CELL = 8;
export class Bumps {
  private grid = new Map<number, Solid[]>();
  all: Solid[] = [];
  private key = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  add(o: Partial<Solid> & { x: number; z: number }, a = 0) {
    const q: Solid = { hw: 0, hd: 0, r: 0, top: 9, ...o, c: Math.cos(a), s: Math.sin(a) }, R = Math.hypot(q.hw, q.hd) + q.r + 1, seen = new Set<number>();
    this.all.push(q);
    for (let x = q.x - R; x < q.x + R + CELL; x += CELL) for (let z = q.z - R; z < q.z + R + CELL; z += CELL) { const k = this.key(Math.min(x, q.x + R), Math.min(z, q.z + R)); if (!seen.has(k)) { seen.add(k); const l = this.grid.get(k); l ? l.push(q) : this.grid.set(k, [q]); } }
  }
  near(x: number, z: number) { return this.grid.get(this.key(x, z)) ?? []; }
  /** Pushes a round body out of everything it touches. Returns how hard it was pushed. */
  clear(p: { x: number; z: number }, r: number, y = 0) {
    let hit = 0;
    for (let pass = 0; pass < 2; pass++) for (const q of this.near(p.x, p.z)) {
      if (y >= q.top) continue;
      const dx = p.x - q.x, dz = p.z - q.z, u = dx * q.c + dz * q.s, v = -dx * q.s + dz * q.c, cu = clamp(u, -q.hw, q.hw), cv = clamp(v, -q.hd, q.hd);
      let nu = u - cu, nv = v - cv, d = Math.hypot(nu, nv), push = r + q.r - d;
      if (push <= 0) continue;
      if (d < 1e-4) { const pu = q.hw - Math.abs(u), pv = q.hd - Math.abs(v); pu < pv ? ((nu = Math.sign(u) || 1), (nv = 0), (push = pu + r)) : ((nv = Math.sign(v) || 1), (nu = 0), (push = pv + r)); d = 1; }
      nu /= d; nv /= d;
      p.x += (nu * q.c - nv * q.s) * push;
      p.z += (nu * q.s + nv * q.c) * push;
      hit = Math.max(hit, push);
    }
    return hit;
  }
  /** Is there anything tall between two points? */
  blocked(ax: number, az: number, bx: number, bz: number, h = 1.3, nets = false) {
    const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.8);
    for (let i = 1; i < n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; for (const q of this.near(x, z)) { if (q.top < h || (q.net && !nets)) continue; const dx = x - q.x, dz = z - q.z, u = Math.abs(dx * q.c + dz * q.s) - q.hw, v = Math.abs(-dx * q.s + dz * q.c) - q.hd; if (Math.max(u, v) < q.r) return true; } }
    return false;
  }
}

/** Shortest ways round the houses, for whoever is chasing you. */
export const AREA = { x0: -206, z0: -2, w: 214, h: 214 };
export class Ways {
  readonly wall = new Uint8Array(AREA.w * AREA.h);
  constructor(b: Bumps) {
    const p = { x: 0, z: 0 };
    for (let j = 0; j < AREA.h; j++) for (let i = 0; i < AREA.w; i++) { p.x = AREA.x0 + i + 0.5; p.z = AREA.z0 + j + 0.5; if (i < 2 || j < 2 || i > AREA.w - 3 || j > AREA.h - 3 || b.clear(p, 0.42) > 0.04) this.wall[j * AREA.w + i] = 1; }
  }
  cell(x: number, z: number) { return clamp(Math.floor(z - AREA.z0), 1, AREA.h - 2) * AREA.w + clamp(Math.floor(x - AREA.x0), 1, AREA.w - 2); }
  open(x: number, z: number) { return !this.wall[this.cell(x, z)]; }
}
/** Distance to one goal from everywhere nearby. */
export class Field {
  private d = new Uint16Array(AREA.w * AREA.h);
  private q = new Int32Array(AREA.w * AREA.h);
  constructor(private w: Ways) {}
  aim(x: number, z: number) {
    const { d, q, w } = this, W = AREA.w;
    d.fill(65535);
    let h = 0, t = 0, s = w.cell(x, z);
    if (w.wall[s]) for (const r of [1, 2, 3]) { let f = -1; for (let j = -r; j <= r && f < 0; j++) for (let i = -r; i <= r; i++) if (!w.wall[s + j * W + i]) { f = s + j * W + i; break; } if (f >= 0) { s = f; break; } }
    d[s] = 0;
    q[t++] = s;
    while (h < t) { const c = q[h++], n = d[c] + 1; for (const k of [c - 1, c + 1, c - W, c + W]) if (d[k] === 65535 && !w.wall[k]) (d[k] = n), (q[t++] = k); }
  }
  /** Which way to step from here. */
  step(x: number, z: number, out: { x: number; z: number }) {
    const c = this.w.cell(x, z), W = AREA.w;
    let best = this.d[c], bi = 0, bj = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { if (!i && !j) continue; const k = c + j * W + i, v = this.d[k]; if (v < best && !this.w.wall[c + Math.sign(j) * W + Math.sign(i)] && (!(i && j) || (!this.w.wall[c + Math.sign(i)] && !this.w.wall[c + Math.sign(j) * W]))) (best = v), (bi = i), (bj = j); }
    if (!bi && !bj) return false;
    const cx = Math.floor(x) + 0.5 + bi - x, cz = Math.floor(z) + 0.5 + bj - z, l = Math.hypot(cx, cz) || 1;
    out.x = cx / l;
    out.z = cz / l;
    return true;
  }
  far(x: number, z: number) { return this.d[this.w.cell(x, z)]; }
}

/* ---------------------------------------------------------------- Houses */
const WALLS = [0x7fc4b8, 0xf6dfa6, 0xf2b3a0, 0xa9cbe8, 0xc98a52, 0xb06e40, 0xe9e2cf, 0x9ccb8f, 0xd79a5c, 0xf4c26b], ROOFS = [0xc4543c, 0xa8bac6, 0xd0713f, 0x9c4a3c, 0x7fa58f, 0xb7a9a4, 0xd98a56], TRIM = [0xffffff, 0xfff1c9, 0x4e9a94, 0xe6694f, 0x5a86c4];
export interface Spot { x: number; z: number; a: number }
export interface Hide extends Spot { in: Spot; eye: [number, number, number]; name: string }
interface HouseOut { front: Spot; hide: Hide | null; stairs: Spot }
type Style = 'panggung' | 'dua' | 'batu' | 'rumahpangsa';

export function build() {
  const R = new Rng(1957), bumps = new Bumps(), tiles = new Map<string, Mesher>(), cards = new Cards('card'), stands = new Cards('stand'), lamps: [number, number, number][] = [], hides: Hide[] = [], group = new THREE.Group();
  const T = (x: number, z: number) => { const k = `${Math.floor(x / 55)},${Math.floor(z / 55)}`; let m = tiles.get(k); if (!m) tiles.set(k, (m = new Mesher())); return m; };
  // Asked tens of thousands of times while planting, so the road pieces are laid out flat first
  const bits = data.roads.flatMap((r) => (r.p as P2[]).slice(1).map(([bx, bz], i) => { const [ax, az] = r.p[i], dx = bx - ax, dz = bz - az; return [ax, az, dx, dz, 1 / (dx * dx + dz * dz || 1), r.w / 2, (ax + bx) / 2, (az + bz) / 2, Math.hypot(dx, dz) / 2]; }));
  const toRoad = (x: number, z: number) => {
    let b = 1e9;
    for (const q of bits) {
      const mx = x - q[6], mz = z - q[7], far = b + q[8] + q[5];
      if (mx * mx + mz * mz > far * far) continue;
      const px = x - q[0], pz = z - q[1], t = Math.min(1, Math.max(0, (px * q[2] + pz * q[3]) * q[4])), ux = px - q[2] * t, uz = pz - q[3] * t, d = Math.sqrt(ux * ux + uz * uz) - q[5];
      if (d < b) b = d;
    }
    return b;
  };

  /* Ground, roads and drains */
  const flat = new Mesher(), GRASS = fresh(), TAR = fresh(), DIRT = fresh(), CURB = fresh();
  for (let x = -520; x < 420; x += 47) for (let z = -330; z < 470; z += 40) flat.quad([x, 0, z + 40], [x + 47, 0, z + 40], [x + 47, 0, z], [x, 0, z], { col: 0x8fbf52, lay: L.grass, m: 5, id: GRASS, ink: 0.3 });
  const ribbon = (p: P2[], w: number, y: number, k: Coat, off = 0, wob = 0) => {
    let run = 0, last = -1;
    p.forEach((q, i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      if (i) run += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]);
      let e = 1;
      if (i && i < p.length - 1) { const d0 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, c = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (d0 * l); e = 1 / clamp(c, 0.6, 1); }
      const h = (w / 2) * e, j = wob ? R.range(-wob, wob) : 0, g = wob ? R.range(-wob, wob) : 0, m = k.m ?? 4, u = run / m;
      const A = flat.vert([q[0] + nx * (off * e - h - j), y, q[1] + nz * (off * e - h - j)], [0, 1, 0], 0, u, k), B = flat.vert([q[0] + nx * (off * e + h + g), y, q[1] + nz * (off * e + h + g)], [0, 1, 0], w / m, u, k);
      if (last >= 0) flat.idx.push(last, A, last + 1, last + 1, A, B);
      last = A; void B;
    });
  };
  const fine = (p: P2[], step = 4) => { const o: P2[] = [p[0]]; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.round(l / step)); for (let k = 1; k <= n; k++) o.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n]); } return o; };
  const lane = data.roads.find((r) => r.n === 'Lorong Raja Muda Musa 3')!;
  data.roads.forEach((r, i) => {
    const p = fine(r.p as P2[]), y = 0.03 + i * 0.0006;
    ribbon(p, r.w + 2.1, 0.012, { col: 0xd9b27c, lay: L.dirt, m: 4, id: DIRT, ink: 0.5 }, 0, 0.45);
    ribbon(p, r.w, y, { col: r === lane ? 0xbdb6c4 : r.w < 4 ? 0xcfc0b6 : 0xb2acbe, lay: L.tar, m: 4.6, id: TAR });
  });
  // An open drain follows the lane on the kampung side
  const drain = fine(LANE.slice(1, 7), 3);
  ribbon(drain, 0.86, 0.05, { col: 0xd8d0c4, lay: L.slab, m: 1.6, id: CURB }, 3);
  ribbon(drain, 0.42, 0.058, { col: 0x4a3f60, lay: L.paper, id: fresh() }, 3);
  // The field
  { const m = flat, k: Coat = { col: 0xa3cc55, lay: L.grass, m: 6, id: fresh(), ink: 0.4 }, [a, b, c, d] = FIELD; m.quad([a[0], 0.008, a[1]], [d[0], 0.008, d[1]], [c[0], 0.008, c[1]], [b[0], 0.008, b[1]], k); }
  for (const [x, z, s] of [[-78, 76, 3.4], [-38, 118, 3.4], [-60, 96, 4.4]] as const) { const id = fresh(), n = 14, c = flat.vert([x, 0.02, z], [0, 1, 0], 0, 0, { col: 0xd2a56c, lay: L.dirt, id }); for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, q = s * R.range(0.75, 1.15); flat.vert([x + Math.cos(a) * q, 0.02, z + Math.sin(a) * q], [0, 1, 0], Math.cos(a) * q * 0.3, Math.sin(a) * q * 0.3, { col: 0xd2a56c, lay: L.dirt, id }); if (i) flat.idx.push(c, c + i + 1, c + i); } }

  /* One house */
  const windows = (m: Mesher, w: number, y: number, z: number, side: 'f' | 'b' | 'l' | 'r', half: number, trim: number, lay: number, hole: [number, number] | null = null) => {
    // Pictures of windows on thin boards, spread along one wall
    const n = Math.max(1, Math.floor(w / 2.7)), ry = { f: 0, r: Math.PI / 2, b: Math.PI, l: -Math.PI / 2 }[side];
    m.push(0, 0, 0, ry);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); if (hole && Math.abs(x - hole[0]) < hole[1] + 0.85) continue; const id = fresh(); m.box(x, y, half + 0.04, lay === L.shutter ? 1.7 : 1.35, lay === L.shutter ? 1.45 : 1.15, 0.1, { col: trim, lay, id, fit: true, glow: R.chance(0.7) ? 0.5 : 0 }, 'b'); m.box(x, y + (lay === L.shutter ? 1.5 : 1.2), half + 0.2, 1.9, 0.07, 0.42, { col: trim, id: fresh() }, 'b'); }
    m.pop();
    void z;
  };
  const stairs = (m: Mesher, x: number, z: number, h: number, w: number) => { const n = Math.ceil(h / 0.24), k: Coat = { col: 0xe4d8c6, lay: L.slab, m: 1.5, id: fresh() }; for (let i = 0; i < n; i++) m.box(x, 0, z + (n - 1 - i) * 0.27 + 0.14, w, (h * (i + 1)) / n, 0.27, k, 'bu'); for (const s of [-1, 1]) { m.rod([x + s * (w / 2 + 0.05), h + 0.85, z], [x + s * (w / 2 + 0.05), 0.85, z + n * 0.27], 0.045, { col: 0xf3ead6, id: fresh() }, 5); m.rod([x + s * (w / 2 + 0.05), 0, z + n * 0.27], [x + s * (w / 2 + 0.05), 0.95, z + n * 0.27], 0.06, { col: 0xf3ead6, id: fresh() }, 5); } };
  const rail = (m: Mesher, x0: number, x1: number, y: number, z: number, col: number, along2: 'x' | 'z' = 'x') => { const id = fresh(), l = x1 - x0, n = Math.max(2, Math.round(l / 0.24)); const at = (t: number, yy: number, w: number, h: number) => (along2 === 'x' ? m.box(t, yy, z, w, h, 0.07, { col, id }, 'u') : m.box(z, yy, t, 0.07, h, w, { col, id }, 'u')); at((x0 + x1) / 2, y + 0.82, l, 0.09); at((x0 + x1) / 2, y + 0.08, l, 0.07); for (let i = 0; i <= n; i++) at(x0 + (l * i) / n, y + 0.1, 0.07, 0.75); };
  const house = (r: number[], style: Style, wall: number, roof: number, trim: number, face?: number): HouseOut => {
    const [cx, cz, hw, hd, a] = r, u = [Math.cos(a), Math.sin(a)];
    // The front looks at the nearest road
    let turn = 0, bestD = 1e9;
    for (let k = 0; k < 4; k++) { const f = [[-u[1] * hd, u[0] * hd], [u[0] * hw, u[1] * hw], [u[1] * hd, -u[0] * hd], [-u[0] * hw, -u[1] * hw]][k], d = toRoad(cx + f[0] * 1.05, cz + f[1] * 1.05) + (Math.hypot(f[0], f[1]) > 13 ? 1.5 : 0); if (face === undefined ? d < bestD : k === face) (bestD = d), (turn = k); }
    const ry = -a + [0, Math.PI / 2, Math.PI, -Math.PI / 2][turn], W = 2 * (turn % 2 ? hd : hw) * 0.94, D = 2 * (turn % 2 ? hw : hd) * 0.94, m = T(cx, cz);
    const wood = [0xc98a52, 0xb06e40, 0xd79a5c].includes(wall), RID = fresh(), WID = fresh();
    const world = (x: number, z: number): Spot => ({ x: cx + x * Math.cos(ry) + z * Math.sin(ry), z: cz - x * Math.sin(ry) + z * Math.cos(ry), a: ry });
    const wallC: Coat = { col: wall, lay: L.boards, m: 1.9, id: WID }, slab: Coat = { col: 0xefe4cf, lay: L.plaster, m: 4, id: fresh() }, roofC: Coat = { col: roof, lay: [0xd0713f, 0x9c4a3c, 0xd98a56].includes(roof) ? L.tile : L.zinc, m: 2.6, id: RID };
    m.push(cx, 0, cz, ry);
    let hide: Hide | null = null, st = world(0, D / 2 + 1);
    const back = D > 11 ? D * 0.42 : 0, dF = D - back, zF = (D - dF) / 2;
    if (style === 'rumahpangsa') {
      const h = R.pick([9.6, 12.8, 16]);
      m.box(0, 0, 0, W, h, D, { col: wall, lay: L.flats, m: 12.8, id: WID }, 'u');
      m.box(0, h, 0, W + 0.4, 0.5, D + 0.4, { col: 0xf3ead6, id: fresh() });
      m.box(W * 0.2, h, 0, 3, 2.2, 3, { col: 0xd9d3cc, lay: L.plaster, id: fresh() }, 'u');
    } else if (style === 'panggung') {
      const F = 1.5, H = 2.55, ver = Math.min(2.5, dF * 0.32), bd = dF - ver, bz = zF - ver / 2;
      m.push(0, 0, bz);
      m.box(0, F - 0.22, 0, W, 0.22, bd, { col: 0x8a5a42, lay: L.boards, id: fresh() });
      m.box(0, F, 0, W, H, bd, wallC, 'tu');
      m.gable(W, bd, F + H, bd * 0.36, 0.75, roofC, { ...wallC, lay: L.slats });
      for (const s of [1, -1]) m.box((W / 2 + 0.02) * s, F + H + bd * 0.08, 0, 0.08, 0.7, 1.3, { col: trim, lay: L.kerawang, m: 1.1, id: fresh() });
      windows(m, W, F + 0.75, 0, 'f', bd / 2, trim, L.shutter, [0, 0.8]);
      windows(m, bd, F + 0.75, 0, 'l', W / 2, trim, L.shutter);
      windows(m, bd, F + 0.75, 0, 'r', W / 2, trim, L.shutter);
      m.box(0, F, bd / 2 + 0.04, 1.5, 2.2, 0.1, { col: wood ? 0xf0dcb8 : trim, lay: L.door, id: fresh(), fit: true, glow: 0.35 }, 'b');
      for (let x = -W / 2 + 0.35; x <= W / 2; x += (W - 0.7) / Math.max(2, Math.round(W / 3))) for (const z of [-bd / 2 + 0.4, 0, bd / 2 - 0.3]) { m.box(x, 0, z, 0.5, 0.42, 0.5, { col: 0xf0e8d8, lay: L.slab, id: fresh() }, 'u'); m.box(x, 0.42, z, 0.26, F - 0.6, 0.26, { col: 0x7a4c38, lay: L.slats, m: 1, id: fresh() }, 'ut'); }
      m.pop();
      // Verandah
      const vz = zF + dF / 2 - ver / 2, eave = F + H - 0.15;
      m.box(0, F - 0.2, vz, W, 0.2, ver, { col: 0xa06c4c, lay: L.boards, id: fresh() });
      const sx = Math.max(-W * 0.22, -3);
      for (let k = 0; k <= Math.max(2, Math.round(W / 3)); k++) { const x = -W / 2 + 0.15 + ((W - 0.3) * k) / Math.max(2, Math.round(W / 3)); m.box(x, 0, vz + ver / 2 - 0.15, 0.18, eave - 0.25, 0.18, { col: trim, id: fresh() }, 'u'); }
      rail(m, -W / 2 + 0.1, sx - 0.75, F, vz + ver / 2 - 0.1, trim);
      rail(m, sx + 0.75, W / 2 - 0.1, F, vz + ver / 2 - 0.1, trim);
      for (const s of [-1, 1]) rail(m, vz - ver / 2, vz + ver / 2 - 0.1, F, s * (W / 2 - 0.08), trim, 'z');
      m.lean(-W / 2 - 0.5, W / 2 + 0.5, vz - ver / 2 - 0.1, vz + ver / 2 + 0.55, F + H + 0.1, eave - 0.32, roofC, true);
      stairs(m, sx, vz + ver / 2, F, 1.4);
      const n = Math.ceil(F / 0.24) * 0.27, end = vz + ver / 2 + n;
      const b = world(sx, vz + ver / 2 + n / 2);
      bumps.add({ x: b.x, z: b.z, hw: 0.75, hd: n / 2 }, -ry);
      st = world(sx, end + 0.8);
      const hx = clamp(W * 0.25, 1.8, W / 2 - 1), o = world(hx, vz + ver / 2 + 0.7), q = world(hx, vz - 0.4), e = world(hx + 0.35, vz - 2.6);
      hide = { ...o, in: q, eye: [e.x, 0.75, e.z], name: 'bawah rumah' };
      for (let k = 0; k < 3; k++) m.box(sx + R.range(-0.5, 0.5), 0.0, end + R.range(0.15, 0.5), 0.12, 0.06, 0.28, { col: R.pick([0x4a7fd0, 0xe5604c, 0xfff0d0, 0x3a2b40]), id: fresh() }, 'u');
    } else {
      const two = style === 'dua', G = two ? 2.7 : 3.05;
      m.push(0, 0, zF);
      m.box(0, 0, 0, W, G, dF, slab.col === wall ? slab : { ...slab, col: two ? 0xf3ead8 : wall }, 'u');
      m.box(0, 0, 0, W + 0.12, 0.45, dF + 0.12, { col: two ? 0xb98a78 : 0xcfc2bd, lay: L.plaster, id: fresh() }, 'u');
      if (two) { m.box(0, G, 0, W + 0.5, 2.55, dF + 0.5, wallC, ''); m.box(0, G - 0.14, 0, W + 0.6, 0.16, dF + 0.6, { col: trim, id: fresh() }); }
      const top = two ? G + 2.55 : G, x = two ? 0.5 : 0;
      m.gable(W + x, dF + x, top, dF * (two ? 0.34 : 0.27), 0.7, roofC, two ? { ...wallC, lay: L.slats } : { ...slab, col: wall });
      const dx = R.range(-W * 0.2, W * 0.2);
      windows(m, W, 0.95, 0, 'f', dF / 2, trim, L.louvre, [dx, 0.8]);
      windows(m, dF, 0.95, 0, 'l', W / 2, trim, L.louvre);
      windows(m, dF, 0.95, 0, 'r', W / 2, trim, L.louvre);
      if (two) { windows(m, W, G + 0.65, 0, 'f', dF / 2 + 0.25, trim, L.shutter); windows(m, dF, G + 0.65, 0, 'l', W / 2 + 0.25, trim, L.shutter); windows(m, dF, G + 0.65, 0, 'r', W / 2 + 0.25, trim, L.shutter); m.box(0, G + 2.2, dF / 2 + 0.3, W * 0.8, 0.3, 0.05, { col: trim, lay: L.kerawang, m: 0.6, id: fresh() }); }
      m.box(dx, 0, dF / 2 + 0.04, 1.4, 2.15, 0.1, { col: wood ? 0xe8b98a : trim, lay: L.door, id: fresh(), fit: true, glow: 0.35 }, 'b');
      // Porch roof on two posts
      const pw = Math.min(W * 0.6, 5), px = clamp(dx, -W / 2 + pw / 2, W / 2 - pw / 2);
      m.lean(px - pw / 2, px + pw / 2, dF / 2, dF / 2 + 1.9, 2.75, 2.35, { ...roofC, col: R.pick(ROOFS), lay: L.zinc, id: fresh() }, two);
      for (const s of [-1, 1]) m.box(px + s * (pw / 2 - 0.15), 0, dF / 2 + 1.7, 0.13, 2.4, 0.13, { col: trim, id: fresh() }, 'u');
      m.box(px, 0, dF / 2 + 0.95, pw, 0.09, 1.9, { col: 0xd98a78, lay: L.tile, m: 1.4, id: fresh() }, 'u');
      m.pop();
      st = world(dx, D / 2 + 2.2);
    }
    if (back && style !== 'rumahpangsa') {
      const bw = W * R.range(0.62, 0.9), bx = (W - bw) * R.range(-0.45, 0.45), bz = -D / 2 + back / 2;
      m.push(bx, 0, bz);
      m.box(0, 0, 0, bw, 2.7, back, { ...slab, id: fresh(), col: R.pick([0xf0e6d2, 0xd8e2d0, 0xf3d8c8]) }, 'u');
      m.gable(bw, back, 2.7, back * 0.24, 0.5, { col: R.pick(ROOFS), lay: L.zinc, m: 2.6, id: fresh() }, { ...slab, id: fresh() });
      windows(m, bw, 1.1, 0, 'b', back / 2, trim, L.louvre);
      windows(m, back, 1.1, 0, 'l', bw / 2, trim, L.louvre);
      windows(m, back, 1.1, 0, 'r', bw / 2, trim, L.louvre);
      if (R.chance(0.6)) { m.lathe([[0.55, 0], [0.62, 0.1], [0.62, 1.1], [0.5, 1.3], [0.12, 1.36], [0, 1.36]], { col: 0x4c84c8, id: fresh() }, 10, bw / 2 + 0.75, 0); }
      m.pop();
    }
    if (style !== 'rumahpangsa' && (face !== undefined || R.chance(0.3))) { const y = style === 'panggung' ? 3.35 : 2.62, z = D / 2 + 0.45, n = Math.round(W / 0.55), id = fresh(); for (let q = 0; q <= n; q++) { const x = -W / 2 + (W * q) / n; m.box(x, y - 0.22 * Math.abs(Math.sin((q / n) * Math.PI * Math.round(W / 3))), z, 0.09, 0.12, 0.09, { col: [0xff6b57, 0xffd25a, 0x5cc0a8, 0x5c8fe0][q % 4], id, glow: 1 }); } }
    if (R.chance(0.55) && style !== 'rumahpangsa') { const y = style === 'batu' ? 4 : 5.6; m.push(R.range(-W / 3, W / 3), y, zF - 0.6); m.rod([0, 0, 0], [0, 1.1, 0], 0.035, { col: 0x6d6480, id: fresh() }, 5); m.push(0, 1.1, 0).tilt(0.9, R.range(-0.6, 0.6), 0); m.lathe([[0, 0], [0.24, 0.03], [0.42, 0.13]], { col: 0xf2efe8, id: fresh() }, 10); m.pop(); m.pop(); }
    m.pop();
    bumps.add({ x: cx, z: cz, hw: W / 2, hd: D / 2 }, -ry);
    if (hide) hides.push(hide);
    return { front: world(0, D / 2), hide, stairs: st };
  };

  const plan: Record<number, [Style, number, number, number, number?]> = {
    58: ['panggung', 0x7fd0c4, 0xc4543c, 0xffffff], 64: ['panggung', 0xc98a52, 0xa8bac6, 0xfff1c9], 65: ['dua', 0xf6dfa6, 0xd0713f, 0x4e9a94], 67: ['dua', 0xb06e40, 0x9c4a3c, 0xffffff], 66: ['batu', 0xf2b3a0, 0xa8bac6, 0xffffff], 20: ['panggung', 0xf2b3a0, 0xa8bac6, 0xffffff],
    68: ['batu', 0xa9cbe8, 0xc4543c, 0xffffff], 47: ['dua', 0x9ccb8f, 0xd98a56, 0xfff1c9], 69: ['panggung', 0xd79a5c, 0xc4543c, 0x4e9a94], 70: ['batu', 0xf6dfa6, 0x7fa58f, 0xe6694f], 48: ['panggung', 0xb06e40, 0xb7a9a4, 0xffffff], 44: ['dua', 0xa9cbe8, 0xc4543c, 0xffffff], 27: ['batu', 0xf3ead8, 0x7fa58f, 0x5a86c4, 0], 11: ['batu', 0xe9e2cf, 0xc4543c, 0x4e9a94],
  };
  // The map draws roofs, and one of them hangs over the lane. Step such houses back so a car (and Mak) can pass.
  const back = (r: number[]): number[] => {
    let [x, z] = r;
    const [, , hw, hd, a] = r, c = Math.cos(a), s = Math.sin(a), l = laneS(x, z), q = along(l.s), n = Math.hypot(x - q.x, z - q.z) || 1;
    for (let k = 0; k < 24; k++) {
      let gap = 99;
      for (let e = -14; e <= 14; e++) { const p = along(l.s + e), u = Math.abs((p.x - x) * c + (p.z - z) * s) - hw, v = Math.abs(-(p.x - x) * s + (p.z - z) * c) - hd; gap = Math.min(gap, Math.max(u, v)); }
      if (gap > 4.3) break;
      x += ((x - q.x) / n) * 0.3;
      z += ((z - q.z) / n) * 0.3;
    }
    return [x, z, hw, hd, a];
  };
  const homes: Record<number, HouseOut> = {};
  data.houses.forEach((h, i) => {
    if (h.m < 40) return;
    const p = plan[i], [x, z] = h.r, d = Math.hypot(x + 90, z - 100);
    // Very long outlines are really several homes in a row
    const [, , hw, hd, a] = h.r, long = Math.max(hw, hd), n = p?.[0] === 'rumahpangsa' ? 1 : Math.max(1, Math.round((long * 2) / 16.5));
    for (let k = 1; k < n; k++) { const t = ((k + 0.5) / n) * 2 - 1, wide = hw >= hd, ux = wide ? Math.cos(a) : -Math.sin(a), uz = wide ? Math.sin(a) : Math.cos(a); house(back([x + ux * long * t, z + uz * long * t, wide ? hw / n - 0.5 : hw, wide ? hd : hd / n - 0.5, a]), R.pick(['panggung', 'dua', 'batu'] as Style[]), R.pick(WALLS), R.pick(ROOFS), R.pick(TRIM)); }
    const t0 = 1 / n - 1, wide = hw >= hd, r = n > 1 ? [x + (wide ? Math.cos(a) : -Math.sin(a)) * long * t0, z + (wide ? Math.sin(a) : Math.cos(a)) * long * t0, wide ? hw / n - 0.5 : hw, wide ? hd : hd / n - 0.5, a] : h.r;
    const q = back(r);
    homes[i] = p ? house(q, ...p) : house(q, d > 120 && h.m > 230 && R.chance(0.4) ? 'rumahpangsa' : R.pick(['panggung', 'panggung', 'dua', 'dua', 'batu'] as Style[]), R.pick(WALLS), R.pick(ROOFS), R.pick(TRIM));
  });

  /* The shop */
  const shop = along(155, 6.4);
  {
    const m = T(shop.x, shop.z), ry = shop.a + Math.PI / 2;
    m.push(shop.x, 0, shop.z, ry);
    // Local +z looks at the lane
    m.box(0, 0, -0.4, 7.4, 0.24, 5.4, { col: 0xd9cfc2, lay: L.slab, m: 2, id: fresh() }, 'u');
    m.box(0, 0.24, -2.95, 7, 3, 0.14, { col: 0xf6dfa6, lay: L.boards, id: fresh() });
    for (const s of [-1, 1]) m.box(s * 3.5, 0.24, -1, 0.14, 3, 4, { col: 0x7fc4b8, lay: L.boards, id: fresh() });
    for (const x of [-2.3, 0, 2.3]) m.box(x, 0.24, -2.7, 2.2, 2.6, 0.3, { col: 0xffffff, lay: L.goods, id: fresh(), fit: true, glow: 0.4 }, 'b');
    m.box(0.8, 0.24, 0.55, 5, 1.0, 0.7, { col: 0xc98a52, lay: L.boards, m: 1, id: fresh() }, 'u');
    m.box(0.8, 1.24, 0.55, 5.2, 0.08, 0.85, { col: 0xfff1c9, id: fresh() });
    for (let i = 0; i < 6; i++) { const x = -1.3 + i * 0.84; m.lathe([[0.13, 1.32], [0.15, 1.36], [0.15, 1.6], [0.1, 1.66], [0.11, 1.72], [0, 1.72]], { col: [0xff8fa6, 0xffd25a, 0x8fd16a, 0xff6b57, 0x9fd3ff, 0xffb04a][i], id: fresh() }, 8, x, 0.6); }
    m.lean(-4.2, 4.2, -3.2, 2.5, 3.9, 2.75, { col: 0xc4543c, lay: L.zinc, m: 2.6, id: fresh() });
    for (const s of [-1, 1]) m.box(s * 3.85, 0, 2.2, 0.13, 2.8, 0.13, { col: 0xfff1c9, id: fresh() }, 'u');
    m.box(0, 2.95, 2.36, 5.6, 1.4, 0.1, { col: 0xffffff, lay: L.signs, id: fresh(), fit: [0, 0.75, 1, 1], glow: 0.35 });
    // Packets hanging from the eaves, sacks, gas bottles, a chest of ice cream
    for (let i = 0; i < 12; i++) m.box(-3 + i * 0.55, 2.0 + (i % 3) * 0.1, 1.9, 0.3, 0.5, 0.07, { col: R.pick([0xffd25a, 0xff6b57, 0x5cc0a8, 0xff9ac0, 0x5c8fe0]), id: fresh(), sway: 0.1 });
    for (let i = 0; i < 3; i++) m.lathe([[0.2, 0], [0.24, 0.06], [0.24, 0.62], [0.12, 0.78], [0.12, 0.92], [0, 0.92]], { col: [0x4c84c8, 0x4c84c8, 0xe5604c][i], id: fresh() }, 8, -3.1 + i * 0.55, 1.4);
    m.box(3, 0.24, 1.2, 1.1, 0.9, 0.7, { col: 0xeaf4f6, id: fresh() }); m.box(3, 1.14, 1.2, 1.12, 0.08, 0.72, { col: 0x5c8fe0, id: fresh() });
    m.pop();
    bumps.add({ x: shop.x, z: shop.z, hw: 3.6, hd: 3 }, -ry);
    lamps.push([along(155, 4).x, 2.9, along(155, 4).z]);
  }
  const till = along(155.6, 3.1);

  /* A stall of kuih under a big umbrella */
  const stall = along(96, -4.7);
  {
    const m = T(stall.x, stall.z), ry = stall.a - Math.PI / 2;
    m.push(stall.x, 0, stall.z, ry);
    m.box(0, 0.78, 0, 2.5, 0.07, 0.95, { col: 0xc98a52, lay: L.boards, id: fresh() });
    m.box(0, 0.12, 0.5, 2.5, 0.68, 0.03, { col: 0xff8fa6, lay: L.batik, m: 1.1, id: fresh() });
    for (const x of [-1.15, 1.15]) for (const z of [-0.4, 0.4]) m.box(x, 0, z, 0.07, 0.8, 0.07, { col: 0x8a5a42, id: fresh() }, 'u');
    [0x9fd86a, 0xffffff, 0xffb04a, 0xd86a9a, 0xf5e08a].forEach((col, i) => { const x = -0.98 + i * 0.49; m.lathe([[0, 0.85], [0.21, 0.86], [0.23, 0.89]], { col: 0xf4eee2, id: fresh() }, 9, x, 0.05); const id = fresh(); for (let k = 0; k < 6; k++) { const a = k * 1.05; m.box(x + Math.cos(a) * 0.1, 0.88, 0.05 + Math.sin(a) * 0.1, 0.085, 0.07, 0.085, { col, id }); } });
    m.rod([0, 0, -0.55], [0, 2.75, -0.55], 0.035, { col: 0xf3ead6, id: fresh() }, 6);
    const id = [fresh(), fresh()];
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283; m.tri([Math.cos(b) * 1.75, 2.28, -0.55 + Math.sin(b) * 1.75], [Math.cos(a) * 1.75, 2.28, -0.55 + Math.sin(a) * 1.75], [0, 2.9, -0.55], { col: i % 2 ? 0xffd25a : 0xe5604c, id: id[i % 2] }); m.quad([Math.cos(b) * 1.75, 2.06, -0.55 + Math.sin(b) * 1.75], [Math.cos(a) * 1.75, 2.06, -0.55 + Math.sin(a) * 1.75], [Math.cos(a) * 1.75, 2.28, -0.55 + Math.sin(a) * 1.75], [Math.cos(b) * 1.75, 2.28, -0.55 + Math.sin(b) * 1.75], { col: i % 2 ? 0xffd25a : 0xe5604c, id: id[i % 2], sway: 0.06 }); }
    m.box(0, 0.98, 0.42, 1.5, 0.4, 0.04, { col: 0xffffff, lay: L.signs, fit: [0, 0.5, 1, 0.75], id: fresh() });
    m.pop();
    bumps.add({ x: stall.x, z: stall.z, hw: 1.3, hd: 0.6, top: 1.1 }, -ry);
  }

  /* Pangkin: the platform where news is exchanged */
  const pangkin = along(64, -5.2);
  {
    const m = T(pangkin.x, pangkin.z);
    m.push(pangkin.x, 0, pangkin.z, pangkin.a);
    m.box(0, 0.48, 0, 1.9, 0.09, 3, { col: 0xc98a52, lay: L.slats, m: 1.3, id: fresh() });
    for (const x of [-0.8, 0.8]) for (const z of [-1.3, 0, 1.3]) m.box(x, 0, z, 0.12, 0.48, 0.12, { col: 0x7a4c38, id: fresh() }, 'ut');
    m.box(0.1, 0.57, 0.1, 0.9, 0.02, 1.2, { col: 0xe5604c, lay: L.pelikat, m: 0.6, id: fresh() });
    m.lathe([[0.1, 0.59], [0.15, 0.7], [0.12, 0.8], [0.03, 0.86]], { col: 0x5c8fe0, id: fresh() }, 8, 0.2, 0);
    m.pop();
    bumps.add({ x: pangkin.x, z: pangkin.z, hw: 0.95, hd: 1.5, top: 0.6 }, -pangkin.a);
  }

  /* Plants */
  const clump = (x: number, y: number, z: number, R0: number, H: number, n: number, col: number[], lay: number, size: number) => { const id = fresh(); for (let i = 0; i < n; i++) { const a = i * 2.39996 + x, t = (i + 0.5) / n, up = 1 - t * 1.7, k = Math.sqrt(Math.max(0, 1 - up * up)); const q = [Math.cos(a) * k, up, Math.sin(a) * k] as const; cards.add(x + q[0] * R0, y + up * H, z + q[2] * R0, size * R.range(0.85, 1.2), R.pick(col), lay, id, { turn: R.range(-0.7, 0.7), n: [q[0], up * 0.8 + 0.25, q[2]], sway: 0.35 }); } };
  const GREEN = [0x86cc4e, 0x9ad656, 0x70b850, 0xb0dc5a], DEEP = [0x66b85a, 0x78c656, 0x52a85e];
  const tree = {
    mangga(x: number, z: number, k = 1) { const m = T(x, z), b: Coat = { col: 0x8f6650, lay: L.bark, m: 1.2, id: fresh() }; m.rod([x, 0, z], [x + 0.15, 2.3 * k, z], 0.3 * k, b, 8, 0.2 * k); for (let i = 0; i < 4; i++) { const a = i * 1.57 + x; m.rod([x + 0.15, 2.1 * k, z], [x + Math.cos(a) * 1.7 * k, 3.9 * k, z + Math.sin(a) * 1.7 * k], 0.14 * k, b, 5, 0.06); } const f = R.next() * 6; clump(x, 4.9 * k, z, 1.7 * k, 1.35 * k, 11, DEEP, L.leaf, 2.3 * k); for (let i = 0; i < 4; i++) { const a = f + i * 1.57, q = R.range(1.5, 2.3) * k; clump(x + Math.cos(a) * q, R.range(3.6, 4.6) * k, z + Math.sin(a) * q, 1.15 * k, 0.85 * k, 6, DEEP, L.leaf, 1.9 * k); } bumps.add({ x, z, r: 0.34 * k }); },
    rambutan(x: number, z: number, k = 1) { this.mangga(x, z, k); for (let i = 0; i < 12; i++) { const a = i * 2.4; T(x, z).blob(x + Math.cos(a) * 2.2 * k, 3.7 * k + (i % 3) * 0.35, z + Math.sin(a) * 2.2 * k, 0.11, { col: 0xf0523c, id: fresh() }, 1, 6); } },
    kelapa(x: number, z: number, h = 9) { const m = T(x, z), l = R.range(-1.4, 1.4), q = R.range(-1, 1), k: Coat = { col: 0xb08a72, lay: L.bark, m: 0.9, id: fresh() }; let p: [number, number, number] = [x, 0, z]; for (let i = 1; i <= 5; i++) { const t = i / 5, n: [number, number, number] = [x + l * t * t, h * t, z + q * t * t]; m.rod(p, n, 0.24 - 0.022 * i, k, 7, 0.24 - 0.022 * (i + 1)); p = n; } fronds(p, 11, 3.6, [0xa8dc58, 0xbce464, 0x8ccc54]); for (let i = 0; i < 5; i++) m.blob(p[0] + Math.cos(i * 1.3) * 0.32, h - 0.3, p[2] + Math.sin(i * 1.3) * 0.32, 0.19, { col: 0xd8a24a, id: fresh() }, 1.15, 7); bumps.add({ x, z, r: 0.26 }); },
    pisang(x: number, z: number) { const m = T(x, z); for (let j = 0; j < 3; j++) { const px = x + Math.cos(j * 2.1) * 0.7, pz = z + Math.sin(j * 2.1) * 0.7, h = R.range(1.5, 2.6); m.rod([px, 0, pz], [px, h, pz], 0.15, { col: 0xb9c670, lay: L.slats, m: 0.8, id: fresh() }, 7, 0.09); const id = fresh(); for (let i = 0; i < 7; i++) bend(m, [px, h, pz], i * 0.9 + j + R.next() * 0.4, R.range(1.7, 2.4), 0.62, R.range(0.5, 1.15), { col: R.pick([0x9ccf4e, 0x86bf47, 0xb2d858]), lay: L.banana, id, sway: 0.4, ink: 0.6 }); } bumps.add({ x, z, r: 0.8 }); },
    betik(x: number, z: number) { const m = T(x, z), h = R.range(2.8, 4); m.rod([x, 0, z], [x + 0.1, h, z], 0.12, { col: 0xc2b494, lay: L.bark, m: 0.7, id: fresh() }, 7, 0.08); clump(x, h + 0.25, z, 0.9, 0.35, 8, GREEN, L.leaf2, 1.5); for (let i = 0; i < 5; i++) m.blob(x + Math.cos(i * 1.3) * 0.18, h - 0.35 - (i % 2) * 0.2, z + Math.sin(i * 1.3) * 0.18, 0.13, { col: i % 2 ? 0xf0a83c : 0x8fbf52, id: fresh() }, 1.4, 6); bumps.add({ x, z, r: 0.18 }); },
    bunga(x: number, z: number, k = 1) { clump(x, 0.62 * k, z, 0.5 * k, 0.4 * k, 6, [0xffffff, 0xf4ffe0, 0xe6f6d8], L.bunga, 1.25 * k); bumps.add({ x, z, r: 0.45 * k, top: 1 }); },
  };
  const bend = (m: Mesher, at: [number, number, number], a: number, len: number, w: number, droop: number, k: Coat) => { const c = Math.cos(a), s = Math.sin(a), n = 4; let last = -1; for (let i = 0; i <= n; i++) { const t = i / n, r = len * t * (1 - 0.12 * droop * t), y = at[1] + len * (0.62 * t - droop * t * t), x = at[0] + c * r, z = at[2] + s * r, h = w / 2, A = m.vert([x - s * h, y + 0.1 * Math.sin(t * 3), z + c * h], [-c * 0.35 * t - s * 0.25, 1, -s * 0.35 * t + c * 0.25], t, 0, { ...k, sway: (k.sway ?? 0) * t }); m.vert([x + s * h, y + 0.1 * Math.sin(t * 3), z - c * h], [-c * 0.35 * t + s * 0.25, 1, -s * 0.35 * t - c * 0.25], t, 1, { ...k, sway: (k.sway ?? 0) * t }); if (last >= 0) m.idx.push(last, A, last + 1, last + 1, A, A + 1); last = A; } };
  const fronds = (p: [number, number, number], n: number, len: number, col: number[]) => { const m = T(p[0], p[2]); for (let i = 0; i < n; i++) bend(m, p, i * 2.4 + R.next() * 0.3, len * R.range(0.85, 1.1), 1.45, R.range(0.55, 1.25), { col: R.pick(col), lay: L.frond, id: fresh(), sway: 0.55, ink: 0.3 }); };
  const free = (x: number, z: number, r: number) => { const p = { x, z }; return bumps.clear(p, r) === 0 && toRoad(x, z) > r + 0.5; };
  // Chosen ones: the mango everybody wants, shade for the pangkin, palms framing the towers
  const mango = along(38, -6.2);
  tree.mangga(mango.x, mango.z, 1);
  for (let i = 0; i < 9; i++) { const a = i * 0.7; T(mango.x, mango.z).blob(mango.x + Math.cos(a) * 1.9, 3.15 + (i % 3) * 0.3, mango.z + Math.sin(a) * 1.9, 0.15, { col: i % 3 ? 0xffb634 : 0xf07f3c, id: fresh() }, 1.25, 7); }
  { const p = along(65, -8.4); tree.rambutan(p.x, p.z, 1.15); }
  for (const [s, o, h] of [[84, -5.4, 10], [122, -5.2, 11.5], [128, -6.4, 8.5], [138, -5.6, 10.5], [176, -5.5, 10], [182, 6, 9], [12, 6, 9.5]] as const) { const p = along(s, o); tree.kelapa(p.x, p.z, h); }
  for (const [s, o] of [[49, 5.4], [88, 6.6], [120, 6], [30, 7.4], [140, 7.6]] as const) { const p = along(s, o); if (free(p.x, p.z, 0.7)) tree.pisang(p.x, p.z); }
  let made = 0;
  for (let i = 0; i < 2600 && made < 210; i++) {
    const near = made < 120, x = near ? R.range(-205, 10) : R.range(-300, 130), z = near ? R.range(-5, 215) : R.range(-120, 300);
    if (onField(x, z) || !free(x, z, 1.5)) continue;
    const q = R.next();
    q < 0.24 ? tree.mangga(x, z, R.range(0.75, 1.25)) : q < 0.34 ? tree.rambutan(x, z, R.range(0.7, 0.95)) : q < 0.52 ? tree.kelapa(x, z, R.range(6.5, 11.5)) : q < 0.78 ? tree.pisang(x, z) : q < 0.88 ? tree.betik(x, z) : tree.bunga(x, z, 1.3);
    made++;
  }
  // Big shade trees round the far side of the field
  for (const [x, z] of [[-34, 60], [-27, 74], [-20, 92], [-14, 108], [-8, 124]] as const) tree.mangga(x + R.range(-1.5, 1.5), z, R.range(1.2, 1.5));
  for (let i = 0; i < 90; i++) { const s = R.range(16, 190), o = R.chance(0.5) ? R.range(3.9, 7) : -R.range(3.6, 4.4), p = along(s, o); if (o < 0 && s > 60 && s < 70) continue; if (free(p.x, p.z, 0.4) && Math.abs(s - 155) > 7 && Math.abs(s - 96) > 3 && Math.abs(s - 38) > 4) tree.bunga(p.x, p.z, R.range(0.65, 1)); }
  for (let i = 0; i < 9000; i++) { const x = R.range(-206, 8), z = R.range(-2, 214), f = onField(x, z), d = toRoad(x, z), l = laneS(x, z).d; if (d < 0.75 || (f && R.chance(0.86)) || (l > 34 && R.chance(0.6))) continue; const p = { x, z }; if (bumps.clear(p, 0.1) > 0) continue; stands.add(x, -0.03, z, R.range(0.32, f ? 0.42 : 0.72), R.pick([0xb8e858, 0xa4dc54, 0xd2f06a, 0x92d052]), L.tuft, GRASS, { sway: 0.7, wide: R.range(1, 1.9) }); }

  /* Fences along the lane, with gaps for gates */
  const fence = (s0: number, s1: number, o: number, kind: 'kayu' | 'batu') => { for (let s = s0; s < s1 - 0.1; s += 1.5) { const p = along(s + 0.75, o); if (toRoad(p.x, p.z) < 0.35) continue; const q = { x: p.x, z: p.z }; if (bumps.clear(q, 0.2) > 0) continue; const m = T(p.x, p.z); m.push(p.x, 0, p.z, p.a - Math.PI / 2); if (kind === 'batu') { m.box(0, 0, 0, 1.5, 0.35, 0.16, { col: 0xf0e2cc, lay: L.plaster, id: 251 }); m.box(0, 0.35, 0, 1.42, 0.42, 0.12, { col: 0xffffff, lay: L.kerawang, m: 0.84, id: 252 }); m.box(0, 0.77, 0, 1.52, 0.08, 0.2, { col: 0xf3b9a4, id: 253 }); } else { const id = fresh(); for (let i = 0; i < 5; i++) { const x = -0.6 + i * 0.3, h = 0.86 + R.range(-0.05, 0.05); m.box(x, 0, 0, 0.17, h, 0.045, { col: 0xfbf3e0, lay: L.slats, m: 0.9, id }, 'u'); } for (const y of [0.22, 0.62]) m.box(0, y, -0.05, 1.5, 0.08, 0.05, { col: 0xe9dcc0, id: 250 }); } m.pop(); bumps.add({ x: p.x, z: p.z, hw: 0.75, hd: 0.09, top: 0.55 }, -(p.a - Math.PI / 2)); } };
  fence(46, 60, 4.2, 'kayu'); fence(70, 80, 4.2, 'batu'); fence(86, 92, 4.2, 'batu'); fence(110, 122, 4.2, 'kayu'); fence(128, 139, 4.2, 'kayu'); fence(22, 33, -4.3, 'kayu');

  /* Poles, wires and lamps */
  let prev: [number, number, number] | null = null;
  for (let s = 6; s < 200; s += 23.5) {
    const p = along(s, -3.35), m = T(p.x, p.z), id = fresh();
    m.rod([p.x, 0, p.z], [p.x, 7.6, p.z], 0.13, { col: 0xa89a98, lay: L.bark, m: 1.4, id }, 7, 0.1);
    m.push(p.x, 6.7, p.z, p.a);
    m.box(0, 0, 0, 1.6, 0.12, 0.12, { col: 0x7a5a50, id: fresh() });
    m.box(0, 0.5, 0, 1.2, 0.12, 0.12, { col: 0x7a5a50, id: fresh() });
    for (const x of [-0.7, -0.35, 0.35, 0.7]) m.box(x, 0.12, 0, 0.09, 0.14, 0.09, { col: 0xf2efe8, id: fresh() });
    m.rod([0, -1.2, 0], [-1.5, -0.75, 0], 0.045, { col: 0x8d8694, id: fresh() }, 5);
    m.box(-1.75, -0.85, 0, 0.6, 0.1, 0.24, { col: 0xf2efe8, id: fresh(), glow: 1 });
    m.pop();
    lamps.push([along(s, -1.7).x, 5.7, along(s, -1.7).z]);
    bumps.add({ x: p.x, z: p.z, r: 0.15 });
    if (prev) for (const [o, y, sag] of [[-0.7, 6.86, 0.7], [-0.35, 6.86, 0.85], [0.35, 6.86, 0.75], [0.7, 6.86, 0.6], [0.05, 6.2, 1.05]]) { const n = 7; let a: [number, number, number] | null = null; for (let i = 0; i <= n; i++) { const t = i / n, q: [number, number, number] = [prev[0] + (p.x - prev[0]) * t - Math.cos(p.a) * o, y - Math.sin(t * Math.PI) * sag, prev[1] + (p.z - prev[1]) * t + Math.sin(p.a) * o]; if (a) m.rod(a, q, 0.014, { col: 0x3a2a48, id: 254, ink: 0 }, 3); a = q; } }
    prev = [p.x, p.z, p.a];
  }

  /* Washing lines. The one by the lane is there to be borrowed from. */
  const lines: Spot[] = [];
  const washing = (x: number, z: number, a: number, len: number) => {
    const m = T(x, z);
    m.push(x, 0, z, a);
    for (const s of [-1, 1]) { m.rod([0, 0, (s * len) / 2], [0, 1.95, (s * len) / 2], 0.045, { col: 0xb08a72, id: fresh() }, 5); m.box(0, 1.9, (s * len) / 2, 0.7, 0.06, 0.06, { col: 0xb08a72, id: fresh() }); }
    m.rod([0, 1.92, -len / 2], [0, 1.92, len / 2], 0.015, { col: 0x3a2a48, id: fresh() }, 3);
    for (let t = -len / 2 + 0.4; t < len / 2 - 0.7; ) { const w = R.range(0.55, 1.15), h = R.range(0.8, 1.35), k: Coat = { col: R.pick([0xff8fa6, 0x5c8fe0, 0xffd25a, 0xffffff, 0x5cc0a8, 0xe5604c]), lay: R.pick([L.batik, L.floral, L.pelikat, L.paper]), m: 0.9, id: fresh(), sway: 0.5 }, n = 3; let last = -1; for (let i = 0; i <= n; i++) { const q = i / n, A = m.vert([0.03, 1.93 - h * q, t], [1, 0, 0], 0, -h * q, { ...k, sway: 0.5 * q }); m.vert([0.03, 1.93 - h * q, t + w], [1, 0, 0], w, -h * q, { ...k, sway: 0.5 * q }); if (last >= 0) m.idx.push(last, A, last + 1, last + 1, A, A + 1); last = A; } t += w + 0.12; }
    m.pop();
    const c = Math.cos(a), s = Math.sin(a);
    for (const e of [-1, 1]) bumps.add({ x: x + (s * e * len) / 2, z: z + (c * e * len) / 2, r: 0.07 });
    lines.push({ x, z, a });
  };
  { const p = along(82.5, 4.6); washing(p.x, p.z, p.a, 4.6); const q = along(133.5, 5.4); washing(q.x, q.z, q.a, 4.4); }
  for (const [i, dx] of [[65, 8], [69, 7], [47, 8]] as const) { const f = homes[i]?.front; if (f) { const x = f.x + Math.cos(f.a) * dx, z = f.z - Math.sin(f.a) * dx; if (free(x, z, 1.4)) washing(x, z, f.a, 4); } }

  /* Water jars big enough for a boy */
  for (const [s, o] of [[60, 5.6], [112, 5.4], [144, 5.8]] as const) { const p = along(s, o); if (!free(p.x, p.z, 0.4)) continue; T(p.x, p.z).lathe([[0.36, 0], [0.62, 0.35], [0.66, 0.75], [0.5, 1.1], [0.4, 1.18], [0.47, 1.28], [0.42, 1.28], [0.36, 1.15]], { col: 0xb5653f, lay: L.plaster, m: 1.6, id: fresh() }, 14, p.x, p.z); bumps.add({ x: p.x, z: p.z, r: 0.62, top: 1.2 }); const o2 = along(s, o - 1.2), e = along(s - 1.4, o + 0.6); hides.push({ ...o2, in: { x: p.x, z: p.z, a: p.a - Math.PI / 2 }, eye: [e.x, 1.75, e.z], name: 'tempayan' }); }
  /* Signs, pots and goalposts */
  const board = (s: number, o: number, lay: number, row: number, w = 1.7) => { const p = along(s, o), m = T(p.x, p.z); m.push(p.x, 0, p.z, p.a + Math.PI); for (const x of [-w * 0.4, w * 0.4]) m.box(x, 0, -0.05, 0.08, 1.7, 0.08, { col: 0xf3ead6, id: fresh() }, 'u'); m.box(0, 1.2, 0, w, w * 0.25, 0.05, { col: 0xffffff, lay, id: fresh(), fit: [0, 0.75 - row * 0.25, 1, 1 - row * 0.25] }); m.pop(); bumps.add({ x: p.x, z: p.z, r: 0.2 }); };
  board(26, -3.9, L.signs2, 0, 2.2); board(76, -4.6, L.signs2, 1, 1.9); board(42, -4.6, L.signs2, 2, 1.7);
  { const h = data.houses[27].r, m = T(h[0], h[1]); void m; }
  const goals: Spot[] = [];
  for (const [x, z, a] of [[-86, 70.5, 0.35], [-32, 126, 0.35 + Math.PI]] as const) { const m = T(x, z), k: Coat = { col: 0xfff6e0, id: fresh() }; m.push(x, 0, z, a); for (const s of [-1.7, 1.7]) m.rod([s, 0, 0], [s, 2, 0], 0.055, k, 6); m.rod([-1.7, 2, 0], [1.7, 2, 0], 0.055, k, 6); m.quad([-1.7, 0, -0.9], [1.7, 0, -0.9], [1.7, 2, 0], [-1.7, 2, 0], { col: 0xffffff, lay: L.net, m: 1.4, id: fresh(), ink: 0.1 }); m.pop(); const c = Math.cos(a), s = Math.sin(a); for (const e of [-1.7, 1.7]) bumps.add({ x: x + c * e, z: z - s * e, r: 0.08 }); goals.push({ x, z, a }); }
  for (const i of [58, 64, 20, 67, 65]) { const f = homes[i]?.front; if (!f) continue; for (let k = 0; k < 5; k++) { const e = R.range(-6, 6), o = R.range(0.8, 1.5), x = f.x + Math.cos(f.a) * e + Math.sin(f.a) * o, z = f.z - Math.sin(f.a) * e + Math.cos(f.a) * o; if (!free(x, z, 0.3)) continue; T(x, z).lathe([[0.15, 0], [0.21, 0.32], [0.24, 0.34], [0.2, 0.36], [0, 0.33]], { col: R.pick([0xe5604c, 0xfff0d0, 0x5c8fe0, 0xffd25a]), id: fresh() }, 9, x, z); clump(x, 0.66, z, 0.16, 0.16, 3, GREEN, L.bunga, 0.72); bumps.add({ x, z, r: 0.22, top: 0.45 }); } }

  const solid = [flat, ...tiles.values()].filter((m) => m.size);
  for (const m of solid) group.add(m.mesh());
  group.add(cards.mesh(), stands.mesh());
  const tris = solid.reduce((a, m) => a + m.size, 0);
  return { group, bumps, hides, lamps, homes, shop, till, stall, pangkin, mango, lines, goals, tris, cards: cards.count + stands.count, free };
}
export type Kampung = ReturnType<typeof build>;
