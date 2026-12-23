import * as THREE from 'three';
import { TAU, smooth } from '../core/util';
import { Block, KERB } from './layout';
import { Geo, mul, rgb, type Col, type RGB } from './geo';
import { Chunk, flagTexture, type Mats, poolTexture } from './mats';
import { batu, botani, centre, chowkit, malam, muzium, negara, petrosains } from './places';
import { craftStall, studio, waus } from './crafts';
import { bench, bikes, bin, bush, Ctx, lanterns, palm, planter, shopRow, stall, table, tree } from './props';

export type Anim = (t: number, dt: number, night: number) => void;
export interface Build extends Ctx {
  root: THREE.Group;
  anims: Anim[];
  mats: Mats;
}
type Pt = [number, number];
type HF = (x: number, z: number) => number;

const GRASS = 0x79b356, GRASS2 = 0x6aa64b, PAVE = 0xd8d0c0, PAVE2 = 0xc6bba7;

const ring = (n: number, r: (i: number) => number, cx = 0, cz = 0, ph = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ph + (i / n) * TAU, q = r(i);
    return [cx + Math.sin(a) * q, cz + Math.cos(a) * q];
  });

/** Mesh a height function, with skirts to the ground so ramps look solid. */
export function patch(g: Geo, x0: number, x1: number, z0: number, z1: number, nx: number, nz: number, h: HF, col: Col, skirt: Col | null = null) {
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const a = x0 + i * dx, b = a + dx, c = z0 + j * dz, d = c + dz;
      g.quad([a, h(a, d), d], [b, h(b, d), d], [b, h(b, c), c], [a, h(a, c), c], col);
    }
  if (skirt === null) return;
  for (let i = 0; i < nx; i++) {
    const a = x0 + i * dx, b = a + dx;
    g.quad([a, 0, z1], [b, 0, z1], [b, h(b, z1), z1], [a, h(a, z1), z1], skirt);
    g.quad([b, 0, z0], [a, 0, z0], [a, h(a, z0), z0], [b, h(b, z0), z0], skirt);
  }
  for (let j = 0; j < nz; j++) {
    const c = z0 + j * dz, d = c + dz;
    g.quad([x1, 0, d], [x1, 0, c], [x1, h(x1, c), c], [x1, h(x1, d), d], skirt);
    g.quad([x0, 0, c], [x0, 0, d], [x0, h(x0, d), d], [x0, h(x0, c), c], skirt);
  }
}

function ellipseSolid(k: Ctx, cx: number, cz: number, rx: number, rz: number) {
  const major = Math.max(rx, rz), minor = Math.min(rx, rz);
  for (let i = 0; i < 7; i++) {
    const t = (i / 6) * 2 - 1, p = t * (major - minor * 0.75);
    const r = minor * Math.sqrt(Math.max(0.1, 1 - (p / major) ** 2));
    k.col.circle(cx + (rx >= rz ? p : 0), cz + (rx >= rz ? 0 : p), r, 3);
  }
}

function lake(ch: Chunk, k: Ctx, cx: number, cz: number, rx: number, rz: number) {
  ch.solid.disc(cx, 0.17, cz, rx + 1.1, 28, 0xbfb6a4, 0, rz + 1.1);
  ch.water.disc(cx, 0.2, cz, rx, 28, 0x3fa7c4, 0, rz);
  ellipseSolid(k, cx, cz, rx + 0.6, rz + 0.6);
}
function pathRing(ch: Chunk, cx: number, cz: number, rx: number, rz: number, w: number, col: Col) {
  const n = 32;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
    const p = (t: number, o: number): [number, number, number] => [cx + Math.sin(t) * (rx + o), 0.16, cz + Math.cos(t) * (rz + o)];
    ch.mark.quad(p(a, w), p(b, w), p(b, 0), p(a, 0), col);
  }
}

function fountain(k: Build, jets: { x: number; y: number; z: number; h: number }[], per: number, tint = 0xffffff) {
  const n = jets.length * per, pos = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(jets[0].x, 6, jets[0].z), 60);
  const m = new THREE.PointsMaterial({ color: tint, size: 0.62, map: poolTexture(), transparent: true, opacity: 0.95, depthWrite: false });
  const pts = new THREE.Points(g, m);
  k.root.add(pts);
  const day = new THREE.Color(tint), c = new THREE.Color();
  k.anims.push((t, _d, night) => {
    for (let j = 0; j < jets.length; j++) {
      const J = jets[j], H = J.h * (0.55 + 0.45 * Math.sin(t * 0.9 + j * 0.8));
      for (let i = 0; i < per; i++) {
        const o = (j * per + i) * 3, u = (t * 0.55 + i / per) % 1, a = i * 2.4 + j;
        pos[o] = J.x + Math.sin(a) * u * 0.8;
        pos[o + 1] = J.y + H * 4 * u * (1 - u);
        pos[o + 2] = J.z + Math.cos(a) * u * 0.8;
      }
    }
    g.attributes.position.needsUpdate = true;
    m.color.copy(day).lerp(c.setHSL((t * 0.05) % 1, 0.85, 0.65), night * 0.85);
  });
}

/* ---------------------------------------------------------------- KLCC */
function klcc(b: Block, ch: Chunk, k: Build) {
  const S = 0xe3ecf0;
  const tower = (x: number, z: number) => {
    const star = (r: number) => ring(16, (i) => (i % 2 ? r * 0.87 : r), x, z);
    const seg: [number, number, number][] = [[12, 0, 68], [11, 68, 92], [9.4, 92, 108], [7.4, 108, 119], [5.2, 119, 127]];
    for (const [r, y0, y1] of seg) {
      ch.steel.loft([{ y: y0, pts: star(r) }, { y: y1, pts: star(r) }], S, [9, 11]);
      ch.solid.loft([{ y: y1 - 0.9, pts: star(r + 0.35) }, { y: y1, pts: star(r + 0.35) }], 0xf5f8fa);
      ch.glow.loft([{ y: y1, pts: star(r + 0.1) }, { y: y1 + 0.5, pts: star(r + 0.1) }], 0xfff0c9);
    }
    // Granite plinth, tall lobby glass and a ring of columns
    ch.solid.loft([{ y: 0.1, pts: star(12.8) }, { y: 1, pts: star(12.8) }], 0x8b9298);
    ch.glass.loft([{ y: 1, pts: star(12.2) }, { y: 7, pts: star(12.2) }], 0x9cc0d2, [8, 12]);
    ch.solid.loft([{ y: 7, pts: star(13) }, { y: 7.9, pts: star(13) }], 0xf5f8fa);
    for (const [px, pz] of star(13)) ch.solid.cyl(px, 0.1, pz, 0.42, 0.36, 7, 0xeef2f4, 10, { cap: false });
    ch.steel.cyl(x, 127.4, z, 3.4, 1.8, 6, S, 12, { uv: [6, 8] });
    ch.solid.ball(x, 135.2, z, 1.7, 1.7, 0xf5f8fa, 10, 6);
    ch.solid.cyl(x, 136.6, z, 0.7, 0.05, 16, 0xf5f8fa, 6);
    // 44-storey annex
    const az = z + (z < -245 ? -1 : 1) * 13;
    ch.steel.cyl(x - 7, 0, az, 6.4, 6.4, 58, S, 14, { uv: [9, 11], smooth: true });
    ch.solid.cyl(x - 7, 58, az, 6.7, 6.2, 1, 0xf5f8fa, 14);
    k.col.circle(x, z, 13);
    k.col.circle(x - 7, az, 6.6);
  };
  tower(116, -265);
  tower(116, -225);
  // Skybridge with its two-hinged arch legs
  ch.steel.box(116, 50, -245, 4, 4.4, 20, S, { uv: [6, 8], top: 0xf5f8fa });
  for (const s of [-1, 1]) for (const o of [-1, 1]) ch.solid.tube([116 + o, 50, -245 + s * 0.8], [116 + o, 32, -245 + s * 10.8], 0.45, 0xf5f8fa, 6);

  // Suria mall
  ch.glass.box(150, KERB, -245, 32, 12, 92, 0xdfe7ea, { uv: [16, 12], top: 0xcfd6da, shade: 0.85 });
  ch.solid.box(150, 12.1, -245, 34, 0.8, 94, 0xf2f4f5);
  ch.glass.lathe(150, 12.6, -245, [[12, 0], [11, 3], [7, 5.5], [0.01, 6.6]], 0xbfe0ec, { seg: 16, smooth: true, uv: [8, 6] });
  for (let z = -286; z <= -204; z += 8.2) ch.solid.box(167.4, KERB, z, 1.2, 12, 0.9, 0xf2f4f5);
  ch.sign('SURIA KLCC', 168.2, 9.6, -245, 16, 3.4, Math.PI / 2);
  k.col.box(150, -245, 34, 94);

  // Park
  ch.solid.flat(170, b.z0 + 12, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS);
  ch.solid.flat(b.x0 + 11.5, -196, 170, b.z1 - 11.5, 0.14, GRASS2);
  ch.mark.flat(168.5, -292, 178, -198, 0.15, PAVE);
  lake(ch, k, 201, -245, 19, 27);
  pathRing(ch, 201, -245, 21, 29, 6, PAVE);
  pathRing(ch, 218, -245, 60, 88, 3.4, 0xc4664a);
  ch.mark.flat(222, -249, b.x1 - 11, -243, 0.17, PAVE);
  ch.mark.flat(198, -216, 204, b.z1 - 11, 0.17, PAVE);
  const jets = [];
  for (let i = 0; i < 9; i++) jets.push({ x: 201 + Math.sin((i / 9) * TAU) * 9, y: 0.2, z: -245 + Math.cos((i / 9) * TAU) * 14, h: 4.5 });
  jets.push({ x: 201, y: 0.2, z: -245, h: 11 });
  fountain(k, jets, 26);

  // Playground
  const px = 262, pz = -302;
  ch.mark.disc(px, 0.17, pz, 13, 18, 0xe9a86a);
  ch.solid.box(px, 0.1, pz, 3, 2.4, 3, 0xffc61a);
  ch.solid.pyramid(px, 4.3, pz, 3.8, 1.6, 3.8, 0xe2383f);
  for (const sx of [-1.4, 1.4]) for (const sz of [-1.4, 1.4]) ch.solid.box(px + sx, 2.4, pz + sz, 0.16, 2, 0.16, 0x1c6dd0);
  patch(ch.solid, px + 1.5, px + 6.5, pz - 0.7, pz + 0.7, 5, 1, (x) => 2.5 * (1 - smooth(px + 1.5, px + 6.5, x)) + 0.15, 0x1c6dd0, 0x15539f);
  k.col.box(px + 2, pz, 8, 3, 2.6);
  for (const [dx, dz, c] of [[-6, 5, 0x2a9d8f], [-7, -5, 0xe2383f], [4, 8, 0xffc61a]] as const) {
    ch.solid.ball(px + dx, 0.1, pz + dz, 1.5, 1.3, c, 10, 6);
    k.col.circle(px + dx, pz + dz, 1.4, 1.3);
  }
  const clear = (x: number, z: number) => {
    const e = Math.hypot((x - 201) / 30, (z + 245) / 38), o = Math.hypot((x - 218) / 62, (z + 245) / 90);
    return e > 1 && Math.abs(o - 1) > 0.055 && Math.hypot(x - px, z - pz) > 15 && !(z > -252 && z < -240 && x > 220) && !(x > 195 && x < 207 && z > -218) && Math.hypot(x - 262, z + 150) > 6 && Math.hypot(x - 236, z + 196) > 6 && Math.hypot(x - 230, z + 230) > 8;
  };
  for (let i = 0; i < 120; i++) {
    const x = k.rng.range(174, 284), z = k.rng.range(-344, -136);
    if (clear(x, z)) k.rng.chance(0.24) ? palm(ch, k, x, z) : tree(ch, k, x, z, k.rng.range(0.9, 1.5));
  }
  for (let i = 0; i < 16; i++) {
    const x = k.rng.range(76, 164), z = k.rng.range(-190, -136);
    if (Math.hypot(x - 69, z + 180) > 9) tree(ch, k, x, z, k.rng.range(0.9, 1.4));
  }
  for (const z of [-262, -254, -236, -228]) bench(ch, k, 229.4, z, 'z');
  bench(ch, k, 190, -210, 'x');
  bench(ch, k, 211, -210, 'x');
  bin(ch, k, 229.4, -250.5);
  stall(ch, k, 236, -198.4, 0, 'KIOSK', 0xe2383f);
  table(ch, k, 242, -196, 0xe2383f);
  table(ch, k, 246, -199, 0xffc61a);
  bikeRack(ch, k, 262, -152.6);
}

