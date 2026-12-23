import * as THREE from 'three';
import { clamp, smooth, TAU } from '../core/util';
import { as, type Col, type Geo } from './geo';
import type { Build } from './landmarks';
import { patch } from './landmarks';
import type { Block } from './layout';
import { Chunk } from './mats';
import { bench, bin, bush, crown, type Ctx, lamp, lanterns, office, palm, planter, scooters, shopRow, stall, table, tree } from './props';
import { glossGeo, pieces } from './solid';
import { SURF } from './surface';

const GRASS = 0x79b356, PAVE = 0xd8d0c0;
type P3 = [number, number, number];

/** A sculpted thing with paint and gold that catches the light, kept as its own mesh. */
export function shiny(k: Build, name: string, x: number, y: number, z: number, rot: number, scale = 1, fixed: Record<string, number> = {}) {
  const m = new THREE.Mesh(glossGeo(pieces(name, fixed)), k.mats.gloss);
  m.position.set(x, y, z);
  m.rotation.y = rot;
  m.scale.setScalar(scale);
  m.castShadow = m.receiveShadow = true;
  k.root.add(m);
  return m;
}

/** Rolling ground with soft shading and a colour chosen point by point. */
function terrain(g: Geo, x0: number, x1: number, z0: number, z1: number, nx: number, nz: number, h: (x: number, z: number) => number, col: (x: number, z: number, y: number, up: number) => Col) {
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, e = 0.5, at: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * dx, z = z0 + j * dz, y = h(x, z), a = (h(x - e, z) - h(x + e, z)) / (2 * e), b = (h(x, z - e) - h(x, z + e)) / (2 * e), l = Math.hypot(a, 1, b), c = col(x, z, y, 1 / l);
    at.push(g.vert(x, y, z, a / l, 1 / l, b / l, as(typeof c === 'number' ? 0 : (c[3] ?? 0), c), (x + z * 0.3) * 0.6, (y + z) * 0.6));
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const p = at[j * (nx + 1) + i], q = at[j * (nx + 1) + i + 1], r = at[(j + 1) * (nx + 1) + i], s = at[(j + 1) * (nx + 1) + i + 1];
    g.tri(p, r, q);
    g.tri(q, r, s);
  }
}

/** Pop-up canopy with a table and a printed cloth, facing local +z. */
export function tent(ch: Chunk, k: Ctx, x: number, z: number, rot: number, col: Col, sign: string) {
  ch.at(x, 0.12, z, rot, () => {
    const g = ch.solid;
    for (const sx of [-1.45, 1.45]) for (const sz of [-1.1, 1.1]) g.tube([sx, 0, sz], [sx, 2.35, sz], 0.035, 0xc4ccd4, 8);
    // Four sloping panels that sag a little toward the eaves, and a valance
    const n = 6, peak = 3.25, eave = 2.32;
    for (const [ax, az, bx, bz] of [[-1.55, 1.2, 1.55, 1.2], [1.55, 1.2, 1.55, -1.2], [1.55, -1.2, -1.55, -1.2], [-1.55, -1.2, -1.55, 1.2]]) {
      for (let i = 0; i < n; i++) {
        const u = i / n, v = (i + 1) / n, y = (t: number) => eave + (peak - eave) * (t * t * 0.55 + t * 0.45), p = (t: number, w: number): P3 => [(ax + (bx - ax) * w) * (1 - t), y(t), (az + (bz - az) * w) * (1 - t)];
        g.quad2(p(u, 0), p(u, 1), p(v, 1), p(v, 0), col);
      }
      g.quad2([ax, eave - 0.24, az], [bx, eave - 0.24, bz], [bx, eave, bz], [ax, eave, az], 0xfbf7ee);
    }
    g.box(0, 0, 0.55, 2.2, 0.78, 0.7, col, { top: 0xfbf7ee });
    ch.sign(sign, 0, 0.42, 0.91, 2, 0.5);
    ch.sign(sign, 0, 2.75, 1.0, 2.6, 0.62, 0, true);
    ch.glow.box(0, 2.25, 0, 1.4, 0.04, 0.07, 0xfff1cf);
    ch.lightPool(0, 0.9, 3, 0xffe0b0, 0.05);
  });
  const c = Math.cos(rot), s = Math.sin(rot), side = Math.abs(s) > 0.7;
  k.col.box(x + s * 0.55, z + c * 0.55, side ? 0.8 : 2.4, side ? 2.4 : 0.8, 1);
  for (const sx of [-1.45, 1.45]) for (const sz of [-1.1, 1.1]) k.col.circle(x + sx * c + sz * s, z - sx * s + sz * c, 0.1);
}
/** Folding sign on the pavement. */
export function aboard(ch: Chunk, k: Ctx, x: number, z: number, rot: number, sign: string) {
  ch.at(x, 0.12, z, rot, () => {
    for (const s of [-1, 1]) {
      const a: P3 = [-0.42, 0, s * 0.26], b: P3 = [0.42, 0, s * 0.26], c: P3 = [0.42, 1.05, s * 0.03], d: P3 = [-0.42, 1.05, s * 0.03];
      ch.solid.quad2(a, b, c, d, 0x2b2f33);
    }
    ch.sign(sign, 0, 0.62, 0.17, 0.74, 0.3);
    ch.sign(sign, 0, 0.62, -0.17, 0.74, 0.3, Math.PI);
  });
  k.col.circle(x, z, 0.4, 1.1);
}
/** Shopfront for a wall that already exists: glass, awning, sign and light. */
export function front(ch: Chunk, x: number, z: number, rot: number, w: number, sign: string, col: Col, glow: Col = 0xf4fbff) {
  ch.at(x, 0.12, z, rot, () => {
    ch.solid.box(0, 0, 0.06, w, 3.5, 0.12, col);
    ch.glow.box(0, 0.35, 0.14, w - 0.5, 2.2, 0.03, glow);
    for (let i = 0; i <= 4; i++) ch.solid.box(-w / 2 + 0.25 + ((w - 0.5) * i) / 4, 0, 0.17, 0.09, 2.6, 0.07, 0x2b2f33);
    ch.solid.box(0, 0, 0.17, w, 0.35, 0.09, 0x2b2f33);
    // Shelves seen through the glass
    for (let i = 0; i < 4; i++) for (let r = 0; r < 3; r++) if (i !== 1) for (let q = 0; q < 6; q++) ch.fine.box(-w / 2 + 0.55 + ((w - 0.5) * i) / 4 + q * ((w - 1.2) / 28), 0.55 + r * 0.62, 0.165, 0.11, 0.3, 0.02, [0xe2383f, 0xffc61a, 0x1c6dd0, 0x2a9d8f, 0xf7f5ef, 0xff7f11][(q + r + i) % 6]);
    ch.solid.box(0, 2.7, 0.5, w + 0.2, 0.1, 1, col);
    ch.sign(sign, 0, 3.12, 0.14, w - 0.3, 0.7);
    ch.lightPool(0, 1.6, w * 0.8, 0xeaf6ff, 0.05);
  });
}
/** Open crate of produce. */
function crate(ch: Chunk, x: number, y: number, z: number, rot: number, what: string, n: number, s = 1, tint: Col = 0xffffff) {
  ch.at(x, y, z, rot, () => {
    const g = ch.fine, c = 0xb0793f;
    g.box(0, 0, 0, 1, 0.05, 0.66, c);
    for (const e of [-1, 1]) g.box(e * 0.5, 0, 0, 0.03, 0.2, 0.68, c), g.box(0, 0, e * 0.33, 1.02, 0.2, 0.03, c);
    for (let i = 0; i < n; i++) ch.stamp(what, ((i % 4) - 1.5) * 0.23, 0.12 + Math.floor(i / 8) * 0.12, ((Math.floor(i / 4) % 2) - 0.5) * 0.28, i * 2.1, tint, 'fine', s);
  });
}

