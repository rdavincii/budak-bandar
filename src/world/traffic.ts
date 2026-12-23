import * as THREE from 'three';
import { approach, Rng } from '../core/util';
import { REST } from '../play/rig';
import { roadH, roadV, XS, ZS } from './layout';
import { Fleet, pieces, posed, type Piece } from './solid';

const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0]; // N E S W
const has = (i: number, j: number, d: number) =>
  d === 0 ? roadV(i, j - 1) : d === 1 ? roadH(i, j) : d === 2 ? roadV(i, j) : roadH(i - 1, j);
const arms = (i: number, j: number) => [0, 1, 2, 3].filter((d) => has(i, j, d)).length;
export { arms };
const EDGE = 9, LEN = 120 - 2 * EDGE;
/** Metres left of the centre line: kerb lane, fast lane, and the gap between them that belongs to the motorbikes. */
const OFF = [5.05, 1.7, 3.38];
/** Where the front bumper stops: cars behind the motorbike box, bikes right at the line. */
const STOP = 93.5, FRONT = 97.6;
const GREEN = 7.5, RED = 1.6;

interface Kind { w: number; l: number; h: number; v: number; fleet: Fleet; colors: THREE.Color[] }
interface Turn { x0: number; z0: number; x1: number; z1: number; x2: number; z2: number; ni: number; nj: number; nd: number; len: number; from: number }
export interface Car {
  k: number;
  slot: number;
  i: number;
  j: number;
  d: number;
  /** 0 kerb lane, 1 fast lane, 2 between the two. */
  lane: number;
  /** Metres along this stretch, and sideways from the centre line. */
  t: number;
  o: number;
  /** Which way it goes at the next junction. */
  nd: number;
  turn: Turn | null;
  /** Place in the queue on the stretch it is on or about to join. */
  s: number;
  x: number;
  z: number;
  a: number;
  v: number;
  stuck: number;
  /** Seconds left stopped at the kerb to let somebody in or out. */
  /** Seconds he keeps out of the way after a horn. */
  shy: number;
  halt: number;
  wait: number;
  off: boolean;
}

/** Junctions take turns arm by arm, as KL lights do. Gives the heading that may go, -1 while all are red, -2 where there are no lights. */
export function signal(i: number, j: number, t: number) {
  const list = [0, 1, 2, 3].filter((d) => has(i, j, d));
  if (list.length < 3) return -2;
  const one = GREEN + RED, p = (t + i * 11 + j * 7) % (one * list.length);
  return p % one < GREEN ? (list[Math.floor(p / one)] + 2) % 4 : -1;
}
const EDGES: { i: number; j: number; d: number; x: number; z: number; main: boolean }[] = [];
for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) for (let d = 0; d < 4; d++) if (has(i, j, d)) EDGES.push({ i, j, d, x: XS[i] + DX[d] * 60, z: ZS[j] + DZ[d] * 60, main: d % 2 ? j === 2 || j === 3 || j === 4 : i === 3 || i === 4 || i === 2 });
const edge = (i: number, j: number, d: number) => (i * 7 + j) * 4 + d;

