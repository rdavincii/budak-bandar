import * as THREE from 'three';
import { Rng, TAU } from '../core/util';
import { bend, cloth } from '../play/figure';
import { BONES, poseRig, reach, solve, type Pose, type Rig } from '../play/rig';
import { bikeGeo } from '../play/rides';
import { Geo } from './geo';
import { BLOCKS, KERB, ROUTE } from './layout';
import { poolTexture } from './mats';
import { parts } from './models';
import { Fleet, pieces } from './solid';
import { HOLD } from '../play/humanoid';
import { brolly } from './brolly';

/** Umbrella colours. */
const SHADES = [0xd3222a, 0x1c6dd0, 0xf2b40f, 0x12805a, 0x7a3fb8, 0xf06292, 0x26354f, 0x18a5b5].map((c) => new THREE.Color(c));
const SKIN = [0x8d5a3a, 0xa9744f, 0xc68c5f, 0xe0ac7e, 0x6f4429, 0xd9a273];
const TOP = [0xe2383f, 0x1c6dd0, 0xffc61a, 0x2a9d8f, 0xf4f1ea, 0x3a3f47, 0xff7f11, 0x7209b7, 0x90be6d, 0xf28482, 0x22577a];
const LOW = [0x2b3a55, 0x3a3f47, 0x6b705c, 0x8d99ae, 0x1f2a36, 0xb08968];
const TUD = [0xf7cad0, 0xcdb4db, 0xa2d2ff, 0xf4f1ea, 0x3a3f47, 0xb5838d, 0x84a59d, 0xffb4a2];

type Role = 'walk' | 'jog' | 'cycle' | 'stand' | 'watch' | 'cast';
export interface Npc {
  role: Role;
  x: number;
  z: number;
  y: number;
  a: number;
  v: number;
  ph: number;
  block: number;
  s: number;
  dir: number;
  lane: number;
  scale: number;
  kind: Kind;
  /** Bicycle colour. */
  /** Only there after dark. */
  late?: boolean;
  paint: THREE.Color;
  /** Seconds left looking at the player after being greeted or bumped. */
  react: number;
  /** Where an onlooker is heading, and which way to face there. */
  tx: number;
  tz: number;
  ta: number;
  /** Hired extras: on a bicycle, and any pose other than walking. */
  riding?: boolean;
  pose?: Pose | null;
}
export type Kind = 'abang' | 'uncle' | 'makcik' | 'kakak' | 'pelari' | 'atlet';
const KINDS: Kind[] = ['abang', 'uncle', 'makcik', 'kakak', 'pelari', 'atlet'];
const STROLL: Kind[] = ['abang', 'abang', 'uncle', 'makcik', 'makcik', 'kakak', 'kakak', 'pelari'], SPORT: Kind[] = ['pelari', 'pelari', 'atlet', 'atlet', 'kakak'];
/** Colour slots, stored after the bones in each person's row of the pose texture. */
const SLOTS = ['skin', 'top', 'low', 'hair', 'shoe', 'eye', 'lip', 'brow'];
const WIDE = BONES * 3 + SLOTS.length;

const rectPoint = (x0: number, x1: number, z0: number, z1: number, s: number): [number, number, number] => {
  const w = x1 - x0, h = z1 - z0, L = 2 * (w + h);
  s = ((s % L) + L) % L;
  if (s < w) return [x0 + s, z0, Math.PI / 2];
  if (s < w + h) return [x1, z0 + s - w, 0];
  if (s < 2 * w + h) return [x1 - (s - w - h), z1, -Math.PI / 2];
  return [x0, z1 - (s - 2 * w - h), Math.PI];
};
const RX0 = Math.min(...ROUTE.map((p) => p[0])), RX1 = Math.max(...ROUTE.map((p) => p[0]));
const RZ0 = Math.min(...ROUTE.map((p) => p[1])), RZ1 = Math.max(...ROUTE.map((p) => p[1]));
const LOOP = 2 * (RX1 - RX0 + RZ1 - RZ0);