export function bikeRack(ch: Chunk, k: Ctx, x: number, z: number) {
  ch.solid.box(x, 0.12, z, 6.4, 0.06, 1.8, 0x0a6ebd);
  bikes(ch, x, z, 6, 1);
  for (let i = 0; i < 7; i++) ch.fine.tube([x - 3 + i, 0.15, z - 0.75], [x - 3 + i, 0.75, z - 0.75], 0.03, 0xc0c7cb, 5);
  ch.fine.tube([x - 3, 0.75, z - 0.75], [x + 3, 0.75, z - 0.75], 0.03, 0xc0c7cb, 5);
  ch.solid.box(x + 3.6, 0.12, z, 0.12, 2.6, 0.12, 0x59636b);
  ch.sign('SEWA BASIKAL', x + 3.6, 2.4, z + 0.1, 2.4, 0.62, 0, true);
  k.col.box(x, z, 6.4, 1.6, 1.2);
}

/* ---------------------------------------------------------------- Saloma Link */
function saloma(b: Block, ch: Chunk, k: Build) {
  const cx = b.cx, cz = b.cz, z0 = b.z0 + 11, z1 = b.z1 - 11;
  ch.solid.flat(b.x0 + 11.5, z0, b.x1 - 11.5, z1, 0.14, GRASS);
  ch.water.flat(cx - 12, z0, cx + 12, z1, 0.18, 0x3b8fa8);
  for (const s of [-1, 1]) ch.solid.box(cx + s * 12.4, 0.1, cz, 0.8, 0.9, z1 - z0, 0xbdb7ab, { shade: 0.8 });
  k.col.box(cx, cz, 25.6, z1 - z0, 3);
  const deck = (x: number) => KERB + 5 * smooth(47, 17, Math.abs(x - cx));
  k.col.surface(cx - 47, cx + 47, cz - 3.2, cz + 3.2, (x) => deck(x));
  for (const s of [-1, 1]) k.col.box(cx, cz + s * 3.5, 94, 0.5, 6.4);
  patch(ch.solid, cx - 47, cx + 47, cz - 3.2, cz + 3.2, 30, 1, (x) => deck(x), 0xb9835a, 0xe8e4dc);
  // Diamond lattice shell, its own material so the LEDs can cycle at night.
  const g = new Geo();
  const N = 26, M = 8, pt = (i: number, j: number): [number, number, number] => {
    const x = cx - 46 + (92 * i) / N, a = (j / M) * Math.PI, e = 1 + 0.35 * Math.sin((i / N) * Math.PI);
    return [x, deck(x) - 0.3 + Math.sin(a) * 4.6 * e, cz - Math.cos(a) * 3.9 * e];
  };
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const c: RGB = (i + j) % 2 ? [1, 1, 1] : [0.72, 0.76, 0.8];
      if ((i + j) % 2) g.tube(pt(i, j), pt(i + 1, j + 1), 0.09, c, 3);
      else g.tube(pt(i, j + 1), pt(i + 1, j), 0.09, c, 3);
      if (j > 1 && j < 6 && (i + j) % 2) {
        const p = pt(i, j), q = pt(i + 1, j + 1), r = pt(i, j + 1);
        g.tri3(p, r, q, [0.55, 0.6, 0.66]);
        g.tri3(p, q, r, [0.55, 0.6, 0.66]);
      }
    }
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  k.root.add(new THREE.Mesh(g.build(), mat));
  const day = new THREE.Color(0xdfe8ee), led = new THREE.Color();
  k.anims.push((t, _d, n) => mat.color.copy(day).lerp(led.setHSL((t * 0.04) % 1, 0.9, 0.62), n));
  for (let i = 0; i < 26; i++) {
    const x = cx + (k.rng.chance(0.5) ? 1 : -1) * k.rng.range(16, 45), z = k.rng.range(z0 + 4, z1 - 4);
    if (Math.abs(z - cz) > 8) k.rng.chance(0.4) ? palm(ch, k, x, z) : tree(ch, k, x, z);
  }
  bench(ch, k, cx + 40, cz + 9, 'x');
  bench(ch, k, cx - 40, cz + 9, 'x');
}

/* ---------------------------------------------------------------- KL Tower */
const HILL = { x: -120, z: -60, r: 47, h: 10 };
export const hillH: HF = (x, z) => KERB + HILL.h * smooth(HILL.r, 13, Math.hypot(x - HILL.x, z - HILL.z));
function kltower(b: Block, ch: Chunk, k: Build) {
  const { x, z } = HILL;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS2);
  k.col.surface(x - 47, x + 47, z - 47, z + 47, hillH);
  const prof: [number, number][] = [];
  for (let r = HILL.r; r >= 12; r -= 3.5) prof.push([r, hillH(x + r, z)]);
  prof.push([0.01, HILL.h + KERB]);
  ch.solid.lathe(x, 0, z, prof, 0x5f9e47, { seg: 28, smooth: true, cap: false });
  ch.mark.disc(x, HILL.h + KERB + 0.03, z, 13, 20, PAVE);
  // Paths climbing from the north, south and east
  const lane = (dx: number, dz: number) => {
    for (let r = 12; r < 48; r += 3) {
      const p = (q: number, o: number): [number, number, number] => {
        const X = x + dx * q + dz * o, Z = z + dz * q - dx * o;
        return [X, hillH(X, Z) + 0.06, Z];
      };
      ch.mark.quad(p(r + 3, 2.2), p(r + 3, -2.2), p(r, -2.2), p(r, 2.2), PAVE2);
      ch.mark.quad(p(r + 3, -2.2), p(r + 3, 2.2), p(r, 2.2), p(r, -2.2), PAVE2);
    }
  };
  lane(0, 1);
  lane(0, -1);
  lane(1, 0);
  const y = HILL.h, W = 0xf1ede4;
  ch.solid.lathe(x, y, z, [[8, 0], [7.4, 2], [4.4, 11], [3.5, 40], [3.2, 72]], W, { seg: 16, smooth: true, cap: false });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ch.solid.tube([x + Math.sin(a) * 4.3, y + 11, z + Math.cos(a) * 4.3], [x + Math.sin(a) * 3.3, y + 72, z + Math.cos(a) * 3.3], 0.22, 0xd9d2c4);
  }
  ch.solid.lathe(x, y + 72, z, [[3.2, 0], [5.4, 3], [10.4, 9]], 0xe6dccb, { seg: 20, smooth: true, cap: false });
  ch.glass.lathe(x, y + 81, z, [[10.8, 0], [11.4, 3.2], [11, 6.4]], 0xc0909a, { seg: 20, uv: [7, 6], cap: false });
  ch.solid.lathe(x, y + 87.4, z, [[11.3, 0], [11.3, 0.8], [8, 3], [4.4, 5]], W, { seg: 20, cap: false });
  ch.glow.lathe(x, y + 80.6, z, [[10.9, 0], [10.9, 0.5]], 0xff9ab0, { seg: 20, cap: false });
  ch.solid.lathe(x, y + 92.4, z, [[2.9, 0], [2.4, 6], [1.2, 6.2], [1, 18]], W, { seg: 10 });
  for (let i = 0; i < 5; i++) ch.solid.cyl(x, y + 110.4 + i * 4, z, 0.55 - i * 0.08, 0.5 - i * 0.08, 4, i % 2 ? 0xffffff : 0xe2383f, 6);
  k.col.circle(x, z, 8.2);
  ch.sign('MENARA KL', x, y + 3.4, z + 12.4, 6, 1.5, 0, true);
  ch.solid.box(x - 2.8, y, z + 12.3, 0.2, 3, 0.2, 0x59636b);
  ch.solid.box(x + 2.8, y, z + 12.3, 0.2, 3, 0.2, 0x59636b);
  stall(ch, k, -113, -12.9, 0, 'KL TOWER JUMP', 0x0d3b9e, false);
  for (const s of [-1, 1]) {
    ch.solid.cyl(-113 + s * 2.2, 0.12, -12.4, 0.05, 0.04, 4.4, 0xc4ccd4, 10);
    ch.solid.quad2([-113 + s * 2.2 + 0.05, 1.4, -12.4], [-113 + s * 2.2 + 0.85, 1.7, -12.36], [-113 + s * 2.2 + 0.75, 4.2, -12.36], [-113 + s * 2.2 + 0.05, 4.45, -12.4], s > 0 ? 0xffc61a : 0xe2383f);
  }
  for (let i = 0; i < 80; i++) {
    const a = k.rng.range(0, TAU), r = k.rng.range(17, 46), dx = Math.sin(a) * r, dz = Math.cos(a) * r;
    if (Math.abs(dx) < 4.5 || (Math.abs(dz) < 4.5 && dx > 0)) continue;
    tree(ch, k, x + dx, z + dz, k.rng.range(0.9, 1.5), hillH(x + dx, z + dz) - 0.1);
  }
}

