import { TAU } from '../core/util';
import { Block, BLOCKS, RAIL, ROUTE_START, roadH, roadV, SPOTS, STATIONS, XS, ZS } from './layout';
import { Chunk, LED_SIGNS } from './mats';
import type { Build } from './landmarks';
import { dropPoints } from './drops';
import { arms } from './traffic';
import { bench, bin, bush, condo, crown, Ctx, lamp, office, parkedCar, planter, shopRow, table, tree } from './props';

const spotClear = (x: number, z: number, r: number) =>
  SPOTS.every((s) => Math.hypot(s.x - x, s.z - z) > r) && Math.hypot(x - ROUTE_START[0], z - ROUTE_START[1]) > 14;

/* ---------------------------------------------------------------- Generic blocks */
export function shops(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0x9a9c9b);
  shopRow(ch, k, x, z - 42, Math.PI, 98);
  shopRow(ch, k, x, z + 42, 0, 98);
  shopRow(ch, k, x - 42, z, -Math.PI / 2, 56, 14, 4);
  shopRow(ch, k, x + 42, z, Math.PI / 2, 56, 14, 4);
  // Courtyard: futsal court on some blocks, parking and trees on others
  if (b.id % 2) {
    ch.mark.flat(x - 20, z - 12, x + 20, z + 12, 0.16, 0x2a7f8f);
    const L = 0xffffff, l = (a: number, c: number, d: number, e: number) => ch.mark.flat(a, c, d, e, 0.18, L);
    l(x - 19, z - 11, x + 19, z - 10.8);
    l(x - 19, z + 10.8, x + 19, z + 11);
    l(x - 19, z - 11, x - 18.8, z + 11);
    l(x + 18.8, z - 11, x + 19, z + 11);
    l(x - 0.1, z - 11, x + 0.1, z + 11);
    for (const s of [-1, 1]) {
      ch.solid.tube([x + s * 19, 0.1, z - 1.6], [x + s * 19, 2.1, z - 1.6], 0.07, L);
      ch.solid.tube([x + s * 19, 0.1, z + 1.6], [x + s * 19, 2.1, z + 1.6], 0.07, L);
      ch.solid.tube([x + s * 19, 2.1, z - 1.6], [x + s * 19, 2.1, z + 1.6], 0.07, L);
    }
    for (let i = 0; i < 6; i++) tree(ch, k, x - 25 + i * 10, z + (i % 2 ? 18 : -18), 1);
  } else {
    for (let i = 0; i < 8; i++) if (k.rng.chance(0.75)) parkedCar(ch, k, x - 22 + i * 6, z - 16, 0);
    for (let i = 0; i < 8; i++) if (k.rng.chance(0.75)) parkedCar(ch, k, x - 22 + i * 6, z + 16, Math.PI);
    for (let i = 0; i < 5; i++) tree(ch, k, x - 20 + i * 10, z, 1.2);
    table(ch, k, x - 28, z, 0xe2383f);
    table(ch, k, x - 28, z + 4, 0x1c6dd0);
  }
}

export function offices(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0xcfcabf);
  const near = Math.hypot(x - 150, z + 60);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const w = k.rng.range(28, 36), d = k.rng.range(28, 36);
      office(ch, k, x + sx * (48 - w / 2), z + sz * (48 - d / 2), w, d, k.rng.range(24, near < 200 ? 74 : 52));
      if (k.rng.chance(0.4)) ch.sign(k.rng.pick(LED_SIGNS), x + sx * (48 - w / 2), 14, z + sz * 48 + sz * 0.2, 12, 5, sz > 0 ? 0 : Math.PI);
    }
  dropPoints(b, ch, k);
  for (let i = 0; i < 5; i++) {
    if (i < 4) planter(ch, k, x, z - 32 + i * 16, 1.6, 6);
    if (i !== 2) planter(ch, k, x - 32 + i * 16, z, 6, 1.6);
  }
  for (const [dx, dz] of [[-5, -8], [5, 8], [-5, 24], [5, -24]]) bench(ch, k, x + dx, z + dz, 'z');
  for (const [dx, dz] of [[-6, -6], [6, 6], [6, -6], [-6, 6]]) tree(ch, k, x + dx, z + dz, 1.1);
}

