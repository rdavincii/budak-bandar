import * as THREE from 'three';
import { clamp } from '../../core/util';
import { cell, Desk, gear, medalFor, type Kit } from './act';

export const DART_MARKS = [9, 14, 19] as const;
const BX = -245.6, Y = 0.14, BZ = -72, DARTS = 10;
/** The board faces the walkway: u runs along it, v is height. */
const spot = (u: number, v: number, out = 0.42) => new THREE.Vector3(BX + out, Y + v, BZ - u);
interface Bal { m: THREE.Mesh; u: number; v: number; r: number; pts: number; sway: number; pop: number; ph: number }

/** Balloon darts at the pasar malam: the hand never stops shaking, so throw as it crosses. */
export class Damak extends Desk {
  darts = DARTS;
  points = 0;
  popped = 0;
  private bal: Bal[] = [];
  private aimU = 0;
  private aimV = 0;
  private offU = 0;
  private offV = 0;
  private fly: { m: THREE.Mesh; to: THREE.Vector3; from: THREE.Vector3; t: number; b: Bal | null } | null = null;
  private throw_ = 0;
  private wait = 0;
  private scraps: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];

  constructor(k: Kit) {
    super(k, 'damak', { a: ['dart', 'Baling'], stick: true });
    this.focus.set(BX, Y, BZ);
    this.box(0.1, 2.36, 3.46, 0x1c3f94, BX + 0.3, Y + 0.58, BZ);
    for (let i = 0; i < 6; i++) this.box(0.012, 2.3, 0.05, 0x2f57b8, BX + 0.352, Y + 0.6, BZ - 1.44 + i * 0.576);
    // Its own little stall: posts, a counter along the bottom and a striped awning
    for (const s of [-1, 1]) this.box(0.09, 3.2, 0.09, 0xf2f0e8, BX + 0.24, Y, BZ + s * 1.78);
    this.box(0.5, 0.52, 3.6, 0xd3222a, BX + 0.12, Y, BZ);
    this.box(0.56, 0.05, 3.7, 0xf2f0e8, BX + 0.12, Y + 0.52, BZ);
    for (let i = 0; i < 8; i++) (this.box(1.05, 0.04, 0.47, i % 2 ? 0xfbf7ee : 0xd3222a, BX + 0.62, Y + 3.12, BZ - 1.65 + i * 0.47).rotation.z = -0.2);
    const tones = [0xe2383f, 0xffc61a, 0x38c172, 0x2aa9e0, 0xff7fb0, 0xff7f11];
    for (let i = 0; i < 18; i++) {
      const row = Math.floor(i / 6), gold = i === 3 || i === 13, small = row === 2;
      const m = gear(k, 'belon', gold ? 0xf4c430 : tones[(i * 5 + row) % 6]), s = gold ? 0.72 : small ? 0.85 : 1.15;
      m.scale.setScalar(s);
      this.root.add(m);
      this.bal.push({ m, u: -1.34 + (i % 6) * 0.536, v: 1.12 + row * 0.62, r: 0.135 * s, pts: gold ? 5 : small ? 2 : 1, sway: row === 1 ? 0.2 : 0, pop: 0, ph: i });
      if (gold) {
        const st = this.own(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 32).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff1b0 })));
        m.userData.ring = st;
      }
    }
    const bit = new THREE.CircleGeometry(0.035, 5);
    for (let i = 0; i < 20; i++) {
      const m = this.own(new THREE.Mesh(bit, this.mat(0xffffff, 0.5, 0, { side: THREE.DoubleSide })));
      m.visible = false;
      this.scraps.push({ m, v: new THREE.Vector3(), t: 9 });
    }
    this.person(BX + 1.9, Y, BZ + 1.95, 1.2, 9);
    this.el.innerHTML = '<div class="sight"><i></i></div><div class="prize"><span>Big 1</span><span>Small 2</span><span class="g">Gold 5</span></div>';
  }
  private toss() {
    if (this.fly || this.darts <= 0 || this.wait > 0) return;
    this.darts--;
    this.throw_ = 1;
    const m = gear(this.k, 'damak', 0xe2383f), to = spot(this.aimU, this.aimV, 0.36);
    m.scale.setScalar(1.5);
    this.root.add(m);
    this.fly = { m, to, from: new THREE.Vector3(BX + 3.1, Y + 1.5, BZ + 0.25), t: 0, b: null };
    this.k.sound.play('dart');
  }
  private land() {
    const f = this.fly!, b = this.bal.filter((q) => !q.pop).map((q) => ({ q, d: Math.hypot(q.m.position.z - f.to.z, q.m.position.y - f.to.y) / q.r })).sort((a, z) => a.d - z.d)[0];
    this.fly = null;
    this.wait = 0.25;
    if (!b || b.d > 1.12) {
      this.k.sound.play('land');
      this.shout('Tak kena', b && b.d < 1.7 ? 'So close' : 'Throw as the ring crosses a balloon', 'live', 0.8);
    } else {
      const q = b.q;
      q.pop = 0.01;
      f.m.removeFromParent();
      this.points += q.pts;
      this.popped++;
      this.k.sound.play('pop');
      if (q.pts === 5) this.k.sound.play('wow');
      this.shout(q.pts === 5 ? 'Emas! +5' : `Pop! +${q.pts}`, b.d < 0.35 ? 'Dead centre' : '', 'bank', 0.8);
      const col = new THREE.Color(q.pts === 5 ? 0xf4c430 : [0xe2383f, 0xffc61a, 0x38c172, 0x2aa9e0, 0xff7fb0, 0xff7f11][(q.ph * 5 + Math.floor(q.ph / 6)) % 6]);
      for (const s of this.scraps) {
        s.t = 0;
        s.m.visible = true;
        s.m.position.copy(q.m.position);
        (s.m.material as THREE.MeshStandardMaterial).color.copy(col);
        s.v.set(this.rng.range(0.4, 2.4), this.rng.range(-0.6, 2), this.rng.range(-1.6, 1.6));
      }
    }
  }
  step(dt: number, live: boolean) {
    const k = this.k, t = this.t, tired = 1 + (DARTS - this.darts) * 0.055;
    this.tidy(dt);
    this.wait = Math.max(0, this.wait - dt);
    if (live) {
      // The stick leads the hand, and the hand wanders round it
      this.offU = clamp(this.offU + k.input.x * dt * 1.7, -1.5, 1.5);
      this.offV = clamp(this.offV + k.input.y * dt * 1.4, -0.9, 0.85);
      if (k.input.take('jump')) this.toss();
    }
    const q = t * 1.25 * tired;
    this.aimU = this.offU + (Math.sin(q * 1.7) * 0.32 + Math.sin(q * 2.9 + 1) * 0.12) * tired;
    this.aimV = 1.72 + this.offV + (Math.sin(q * 2.3 + 0.6) * 0.24 + Math.cos(q * 1.1) * 0.13) * tired;
    if (this.fly) {
      const f = this.fly, u = Math.min(1, (f.t += dt / 0.24));
      f.m.position.lerpVectors(f.from, f.to, u);
      f.m.position.y += Math.sin(u * Math.PI) * 0.12;
      f.m.rotation.set(0, 0, Math.PI / 2);
      if (u >= 1) this.land();
    }
    for (const b of this.bal) {
      if (b.pop) {
        b.pop += dt;
        b.m.visible = false;
        if (b.m.userData.ring) b.m.userData.ring.visible = false;
        continue;
      }
      b.m.position.copy(spot(b.u + Math.sin(t * 1.3) * b.sway, b.v + Math.sin(t * 2 + b.ph) * 0.012, 0.5));
      b.m.rotation.z = Math.sin(t * 1.7 + b.ph) * 0.06;
      if (b.m.userData.ring) b.m.userData.ring.position.copy(b.m.position), b.m.userData.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.1);
    }
    for (const s of this.scraps) {
      if (s.t > 0.8) continue;
      s.t += dt;
      s.v.y -= 7 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.set(s.t * 9, s.t * 7, 0);
      s.m.visible = s.t < 0.8;
    }
    this.throw_ = Math.max(0, this.throw_ - dt * 2.6);
    k.player.stage(BX + 3.5, Y, BZ + 0.62, -Math.PI / 2, 'lontar', dt, t, { k: this.throw_ > 0.2 ? 1 : 0, steer: 0 });
    const p = spot(this.aimU, this.aimV), s = this.at(p.x, p.y, p.z), e = this.el.querySelector<HTMLElement>('.sight')!;
    e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
    e.hidden = !!this.fly || this.darts <= 0;
    this.shoot(dt, BX + 5, Y + 2, BZ - 0.75, BX, Y + 1.62, BZ - 0.12, 46, 5);
    if (this.darts <= 0 && !this.fly && this.wait <= 0 && !this.done && (this.last += dt) > 0.9) this.close();
  }
  private last = 0;
  private close() {
    const m = medalFor(this.points, DART_MARKS);
    this.end({ medal: m, best: this.points, big: `${this.points} points`, note: m ? `${this.popped} balloons. The bear is yours, but it does not fit in your bag.` : 'Move the ring with the stick, and throw just before it reaches the balloon.' });
  }
  panel() {
    return cell('Darts', '●'.repeat(this.darts) || '0', this.darts < 3 ? 'hot' : '') + cell('Mata', String(this.points)) + cell('Next', String(DART_MARKS.find((q) => q > this.points) ?? 'Max'));
  }
}
