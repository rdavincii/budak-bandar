import * as THREE from 'three';
import { approach, clamp, damp, dampAngle, lerp, TAU, wrap } from '../core/util';
import type { Collision, Rail } from '../world/collision';
import type { Traffic } from '../world/traffic';
import { Humanoid, type Pose } from './humanoid';
import { SCOOT } from './rig';
import { boardGeo, makeBike, makeScooter } from './rides';
import { find, type Wear } from './items';
import { Trail } from './trail';
import { glossGeo, pieces } from '../world/solid';

export type Mode = 'walk' | 'skate' | 'bike' | 'scoot';
export interface Trick { name: string; pts: number; dur: number; roll: number; yaw: number; pitch: number; /** Level key that opens it. */ key?: string; grab?: boolean }
/** Which way the trick button is dragged. A tap in the air grabs the board instead. */
export type Flick = 'up' | 'down' | 'left' | 'right' | 'ul' | 'ur' | 'dl' | 'dr' | 'tap';
export const TRICKS: Record<Flick, Trick> = {
  up: { name: 'Kickflip', pts: 200, dur: 0.44, roll: 1, yaw: 0, pitch: 0 },
  right: { name: 'Heelflip', pts: 220, dur: 0.44, roll: -1, yaw: 0, pitch: 0 },
  left: { name: 'Pop Shove-it', pts: 150, dur: 0.38, roll: 0, yaw: 0.5, pitch: 0 },
  down: { name: '360 Flip', pts: 450, dur: 0.58, roll: 1, yaw: 1, pitch: 0 },
  ul: { name: 'Varial Kickflip', pts: 330, dur: 0.48, roll: 1, yaw: 0.5, pitch: 0, key: 'varial' },
  ur: { name: 'Hardflip', pts: 380, dur: 0.5, roll: 1, yaw: -0.5, pitch: -0.12, key: 'hardflip' },
  dl: { name: 'Impossible', pts: 420, dur: 0.52, roll: 0, yaw: 0, pitch: -1, key: 'impossible' },
  dr: { name: 'Laser Flip', pts: 650, dur: 0.6, roll: -1, yaw: -1, pitch: 0, key: 'laser' },
  tap: { name: 'Indy Grab', pts: 120, dur: 0.34, roll: 0, yaw: 0, pitch: 0, grab: true },
};
/** `jump` is the big button: a hop on wheels, one running step on foot. `hold` keeps it pressed. `rush` and `manual` last as long as they are held. */
export interface Drive { x: number; y: number; jump: boolean; hold?: boolean; trick?: Flick | null; manual?: boolean; rush?: boolean }
export const STILL: Drive = { x: 0, y: 0, jump: false };
/** Skate boost: seconds to fill an empty tank, and how much faster it goes. */
export const RUSH = { fill: 6, k: 1.52 };
/** On foot: jogging speed with the stick alone, and the pace that stamina can keep up for ever. */
export const RUN = { jog: 4.6, easy: 0.52 };
const G = 16;
const VERT = 0.8; // ramps steeper than this send you back down instead of over
/** Combo multiplier shown and paid out. */
export const multiplier = (names: string[]) => Math.min(8, names.length);
const R = 0.38;

export class Player {
  readonly pos = new THREE.Vector3();
  heading = 0;
  speed = 0;
  vy = 0;
  grounded = true;
  mode: Mode = 'walk';
  /** Set by the game: food boosts, tiredness, and what his level, training and gear give him. */
  power = 1;
  tired = false;
  weak = false;
  fit = { sprint: 7.8, stam: 100, thrift: 1, pedal: 1, flair: 1, tank: 2.4, wet: 0 };
  /** Running effort 0 to 1, and what is left in his lungs. */
  pace = 0;
  stam = 100;
  winded = false;
  readonly human: Humanoid;
  readonly board: THREE.Mesh;
  private bike: ReturnType<typeof makeBike>;
  private scooter: ReturnType<typeof makeScooter>;
  /** Delivery kapcai: stands in for the e-skuter while he works. */
  private moto: THREE.Group | null = null;
  readonly group = new THREE.Group();
  private trail: Trail;
  private tilt = new THREE.Group();
  private visY = 0;
  private slopeV = 0;
  private steer = 0;
  private pushT = 0;
  private trick: Trick | null = null;
  private trickT = 0;
  private queued: Trick | null = null;
  grind: { r: Rail; t: number; dir: number; len: number } | null = null;
  private grindCd = 0;
  private grindSfx = 0;
  bailT = 0;
  /** Skate boost: burning now, and seconds left in the tank. */
  rush = false;
  fuel = 2.4;
  private rushLock = false;
  private coast = 0;
  /** Rolling on two wheels to keep a combo alive. */
  manual = false;
  private manualT = 0;
  private bikeId = 'sewa';
  /** Above zero while airing a quarter pipe and for a moment after landing. */
  vert = 0;
  private spin = 0;
  private side = 1;
  private bars = 0;
  private lean = 0;
  private sideT = 0;
  private stepD = 0;
  private airT = 0;
  combo: { names: string[]; pts: number } = { names: [], pts: 0 };
  private comboT = 0;
  /** Extra pose shown while standing still (eating, posing, cheering). */
  emote: Pose | null = null;
  effort = 0;

