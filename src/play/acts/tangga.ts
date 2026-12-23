import * as THREE from 'three';
import { clamp, damp, fmtTime } from '../../core/util';
import { stairH, STAIR } from '../../world/places';
import { stamina } from '../growth';
import { cell, Desk, gauge, gear, type Kit } from './act';

/** Seconds for gold, silver, bronze reversed: lower is better. */
export const CLIMB_MARKS = [44, 34, 27] as const;
const STEPS = 272, LANE = STAIR.w / 2, laneX = (c: number) => STAIR.x - STAIR.w + (c + 0.5) * LANE;
interface Monkey { m: THREE.Mesh; n: number; lane: number; hop: number; hit: boolean; t: number }

/** Two hundred and seventy-two steps. Tap to climb, change flights to dodge the monkeys, and do not burn out. */
export class Tangga extends Desk {
  /** Steps climbed. */
  n = 0;
  time = 0;
  lane = 1;
  v = 0;
  stam: number;
  readonly max: number;
  hits = 0;
  private x = laneX(1);
  private monkeys: Monkey[] = [];
  private drinks: { m: THREE.Mesh; n: number; lane: number; got: number }[] = [];
  private flick = 0;
  private stun = 0;
  private top = 0;
  private puff = 0;

  constructor(k: Kit) {
    super(k, 'tangga', { a: ['run', 'Naik'], stick: true });
    this.max = this.stam = stamina(k.save);
    this.focus.set(STAIR.x, 0.14, STAIR.z0);
    let last = -1;
    for (let i = 0; i < 15; i++) {
      let lane = this.rng.int(0, 3);
      if (lane === last) lane = (lane + 1) % 4;
      last = lane;
      const m = gear(k, 'monyet', this.rng.pick([0x8a7560, 0x9a8468, 0x75634f]));
      m.scale.setScalar(1.55);
      this.root.add(m);
      this.monkeys.push({ m, n: 24 + i * 15.6 + this.rng.range(-3, 3), lane, hop: 0, hit: false, t: this.rng.range(0, 9) });
    }
    for (let i = 0; i < 5; i++) {
      const m = gear(k, 'kelapa', 0x7fae4e);
      m.scale.setScalar(1.6);
      this.root.add(m);
      this.drinks.push({ m, n: 46 + i * 46 + this.rng.range(-6, 6), lane: this.rng.int(0, 3), got: 0 });
    }
    this.el.innerHTML = '<div class="rise"><i></i><b></b></div>';
  }
  private spot(n: number, lane: number) {
    const z = STAIR.z0 - (n / STEPS) * (STAIR.z0 - STAIR.z1);
    return new THREE.Vector3(laneX(lane), stairH(z), z);
  }
  step(dt: number, live: boolean) {
    const k = this.k, i = k.input, t = this.t, going = live && this.n < STEPS;
    this.tidy(dt);
    if (going) {
      this.time += dt;
      this.stun = Math.max(0, this.stun - dt);
      const s = i.x > 0.45 ? 1 : i.x < -0.45 ? -1 : 0;
      if (s !== this.flick) {
        this.flick = s;
        if (s) this.lane = clamp(this.lane + s, 0, 3), k.sound.play('jump');
      }
      // Holding climbs steadily; quick taps sprint, and drink the tank
      const held = i.held('jump');
      if (i.take('jump') && !this.stun && this.stam > 2) this.v = Math.min(15, this.v + 2.1);
      const cruise = this.stun ? 1.5 : held || i.y > 0.4 ? 6 : 0;
      this.v = this.v > cruise ? Math.max(cruise, this.v - (3 + this.v * 0.55) * dt) : damp(this.v, cruise, 5, dt);
      this.stam = clamp(this.stam + (this.v > 7 ? -(this.v - 6) * 3.4 : 9 - this.v) * dt, 0, this.max);
      if (this.stam < 2) this.v = Math.min(this.v, 4.5);
      this.n = Math.min(STEPS, this.n + this.v * dt);
      for (const m of this.monkeys) if (!m.hit && m.lane === this.lane && Math.abs(m.n - this.n) < 1.9) {
        m.hit = true;
        m.hop = 1;
        this.hits++;
        this.v = 1;
        this.stun = 0.75;
        this.stam = Math.max(0, this.stam - 16);
        k.sound.play('bail');
        this.shout('Oi, monyet!', 'It took your drink', 'fail', 1);
      }
      for (const d of this.drinks) if (!d.got && d.lane === this.lane && Math.abs(d.n - this.n) < 2) {
        d.got = 0.01;
        this.stam = Math.min(this.max, this.stam + this.max * 0.4);
        k.sound.play('coin');
        this.shout('Segar!', 'Stamina back up', 'bank', 0.8);
      }
      if (this.n >= STEPS) {
        k.sound.play('win');
        this.shout('Sampai puncak!', fmtTime(this.time), 'bank', 9);
      }
    }
    const p = this.spot(this.n, this.lane);
    this.x = damp(this.x, p.x, 11, dt);
    const side = p.x - this.x, up = this.n >= STEPS;
    if (up) this.top += dt;
    this.puff = damp(this.puff, this.stam < this.max * 0.2 ? 1 : 0, 3, dt);
    k.player.stage(this.x, p.y + Math.abs(side) * 0.16, p.z - (up ? Math.min(2, this.top * 2) : 0), Math.PI + clamp(side, -1, 1) * -0.5, up && this.top > 0.8 ? 'cheer' : this.stun > 0 ? 'bail' : !live && !up ? 'ready' : 'naik', dt, t, { speed: up ? 2 : this.v * 0.42 });
    this.focus.set(this.x, p.y, p.z);
    for (const m of this.monkeys) {
      const q = this.spot(m.n, m.lane), near = Math.abs(m.n - this.n) < 13;
      m.hop = Math.max(0, m.hop - dt * 1.4);
      m.m.position.set(q.x + Math.sin(t * 0.7 + m.t) * 0.12, q.y + Math.abs(Math.sin(t * 5 + m.t)) * (near ? 0.12 : 0.02) + Math.sin(m.hop * Math.PI) * 0.8, q.z);
      m.m.rotation.y = Math.sin(t * 0.9 + m.t) * 0.5 + m.hop * 6;
    }
    for (const d of this.drinks) {
      const q = this.spot(d.n, d.lane);
      if (d.got) d.got += dt;
      d.m.visible = d.got < 0.4;
      d.m.scale.setScalar(1.6 * (1 - d.got * 2));
      d.m.position.set(q.x, q.y + 0.1 + Math.sin(t * 3 + d.n) * 0.06 + d.got * 3, q.z);
      d.m.rotation.y = t * 1.4;
    }
    const b = this.el.querySelector<HTMLElement>('.rise i')!;
    b.style.height = `${(this.n / STEPS) * 100}%`;
    this.el.querySelector('.rise b')!.textContent = `${Math.floor(this.n)}/${STEPS}`;
    this.shoot(dt, STAIR.x + (this.x - STAIR.x) * 0.55, p.y + 3.1, p.z + 5.6, STAIR.x + (this.x - STAIR.x) * 0.7, p.y + 1.7, p.z - 3.4, 60 + clamp(this.v - 6, 0, 9) * 0.9, 6);
    if (this.top > 2.2 && !this.done) this.close();
  }
  private close() {
    const m = CLIMB_MARKS.filter((q) => this.time <= q).length;
    this.end({ medal: m, best: this.time, big: fmtTime(this.time), note: this.hits ? `Monkeys: ${this.hits}. You: still thirsty.` : 'Not one monkey touched you. The view from here is the prize.' });
  }
  panel() {
    return cell('Masa', fmtTime(this.time)) + cell('Steps', `${Math.floor(this.n)}/${STEPS}`) + gauge('Stamina', this.stam / this.max, this.stam > this.max * 0.3);
  }
}