export function condos(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0x7db65a);
  condo(ch, k, x - 26, z - 28, 36, 15, k.rng.range(38, 72));
  condo(ch, k, x + 26, z - 26, 15, 34, k.rng.range(34, 66));
  condo(ch, k, x - 24, z + 30, 38, 15, k.rng.range(38, 72));
  ch.solid.box(x + 24, 0.1, z + 24, 26, 0.35, 16, 0xe9dfca);
  ch.water.flat(x + 13.5, z + 18, x + 34.5, z + 30, 0.5, 0x4fc3e0);
  k.col.box(x + 24, z + 24, 21, 12, 2.5);
  ch.mark.flat(x - 6, z - 49, x + 2, z + 49, 0.16, 0x9a9c9b);
  dropPoints(b, ch, k);
  for (let i = 0; i < 4; i++) if (k.rng.chance(0.7)) parkedCar(ch, k, x - 10, z - 9 + i * 5, Math.PI / 2);
  for (let i = 0; i < 24; i++) {
    const X = x + k.rng.range(-46, 46), Z = z + k.rng.range(-46, 46);
    if (Math.abs(X - x + 2) < 8 || Math.hypot(X - x - 15, Z - z + 14) < 6 || Math.hypot(X - x + 12, Z - z - 18) < 5 || Math.hypot(X - x + 12, Z - z + 17) < 5 || k.col.inside(X, 1, Z, 2.4)) continue;
    k.rng.chance(0.7) ? tree(ch, k, X, Z, k.rng.range(0.9, 1.4)) : bush(ch, k, X, Z, 1.4);
  }
}

/* ---------------------------------------------------------------- Streets */
export function pavement(b: Block, ch: Chunk) {
  const s = 7, c = 0xbdb6aa;
  const w = b.x1 - b.x0 - 2 * s, d = b.z1 - b.z0 - 2 * s;
  ch.solid.box(b.cx, 0, b.cz, w, 0.12, d, 0xd9d4ca, { top: c });
  // Kerbstones with the black and white paint of a KL street
  for (const e of [-1, 1]) {
    ch.mark.flat(b.x0 + s, b.cz + (e * d) / 2 - 0.16, b.x1 - s, b.cz + (e * d) / 2 + 0.16, 0.13, 0xd9d4ca);
    ch.mark.flat(b.cx + (e * w) / 2 - 0.16, b.z0 + s, b.cx + (e * w) / 2 + 0.16, b.z1 - s, 0.13, 0xd9d4ca);
    for (let t = 0; t < w; t += 2.4) { const X = b.x0 + s + t, Z = b.cz + e * (d / 2 + 0.01), [p, q] = e > 0 ? [X, X + 1.2] : [X + 1.2, X]; ch.fine.quad([p, 0, Z], [q, 0, Z], [q, 0.115, Z], [p, 0.115, Z], 0x24282b); }
    for (let t = 0; t < d; t += 2.4) { const X = b.cx + e * (w / 2 + 0.01), Z = b.z0 + s + t, [p, q] = e > 0 ? [Z + 1.2, Z] : [Z, Z + 1.2]; ch.fine.quad([X, 0, p], [X, 0, q], [X, 0.115, q], [X, 0.115, p], 0x24282b); }
  }
}