  onTrick: (name: string, combo: { names: string[]; pts: number }) => void = () => {};
  onBank: (score: number, names: string[]) => void = () => {};
  onBail: () => void = () => {};
  onSfx: (n: 'step' | 'jump' | 'ollie' | 'land' | 'trick' | 'grind' | 'bail' | 'bump' | 'boost', k?: number) => void = () => {};
  /** Brushed against a car or a wall hard enough to feel. */
  onScrape: () => void = () => {};
  onHit: (v: number) => void = () => {};
  onWinded: () => void = () => {};

  constructor(scene: THREE.Scene, private mat: THREE.Material, wear: Wear, private col: Collision, private traffic: Traffic) {
    this.human = new Humanoid(wear);
    this.board = new THREE.Mesh(this.makeBoard(wear), mat);
    this.board.castShadow = true;
    this.bike = makeBike(mat);
    this.scooter = makeScooter(mat);
    this.group.add(this.tilt);
    this.tilt.add(this.human.root, this.board, this.bike.root, this.scooter.root);
    this.board.visible = this.bike.root.visible = this.scooter.root.visible = false;
    scene.add(this.group);
    this.trail = new Trail(scene);
  }
  private makeBoard(w: Wear) {
    return boardGeo(find('board', w.board));
  }
  dress(w: Wear) {
    this.human.dress(w);
    this.board.geometry.dispose();
    this.board.geometry = this.makeBoard(w);
  }
  /** Which bicycle he is about to ride: the hire bike, or his own. */
  saddle(id: string) {
    if (id === this.bikeId) return;
    this.bikeId = id;
    this.bike.drop();
    this.bike = makeBike(this.mat, find('bike', id));
    this.bike.root.visible = this.mode === 'bike';
    this.tilt.add(this.bike.root);
  }
  get bikeName() {
    return this.bikeId;
  }
  get ownBike() {
    return this.bikeId !== 'sewa';
  }
  place(x: number, z: number, heading: number, y?: number) {
    const g = y ?? this.col.ground(x, z, 0.3, 0.5);
    this.pos.set(x, g, z);
    this.visY = g;
    this.heading = heading;
    this.speed = this.vy = this.slopeV = 0;
    this.grounded = true;
    this.grind = this.trick = this.queued = null;
    this.bailT = this.vert = this.spin = this.pace = 0;
    this.rush = this.manual = this.winded = false;
    this.stam = this.fit.stam;
    this.fuel = this.fit.tank;
    this.trail.clear();
    this.combo = { names: [], pts: 0 };
  }
  /** An activity is in charge: stand here, in this pose, for this frame. */
  stage(x: number, y: number, z: number, heading: number, pose: Pose, dt: number, t: number, o: { speed?: number; steer?: number; k?: number; tilt?: THREE.Quaternion } = {}) {
    this.pos.set(x, y, z);
    this.visY = y;
    this.heading = heading;
    this.speed = 0;
    this.emote = null;
    this.group.visible = true;
    this.group.position.copy(this.pos);
    this.group.rotation.y = heading;
    o.tilt ? this.tilt.quaternion.copy(o.tilt) : this.tilt.quaternion.identity();
    this.human.root.position.y = 0;
    this.human.animate(pose, dt, t, o.speed, o.steer, o.k);
  }
  /** On the delivery bike? */
  get working() {
    return !!this.moto;
  }
  /** Onto the delivery bike, box and all. */
  startMoto(paint: number) {
    this.setMode('walk');
    this.setMode('scoot');
    const g = new THREE.Group(), add = (name: string, y: number, z: number, s = 1) => {
      const m = new THREE.Mesh(glossGeo(pieces(name, { paint })), this.mat);
      m.position.set(0, y, z);
      m.scale.setScalar(s);
      m.castShadow = true;
      g.add(m);
    };
    add('kapcai', 0, 0);
    add('kotak', 0.84, -0.7, 1.12);
    this.scooter.root.visible = false;
    this.tilt.add((this.moto = g));
  }
  setMode(m: Mode) {
    if (this.mode === m) return;
    this.finishCombo();
    this.mode = m;
    this.grind = this.trick = this.queued = null;
    this.rush = this.manual = false;
    this.pace = 0;
    this.lean = this.human.root.rotation.z = this.human.root.position.x = 0;
    this.board.visible = m === 'skate';
    this.bike.root.visible = m === 'bike';
    this.scooter.root.visible = m === 'scoot';
    if (this.moto) this.moto.removeFromParent(), (this.moto = null);
    this.human.squash = 0.85;
  }
  get radius() {
    return this.mode === 'bike' ? 0.5 : this.mode === 'scoot' ? 0.42 : R;
  }