/** Car-free places people stroll: two market streets and the KLCC lake path. */
const WALKS: ({ cx: number; cz: number; n: number; r: [number, number, number, number] } | { cx: number; cz: number; n: number; rx: number; rz: number })[] = [
  { cx: -240, cz: 180, n: 4, r: [-242, -238, 131, 229] },
  { cx: 0, cz: 60, n: 4, r: [-46, 46, 58.6, 62] },
  { cx: 201, cz: -245, n: 5, rx: 24, rz: 32 },
  // The night market, and the two halls of Chow Kit
  { cx: -240, cz: -60, n: 2, r: [-243.4, -236.6, -103, -17] },
  { cx: -254, cz: -300, n: 2, r: [-255.4, -252.6, -326, -272] },
  { cx: -226, cz: -300, n: 2, r: [-227.4, -224.6, -326, -272] },
];
const PLACES = [...BLOCKS.map((b) => ({ cx: b.cx, cz: b.cz, id: b.id })), ...WALKS.flatMap((w, i) => Array.from({ length: w.n }, () => ({ cx: w.cx, cz: w.cz, id: BLOCKS.length + i })))];

/** Distance along the Car Free Morning loop nearest to a point. */
/** After dark everybody wants to be at the pasar malam. */
const NIGHT = { cx: -240, cz: -60, id: BLOCKS.length + 3 };
const routeS = (x: number, z: number) => {
  let best = 0, d = 1e9;
  for (let s = 0; s < LOOP; s += 12) {
    const p = rectPoint(RX0, RX1, RZ0, RZ1, s), e = Math.hypot(p[0] - x, p[1] - z);
    if (e < d) (d = e), (best = s);
  }
  return best;
};

export class Crowd {
  readonly list: Npc[] = [];
  private rng = new Rng(17);
  private o = new THREE.Object3D();
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  private m = new THREE.Matrix4();
  private grip = new THREE.Matrix4().makeTranslation(HOLD.x, HOLD.y + HOLD.up, HOLD.z);
  private carFree = false;
  /** Night has fallen: the pasar malam fills up and its sellers take their places. */
  dark = false;
  private was = false;
  /** One row per person: skinning matrices, then colours. The GPU bends the shared bodies from it. */
  private data: Float32Array;
  private tex: THREE.DataTexture;
  private bodies = new Map<string, { mesh: THREE.Mesh; row: THREE.InstancedBufferAttribute; n: number }>();
  /** Within this distance people get their detailed bodies. */
  private crisp: number;
  private bike: THREE.InstancedMesh;
  private blob: THREE.InstancedMesh;
  private brolly: Fleet;
  /** Above a drizzle the umbrellas come out. */
  rain = 0;