/* ---------------------------------------------------------------- Batu Caves */
/** The painted stairway: bottom, top, height and half width. */
export const STAIR = { x: -360, z0: -285, z1: -319, y: 20, w: 6 };
export const stairH = (z: number) => 0.14 + (STAIR.y - 0.14) * clamp((STAIR.z0 - z) / (STAIR.z0 - STAIR.z1), 0, 1);
export function batu(b: Block, ch: Chunk, k: Build) {
  const { x: sx, z0, z1, y: top, w } = STAIR;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS);
  ch.mark.flat(b.x0 + 14, -284.6, b.x1 - 14, b.z1 - 11.5, 0.155, PAVE);
  const wob = (x: number, z: number) => Math.sin(x * 0.31 + z * 0.17) * 1.6 + Math.sin(x * 0.83 - z * 0.42) * 0.9 + Math.sin(z * 0.9 + x * 0.13) * 0.8;
  // The hill: sheer limestone in front, forest on top, cut away for the stairway and the cave mouth
  const rock = (x: number, z: number) => {
    const n = wob(x, z), side = smooth(-411, -391, x) * smooth(-309, -329, x), face = smooth(-286 + n * 0.5, -300 + n * 0.7, z), back = smooth(-350, -336, z);
    const h = (40 + n * 2.1 + 7 * Math.sin((x + 380) * 0.075)) * Math.min(1, side * 1.25) * face * back;
    const d = Math.abs(x - sx), gap = smooth(w + 3.4, w + 0.5, d + Math.sin(z * 0.7) * 0.5);
    if (z > -336) {
      const roof = z < -326 ? lerpTo(h, top + 17 + n, smooth(-326, -329, z)) : h;
      return roof * (1 - gap) + Math.min(h, (z < -326 ? roof : stairH(z) - 0.5)) * gap;
    }
    return h;
  };
  const stone = (x: number, z: number, y: number, up: number): Col => {
    if (y < 0.5) return as(SURF.grass, 0x79b356);
    const v = 0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 0.9) * 2), green = smooth(0.42, 0.72, up + 0.1 * Math.sin(x * 0.7 + z) - 0.05) * smooth(6, 20, y);
    const g = [0.12 + v * 0.05, 0.25 + v * 0.08, 0.07] as const, s = [0.56 + v * 0.14, 0.5 + v * 0.13, 0.41 + v * 0.1] as const;
    return [s[0] + (g[0] - s[0]) * green, s[1] + (g[1] - s[1]) * green, s[2] + (g[2] - s[2]) * green, green > 0.5 ? SURF.grass : SURF.block];
  };
  terrain(ch.solid, -411, -309, -350, -284, 84, 60, rock, stone);
  for (let i = 0; i < 90; i++) {
    const x = k.rng.range(-402, -318), z = k.rng.range(-344, -296), y = rock(x, z);
    if (Math.abs(x - sx) < w + 4 && z > -334) continue;
    if (y > 9) crown(ch.leaf, x, y + 0.6, z, k.rng.range(1.6, 3.1), k.rng.range(1.2, 2.2), 12, 1.7, k.rng.pick([0x4f8a3a, 0x5f9e47, 0x3f7a3f, 0x74a84c]), -0.2);
  }
  // 68 steps stand in for the real 272. Every riser is painted in four flights of colour.
  const N = 68, dz = (z0 - z1) / N, dy = (top - 0.14) / N, paint = [0xe2383f, 0xff7f11, 0xffc61a, 0x38c172, 0x2aa9e0, 0x3a5fd0, 0x8e44c7, 0xff5fa2];
  for (let i = 0; i < N; i++) {
    const z = z0 - i * dz, y = 0.14 + i * dy;
    for (let c = 0; c < 4; c++) {
      const x0 = sx - w + (c * w) / 2, x1 = x0 + w / 2, q = paint[(Math.floor(i / 2) + c * 3) % 8];
      ch.solid.quad([x0, y, z], [x1, y, z], [x1, y + dy, z], [x0, y + dy, z], q);
      ch.solid.flat(x0, z - dz, x1, z, y + dy, 0xe9e2d2);
    }
  }
  for (let c = 0; c <= 4; c++) {
    const x = sx - w + (c * w) / 2, edge = c % 4 === 0;
    for (let i = 0; i <= 17; i++) { const z = z0 - ((z0 - z1) * i) / 17; ch.solid.cyl(x, stairH(z), z, 0.06, 0.05, edge ? 1.15 : 0.95, edge ? 0xffd35a : 0xdfe4e8, 8); }
    ch.solid.tube([x, 0.14 + (edge ? 1.15 : 0.95), z0], [x, top + (edge ? 1.15 : 0.95), z1], edge ? 0.08 : 0.05, edge ? 0xffc61a : 0xc4ccd4, 10);
    if (!edge) k.col.rail(x, 1.1, z0, x, top + 0.95, z1);
  }
  k.col.surface(sx - w, sx + w, z1, z0, (_x, z) => stairH(z));
  k.col.surface(sx - w, sx + w, -334, z1, () => top, false);
  ch.solid.flat(sx - w - 1, -335, sx + w + 1, z1, top, 0xc9c2b6);
  for (const s of [-1, 1]) {
    k.col.box(sx + s * (w + 23), -317, 46 - 0.4, 64, 99);
    k.col.box(sx + s * (w + 0.1), (z0 + z1) / 2, 0.24, z0 - z1, 99);
  }
  k.col.box(sx, -342, 100, 16, 99);
  // Cave mouth: a dark hollow behind a ragged arch hung with stalactites
  const dark: Col = [0.035, 0.03, 0.03, 0], lit: Col = [0.42, 0.36, 0.29, SURF.block];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI, c = ((i + 1) / 18) * Math.PI, p = (t: number, r: number, q: number, zz: number): P3 => [sx - Math.cos(t) * (w + 1.2) * r, top + Math.sin(t) * 11 * r + Math.sin(t * 7) * 0.5 * q, zz];
    ch.solid.quad2(p(a, 1.02, 1, -326), p(c, 1.02, 1, -326), p(c, 0.86, 1, -334.6), p(a, 0.86, 1, -334.6), lit);
    ch.solid.tri3([sx, top, -334.8], p(a, 0.9, 1, -334.8), p(c, 0.9, 1, -334.8), dark);
    ch.solid.tri3([sx, top, -334.8], p(c, 0.9, 1, -334.8), p(a, 0.9, 1, -334.8), dark);
    ch.solid.ball(sx - Math.cos(a) * (w + 2.4), top + Math.sin(a) * 12.2, -326 + Math.sin(i * 2.3) * 0.8, 2 + Math.sin(i * 1.7) * 0.5, 1.9, [0.62, 0.55, 0.45, SURF.block], 12, 7);
    const l = 1.2 + ((i * 7) % 5) * 0.5;
    if (i > 2 && i < 16) ch.solid.lathe(sx - Math.cos(a) * (w - 0.4), top + Math.sin(a) * 10.6 - l, -327.4 - (i % 3), [[0.02, 0], [0.12, l * 0.4], [0.4, l]], [0.6, 0.53, 0.43, SURF.block], { seg: 8, smooth: true, cap: false });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) ch.glow.ball(sx + s * (w - 0.9), top + 1.2 + i * 0.01, -327 - i * 2.4, 0.16, 0.2, 0xffb648, 8, 5), ch.solid.cyl(sx + s * (w - 0.9), top, -327 - i * 2.4, 0.09, 0.05, 1.05, 0xb8862a, 8);
  // The golden statue stands to the right of the steps, as it does in real life
  ch.solid.cyl(-344.6, 0.14, -286.4, 4.6, 4.2, 1.6, 0xf0e6d2, 24);
  ch.solid.cyl(-344.6, 1.74, -286.4, 3.8, 3.8, 0.4, 0xffc61a, 24);
  shiny(k, 'tugu', -344.6, 2.1, -286.4, 0, 11.4);
  k.col.circle(-344.6, -286.4, 4.5);
  // Gateway
  const gz = -262;
  for (const s of [-1, 1]) {
    ch.solid.box(sx + s * 7.4, 0.12, gz, 2.6, 6.4, 2.2, 0xfaf7f0);
    for (let i = 0; i < 4; i++) ch.solid.box(sx + s * 7.4, 0.8 + i * 1.5, gz, 2.8, 0.3, 2.4, paint[(i * 2 + 2) % 8]);
    k.col.box(sx + s * 7.4, gz, 2.7, 2.3);
  }
  for (let t = 0; t < 4; t++) {
    const W = 17.6 - t * 3.6, y = 6.5 + t * 1.5;
    ch.solid.box(sx, y, gz, W, 0.35, 2.7 - t * 0.35, 0xffc61a);
    ch.solid.box(sx, y + 0.35, gz, W - 0.9, 1.15, 2.2 - t * 0.35, [0x2aa9e0, 0xff5fa2, 0x38c172, 0xff7f11][t]);
    for (let i = 0, n = 9 - t * 2; i < n; i++) for (const s of [-1, 1]) ch.solid.lathe(sx + (i - (n - 1) / 2) * 1.9, y + 0.35, gz + s * (1.16 - t * 0.17), [[0.3, 0], [0.34, 0.3], [0.2, 0.62], [0.24, 0.8], [0.02, 1.1]], i % 2 ? 0xfff1c9 : 0xffd35a, { seg: 10, smooth: true });
  }
  ch.solid.lathe(sx, 12.5, gz, [[2.6, 0], [2.9, 0.8], [2, 1.9], [0.4, 2.7], [0.02, 3.5]], 0xffc61a, { seg: 20, smooth: true });
  ch.sign('BATU CAVES', sx, 5.7, gz + 1.2, 9, 1.4);
  ch.solid.box(sx, 5, gz, 12.4, 1.5, 1.6, 0xfaf7f0);
  for (const [x, z] of [[-398, -262], [-390, -272], [-322, -262], [-326, -274], [-398, -278], [-376, -258]]) palm(ch, k, x, z, 1.2);
  for (const [x, z, r] of [[-353.2, -281, 2], [-367.4, -282.5, 4.2], [-371, -270, 1], [-349.5, -275, 5]]) ch.stamp('monyet', x, 0.14, z, r);
  for (const [i, s] of [[12, 1], [26, -1], [41, 1], [57, -1]]) ch.stamp('monyet', sx + s * (w - 0.55), 0.14 + (i + 1) * dy, z0 - (i + 0.5) * dz, s > 0 ? -1.2 : 1.2);
  stall(ch, k, -386, -262, 0, 'KIOSK', 0xffc61a);
  bench(ch, k, -376, -281, 'x');
  bench(ch, k, -328, -281, 'x');
  bin(ch, k, -379, -280.6);
}
const lerpTo = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---------------------------------------------------------------- Chow Kit */
export function chowkit(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0xa9a196);
  shopRow(ch, k, x, z - 42, Math.PI, 98);
  shopRow(ch, k, x - 42, z + 2, -Math.PI / 2, 70, 14, 4);
  shopRow(ch, k, x + 42, z + 2, Math.PI / 2, 70, 14, 4);
  // Two long market halls with raised roofs that let the heat out
  for (const [hx, roof] of [[x - 14, 0xc8412f], [x + 14, 0x2f9e63]] as const) {
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const zz = z - 26 + i * 12.4;
      ch.solid.box(hx + s * 10.6, 0.12, zz, 0.42, 5.2, 0.42, 0x59636b);
      ch.solid.tube([hx + s * 10.6, 4.3, zz], [hx + s * 7.4, 6.2, zz], 0.09, 0x59636b, 6);
      k.col.circle(hx + s * 10.6, zz, 0.3);
    }
    for (const s of [-1, 1]) {
      const e = hx + s * 12, m = hx + s * 3.4;
      ch.solid.quad2(s > 0 ? [e, 5.1, z + 38] : [e, 5.1, z - 28], s > 0 ? [e, 5.1, z - 28] : [e, 5.1, z + 38], s > 0 ? [m, 7.7, z - 28] : [m, 7.7, z + 38], s > 0 ? [m, 7.7, z + 38] : [m, 7.7, z - 28], roof);
      ch.solid.box(m, 7.6, z + 5, 0.14, 1.1, 66, 0xe9e2d2);
    }
    ch.solid.at(hx, 8.6, z + 5, Math.PI / 2, () => ch.solid.gable(0, 0, 0, 67, 1.6, 8.6, roof, 0xf4f1ea));
    for (let i = 0; i < 9; i++) {
      const zz = z - 22 + i * 7;
      ch.solid.tube([hx, 6.4, zz], [hx, 4.1, zz], 0.02, 0x2b2f33, 5);
      ch.solid.cyl(hx, 3.9, zz, 0.42, 0.08, 0.28, 0xe2383f, 14);
      ch.glow.ball(hx, 3.86, zz, 0.15, 0.13, 0xfff1cf, 10, 6);
      ch.lightPool(hx, zz, 5, 0xffe2b0);
    }
  }
  ch.solid.box(x, 5.4, z + 39.2, 53, 1.5, 0.5, 0xfaf7f0);
  ch.sign('PASAR CHOW KIT', x, 6.15, z + 39.5, 15, 1.36);
  // Produce tables, heaped
  const goods: [string, number, number][] = [['tembikai/far', 8, 0.62], ['pisang/far', 8, 0.8], ['nanas/far', 8, 0.66], ['kelapa/far', 8, 0.72], ['durian/far', 7, 0.7], ['cili/far', 8, 0.9], ['eggs/far', 4, 0.9]];
  for (const hx of [x - 14, x + 14]) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const X = hx + s * 5.4, Z = z - 22 + i * 10;
    ch.solid.box(X, 0.12, Z, 1.8, 0.78, 5.6, 0x8a5a3c, { top: 0xd7dde2, shade: 0.8 });
    k.col.box(X, Z, 1.9, 5.7, 1.4);
    for (let q = 0; q < 4; q++) {
      const [n, c, sc] = goods[(i * 3 + q + (s > 0 ? 2 : 0) + (hx > x ? 1 : 0)) % goods.length];
      crate(ch, X, 0.9, Z - 2.05 + q * 1.36, s > 0 ? Math.PI / 2 : -Math.PI / 2, n, c, sc);
    }
  }
  stall(ch, k, -252, -264.6, 0, 'WARUNG PAK MAT', 0xffc61a);
  table(ch, k, -257, -262.4, 0xe2383f);
  table(ch, k, -247.6, -266, 0x1c6dd0);
  crate(ch, -229.6, 0.14, -264.6, 0.2, 'nanas/far', 8, 0.66);
  crate(ch, -226.2, 0.14, -264.4, -0.2, 'pisang/far', 8, 0.8);
  crate(ch, -228, 0.14, -265.8, 0, 'durian/far', 8, 0.7);
  k.col.box(-228, -265.2, 5, 1.6, 0.8);
  for (const [X, Z] of [[-262, -256], [-218, -256]]) tree(ch, k, X, Z, 1.2);
}

