import * as THREE from 'three';
import { clamp, damp } from '../../core/util';
import { cell, Desk, gauge, gear, medalFor, type Kit } from './act';

export const ROCKET_MARKS = [50, 85, 115] as const;
const X = 177.5, Y = 0.14, Z = -214, TRIES = 3, RED = 9, S = 1.9;
/** How well a bottle flies for the water in it: a third full is best, as every school team finds out. */
const lift = (w: number) => Math.max(0.06, (w / 0.34) ** 1.2 * Math.exp(1.2 * (1 - w / 0.34)) * (w > 0.85 ? 0.5 : 1));

/** Water rocket outside Petrosains: how much water, how much air, and a steady hand on the way up. */
export class Roket extends Desk {
  phase: 'fill' | 'fly' | 'fall' | 'boom' = 'fill';
  tries = 0;
  water = 0.7;
  /** Bar on the gauge. */
  air = 0;
  best = 0;
  /** Heights so far. */
  marks: string[] = [];
  h = 0;
  private v = 0;
  private tilt = 0;
  private drift = 0;
  private burn = 0;
  private wait = 0;
  private pump = 0;
  private x = X;
  private rocket: THREE.Mesh;
  private jet: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  private chute: THREE.Mesh;
  private fill: HTMLElement;
  private dial: HTMLElement;

