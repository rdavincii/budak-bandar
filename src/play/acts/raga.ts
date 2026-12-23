import * as THREE from 'three';
import { clamp, damp, dampAngle, Rng } from '../../core/util';
import { KERB } from '../../world/layout';
import { Humanoid, type Pose } from '../humanoid';
import { Act, blob, cell, gear, medalFor, type Kit } from './act';

export const CIRCLE = { x: -155, z: -260, r: 3.3 };
export const RAGA_MARKS = [8, 16, 26] as const;
const CAP = 40, PERFECT = 0.12, GOOD = 0.27;
/** Which part of the body meets the ball, how high that is, and the colour of its ring. */
const WAYS: { pose: Pose; y: number; c: number; name: string }[] = [
  { pose: 'sepak', y: 0.5, c: 0xffc61a, name: 'Sepak!' },
  { pose: 'lutut', y: 0.98, c: 0x4fd1ff, name: 'Lutut!' },
  { pose: 'tanduk', y: 1.76, c: 0xff7fb0, name: 'Tanduk!' },
];
const seat = (a: number) => ({ x: CIRCLE.x + Math.sin(a) * CIRCLE.r, z: CIRCLE.z + Math.cos(a) * CIRCLE.r });
const HOME = seat(-Math.PI / 2);

interface Pal { man: Humanoid; x: number; z: number; kick: number; way: number }

/** Sepak raga: three friends, one rattan ball, and it must never touch the ground. */
export class Raga extends Act {
  /** Who the ball is flying to: 0 is the player. */
  to = 1;
  way = 0;
  /** Seconds since the last touch, and how long this pass takes. */
  u = 0;
  time = 1.4;
  readonly spot = new THREE.Vector3();
  readonly me = new THREE.Vector3(HOME.x, KERB, HOME.z);
  count = 0;
  lives = 3;
  streak = 0;
  private best = 0;
  private from = new THREE.Vector3();
  private lift = 2;
  private ball: THREE.Mesh;
  private shade: THREE.Mesh;
  /** A pale streak behind the ball, so it stands out against trees and towers. */
  private tail: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private path: THREE.Vector3[] = [];
  private ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private pals: Pal[];
  private rng = new Rng(Date.now() & 0xffff);
  private swing = 0;
  private rest = 0;
  private vel = new THREE.Vector3();
  private loose = false;
  private dead = 0;
  private walk = 0;
  private heading = Math.PI / 2;
  private out = 0;