  private award(name: string, pts: number) {
    // Repeating the same trick in one combo is worth half as much each time.
    pts *= 0.5 ** this.combo.names.filter((n) => n === name).length * this.fit.flair;
    this.combo.names.push(name);
    this.combo.pts += pts;
    this.comboT = 1.3;
    this.onTrick(name, this.combo);
  }
  finishCombo() {
    if (!this.combo.names.length) return;
    const c = this.combo;
    this.combo = { names: [], pts: 0 };
    this.onBank(Math.round(c.pts * multiplier(c.names)), c.names);
  }
  private bail() {
    this.bailT = 1.15;
    this.vert = this.spin = this.pace = 0;
    this.rush = this.manual = false;
    this.trick = this.queued = null;
    this.grind = null;
    this.combo = { names: [], pts: 0 };
    this.onSfx('bail');
    this.onBail();
  }

  update(dt: number, inp: Drive, camYaw: number, t: number) {
    // Small fixed-ish substeps keep ramps and thin walls reliable on slow phones.
    this.legs(dt, inp);
    this.rushStep(dt, !!inp.rush);
    const n = Math.max(1, Math.ceil(dt / 0.017));
    for (let i = 0; i < n; i++) this.step(dt / n, inp, camYaw, i === 0);
    this.draw(dt, t, inp);
  }

  /** Tap to speed up, hold for a steady jog. Going all out empties the lungs quickly. */
  private legs(dt: number, inp: Drive) {
    const max = this.fit.stam;
    if (this.mode !== 'walk') {
      this.stam = Math.min(max, this.stam + 9 * dt);
      return;
    }
    if (inp.jump && this.bailT <= 0) this.pace += this.winded ? 0.07 : 0.22;
    if (inp.hold && this.pace < RUN.easy) this.pace = Math.min(RUN.easy, this.pace + 1.3 * dt);
    else this.pace -= (0.2 + 0.95 * this.pace) * dt;
    this.pace = clamp(this.pace, 0, this.winded ? 0.2 : this.weak ? 0.3 : this.tired ? 0.4 : 1);
    if (this.pace <= RUN.easy) this.stam = Math.min(max, this.stam + (this.winded ? 12 : 1.5 + 15 * (1 - this.pace / RUN.easy)) * dt);
    else this.stam -= (2.5 + 24 * ((this.pace - RUN.easy) / (1 - RUN.easy)) ** 2) * this.fit.thrift * dt;
    if (this.stam <= 0 && !this.winded) {
      this.stam = 0;
      this.winded = true;
      this.onWinded();
    }
    if (this.winded && this.stam > max * 0.3) this.winded = false;
  }