  constructor(k: Kit) {
    super(k, 'roket', { a: ['drop', 'Pam'], c: ['rocket', 'Lancar'], stick: false });
    this.focus.set(X, Y, Z);
    this.rocket = gear(k, 'roket', 0xe2383f);
    this.rocket.scale.setScalar(S);
    this.root.add(this.rocket);
    // Launch frame, hose and a foot pump
    const steel = this.mat(0xc9d1d8, 0.25, 0.9);
    this.box(0.9, 0.06, 0.9, 0x2b3a5c, X, Y, Z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78, r = this.own(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.25, 14).translate(0, 0.62, 0), steel));
      r.position.set(X + Math.cos(a) * 0.27, Y + 0.05, Z + Math.sin(a) * 0.27);
    }
    const ring = this.own(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.016, 10, 40).rotateX(Math.PI / 2), steel));
    ring.position.set(X, Y + 0.98, Z);
    const hose = this.own(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.1, 0.1], [-0.5, 0.03, 0.7], [-1.3, 0.03, 0.4], [-1.75, 0.05, 0.12]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 40, 0.022, 10), this.mat(0x1d1f23, 0.6)));
    hose.position.set(X, Y, Z);
    this.box(0.16, 0.05, 0.44, 0x1d1f23, X - 1.8, Y, Z);
    this.box(0.09, 0.62, 0.09, 0xffc61a, X - 1.8, Y + 0.05, Z);
    this.chute = this.own(new THREE.Mesh(new THREE.SphereGeometry(0.9, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), this.mat(0xffc61a, 0.6, 0, { side: THREE.DoubleSide })));
    this.chute.visible = false;
    const wet = this.mat(0xd9f1fb, 0.1, 0, { transparent: true, opacity: 0.75 }), dg = new THREE.SphereGeometry(0.09, 10, 8);
    for (let i = 0; i < 46; i++) {
      const m = this.own(new THREE.Mesh(dg, wet));
      m.visible = m.castShadow = false;
      this.jet.push({ m, v: new THREE.Vector3(), t: 9 });
    }
    k.world.crowd.gather([[3.4, 3.2], [2.2, 4.2], [4.6, 2], [0.6, 4.6], [-1.6, 4.4]].map(([x, z]) => ({ x: X + x, z: Z + z, a: Math.atan2(-x, -z), from: [X + x * 2.2, Z + z * 2.4] as [number, number] })));
    this.el.innerHTML = `<div class="lab"><div class="btl"><i></i><b></b></div><div class="wt dk"><button data-k="up"><b>Water +</b></button><button data-k="dn"><b>Water −</b></button></div><div class="dial"><i></i><b></b></div></div>`;
    this.fill = this.el.querySelector('.btl i')!;
    this.dial = this.el.querySelector('.dial i')!;
    this.gauges();
  }
  private gauges() {
    this.fill.style.height = `${this.water * 100}%`;
    this.el.querySelector('.btl b')!.textContent = `${Math.round(this.water * 100)}%`;
    this.dial.style.transform = `rotate(${-120 + clamp(this.air / 11, 0, 1) * 240}deg)`;
    this.el.querySelector('.dial b')!.textContent = `${this.air.toFixed(1)} bar`;
    this.el.querySelector('.lab')!.classList.toggle('hot', this.air > RED);
  }
  protected tap(k: string) {
    if (this.phase !== 'fill') return;
    this.water = clamp(this.water + (k === 'up' ? 0.05 : -0.05), 0, 1);
    this.k.sound.play('ui');
    this.gauges();
  }
  private launch() {
    if (this.air < 1) return this.shout('No air yet', 'Tap Pam to pump it up', 'live', 1);
    this.phase = 'fly';
    this.burn = 0.32 + this.water * 0.5;
    this.v = 0;
    this.h = 0;
    this.tilt = this.rng.range(-0.05, 0.05);
    this.drift = this.rng.pick([-1, 1]) * this.rng.range(0.25, 0.5);
    this.k.sound.play('whoosh');
    this.k.hud.setAct({ stick: true });
    this.el.classList.add('shut');
  }
  private burst() {
    this.phase = 'boom';
    this.wait = 1.8;
    this.k.sound.play('pop');
    this.k.sound.play('bail');
    this.shout('Meletup!', 'Too much air. That try is gone.', 'fail', 1.8);
    this.spray(46, 3.6);
    this.marks.push('0');
  }
  private spray(n: number, k: number) {
    for (const q of this.jet) {
      if (q.t < 1 || n <= 0) continue;
      n--;
      q.t = 0;
      q.m.visible = true;
      q.m.position.set(this.x + this.rng.range(-0.1, 0.1), Y + 0.1 + this.h + this.rng.range(0, 0.3), Z + this.rng.range(-0.1, 0.1));
      q.v.set(this.rng.range(-1, 1) * k * 0.5, this.phase === 'boom' ? this.rng.range(0, 1) * k : -k, this.rng.range(-1, 1) * k * 0.5);
    }
  }
  step(dt: number, live: boolean) {
    const k = this.k, i = k.input, t = this.t;
    this.tidy(dt);
    this.pump = Math.max(0, this.pump - dt * 4);
    if (this.phase === 'fill' && live) {
      if (i.take('jump')) {
        this.air += 0.62;
        this.pump = 1;
        k.sound.play('step');
        if (this.air > RED && this.rng.chance((this.air - RED) * 0.55)) this.burst();
      } else if (i.take('mode')) this.launch();
      this.air = Math.max(0, this.air - dt * 0.22);
      this.gauges();
    }
    if (this.phase === 'fly') {
      const push = this.burn > 0 ? 128 * Math.sqrt(this.air / 9) * lift(this.water) : 0;
      if (this.burn > 0) {
        this.burn -= dt;
        this.spray(4, 11);
        this.hiss = 0.8;
      } else this.hiss = damp(this.hiss, 0.15, 3, dt);
      // The wind leans on it; a nudge of the stick straightens it out
      this.drift += this.rng.range(-1, 1) * dt * 2.2;
      this.tilt += (this.drift * 0.55 + this.tilt * 0.9 + i.x * 1.7) * dt * (this.v > 2 ? 1 : 0.3);
      this.tilt = clamp(this.tilt, -1.2, 1.2);
      const up = Math.cos(this.tilt);
      this.v += (push * up - 9.8 - 0.0035 * this.v * Math.abs(this.v) * (1 + Math.abs(this.tilt) * 2.5)) * dt;
      this.h = Math.max(0, this.h + this.v * dt);
      this.x += Math.sin(this.tilt) * Math.max(2, this.v) * dt * 0.6;
      if (this.v < 0) {
        this.phase = 'fall';
        this.wait = 3.2;
        const m = Math.round(this.h);
        this.best = Math.max(this.best, m);
        this.marks.push(String(m));
        k.sound.play(m >= ROCKET_MARKS[0] ? 'clap' : 'back');
        this.chute.visible = true;
        this.shout(`${m} metres!`, m >= ROCKET_MARKS[2] ? 'Higher than the trees, the train and your teacher' : lift(this.water) < 0.75 ? (this.water > 0.4 ? 'Heavy. Try less water' : 'Too light. Try a little more water') : this.air < 7.5 ? 'Good mix. Now more air' : 'Good mix. Keep it straight', m >= ROCKET_MARKS[0] ? 'bank' : 'live', 3);
      }
    } else if (this.phase === 'fall') {
      this.hiss = damp(this.hiss, 0, 3, dt);
      this.h = Math.max(0, this.h - 3.2 * dt);
      this.tilt = damp(this.tilt, Math.sin(t * 1.8) * 0.2, 2, dt);
      if ((this.wait -= dt) <= 0) this.again();
    } else if (this.phase === 'boom' && (this.wait -= dt) <= 0) this.again();
    for (const q of this.jet) {
      if (q.t > 1) continue;
      q.t += dt;
      q.v.y -= 9 * dt;
      q.m.position.addScaledVector(q.v, dt);
      q.m.scale.setScalar(1 + q.t * 1.6);
      q.m.visible = q.t < 1 && q.m.position.y > Y;
    }
    const R = this.rocket;
    R.visible = this.phase !== 'boom';
    R.position.set(this.x, Y + 0.12 + this.h + (this.phase === 'fill' ? Math.sin(t * 60) * 0.002 * this.air : 0), Z);
    R.rotation.set(0, t * (this.phase === 'fly' ? 3 : 0), -this.tilt, 'ZYX');
    this.chute.position.set(this.x, R.position.y + 2.1, Z);
    k.player.stage(X - 1.8, Y + this.pump * 0.02, Z + 0.42, this.phase === 'fill' ? Math.PI : 0.6, this.phase === 'fill' ? 'masak' : this.phase === 'fly' ? 'cheer' : this.phase === 'boom' ? 'bail' : 'move', dt, t, { k: this.pump });
    this.focus.set(this.x, 0, Z);
    // On the ground: beside him. In the air: chase it up until the towers come into view.
    const air = this.phase === 'fly' || this.phase === 'fall', far = 5 + clamp(this.h / 30, 0, 1) * 7;
    if (air) this.shoot(dt, this.x + far * 0.72, Y + this.h + 1.4 + clamp(this.h / 40, 0, 1) * 3.4, Z + far, this.x, Y + this.h + 0.5 - clamp(this.h / 60, 0, 1) * 1.2, Z, 60, 9);
    else this.shoot(dt, X + 1.6, Y + 1.75, Z + 4.4, X - 0.55, Y + 0.95, Z, 50, 4);
  }
  private again() {
    this.tries++;
    if (this.tries >= TRIES) return this.close();
    this.phase = 'fill';
    this.air = 0;
    this.h = this.v = this.tilt = 0;
    this.x = X;
    this.chute.visible = false;
    this.k.input.reset();
    this.k.hud.setAct({ a: ['drop', 'Pam'], c: ['rocket', 'Lancar'] });
    this.el.classList.remove('shut');
    this.gauges();
  }
  private close() {
    const m = medalFor(this.best, ROCKET_MARKS);
    this.end({ medal: m, best: this.best, big: `${this.best} metres`, note: `Tries: ${this.marks.join(' m, ')} m. ${m === 3 ? 'Water is the push, air is the spring.' : 'Water gives it something to push, but too much makes it heavy.'}` });
  }
  panel() {
    return cell('Try', `${Math.min(TRIES, this.tries + 1)}/${TRIES}`) + cell('Height', `${Math.round(this.h)} m`) + cell('Best', `${this.best} m`) + (this.phase === 'fill' ? gauge('Air', this.air / 11, this.air > 7 && this.air <= RED) : '');
  }
}