  constructor(scene: THREE.Scene, n: number, body: THREE.Material, vendors: { x: number; z: number; a: number; kind?: Kind; late?: boolean }[]) {
    this.crisp = n < 40 ? 9 : n < 60 ? 13 : 17;
    this.data = new Float32Array(WIDE * 4 * n);
    this.tex = new THREE.DataTexture(this.data, WIDE, n, THREE.RGBAFormat, THREE.FloatType);
    const flowers = cloth('batik', 0xffffff, 0xffffff);
    for (const kind of KINDS)
      for (const lod of [0, 1]) {
        const list = parts(`npc/${kind}/${lod}`), nv = list.reduce((q, p) => q + p.nv, 0), ni = list.reduce((q, p) => q + p.idx.length, 0);
        const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), bone = new Uint8Array(nv * 4), w8 = new Uint8Array(nv * 4), slot = new Uint8Array(nv), idx = new Uint16Array(ni);
        let v = 0, i = 0;
        for (const p of list) {
          pos.set(p.pos, v * 3);
          nor.set(p.nor, v * 4);
          bone.set(p.bone!, v * 4);
          w8.set(p.w8!, v * 4);
          slot.fill(SLOTS.indexOf(p.slot), v, v + p.nv);
          for (const e of p.idx) idx[i++] = e + v;
          v += p.nv;
        }
        const g = new THREE.InstancedBufferGeometry(), row = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
        row.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
        g.setAttribute('aBone', new THREE.BufferAttribute(bone, 4));
        g.setAttribute('aW8', new THREE.BufferAttribute(w8, 4, true));
        g.setAttribute('aSlot', new THREE.BufferAttribute(slot, 1));
        g.setAttribute('aRow', row);
        g.setIndex(new THREE.BufferAttribute(idx, 1));
        const floral = kind === 'makcik' && lod === 0;
        const m = bend(new THREE.MeshLambertMaterial(), { uPose: { value: this.tex }, uCloth: { value: flowers } }, true, (s) => {
          s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aSlot; varying vec3 vCol; varying vec3 vRest; flat varying float vCloth;')
            .replace('vec3 transformed =', `vCol = texelFetch(uPose, ivec2(${BONES * 3} + int(aSlot), int(aRow)), 0).rgb; vRest = position; vCloth = aSlot;\nvec3 transformed =`);
          s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying vec3 vRest; flat varying float vCloth; uniform sampler2D uCloth;')
            .replace('#include <color_fragment>', `diffuseColor.rgb = vCol;${floral ? ' if (vCloth > .5 && vCloth < 2.5) { vec4 p = texture2D(uCloth, vRest.xy * 2.6); diffuseColor.rgb = mix(vCol, p.rgb, p.a * .62); }' : ''}`);
        });
        m.customProgramCacheKey = () => 'crowd' + floral;
        const mesh = new THREE.Mesh(g, m);
        mesh.frustumCulled = false;
        this.bodies.set(kind + lod, { mesh, row, n: 0 });
        scene.add(mesh);
      }
    this.brolly = new Fleet(scene, body, n, brolly(), brolly(true), 1.4, n < 40 ? 7 : 12, 90);
    const disc = new Geo();
    disc.quad([-0.5, 0.03, 0.5], [0.5, 0.03, 0.5], [0.5, 0.03, -0.5], [-0.5, 0.03, -0.5], 0xffffff);
    this.blob = new THREE.InstancedMesh(disc.build(), new THREE.MeshBasicMaterial({ color: 0x000000, map: poolTexture(), transparent: true, opacity: 0.5, depthWrite: false }), n);
    this.bike = new THREE.InstancedMesh(bikeGeo(), body, n);
    for (const im of [this.blob, this.bike]) {
      im.frustumCulled = false;
      scene.add(im);
    }
    for (let i = 0; i < n; i++) {
      const N: Npc = { role: 'walk', x: 0, z: 0, y: KERB, a: 0, v: this.rng.range(1, 1.7), ph: this.rng.range(0, TAU), block: 0, s: 0, dir: this.rng.chance(0.5) ? 1 : -1, lane: 0, scale: this.rng.range(0.93, 1.06), kind: 'abang', react: 0, tx: 0, tz: 0, ta: 0, paint: new THREE.Color(this.rng.pick(TOP)) };
      this.bike.setColorAt(i, N.paint);
      this.list.push(N);
      if (i < vendors.length) {
        Object.assign(N, { role: 'stand', x: vendors[i].x, z: vendors[i].z, a: vendors[i].a, late: vendors[i].late });
        this.style(N, i, vendors[i].kind ?? (['uncle', 'makcik', 'abang', 'makcik'] as Kind[])[i % 4]);
      } else this.spawn(N, 0, 0, 0, 900);
    }
  }

  /** New face, new clothes: everyone who walks into view is somebody else. */
  private style(n: Npc, i: number, kind: Kind) {
    n.kind = kind;
    const r = this.rng, c = new THREE.Color(), scarf = kind === 'makcik' || kind === 'atlet', top = r.pick(kind === 'uncle' ? [0xf4f1ea, 0x84a59d, 0x9db4c0, 0xc9ada7, 0x6d8ea0] : TOP);
    n.scale = r.range(0.96, 1.06) * (kind === 'makcik' || kind === 'kakak' || kind === 'atlet' ? 0.95 : 1);
    const cols = [r.pick(SKIN), top, kind === 'makcik' ? top : r.pick(kind === 'atlet' || kind === 'pelari' ? [0x1f2a36, 0x3a3f47, 0x14181f] : LOW), scarf ? r.pick(TUD) : kind === 'uncle' ? r.pick([0x8b8782, 0x2a2320]) : r.pick([0x17110f, 0x241a15, 0x3a2a20]), r.pick([0xf1f1ee, 0x2b2f36, 0x8a5a3c, 0xe2383f]), 0x120c0a, 0x8f4238, 0x1b1412];
    cols.forEach((v, k) => c.setHex(v).toArray(this.data, (i * WIDE + BONES * 3 + k) * 4));
  }

  private spawn(n: Npc, px: number, pz: number, min: number, max: number) {
    if (this.carFree && this.rng.chance(0.8)) {
      n.role = this.rng.chance(0.42) ? 'cycle' : 'jog';
      n.v = n.role === 'cycle' ? this.rng.range(5, 8) : this.rng.range(2.6, 4.4);
      n.lane = this.rng.range(1.8, 5.4) * (this.rng.chance(0.75) ? -1 : 1);
      n.dir = 1;
      // Everyone runs the loop the same way, so keep the pack around and ahead of the player.
      n.s = routeS(px, pz) + (min > 20 ? this.rng.range(75, 170) : this.rng.range(-20, 170));
      this.style(n, this.list.indexOf(n), this.rng.pick(SPORT));
      this.locate(n);
      return;
    }
    n.role = 'walk';
    this.style(n, this.list.indexOf(n), this.rng.pick(STROLL));
    n.v = this.rng.range(1, 1.7);
    n.lane = this.rng.range(-0.7, 0.9);
    n.dir = this.rng.chance(0.5) ? 1 : -1;
    for (let t = 0; t < 40; t++) {
      const b = this.dark && t < 14 && Math.hypot(NIGHT.cx - px, NIGHT.cz - pz) < 95 && this.rng.chance(0.62) ? NIGHT : this.rng.pick(PLACES);
      if (Math.hypot(b.cx - px, b.cz - pz) > max + 130) continue;
      n.block = b.id;
      n.s = this.rng.range(0, 1200);
      this.locate(n);
      const d = Math.hypot(n.x - px, n.z - pz);
      if (d > min && d < max) return;
    }
  }

  private locate(n: Npc) {
    let p: [number, number, number];
    if (n.role === 'walk') {
      const w = WALKS[n.block - BLOCKS.length];
      if (!w) {
        const b = BLOCKS[n.block], i = 9.7 + n.lane;
        p = rectPoint(b.x0 + i, b.x1 - i, b.z0 + i, b.z1 - i, n.s);
      } else if ('r' in w) p = rectPoint(w.r[0] - n.lane, w.r[1] + n.lane, w.r[2], w.r[3], n.s);
      else {
        const u = n.s / 28, rx = w.rx + n.lane * 2, rz = w.rz + n.lane * 2;
        p = [w.cx + Math.sin(u) * rx, w.cz + Math.cos(u) * rz, Math.atan2(Math.cos(u) * rx, -Math.sin(u) * rz)];
      }
      n.y = KERB;
    } else {
      const o = n.lane;
      p = rectPoint(RX0 - o, RX1 + o, RZ0 - o, RZ1 + o, n.s);
      n.y = 0;
    }
    n.x = p[0];
    n.z = p[1];
    const a = p[2] + (n.dir < 0 ? Math.PI : 0);
    n.a += Math.atan2(Math.sin(a - n.a), Math.cos(a - n.a)) * 0.2;
  }

  /** Takes people out of the crowd for an activity to move by hand: set x, y, z, a and v each frame. */
  hire(kinds: Kind[]): Npc[] {
    return kinds.map((k) => {
      const n = this.list.find((q) => q.role === 'walk' || q.role === 'jog' || q.role === 'cycle');
      if (!n) return null;
      this.style(n, this.list.indexOf(n), k);
      return Object.assign(n, { role: 'cast', react: 0, v: 0, riding: false, pose: null, y: KERB });
    }).filter((n): n is NonNullable<typeof n> => !!n);
  }
  /** Sends hired people back to their day, somewhere out of sight. */
  release(list: Npc[]) {
    for (const n of list) if (n.role === 'cast') (n.riding = false), (n.pose = null), this.spawn(n, n.x, n.z, 40, 110);
    list.length = 0;
  }
  /** 0 to 1: how much the onlookers are clapping along. */
  glee = 0;
  /** People stop and gather round. Call again with a longer list as the crowd grows; each arrives on foot from a few metres back. */
  gather(spots: { x: number; z: number; a: number; from?: [number, number] }[]) {
    const have = this.list.filter((n) => n.role === 'watch').length;
    for (const s of spots.slice(have)) {
      const n = this.list.find((q) => q.role === 'walk' || q.role === 'jog' || q.role === 'cycle');
      if (!n) return;
      const [fx, fz] = s.from ?? [s.x - Math.sin(s.a) * 7, s.z - Math.cos(s.a) * 7];
      this.style(n, this.list.indexOf(n), this.rng.pick(STROLL));
      Object.assign(n, { role: 'watch', x: fx, z: fz, y: KERB, tx: s.x, tz: s.z, ta: s.a, a: Math.atan2(s.x - fx, s.z - fz), v: this.rng.range(1.7, 2.5), react: 0 });
    }
  }
  /** Skip the walk: everyone is in place already. */
  settle() {
    for (const n of this.list) if (n.role === 'watch') (n.x = n.tx), (n.z = n.tz), (n.a = n.ta);
  }
  /** The show is over. */
  dismiss() {
    this.glee = 0;
    for (const n of this.list) if (n.role === 'watch') this.spawn(n, n.x, n.z, 40, 110);
  }

  private passed = 0;
  update(dt: number, t: number, player: { x: number; y: number; z: number; speed: number }, carFree: boolean) {
    if (carFree !== this.carFree) {
      this.carFree = carFree;
      for (const n of this.list) if (n.role !== 'stand' && n.role !== 'watch' && n.role !== 'cast') this.spawn(n, player.x, player.z, carFree ? 4 : 30, carFree ? 150 : 110);
    }
    if (this.dark !== this.was) {
      this.was = this.dark;
      if (this.dark && Math.hypot(NIGHT.cx - player.x, NIGHT.cz - player.z) < 95) this.list.forEach((n, i) => n.role === 'walk' && i % 2 && this.spawn(n, player.x, player.z, 24, 110));
    }
    // Runners the player has left behind rejoin further up the road, a few at a time.
    if (carFree && (this.passed -= dt) <= 0) {
      this.passed = 0.4;
      const me = routeS(player.x, player.z);
      const n = this.list.find((q) => (q.role === 'jog' || q.role === 'cycle') && ((((q.s - me) % LOOP) + LOOP * 1.5) % LOOP) - LOOP / 2 < -45);
      if (n) this.spawn(n, player.x, player.z, 55, 115);
    }
    for (const b of this.bodies.values()) b.n = 0;
    this.bike.count = 0;
    this.brolly.begin();
    this.list.forEach((n, i) => {
      const far = Math.hypot(n.x - player.x, n.z - player.z);
      let going = false;
      if (n.role === 'watch') {
        const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz), a = d > 0.08 ? Math.atan2(dx, dz) : n.ta;
        going = d > 0.08;
        if (going) {
          const m = Math.min(d, n.v * dt);
          n.x += (dx / d) * m;
          n.z += (dz / d) * m;
          n.ph += dt * n.v * 2.35;
        }
        n.a += Math.atan2(Math.sin(a - n.a), Math.cos(a - n.a)) * Math.min(1, dt * 7);
      } else if (n.role === 'cast') n.ph += dt * (n.riding ? n.v * 0.9 : n.v * (n.v > 2.6 ? 1.95 : 2.35));
      else if (n.role !== 'stand') {
        if (far > (n.role === 'walk' ? 125 : 210)) this.spawn(n, player.x, player.z, 55, 115);
        n.react = Math.max(0, n.react - dt);
        const wait = n.role === 'walk' && far < 1.5;
        if (!wait && n.react <= 0) {
          n.s += n.v * dt * n.dir;
          this.locate(n);
          n.ph += dt * (n.role === 'cycle' ? 7 : n.v * (n.role === 'jog' ? 1.95 : 2.35));
        } else {
          const a = Math.atan2(player.x - n.x, player.z - n.z);
          n.a += Math.atan2(Math.sin(a - n.a), Math.cos(a - n.a)) * Math.min(1, dt * 8);
        }
      }
      if (n.late && !this.dark) return void this.blob.setMatrixAt(i, this.zero);
      if (far > 170 || !Fleet.sees(n.x, n.y + 1, n.z, 3)) {
        this.blob.setMatrixAt(i, this.zero);
        return;
      }
      const o = this.o, cyc = n.role === 'cycle' || !!n.riding, idle = n.role === 'stand' || n.react > 0 || (n.role === 'walk' && far < 1.5);
      const clap = n.role === 'watch' && !going && this.glee > 0.12 + ((i * 7) % 10) * 0.08;
      const { g } = cyc ? poseRig('bike', t, n.ph, n.v) : n.pose ? poseRig(n.pose, t + i * 0.4, n.ph, n.v) : clap ? poseRig('clap', t + i * 0.13, 0) : poseRig('move', t + i * 1.7, n.ph, idle || (n.role === 'watch' && !going) ? 0 : n.v);
      if (n.react > 0) Object.assign(g, { aRx: -0.2, aRz: -2.75 + Math.sin(t * 12) * 0.28, fR: -0.35 });
      else if (n.role === 'stand') Object.assign(g, { aLx: -0.75, fL: -0.85, aRx: -0.8 + Math.sin(t * 2.2 + i) * 0.22, fR: -0.8 });
      const wet = this.rain > 0.25 && !cyc && !n.pose && n.role !== 'stand' && n.react <= 0 && i % 9 < 7;
      if (wet) reach(g as Rig, false, HOLD.x, HOLD.y, HOLD.z, 0.6, 1, 0.3);
      o.position.set(n.x, n.y, n.z);
      o.rotation.set(0, n.a, 0);
      o.scale.setScalar(n.scale);
      o.updateMatrix();
      solve(g as Rig, this.data, i * WIDE * 4, cyc ? -0.2 : 0, o.matrix);
      const b = this.bodies.get(n.kind + (far < this.crisp ? '0' : '1'))!;
      b.row.array[b.n++] = i;
      this.blob.setMatrixAt(i, o.matrix);
      if (wet) this.brolly.put(this.m.copy(o.matrix).multiply(this.grip), SHADES[this.list.indexOf(n) % SHADES.length]);
      if (cyc) {
        this.bike.setColorAt(this.bike.count, n.paint);
        this.bike.setMatrixAt(this.bike.count++, o.matrix);
        this.bike.instanceColor!.needsUpdate = true;
      }
    });
    this.brolly.end();
    this.bike.visible = this.bike.count > 0;
    for (const { mesh, row, n } of this.bodies.values()) {
      mesh.visible = n > 0;
      (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      row.needsUpdate = true;
    }
    this.tex.needsUpdate = true;
    this.bike.instanceMatrix.needsUpdate = this.blob.instanceMatrix.needsUpdate = true;
  }

  /** Nearest pedestrian the player could greet, and only in front when a heading is given. */
  near(x: number, z: number, r: number, face: number | null = null): Npc | null {
    let best: Npc | null = null, d = r;
    for (const n of this.list) {
      const e = Math.hypot(n.x - x, n.z - z);
      if (n.role === 'walk' && n.react <= 0 && e < d && (face === null || Math.sin(face) * (n.x - x) + Math.cos(face) * (n.z - z) > e * 0.2)) (d = e), (best = n);
    }
    return best;
  }
}