/* ---------------------------------------------------------------- Jalan Masjid India and its night market */
export function malam(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0x9d978e);
  ch.mark.flat(x - 7.5, z - 49, x + 7.5, z + 49, 0.155, 0xc6bba7);
  for (let i = 0; i < 16; i++) ch.mark.flat(x - 7.5, z - 47 + i * 6.2, x + 7.5, z - 46.6 + i * 6.2, 0.16, 0xa2483a);
  for (const s of [-1, 1]) {
    shopRow(ch, k, x + s * 15, z, (-s * Math.PI) / 2, 92, 14, 3);
    shopRow(ch, k, x + s * 42, z, (s * Math.PI) / 2, 92, 14, 4);
  }
  // Steel arches over the street stay up all day
  for (let i = 0; i < 7; i++) {
    const Z = z - 40 + i * 13.3;
    for (const s of [-1, 1]) {
      ch.solid.cyl(x + s * 7.6, 0.12, Z, 0.12, 0.1, 5.6, 0x2f6f6a, 12);
      k.col.circle(x + s * 7.6, Z, 0.16);
    }
    for (let q = 0; q < 10; q++) {
      const a = (q / 10) * Math.PI, c = ((q + 1) / 10) * Math.PI;
      ch.solid.tube([x - Math.cos(a) * 7.6, 5.7 + Math.sin(a) * 1.7, Z], [x - Math.cos(c) * 7.6, 5.7 + Math.sin(c) * 1.7, Z], 0.08, 0x2f6f6a, 8);
    }
  }
  for (const s of [-1, 1]) ch.sign('PASAR MALAM', x, 6.7, z + s * 40.4, 6.5, 1.3, s > 0 ? 0 : Math.PI);
  for (let i = 0; i < 3; i++) bench(ch, k, x, z - 26 + i * 26, 'z');
  // After dark: canopies, bulbs and smoke
  const nt = new Chunk(), none: Ctx = { ...k, col: { box() {}, circle() {}, ledge() {}, rail() {}, surface() {} } as never }, names = ['SATAY', 'BEBOLA SOTONG', 'AIR BALANG', 'BURGER PANAS', 'PUTU BAMBU', 'KEPAK AYAM', 'KEDAI KAIN', 'GAJET', 'CENDOL', 'IKAN BAKAR'], aw = [0xe2383f, 0xffc61a, 0x1c6dd0, 0x2a9d8f, 0xff7f11, 0xd6336c];
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
    const Z = z - 38 + i * 7.6 + (s > 0 ? 2 : 0);
    if ((s > 0 && Math.abs(Z + 48) < 4) || (s < 0 && Math.abs(Z + 72) < 4.6)) continue;
    stall(nt, none, x + s * 5.4, Z, (-s * Math.PI) / 2, names[(i * 3 + (s > 0 ? 4 : 0)) % names.length], aw[(i + (s > 0 ? 2 : 0)) % 6]);
  }
  stall(nt, none, -234.6, -48, -Math.PI / 2, 'BURGER PANAS', 0xe2383f);
  // Balloon board
  nt.at(-245.6, 0.14, -72, Math.PI / 2, () => {
    nt.solid.box(0, 0.6, 0, 3.4, 2.3, 0.08, 0x1c3f94);
    for (const s of [-1, 1]) nt.solid.box(s * 1.72, 0, 0, 0.12, 3.1, 0.12, 0xe2383f);
    for (let i = 0; i < 24; i++) nt.solid.ball(-1.35 + (i % 8) * 0.385, 1 + Math.floor(i / 8) * 0.62, 0.14, 0.13, 0.16, aw[(i * 5) % 6], 10, 7);
    nt.sign('BALING DAMAK', 0, 3.3, 0.05, 3.4, 0.8);
    nt.glow.box(0, 2.95, 0.4, 3, 0.05, 0.07, 0xfff1cf);
    nt.solid.box(0, 0, 1.3, 3.2, 0.85, 0.5, 0xffc61a, { top: 0xfaf7f0 });
    nt.lightPool(0, 1.8, 3.4, 0x5e4c34, 0.05);
  });
  for (let i = 0; i < 12; i++) {
    const Z = z - 43 + i * 7.6;
    for (let q = 0; q < 9; q++) nt.glow.ball(x - 7 + q * 1.75, 5.5 - Math.sin((q / 8) * Math.PI) * 0.8, Z, 0.09, 0.11, [0xfff1cf, 0xffd35a, 0xff8a65][q % 3], 7, 5);
    nt.solid.tube([x - 7.5, 5.7, Z], [x + 7.5, 5.7, Z], 0.012, 0x1d1d20, 4);
    nt.lightPool(x, Z, 7, 0x54422b);
  }
  for (const [dx, dz, c] of [[1.8, -20, 0xe2383f], [-1.6, -8, 0x1c6dd0], [1.4, 8, 0xffc61a], [-1.8, 19, 0x2a9d8f]] as const) table(nt, none, x + dx, z + dz, c);
  const group = new THREE.Group();
  nt.build(k.mats, group);
  k.root.add(group);
  const puff = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: k.mats.pool.map, color: 0xd9d3c8, transparent: true, opacity: 0.16, depthWrite: false }), 14), o = new THREE.Object3D();
  puff.frustumCulled = false;
  group.add(puff);
  group.visible = false;
  k.anims.push((t, _d, n) => {
    if (!(group.visible = n > 0.35)) return;
    for (let i = 0; i < 14; i++) {
      const u = (t * 0.22 + i * 0.37) % 1, s = i % 2 ? 1 : -1;
      o.position.set(x + s * (5.2 - u * 0.8) + Math.sin(i + t) * 0.2, 1.6 + u * 3.4, z - 34 + ((i * 11.3) % 74));
      o.rotation.y = s * 0.5;
      o.scale.setScalar((0.5 + u * 1.9) * (1 - u * 0.4));
      o.updateMatrix();
      puff.setMatrixAt(i, o.matrix);
    }
    puff.instanceMatrix.needsUpdate = true;
  });
}