/* ---------------------------------------------------------------- Merdeka 118 */
function m118(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b, C = 0xa8d2dc;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, PAVE);
  const oct = (corner: number, mid: number): Pt[] => ring(8, (i) => (i % 2 ? corner : mid), x, z);
  const rings = [
    { y: 0.1, pts: oct(25, 17) }, { y: 40, pts: oct(18.5, 17.5) }, { y: 84, pts: oct(18.5, 13.5) },
    { y: 122, pts: oct(12.6, 14.4) }, { y: 152, pts: oct(13, 9.4) },
  ];
  // Alternate triangle splits give the tower its cut-gem facets.
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1];
    let u = 0;
    for (let j = 0; j < 8; j++) {
      const p = A.pts[j], q = A.pts[(j + 1) % 8], r = B.pts[(j + 1) % 8], s = B.pts[j], L = 12;
      const tint = mul(C, [1, 0.86, 1.08, 0.92][(i + j) % 4]);
      const uv: [number, number, number, number] = [u / L, A.y / L, (u + 12) / L, B.y / L];
      ch.glass.quad([p[0], A.y, p[1]], [q[0], A.y, q[1]], [r[0], B.y, r[1]], [s[0], B.y, s[1]], tint, uv);
      ch.solid.tube([p[0], A.y, p[1]], [s[0], B.y, s[1]], 0.28, 0xeef6f8, 3);
      u += 12;
    }
  }
  ch.solid.loft([{ y: 152, pts: oct(13, 9.4) }, { y: 160, pts: ring(8, () => 2, x + 3, z - 2) }], 0xd6ecf1);
  ch.solid.cyl(x + 3, 159, z - 2, 1.5, 0.08, 44, 0xf2f8fa, 6);
  ch.glow.cyl(x + 3, 202, z - 2, 0.3, 0.3, 1, 0xff3b30, 5);
  k.col.circle(x, z, 22);
  for (const s of [-1, 1]) {
    ch.glass.box(x + s * 34, KERB, z + 18, 22, 9, 40, 0xc3dde2, { uv: [12, 9], top: 0x8fbf6a, shade: 0.8 });
    k.col.box(x + s * 34, z + 18, 22, 40);
    planter(ch, k, x + s * 34, z - 14, 12, 2);
    planter(ch, k, x + s * 20, z - 38, 10, 1.6);
  }
  for (let i = 0; i < 12; i++) palm(ch, k, x - 44 + i * 8, z - 45.5, 0.9);
  for (const d of [-30, -22, 22, 30]) bench(ch, k, x + d, z - 28, 'x');
}

/* ---------------------------------------------------------------- TRX */
export const TRX_ROOF = { x0: 225, x1: 345, z0: 152, z1: 222, y: 6.12 };
function trx(b: Block, ch: Chunk, k: Build) {
  const R = TRX_ROOF, mx = (R.x0 + R.x1) / 2, mz = (R.z0 + R.z1) / 2;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, PAVE);
  // Exchange 106
  const tx = 368, tz = 172, sq = (r: number, c: number): Pt[] => [[tx - r + c, tz + r], [tx + r - c, tz + r], [tx + r, tz + r - c], [tx + r, tz - r + c], [tx + r - c, tz - r], [tx - r + c, tz - r], [tx - r, tz - r + c], [tx - r, tz + r - c]];
  ch.glass.loft([{ y: 0.1, pts: sq(13.5, 4) }, { y: 60, pts: sq(13.5, 4) }, { y: 116, pts: sq(12.6, 3.6) }], 0x9fbfd6, [12, 12]);
  for (let y = 20; y < 116; y += 24) ch.solid.loft([{ y, pts: sq(13.9, 4) }, { y: y + 0.9, pts: sq(13.9, 4) }], 0xe8eef2);
  ch.steel.loft([{ y: 116, pts: sq(12.6, 3.6) }, { y: 133, pts: sq(12.2, 3.4) }], 0xf4f8fb, [5, 17]);
  ch.glow.loft([{ y: 116, pts: sq(12.9, 3.6) }, { y: 117, pts: sq(12.9, 3.6) }], 0xbfe9ff);
  ch.glow.loft([{ y: 132.4, pts: sq(12.5, 3.4) }, { y: 133.4, pts: sq(12.5, 3.4) }], 0xbfe9ff);
  k.col.box(tx, tz, 28, 28);
  const side = (x: number, z: number, h: number, c: number) => {
    ch.glass.box(x, KERB, z, 17, h, 17, c, { uv: [12, 12], top: 0xaab4ba });
    ch.solid.box(x, h, z, 18, 1, 18, 0xe8eef2);
    k.col.box(x, z, 17, 17);
  };
  side(397, 206, 62, 0xb8cfc4);
  side(397, 146, 50, 0xd1c3a8);
  side(362, 216, 36, 0xa8b8c8);
  // Mall with a walkable rooftop park
  ch.glass.box(mx, KERB, mz, R.x1 - R.x0, R.y - KERB, R.z1 - R.z0, 0xcfe0e6, { uv: [14, 6], noTop: true, shade: 0.8 });
  ch.solid.flat(R.x0, R.z0, R.x1, R.z1, R.y, GRASS);
  k.col.box(mx, mz, R.x1 - R.x0, R.z1 - R.z0, R.y);
  k.col.surface(R.x0, R.x1, R.z0, R.z1, () => R.y, false);
  const w: HF = (x) => KERB + ((x - 200) / 25) * 6;
  const n: HF = (_x, z) => KERB + ((z - 132) / 20) * 6;
  k.col.surface(200, 225, 178, 196, w);
  k.col.surface(262, 282, 132, 152, n);
  patch(ch.solid, 200, 225, 178, 196, 5, 1, w, 0xe0d8c8, 0xc6bba7);
  patch(ch.solid, 262, 282, 132, 152, 1, 5, n, 0xe0d8c8, 0xc6bba7);
  const Y = R.y + 0.04;
  ch.mark.flat(R.x0, 180, R.x1 - 6, 194, Y, PAVE);
  ch.mark.flat(264, R.z0, 280, R.z1 - 6, Y, PAVE);
  ch.mark.disc(272, Y + 0.02, 187, 15, 20, 0xe9dcc2);
  const edge = (x: number, z: number, wd: number, dp: number) => {
    ch.solid.box(x, R.y, z, wd, 0.5, dp, 0xf0ece3);
    k.col.ledge(x, z, wd, dp, R.y + 0.5);
  };
  edge(mx, R.z1 - 0.3, R.x1 - R.x0, 0.6);
  edge(R.x1 - 0.3, mz, 0.6, R.z1 - R.z0);
  edge((R.x0 + 262) / 2, R.z0 + 0.3, 262 - R.x0, 0.6);
  edge((282 + R.x1) / 2, R.z0 + 0.3, R.x1 - 282, 0.6);
  edge(R.x0 + 0.3, 165, 0.6, 26);
  edge(R.x0 + 0.3, 209, 0.6, 26);
  for (const [x, z] of [[310, 187], [325, 187], [240, 187]]) {
    ch.glass.lathe(x, R.y, z, [[3.4, 0], [3, 1.6], [1.8, 2.6], [0.01, 3]], 0xbfe0ec, { seg: 12, smooth: true, uv: [4, 3] });
    k.col.circle(x, z, 3.4, R.y + 3);
  }
  for (let i = 0; i < 46; i++) {
    const x = k.rng.range(R.x0 + 4, R.x1 - 4), z = k.rng.range(R.z0 + 4, R.z1 - 4);
    if ((z > 176 && z < 198) || (x > 260 && x < 284)) continue;
    k.rng.chance(0.5) ? tree(ch, k, x, z, k.rng.range(0.6, 0.95), R.y - 0.05) : bush(ch, k, x, z, k.rng.range(0.8, 1.6), R.y);
  }
  ch.sign('THE EXCHANGE', 243, 4, R.z0 - 0.15, 14, 3.2, Math.PI);
  ch.sign('THE EXCHANGE', 285, 4, R.z1 + 0.15, 16, 3.4, 0);
  bikeRack(ch, k, 236, 138.6);
  for (let i = 0; i < 9; i++) palm(ch, k, 292 + i * 7, 141, 0.9);
}