/** How busy the roads are through the day: school run and office hour, lunch, then the long crawl home. */
export function rushHour(day: number, h: number) {
  const K = day === 0 ? [[0, 0.1], [7, 0.15], [11, 0.5], [18, 0.6], [22, 0.3], [24, 0.1]] : day === 6 ? [[0, 0.2], [6, 0.12], [10, 0.55], [13, 0.75], [19, 0.8], [22, 0.5], [24, 0.25]] : [[0, 0.1], [5.5, 0.12], [7.2, 1], [9.2, 1], [10.5, 0.55], [12.2, 0.8], [14, 0.75], [15.5, 0.55], [16.8, 0.95], [19.6, 1], [21, 0.55], [24, 0.15]];
  let n = 0;
  while (n < K.length - 2 && K[n + 1][0] < h) n++;
  const [a, x] = K[n], [b, y] = K[n + 1];
  return x + ((y - x) * Math.min(1, Math.max(0, h - a) / (b - a)));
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
  /** 0 empty streets, 1 the worst of office hour. Set by the game each frame. */
  level = 0.6;
  /** Stretches the jam should favour, as edge numbers. */
  hot = new Set<number>();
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
  private tails: THREE.InstancedMesh;
  private heads: { i: number; j: number; go: number; x: number; z: number; m: THREE.Matrix4 }[] = [];
  private lightT = 0;
  private lines = new Map<number, Car[]>();
  private near: typeof EDGES = [];
  private at = { x: 1e9, z: 1e9 };
  time = 0;
  onHonk: (x: number, z: number) => void = () => {};
  private honk = 0;

  constructor(scene: THREE.Scene, count: number, body: THREE.Material, _glow: THREE.Material, parked: { x: number; z: number; a: number; c: number }[]) {
    // KL mix: mostly small cars, plenty of motorbikes, taxis and the odd bus
    const mix = [0.56, 0.1, 0.06, 0.28];
    this.parked = parked.map((p) => ({ m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0.14, p.z), new THREE.Quaternion().setFromAxisAngle(this.up, p.a), this.one), c: new THREE.Color(p.c) }));
    const all: Car[][] = [];
    KINDS().forEach((md, k) => {
      const n = Math.max(1, Math.round(count * mix[k])), list: Car[] = [];
      this.kinds.push({ w: md.w, l: md.l, h: md.h, v: md.v, colors: md.colors.map((c) => new THREE.Color(c)), fleet: new Fleet(this.group, body, n + (k ? 0 : parked.length), md.near, md.far, md.r, count > 70 ? 24 : count > 45 ? 15 : 9, 230) });
      for (let s = 0; s < n; s++) list.push({ k, slot: s, i: 0, j: 0, d: 0, lane: 0, t: 0, o: OFF[0], nd: 0, turn: null, s: 0, x: 1e4, z: 1e4, a: 0, v: 0, stuck: 0, halt: 0, wait: 0, shy: 0, off: true });
      all.push(list);
    });
    // Shuffled together, so quiet hours still have a bit of everything
    while (all.some((l) => l.length)) for (const l of all) for (let n = Math.ceil(l.length / 6); n > 0; n--) { const c = l.pop(); if (c) this.cars.push(c); }
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 7; j++) {
        if (arms(i, j) < 3) continue;
        for (let d = 0; d < 4; d++) {
          if (!has(i, j, d)) continue;
          // Facing traffic that arrives from arm d, on that driver's left.
          const x = XS[i] + DX[d] * 8.6 - DZ[d] * 7.8, z = ZS[j] + DZ[d] * 8.6 + DX[d] * 7.8;
          this.heads.push({ i, j, go: (d + 2) % 4, x: x + DX[d] * 0.13, z: z + DZ[d] * 0.13, m: new THREE.Matrix4().makeRotationY(Math.atan2(DX[d], DZ[d])).setPosition(x, 0.1, z) });
        }
      }
    this.stands = new Fleet(this.group, body, this.heads.length, pieces('signal'), null, 3, 0, 150);
    this.lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.135, 7, 4), new THREE.MeshBasicMaterial(), this.heads.length);
    this.tails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0xff2418, toneMapped: false }), this.cars.length * 2);
    this.lights.frustumCulled = this.tails.frustumCulled = false;
    this.group.add(this.lights, this.tails);
    scene.add(this.group);
  }

  private pos(c: Car, t = c.t, o = c.o, i = c.i, j = c.j, d = c.d): [number, number] {
    // Malaysia drives on the left: left of heading (dx,dz) is (dz,-dx).
    return [XS[i] + DX[d] * (EDGE + t) + DZ[d] * o, ZS[j] + DZ[d] * (EDGE + t) - DX[d] * o];
  }
  private line(e: number, lane: number) {
    const k = e * 3 + lane;
    return this.lines.get(k) ?? this.lines.set(k, []).get(k)!;
  }
  /** Left from the kerb lane, right from the fast lane, straight on from either. */
  private choose(c: Car) {
    const ni = c.i + DX[c.d], nj = c.j + DZ[c.d], left = (c.d + 3) % 4, right = (c.d + 1) % 4, open = (d: number) => has(ni, nj, d), side = c.lane === 0 ? left : c.lane === 1 ? right : this.rng.chance(0.5) ? left : right;
    c.nd = open(c.d) && (!open(side) || this.rng.chance(0.64)) ? c.d : open(side) ? side : [left, right, c.d].find(open) ?? (c.d + 2) % 4;
    // Everybody is going the same way at six o'clock
    if (this.hot.size && this.rng.chance(0.8)) c.nd = [c.d, left, right].find((d) => open(d) && this.hot.has(edge(ni, nj, d)) && (d === c.d || d === side || c.lane === 2)) ?? c.nd;
  }

  /** Puts a vehicle on a road near the player. In busy hours it joins the back of a queue at the lights. */
  private place(c: Car, px: number, pz: number, min: number, max: number, hide = false) {
    const K = this.kinds[c.k], jam = this.level > 0.5;
    c.off = true;
    if (!this.near.length) return;
    for (let n = 0; n < 26; n++) {
      const e = this.rng.pick(this.near), id = edge(e.i, e.j, e.d);
      // Busy hours pack the streets he can see, and the road everybody wants to be on
      if (this.hot.size ? !this.hot.has(id) && this.rng.chance(0.86) : !e.main && this.rng.chance(0.45)) continue;
      if (jam && !this.hot.has(id) && this.rng.chance(Math.min(0.88, Math.max(0, (Math.hypot(e.x - px, e.z - pz) - 65) / 120)))) continue;
      const lane = c.k === 3 ? 2 : c.k === 2 ? 0 : this.rng.int(0, 1), list = this.line(id, lane), last = list.at(-1);
      let t = this.rng.range(8, 90);
      if (jam && this.rng.chance(0.35 + 0.55 * this.level)) t = last ? last.s - (this.kinds[last.k].l + K.l) / 2 - this.rng.range(1.6, 3) : (c.k === 3 ? FRONT : STOP) - K.l / 2 - this.rng.range(0, 9);
      if (t < K.l / 2 + 3 || list.some((o) => Math.abs(o.s - t) < (this.kinds[o.k].l + K.l) / 2 + 1.4)) continue;
      const [x, z] = this.pos(c, t, OFF[lane], e.i, e.j, e.d), r = Math.hypot(x - px, z - pz);
      if (r < min || r > max || (hide && r < 95 && Fleet.sees(x, 1, z, K.l))) continue;
      Object.assign(c, { i: e.i, j: e.j, d: e.d, lane, t, s: t, o: OFF[lane], turn: null, x, z, a: Math.atan2(DX[e.d], DZ[e.d]), v: jam ? 1 : 6, stuck: 0, halt: 0, wait: this.rng.range(1, 6), shy: 0, off: false });
      this.choose(c);
      list.push(c);
      list.sort((a, b) => b.s - a.s);
      return;
    }
    c.x = c.z = 1e4;
  }

  /** Sends every car near a spot somewhere else. */
  clear(x: number, z: number, r: number) {
    for (const c of this.cars) if (Math.hypot(c.x - x, c.z - z) < r) (c.off = true), (c.x = c.z = 1e4);
  }
  /** A blast of the horn: whoever is just ahead edges toward their own side of the lane. Returns how many moved. */
  nudge(x: number, z: number, heading: number) {
    const s = Math.sin(heading), c = Math.cos(heading);
    let n = 0;
    for (const q of this.cars) {
      const dx = q.x - x, dz = q.z - z, ahead = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
      if (q.off || q.k === 3 || q.turn || ahead < -2 || ahead > 17 || side > 3.4 || Math.cos(q.a - heading) < 0.6) continue;
      q.shy = 3.6;
      n++;
    }
    return n;
  }
  /** Height the camera needs at (bx,bz) to see over any vehicle between it and somebody at (ax,az). */
  over(ax: number, az: number, bx: number, bz: number) {
    let y = 0;
    if (!this.active) return y;
    const D = Math.hypot(bx - ax, bz - az) || 1;
    for (const q of this.cars) {
      if (q.off || q.k === 3 || Math.abs(q.x - ax) > 13 || Math.abs(q.z - az) > 13) continue;
      const K = this.kinds[q.k], s = Math.sin(q.a), c = Math.cos(q.a);
      for (let i = 1; i <= 7; i++) {
        const u = (i / 7) * 1.12, dx = ax + (bx - ax) * u - q.x, dz = az + (bz - az) * u - q.z;
        if (Math.abs(dx * c - dz * s) > K.w / 2 + 0.25 || Math.abs(dx * s + dz * c) > K.l / 2 + 0.25) continue;
        // Look over its roof to his shoulders, but only so steeply before the camera just hangs above
        const d = Math.max(1.6, u * D);
        y = Math.max(y, u > 0.8 ? K.h + 0.7 : Math.min(6.4, 1.1 + ((K.h + 0.25 - 1.1) * D) / d));
      }
    }
    return y;
  }
  /** Marks a route as the one everybody else is taking too. */
  crowdOnto(path: [number, number][] | null) {
    this.hot.clear();
    if (path) for (let n = 1; n < path.length; n++) {
      const [ax, az] = path[n - 1], [bx, bz] = path[n];
      for (const e of EDGES) {
        const along = e.d % 2 ? Math.abs(e.z - az) < 8 && Math.abs(e.z - bz) < 8 && e.x > Math.min(ax, bx) - 20 && e.x < Math.max(ax, bx) + 20 : Math.abs(e.x - ax) < 8 && Math.abs(e.x - bx) < 8 && e.z > Math.min(az, bz) - 20 && e.z < Math.max(az, bz) + 20;
        if (along && (bx - ax) * DX[e.d] + (bz - az) * DZ[e.d] > 0) this.hot.add(edge(e.i, e.j, e.d));
      }
    }
  }
  /** How slow the road beside a point is, 0 clear to 1 standing still. For colouring the map. */
  slow(x: number, z: number) {
    let n = 0, v = 0;
    for (const c of this.cars) if (!c.off && c.k !== 3 && Math.abs(c.x - x) < 45 && Math.abs(c.z - z) < 45 && (Math.abs(c.x - x) < 9 || Math.abs(c.z - z) < 9)) n++, (v += c.v);
    return n < 3 ? 0 : Math.min(1, (n / 9) * (1 - Math.min(1, v / n / 7)));
  }

  update(dt: number, player: { x: number; z: number; y: number }, solidPlayer: boolean) {
    this.time += dt;
    this.honk -= dt;
    if ((this.lightT -= dt) <= 0) {
      this.lightT = 0.3;
      const c = new THREE.Color();
      this.heads.forEach((h, n) => {
        const go = signal(h.i, h.j, this.time) === h.go;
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
    this.tails.count = 0;
    if (!this.active) return void this.kinds.forEach((K) => K.fleet.end());

    // Jumped across town, or the first frame: fill the streets around him at once
    const moved = Math.hypot(player.x - this.at.x, player.z - this.at.z), fresh = moved > 90;
    if (moved > 25) {
      this.near = EDGES.filter((e) => Math.hypot(e.x - player.x, e.z - player.z) < 215);
      this.at = { x: player.x, z: player.z };
    }
    for (const l of this.lines.values()) l.length = 0;
    for (const c of this.cars) {
      if (c.off) continue;
      const T = c.turn;
      c.s = T ? -(1 - c.t) * T.len : c.t;
      this.line(T ? edge(T.ni, T.nj, T.nd) : edge(c.i, c.j, c.d), c.lane).push(c);
    }
    for (const l of this.lines.values()) if (l.length > 1) l.sort((a, b) => b.s - a.s);

    const want = Math.round(this.cars.length * Math.min(1, 0.12 + 0.88 * this.level));
    let budget = fresh ? 999 : this.hot.size ? 5 : 3;
    const busy = this.level > 0.7;
    this.cars.forEach((c, n) => {
      const far = c.off ? 1e4 : Math.hypot(c.x - player.x, c.z - player.z);
      if (n >= want && far > 70 && !c.off) return void ((c.off = true), (c.x = c.z = 1e4));
      if (n < want && far > (busy ? 185 : 235) && budget > 0) budget--, this.place(c, player.x, player.z, fresh ? 13 : 30, busy ? 180 : 225, !fresh);
      if (!c.off) this.drive(c, dt, player, solidPlayer, far);
    });
    for (const K of this.kinds) K.fleet.end();
    if (this.tails.count) this.tails.instanceMatrix.needsUpdate = true;
  }

  private drive(c: Car, dt: number, player: { x: number; z: number; y: number }, solidPlayer: boolean, far: number) {
    const K = this.kinds[c.k], fx = Math.sin(c.a), fz = Math.cos(c.a), T = c.turn, here = T ? edge(T.ni, T.nj, T.nd) : edge(c.i, c.j, c.d), list = this.line(here, c.lane), n = list.indexOf(c), lead = n > 0 ? list[n - 1] : null;
    let want = K.v * (T ? 0.62 : 1 - 0.28 * this.level), queued = false;
    const follow = (gap: number, o: Car) => {
      const w = Math.max(0, (gap - 1.3) * 1.05) + o.v * 0.35;
      if (w < want) (want = gap < 1.3 ? 0 : w), (queued = true);
    };
    // The road he has to take is the one that hardly moves
    if (c.k !== 3 && this.level > 0.6 && this.hot.has(here)) want = Math.min(want, 5.4 - 3.4 * this.level);
    if (lead) follow(lead.s - c.s - (K.l + this.kinds[lead.k].l) / 2, lead);
    if (!T) {
      const ni = c.i + DX[c.d], nj = c.j + DZ[c.d], line = c.k === 3 ? FRONT : STOP, left = line - K.l / 2 - c.t;
      if (left < 26 && left > -4 && !lead) {
        const s = signal(ni, nj, this.time), out = this.line(edge(ni, nj, c.nd), c.lane);
        // Yellow box rule: do not drive in unless there is room to get out again
        let used = 0, tail: Car | null = null;
        for (const o of out) if (o.s >= 0) tail = o;
          else used += this.kinds[o.k].l + 2;
        const full = !!tail && tail.v < 3 && tail.s - this.kinds[tail.k].l / 2 - used < K.l + 2;
        if ((s !== -2 && s !== c.d) || full) want = Math.min(want, Math.max(0, left * 0.9 - 0.15));
        const front = out.filter((o) => o.turn?.from === here).at(-1);
        if (front) follow(front.turn!.len + front.s + (LEN - c.t) - (K.l + this.kinds[front.k].l) / 2, front);
        if (left <= 1 && c.v < 0.4 && s === c.d && full && far < 45 && this.honk <= 0 && this.rng.chance(dt * 0.6)) (this.honk = 4), this.onHonk(c.x, c.z);
      }
      // Buses at their stop, and somebody hopping out of a car "sekejap je"
      if (c.halt > 0) (c.halt -= dt), (want = 0);
      else if (c.lane === 0 && c.k !== 3 && c.t > 26 && c.t < 72 && this.rng.chance(dt * (c.k === 2 ? 0.05 : c.k === 1 ? 0.018 : 0.003))) c.halt = this.rng.range(5, 10);
      // Change lanes when the other one is moving better
      if ((c.wait -= dt) < 0 && c.k < 2 && c.t > 10 && c.t < 78 && c.halt <= 0) {
        c.wait = 1.2;
        if (lead && lead.s - c.s < 14 && (lead.halt > 0 || lead.v < 2.5)) {
          const other = this.line(here, 1 - c.lane), gaps = other.every((o) => Math.abs(o.s - c.s) > (this.kinds[o.k].l + K.l) / 2 + (o.s < c.s ? 2 + o.v * 0.5 : 1.6)), next = other.filter((o) => o.s > c.s).at(-1);
          if (gaps && (!next || next.s - lead.s > 4 || lead.halt > 0)) (c.lane = 1 - c.lane), (c.wait = 7), this.choose(c);
        }
      }
      if (c.shy > 0) c.shy -= dt;
      const to = OFF[c.lane] + (c.halt > 0 && c.k !== 2 ? 0.55 : 0) + (c.shy > 0 && c.k !== 3 ? (c.lane ? -0.5 : c.k === 2 ? 0.25 : 0.5) : 0);
      if (c.o !== to) c.o = approach(c.o, to, Math.min(1.5, (c.shy > 0 ? 0.85 : 0.25) + c.v * 0.4) * dt);
      // Motorbikes keep moving through a standing queue, only slower
      if (c.k === 3 && want > 4.6) for (const l of [0, 1]) for (const o of this.line(here, l)) if (Math.abs(o.s - c.s) < 6 && o.v < 3) want = Math.min(want, 4.6 + 1.4 * Math.sin(c.slot));
    }
    c.stuck = want < 0.3 && c.v < 0.3 ? c.stuck + dt : 0;
    if (solidPlayer && player.y < 3) {
      const dx = player.x - c.x, dz = player.z - c.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx), gap = ahead - K.l / 2;
      if (ahead > 0 && gap < 11 && side < K.w / 2 + 0.5) {
        want = Math.min(want, Math.max(0, (gap - 1.6) * 1.2));
        if (gap < 6 && c.v > 1 && this.honk <= 0) {
          this.honk = 3.5;
          this.onHonk(c.x, c.z);
        }
      }
    }
    // Off the line one after the other, which is what sends the wave back down the queue
    c.v = approach(c.v, want, (want < c.v ? 14 : c.k === 3 ? 4.5 : c.k === 2 ? 1.6 : 2.7) * dt);
    if (queued && want < 0.05 && c.v < 0.25) c.v = 0;
    const step = c.v * dt;
    if (T) {
      c.t += step / T.len;
      const t = Math.min(1, c.t), u = 1 - t;
      c.x = u * u * T.x0 + 2 * u * t * T.x1 + t * t * T.x2;
      c.z = u * u * T.z0 + 2 * u * t * T.z1 + t * t * T.z2;
      const vx = u * (T.x1 - T.x0) + t * (T.x2 - T.x1), vz = u * (T.z1 - T.z0) + t * (T.z2 - T.z1);
      if (vx || vz) c.a = Math.atan2(vx, vz);
      if (c.t >= 1) {
        Object.assign(c, { i: T.ni, j: T.nj, d: T.nd, t: 0, o: OFF[c.lane], turn: null });
        this.choose(c);
      }
    } else {
      c.t += step;
      const was = c.o, [x, z] = this.pos(c);
      c.a = Math.atan2(DX[c.d], DZ[c.d]) + (c.v > 0.3 ? Math.max(-0.22, Math.min(0.22, (OFF[c.lane] - was) * 0.14)) : 0);
      c.x = x;
      c.z = z;
      if (c.t >= LEN) {
        const ni = c.i + DX[c.d], nj = c.j + DZ[c.d], nd = c.nd, [x0, z0] = this.pos(c, LEN), [x2, z2] = this.pos(c, 0, OFF[c.lane], ni, nj, nd);
        const st = nd === c.d, ho = c.d % 2 === 1, x1 = st ? (x0 + x2) / 2 : ho ? x2 : x0, z1 = st ? (z0 + z2) / 2 : ho ? z0 : z2;
        c.turn = { x0, z0, x1, z1, x2, z2, nd, ni, nj, from: here, len: Math.max(4, Math.hypot(x1 - x0, z1 - z0) * 0.8 + Math.hypot(x2 - x1, z2 - z1) * 0.8) };
        c.t = 0;
      }
    }
    if (far > 235) return;
    this.m.compose(this.p.set(c.x, 0, c.z), this.q.setFromAxisAngle(this.up, c.a), this.one);
    K.fleet.put(this.m, K.colors[c.slot % K.colors.length]);
    // Brake lights: a jam at night is one long red line
    if ((want < c.v - 0.2 || c.v < 0.4) && far < 130) {
      const w = [0.62, 0.62, 0.98, 0][c.k], y = [0.8, 0.84, 1.0, 0.76][c.k], b = K.l / 2 + 0.03, s = Math.sin(c.a), co = Math.cos(c.a);
      for (const e of c.k === 3 ? [0] : [-1, 1]) this.tails.setMatrixAt(this.tails.count++, this.m.compose(this.p.set(c.x - s * b + co * w * e, y, c.z - co * b - s * w * e), this.q, this.one));
    }
  }

  /** Pushes the player out of vehicles. Returns impact speed, or 0. */
  collide(p: { x: number; z: number }, y: number, r: number): { hit: number; nx: number; nz: number } | null {
    if (!this.active) return null;
    for (const c of this.cars) {
      if (c.off) continue;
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