export function streetSide(b: Block, ch: Chunk, k: Ctx) {
  const side = (len: number, at: (t: number, o: number) => [number, number], rot: number) => {
    const n = Math.round(len / 15);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * len, [x, z] = at(t, 7.9);
      if (!spotClear(x, z, 5)) continue;
      if (i % 2 === 0) lamp(ch, k, x, z, rot);
      else {
        const [a, c] = at(t, 8.2);
        ch.solid.box(a, 0.12, c, 1.3, 0.05, 1.3, 0x6b5138);
        tree(ch, k, a, c, k.rng.range(0.85, 1.15));
      }
      if (k.rng.chance(0.18)) bin(ch, k, ...at(t + 3, 8.1));
    }
  };
  const w = b.x1 - b.x0, h = b.z1 - b.z0;
  side(w - 30, (t, o) => [b.x0 + 15 + t, b.z0 + o], Math.PI);
  side(w - 30, (t, o) => [b.x0 + 15 + t, b.z1 - o], 0);
  side(h - 30, (t, o) => [b.x0 + o, b.z0 + 15 + t], -Math.PI / 2);
  side(h - 30, (t, o) => [b.x1 - o, b.z0 + 15 + t], Math.PI / 2);
}

export function roads(ch: Chunk[], k: Ctx) {
  const Y = 0.02, L = 0xf1f1ea, YL = 0xf2c230;
  const chunkFor = (x: number, z: number) => {
    const b = BLOCKS.find((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) ?? BLOCKS[0];
    return ch[b.id];
  };
  const seg = (ax: number, az: number, horiz: boolean) => {
    const c = chunkFor(ax + (horiz ? 60 : 1), az + (horiz ? 1 : 60)).mark;
    const q = (t0: number, t1: number, o0: number, o1: number, col: number) =>
      horiz ? c.flat(ax + t0, az + o0, ax + t1, az + o1, Y, col) : c.flat(ax + o0, az + t0, ax + o1, az + t1, Y, col);
    for (let t = 14; t < 104; t += 8) q(t, t + 4, -0.09, 0.09, L);
    for (const s of [-1, 1]) {
      q(12, 108, s * 6.35 - 0.07, s * 6.35 + 0.07, YL);
      // Two lanes each way, solid near the lights
      const a = s > 0 ? 24 : 34, b = s > 0 ? 86 : 96;
      for (let t = a; t < b; t += 7.5) q(t, t + 2.6, s * 3.38 - 0.06, s * 3.38 + 0.06, L);
      for (const e of [0, 1]) if ((e === 1) === (horiz ? s < 0 : s > 0)) q(e ? 94 : 13, e ? 107 : 26, s * 3.38 - 0.06, s * 3.38 + 0.06, L);
    }
    for (const e of [0, 1]) {
      const base = e ? 108.6 : 8.4;
      for (let o = -6; o < 6; o += 1.5) q(base, base + 3, o + 0.3, o + 1.1, L);
      q(e ? 107.4 : 12.2, e ? 107.8 : 12.6, e ? -6.2 : 0.2, e ? -0.2 : 6.2, L);
    }
  };
  XS.forEach((x, i) => ZS.forEach((z, j) => {
    if (i < 7 && roadH(i, j)) seg(x, z, true);
    if (j < 6 && roadV(i, j)) seg(x, z, false);
    if (arms(i, j) < 3) return;
    // Petak kuning: keep it clear, everybody. Nobody does.
    const c = chunkFor(x + 1, z + 1).mark, R = 6.4, line = (ax: number, az: number, bx: number, bz: number, w: number) => {
      const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * w, nz = ((bx - ax) / l) * w;
      c.quad([ax - nx, Y, az - nz], [ax + nx, Y, az + nz], [bx + nx, Y, bz + nz], [bx - nx, Y, bz - nz], YL);
    };
    for (let q = -5; q <= 5; q++) {
      const o = q * 2.1, a = Math.max(-R, -R - o), b = Math.min(R, R - o);
      line(x + a, z + a + o, x + b, z + b + o, 0.09);
      line(x + a, z - a - o, x + b, z - b - o, 0.09);
    }
    for (const s of [-1, 1]) line(x - R, z + s * R, x + R, z + s * R, 0.1), line(x + s * R, z - R, x + s * R, z + R, 0.1);
  }));
  void k;
}

/** Concrete barrier and hoarding around the playable city. */
export function boundary(ch: Chunk, k: Ctx) {
  const X = 429, Z = 369;
  const cols = [0x0b7a4b, 0xffc61a, 0x1c6dd0, 0xe2383f];
  const wall = (cx: number, cz: number, w: number, d: number) => {
    ch.solid.box(cx, 0, cz, w, 1, d, 0xd5d5cf);
    k.col.box(cx, cz, w, d, 30);
  };
  wall(0, -Z, 2 * X, 0.8);
  wall(0, Z, 2 * X, 0.8);
  wall(-X, 0, 0.8, 2 * Z);
  wall(X, 0, 0.8, 2 * Z);
  for (let i = 0; i < 40; i++) {
    const t = -X + (i + 0.5) * (2 * X / 40);
    for (const s of [-1, 1]) ch.solid.box(t, 1, s * (Z + 0.3), 2 * X / 40 - 0.6, 2, 0.15, cols[i % 4]);
  }
  for (let i = 0; i < 34; i++) {
    const t = -Z + (i + 0.5) * (2 * Z / 34);
    for (const s of [-1, 1]) ch.solid.box(s * (X + 0.3), 1, t, 0.15, 2, 2 * Z / 34 - 0.6, cols[i % 4]);
  }
}

/** Cheap skyline outside the walls so the city never just stops. */
export function backdrop(ch: Chunk, k: Ctx) {
  const P = [0xdfe3e4, 0xe9ddcc, 0xcfd9dd, 0xd8cfc0, 0xc8d6cf];
  for (let i = 0; i < 230; i++) {
    const a = (i / 230) * TAU, r = 1 + k.rng.range(0.03, 0.62);
    const m = 1 / Math.max(Math.abs(Math.sin(a)) / 446, Math.abs(Math.cos(a)) / 386);
    const x = Math.sin(a) * m * r, z = Math.cos(a) * m * r, w = k.rng.range(14, 30);
    (k.rng.chance(0.5) ? ch.flat : ch.glass).box(x, 0, z, w, k.rng.range(12, 40 + r * 34), k.rng.range(14, 30), k.rng.pick(P), { uv: [14, 14], shade: 0.8 });
  }
  for (let i = 0; i < 150; i++) {
    const a = k.rng.range(0, TAU), m = 1 / Math.max(Math.abs(Math.sin(a)) / 438, Math.abs(Math.cos(a)) / 378), r = m * k.rng.range(1.005, 1.1);
    crown(ch.leaf, Math.sin(a) * r, 3, Math.cos(a) * r, 5.4, 4.2, 12, 3.4, i % 3 ? 0x4b8d42 : 0x3a7a3c, 0);
  }
}

/* ---------------------------------------------------------------- Elevated rail */
export const RAIL_Y = 8.6;
export function railway(ch: Chunk, k: Ctx) {
  const BM = 0xdcdcd6, n = RAIL.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = RAIL[i], [bx, bz] = RAIL[(i + 1) % n], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    const rot = Math.atan2(dx, dz), cx = (ax + bx) / 2, cz = (az + bz) / 2;
    ch.solid.box(cx, RAIL_Y - 1, cz, 1, 1, len - 22, BM, { rot, shade: 0.85 });
    for (const s of [-0.5, 0.5]) ch.solid.box(cx + dz * s, RAIL_Y, cz - dx * s, 0.1, 0.12, len - 22, 0x59636b, { rot });
    // Rounded corner
    const [px, pz] = RAIL[(i + n - 1) % n], pl = Math.hypot(ax - px, az - pz), ux = (ax - px) / pl, uz = (az - pz) / pl;
    let lx = ax - ux * 11, lz = az - uz * 11;
    for (let s = 1; s <= 7; s++) {
      const t = s / 7, q = 1 - t;
      const x = q * q * (ax - ux * 11) + 2 * q * t * ax + t * t * (ax + dx * 11), z = q * q * (az - uz * 11) + 2 * q * t * az + t * t * (az + dz * 11);
      const l = Math.hypot(x - lx, z - lz);
      ch.solid.box((x + lx) / 2, RAIL_Y - 1, (z + lz) / 2, 1, 1, l + 0.3, BM, { rot: Math.atan2(x - lx, z - lz) });
      lx = x;
      lz = z;
    }
    for (let seg = 0; seg < Math.round(len / 120); seg++)
      for (const o of [22, 47, 73, 98]) {
        const x = ax + dx * (seg * 120 + o), z = az + dz * (seg * 120 + o);
        if (Math.hypot(x - ROUTE_START[0], z - ROUTE_START[1]) < 8) continue;
        ch.solid.box(x, 0, z, 1.1, RAIL_Y - 1.6, 1.1, 0xc9c8c1, { shade: 0.8 });
        ch.solid.box(x, RAIL_Y - 1.7, z, 1.9, 0.7, 1.9, 0xc9c8c1);
        k.col.box(x, z, 1.2, 1.2, RAIL_Y);
      }
  }
  for (const s of STATIONS) {
    const vert = Math.abs(s.ex - s.x) > Math.abs(s.ez - s.z), rot = vert ? 0 : Math.PI / 2;
    const out = vert ? Math.sign(s.ex - s.x) : -Math.sign(s.ez - s.z);
    ch.at(s.x, 0, s.z, rot, () => {
      for (const q of [-1, 1]) {
        ch.solid.box(q * 4.2, RAIL_Y - 1, 0, 3.6, 0.5, 26, 0xc9c8c1, { top: 0xe8e4da });
        ch.solid.box(q * 5.9, RAIL_Y - 0.5, 0, 0.15, 1.1, 26, 0xbfe0ec);
        for (const z of [-11, 0, 11]) ch.solid.box(q * 5.6, RAIL_Y - 0.5, z, 0.25, 5, 0.25, 0x0a3d91);
        ch.solid.quad2([q * 6.6, RAIL_Y + 4.2, 14], [q * 6.6, RAIL_Y + 4.2, -14], [0, RAIL_Y + 5.6, -14], [0, RAIL_Y + 5.6, 14], q > 0 ? 0x2166c4 : 0x1c58ab);
        ch.solid.box(q * 6.1, 0, 12, 0.6, RAIL_Y - 1, 0.6, 0xc9c8c1);
        ch.solid.box(q * 6.1, 0, -12, 0.6, RAIL_Y - 1, 0.6, 0xc9c8c1);
      }
      ch.glow.box(0, RAIL_Y + 4.6, 0, 0.3, 0.1, 22, 0xf4fbff);
      // Entrance kiosk on the pavement
      ch.solid.box(out * 10.6, 0.12, 0, 1.4, 3.2, 5, 0x0a3d91, { shade: 0.85 });
      ch.glow.box(out * 9.88, 0.4, 0, 0.06, 2.3, 2.2, 0xe9f4ff);
      ch.sign('STESEN', out * 9.8, 3.6, 0, 4.4, 1.1, (-out * Math.PI) / 2, true);
      ch.lightPool(out * 8.6, 0, 4, 0xcfe4ff);
    });
    k.col.box(vert ? s.x + out * 10.6 : s.x, vert ? s.z : s.z - out * 10.6, vert ? 1.4 : 5, vert ? 5 : 1.4, 3.4);
    for (const q of [-1, 1]) for (const w of [-12, 12]) k.col.box(s.x + (vert ? q * 6.1 : w), s.z + (vert ? w : q * 6.1), 0.7, 0.7, RAIL_Y);
  }
}