  private step(dt: number, inp: Drive, camYaw: number, first: boolean) {
    const m = Math.min(1, Math.hypot(inp.x, inp.y));
    const sn = Math.sin(camYaw), cs = Math.cos(camYaw);
    // Screen right is (-cos, sin) for a camera looking along (sin, cos).
    const wx = sn * inp.y - cs * inp.x, wz = cs * inp.y + sn * inp.x;
    const want = m > 0.05 ? Math.atan2(wx, wz) : this.heading;
    const jump = first && inp.jump && this.mode !== 'walk', flick = first ? inp.trick : null;
    this.grindCd -= dt;
    this.effort = 0;
    if (this.grounded) this.vert = Math.max(0, this.vert - dt);
    this.sideT -= dt;
    this.spin = approach(this.spin, 0, 4.2 * dt);

    if (this.bailT > 0) {
      this.bailT -= dt;
      this.speed = approach(this.speed, 0, 9 * dt);
      this.slide(dt);
      return;
    }
    if (this.grind) return this.stepGrind(dt, jump);

    const diff = wrap(want - this.heading);
    if (this.mode === 'walk') {
      // Running carries on straight ahead by itself if the thumb is off the stick.
      const run = this.pace > 0.02, slow = this.weak ? 0.72 : 1;
      const top = (run ? lerp(RUN.jog, Math.max(RUN.jog + 0.6, this.fit.sprint * this.power), this.pace) : m > 0.05 ? lerp(1.4, RUN.jog, m) : 0) * slow;
      this.speed = this.grounded ? approach(this.speed, top, (top > this.speed ? 16 : run ? 9 : 26) * dt) : approach(this.speed, Math.max(top * 0.9, this.speed * 0.6), 6 * dt);
      if (m > 0.05) this.heading = dampAngle(this.heading, want, this.grounded ? 13 : 4, dt);
      this.steer = 0;
      if (run || m > 0.05) this.effort = 0.25 + this.pace * 0.95;
    } else {
      const bike = this.mode === 'bike', ev = this.mode === 'scoot';
      // A motor does not get tired, and teh tarik does not make it faster.
      const hot = this.rush, wet = this.fit.wet, max = (ev ? (this.moto ? 14.6 : 13.6) : (bike ? 12.5 * this.fit.pedal : 10.8) * this.power * (this.tired || this.weak ? 0.62 : 1) * (hot ? RUSH.k : 1)) * (1 - 0.14 * wet);
      if (this.grounded) {
        // A burst carries on straight ahead by itself if the thumb is off the stick.
        if (hot && m <= 0.1) this.speed = Math.max(this.speed, Math.min(max, this.speed + 16 * dt));
        else if (m > 0.1 && !(this.vert > 0 && Math.abs(diff) > 1.2)) {
          if (Math.abs(diff) < 2.3 || this.speed < 1.2) {
            const rate = lerp(bike ? 4.4 : 5, bike ? 2.1 : ev ? 2.25 : 2.4, clamp(this.speed / 12, 0, 1)) * (this.speed < 1.2 ? 1.8 : 1) * (1 - 0.28 * wet);
            this.heading += clamp(diff, -rate * dt, rate * dt);
            this.steer = damp(this.steer, clamp(diff * 1.4, -1, 1), 8, dt);
            const goal = max * (hot ? 1 : m) * (0.55 + 0.45 * Math.max(0, Math.cos(diff)));
            if (this.speed < goal) {
              this.speed = Math.min(goal, this.speed + (bike ? 6 : ev ? 8.5 : hot ? 17 : 6.8) * dt * (1.25 - (0.75 * this.speed) / max));
              this.effort = ev ? 0 : hot ? 1 : 0.4;
              this.pushT = Math.min(0.9, this.pushT + dt * 2.4);
            } else {
              this.speed = Math.max(goal, this.speed - (this.coast > 0 ? 3.6 : 1.4) * dt);
              this.pushT = Math.max(0, this.pushT - dt * 2.4);
            }
          } else {
            this.speed = approach(this.speed, 0, 15 * dt);
            this.pushT = 0;
          }
        } else {
          this.speed = approach(this.speed, 0, (bike ? 1.6 : ev ? 4 : 0.8) * dt);
          this.steer = damp(this.steer, 0, 6, dt);
          this.pushT = Math.max(0, this.pushT - dt * 3);
        }
        // Gravity along slopes: hills are fast, quarter pipes slow you and send you back.
        const fx = Math.sin(this.heading), fz = Math.cos(this.heading), y = this.pos.y;
        const s = (this.col.rampH(this.pos.x + fx * 0.3, this.pos.z + fz * 0.3, y) - this.col.rampH(this.pos.x - fx * 0.3, this.pos.z - fz * 0.3, y)) / 0.6;
        if (Math.abs(s) > 0.02 && Math.abs(s) < 3) {
          this.speed -= ((9.8 * s) / Math.sqrt(1 + s * s)) * dt;
          if (this.speed < 0.1 && s > 0.12) {
            this.heading = wrap(this.heading + Math.PI);
            this.speed = 0.4;
          }
        }
        this.speed = clamp(this.speed, 0, 19);
      } else if (m > 0.1 && !this.trick && this.vert <= 0) this.heading += clamp(diff, -1.6 * dt, 1.6 * dt);
    }

    if (jump && (this.grounded || this.airT < 0.1)) this.leap();
    if (flick && this.mode === 'skate') {
      const T = TRICKS[flick];
      // A tap on the ground is just an ollie; in the air it is a grab.
      if (this.grounded) {
        this.leap();
        this.queued = T.grab ? null : T;
      } else this.queued = T;
    }
    this.wheelie(dt, !!inp.manual);
    if (!this.grounded && this.queued && !this.trick && this.vy > -5) {
      this.trick = this.queued;
      this.queued = null;
      this.trickT = 0;
      this.onSfx('trick');
    }
    if (this.trick) {
      this.trickT += dt / this.trick.dur;
      if (this.trickT >= 1) {
        const d = this.trick;
        this.trick = null;
        this.award(d.name, d.pts);
      }
    }
    if (this.grounded && this.combo.names.length && !this.manual && (this.comboT -= dt) <= 0) this.finishCombo();

    this.slide(dt);
    if (!this.grounded && this.mode === 'skate' && this.speed > 2 && this.vy < 2.4 && this.grindCd <= 0) this.tryGrind();
  }