/* ---------------------------------------------------------------- Bukit Bintang */
function pavilion(b: Block, ch: Chunk, k: Build) {
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0xcfc5b4);
  ch.glass.box(120, KERB, 40, 92, 20, 56, 0xd5dde0, { uv: [14, 10], top: 0xb8bec2, shade: 0.85 });
  ch.solid.box(120, 20, 40, 94, 1.2, 58, 0xf1ebe0);
  ch.glass.box(96, 21, 34, 34, 46, 30, 0xa9c7bd, { uv: [14, 14] });
  ch.flat.box(148, 21, 34, 26, 36, 30, 0xf0e0cc, { uv: [13, 13] });
  k.col.box(120, 40, 92, 56);
  // Entrance canopy and screens
  ch.solid.box(120, 7, 72, 34, 0.7, 9, 0x2b2b2b, { top: 0x444444 });
  for (const x of [105, 135]) {
    ch.solid.box(x, 0.1, 75, 0.7, 7, 0.7, 0xe8dcc6);
    k.col.box(x, 75, 0.8, 0.8);
  }
  ch.sign('PAVILION', 120, 9.4, 76.6, 20, 3.4);
  ch.sign('JOM LEPAK!', 88, 13, 68.3, 20, 9);
  ch.sign('JUALAN MURAH', 152, 13, 68.3, 20, 9);
  ch.sign('KL TIDAK TIDUR', 166.3, 12, 40, 26, 11, Math.PI / 2);
  // Crystal fountain: three tiered bowls
  const fx = 146, fz = 88;
  ch.solid.cyl(fx, 0.1, fz, 6.4, 6.4, 0.5, 0x8d99a1, 20);
  ch.water.disc(fx, 0.66, fz, 5.9, 20, 0x59c1dd);
  const bowl: [number, number, number][] = [[4, 1.2, 0x9ad1c4], [2.9, 3.2, 0xf0c5d5], [1.9, 5, 0xffe3a6]];
  ch.solid.cyl(fx, 0.5, fz, 0.6, 0.35, 5.2, 0xe5edf0, 8);
  for (const [r, y, c] of bowl) {
    ch.glow.lathe(fx, y, fz, [[0.4, 0], [r * 0.8, 0.45], [r, 1]], c, { seg: 18, smooth: true, cap: false });
    ch.water.disc(fx, y + 0.8, fz, r * 0.93, 18, 0x8fe0f2);
  }
  fountain(k, [{ x: fx, y: 6, z: fz, h: 2.4 }, ...ring(6, () => 4.9, fx, fz).map(([x, z]) => ({ x, y: 0.6, z, h: 1.8 }))], 18);
  k.col.circle(fx, fz, 6.5, 3);
  // Mamak: open-air shelter and tables
  const mx = 92, mz = 90;
  for (const sx of [-12, 0, 12]) for (const sz of [-6, 6]) {
    ch.solid.box(mx + sx, 0.1, mz + sz, 0.24, 3.8, 0.24, 0x59636b);
    k.col.circle(mx + sx, mz + sz, 0.2);
  }
  ch.solid.gable(mx, 3.9, mz, 27, 1.8, 15, 0xc8412f, 0xf4f1ea);
  for (let i = 0; i < 4; i++) table(ch, k, mx - 9 + i * 6, mz - 1.5, i % 2 ? 0xe2383f : 0x1c6dd0);
  for (let i = 0; i < 3; i++) table(ch, k, mx - 9 + i * 6, mz + 3, i % 2 ? 0x2a9d8f : 0xffc61a);
  ch.sign('RESTORAN MAMAK', mx, 4.7, mz + 7.7, 11, 1.7);
  ch.glow.box(mx, 3.75, mz, 20, 0.08, 0.2, 0xf4fbff);
  ch.lightPool(mx, mz, 13, 0xfff0d0);
  stall(ch, k, 100, 98.6, 0, 'TEH TARIK', 0xffc61a);
  // Steel counter for the teh tarik contest
  ch.solid.box(85, 0.12, 99.7, 2.5, 0.84, 0.62, 0x8a4b14, { top: 0x8a4b14 });
  ch.solid.box(85, 0.12, 99.7, 2.56, 0.1, 0.68, 0x2b2f33);
  ch.solid.box(85, 0.99, 99.7, 2.66, 0.05, 0.74, 0xd7dde2);
  ch.sign('TEH TARIK KAW', 85, 0.58, 100.02, 2.2, 0.55);
  k.col.box(85, 99.7, 2.7, 0.8, 1.1);
  for (let i = 0; i < 5; i++) planter(ch, k, 112 + i * 5, 103, 3.4, 1.2);
  for (const z of [80, 96, 104]) palm(ch, k, 162, z);
}

function bts(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, PAVE2);
  ch.flat.box(x, KERB, z, 84, 20, 76, 0xe7cdb2, { uv: [15, 15], top: 0xb8bec2, shade: 0.85 });
  ch.solid.box(x, 20, z, 86, 1.4, 78, 0xc8102e);
  ch.glass.box(x, KERB, z + 38.4, 26, 18, 2, 0xbfd8e2, { uv: [10, 9] });
  k.col.box(x, z, 84, 77);
  for (const s of [-1, 1]) {
    const tx = x + s * 21;
    ch.flat.box(tx, 21, z, 24, 62, 30, 0xf2ddc6, { uv: [12, 12] });
    ch.solid.box(tx, 21, z - 15.2, 5, 64, 0.8, 0xc8102e);
    ch.solid.box(tx, 21, z + 15.2, 5, 64, 0.8, 0xc8102e);
    ch.solid.box(tx, 83, z, 25, 1.4, 31, 0xc8102e);
    ch.solid.pyramid(tx, 84.4, z, 18, 11, 22, 0x5b8f86);
    ch.solid.cyl(tx, 94, z, 0.3, 0.06, 9, 0xf4f1ea, 5);
  }
  ch.sign('TIMES SQUARE', x, 23.5, z + 39.3, 34, 5);
  ch.sign('TIMES SQUARE', x, 23.5, z - 39.3, 34, 5, Math.PI);
  ch.sign('TIMES SQUARE', x + 43.3, 23.5, z, 34, 5, Math.PI / 2);
  ch.sign('BUDAK BANDAR', x + 42.2, 12, z - 16, 22, 9, Math.PI / 2);
  ch.sign('TEH TARIK KAW', x + 42.2, 12, z + 16, 22, 9, Math.PI / 2);
  ch.sign('MALAYSIA BOLEH', x - 26, 12, z - 38.2, 22, 9, Math.PI);
  for (let i = 0; i < 6; i++) planter(ch, k, x - 38 + i * 15, z - 44, 7, 1.4);
  for (let i = 0; i < 6; i++) planter(ch, k, x - 38 + i * 15, z + 44, 7, 1.4);
}

/* ---------------------------------------------------------------- Dataran Merdeka */
function dataran(b: Block, ch: Chunk, k: Build) {
  const BR = 0xb5623f, CR = 0xf0dfc0, CU = 0x9a6b3e;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, PAVE);
  // Mown stripes side by side, level with the paving so feet and skateboards stay above them.
  for (let i = 0; i < 10; i++) ch.mark.flat(-406 + i * 6, 15, -400 + i * 6, 90, 0.145, i % 2 ? 0x7fc458 : 0x74b84f);
  const x = -321, z = 60, len = 92, w = 13, f = x - w / 2;
  ch.solid.box(x, KERB, z, w, 11.6, len, BR, { shade: 0.85, top: 0x8f5a44 });
  ch.solid.box(x, 5.8, z, w + 0.5, 0.5, len + 0.5, CR);
  ch.solid.box(x, 11.7, z, w + 0.7, 0.9, len + 0.7, CR);
  for (let i = 0; i < 20; i++) {
    const zz = z - len / 2 + (i + 0.5) * (len / 20);
    if (Math.abs(zz - z) < 4) continue;
    for (const y of [0.4, 6.6]) {
      // Pointed horseshoe arch
      const h = y < 1 ? 4.6 : 4.2, q = 1.6;
      ch.solid.quad([f - 0.03, y, zz - q - 0.28], [f - 0.03, y, zz + q + 0.28], [f - 0.03, y + h - 1, zz + q + 0.28], [f - 0.03, y + h - 1, zz - q - 0.28], CR);
      ch.solid.tri3([f - 0.03, y + h - 1, zz - q - 0.28], [f - 0.03, y + h - 1, zz + q + 0.28], [f - 0.03, y + h + 0.45, zz], CR);
      ch.solid.quad([f - 0.07, y, zz - q], [f - 0.07, y, zz + q], [f - 0.07, y + h - 1.1, zz + q], [f - 0.07, y + h - 1.1, zz - q], 0x4a2c22);
      ch.solid.tri3([f - 0.07, y + h - 1.1, zz - q], [f - 0.07, y + h - 1.1, zz + q], [f - 0.07, y + h + 0.05, zz], 0x4a2c22);
    }
  }
  const onion = (px: number, py: number, pz: number, r: number, c: Col = CU) => {
    ch.solid.lathe(px, py, pz, [[r * 0.9, 0], [r * 1.08, r * 0.45], [r * 0.95, r * 0.95], [r * 0.5, r * 1.45], [r * 0.12, r * 1.8], [0.02, r * 2.4]], c, { seg: 12, smooth: true, cap: false });
  };
  // Clock tower
  const cx = f - 1;
  ch.solid.box(cx, KERB, z, 7, 21, 7, BR, { shade: 0.85 });
  for (const y of [5.8, 11.7, 16, 21]) ch.solid.box(cx, y, z, 7.6, 0.6, 7.6, CR);
  ch.solid.box(cx, 21.6, z, 5.6, 4, 5.6, BR);
  ch.solid.box(cx, 25.6, z, 6.2, 0.5, 6.2, CR);
  for (let i = 0; i < 4; i++)
    ch.at(cx, 0, z, (i * Math.PI) / 2, () => {
      ch.glow.at(0, 18.8, 3.56, 0, () => {
        const n = 14;
        const c = rgb(0xfff6df);
        const m = ch.glow.vert(0, 0, 0, 0, 0, 1, c);
        for (let j = 0; j <= n; j++) ch.glow.vert(Math.cos((j / n) * TAU) * 1.7, Math.sin((j / n) * TAU) * 1.7, 0, 0, 0, 1, c);
        for (let j = 0; j < n; j++) ch.glow.tri(m, m + 1 + j, m + 2 + j);
      });
      ch.solid.box(0, 18.8, 3.6, 0.14, 1.2, 0.03, 0x222222);
      ch.solid.box(0.35, 18.72, 3.6, 0.8, 0.14, 0.03, 0x222222);
      ch.solid.quad([-1, 22, 2.84], [1, 22, 2.84], [1, 24.6, 2.84], [-1, 24.6, 2.84], 0x4a2c22);
    });
  onion(cx, 26, z, 3.2);
  for (const s of [-1, 1]) {
    const tz = z + s * 16;
    ch.solid.cyl(f - 0.6, KERB, tz, 2.6, 2.4, 16, BR, 10);
    for (const y of [5.8, 11.7, 15.6]) ch.solid.cyl(f - 0.6, y, tz, 2.9, 2.9, 0.5, CR, 10);
    onion(f - 0.6, 16.2, tz, 2.5);
    k.col.circle(f - 0.6, tz, 2.7, 21);
    onion(x, 12.6, z + s * 44, 2.2);
  }
  k.col.box(x, z, w, len, 12.8);
  k.col.box(cx, z, 7, 7, 32);
  // Flagpole and flag
  const px = -388, pz = 98, H = 40;
  ch.solid.cyl(px, 0.1, pz, 3.4, 3, 0.8, 0xe9e4d8, 12);
  ch.solid.cyl(px, 0.8, pz, 0.38, 0.16, H, 0xf2f4f5, 8);
  ch.solid.ball(px, H + 1, pz, 0.5, 0.5, 0xffc61a, 8, 5);
  k.col.circle(px, pz, 3.2, 1.2);
  const fg = new THREE.PlaneGeometry(12, 6, 12, 3);
  const flag = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: flagTexture(), side: THREE.DoubleSide }));
  flag.position.set(px + 6.2, H - 2.6, pz);
  k.root.add(flag);
  const P = fg.attributes.position;
  k.anims.push((t) => {
    for (let i = 0; i < P.count; i++) {
      const u = (P.getX(i) + 6) / 12;
      P.setZ(i, Math.sin(u * 7 - t * 4) * 0.7 * u);
    }
    P.needsUpdate = true;
  });
  for (let i = 0; i < 8; i++) palm(ch, k, -340, 18 + i * 11.5, 1);
  for (let i = 0; i < 4; i++) bench(ch, k, -400 + i * 14, 94, 'x');
  bikeRack(ch, k, -352, 97.4);
  bin(ch, k, -343, 95);
}