/* ---------------------------------------------------------------- Convention centre with the aquarium below */
export function centre(b: Block, ch: Chunk, k: Build) {
  const { cx: x } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0xcfcabf);
  // Glass hall under one long wave of a roof
  ch.glass.box(x, 0.14, -72, 84, 11.4, 34, 0xc6dbe4, { uv: [12, 10], top: 0xb8bec2, shade: 0.88 });
  ch.solid.box(x, 0.12, -72, 85, 0.9, 35, 0x6d7780);
  k.col.box(x, -72, 85, 35);
  const wave = (X: number, Z: number) => 13.6 + 3.4 * Math.sin((X - x) * 0.05 + 0.6) + 1.6 * Math.cos((Z + 72) * 0.07);
  patch(ch.solid, x - 47, x + 47, -95, -51, 34, 8, wave, 0xf4f6f7);
  patch(ch.solid, x - 47, x + 47, -95, -51, 34, 8, (X, Z) => wave(X, Z) + 0.05, 0xf4f6f7);
  for (let i = 0; i < 34; i++) for (const Z of [-95, -51]) {
    const a = x - 47 + i * 2.765, c = a + 2.765;
    ch.solid.quad2([a, wave(a, Z) - 0.9, Z], [c, wave(c, Z) - 0.9, Z], [c, wave(c, Z), Z], [a, wave(a, Z), Z], 0xdfe6ea);
    ch.solid.quad([c, wave(c, Z) - 0.9, -95], [a, wave(a, Z) - 0.9, -95], [a, wave(a, Z) - 0.9, -51], [c, wave(c, Z) - 0.9, -51], 0xe9edf0);
  }
  for (let i = 0; i < 9; i++) {
    const X = x - 42 + i * 10.5;
    ch.solid.tube([X, 0.12, -92.5], [X + (i % 2 ? 1.6 : -1.6), wave(X, -92) - 0.6, -92.5], 0.32, 0xe9edf0, 14);
    k.col.circle(X, -92.5, 0.5);
  }
  // Aquarium gate: a breaking wave with fish in it
  ch.at(x, 0.12, -96.4, Math.PI, () => {
    const g = ch.solid, deep = 0x0d5fa8, foam = 0xeaf7fb;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI, c = ((i + 1) / 20) * Math.PI, R = 5.4, r = 3.7, p = (t: number, q: number, zz: number): P3 => [-Math.cos(t) * q * 1.15, Math.sin(t) * q * 1.2, zz];
      g.quad(p(c, r, 1), p(a, r, 1), p(a, R, 1), p(c, R, 1), i % 2 ? deep : 0x1577c4);
      g.quad2(p(a, R, 1), p(c, R, 1), p(c, R, -2.6), p(a, R, -2.6), deep);
      g.quad2(p(a, r, 1), p(c, r, 1), p(c, r, -2.6), p(a, r, -2.6), 0x3fb0e6);
      if (i % 2) g.ball(-Math.cos(a) * R * 1.17, Math.sin(a) * R * 1.23, 0.9, 0.55, 0.5, foam, 12, 7);
      ch.glow.ball(-Math.cos(a) * (r + 0.12) * 1.15, Math.sin(a) * (r + 0.12) * 1.2, 1.06, 0.09, 0.09, 0x9be7ff, 7, 5);
    }
    ch.glow.box(0, 0, -2.5, 7.6, 4.2, 0.05, 0x1b86d4);
    ch.sign('AQUARIA KLCC', 0, 7.4, 1.05, 8.4, 1.5);
    ch.lightPool(0, 3, 6, 0x6fd0ff, 0.06);
  });
  for (const s of [-1, 1]) k.col.box(x + s * 5.2, -96, 2.4, 3.6);
  for (const [dx, y, r, sc] of [[-7.6, 3.4, 0.5, 1.1], [7.8, 4.2, -0.6, 1.2]]) shiny(k, 'jerung', x + dx, y, -97.6, (Math.PI / 2) * Math.sign(-dx) + r * 0.3, sc);
  // Hotel towers behind
  office(ch, k, x - 30, -28, 34, 30, 58);
  office(ch, k, x + 30, -28, 32, 30, 46);
  for (let i = 0; i < 5; i++) planter(ch, k, x - 32 + i * 16, -101, 6, 1.4);
  for (const X of [-44, -34, 34, 44]) palm(ch, k, x + X, -100.6, 1.2);
  for (const X of [-22, 22]) bench(ch, k, x + X, -98, 'x');
  ch.sign('PUSAT KONVENSYEN', x - 24, 10.4, -89.2, 17, 1.7, Math.PI);
}