  /** How full the boost tank is, 0 to 1. */
  get charge() {
    return clamp(this.fuel / this.fit.tank, 0, 1);
  }
  /** Burns while the button is down, and fills up again from the moment it is let go. */
  private rushStep(dt: number, held: boolean) {
    this.coast -= dt;
    if (!held) this.rushLock = false;
    const can = held && !this.rushLock && this.mode === 'skate' && this.bailT <= 0 && this.vert <= 0;
    if (this.rush) {
      this.fuel -= dt;
      if (this.fuel <= 0) (this.fuel = 0), (this.rushLock = true);
      if (!can || this.rushLock) {
        this.rush = false;
        this.coast = 1.6;
      }
      return;
    }
    if (can && this.fuel > 0.3 && (this.grounded || this.grind)) {
      this.rush = true;
      this.fuel -= 0.15;
      this.speed = Math.max(this.speed + 2.2, 7);
      this.human.squash = 0.8;
      this.onSfx('boost');
    } else this.fuel = Math.min(this.fit.tank, this.fuel + (this.fit.tank / RUSH.fill) * dt);
  }
  /** Manual: nose up, rolling on the back wheels. It pays while it lasts and keeps the combo open. */
  private wheelie(dt: number, held: boolean) {
    const can = held && this.mode === 'skate' && this.grounded && this.speed > 2.5 && this.vert <= 0;
    if (this.manual) {
      this.manualT -= dt;
      this.combo.pts += 130 * this.fit.flair * dt;
      if (!can || this.manualT <= 0) {
        this.manual = false;
        this.manualT = -0.5;
        this.comboT = 1;
      }
    } else if (this.manualT < 0) this.manualT = Math.min(0, this.manualT + dt);
    else if (can) {
      this.manual = true;
      this.manualT = 3;
      this.award('Manual', 60);
    }
  }

  private leap() {
    this.manual = false;
    this.vy = (this.mode === 'skate' ? 5.5 : this.mode === 'bike' ? 4.6 : 4.4) + Math.max(0, this.slopeV) * 0.75;
    this.grounded = false;
    this.airT = 1;
    this.human.squash = 1.18;
    this.onSfx(this.mode === 'skate' ? 'ollie' : 'jump');
  }

