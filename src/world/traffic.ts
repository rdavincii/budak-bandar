import * as THREE from 'three';
import { approach, Rng } from '../core/util';
import { REST } from '../play/rig';
import { roadH, roadV, XS, ZS } from './layout';
import { Fleet, pieces, posed, type Piece } from './solid';

const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0]; // N E S W
const has = (i: number, j: number, d: number) =>
  d === 0 ? roadV(i, j - 1) : d === 1 ? roadH(i, j) : d === 2 ? roadV(i, j) : roadH(i - 1, j);
const arms = (i: number, j: number) => [0, 1, 2, 3].filter((d) => has(i, j, d)).length;
const LANE = 3.3, EDGE = 9, LEN = 120 - 2 * EDGE, STOP = 97.5;

interface Kind { w: number; l: number; h: number; v: number; fleet: Fleet; colors: THREE.Color[] }
interface Car {
  k: number;
  slot: number;
  i: number;
  j: number;
  d: number;
  t: number;
  turn: { x0: number; z0: number; x1: number; z1: number; x2: number; z2: number; nd: number; ni: number; nj: number; len: number } | null;
  x: number;
  z: number;
  a: number;
  v: number;
  stuck: number;
}

/** Signal phase for a junction: 0 = N/S green, 1 = E/W green, -1 = all red. */
export function signal(i: number, j: number, t: number) {
  if (arms(i, j) < 3) return 2;
  const p = (t + i * 5 + j * 3) % 18;
  return p < 8 ? 0 : p < 9 ? -1 : p < 17 ? 1 : -1;
}

/** Food-delivery rider, knees out on a kapcai. */
const rider = (lod: 0 | 1): Piece[] => {
  const seat = { ...REST, hip: 0.02, torsoX: 0.2, headX: -0.06, aLx: -1.003, aRx: -1.003, aLz: 0.248, aRz: -0.248, fL: -0.412, fR: -0.412, lLx: -1.12, lRx: -1.12, lLz: 0.22, lRz: -0.22, sL: 1.32, sR: 1.32 };
  return posed(`npc/racer/${lod}`, seat, -0.18, new THREE.Matrix4(), { skin: 0x9c6844, low: 0x2b3340, shoe: 0x1d1d20, hat: 0xf4f6f7, hatalt: 0x24292d, visor: 0x10161c }, 'top');
};
const KINDS = () => [
  { w: 1.8, l: 3.9, h: 1.5, v: 9.5, r: 2.2, near: pieces('car'), far: pieces('car/far'), colors: [0xd3222a, 0xf5f6f7, 0xa9b2b8, 0x1d2226, 0x1559b5, 0xf2b40f, 0x1f8a7c, 0xe9e4d8] },
  { w: 1.8, l: 4.3, h: 1.5, v: 10, r: 2.4, near: pieces('taxi'), far: pieces('taxi/far'), colors: [0xc81e2b, 0x1559b5] },
  { w: 2.5, l: 9.4, h: 2.9, v: 8, r: 5.2, near: pieces('bus'), far: pieces('bus/far'), colors: [0xb80f26, 0x173f8c] },
  { w: 0.8, l: 2, h: 1.9, v: 11.5, r: 1.4, near: [...pieces('kapcai'), ...rider(0)], far: [...pieces('kapcai/far'), ...rider(1)], colors: [0x0f9a3f, 0xd01462, 0xf25c0e] },
];

export class Traffic {
  readonly cars: Car[] = [];
  active = true;
  private kinds: Kind[] = [];
  private rng = new Rng(5);
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private parked: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  private stands: Fleet;
  private up = new THREE.Vector3(0, 1, 0);
  private group = new THREE.Group();
  private lights: THREE.InstancedMesh;
  private heads: { i: number; j: number; ns: boolean; x: number; z: number; m: THREE.Matrix4 }[] = [];
  private lightT = 0;
  time = 0;
  onHonk: (x: number, z: number) => void = () => {};
  private honk = 0;