/* ---------------------------------------------------------------- Masjid Jamek */
function jamek(b: Block, ch: Chunk, k: Build) {
  const BR = 0xc06a48, W = 0xfaf6ee, x = -232, z = 46;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS);
  // River of Life
  ch.water.flat(-289, 84, -191, 100, 0.2, 0x2d8fe0);
  ch.water.flat(-286, 11, -270, 84, 0.2, 0x2d8fe0);
  k.col.box(-240, 92, 98, 16.6, 3);
  k.col.box(-278, 47.5, 16.6, 73, 3);
  const wall = (cx: number, cz: number, w: number, d: number) => ch.solid.box(cx, 0.1, cz, w, 0.6, d, 0xd8d0c0);
  wall(-230, 83.6, 78, 0.6);
  wall(-240, 100.4, 98, 0.6);
  wall(-269.6, 47, 0.6, 73);
  wall(-286.4, 47, 0.6, 73);
  fountain(k, Array.from({ length: 7 }, (_, i) => ({ x: -258 + i * 9, y: 0.2, z: 92, h: 2.4 })), 14, 0xe8f7ff);
  ch.mark.flat(-262, 14, -194, 78, 0.16, 0xe9dfca);
  // Banded prayer hall
  const band = (cx: number, cz: number, w: number, d: number, h: number) => {
    for (let y = 0; y < h; y += 1) ch.solid.box(cx, KERB + y, cz, w, 1, d, Math.round(y) % 2 ? W : BR, { noTop: y < h - 1, top: W });
    ch.solid.box(cx, KERB + h, cz, w + 0.6, 0.5, d + 0.6, W);
    k.col.box(cx, cz, w, d, KERB + h + 0.5);
  };
  const arches = (cx: number, cz: number, len: number, n: number, rot: number, h: number) =>
    ch.at(cx, KERB, cz, rot, () => {
      for (let i = 0; i < n; i++) {
        const u = -len / 2 + ((i + 0.5) * len) / n, q = (len / n) * 0.33;
        ch.solid.quad([u - q, 0.1, 0.03], [u + q, 0.1, 0.03], [u + q, h * 0.6, 0.03], [u - q, h * 0.6, 0.03], 0x5a3324);
        ch.solid.tri3([u - q * 1.12, h * 0.6, 0.03], [u + q * 1.12, h * 0.6, 0.03], [u, h * 0.84, 0.03], 0x5a3324);
      }
    });
  band(x, z - 4, 30, 15, 7);
  arches(x, z + 3.5, 30, 7, 0, 7);
  arches(x, z - 11.5, 30, 7, Math.PI, 7);
  const dome = (dx: number, dz: number, r: number, y: number) => {
    ch.solid.cyl(x + dx, y, z + dz, r, r, 1.2, W, 14);
    ch.solid.lathe(x + dx, y + 1.2, z + dz, [[r * 0.98, 0], [r * 1.05, r * 0.4], [r * 0.85, r * 0.9], [r * 0.4, r * 1.25], [r * 0.08, r * 1.45], [0.02, r * 1.9]], W, { seg: 14, smooth: true, cap: false });
    k.col.circle(x + dx, z + dz, r, y + 1 + r * 1.3);
  };
  dome(0, -4, 4.6, 7.6);
  dome(-10, -4, 3.1, 7.6);
  dome(10, -4, 3.1, 7.6);
  for (const s of [-1, 1]) {
    band(x + s * 19, z + 8, 6, 14, 4);
    arches(x + s * 22.02, z + 8, 14, 4, (s * Math.PI) / 2, 4);
    arches(x + s * 15.98, z + 8, 14, 4, (-s * Math.PI) / 2, 4);
    const mx = x + s * 19, mz = z + 18;
    for (let i = 0; i < 9; i++) ch.solid.cyl(mx, KERB + i * 2, mz, 1.5 - i * 0.03, 1.5 - (i + 1) * 0.03, 2, i % 2 ? W : BR, 8, { cap: false });
    ch.solid.cyl(mx, 18, mz, 2, 2, 0.5, W, 8);
    for (let i = 0; i < 6; i++) ch.solid.box(mx + Math.sin((i / 6) * TAU) * 1.2, 18.5, mz + Math.cos((i / 6) * TAU) * 1.2, 0.25, 2, 0.25, W);
    ch.solid.cyl(mx, 20.5, mz, 1.7, 1.7, 0.4, W, 8);
    ch.solid.lathe(mx, 20.9, mz, [[1.4, 0], [1.5, 0.6], [1, 1.5], [0.3, 2.1], [0.02, 3]], W, { seg: 10, smooth: true, cap: false });
    k.col.circle(mx, mz, 1.7, 23);
  }
  for (let i = 0; i < 7; i++) palm(ch, k, -262 + i * 11, 74, 1);
  for (const px of [-262, -200]) for (const pz of [18, 30]) palm(ch, k, px, pz, 1.1);
}

/* ---------------------------------------------------------------- Market streets */
function gate(ch: Chunk, k: Ctx, x: number, z: number, rot: number, span: number, sign: string, roof: number) {
  ch.at(x, 0, z, rot, () => {
    for (const s of [-1, 1]) {
      ch.solid.box((s * span) / 2, 0.1, 0, 0.9, 7, 0.9, 0xb3261e);
      ch.solid.box((s * span) / 2, 0.1, 0, 1.3, 0.8, 1.3, 0xe0d8c8);
    }
    ch.solid.box(0, 6.2, 0, span + 1.4, 1, 0.7, 0xb3261e);
    ch.solid.gable(0, 8.3, 0, span + 4, 1.6, 3.2, roof, 0xffc61a);
    for (const s of [-1, 1]) ch.solid.pyramid((s * (span + 3.4)) / 2, 8.4, 0, 1.4, 2, 3, roof);
  });
  ch.sign(sign, x + Math.sin(rot) * 0.5, 7.5, z + Math.cos(rot) * 0.5, span * 0.8, 1.7, rot);
  ch.sign(sign, x - Math.sin(rot) * 0.5, 7.5, z - Math.cos(rot) * 0.5, span * 0.8, 1.7, rot + Math.PI);
  const c = Math.cos(rot), s = Math.sin(rot);
  for (const q of [-1, 1]) k.col.box(x + (q * span * c) / 2, z - (q * span * s) / 2, 1.2, 1.2, 8);
}

