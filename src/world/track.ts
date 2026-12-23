import * as THREE from 'three';
import type { Block } from './layout';
import { Chunk } from './mats';
import { Ctx, tree } from './props';

/** Kart circuit centre line in block-local metres, start straight along the north side. */
const CTRL: [number, number][] = [
  [60, 12], [110, 11], [160, 12], [193, 14], [207, 28], [200, 46], [208, 64], [196, 84], [172, 88], [151, 78], [146, 58], [131, 41], [110, 40],
  [96, 54], [93, 74], [76, 87], [50, 86], [38, 72], [46, 56], [38, 42], [18, 36], [10, 25], [22, 13],
];
export const TRACK_HALF = 5.2;
export const N_TRACK = 480;

export class Track {
  readonly x = new Float32Array(N_TRACK);
  readonly z = new Float32Array(N_TRACK);
  /** Unit tangents. */
  readonly tx = new Float32Array(N_TRACK);
  readonly tz = new Float32Array(N_TRACK);
  /** Curvature smoothed over a few metres, used by rivals to brake. */
  readonly curve = new Float32Array(N_TRACK);
  readonly length: number;
  /** Index of the start line. */
  readonly start: number;
  constructor(ox: number, oz: number) {
    const c = new THREE.CatmullRomCurve3(CTRL.map(([a, b]) => new THREE.Vector3(ox + a, 0, oz + b)), true, 'centripetal');
    c.arcLengthDivisions = 1200;
    this.length = c.getLength();
    const p = new THREE.Vector3();
    for (let i = 0; i < N_TRACK; i++) {
      c.getPointAt(i / N_TRACK, p);
      this.x[i] = p.x;
      this.z[i] = p.z;
    }
    for (let i = 0; i < N_TRACK; i++) {
      const a = (i + N_TRACK - 1) % N_TRACK, b = (i + 1) % N_TRACK;
      const dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l;
      this.tz[i] = dz / l;
    }
    for (let i = 0; i < N_TRACK; i++) {
      const b = (i + 6) % N_TRACK;
      this.curve[i] = Math.abs(Math.asin(Math.max(-1, Math.min(1, this.tx[i] * this.tz[b] - this.tz[i] * this.tx[b]))));
    }
    this.start = this.nearest(ox + 118, oz + 11);
  }
  nearest(x: number, z: number, hint = -1): number {
    let best = 0, d = 1e9;
    const from = hint < 0 ? 0 : hint - 24, to = hint < 0 ? N_TRACK : hint + 24;
    for (let q = from; q < to; q++) {
      const i = (q + N_TRACK) % N_TRACK, e = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
      if (e < d) (d = e), (best = i);
    }
    return best;
  }
  /** Point offset sideways from the centre line; positive is left of travel. */
  at(i: number, off: number): [number, number] {
    i = ((i % N_TRACK) + N_TRACK) % N_TRACK;
    return [this.x[i] + this.tz[i] * off, this.z[i] - this.tx[i] * off];
  }
}