  constructor(k: Kit) {
    super(k);
    this.focus.set(CIRCLE.x, KERB, CIRCLE.z);
    const wear = { board: 'maple', kart: 'red' };
    this.pals = ([[Math.PI * 0.19, { top: 'harimau', head: 'none', low: 'shorts' }, 0x8d5a3a], [Math.PI * 0.81, { top: 'rider', head: 'snapback', low: 'shorts' }, 0xe0ac7e]] as const).map(([a, w, skin]) => {
      const man = new Humanoid({ ...wear, ...w }, skin), p = seat(a);
      man.root.position.set(p.x, KERB, p.z);
      man.root.rotation.y = Math.atan2(CIRCLE.x - p.x, CIRCLE.z - p.z);
      man.snap('ready');
      this.root.add(man.root);
      return { man, ...p, kick: 0, way: 0 };
    });
    this.ball = gear(k, 'raga');
    this.ball.scale.setScalar(1.35);
    const dot = new THREE.SphereGeometry(0.12, 14, 10);
    for (let i = 0; i < 11; i++) {
      const m = new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.5 * (1 - i / 11), depthWrite: false }));
      m.scale.setScalar(1 - i * 0.07);
      m.userData.own = true;
      this.tail.push(m);
      this.root.add(m);
    }
    this.shade = blob(k, 0.3);
    const ring = (a: number, b: number, o: number) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false }));
      m.userData.own = true;
      m.visible = false;
      return m;
    };
    this.ring = ring(0.93, 1, 0.95);
    this.mark = ring(0.34, 0.44, 0.9);
    this.root.add(this.ball, this.shade, this.ring, this.mark);
    k.hud.setAct({ a: ['sepak', 'Sepak'], stick: true });
    this.serve();
  }

  /** A friend holds the ball and starts again. */
  private serve() {
    const p = this.pals[this.rng.int(0, 1)];
    this.loose = false;
    this.from.set(p.x, KERB + 0.6, p.z);
    p.kick = 1;
    p.way = 0;
    this.send(0);
  }
  private send(to: number) {
    this.to = to;
    this.u = 0;
    const hard = clamp(this.count / 30, 0, 1);
    this.time = (to ? 1.25 : 1.72) - hard * (to ? 0.3 : 0.52);
    this.lift = to ? 1.7 : 2.5 - hard * 0.7;
    if (to) {
      const p = this.pals[to - 1];
      this.way = this.rng.int(0, 2);
      this.spot.set(p.x, KERB, p.z);
    } else {
      this.way = this.count < 3 ? 0 : this.rng.int(0, 2);
      const r = this.rng.range(0.1, 0.55 + hard * 1.35), a = this.rng.range(0, 7);
      this.spot.set(HOME.x + Math.sin(a) * r * 0.8 - 0.1, KERB, HOME.z + Math.cos(a) * r);
      this.ring.material.color.set(WAYS[this.way].c);
      this.mark.material.color.set(WAYS[this.way].c);
    }
  }
  /** Seconds until the ball reaches the player's foot, knee or head. */
  get left() {
    return this.to === 0 && !this.loose ? this.time - this.u : 9;
  }
  kick() {
    if (this.rest > 0 || this.done || this.hold > 0) return;
    this.swing = 1;
    this.rest = 0.36;
    if (this.to !== 0 || this.loose) return;
    const e = Math.abs(this.left), d = Math.hypot(this.me.x - this.spot.x, this.me.z - this.spot.z);
    if (e > GOOD || d > 0.95) {
      if (e < 0.6) this.k.hud.combo(d > 0.95 ? 'Jauh!' : 'Awal!', d > 0.95 ? 'Stand on the ring' : 'Wait for the rings to meet', 'fail'), (this.out = 0.9);
      return;
    }
    const clean = e <= PERFECT && d < 0.6;
    this.count++;
    this.streak = clean ? this.streak + 1 : 0;
    this.best = Math.max(this.best, this.streak);
    this.k.sound.play('kick', clean ? 1.2 : 0.8);
    this.k.hud.combo(clean ? ['Cantik!', 'Kemas!', 'Padu!'][this.count % 3] : WAYS[this.way].name, clean && this.streak > 2 ? `${this.streak} clean in a row` : '', clean ? 'bank' : 'live');
    this.out = 0.8;
    if (this.count % 10 === 0) this.k.sound.play('clap');
    this.from.copy(this.ball.position);
    this.send(this.rng.int(1, 2));
  }

  step(dt: number, live: boolean) {
    const k = this.k, i = k.input, t = this.t;
    if (this.out > 0 && (this.out -= dt) <= 0) k.hud.combo('', '', 'off');
    this.rest = Math.max(0, this.rest - dt);
    this.swing = Math.max(0, this.swing - dt * 3);
    // Screen right is south here: the camera looks east across the circle
    const sx = live ? i.x : 0, sy = live ? i.y : 0, sp = 4.1;
    this.me.x = clamp(this.me.x + sy * sp * dt, HOME.x - 1.8, HOME.x + 2.2);
    this.me.z = clamp(this.me.z + sx * sp * dt, HOME.z - 2.3, HOME.z + 2.3);
    this.walk = damp(this.walk, Math.hypot(sx, sy) * sp, 12, dt);
    if (live && i.take('jump')) this.kick();

    const b = this.ball.position, W = WAYS[this.way], y1 = KERB + (this.to ? 0.75 : W.y);
    if (live && !this.loose) this.u += dt;
    if (!this.loose) {
      const u = clamp(this.u / this.time, 0, 1.2), ahead = this.to ? 0 : 0.3;
      const tx = this.spot.x + ahead, tz = this.spot.z;
      b.set(this.from.x + (tx - this.from.x) * u, this.from.y + (y1 - this.from.y) * u + 4 * this.lift * u * (1 - u), this.from.z + (tz - this.from.z) * u);
      this.vel.set((tx - this.from.x) / this.time, (y1 - this.from.y + 4 * this.lift * (1 - 2 * u)) / this.time, (tz - this.from.z) / this.time);
      if (this.to && this.u >= this.time) {
        const p = this.pals[this.to - 1];
        p.kick = 1;
        p.way = this.way;
        k.sound.play('kick', 0.6);
        this.from.copy(b);
        this.send(this.count > 5 && this.rng.chance(0.22) ? 3 - this.to : 0);
      } else if (!this.to && this.u > this.time + GOOD * 0.6) this.drop();
    } else {
      this.vel.y -= 9.8 * dt;
      b.addScaledVector(this.vel, dt);
      if (b.y < KERB + 0.11 && this.vel.y < 0) {
        b.y = KERB + 0.11;
        this.vel.y *= -0.45;
        this.vel.x *= 0.6;
        this.vel.z *= 0.6;
      }
      if (live && (this.dead -= dt) <= 0) this.lives > 0 ? this.serve() : this.finishUp();
    }
    this.path.unshift(b.clone());
    if (this.path.length > 24) this.path.length = 24;
    this.tail.forEach((m, i) => {
      const at = this.path[i * 2 + 2];
      m.visible = !!at && !this.loose;
      if (at) m.position.copy(at);
    });
    this.ball.rotation.x += dt * 5;
    this.ball.rotation.z += dt * 3;
    this.shade.position.set(b.x, KERB + 0.09, b.z);
    this.shade.scale.setScalar(clamp(1.5 - b.y * 0.22, 0.5, 1.5));

    const aim = this.to === 0 && !this.loose;
    this.ring.visible = this.mark.visible = aim;
    if (aim) {
      const u = clamp(this.left / this.time, 0, 1), near = Math.abs(this.left) < PERFECT;
      this.ring.position.set(this.spot.x, KERB + 0.1, this.spot.z);
      this.mark.position.copy(this.ring.position);
      this.ring.scale.setScalar(0.44 + u * 1.5);
      this.mark.scale.setScalar(near ? 1.25 : 1);
      this.mark.material.color.set(near ? 0xffffff : W.c);
    }

    const face = Math.atan2(b.x - this.me.x, b.z - this.me.z);
    this.heading = dampAngle(this.heading, clamp(face, 0.5, Math.PI - 0.5), 6, dt);
    const s = Math.sin((1 - this.swing) * Math.PI);
    k.player.stage(this.me.x, this.me.y, this.me.z, this.heading, this.swing > 0 ? W.pose : this.lives <= 0 ? 'bail' : this.walk > 0.8 ? 'move' : 'ready', dt, t, { speed: this.walk, k: s });
    for (const p of this.pals) {
      p.kick = Math.max(0, p.kick - dt * 3);
      p.man.animate(p.kick > 0 ? WAYS[p.way].pose : 'ready', dt, t + p.z, 0, 0, Math.sin((1 - p.kick) * Math.PI));
      p.man.root.rotation.y = dampAngle(p.man.root.rotation.y, Math.atan2(b.x - p.x, b.z - p.z), 5, dt);
    }
    const cx = this.me.x * 0.55 + HOME.x * 0.45, cz = this.me.z * 0.55 + HOME.z * 0.45;
    this.shoot(dt, cx - 4.7, 2.75, cz + 0.9, cx + 3.2, 1.45 + clamp(b.y - 2.2, 0, 2.5) * 0.24, cz - 0.1, 50, 4);
  }
  private drop() {
    this.loose = true;
    this.lives--;
    this.streak = 0;
    this.dead = 1.5;
    this.k.sound.play('miss');
    this.k.hud.combo('Jatuh!', this.lives ? `${this.lives} ${this.lives > 1 ? 'chances' : 'chance'} left` : '', 'fail');
    this.out = 1.3;
  }
  private finishUp() {
    const m = medalFor(this.count, RAGA_MARKS);
    this.end({ medal: m, best: this.count, big: `${this.count} touches`, note: m ? `Cleanest run: ${this.best} in a row.` : `Gangsa needs ${RAGA_MARKS[0]}. Stand on the ring and tap as the two circles meet.` });
  }
  panel() {
    if (this.count >= CAP && this.lives > 0) (this.lives = 0), (this.dead = 0.4), (this.loose = true);
    return cell('Sentuhan', String(this.count)) + cell('Bola', '●'.repeat(Math.max(0, this.lives)) || '0', this.lives < 2 ? 'hot' : '') + cell('Next', String(RAGA_MARKS.find((q) => q > this.count) ?? CAP));
  }
  dispose() {
    this.k.hud.setAct(null);
    this.k.hud.combo('', '', 'off');
    for (const p of this.pals) p.man.dispose();
    super.dispose();
  }
}