function petaling(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0xa9a196);
  ch.mark.flat(x - 7, z - 49, x + 7, z + 49, 0.16, 0xc9b9a0);
  shopRow(ch, k, x - 14, z, Math.PI / 2, 92);
  shopRow(ch, k, x + 14, z, -Math.PI / 2, 92);
  shopRow(ch, k, x - 42, z, -Math.PI / 2, 92);
  shopRow(ch, k, x + 42, z, Math.PI / 2, 92);
  // Green covered walkway
  for (let i = 0; i < 14; i++) {
    const z0 = z - 42 + i * 6, z1 = z0 + 5.4;
    for (const s of [-1, 1]) {
      ch.solid.quad2([x + s * 5.4, 8.4, s > 0 ? z1 : z0], [x + s * 5.4, 8.4, s > 0 ? z0 : z1], [x, 10.6, s > 0 ? z0 : z1], [x, 10.6, s > 0 ? z1 : z0], i % 2 ? 0x2f9e63 : 0x38b06f);
      ch.solid.tube([x + s * 5.4, 0.1, z0], [x + s * 5.4, 8.4, z0], 0.1, 0x1f6b43);
    }
    ch.solid.tube([x - 5.4, 8.4, z0], [x + 5.4, 8.4, z0], 0.08, 0x1f6b43);
    if (i % 2 === 0) lanterns(ch, [x - 5.2, 7.8, z0 + 2.7], [x + 5.2, 7.8, z0 + 2.7], 4);
  }
  gate(ch, k, x, z - 47.5, Math.PI, 13, 'PETALING STREET', 0x2f7d4f);
  gate(ch, k, x, z + 47.5, 0, 13, 'PETALING STREET', 0x2f7d4f);
  const goods = ['AIR MATA KUCING', 'KEDAI KASUT', 'GAJET', 'SATAY', 'KEDAI KAIN', 'DURIAN'];
  const aw = [0xe2383f, 0x1c6dd0, 0xffc61a, 0x2a9d8f];
  for (let i = 0; i < 7; i++) {
    const zz = z - 36 + i * 12;
    if (Math.abs(zz - 204) > 5) stall(ch, k, x - 5.6, zz, Math.PI / 2, k.rng.pick(goods), aw[i % 4]);
    if (Math.abs(zz + 2 - 178) > 6) stall(ch, k, x + 5.6, zz + 4, -Math.PI / 2, k.rng.pick(goods), aw[(i + 2) % 4]);
  }
  stall(ch, k, x + 5.6, 178, -Math.PI / 2, 'AIR MATA KUCING', 0xffc61a);
  ch.sign('KEDAI BUNDLE', x - 6.6, 3.2, 204, 5, 1.2, Math.PI / 2);
  clothesRack(ch, k, x - 5.4, 201.4);
  clothesRack(ch, k, x - 5.4, 206.6);
}

export function clothesRack(ch: Chunk, k: Ctx, x: number, z: number) {
  ch.solid.tube([x, 0.1, z - 0.9], [x, 1.7, z - 0.9], 0.03, 0xc0c7cb);
  ch.solid.tube([x, 0.1, z + 0.9], [x, 1.7, z + 0.9], 0.03, 0xc0c7cb);
  ch.solid.tube([x, 1.7, z - 0.9], [x, 1.7, z + 0.9], 0.03, 0xc0c7cb);
  const c = [0xe2383f, 0xffc61a, 0x1c6dd0, 0x2a9d8f, 0xf4f1ea, 0x7209b7, 0xff7f11];
  for (let i = 0; i < 7; i++) ch.solid.box(x, 0.85, z - 0.75 + i * 0.25, 0.55, 0.8, 0.1, c[i]);
  k.col.box(x, z, 0.6, 1.9, 1.8);
}

function alor(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0x9d978e);
  ch.mark.flat(x - 49, z - 7, x + 49, z + 7, 0.16, 0x6d7074);
  shopRow(ch, k, x, z - 14, 0, 92, 14, 4);
  shopRow(ch, k, x, z + 14, Math.PI, 92, 14, 4);
  shopRow(ch, k, x, z - 42, Math.PI, 98);
  shopRow(ch, k, x, z + 42, 0, 98);
  gate(ch, k, x - 47.5, z, -Math.PI / 2, 13, 'JALAN ALOR', 0xb3261e);
  gate(ch, k, x + 47.5, z, Math.PI / 2, 13, 'JALAN ALOR', 0xb3261e);
  const f = ['SATAY', 'IKAN BAKAR', 'KEPAK AYAM', 'DURIAN', 'NASI KANDAR', 'TOMYAM KAMPUNG'];
  const aw = [0xe2383f, 0xff7f11, 0xffc61a, 0x2a9d8f];
  for (let i = 0; i < 8; i++) {
    const xx = x - 38 + i * 10.8;
    stall(ch, k, xx, z - 5.2, 0, f[i % 6], aw[i % 4]);
    if (Math.abs(xx - 6) > 5) stall(ch, k, xx, z + 5.6, Math.PI, f[(i + 3) % 6], aw[(i + 1) % 4]);
    if (i < 7) table(ch, k, xx + 5.4, z - 3.6, i % 2 ? 0xe2383f : 0x1c6dd0);
    if (i < 7 && i % 2) table(ch, k, xx + 5.4, z + 4.4, 0xffc61a);
    lanterns(ch, [xx + 3, 6.4, z - 7], [xx + 3, 6.4, z + 7], 5);
  }
  stall(ch, k, 6, z + 5.6, Math.PI, 'SATAY', 0xe2383f);
}

function pasarseni(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b, B = 0x4d9fd6, W = 0xfbf8f1;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, PAVE);
  ch.solid.box(x, KERB, z, 72, 10, 36, B, { shade: 0.88, top: 0xcbd3d8 });
  ch.solid.box(x, 10.1, z, 73, 0.7, 37, W);
  ch.glass.box(x, 10.8, z, 60, 2.6, 14, 0xcfe4ec, { uv: [8, 3] });
  k.col.box(x, z, 72, 36, 13);
  for (const s of [-1, 1]) {
    const zf = z + s * 18.05;
    for (let i = 0; i < 14; i++) {
      const u = x - 33 + i * 5.08;
      ch.solid.box(u, KERB, zf, 0.6, 10.4, 0.5, W);
      if (i < 13) ch.glow.quad(...(s > 0 ? face(u + 0.8, u + 4.3, 5.4, 8.6, zf + 0.04) : face(u + 4.3, u + 0.8, 5.4, 8.6, zf - 0.04)), 0xbcd9e6);
      if (i < 13) ch.solid.quad(...(s > 0 ? face(u + 0.8, u + 4.3, 0.3, 3.6, zf + 0.04) : face(u + 4.3, u + 0.8, 0.3, 3.6, zf - 0.04)), 0x23485e);
    }
    // Stepped Art Deco parapet
    ch.solid.box(x, KERB, zf + s * 0.5, 15, 13, 1.6, B);
    ch.solid.box(x, 13, zf + s * 0.5, 9, 2.2, 1.6, B);
    ch.solid.box(x, 13, zf + s * 0.5, 15.6, 0.5, 2, W);
    ch.solid.box(x, 15.2, zf + s * 0.5, 9.6, 0.5, 2, W);
    ch.solid.quad(...(s > 0 ? face(x - 3, x + 3, 0.2, 4.6, zf + 1.34) : face(x + 3, x - 3, 0.2, 4.6, zf - 1.34)), 0x23485e);
    ch.sign(s > 0 ? 'CENTRAL MARKET' : 'PASAR SENI', x, 8.6, zf + s * 1.36, 13, 3, s > 0 ? 0 : Math.PI);
  }
  // Kasturi Walk with its wau kite
  for (let i = 0; i < 7; i++) {
    const zz = z - 30 + i * 10;
    for (const s of [0, 1]) ch.solid.tube([x + 39 + s * 8, 0.1, zz], [x + 39 + s * 8, 6, zz], 0.1, 0x7a4b2a);
    if (i < 6) ch.solid.quad2([x + 38.4, 6, zz + 9.6], [x + 47.6, 6, zz + 9.6], [x + 47.6, 7, zz], [x + 38.4, 7, zz], i % 2 ? 0xe9a03b : 0xd9552c);
  }
  // Giant moon kites over both entrances, and craft stalls between the posts
  k.root.add(waus([
    { x: x + 43, y: 8.2, z: z - 34.4, rot: Math.PI, lean: 0.12, h: 8.4 }, { x: x + 43, y: 8.2, z: z + 34.4, rot: 0, lean: 0.12, h: 8.4 },
    { x: x + 39.6, y: 2.45, z: 176.2, rot: Math.PI / 2, h: 1.3 }, { x: x + 39.6, y: 2.45, z: 177.6, rot: Math.PI / 2, h: 1.1 }, { x: x + 46.6, y: 2.45, z: 182.6, rot: -Math.PI / 2, h: 1.3 }, { x: x + 46.6, y: 2.45, z: 181.2, rot: -Math.PI / 2, h: 1.1 },
  ]));
  ch.sign('KASTURI WALK', x + 43, 4.7, z - 31.2, 5.4, 1.15, Math.PI, true);
  ch.sign('KASTURI WALK', x + 43, 4.7, z + 31.2, 5.4, 1.15, 0, true);
  for (const s of [-1, 1]) ch.solid.box(x + 43, 5.3, z + s * 31.25, 8.2, 0.16, 0.16, 0x7a4b2a);
  craftStall(ch, k, -314.2, 188, -Math.PI / 2, 'KRAF TANGAN', 0x7048e8, ['labu', 'gasing', 'kompang', 'gasing', 'raga']);
  craftStall(ch, k, -319.6, 170, Math.PI / 2, 'KEDAI WAU', 0xc2185b, ['gasing', 'raga', 'gasing']);
  craftStall(ch, k, -319.6, 184, Math.PI / 2, 'LABU SAYONG', 0x2f3b45, ['labu', 'labu', 'labu']);
  craftStall(ch, k, -319.6, 196, Math.PI / 2, 'KRAF TANGAN', 0xe9a03b, ['congkak', 'raga', 'labu']);
  craftStall(ch, k, -314.2, 176, -Math.PI / 2, 'KEDAI KAIN', 0x2a9d8f, ['kompang', 'congkak', 'gasing']);
  craftStall(ch, k, -314.2, 200, -Math.PI / 2, 'KEDAI WAU', 0xe2383f, ['raga', 'gasing', 'kompang']);
  studio(ch, k, -384, 208);
  stall(ch, k, -340, 216.6, 0, 'CENDOL', 0x2a9d8f);
  table(ch, k, -334, 216, 0x2a9d8f);
  table(ch, k, -346, 216, 0xffc61a);
  for (let i = 0; i < 6; i++) palm(ch, k, x - 44 + i * 9, z + 40);
  for (let i = 0; i < 5; i++) planter(ch, k, x - 30 + i * 13, z - 34, 6, 1.5);
}
type Q = [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
const face = (a: number, b: number, y0: number, y1: number, z: number): Q => [[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]];

/* ---------------------------------------------------------------- Kampung Baru */
function kampung(b: Block, ch: Chunk, k: Build) {
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS);
  ch.mark.flat(b.cx - 3, b.z0 + 11, b.cx + 3, b.z1 - 11, 0.16, 0xc9ab7c);
  ch.mark.flat(b.x0 + 11, b.cz - 3, b.x1 - 11, b.cz + 3, 0.16, 0xc9ab7c);
  const wood = [0x9c6b3f, 0x7f9f6b, 0x5f93a8, 0xd9b26f, 0xb5745a];
  const house = (x: number, z: number, rot: number) => {
    const c = k.rng.pick(wood);
    ch.at(x, 0.12, z, rot, () => {
      const g = ch.solid;
      for (const sx of [-4.4, -1.5, 1.5, 4.4]) for (const sz of [-3, 0, 3]) g.box(sx, 0, sz, 0.35, 1.3, 0.35, 0xd8d0c0);
      g.box(0, 1.3, 0, 10, 0.25, 7.4, 0x6b4a2e);
      g.box(0, 1.55, -0.8, 9.4, 3, 5.4, c, { shade: 0.88 });
      for (const wx of [-3.1, 0, 3.1]) {
        g.box(wx, 2.1, 1.94, 1.5, 1.7, 0.08, wx ? 0xf5efe0 : 0x5a3a24);
        if (wx) g.box(wx, 2.25, 1.98, 1.1, 1.4, 0.08, 0x3f5866);
      }
      for (const sx of [-4.4, 4.4]) g.box(sx, 1.55, 3.3, 0.2, 2.6, 0.2, 0xf5efe0);
      for (let i = 0; i < 12; i++) if (Math.abs(i - 5.5) > 1) g.box(-4.3 + i * 0.78, 1.55, 3.4, 0.1, 0.8, 0.1, 0xf5efe0);
      g.gable(0, 4.5, 0.2, 11.4, 3.4, 9, 0x9a4a31, 0xf0e3c4);
      for (let i = 0; i < 4; i++) g.box(0, i * 0.33, 5.2 - i * 0.4, 1.8, 0.33, 0.5, 0xd8d0c0);
    });
    const s = Math.abs(Math.sin(rot)) > 0.7;
    k.col.box(x, z, s ? 7.4 : 10, s ? 10 : 7.4);
  };
  for (const [dx, dz, r] of [[-34, -32, 0], [-15, -32, 0], [16, -32, 0], [36, -32, 0], [-36, -13, Math.PI / 2], [36, -12, -Math.PI / 2], [-34, 14, Math.PI], [16, 13, Math.PI], [35, 14, Math.PI], [35, 34, 0]] as const)
    house(b.cx + dx, b.cz + dz, r);
  stall(ch, k, -132, -260.6, 0, 'NASI LEMAK', 0x2d6a4f);
  table(ch, k, -138, -262, 0x2d6a4f);
  table(ch, k, -143, -259, 0xffc61a);
  table(ch, k, -126.5, -264, 0xe2383f);
  for (let i = 0; i < 26; i++) {
    const x = b.cx + k.rng.range(-46, 46), z = b.cz + k.rng.range(-46, 46);
    if (Math.abs(x - b.cx) < 5 || Math.abs(z - b.cz) < 5 || k.col.inside(x, 1, z, 2.6) || Math.hypot(x + 132, z + 260) < 13) continue;
    // Trees that would stand on the court move to its edge
    const X = x < -145.5 && z > -276.5 && z < -253 ? -166.6 : x;
    k.rng.chance(0.7) ? palm(ch, k, X, z, 1.1) : tree(ch, k, X, z);
  }
  court(ch, k, -155, -269);
}