/* ---------------------------------------------------------------- Masjid Negara */
export function negara(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b, W = 0xfbf8f1, BLUE = 0x2f86c8, PALE = 0x9fd0ea;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS);
  ch.mark.flat(x - 44, z - 42, x + 44, z - 24, 0.155, 0xe9dfca);
  ch.solid.box(x, 0.12, z + 6, 76, 1.1, 62, 0xf0e9da, { top: 0xf5f1e6 });
  // Prayer hall behind white screens
  ch.glass.box(x, 1.2, z + 8, 38, 8.6, 38, 0x9fc3d6, { uv: [6, 9], top: W });
  k.col.box(x, z + 8, 76, 58, 99);
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) {
    const t = -18.6 + i * 1.49;
    ch.solid.box(x + t, 1.2, z + 8 + s * 19.3, 0.34, 8.6, 0.5, W);
    ch.solid.box(x + s * 19.3, 1.2, z + 8 + t, 0.5, 8.6, 0.34, W);
  }
  ch.solid.box(x, 9.8, z + 8, 41, 0.9, 41, W);
  // The folded umbrella: eighteen ribs, each a ridge with a valley either side
  const N = 18, cx = x, cz = z + 8, p = (a: number, r: number, y: number): P3 => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, h = TAU / N / 2, R = p(a, 23.5, 11.2), L = p(a - h, 20, 10.5), M = p(a + h, 20, 10.5), up = p(a, 5.2, 18.4), ul = p(a - h, 4.4, 17.2), um = p(a + h, 4.4, 17.2), T: P3 = [cx, 21.6, cz];
    ch.solid.quad2(L, R, up, ul, BLUE);
    ch.solid.quad2(R, M, um, up, PALE);
    ch.solid.tri3(ul, up, T, BLUE);
    ch.solid.tri3(up, um, T, PALE);
    ch.solid.tri3(L, p(a, 20, 9.9), R, W);
    ch.solid.tri3(p(a, 20, 9.9), M, R, W);
  }
  ch.solid.cyl(cx, 21, cz, 0.35, 0.05, 4.4, 0xffd35a, 12);
  ch.solid.ball(cx, 22.4, cz, 0.6, 0.6, 0xffd35a, 14, 9);
  // Verandah on slim columns, flat white roof with little umbrellas
  for (const s of [-1, 1]) {
    ch.solid.box(x + s * 29.5, 6.2, z + 6, 18, 0.55, 62, W);
    for (let i = 0; i < 9; i++) for (const q of [21.4, 29.5, 37.6]) ch.solid.cyl(x + s * q, 1.2, z - 23 + i * 7.3, 0.26, 0.2, 5.1, W, 12);
  }
  ch.solid.box(x, 6.2, z - 18.4, 44, 0.55, 13, W);
  for (let i = 0; i < 6; i++) ch.solid.cyl(x - 17.5 + i * 7, 1.2, z - 24, 0.26, 0.2, 5.1, W, 12);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) ch.solid.lathe(x + s * 29.5, 6.75, z - 19 + i * 7.3, [[2.4, 0], [1.4, 0.7], [0.3, 1.3], [0.02, 2]], i % 2 ? PALE : BLUE, { seg: 16 });
  for (let i = 0; i < 5; i++) ch.solid.box(x, 0.14 + i * 0.21, z - 26.4 + i * 0.42, 17, 0.22, 0.6, 0xf5f1e6);
  // Reflecting pools with low jets
  for (const s of [-1, 1]) {
    ch.solid.box(x + s * 26, 0.12, z - 33, 26, 0.42, 9, W, { top: W });
    ch.water.flat(x + s * 26 - 12.4, z - 36.9, x + s * 26 + 12.4, z - 29.1, 0.56, 0x3fb0d8);
    k.col.box(x + s * 26, z - 33, 26, 9, 0.9);
  }
  // Minaret like a closed umbrella
  const mx = x + 29, mz = z - 16;
  ch.solid.loft([{ y: 1, pts: hexa(mx, mz, 1.9) }, { y: 40, pts: hexa(mx, mz, 1.25) }], W);
  for (let i = 0; i < 8; i++) ch.solid.box(mx, 6 + i * 4.2, mz, 0.5, 2.6, 3.9 - i * 0.16, 0x7fb4d4);
  ch.solid.cyl(mx, 38.6, mz, 2.1, 2.1, 0.7, W, 18);
  ch.solid.lathe(mx, 40, mz, [[1.5, 0], [1.05, 3], [0.55, 7], [0.16, 11], [0.02, 15]], BLUE, { seg: 18, exact: true });
  ch.solid.ball(mx, 55.2, mz, 0.42, 0.42, 0xffd35a, 12, 8);
  ch.sign('MASJID NEGARA', x - 30, 1.4, z - 45.6, 7.6, 1.5, Math.PI, true);
  ch.solid.box(x - 30, 0.12, z - 45.4, 8.2, 2.2, 0.24, W);
  for (const X of [-44, -14, 14, 44]) palm(ch, k, x + X, z - 45, 1.25);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) if (i % 2) bush(ch, k, x + s * 43.5, z - 22 + i * 8, 1.5);
  bench(ch, k, x - 26, z - 25.6, 'x');
  bench(ch, k, x + 6, z - 38, 'x');
}
const hexa = (x: number, z: number, r: number): [number, number][] => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, q = i % 2 ? r * 0.8 : r; return [x + Math.sin(a) * q, z + Math.cos(a) * q]; });