  /** Move, collide, then settle on the ground or fly. */
  private slide(dt: number) {
    const p = this.pos, stepUp = this.mode === 'walk' ? 0.5 : 0.42;
    let left = this.speed * dt;
    while (left > 1e-5) {
      const d = Math.min(left, 0.16);
      left -= d;
      const dx = Math.sin(this.heading) * d, dz = Math.cos(this.heading) * d;
      const ok = (x: number, z: number) => this.col.raw(x, z) <= p.y + stepUp || this.col.ground(x, z, p.y, stepUp) >= this.col.raw(x, z);
      if (ok(p.x + dx, p.z + dz)) {
        p.x += dx;
        p.z += dz;
      } else if (ok(p.x + dx, p.z)) p.x += dx;
      else if (ok(p.x, p.z + dz)) p.z += dz;
      else {
        this.speed *= 0.5;
        break;
      }
      if (this.col.resolve(p, p.y, this.radius, 0.3)) this.scrape(this.col.nx, this.col.nz);
      if (this.grounded) {
        const g = this.col.ground(p.x, p.z, p.y, stepUp);
        if (g > p.y - 0.3) p.y = Math.max(g, p.y - 0.3);
      }
    }
    const c = this.traffic.collide(p, p.y, this.radius);
    if (c) {
      if (c.hit > 2) {
        this.heading = Math.atan2(c.nx, c.nz);
        this.speed = Math.min(8, c.hit * 0.8);
        this.onHit(c.hit);
        this.bail();
      } else this.scrape(c.nx, c.nz);
      this.col.resolve(p, p.y, this.radius, 0.3);
    }

    const g = this.col.ground(p.x, p.z, p.y + 0.02, this.grounded ? stepUp : 0.12);
    if (this.grounded) {
      const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
      const ahead = this.col.rampH(p.x, p.z, p.y), back = this.col.rampH(p.x - fx * 0.3, p.z - fz * 0.3, p.y);
      const v = back > 0 && ahead > 0 ? clamp(((ahead - back) / 0.3) * this.speed, -14, 11) : 0;
      const wheels = this.mode !== 'walk';
      // Leave the ground when the surface falls away faster than gravity would take us.
      const fall = p.y - g;
      if (fall > 0.28 || (wheels && this.slopeV > 1.2 && this.slopeV - v > 1.6 && fall > -0.02)) {
        this.grounded = false;
        this.vy = wheels ? Math.max(0, this.slopeV) : 0;
        this.airT = 0;
        if (wheels && this.vy > 2.5) this.airOut();
      } else {
        p.y = g;
        this.vy = 0;
      }
      this.slopeV = v > this.slopeV ? v : damp(this.slopeV, v, 30, dt);
    }
    if (!this.grounded) {
      this.airT += dt;
      this.vy -= G * dt;
      p.y += this.vy * dt;
      const f = this.col.ground(p.x, p.z, Math.max(p.y, p.y - this.vy * dt), 0.12);
      if (p.y <= f && this.vy <= 0) {
        const hard = -this.vy;
        p.y = f;
        this.grounded = true;
        this.slopeV = 0;
        this.vy = 0;
        this.human.squash = clamp(1 - hard * 0.045, 0.62, 1);
        this.onSfx('land', clamp(hard / 8, 0.3, 1));
        if (this.trick && !this.trick.grab && this.trickT < 0.7) this.bail();
        else if (this.trick) {
          this.award(this.trick.name, this.trick.pts);
          this.trick = null;
        }
        this.queued = null;
        this.comboT = 0.75;
      }
    }
  }

  /** Off the lip of a quarter pipe: go up, turn, and come back down the same ramp. */
  private airOut() {
    const p = this.pos, fx = Math.sin(this.heading), fz = Math.cos(this.heading), e = 0.2;
    const bx = p.x - fx * 0.6, bz = p.z - fz * 0.6, h = (x: number, z: number) => this.col.rampH(x, z, p.y + 0.5);
    let gx = (h(bx + e, bz) - h(bx - e, bz)) / (2 * e), gz = (h(bx, bz + e) - h(bx, bz - e)) / (2 * e);
    const steep = Math.hypot(gx, gz);
    if (steep < VERT) return;
    gx /= steep;
    gz /= steep;
    const up = (fx * gx + fz * gz) * this.speed;
    if (up < 1.5) return;
    const vx = (fx * this.speed - gx * up) * 0.85 - gx * 2.3, vz = (fz * this.speed - gz * up) * 0.85 - gz * 2.3;
    const to = Math.atan2(vx, vz);
    this.vy = clamp(up * 0.66, 3, 8);
    this.spin = wrap(this.heading - to);
    this.heading = to;
    this.speed = Math.hypot(vx, vz);
    this.vert = 0.6;
    this.award(this.vy > 6 ? 'Big Air' : 'Air', 80 + this.vy * 25);
  }