/** Sepak takraw court with its net, and a worn circle beside it for sepak raga. */
function court(ch: Chunk, k: Build, x: number, z: number) {
  const L = 6.7, W = 3.05, w = 0.05, line = 0xfbfaf5;
  ch.mark.flat(x - L - 1.2, z - W - 0.9, x + L + 1.2, z + W + 0.9, 0.17, 0x2f7d5b);
  ch.mark.flat(x - L, z - W, x + L, z + W, 0.176, 0xc4553b);
  for (const s of [-1, 1]) {
    ch.mark.flat(x - L, z + s * W - w, x + L, z + s * W + w, 0.182, line);
    ch.mark.flat(x + s * L - w, z - W, x + s * L + w, z + W, 0.182, line);
    ch.mark.disc(x + s * 4.25, 0.182, z, 0.32, 28, line);
    ch.mark.disc(x + s * 4.25, 0.186, z, 0.24, 28, 0xc4553b);
    ch.solid.cyl(x, 0.12, z + s * (W + 0.3), 0.05, 0.045, 1.62, 0xc4ccd4, 12);
    ch.solid.cyl(x, 0.12, z + s * (W + 0.3), 0.2, 0.2, 0.08, 0x2b2f33, 16);
    k.col.circle(x, z + s * (W + 0.3), 0.16);
  }
  ch.mark.flat(x - w, z - W, x + w, z + W, 0.182, line);
  // Net: bands top and bottom, cords between
  ch.solid.box(x, 1.58, z, 0.035, 0.08, W * 2 + 0.6, 0xffffff);
  ch.solid.box(x, 0.9, z, 0.03, 0.04, W * 2 + 0.6, 0xffffff);
  for (let i = 0; i <= 44; i++) ch.fine.box(x, 0.92, z - W - 0.25 + i * 0.15, 0.012, 0.68, 0.012, 0xe9edf0);
  for (let i = 1; i < 5; i++) ch.fine.box(x, 0.9 + i * 0.14, z, 0.012, 0.012, W * 2 + 0.6, 0xe9edf0);
  ch.mark.disc(x, 0.17, z + 9, 4.5, 48, 0xc9ab7c);
  ch.mark.disc(x, 0.176, z + 9, 3.72, 48, line);
  ch.mark.disc(x, 0.182, z + 9, 3.64, 48, 0xd8bd8e);
  ch.sign('GELANGGANG RAGA', x - 8.6, 2.5, z + 4.6, 4.6, 1.05, Math.PI / 2, true);
  for (const s of [-1, 1]) ch.solid.cyl(x - 8.6, 0.12, z + 4.6 + s * 2.1, 0.06, 0.06, 2.9, 0x59636b, 10);
  bench(ch, k, x + 9.4, z - 1, 'z');
}

/* ---------------------------------------------------------------- Parks and stadium */
function tasik(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, GRASS);
  lake(ch, k, x, z, 24, 16);
  pathRing(ch, x, z, 28, 20, 4, PAVE);
  fountain(k, [{ x: x - 6, y: 0.2, z, h: 5 }, { x: x + 8, y: 0.2, z: z + 3, h: 4 }], 24);
  const gx = x + 36, gz = z - 32;
  ch.solid.cyl(gx, 0.1, gz, 4.4, 4.4, 0.35, 0xe0d8c8, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    ch.solid.box(gx + Math.sin(a) * 3.6, 0.4, gz + Math.cos(a) * 3.6, 0.22, 3, 0.22, 0xf5efe0);
  }
  ch.solid.cyl(gx, 3.4, gz, 5, 0.1, 2.6, 0x9a4a31, 6);
  for (let i = 0; i < 70; i++) {
    const X = x + k.rng.range(-46, 46), Z = z + k.rng.range(-46, 46), e = Math.hypot((X - x) / 34, (Z - z) / 26);
    if (e < 1 || Math.hypot(X - gx, Z - gz) < 7) continue;
    k.rng.chance(0.25) ? palm(ch, k, X, Z) : tree(ch, k, X, Z, k.rng.range(0.9, 1.6));
  }
  bench(ch, k, x, z + 25.5, 'x');
  bench(ch, k, x + 12, z - 25.5, 'x');
  // Ticket hut and jetty with the swan boats
  stall(ch, k, -371.4, 282.6, Math.PI, 'PERAHU ANGSA', 0x3a9bdc, false);
  for (let i = 0; i < 14; i++) ch.solid.box(-366, 0.3, 281.9 + i * 0.42, 1.7, 0.07, 0.38, i % 3 ? 0xa87a4c : 0x9a6c40);
  for (const s of [-1, 1]) {
    ch.solid.box(-366 + s * 0.7, 0.18, 284.6, 0.12, 0.12, 5.8, 0x6e4a2a);
    for (const zz of [284.2, 287.4]) {
      ch.solid.cyl(-366 + s * 0.88, -0.2, zz, 0.09, 0.09, 1.25, 0x6e4a2a, 12);
      ch.solid.cyl(-366 + s * 0.88, 1.02, zz, 0.1, 0.1, 0.06, 0xf5efe0, 12);
    }
  }
  const moored = new THREE.Group();
  moored.name = 'moored';
  moored.userData.at = [[-368.5, 286.4, 0.15], [-363.4, 286.6, -0.2], [-371.5, 288.3, 0.5]];
  k.root.add(moored);
}

