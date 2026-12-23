import * as THREE from 'three';
import { clamp, damp, dampAngle, fmtTime, Rng, TAU } from '../../core/util';
import { posed, glossGeo } from '../../world/solid';
import { poseRig } from '../rig';
import { Act, cell, gear, type Kit } from './act';

export const LAKE = { x: -360, z: 300, rx: 24, rz: 16 };
/** Seconds for bronze, silver and gold. */
export const BOAT_MARKS = [80, 62, 50] as const;
const Y = 0.2, N = 14, JETS = [[-366, 300], [-352, 303]] as const, START = { x: -366, z: 290.6 };
const inside = (x: number, z: number, m: number) => Math.hypot((x - LAKE.x) / (LAKE.rx - m), (z - LAKE.z) / (LAKE.rz - m));

/** Pedal a swan boat round the lake and fish out the plastic bottles. */
export class Perahu extends Act {
  readonly p = new THREE.Vector3(START.x, 0, START.z);
  heading = 0.25;
  speed = 0;
  time = 0;
  got = 0;
  readonly bottles: { x: number; z: number; a: number; got: number }[] = [];
  readonly ducks: { m: THREE.Mesh; cx: number; cz: number; r: number; s: number; ph: number; shy: number }[] = [];
  private boat = new THREE.Group();
  private bodies: THREE.InstancedMesh;
  private caps: THREE.InstancedMesh;
  private halo: THREE.InstancedMesh;
  private wakes: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number }[] = [];
  private lap = 0;
  private yaw = 0.25;
  private turn = 0;
  private bump = 0;
  private out = 0;
  private wait = 0;
  private o = new THREE.Object3D();
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(k: Kit) {
    super(k);
    this.focus.copy(this.p);
    const env = k.world.mats.gloss.envMap;
    this.boat.add(gear(k, 'angsa'));
    // Kak Mira pedals along in the other seat
    const mira = new THREE.Mesh(glossGeo(posed('npc/kakak/0', poseRig('kayuh', 0, 0.4, 1).g, 0, new THREE.Matrix4(), { skin: 0xe0ac7e, top: 0xffc61a, low: 0x2b3a55, hair: 0x241a15, eye: 0x120c0a, lip: 0xb04a50, brow: 0x1b1412, shoe: 0xf4f6f7, sole: 0xf4f6f7 })), k.world.mats.gloss);
    mira.position.set(-0.25, 0, -0.36);
    mira.castShadow = true;
    this.boat.add(mira);
    this.root.add(this.boat);

    const r = new Rng(Date.now() & 0xffff);
    let guard = 0;
    while (this.bottles.length < N && guard++ < 2000) {
      const a = r.range(0, TAU), q = Math.sqrt(r.range(0.02, 1)), x = LAKE.x + Math.sin(a) * q * (LAKE.rx - 2.4), z = LAKE.z + Math.cos(a) * q * (LAKE.rz - 2.4), gap = guard < 900 ? 5.4 : 3.6;
      if (Math.hypot(x - START.x, z - START.z) < 5 || JETS.some((j) => Math.hypot(x - j[0], z - j[1]) < 3) || this.bottles.some((b) => Math.hypot(b.x - x, b.z - z) < gap)) continue;
      this.bottles.push({ x, z, a: r.range(0, TAU), got: 0 });
    }
    const outline = [[0.001, 0], [0.052, 0.004], [0.058, 0.02], [0.054, 0.05], [0.058, 0.075], [0.054, 0.1], [0.058, 0.13], [0.056, 0.17], [0.04, 0.215], [0.02, 0.245], [0.018, 0.262]].map(([x, y]) => new THREE.Vector2(x, y));
    const inst = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const q = new THREE.InstancedMesh(g, m, N);
      q.frustumCulled = false;
      q.userData.own = true;
      this.root.add(q);
      return q;
    };
    this.bodies = inst(new THREE.LatheGeometry(outline, 20).scale(1.7, 1.7, 1.7), new THREE.MeshStandardMaterial({ color: 0x9fdcf5, roughness: 0.12, transparent: true, opacity: 0.8, envMap: env, envMapIntensity: 1.6 }));
    this.bodies.castShadow = true;
    this.caps = inst(new THREE.CylinderGeometry(0.038, 0.038, 0.045, 16).translate(0, 0.462, 0), new THREE.MeshStandardMaterial({ color: 0xe2383f, roughness: 0.4, envMap: env }));
    this.halo = inst(new THREE.RingGeometry(0.62, 0.76, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd84d, transparent: true, opacity: 0.85, depthWrite: false }));
    for (let i = 0; i < 5; i++) {
      const m = gear(k, 'itik', i % 2 ? 0x8a6a4a : 0xffffff);
      m.scale.setScalar(1.35);
      this.root.add(m);
      this.ducks.push({ m, cx: LAKE.x + r.range(-13, 13), cz: LAKE.z + r.range(-7, 7), r: r.range(2.2, 4.4), s: r.range(0.18, 0.34) * (i % 2 ? 1 : -1), ph: r.range(0, TAU), shy: 0 });
    }
    const wg = new THREE.RingGeometry(0.72, 0.8, 40).rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      m.userData.own = true;
      this.root.add(m);
      this.wakes.push({ m, t: 9 });
    }
    k.scene.getObjectByName('moored')!.visible = false;
    k.hud.setAct({ stick: true });
  }

  step(dt: number, live: boolean) {
    const k = this.k, i = k.input, p = this.p, t = this.t;
    if (this.out > 0 && (this.out -= dt) <= 0) k.hud.combo('', '', 'off');
    if (live) this.time += dt;
    const m = live && this.got < N ? Math.hypot(i.x, i.y) : 0;
    let want = this.heading;
    if (m > 0.05) want = this.yaw + Math.atan2(-i.x, i.y);
    const d = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)), rate = clamp(d * 2.6, -1.75, 1.75) * Math.min(1, m * 1.4);
    this.turn = damp(this.turn, rate, 5, dt);
    this.heading += this.turn * dt;
    this.bump = Math.max(0, this.bump - dt);
    const push = m * Math.max(0.15, Math.cos(d)) * (this.bump > 0 ? 0.4 : 1);
    this.speed += (push * 3.9 - this.speed * 0.95) * dt;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    p.x += fx * this.speed * dt;
    p.z += fz * this.speed * dt;
    // Banks of the lake
    const e = inside(p.x, p.z, 1.35);
    if (e > 1) {
      p.x = LAKE.x + (p.x - LAKE.x) / e;
      p.z = LAKE.z + (p.z - LAKE.z) / e;
      this.speed *= 1 - Math.min(1, dt * 2.2);
    }
    for (const [jx, jz] of JETS) {
      const x = p.x - jx, z = p.z - jz, q = Math.hypot(x, z);
      if (q < 1.7) {
        p.x = jx + (x / (q || 1)) * 1.7;
        p.z = jz + (z / (q || 1)) * 1.7;
        if (this.bump <= 0) this.hit('Basah!', 'The fountain soaked you', 'splash');
      }
    }
    for (const u of this.ducks) {
      u.shy = Math.max(0, u.shy - dt);
      u.ph += u.s * dt * (u.shy > 0 ? 4 : 1);
      const x = u.cx + Math.sin(u.ph) * u.r, z = u.cz + Math.cos(u.ph) * u.r * 0.7, a = Math.atan2(Math.cos(u.ph) * u.s, -Math.sin(u.ph) * 0.7 * u.s);
      u.m.position.set(x, Y - 0.015 + Math.sin(t * 2.4 + u.r) * 0.012, z);
      u.m.rotation.set(0, a, Math.sin(t * 9) * (u.shy > 0 ? 0.12 : 0.02));
      if (live && u.shy <= 0 && Math.hypot(x - p.x - fx * 0.5, z - p.z - fz * 0.5) < 1.15) {
        u.shy = 2.5;
        this.time += 2;
        this.hit('Kuek kuek!', 'Mind the ducks, +2 s', 'deny');
      }
    }
    this.bottles.forEach((b, n) => {
      if (b.got) b.got += dt * 3.2;
      else if (live && (Math.hypot(b.x - p.x - fx * 0.6, b.z - p.z - fz * 0.6) < 1.35 || Math.hypot(b.x - p.x + fx * 0.5, b.z - p.z + fz * 0.5) < 1.25)) {
        b.got = 0.001;
        this.got++;
        k.sound.play('coin');
        if (this.got === N) this.last();
      }
      const o = this.o, u = Math.min(1, b.got);
      if (b.got > 1) {
        for (const q of [this.bodies, this.caps, this.halo]) q.setMatrixAt(n, this.zero);
        return;
      }
      // Fished out: it hops into the boat
      o.position.set(b.x + (p.x - b.x) * u, Y + 0.02 + Math.sin(t * 2 + b.a * 3) * 0.02 + Math.sin(u * Math.PI) * 1.5 + u * 0.6, b.z + (p.z - b.z) * u);
      o.rotation.set(Math.PI / 2 - 0.2 + Math.sin(t * 1.7 + b.a) * 0.12, b.a + t * 0.15 + u * 5, 0, 'YXZ');
      o.scale.setScalar(1);
      o.updateMatrix();
      this.bodies.setMatrixAt(n, o.matrix);
      this.caps.setMatrixAt(n, o.matrix);
      o.position.set(b.x, Y + 0.02, b.z);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(u ? 0 : 1 + Math.sin(t * 4 + b.a) * 0.1);
      o.updateMatrix();
      this.halo.setMatrixAt(n, o.matrix);
    });
    for (const q of [this.bodies, this.caps, this.halo]) q.instanceMatrix.needsUpdate = true;

    this.lap += this.speed * dt;
    if (this.lap > 0.85) {
      this.lap = 0;
      const w = this.wakes.reduce((a, b) => (a.t > b.t ? a : b));
      w.t = 0;
      w.m.position.set(p.x - fx * 1.1, Y + 0.012, p.z - fz * 1.1);
    }
    for (const w of this.wakes) {
      w.t += dt;
      w.m.material.opacity = Math.max(0, 0.34 - w.t * 0.2);
      w.m.scale.setScalar(0.8 + w.t * 1.5);
    }
    const bob = Math.sin(t * 1.9) * 0.025, sway = Math.sin(t * 1.3) * 0.02 - this.turn * 0.04, pedal = Math.sin(t * 8) * 0.02 * Math.min(1, this.speed);
    this.boat.position.set(p.x, Y - 0.34 + bob, p.z);
    this.boat.rotation.set(pedal * 0.4, this.heading, sway, 'YXZ');
    const c = Math.cos(this.heading), s = Math.sin(this.heading), seat = 0.25, aft = -0.36;
    k.player.stage(p.x + c * seat + s * aft, this.boat.position.y, p.z - s * seat + c * aft, this.heading, this.got >= N ? 'peace' : 'kayuh', dt, t, { speed: this.speed * 0.8, steer: clamp(this.turn, -1, 1) });
    if (this.got >= N) k.player.human.root.position.y = 0;
    this.yaw = dampAngle(this.yaw, this.heading, 1.5, dt);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    this.shoot(dt, p.x - sy * 7.2, 4.6, p.z - cy * 7.2, p.x + sy * 2.6, 0.9, p.z + cy * 2.6, 56, 5);
    this.hiss = clamp(this.speed / 9, 0, 0.35);
    this.focus.copy(p);
    if (this.got >= N && live && (this.wait += dt) > 1.7) this.finishUp();
    else if (live && this.time > 150) this.finishUp();
  }
  private last() {
    this.k.sound.play('clap');
    this.k.hud.combo('Tasik bersih!', fmtTime(this.time), 'bank');
    this.out = 3;
  }
  private hit(a: string, b: string, s: 'splash' | 'deny') {
    this.speed *= 0.25;
    this.bump = 0.9;
    this.k.sound.play(s);
    this.k.hud.combo(a, b, 'fail');
    this.out = 1.2;
  }
  private finishUp() {
    // The clock stops with the last bottle, not after the wave
    const s = this.time - this.wait, all = this.got >= N, m = all ? BOAT_MARKS.filter((q) => s <= q).length : 0;
    this.end({ medal: m, best: all ? s : null, big: all ? fmtTime(s) : `${this.got} of ${N}`, note: m === 3 ? 'The ducks approve.' : all ? `Next medal at ${fmtTime(BOAT_MARKS[m])}. Plan a loop so you never turn back.` : 'Time is up. Sweep the outside first, then the middle.' });
  }
  panel() {
    return cell('Masa', fmtTime(this.time - this.wait), this.time > BOAT_MARKS[2] ? 'hot' : '') + cell('Botol', `${this.got}/${N}`) + cell('Emas', fmtTime(BOAT_MARKS[2]));
  }
  dispose() {
    this.k.scene.getObjectByName('moored')!.visible = true;
    this.k.hud.setAct(null);
    this.k.hud.combo('', '', 'off');
    super.dispose();
  }
}