  constructor(scene: THREE.Scene, count: number, body: THREE.Material, glow: THREE.Material, parked: { x: number; z: number; a: number; c: number }[]) {
    const mix = [0.52, 0.16, 0.12, 0.2];
    this.parked = parked.map((p) => ({ m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0.14, p.z), new THREE.Quaternion().setFromAxisAngle(this.up, p.a), this.one), c: new THREE.Color(p.c) }));
    KINDS().forEach((md, k) => {
      const n = Math.max(1, Math.round(count * mix[k]));
      this.kinds.push({ w: md.w, l: md.l, h: md.h, v: md.v, colors: md.colors.map((c) => new THREE.Color(c)), fleet: new Fleet(this.group, body, n + (k ? 0 : parked.length), md.near, md.far, md.r, count > 24 ? 40 : 26) });
      for (let s = 0; s < n; s++) this.cars.push({ k, slot: s, i: 0, j: 0, d: 0, t: 0, turn: null, x: 0, z: 0, a: 0, v: 5, stuck: 0 });
    });
    for (const c of this.cars) this.place(c, 0, 0, 30, 900);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 7; j++) {
        if (arms(i, j) < 3) continue;
        for (let d = 0; d < 4; d++) {
          if (!has(i, j, d)) continue;
          // Facing traffic that arrives from arm d, on that driver's left.
          const x = XS[i] + DX[d] * 8.6 - DZ[d] * 7.8, z = ZS[j] + DZ[d] * 8.6 + DX[d] * 7.8;
          this.heads.push({ i, j, ns: d % 2 === 0, x: x + DX[d] * 0.13, z: z + DZ[d] * 0.13, m: new THREE.Matrix4().makeRotationY(Math.atan2(DX[d], DZ[d])).setPosition(x, 0.1, z) });
        }
      }
    this.stands = new Fleet(this.group, body, this.heads.length, pieces('signal'), null, 3, 0, 150);
    this.lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.135, 7, 4), new THREE.MeshBasicMaterial(), this.heads.length);
    this.lights.frustumCulled = false;
    this.group.add(this.lights);
    scene.add(this.group);
  }

  private lanePos(i: number, j: number, d: number, t: number): [number, number] {
    // Malaysia drives on the left: left of heading (dx,dz) is (dz,-dx).
    return [XS[i] + DX[d] * (EDGE + t) + DZ[d] * LANE, ZS[j] + DZ[d] * (EDGE + t) - DX[d] * LANE];
  }

  private place(c: Car, px: number, pz: number, min: number, max: number) {
    for (let n = 0; n < 60; n++) {
      const i = this.rng.int(0, 7), j = this.rng.int(0, 6), d = this.rng.int(0, 3);
      if (!has(i, j, d)) continue;
      const t = this.rng.range(8, 88), [x, z] = this.lanePos(i, j, d, t), r = Math.hypot(x - px, z - pz);
      if (r < min || r > max) continue;
      if (this.cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 13)) continue;
      Object.assign(c, { i, j, d, t, turn: null, x, z, a: Math.atan2(DX[d], DZ[d]), v: 6, stuck: 0 });
      return;
    }
  }

  update(dt: number, player: { x: number; z: number; y: number }, solidPlayer: boolean) {
    this.time += dt;
    this.group.visible = true;
    this.honk -= dt;
    if ((this.lightT -= dt) <= 0) {
      this.lightT = 0.4;
      const c = new THREE.Color();
      this.heads.forEach((h, n) => {
        const s = signal(h.i, h.j, this.time), go = s === (h.ns ? 0 : 1);
        this.lights.setMatrixAt(n, this.m.makeTranslation(h.x, go ? 3.62 : 4.32, h.z));
        this.lights.setColorAt(n, c.setHex(!this.active ? 0xffa000 : go ? 0x1dff7a : 0xff2a2a));
      });
      this.lights.instanceMatrix.needsUpdate = true;
      if (this.lights.instanceColor) this.lights.instanceColor.needsUpdate = true;
    }
    const white = this.kinds[0].colors[1];
    this.stands.begin();
    for (const h of this.heads) this.stands.put(h.m, white);
    this.stands.end();
    for (const K of this.kinds) K.fleet.begin();
    for (const p of this.parked) this.kinds[0].fleet.put(p.m, p.c);
    if (!this.active) return void this.kinds.forEach((K) => K.fleet.end());

    for (const c of this.cars) {
      const K = this.kinds[c.k];
      const far = Math.hypot(c.x - player.x, c.z - player.z);
      if (far > 290) this.place(c, player.x, player.z, 110, 250);
      const fx = Math.sin(c.a), fz = Math.cos(c.a);
      let want = c.turn ? K.v * 0.62 : K.v;
      if (!c.turn) {
        const ni = c.i + DX[c.d], nj = c.j + DZ[c.d], s = signal(ni, nj, this.time);
        const left = STOP - K.l / 2 - c.t;
        if (s !== 2 && s !== c.d % 2 && left > -1.5 && left < 16) want = Math.min(want, Math.max(0, left * 0.9 - 0.2));
      }
      let blocked = false;
      for (const o of this.cars) {
        if (o === c) continue;
        const dx = o.x - c.x, dz = o.z - c.z;
        if (Math.abs(dx) > 18 || Math.abs(dz) > 18) continue;
        const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx), gap = ahead - (K.l + this.kinds[o.k].l) / 2;
        if (ahead > 0 && gap < 7 && side < 1.7) {
          // Only yield at crossings if the other driver is not already yielding to us.
          const facing = Math.cos(o.a - c.a);
          if (facing < 0.3 && c.stuck > 2.5) continue;
          want = Math.min(want, Math.max(0, gap - 1.4));
          blocked = true;
        }
      }
      c.stuck = blocked && c.v < 0.3 ? c.stuck + dt : Math.max(0, c.stuck - dt * 0.5);
      if (solidPlayer && player.y < 3) {
        const dx = player.x - c.x, dz = player.z - c.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        const gap = ahead - K.l / 2;
        if (ahead > 0 && gap < 11 && side < K.w / 2 + 0.7) {
          want = Math.min(want, Math.max(0, (gap - 1.6) * 1.2));
          if (gap < 6 && this.honk <= 0) {
            this.honk = 3.5;
            this.onHonk(c.x, c.z);
          }
        }
      }
      c.v = approach(c.v, want, (want < c.v ? 15 : 4) * dt);
      const step = c.v * dt;
      if (c.turn) {
        const T = c.turn;
        c.t += step / T.len;
        const t = Math.min(1, c.t), u = 1 - t;
        c.x = u * u * T.x0 + 2 * u * t * T.x1 + t * t * T.x2;
        c.z = u * u * T.z0 + 2 * u * t * T.z1 + t * t * T.z2;
        const vx = u * (T.x1 - T.x0) + t * (T.x2 - T.x1), vz = u * (T.z1 - T.z0) + t * (T.z2 - T.z1);
        if (vx || vz) c.a = Math.atan2(vx, vz);
        if (c.t >= 1) {
          c.i = T.ni;
          c.j = T.nj;
          c.d = T.nd;
          c.t = 0;
          c.turn = null;
        }
      } else {
        c.t += step;
        const [x, z] = this.lanePos(c.i, c.j, c.d, c.t);
        c.x = x;
        c.z = z;
        c.a = Math.atan2(DX[c.d], DZ[c.d]);
        if (c.t >= LEN) {
          const ni = c.i + DX[c.d], nj = c.j + DZ[c.d], back = (c.d + 2) % 4;
          const opts = [0, 1, 2, 3].filter((d) => d !== back && has(ni, nj, d));
          const nd = opts.length ? (opts.includes(c.d) && this.rng.chance(0.5) ? c.d : this.rng.pick(opts)) : back;
          const [x0, z0] = this.lanePos(c.i, c.j, c.d, LEN), [x2, z2] = this.lanePos(ni, nj, nd, 0);
          const st = nd === c.d, ho = c.d % 2 === 1;
          const x1 = st ? (x0 + x2) / 2 : ho ? x2 : x0, z1 = st ? (z0 + z2) / 2 : ho ? z0 : z2;
          c.turn = { x0, z0, x1, z1, x2, z2, nd, ni, nj, len: Math.max(4, Math.hypot(x1 - x0, z1 - z0) * 0.8 + Math.hypot(x2 - x1, z2 - z1) * 0.8) };
          c.t = 0;
        }
      }
      this.m.compose(this.p.set(c.x, 0, c.z), this.q.setFromAxisAngle(this.up, c.a), this.one);
      K.fleet.put(this.m, K.colors[c.slot % K.colors.length]);
    }
    for (const K of this.kinds) K.fleet.end();
  }

  /** Pushes the player out of vehicles. Returns impact speed, or 0. */
  collide(p: { x: number; z: number }, y: number, r: number): { hit: number; nx: number; nz: number } | null {
    if (!this.active) return null;
    for (const c of this.cars) {
      const K = this.kinds[c.k], dx = p.x - c.x, dz = p.z - c.z;
      if (Math.abs(dx) > 7 || Math.abs(dz) > 7 || y > K.h) continue;
      const s = Math.sin(c.a), co = Math.cos(c.a), lx = dx * co - dz * s, lz = dx * s + dz * co, hw = K.w / 2 + r, hl = K.l / 2 + r;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
      const ox = hw - Math.abs(lx), oz = hl - Math.abs(lz);
      let nx = 0, nz = 0;
      if (ox < oz) nx = Math.sign(lx) || 1;
      else nz = Math.sign(lz) || 1;
      const wx = nx * co + nz * s, wz = -nx * s + nz * co, o = Math.min(ox, oz);
      p.x += wx * o;
      p.z += wz * o;
      const hit = Math.max(0, c.v * (s * wx + co * wz));
      if (hit > 2) c.v *= 0.2;
      return { hit, nx: wx, nz: wz };
    }
    return null;
  }
}