function stadium(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b, n = 40;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, PAVE2);
  ch.mark.disc(x, 0.16, z, 31, 36, 0xc4664a, 0, 35);
  ch.mark.disc(x, 0.18, z, 25, 36, 0x74b84f, 0, 29);
  ch.mark.flat(x - 0.15, z - 24, x + 0.15, z + 24, 0.2, 0xffffff);
  const p = (i: number, rx: number, rz: number, y: number): [number, number, number] => [x + Math.sin((i / n) * TAU) * rx, y, z + Math.cos((i / n) * TAU) * rz];
  const seats = [0x1c6dd0, 0xf4f1ea, 0xffc61a, 0xe2383f];
  for (let i = 0; i < n; i++) {
    const m = (i + 0.5) / n;
    if (Math.abs(m) < 0.03 || Math.abs(m - 1) < 0.03 || Math.abs(m - 0.5) < 0.03) continue;
    for (let s = 0; s < 4; s++) {
      const r0 = s * 3, r1 = r0 + 3, y = 0.8 + s * 1.7;
      ch.solid.quad(p(i, 32 + r1, 36 + r1 * 0.8, y), p(i + 1, 32 + r1, 36 + r1 * 0.8, y), p(i + 1, 32 + r0, 36 + r0 * 0.8, y), p(i, 32 + r0, 36 + r0 * 0.8, y), seats[(i >> 2) % 4]);
      ch.solid.quad(p(i + 1, 32 + r0, 36 + r0 * 0.8, y - 1.7), p(i, 32 + r0, 36 + r0 * 0.8, y - 1.7), p(i, 32 + r0, 36 + r0 * 0.8, y), p(i + 1, 32 + r0, 36 + r0 * 0.8, y), 0xd8d0c0);
    }
    ch.solid.quad(p(i, 44, 45.6, 0), p(i + 1, 44, 45.6, 0), p(i + 1, 44, 45.6, 7), p(i, 44, 45.6, 7), 0xf0e6d2);
    const c = p(i + 0.5, 38, 40.8, 0);
    k.col.circle(c[0], c[2], 5.8);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const fx = x + sx * 45, fz = z + sz * 45;
    ch.solid.cyl(fx, 0.1, fz, 0.4, 0.25, 20, 0xb8c0c4, 6);
    ch.solid.box(fx, 19, fz, 4, 2.6, 0.5, 0x59636b, { rot: Math.atan2(-sx, -sz) });
    ch.glow.box(fx - sx * 0.3, 19.3, fz - sz * 0.3, 3.5, 2, 0.4, 0xfdfbe8, { rot: Math.atan2(-sx, -sz) });
    k.col.circle(fx, fz, 0.5);
  }
  ch.sign('STADIUM MERDEKA', x, 5, z - 46.4, 12, 3, Math.PI);
}

/* ---------------------------------------------------------------- Skatepark */
export const PARK = { x0: -49, x1: 49, z0: -229, z1: -131 };
function skate(b: Block, ch: Chunk, k: Build) {
  const { cx: x, cz: z } = b, C = 0xd9dcdd, S = 0xb4babd, Y = 0xffc61a;
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0xb1b0ab);
  // Poured slabs: every few bays a darker pour, and saw-cut joints between them
  const X0 = b.x0 + 11.5, Z0 = b.z0 + 11.5, bay = (b.x1 - b.x0 - 23) / 16;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if ((i * 7 + j * 5 + ((i * j) % 3)) % 4 === 0) ch.mark.flat(X0 + i * bay, Z0 + j * bay, X0 + (i + 1) * bay, Z0 + (j + 1) * bay, 0.143, (i + j) % 3 ? 0xa3a29d : 0xbdbbb4);
  for (let i = 1; i < 16; i++) {
    ch.mark.flat(X0 + i * bay - 0.03, Z0, X0 + i * bay + 0.03, b.z1 - 11.5, 0.146, 0x85847f);
    ch.mark.flat(X0, Z0 + i * bay - 0.03, b.x1 - 11.5, Z0 + i * bay + 0.03, 0.146, 0x85847f);
  }
  // Mural shapes on the concrete
  const mural = [0xe2383f, 0x1c6dd0, 0x2a9d8f, 0xffc61a, 0xff7f11];
  for (let i = 0; i < 14; i++) {
    const mx = x + k.rng.range(-38, 38), mz = z + k.rng.range(-34, 34), r = k.rng.range(2.5, 6);
    ch.mark.disc(mx, 0.15 + i * 0.002, mz, r, k.rng.pick([3, 4, 5, 20]), mural[i % 5], k.rng.range(0, 6));
  }
  const add = (x0: number, x1: number, z0: number, z1: number, nx: number, nz: number, h: HF, col: Col = C) => {
    k.col.surface(x0, x1, z0, z1, h);
    patch(ch.solid, x0, x1, z0, z1, nx, nz, h, col, S);
  };
  const Rq = 4.4, curve = (t: number) => KERB + Rq - Math.sqrt(Rq * Rq - Math.min(t, 3.4) ** 2);
  const top = curve(3.4);
  // Quarter pipes at both ends with decks behind
  add(x - 42, x + 42, z - 49, z - 41.4, 1, 14, (_x, zz) => curve(z - 41.4 - zz));
  add(x - 42, x + 26, z + 41.4, z + 49, 1, 14, (_x, zz) => curve(zz - (z + 41.4)));
  for (const [x0, x1, zz] of [[x - 42, x + 42, z - 44.8], [x - 42, x + 26, z + 44.8]]) {
    ch.solid.tube([x0, top + 0.02, zz], [x1, top + 0.02, zz], 0.07, 0xf5f8fa, 6);
    k.col.rail(x0, top + 0.05, zz, x1, top + 0.05, zz);
  }
  // Fun box
  const H = 1.15;
  add(x - 10, x + 10, z - 10, z + 10, 10, 10, (a, c) => KERB + H * Math.min(1, (10 - Math.max(Math.abs(a - x), Math.abs(c - z))) / 5.6), 0xe6c66b);
  const rail = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number, g0: number, g1: number) => {
    ch.solid.tube([ax, y0, az], [bx, y1, bz], 0.055, Y, 6);
    ch.solid.tube([ax, g0, az], [ax, y0, az], 0.045, 0x59636b);
    ch.solid.tube([bx, g1, bz], [bx, y1, bz], 0.045, 0x59636b);
    k.col.rail(ax, y0, az, bx, y1, bz);
  };
  rail(x, z - 4, x, z + 4, KERB + H + 0.42, KERB + H + 0.42, H, H);
  rail(x + 24, z - 22, x + 24, z - 11, 0.6, 0.6, 0.1, 0.1);
  rail(x + 30, z - 24, x + 36, z - 12, 0.75, 0.55, 0.1, 0.1);
  rail(x - 24, z + 14, x - 12, z + 24, 0.6, 0.6, 0.1, 0.1);
  // Kicker gap
  add(x - 36, x - 30, z - 5, z + 1, 6, 1, (a) => KERB + 1.05 * ((a - (x - 36)) / 6) ** 1.5, 0x8ecae6);
  add(x - 25, x - 18, z - 5, z + 1, 6, 1, (a) => KERB + 1.05 * (1 - (a - (x - 25)) / 7), 0x8ecae6);
  // Spine
  add(x - 34, x - 27, z - 32, z - 16, 14, 1, (a) => { const t = 3.5 - Math.abs(a - (x - 30.5)); return KERB + 3.6 - Math.sqrt(3.6 ** 2 - Math.min(t, 2.7) ** 2); }, 0xf4a6a0);
  k.col.rail(x - 30.5, KERB + 1.25, z - 32, x - 30.5, KERB + 1.25, z - 16);
  ch.solid.tube([x - 30.5, KERB + 1.22, z - 32], [x - 30.5, KERB + 1.22, z - 16], 0.07, 0xf5f8fa, 6);
  // Ledges and a manual pad
  const box = (bx: number, bz: number, w: number, d: number, h: number, c: Col) => {
    ch.solid.box(bx, 0.1, bz, w, h, d, c, { shade: 0.85 });
    ch.solid.box(bx, 0.1 + h - 0.06, bz, w + 0.05, 0.07, d + 0.05, 0x59636b);
    k.col.ledge(bx, bz, w, d, 0.12 + h);
  };
  box(x + 28, z + 10, 1.4, 11, 0.42, 0x2a9d8f);
  box(x + 34, z + 13, 1.4, 9, 0.55, 0xe2383f);
  box(x + 14, z - 30, 9, 4, 0.24, 0x1c6dd0);
  box(x - 6, z + 28, 12, 1.4, 0.42, 0xff7f11);
  // Fence sign and shade
  ch.sign('TAMAN SKATE', x + 40, 4, z + 46, 9, 2.2, 0, true);
  ch.solid.box(x + 36, 0.1, z + 45.9, 0.2, 5, 0.2, 0x59636b);
  ch.solid.box(x + 44, 0.1, z + 45.9, 0.2, 5, 0.2, 0x59636b);
  for (let i = 0; i < 7; i++) tree(ch, k, x + 46.5, z - 36 + i * 11, 1.1);
  for (let i = 0; i < 7; i++) tree(ch, k, x - 46.5, z - 36 + i * 11, 1.1);
  for (const [lx, lz] of [[-44, -30], [44, -30], [-44, 32], [44, 28]]) {
    ch.solid.cyl(x + lx, 0.1, z + lz, 0.14, 0.09, 8, 0x59636b, 5);
    ch.glow.box(x + lx, 8, z + lz, 1.4, 0.2, 0.6, 0xf4fbff);
    ch.lightPool(x + lx * 0.7, z + lz * 0.7, 16, 0xdcecff);
    k.col.circle(x + lx, z + lz, 0.18);
  }
}

export const LANDMARK_BUILDERS: Partial<Record<Block['kind'], (b: Block, ch: Chunk, k: Build) => void>> = {
  klcc: (b, ch, k) => (klcc(b, ch, k), petrosains(ch, k)), saloma, kltower, m118, trx, pavilion, bts, dataran, jamek, petaling, alor, pasarseni, kampung, stadium, skate,
  tasik: (b, ch, k) => (botani(b, ch, k), tasik(b, ch, k)), batu, chowkit, malam, centre, negara, muzium,
};