  private scrape(nx: number, nz: number) {
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading), into = -(fx * nx + fz * nz);
    if (into <= 0) return;
    const hit = into * this.speed;
    if (hit > 7.5 && this.mode !== 'walk' && this.grounded) {
      this.heading = Math.atan2(nx, nz);
      this.speed = 2.5;
      this.bail();
      return;
    }
    if (this.mode === 'walk') {
      this.speed *= 1 - into * 0.25;
      // Step around poles and pillars instead of leaning on them.
      if (into > 0.8 && this.col.slim) {
        // Commit to one side, or steering straight back would undo each sidestep.
        if (this.sideT <= 0) this.side = fz * nx - fx * nz >= 0 ? 1 : -1;
        this.sideT = 0.4;
        this.pos.x -= nz * this.side * 0.035;
        this.pos.z += nx * this.side * 0.035;
        this.speed = Math.max(this.speed, 2.5);
      }
      return;
    }
    const tx = fx + nx * into, tz = fz + nz * into, l = Math.hypot(tx, tz);
    if (l > 0.15) this.heading = Math.atan2(tx, tz);
    this.speed *= Math.max(0.2, l);
    if (hit > 3) this.onSfx('bump');
    if (hit > 1.6) this.onScrape();
  }

  private tryGrind() {
    const p = this.pos;
    for (const r of this.col.rails) {
      if (Math.abs(r.ax - p.x) > 60 || Math.abs(r.az - p.z) > 60) continue;
      const dx = r.bx - r.ax, dz = r.bz - r.az, l2 = dx * dx + dz * dz, len = Math.sqrt(l2);
      const u = ((p.x - r.ax) * dx + (p.z - r.az) * dz) / l2;
      if (u < 0.01 || u > 0.99) continue;
      const qx = r.ax + dx * u, qz = r.az + dz * u, qy = r.ay + (r.by - r.ay) * u;
      if (Math.hypot(p.x - qx, p.z - qz) > 0.62 || p.y < qy - 0.22 || p.y > qy + 0.5) continue;
      const dot = (Math.sin(this.heading) * dx + Math.cos(this.heading) * dz) / len;
      if (Math.abs(dot) < 0.35) continue;
      this.grind = { r, t: u, dir: Math.sign(dot), len };
      this.speed = Math.max(4.5, this.speed);
      if (this.trick && this.trickT > 0.5) this.award(this.trick.name, this.trick.pts);
      this.trick = this.queued = null;
      this.award(Math.abs(dot) > 0.93 ? '50-50 Grind' : Math.abs(dot) > 0.8 ? 'Crooked Grind' : 'Boardslide', 180);
      this.onSfx('land', 0.6);
      return;
    }
  }
  private stepGrind(dt: number, jump: boolean) {
    const g = this.grind!, r = g.r;
    g.t += (this.speed * dt * g.dir) / g.len;
    const u = clamp(g.t, 0, 1);
    this.pos.set(r.ax + (r.bx - r.ax) * u, r.ay + (r.by - r.ay) * u, r.az + (r.bz - r.az) * u);
    this.heading = dampAngle(this.heading, Math.atan2((r.bx - r.ax) * g.dir, (r.bz - r.az) * g.dir), 20, dt);
    this.combo.pts += 260 * this.fit.flair * dt;
    this.speed = Math.max(4, this.speed - 0.8 * dt);
    if ((this.grindSfx -= dt) <= 0) {
      this.grindSfx = 0.08;
      this.onSfx('grind');
    }
    if (jump || g.t <= 0 || g.t >= 1) {
      this.grind = null;
      this.grindCd = 0.3;
      this.grounded = false;
      this.airT = 1;
      this.slopeV = 0;
      this.vy = jump ? 5.2 : 1.8;
      if (jump) this.onSfx('ollie');
    }
  }

  private normal = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private draw(dt: number, t: number, inp: Drive) {
    const p = this.pos, wheels = this.mode !== 'walk';
    this.visY = this.grounded && Math.abs(this.visY - p.y) < 0.6 ? damp(this.visY, p.y, 28, dt) : p.y;
    this.group.position.set(p.x, this.visY, p.z);
    this.group.rotation.y = this.heading + this.spin;
    // Lean the board or bike onto the slope
    if (wheels && this.grounded && !this.grind) {
      const e = 0.32, f = Math.sin(this.heading), c = Math.cos(this.heading), h = (x: number, z: number) => this.col.ground(p.x + x, p.z + z, p.y, 0.55);
      const pitch = Math.atan2(h(-f * e, -c * e) - h(f * e, c * e), 2 * e), roll = Math.atan2(h(c * e, -f * e) - h(-c * e, f * e), 2 * e);
      this.normal.set(clamp(-roll, -1, 1), 1, clamp(pitch, -1.2, 1.2)).normalize();
    } else this.normal.set(0, 1, this.grounded ? 0 : clamp(this.vy * 0.03, -0.18, 0.25)).normalize();
    this.q.setFromUnitVectors(this.up, this.normal);
    this.tilt.quaternion.slerp(this.q, 1 - Math.exp(-14 * dt));

    let pose: Pose = 'move', k = 0;
    if (this.bailT > 0.25) pose = 'bail';
    else if (this.mode === 'bike') pose = 'bike';
    else if (this.mode === 'scoot') pose = this.moto ? 'motor' : 'scoot';
    else if (this.mode === 'skate') {
      pose = this.grind ? 'grind' : this.manual ? 'manual' : this.grounded ? 'skate' : this.trick?.grab ? 'indy' : 'crouch';
      k = pose === 'skate' && this.pushT > 0.25 ? Math.min(1, this.pushT * 1.4) : 0;
    } else if (!this.grounded) pose = 'air';
    else if (this.winded && this.speed < 0.6) pose = 'lelah';
    if (pose === 'bike' && this.ownBike && find('bike', this.bikeId).race) k = 1;
    if (this.emote && this.speed < 0.6 && this.grounded && this.bailT <= 0) pose = this.emote;
    this.human.animate(pose, dt, t, this.speed, pose === 'scoot' || pose === 'motor' ? this.bars / SCOOT.turn : this.steer, k);
    this.human.root.position.y = this.bailT > 0 ? 0 : this.mode === 'skate' ? 0.09 : this.mode === 'scoot' && !this.moto ? SCOOT.deck : 0;

    if (this.mode === 'skate') {
      const T = this.trick, b = this.board;
      const u = T ? Math.min(1, this.trickT) : 0, e = u * u * (3 - 2 * u);
      b.rotation.set(T ? T.pitch * e * TAU : this.manual ? -0.3 : !this.grounded && this.vy > 1 ? -0.35 : 0, T ? T.yaw * e * TAU : 0, T ? T.roll * e * TAU : -this.steer * 0.2, 'YXZ');
      b.position.y = T && !T.grab ? 0.05 + Math.sin(u * Math.PI) * 0.1 : this.manual ? 0.055 : 0;
      b.position.x = damp(b.position.x, this.bailT > 0.2 ? 0.9 : 0, 6, dt);
      if (T && !T.grab) this.human.root.position.y += Math.sin(u * Math.PI) * 0.22;
    } else if (this.mode === 'bike') for (const w of this.bike.wheels) w.rotation.x += (this.speed / 0.33) * dt;
    else if (this.mode === 'scoot') {
      const k = this.scooter, M = this.moto;
      for (const w of k.wheels) w.rotation.x += (this.speed / 0.112) * dt;
      this.bars = damp(this.bars, this.steer * SCOOT.turn * (1 - 0.45 * clamp(this.speed / 13, 0, 1)), 10, dt);
      k.turn(this.bars);
      // Lean the whole thing into the corner, rider and all.
      this.lean = damp(this.lean, this.bailT > 0.2 ? 1.35 : -this.steer * (M ? 0.34 : 0.2) * clamp(this.speed / 7, 0, 1), 9, dt);
      if (M) (M.rotation.z = this.lean), (M.position.x = damp(M.position.x, this.bailT > 0.2 ? -0.7 : 0, 6, dt));
      k.root.rotation.z = this.lean;
      k.root.position.x = damp(k.root.position.x, this.bailT > 0.2 ? -0.7 : 0, 6, dt);
      this.human.root.rotation.z = this.bailT > 0 ? 0 : this.lean;
      if (this.bailT <= 0) this.human.root.position.x = M ? 0 : -Math.sin(this.lean) * SCOOT.deck;
    }

    if (this.mode === 'walk' && this.grounded && this.speed > 1) {
      this.stepD += this.speed * dt;
      if (this.stepD > (this.speed > 5 ? 2.1 : 1.4)) {
        this.stepD = 0;
        this.onSfx('step', this.speed > 5 ? 1.5 : 1);
      }
    }
    this.trail.step(dt, p.x, this.visY, p.z, this.heading, this.mode === 'skate' ? (this.rush ? 1 : 0) : this.mode === 'walk' ? clamp((this.pace - 0.6) / 0.35, 0, 0.8) : 0);
    void inp;
  }
}