export function buildTrack(b: Block, ch: Chunk, k: Ctx, t: Track) {
  ch.solid.flat(b.x0 + 11.5, b.z0 + 11.5, b.x1 - 11.5, b.z1 - 11.5, 0.14, 0x7fb95c);
  const y = 0.17, W = TRACK_HALF;
  const P = (i: number, o: number, h = y): [number, number, number] => {
    const [x, z] = t.at(i, o);
    return [x, h, z];
  };
  for (let i = 0; i < N_TRACK; i += 2) {
    const j = i + 2;
    ch.mark.quad(P(i, -W), P(j, -W), P(j, W), P(i, W), 0x4a4f55);
    const c = (i / 2) % 2 ? 0xe2383f : 0xffffff;
    const bend = t.curve[i % N_TRACK] > 0.05;
    for (const s of [-1, 1]) {
      if (bend) {
        const a = s * W, e = s * (W + 0.7);
        s > 0 ? ch.mark.quad(P(i, a, 0.19), P(j, a, 0.19), P(j, e, 0.19), P(i, e, 0.19), c) : ch.mark.quad(P(i, e, 0.19), P(j, e, 0.19), P(j, a, 0.19), P(i, a, 0.19), c);
      } else {
        const a = s * (W - 0.25), e = s * W;
        s > 0 ? ch.mark.quad(P(i, a, 0.19), P(j, a, 0.19), P(j, e, 0.19), P(i, e, 0.19), 0xffffff) : ch.mark.quad(P(i, e, 0.19), P(j, e, 0.19), P(j, a, 0.19), P(i, a, 0.19), 0xffffff);
      }
    }
    // Tyre walls, only where they do not cut across a neighbouring straight
    if (i % 4 === 0)
      for (const s of [-1, 1]) {
        const [x, z] = t.at(i, s * (W + 1.3));
        const n = t.nearest(x, z);
        if (Math.hypot(t.x[n] - x, t.z[n] - z) < W + 0.9) continue;
        ch.solid.cyl(x, 0.14, z, 0.52, 0.52, 0.72, (i / 4) % 3 === 0 ? 0xe2383f : (i / 4) % 3 === 1 ? 0xf4f6f7 : 0x24292d, 7);
      }
  }
  // Chequered start line, gantry and grid boxes
  const s0 = t.start;
  for (let r = 0; r < 2; r++)
    for (let q = 0; q < 10; q++) {
      const o0 = -W + (q * 2 * W) / 10, o1 = o0 + (2 * W) / 10;
      ch.mark.quad(P(s0 + r, o0, 0.21), P(s0 + r + 1, o0, 0.21), P(s0 + r + 1, o1, 0.21), P(s0 + r, o1, 0.21), (q + r) % 2 ? 0x14181f : 0xffffff);
    }
  const [ax, az] = t.at(s0, W + 1.8), [bx, bz] = t.at(s0, -W - 1.8);
  ch.solid.box(ax, 0.1, az, 0.5, 6.2, 0.5, 0xe2383f);
  ch.solid.box(bx, 0.1, bz, 0.5, 6.2, 0.5, 0xe2383f);
  ch.solid.box((ax + bx) / 2, 5.2, (az + bz) / 2, 0.6, 1.8, 2 * W + 4.4, 0x14181f);
  ch.sign('MULA / TAMAT', (ax + bx) / 2 - 0.35, 6.1, (az + bz) / 2, 9, 1.6, -Math.PI / 2);
  ch.sign('LITAR GO-KART KL', (ax + bx) / 2 + 0.35, 6.1, (az + bz) / 2, 9, 1.6, Math.PI / 2);

  // Perimeter fence, entrance building and stand
  const x0 = b.x0 + 12, x1 = b.x1 - 12, z0 = b.z0 + 12, z1 = b.z1 - 12;
  for (const [cx, cz, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, 0.3], [(x0 + x1) / 2, z1, x1 - x0, 0.3], [x0, (z0 + z1) / 2, 0.3, z1 - z0], [x1, (z0 + z1) / 2, 0.3, z1 - z0]]) {
    ch.solid.box(cx, 0.1, cz, w, 0.9, d, 0xf4f6f7, { top: 0xe2383f });
    k.col.box(cx, cz, w, d, 4);
  }
  ch.sign('LITAR GO-KART KL', 300, 5.2, z0 - 0.4, 15, 3.2, Math.PI);
  for (const s of [-1, 1]) ch.solid.box(300 + s * 7.7, 0.1, z0 - 0.2, 0.4, 6.8, 0.4, 0x59636b);
  const ox = b.x0 + 11, oz = b.z0 + 11;
  // Grandstand on the infield
  const gx = ox + 128, gz = oz + 26;
  for (let r = 0; r < 4; r++) ch.solid.box(gx, 0.1, gz + r * 1.4 - 3, 34, 0.7 + r * 0.8, 1.4, [0x1c6dd0, 0xffc61a, 0xe2383f, 0xf4f6f7][r]);
  ch.solid.box(gx, 5.6, gz, 36, 0.3, 8, 0xe2383f);
  for (const s of [-16, 0, 16]) ch.solid.box(gx + s, 0.1, gz + 3, 0.3, 5.6, 0.3, 0x59636b);
  let placed = 0;
  for (let i = 0; i < 260 && placed < 34; i++) {
    const x = k.rng.range(x0 + 3, x1 - 3), z = k.rng.range(z0 + 3, z1 - 3), n = t.nearest(x, z);
    if (Math.hypot(t.x[n] - x, t.z[n] - z) < W + 4.5 || (Math.abs(x - gx) < 20 && Math.abs(z - gz) < 7)) continue;
    tree(ch, k, x, z, k.rng.range(0.7, 1.1));
    placed++;
  }
  for (const [lx, lz] of [[30, 60], [70, 30], [125, 62], [175, 40], [175, 68], [65, 66]]) {
    ch.solid.cyl(ox + lx, 0.1, oz + lz, 0.2, 0.12, 11, 0x59636b, 5);
    ch.glow.box(ox + lx, 11, oz + lz, 2.4, 0.3, 1, 0xf4fbff);
    ch.lightPool(ox + lx, oz + lz, 34, 0xcfe2ff, 0.24);
  }
}