/* ---------------------------------------------------------------- Muzium Negara */
/** A long frieze in the style of the museum's mosaics: boats, traders, dancers and tin miners. */
function mural(kind: number) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!, sky = g.createLinearGradient(0, 0, 0, 256), pal = [['#e8b65a', '#c4532d', '#1f6f78', '#7a2d2a', '#f3e2b8'], ['#8fc1b5', '#d98a3a', '#3a4f7c', '#8c2f39', '#f6e8c8']][kind];
  sky.addColorStop(0, pal[4]);
  sky.addColorStop(1, pal[0]);
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = pal[2];
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.moveTo(i * 130 - 60, 190);
    g.lineTo(i * 130 + 20, 80 + ((i * 37) % 50));
    g.lineTo(i * 130 + 110, 190);
    g.globalAlpha = 0.28;
    g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = pal[3];
  g.fillRect(0, 214, 1024, 42);
  const man = (x: number, y: number, s: number, col: string, arm: number) => {
    g.fillStyle = '#6b3f26';
    g.beginPath();
    g.arc(x, y - 66 * s, 11 * s, 0, 7);
    g.fill();
    g.strokeStyle = '#6b3f26';
    g.lineWidth = 7 * s;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - 10 * s, y - 46 * s);
    g.lineTo(x - 26 * s, y - (30 + arm * 38) * s);
    g.moveTo(x + 10 * s, y - 46 * s);
    g.lineTo(x + 28 * s, y - (24 + (1 - arm) * 40) * s);
    g.stroke();
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x - 14 * s, y - 54 * s);
    g.lineTo(x + 14 * s, y - 54 * s);
    g.lineTo(x + 19 * s, y);
    g.lineTo(x - 19 * s, y);
    g.fill();
    g.fillStyle = pal[0];
    g.fillRect(x - 16 * s, y - 28 * s, 32 * s, 5 * s);
    g.fillStyle = '#241712';
    g.fillRect(x - 11 * s, y - 80 * s, 22 * s, 8 * s);
  };
  const cloth = [pal[1], pal[2], pal[3], '#f7f0df', '#2f5d3a'];
  for (let i = 0; i < 17; i++) if ((i + kind * 2) % 6 < 4) man(40 + i * 59, 226 - (i % 2) * 10, 1.05 + ((i * 7) % 3) * 0.14, cloth[(i + kind) % 5], (i % 3) / 2);
    else if ((i + kind * 2) % 6 === 4) {
      // Trading boat
      const x = 70 + i * 59;
      g.fillStyle = '#5a3420';
      g.beginPath();
      g.moveTo(x - 66, 190);
      g.quadraticCurveTo(x, 244, x + 72, 184);
      g.lineTo(x + 52, 222);
      g.lineTo(x - 46, 222);
      g.fill();
      g.fillStyle = '#f7f0df';
      g.beginPath();
      g.moveTo(x, 60);
      g.quadraticCurveTo(x + 62, 110, x + 40, 184);
      g.lineTo(x, 184);
      g.fill();
    }
  // Mosaic joints
  g.strokeStyle = 'rgba(40,24,14,.22)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < 1024; i += 8) g.moveTo(i, 0), g.lineTo(i, 256);
  for (let i = 0; i < 256; i += 8) g.moveTo(0, i), g.lineTo(1024, i);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: t });
}
export function muzium(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b, W = 0xfaf7f0, ROOF = 0x7f3b2a;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS);
  ch.mark.flat(x - 46, z - 48, x + 46, z - 16, 0.155, 0xe9dcc2);
  ch.solid.box(x, 0.12, z + 8, 88, 1.4, 34, 0xe9dfca, { top: 0xf0e6d2 });
  k.col.box(x, z + 9, 88, 34);
  // Wings with a mosaic on each, a tall hall between, all under Malay palace roofs
  const sweep = (cx: number, cz: number, w: number, d: number, y: number, h: number) => {
    // Ridge along x that lifts at both ends
    const n = 14, up = (u: number) => h + 1.9 * Math.abs(u * 2 - 1) ** 2.6, X = (u: number, o: number) => cx + (u - 0.5) * (w + o);
    for (let i = 0; i < n; i++) {
      const u = i / n, v = (i + 1) / n;
      for (const s of [-1, 1]) {
        const a: P3 = [X(u, 0), y, cz + (s * d) / 2], c: P3 = [X(v, 0), y, cz + (s * d) / 2], e: P3 = [X(v, 2.6), y + up(v) * 0.52, cz + s * d * 0.2], f: P3 = [X(u, 2.6), y + up(u) * 0.52, cz + s * d * 0.2], q: P3 = [X(v, 4.4), y + up(v), cz], r: P3 = [X(u, 4.4), y + up(u), cz];
        ch.solid.quad2(a, c, e, f, ROOF);
        ch.solid.quad2(f, e, q, r, ROOF);
      }
      ch.solid.tube([X(u, 4.4), y + up(u) + 0.05, cz], [X(v, 4.4), y + up(v) + 0.05, cz], 0.2, 0xd9b26f, 8);
    }
    for (const s of [-1, 1]) {
      const e = s > 0 ? 1 : 0, tip: P3 = [X(e, 4.4), y + up(e), cz], a: P3 = [X(e, 0), y, cz - d / 2], c: P3 = [X(e, 0), y, cz + d / 2], m: P3 = [X(e, 2.6), y + up(e) * 0.52, cz - d * 0.2], n2: P3 = [X(e, 2.6), y + up(e) * 0.52, cz + d * 0.2];
      ch.solid.quad2(a, c, n2, m, 0xe6c66b);
      ch.solid.tri3(m, n2, tip, 0xe6c66b);
      ch.solid.tri3(n2, m, tip, 0xe6c66b);
      ch.solid.tube(a, m, 0.14, 0xd9b26f, 6), ch.solid.tube(c, n2, 0.14, 0xd9b26f, 6), ch.solid.tube(m, tip, 0.14, 0xd9b26f, 6), ch.solid.tube(n2, tip, 0.14, 0xd9b26f, 6);
    }
  };
  for (const s of [-1, 1]) {
    ch.solid.box(x + s * 26, 1.5, z + 8, 32, 7.6, 18, W, { shade: 0.9 });
    sweep(x + s * 26, z + 8, 35, 23, 9, 5.4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(27, 5.4), mural(s > 0 ? 1 : 0));
    m.position.set(x + s * 26, 5.2, z - 1.12);
    m.rotation.y = Math.PI;
    m.receiveShadow = true;
    k.root.add(m);
    ch.solid.box(x + s * 26, 2.3, z - 1.06, 28, 0.25, 0.2, 0xb8862a);
    ch.solid.box(x + s * 26, 7.95, z - 1.06, 28, 0.25, 0.2, 0xb8862a);
    for (let i = 0; i < 8; i++) ch.solid.box(x + s * 26 - 15.4 + i * 4.4, 1.5, z - 3.6, 0.42, 7.5, 0.42, W);
  }
  ch.solid.box(x, 1.5, z + 6, 19, 12, 22, W, { shade: 0.9 });
  ch.glass.box(x, 1.5, z - 5.2, 11, 9.4, 0.5, 0x86aebf, { uv: [5, 5] });
  sweep(x, z + 6, 23, 28, 13.4, 8);
  for (const s of [-1, 1]) for (const zz of [-6.8, -12]) ch.solid.box(x + s * 7, 0.12, z + zz, 0.7, 13.4, 0.7, W);
  for (let i = 0; i < 6; i++) ch.solid.box(x, 0.14 + i * 0.23, z - 12.6 + i * 0.5, 14 - i * 0.4, 0.24, 0.62, 0xf5efe0);
  ch.sign('MUZIUM NEGARA', x, 11.8, z - 5.7, 10.5, 1.5, Math.PI);
  ch.solid.box(x, 11, z - 5.5, 11.2, 1.7, 0.3, 0x5a3a24);
  // The old steam engine out in front
  ch.at(x + 31, 0.14, z - 33, Math.PI / 2, () => {
    const g = ch.solid, K = 0x22262b, R = 0xb71f28, B = 0xd9a82e;
    for (const s of [-1, 1]) g.box(s * 0.72, 0.1, 0, 0.1, 0.14, 12, 0x8f979d);
    for (let i = 0; i < 15; i++) g.box(0, 0, -5.6 + i * 0.8, 2.3, 0.12, 0.3, 0x6b4a2e);
    g.box(0, 1, -0.3, 1.9, 0.3, 8, R);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, c = ((i + 1) / 24) * TAU, q = (t: number, zz: number): P3 => [Math.sin(t) * 0.86, 2.15 + Math.cos(t) * 0.86, zz]; g.quad(q(a, 3.4), q(c, 3.4), q(c, -1.4), q(a, -1.4), K); g.tri3([0, 2.15, 3.42], q(a, 3.4), q(c, 3.4), 0x31373d); }
    for (const zz of [-1, 0.6, 2.2, 3.35]) for (let i = 0; i < 20; i++) g.tube([Math.sin((i / 20) * TAU) * 0.88, 2.15 + Math.cos((i / 20) * TAU) * 0.88, zz], [Math.sin(((i + 1) / 20) * TAU) * 0.88, 2.15 + Math.cos(((i + 1) / 20) * TAU) * 0.88, zz], 0.035, B, 5);
    g.lathe(0, 2.9, 2.7, [[0.22, 0], [0.2, 0.7], [0.36, 1], [0.3, 1.12]], K, { seg: 16 });
    g.ball(0, 3.02, 0.9, 0.34, 0.4, B, 16, 9);
    g.box(0, 1.3, -2.6, 2, 2.5, 2.2, R);
    g.box(0, 3.8, -2.6, 2.4, 0.16, 2.8, K);
    for (const s of [-1, 1]) {
      g.box(s * 1.01, 2.7, -2.6, 0.03, 0.8, 1.2, 0xbfe0ec);
      for (const zz of [-2.4, -0.7, 1]) wheel(g, s * 0.86, 0.86, zz, 0.72, R);
      wheel(g, s * 0.86, 0.6, 2.8, 0.44, R);
      g.box(s * 0.98, 0.8, -0.7, 0.06, 0.1, 3.6, 0xc4ccd4);
    }
    ch.glow.ball(0, 2.9, 3.5, 0.2, 0.2, 0xfff1cf, 12, 8);
  });
  k.col.box(x + 31, z - 33, 12.4, 2.6, 4);
  for (const X of [-41, -20, 20, 44]) palm(ch, k, x + X, z - 43.6, 1.25);
  for (const X of [-34, -26, -18]) crown(ch.leaf, x + X, 0.9, z - 20, 1.5, 0.8, 14, 0.6, 0x5f9e47), crown(ch.leaf, x + X, 1.1, z - 20, 1.4, 0.7, 9, 0.3, 0xe0447c, 0.2);
  for (const X of [-12, 12]) bench(ch, k, x + X, z - 22, 'x'), lamp(ch, k, x + X * 1.5, z - 22, 0);
  for (let i = 0; i < 16; i++) { const X = x + k.rng.range(-46, 46), Z = z + k.rng.range(32, 46); tree(ch, k, X, Z, k.rng.range(0.9, 1.4)); }
}
function wheel(g: Geo, x: number, y: number, z: number, r: number, col: Col) {
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU, p = (t: number, q: number): P3 => [x, y + Math.cos(t) * q, z + Math.sin(t) * q];
    g.tube(p(a, r), p(b, r), 0.07, 0x31373d, 6);
    if (i % 2 === 0) g.tube(p(a, r), p(a, 0.05), 0.03, col, 5);
  }
}

/* ---------------------------------------------------------------- Smaller additions to blocks that were already there */
/** Hibiscus slope, orchid arches and the garden gate beside the lake. */
export function botani(b: Block, ch: Chunk, k: Build) {
  const { cx: x } = b;
  ch.mark.flat(x + 2, 325, x + 46, 342, 0.15, 0xc9b9a0);
  for (let i = 0; i < 6; i++) {
    const X = x + 8 + i * 6;
    for (let q = 0; q < 10; q++) { const a = (q / 10) * Math.PI, c = ((q + 1) / 10) * Math.PI; ch.solid.tube([X, 0.14 + Math.sin(a) * 3, 337 - Math.cos(a) * 2.6], [X, 0.14 + Math.sin(c) * 3, 337 - Math.cos(c) * 2.6], 0.06, 0xf5efe0, 8); }
    for (const s of [-1, 1]) for (let q = 0; q < 3; q++) ch.stamp('orkid/far', X, 0.5 + q * 0.75, 337 + s * (2.5 - q * 0.28), i + q, 0xffffff, 'fine', 0.9);
    if (i < 5) for (const h of [2.2, 3.05]) ch.solid.tube([X, h, 337 + (h > 3 ? 0 : 1.9)], [X + 6, h, 337 + (h > 3 ? 0 : 1.9)], 0.04, 0xf5efe0, 6);
  }
  const spots: [number, number][] = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) spots.push([x - 40 + i * 4.4 + (r % 2) * 2, 328 + r * 4.6]);
  for (const [X, Z] of spots) {
    if (k.col.inside(X, 1, Z, 0.8)) continue;
    crown(ch.leaf, X, 0.6, Z, 0.9, 0.62, 9, 0.5, k.rng.pick([0x4f8a3a, 0x5f9e47, 0x6aa64b]), -0.1);
    for (let q = 0; q < 3; q++) ch.stamp('bunga/far', X + Math.sin(q * 2.1 + X) * 0.62, 0.75 + (q % 2) * 0.24, Z + Math.cos(q * 2.1 + X) * 0.62, q * 2 + X, k.rng.pick([0xe2383f, 0xe2383f, 0xff7fae, 0xffc61a]), 'fine', 0.8);
  }
  const gx = -318, gz = 318;
  for (const s of [-1, 1]) ch.solid.box(gx, 0.12, gz + s * 4.4, 0.9, 4.2, 0.9, 0xf0e6d2), k.col.box(gx, gz + s * 4.4, 1, 1), crown(ch.leaf, gx, 4.6, gz + s * 4.4, 0.9, 0.6, 9, 0.5, 0x5f9e47);
  ch.solid.box(gx, 3.6, gz, 0.5, 1.2, 8, 0x386641);
  ch.sign('TAMAN BOTANI', gx + 0.3, 4.2, gz, 6.6, 1.05, Math.PI / 2);
  ch.sign('TAMAN BOTANI', gx - 0.3, 4.2, gz, 6.6, 1.05, -Math.PI / 2);
}
/** Science centre door on the park side of the mall. */
export function petrosains(ch: Chunk, k: Build) {
  ch.at(168.2, 0.14, -214, Math.PI / 2, () => {
    const g = ch.solid;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU, c = ((i + 1) / 28) * TAU, q = (t: number, r: number, zz: number): P3 => [Math.sin(t) * r, 2.4 + Math.cos(t) * r, zz];
      if (q(a, 3, 0)[1] < -0.2 && q(c, 3, 0)[1] < -0.2) continue;
      g.quad(q(a, 3.1, 0.5), q(a, 2.3, 0.5), q(c, 2.3, 0.5), q(c, 3.1, 0.5), i % 2 ? 0xff7f11 : 0xffb000);
      g.quad2(q(a, 3.1, 0.5), q(c, 3.1, 0.5), q(c, 3.1, -0.6), q(a, 3.1, -0.6), 0xd96200);
      ch.glow.tri3([0, 2.4, 0.1], q(c, 2.35, 0.1), q(a, 2.35, 0.1), 0x7fd7ff);
    }
    ch.sign('PETROSAINS', 0, 6.3, 0.4, 6.4, 1.3);
    // Planets on poles
    for (const [X, r, c, h] of [[-4.6, 0.62, 0xe2703a, 2.6], [4.4, 0.8, 0x2a7fd0, 2.2], [6.4, 0.4, 0xd9c7a0, 3.2]] as const) {
      g.cyl(X, 0, 1.4, 0.06, 0.05, h, 0xc4ccd4, 10);
      g.ball(X, h + r, 1.4, r, r, c, 24, 14);
      if (c === 0xd9c7a0) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, e = ((i + 1) / 24) * TAU; g.quad2([X + Math.sin(a) * 0.55, h + r + Math.sin(a) * 0.16, 1.4 + Math.cos(a) * 0.55], [X + Math.sin(e) * 0.55, h + r + Math.sin(e) * 0.16, 1.4 + Math.cos(e) * 0.55], [X + Math.sin(e) * 0.78, h + r + Math.sin(e) * 0.22, 1.4 + Math.cos(e) * 0.78], [X + Math.sin(a) * 0.78, h + r + Math.sin(a) * 0.22, 1.4 + Math.cos(a) * 0.78], 0xf0d9a0); }
      k.col.circle(168.2 + 1.4, -214 - X, 0.2);
    }
    ch.lightPool(0, 2, 5, 0xffc27a, 0.05);
  });
}
/** Job counters, club tents, shops and the front door of home, by block. */
export function stands(b: Block, ch: Chunk, k: Build) {
  const here = (x: number, z: number) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1, at = (x: number, z: number, f: () => void) => here(x, z) && f();
  at(196, -133, () => (tent(ch, k, 196, -133.2, 0, 0x12a566, 'KELAB LARI KL'), aboard(ch, k, 200, -130.6, 0.3, 'KELAB LARI KL')));
  at(-312, 16, () => (tent(ch, k, -312.4, 16, Math.PI / 2, 0x14a3b8, 'GENG BASIKAL'), shiny(k, 'aero', -311.2, 0.14, 12.2, 0.35, 1, { paint: 0x1b1e25, alt: 0x27d3c3 }), aboard(ch, k, -309.8, 20.4, Math.PI / 2, 'GENG BASIKAL')));
  at(8, -130, () => aboard(ch, k, 11.4, -130.2, 0.2, 'GENG PAPAN'));
  at(153, 104, () => (tent(ch, k, 153, 103.4, 0, 0xd6336c, 'PROMOSI'), aboard(ch, k, 156.8, 106, -0.3, 'JUALAN MURAH')));
  at(120, -107, () => {
    stall(ch, k, 120, -107.2, Math.PI, 'KOPI KAW', 0x4a2511, false);
    for (const [X, c] of [[114.6, 0x4a2511], [125.4, 0x2a9d8f]]) table(ch, k, X, -107, c);
  });
  at(26, -12, () => {
    front(ch, 26, -11.96, 0, 8, 'HAB RIDER', 0x0f9a3f);
    for (const [X, c] of [[20.4, 0x0f9a3f], [21.6, 0x0f9a3f]]) shiny(k, 'kapcai/far', X, 0.12, -10.4, 0.5, 1, { paint: c });
    k.col.box(21, -10.4, 2.4, 1.8, 1.3);
  });
  at(-88, -253, () => (stall(ch, k, -88, -253, 0, 'BURGER PANAS', 0xe2383f), table(ch, k, -83.6, -252, 0xffc61a), table(ch, k, -92.6, -252.4, 0xe2383f)));
  at(-312, 46, () => (tent(ch, k, -312.4, 46, Math.PI / 2, 0x1c6dd0, 'PELANCONG'), aboard(ch, k, -309.8, 50.4, Math.PI / 2, 'PELANCONG')));
  at(86, -108, () => front(ch, 86, -108.04, Math.PI, 8, 'SERBANEKA 24 JAM', 0xf26522));
  at(262, 11, () => front(ch, 262, 10.9, Math.PI, 8, 'SERBANEKA 24 JAM', 0xf26522));
  at(-20, 131, () => ch.at(-20, 0.12, 130.96, Math.PI, () => {
    ch.solid.box(0, 0, 0.05, 1.5, 2.6, 0.1, 0x1f8a7c);
    ch.solid.box(0, 0.05, 0.12, 1.15, 2.3, 0.06, 0x5a3a24);
    ch.solid.ball(0.42, 1.15, 0.2, 0.05, 0.05, 0xffc61a, 10, 6);
    ch.sign('RUMAH', 0, 2.95, 0.12, 1.7, 0.45);
    ch.glow.ball(1.05, 2.3, 0.2, 0.14, 0.16, 0xffe2a8, 10, 7);
    ch.solid.box(0, 0, 0.6, 1.3, 0.04, 0.7, 0x9b2226);
    for (const s of [-1, 1]) ch.solid.cyl(s * 1.2, 0, 0.55, 0.2, 0.26, 0.42, 0xb5623f, 14), crown(ch.leaf, s * 1.2, 0.72, 0.55, 0.34, 0.36, 8, 0.34, 0x5f9e47, 0);
    ch.lightPool(0, 1.2, 2.6, 0xffd9a0, 0.05);
  }));
}
export { lanterns, scooters };
