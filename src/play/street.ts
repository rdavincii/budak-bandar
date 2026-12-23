import * as THREE from 'three';
import type { Game } from '../game';
import { clamp, fmtTime, TAU } from '../core/util';
import type { Npc } from '../world/crowd';
import { blockAt, BLOCKS, LANDMARKS, SPOTS, type Landmark } from '../world/layout';
import { type Site, SITES } from '../world/drops';
import { Guide, route, total, type Pt } from '../world/route';
import { gear } from './acts/act';
import { book, type Club, type Session } from './clubs';
import { has } from './growth';
import { JAM_TARGET, RUN_TARGET } from './goals';
import { type Flick, type Mode, TRICKS } from './player';

export type Lap = Exclude<Mode, 'scoot'>;
export interface Aim { x: number; z: number; name: string }
export interface Dot { x: number; z: number; c: string }
export const cell = (l: string, v: string, c = '') => `<div class="${c}"><small>${l}</small><b>${v}</b></div>`;
const bar = (l: string, k: number, full = false) => `<div><small>${l}</small><div class="bar ${full ? 'full' : ''}"><i style="width:${Math.round(clamp(k, 0, 1) * 100)}%"></i></div></div>`;

/** Something with a clock or a goal that happens out in the open city, with the player at the controls. */
export abstract class Street {
  /** Countdown before it starts; the game runs it down. */
  hold = 3.4;
  t = 0;
  abstract readonly title: string;
  abstract readonly kind: string;
  /** Cars are off the roads. */
  readonly closed: boolean = false;
  /** Sunday morning: arch, cones and the whole city out running. */
  readonly sunday: boolean = false;
  /** A ready-made route for the arrow; otherwise it finds its own way to `aim`. */
  guide: Guide | null = null;
  /** A way the street map does not know, such as a condo's own driveway. */
  path(_x: number, _z: number): Pt[] | null {
    return null;
  }
  constructor(readonly g: Game) {}
  /** Every frame once the countdown is over. */
  abstract step(dt: number): void;
  /** Every frame, countdown included. */
  tick(_dt: number) {}
  panel() { return ''; }
  aim(): Aim | null { return null; }
  dots(): Dot[] { return []; }
  /** Session total for the skate points display, or null. */
  points(): number | null { return null; }
  bank(_score: number, _names: string[]) {}
  tricked(_name: string) {}
  bailed() {}
  /** Touched something: `hard` is how fast a vehicle hit him, or 0 for a scrape. */
  bumped(_hard: number) {}
  /** Label for the action button right now, and what it does. */
  use(): { label: string; icon: string } | null { return null; }
  act() {}
  /** Extra names floating in the city. */
  tags(): { x: number; z: number; name: string; c: string }[] { return []; }
  /** He stands still while somebody waits for an answer. */
  get frozen() { return this.hold > 0; }
  /** Tidy up, whether it was finished or abandoned. */
  stop() {}
}

/* ---------------------------------------------------------------- Races along the streets */
/** Car Free Morning gates. */
export const CPS: Pt[] = [[60, -120], [60, 0], [60, 120], [-60, 120], [-180, 120], [-180, 0], [-180, -120], [-60, -120], [0, -120]];

abstract class Course extends Street {
  cp = 0;
  readonly closed = true;
  private drink = 0;
  constructor(g: Game, readonly mode: Lap, readonly gates: Pt[], start: Pt, at: [number, number, number], readonly gold: number) {
    super(g);
    this.guide = new Guide([start, ...gates]);
    g.player.setMode(mode);
    g.player.place(...at);
    g.yaw = at[2];
  }
  step(dt: number) {
    this.t += dt;
    const p = this.g.player.pos, c = this.gates[this.cp];
    this.drink = Math.max(0, this.drink - dt);
    if (Math.hypot(p.x - c[0], p.z - c[1]) > 11.5) return;
    this.cp++;
    if (this.cp >= this.gates.length) return this.finish();
    this.g.sound.play('check');
    this.water();
  }
  /** Every third gate has a water table. */
  private water() {
    if (this.cp % 3) return;
    const P = this.g.player;
    this.g.feed(12);
    P.stam = Math.min(P.fit.stam, P.stam + P.fit.stam * 0.45);
    this.g.hud.toast('Water station', this.mode === 'walk' ? 'Stamina topped up. Keep going!' : 'Energy topped up. Keep going!', 'good', 1800);
  }
  tick(_dt: number) {
    this.g.beam(this.gates[Math.min(this.cp, this.gates.length - 1)]);
  }
  protected abstract finish(): void;
  aim(): Aim {
    const [x, z] = this.gates[Math.min(this.cp, this.gates.length - 1)];
    return { x, z, name: this.cp >= this.gates.length - 1 ? 'Finish' : `Gate ${this.cp + 1} of ${this.gates.length}` };
  }
  stop() {
    this.g.beam(null);
  }
  panel() {
    return cell('Time', fmtTime(this.t)) + cell('Gate', `${this.cp}/${this.gates.length}`) + cell('Gold', fmtTime(this.gold), this.t > this.gold ? 'hot' : '');
  }
}
export class CarFree extends Course {
  readonly title = 'Car Free Morning';
  readonly kind = 'carfree';
  readonly sunday = true;
  constructor(g: Game, m: Lap) {
    super(g, m, CPS, [0, -120], [-8, -122.5, Math.PI / 2], RUN_TARGET[m][2]);
    g.world.sky.setTime(0, 7.05);
  }
  tick(dt: number) {
    super.tick(dt);
    if (this.g.world.sky.hour > 8.8) this.g.world.sky.setTime(0, 8.8);
  }
  protected finish() {
    const g = this.g, T = RUN_TARGET[this.mode], m = T.filter((q) => this.t <= q).length;
    g.leaveStreet();
    g.reward('run-' + this.mode, m, [5, 10, 20, 35][m], this.t, false);
    g.goal('run');
    g.job('lap');
    g.results('KL Car Free Morning', '#0b7a4b', m, fmtTime(this.t), m ? '' : `Bronze is ${fmtTime(T[0])}. ${this.mode === 'walk' ? 'Keep the needle in the green and only sprint to the gates.' : 'A teh tarik first gives you a speed boost.'}`, () => g.startStreet(() => new CarFree(g, this.mode)));
  }
}

/** One other person on the start line. */
interface Pacer { n: Npc; T: number; s: number; lane: number; wob: number; name: string }
const NAMES = ['Aiman', 'Mei Ling', 'Kavin', 'Farah', 'Jia Hao', 'Priya', 'Hafiz', 'Suresh', 'Nurul'];
export class ClubRace extends Course {
  readonly title: string;
  readonly kind = 'club';
  private others: Pacer[] = [];
  private pts: Pt[];
  private len: number;
  constructor(g: Game, readonly club: Club, readonly q: Session) {
    const c = q.course!, dx = Math.sign(c[1][0] - c[0][0]), dz = Math.sign(c[1][1] - c[0][1]), a = Math.atan2(dx, dz);
    // Left-hand lane, a few steps behind the line
    super(g, club.id === 'lari' ? 'walk' : 'bike', c.slice(1), c[0], [c[0][0] - dx * 6 + dz * 2.4, c[0][1] - dz * 6 - dx * 2.4, a], q.marks[2]);
    this.title = q.name;
    this.pts = c;
    this.len = total(c);
    const kinds = club.id === 'lari' ? (['pelari', 'atlet', 'pelari'] as const) : (['abang', 'kakak', 'pelari'] as const), pick = [...NAMES].sort(() => Math.random() - 0.5);
    g.world.crowd.hire([...kinds]).forEach((n, i) => this.others.push({ n, T: q.marks[[2, 1, 0][i]] * [1.015, 1.03, 0.96][i], s: -4 - i * 1.6, lane: [1, 3.6, -0.4][i], wob: i * 2.1, name: pick[i] }));
    this.pose(0);
  }
  /** Where a runner stands after s metres of the course. */
  private along(s: number, lane: number): [number, number, number] {
    let k = 0;
    while (k < this.pts.length - 2 && s > len(this.pts[k], this.pts[k + 1])) s -= len(this.pts[k], this.pts[k + 1]), k++;
    const [ax, az] = this.pts[k], [bx, bz] = this.pts[k + 1], L = len(this.pts[k], this.pts[k + 1]), dx = (bx - ax) / L, dz = (bz - az) / L;
    return [ax + dx * s + dz * lane, az + dz * s - dx * lane, Math.atan2(dx, dz)];
  }
  private pose(dt: number) {
    for (const o of this.others) {
      const u = clamp(this.t / o.T, 0, 1), surge = 1 + 0.07 * Math.sin(this.t * 0.35 + o.wob), v = this.t > 0 && u < 1 ? (this.len / o.T) * surge * Math.min(1, this.t / 1.5) : 0;
      o.s = Math.min(this.len + 6, o.s + v * dt);
      const [x, z, a] = this.along(o.s, o.lane);
      o.n.a = o.n.a + Math.atan2(Math.sin(a - o.n.a), Math.cos(a - o.n.a)) * (dt ? Math.min(1, dt * 7) : 1);
      const k = dt ? Math.min(1, dt * 6) : 1;
      // Cut corners smoothly instead of turning on the spot
      o.n.x += (x - o.n.x) * k;
      o.n.z += (z - o.n.z) * k;
      o.n.y = 0;
      o.n.v = v;
      o.n.riding = this.club.id === 'kayuh';
      o.n.pose = o.s >= this.len + 5 ? 'cheer' : null;
    }
  }
  tick(dt: number) {
    super.tick(dt);
    this.pose(dt);
  }
  get place() {
    const mine = this.len - (this.guide?.left ?? this.len);
    return 1 + this.others.filter((o) => o.s > mine).length;
  }
  dots() {
    return this.others.map((o) => ({ x: o.n.x, z: o.n.z, c: '#ffffff' }));
  }
  panel() {
    return cell('Place', `${this.place}/${this.others.length + 1}`) + super.panel();
  }
  stop() {
    super.stop();
    this.g.world.crowd.release(this.others.map((o) => o.n));
    this.others = [];
  }
  protected finish() {
    const g = this.g, m = this.q.marks.filter((q) => this.t <= q).length, place = 1 + this.others.filter((o) => o.T < this.t).length;
    g.leaveStreet();
    g.clubbed(this.club, this.q, m, fmtTime(this.t), `<span>You came ${['1st', '2nd', '3rd', '4th'][place - 1] ?? 'last'} of ${NAMES.length ? 4 : 1}. ${m < 3 ? `Next medal: ${fmtTime(this.q.marks[m])}.` : 'Nobody saw you leave.'}</span>`, this.t, false, () => g.startStreet(() => new ClubRace(g, this.club, this.q)));
  }
}
const len = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---------------------------------------------------------------- At the skate park */
export const PARK = { x0: -53, x1: 53, z0: -233, z1: -127 };
abstract class InPark extends Street {
  constructor(g: Game) {
    super(g);
    g.player.setMode('skate');
    this.home();
    g.goal('skate');
  }
  protected home() {
    this.g.player.place(0, -146, Math.PI);
    this.g.yaw = Math.PI;
  }
  protected fence() {
    const p = this.g.player.pos;
    if (p.x > PARK.x0 && p.x < PARK.x1 && p.z > PARK.z0 && p.z < PARK.z1) return;
    this.home();
    this.g.hud.toast('Stay in the park', 'Only tricks inside the fence count.', 'bad');
  }
  /** Nothing in the air and nothing on a rail: safe to stop. */
  protected get settled() {
    const p = this.g.player;
    return p.grounded && !p.grind && !p.manual;
  }
}
export class Jam extends InPark {
  readonly title = 'Skate Jam';
  readonly kind = 'jam';
  left = 60;
  score = 0;
  bank(score: number) {
    this.score += score;
  }
  points() {
    return this.score;
  }
  step(dt: number) {
    this.left = Math.max(0, this.left - dt);
    this.fence();
    if (this.left > 0 || !this.settled) return;
    const g = this.g;
    g.player.finishCombo();
    const sc = this.score, m = JAM_TARGET.filter((q) => sc >= q).length;
    g.leaveStreet();
    g.reward('jam', m, [0, 10, 20, 35][m], sc, true);
    if (m) g.goal('jam');
    g.job('jam');
    g.results('Skate Jam', '#b8420f', m, sc.toLocaleString(), m ? '' : `Bronze needs ${JAM_TARGET[0].toLocaleString()}. Link flips, grinds and manuals to multiply.`, () => g.startStreet(() => new Jam(g)));
  }
  panel() {
    return cell('Time', this.left.toFixed(1), this.left < 10 ? 'hot' : '') + cell('Next medal', (JAM_TARGET.find((q) => q > this.score) ?? JAM_TARGET[2]).toLocaleString());
  }
}
/** One combo, as long as he can keep it alive. */
export class BestLine extends InPark {
  readonly title = 'Satu Line';
  readonly kind = 'club';
  left = 75;
  best = 0;
  constructor(g: Game, readonly club: Club, readonly q: Session) {
    super(g);
  }
  bank(score: number) {
    if (score <= this.best) return;
    this.best = score;
    this.g.hud.toast('Best line so far', `${score.toLocaleString()} points`, 'good', 1800);
  }
  points() {
    return this.best;
  }
  step(dt: number) {
    this.left = Math.max(0, this.left - dt);
    this.fence();
    if (this.left > 0 || !this.settled) return;
    const g = this.g;
    g.player.finishCombo();
    const m = this.q.marks.filter((q) => this.best >= q).length;
    g.leaveStreet();
    g.clubbed(this.club, this.q, m, this.best.toLocaleString(), m < 3 ? `<span>Next medal: ${this.q.marks[m].toLocaleString()} in one combo.</span>` : '<span>The whole park stopped to watch.</span>', this.best, true, () => g.startStreet(() => new BestLine(g, this.club, this.q)));
  }
  panel() {
    return cell('Time', this.left.toFixed(1), this.left < 10 ? 'hot' : '') + cell('Next medal', (this.q.marks.find((q) => q > this.best) ?? this.q.marks[2]).toLocaleString());
  }
}
/** The captain calls, he lands it. Each miss writes a letter. */
export class CopyMe extends InPark {
  readonly title: string;
  readonly kind = 'club';
  landed = 0;
  miss = 0;
  call: { ask: string; need: string; how: string } | null = null;
  private left = 0;
  private gap = 0.6;
  private last = '';
  constructor(g: Game, readonly club: Club, readonly q: Session) {
    super(g);
    this.title = q.name;
  }
  private next() {
    const hard = this.q.id === 'papan3', pool: { ask: string; need: string; how: string }[] = [];
    const way: Record<Flick, string> = { up: 'drag up', down: 'drag down', left: 'drag left', right: 'drag right', ul: 'drag up-left', ur: 'drag up-right', dl: 'drag down-left', dr: 'drag down-right', tap: 'Ollie, then tap' };
    for (const f in TRICKS) {
      const T = TRICKS[f as Flick];
      if (!T.key || has(this.g.save, T.key)) if (!hard || T.pts >= 200) pool.push({ ask: T.name, need: T.name, how: way[f as Flick] });
    }
    if (this.landed > 1) pool.push({ ask: 'a Grind', need: 'Grind', how: 'Ollie onto a rail or ledge' });
    if (this.landed > 2) pool.push({ ask: 'a Manual', need: 'Manual', how: 'hold Trick on the ground' });
    if (this.landed > 5) for (const a of ['Kickflip', 'Heelflip']) pool.push({ ask: `${a} and a grab in one combo`, need: a + '+Indy Grab', how: 'keep the combo alive' });
    let c = pool[Math.floor(Math.random() * pool.length)];
    if (c.ask === this.last) c = pool[(pool.indexOf(c) + 1) % pool.length];
    this.last = c.ask;
    this.call = c;
    this.left = (hard ? 7.5 : 14) + (c.need.includes('+') || c.need === 'Grind' ? 6 : 0);
    this.g.hud.say(this.g.faces[this.club.captain.face], this.club.captain.name, `Do ${/^[aeio]/i.test(c.ask) ? 'an' : c.ask.startsWith('a ') ? '' : 'a'} ${c.ask}!`.replace('  ', ' ') + ` (${c.how})`);
    this.g.sound.play('beep');
  }
  bank(_s: number, names: string[]) {
    const c = this.call;
    if (!c || !c.need.split('+').every((n) => names.some((q) => q.includes(n)))) return;
    this.landed++;
    this.call = null;
    this.gap = 1.1;
    this.g.sound.play('check');
    this.g.hud.combo('Cantik!', `${this.landed} landed`, 'bank');
  }
  step(dt: number) {
    this.fence();
    if (this.gap > 0) {
      if ((this.gap -= dt) <= 0) this.next();
      return;
    }
    if (!this.call || (this.left -= dt) > 0 || !this.settled) return;
    this.g.player.finishCombo();
    if (!this.call) return;
    this.miss++;
    this.call = null;
    this.gap = 1.2;
    this.g.sound.play('deny');
    this.g.hud.combo('PAPAN'.slice(0, this.miss), this.miss < 5 ? 'Missed that one' : 'That spells PAPAN', 'fail');
    if (this.miss < 5) return;
    const g = this.g, m = this.q.marks.filter((q) => this.landed >= q).length;
    g.leaveStreet();
    g.clubbed(this.club, this.q, m, `${this.landed} landed`, m < 3 ? `<span>Next medal: ${this.q.marks[m]} tricks.</span>` : '<span>Abang Din wants to learn from you now.</span>', this.landed, true, () => g.startStreet(() => new CopyMe(g, this.club, this.q)));
  }
  panel() {
    return cell('Trick', this.call?.ask ?? '...') + cell('Time', this.call ? Math.max(0, this.left).toFixed(1) : '-', this.call && this.left < 4 ? 'hot' : '') + cell('Landed', String(this.landed)) + cell('Misses', 'PAPAN'.slice(0, this.miss).padEnd(5, '-'), this.miss > 3 ? 'hot' : '');
  }
}

/* ---------------------------------------------------------------- Part-time: food rider */
interface Order {
  from: Aim;
  site: Site;
  to: Aim;
  /** Where the note says to leave it: 'guard' or the number of a door. */
  put: 'guard' | number;
  who: string;
  face: string;
  food: string;
  note: string;
  limit: number;
  dist: number;
}
const CARRY = ['Nasi lemak ayam', 'Roti canai banjir', 'Two teh tarik', 'Satay, 20 sticks', 'Hokkien mee', 'Cendol, extra gula', 'Ayam gepuk', 'Mee goreng mamak'];
const WHO = [['Puan Salmah', 'makcik'], ['Mr Tan', 'uncle'], ['Cikgu Devi', 'kakak'], ['Encik Rahman', 'abang'], ['Adik Sofea', 'kakak'], ['Auntie Mary', 'makcik'], ['Dr Kumar', 'uncle']] as const;
const AT_GUARD = ['In a meeting. Leave it at the guard house, please.', 'Pass to Pak Guard, he knows me.', 'Lift is broken again! Guard house is fine.', 'Baby is sleeping, no bell. Leave it with the guard.'];
const AT_DOOR = ['Please bring it to my front door, {b}.', 'Front door of {b}, on the mat. Thank you!', 'My leg is in a cast. {b}, right at the door, please.', 'Not at the guard house, it always goes missing! {b} door.'];
/** Three deliveries through the KL jam: squeeze between the lanes, keep the food level, and leave it where the note says. */
export class Rider extends Street {
  readonly title = 'Food rider shift';
  readonly kind = 'work';
  hold = 2.6;
  n = 0;
  base = 0;
  tips = 0;
  onTime = 0;
  order!: Order;
  loaded = false;
  /** Seconds left on this order, and seconds spent on the whole shift. */
  left = 0;
  spent = 0;
  par = 0;
  /** How well the food has travelled, 0 to 100. */
  food = 100;
  private squeezed = new Set<object>();
  private run = 0;
  private runT = 0;
  private wrong = 0;
  private last = -1;
  private quiet = 0;
  private marks: { m: THREE.Mesh; at: Aim; key: 'guard' | number }[] = [];
  static readonly TRIPS = 3;
  /** `race` is the time challenge: less time on every order, and a bonus for the whole shift. */
  constructor(g: Game, readonly race = false) {
    super(g);
    g.player.startMoto(0x0f9a3f);
    g.player.dress({ ...g.save.wear, top: 'rider', head: 'helmet' });
    g.player.place(26, -5.4, Math.PI / 2);
    g.yaw = Math.PI / 2;
    g.world.jam = 0.92;
    g.world.traffic.clear(26, -4, 16);
    this.next();
  }
  private next() {
    const g = this.g, p = g.player.pos, dark = g.world.sky.night > 0.35, near = (x: number, z: number) => Math.hypot(x - p.x, z - p.z);
    const shops = SPOTS.filter((s) => s.kind === 'food' && (!s.night || dark) && near(s.x, s.z) > 25).sort((a, b) => near(a.x, a.z) - near(b.x, b.z)).slice(0, this.n ? 2 : 3), S = shops[Math.floor(Math.random() * shops.length)];
    const far = SITES.map((q, i) => ({ q, i, d: total(route([S.x, S.z], [q.gate.x, q.gate.z])) })).filter((q) => q.i !== this.last && q.d > 130).sort((a, b) => a.d - b.d), pick = far[Math.min(far.length - 1, this.n + Math.floor(Math.random() * 3))];
    this.last = pick.i;
    const [who, face] = WHO[Math.floor(Math.random() * WHO.length)], put = this.n === 0 && !g.save.work.rider ? 'guard' as const : Math.random() < 0.42 ? 'guard' as const : Math.floor(Math.random() * pick.q.doors.length), say = put === 'guard' ? AT_GUARD : AT_DOOR;
    this.order = {
      from: { x: S.x, z: S.z, name: S.name }, site: pick.q, to: { x: pick.q.gate.x, z: pick.q.gate.z, name: pick.q.name }, put, who, face, food: CARRY[Math.floor(Math.random() * CARRY.length)],
      note: say[Math.floor(Math.random() * say.length)].replace('{b}', put === 'guard' ? '' : pick.q.doors[put].name), dist: pick.d, limit: Math.round((14 + pick.d / 5.6 + (put === 'guard' ? 0 : 6)) * (this.race ? 0.8 : 1)),
    };
    this.par += this.order.limit * 0.72 + total(route([p.x, p.z], [S.x, S.z])) / 7.5 + 4;
    this.loaded = false;
    this.food = 100;
    this.wrong = 0;
    this.crowd();
  }
  /** Everybody else in KL is taking the same road. */
  private crowd() {
    const p = this.g.player.pos, a = this.aim();
    this.g.world.traffic.crowdOnto(route([p.x, p.z], [a.x, a.z]));
  }
  private clearMarks() {
    for (const q of this.marks) q.m.removeFromParent(), q.m.geometry.dispose(), (q.m.material as THREE.Material).dispose();
    this.marks = [];
  }
  private setMarks() {
    this.clearMarks();
    const S = this.order.site, list: [Aim, 'guard' | number][] = [[{ ...S.guard, name: 'Guard house' }, 'guard'], ...S.doors.map((d, i): [Aim, number] => [d, i])];
    for (const [at, key] of list) {
      const m = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.75, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: key === 'guard' ? 0x4da3ff : 0xffc61a, transparent: true, opacity: 0.9, depthWrite: false }));
      m.position.set(at.x, 0.2, at.z);
      this.g.scene.add(m);
      this.marks.push({ m, at, key });
    }
  }
  /** Is he past the gate, where the note matters more than the arrow? */
  private get inside() {
    const S = this.order.site, p = this.g.player.pos;
    return this.loaded && blockAt(p.x, p.z)?.id === S.block && Math.hypot(p.x - S.gate.x, p.z - S.gate.z) < 90 && (Math.hypot(p.x - S.gate.x, p.z - S.gate.z) < 16 || Math.abs(p.z - BLOCKS[S.block].cz) < 48);
  }
  aim() {
    return !this.loaded ? this.order.from : this.inside ? this.marks.find((q) => q.key === this.order.put)!.at : this.order.to;
  }
  /** In through the gate and up the driveway, never round the block. */
  path(x: number, z: number): Pt[] | null {
    if (!this.inside) return null;
    const S = this.order.site, a = this.aim(), up = S.gate.z - 9, out: Pt[] = [[x, z]];
    if (z > up) out.push([S.gate.x, up]);
    if (Math.abs(a.z - (z > up ? up : z)) > 5) out.push([S.gate.x, a.z]);
    out.push([a.x, a.z]);
    return out;
  }
  tags() {
    return this.loaded && this.inside ? this.marks.map((q) => ({ x: q.at.x, z: q.at.z, name: q.key === 'guard' ? 'Guard house' : `${q.at.name} door`, c: q.key === 'guard' ? '#4da3ff' : '#ffc61a' })) : [];
  }
  private get spot() {
    const p = this.g.player;
    return this.loaded && p.speed < 4 ? this.marks.find((q) => Math.hypot(q.at.x - p.pos.x, q.at.z - p.pos.z) < 2.3) ?? null : null;
  }
  use() {
    const q = this.spot;
    return q ? { label: q.key === 'guard' ? 'Leave with the guard' : `Leave at the ${q.at.name} door`, icon: 'bag' } : null;
  }
  /** Bumps shake the bag. */
  bumped(hard: number) {
    if (!this.loaded || this.quiet > 0) return;
    const was = this.food;
    this.quiet = 1.1;
    this.run = 0;
    this.food = Math.max(0, was - (hard > 2 ? 30 : 6));
    if (hard > 2 || (was >= 60 && this.food < 60)) this.g.hud.toast(hard > 2 ? 'Aduh! The soup!' : 'Careful, it is spilling', 'Bumps shake the food, and shaken food means smaller tips.', 'bad', 2200);
  }
  tick(_dt: number) {
    for (const q of this.marks) q.m.scale.setScalar(1 + Math.sin(this.g.world.t * 4) * 0.07);
  }
  step(dt: number) {
    const g = this.g, p = g.player;
    this.t += dt;
    this.spent += dt;
    this.quiet -= dt;
    if (this.loaded) this.left -= dt;
    this.weave(dt);
    if (!this.loaded) {
      if (Math.hypot(this.order.from.x - p.pos.x, this.order.from.z - p.pos.z) > 6.5 || p.speed > 6) return;
      const o = this.order;
      this.loaded = true;
      this.left = o.limit;
      this.setMarks();
      this.crowd();
      g.sound.play('buy');
      g.hud.say(g.faces[o.face], o.who, `${o.food} to ${o.site.name}. ${o.note}`);
    }
  }
  /** Threading between queues: every car passed at speed without touching counts. */
  private weave(dt: number) {
    const g = this.g, p = g.player;
    if ((this.runT -= dt) <= 0) this.run = 0;
    if (p.speed < 6) return;
    for (const c of g.world.traffic.cars) {
      if (c.off || c.k === 3 || c.v > 3.5 || this.squeezed.has(c)) continue;
      const dx = c.x - p.pos.x, dz = c.z - p.pos.z;
      if (dx * dx + dz * dz > 6.2) continue;
      this.squeezed.add(c);
      setTimeout(() => this.squeezed.delete(c), 6000);
      this.run++;
      this.runT = 2.6;
      if (this.run % 5) continue;
      const pay = Math.min(1.5, 0.5 * (this.run / 5));
      this.tips = Math.round((this.tips + pay) * 2) / 2;
      g.sound.play('coin');
      g.hud.combo(`Celah! x${this.run}`, `+RM ${pay.toFixed(2)} for clean riding`, 'bank');
      g.fadeCombo(1.6);
    }
  }
  /** Puts the food down where he is standing. */
  act() {
    const q = this.spot, g = this.g, o = this.order;
    if (!q) return;
    if (q.key !== o.put) {
      // One honest chance to read the note again; then it stays where it is
      this.wrong++;
      g.sound.play('deny');
      if (this.wrong < 2) return void g.hud.say(g.faces[o.face], o.who, `Not there! ${o.note}`);
    }
    const right = q.key === o.put, late = this.left < 0, k = clamp(this.left / o.limit, 0, 1), rain = g.world.wet > 0.4 ? 1.5 : 1, fast = late ? 0 : k > 0.45 ? 2 : k > 0.2 ? 1 : 0;
    const pay = 3 * rain + Math.round(o.dist / 150) * 0.5, tip = !right || late ? 0 : Math.round((1 + [0, 2, 4][fast]) * rain * (0.4 + 0.6 * (this.food / 100)) * (this.race ? 1.4 : 1) * 2) / 2;
    this.n++;
    this.base += pay;
    this.tips += tip;
    if (!late && right) this.onTime++;
    g.sound.play('shutter');
    setTimeout(() => g.sound.play(tip ? 'coin' : 'back'), 260);
    const line = !right ? 'I said not there... never mind, I will go and look for it.' : late ? 'Sejuk dah makanan ni. Never mind, thank you.' : this.food < 45 ? 'Eh, why is the soup outside the packet?' : fast === 2 ? 'So fast! Still hot. Take this, for petrol.' : fast ? 'Sampai dah! Terima kasih, dik.' : 'Just in time. Careful on the road.';
    g.hud.say(g.faces[o.face], o.who, line);
    g.hud.toast(`Photo sent: ${q.key === 'guard' ? 'guard house' : `${q.at.name} door`}`, `Delivery RM ${pay.toFixed(2)}${tip ? `, ${['on time', 'cepat', 'KILAT'][fast]} tip RM ${tip.toFixed(2)}` : ', no tip'}`, tip ? 'good' : 'bad');
    this.clearMarks();
    if (this.n < Rider.TRIPS) return this.next();
    this.finish();
  }
  private finish() {
    const g = this.g, m = this.onTime === 3 && this.tips >= 9 ? 3 : this.onTime === 3 ? 2 : this.onTime > 0 ? 1 : 0, race = this.race, u = this.spent / this.par, extra = !race || this.onTime < 2 ? 0 : u <= 0.85 ? 20 : u <= 1 ? 12 : u <= 1.15 ? 6 : 0;
    const line = race ? (extra ? `Time challenge: ${fmtTime(this.spent)}, bonus RM ${extra}!` : `Time challenge: ${fmtTime(this.spent)}. The bonus starts at ${fmtTime(this.par * 1.15)}, with two orders on time.`) : `Shift time ${fmtTime(this.spent)}.`;
    if (race && extra && (g.save.best['rider-race'] === undefined || this.spent < g.save.best['rider-race'])) g.save.best['rider-race'] = this.spent;
    if (extra === 20) g.xp(40);
    g.leaveStreet();
    g.shift('rider', m, this.base + extra, this.tips, `${this.onTime} of 3 on time`, line, () => g.startStreet(() => new Rider(g, race)));
  }
  panel() {
    const o = this.order, k = this.left / o.limit, tier = k > 0.45 ? 'Kilat' : k > 0.2 ? 'Cepat' : 'On time';
    return cell('Drop', `${Math.min(3, this.n + 1)}/3`) + (this.loaded ? cell('Leave at', o.put === 'guard' ? 'Guard house' : `${o.site.doors[o.put].name} door`, 'pin') + bar(this.left > 0 ? `${tier} ${Math.ceil(this.left)} s` : 'Late', k, k > 0.45) + bar('Food', this.food / 100, this.food > 80) : cell('Collect at', o.from.name.split(' ').slice(0, 3).join(' '))) + (this.race ? cell('Shift', `${fmtTime(this.spent)} / ${fmtTime(this.par)}`, this.spent > this.par ? 'hot' : '') : cell('Tips', `RM ${this.tips.toFixed(2)}`));
  }
  stop() {
    this.clearMarks();
    this.g.world.jam = 0;
    this.g.world.traffic.crowdOnto(null);
    this.g.player.setMode('walk');
    this.g.player.dress(this.g.save.wear);
  }
}

/* ---------------------------------------------------------------- Part-time: tour guide */
export interface Ask { q: string; a: [string, string, string] }
/** First answer is the right one. */
export const TRIVIA: Record<string, Ask[]> = {
  dataran: [{ q: 'What happened on this field at midnight, 31 August 1957?', a: ['The Malayan flag went up', 'The first F1 race', 'The first LRT ran'] }],
  jamek: [{ q: 'Which two rivers meet behind this mosque?', a: ['Klang and Gombak', 'Pahang and Perak', 'Kinta and Muar'] }],
  pasarseni: [{ q: 'What was Central Market before it sold crafts?', a: ['A wet market', 'A cinema', 'A prison'] }],
  petaling: [{ q: 'What do people call this neighbourhood?', a: ['Chinatown', 'Little Paris', 'The Docklands'] }],
  m118: [{ q: 'How many floors does this tower have?', a: ['118', '88', '57'] }],
  kltower: [{ q: 'What is this tower standing on?', a: ['A rainforest hill', 'An island', 'An old mine'] }],
  bintang: [{ q: 'What does Bukit Bintang mean?', a: ['Star Hill', 'Moon River', 'Gold Street'] }],
  alor: [{ q: 'What should we come to Jalan Alor for?', a: ['Street food at night', 'Antique books', 'Snow'] }],
  negara: [{ q: 'What is the blue roof shaped like?', a: ['An open umbrella', 'A ship', 'A drum'] }],
  muzium: [{ q: 'What do the big murals outside show?', a: ['Malaysian history', 'Outer space', 'Football'] }],
  klcc: [{ q: 'How long were these the tallest buildings in the world?', a: ['Six years', 'One week', 'Fifty years'] }],
  saloma: [{ q: 'What is this bridge shaped like?', a: ['A betel leaf arrangement', 'A dragon', 'A canoe'] }],
  bts: [{ q: 'What is hiding inside this mall?', a: ['A roller coaster', 'A volcano', 'A ski slope'] }],
};
const GUESTS = [['Emma', 'kakak'], ['Kenji', 'uncle'], ['Sara', 'atlet'], ['Tom', 'abang'], ['Lucia', 'kakak'], ['Omar', 'pelari']] as const;
export class Tour extends Street {
  readonly title = 'City tour';
  readonly kind = 'work';
  hold = 2.6;
  mood = 82;
  tips = 0;
  right = 0;
  stop_ = 0;
  readonly stops: { l: Landmark; at: Aim }[];
  private guests: Npc[] = [];
  private names: string[];
  private trail: [number, number, number][] = [];
  private ask: { o: Ask; order: number[]; wait: number } | null = null;
  private nag = 0;
  constructor(g: Game) {
    super(g);
    g.player.setMode('walk');
    g.player.place(-306.6, 46, Math.PI / 2);
    g.yaw = 0;
    const group = [[['dataran', 'jamek', 'pasarseni'], ['dataran', 'pasarseni', 'petaling'], ['jamek', 'petaling', 'm118'], ['dataran', 'jamek', 'kltower']]][0][Math.floor(Math.random() * 4)];
    let from: Pt = [-306, 46];
    this.stops = group.map((id) => {
      const l = LANDMARKS.find((q) => q.id === id)!, at = { ...g.viewpoint(l, from[0], from[1]), name: l.short };
      from = [at.x, at.z];
      return { l, at };
    });
    const k = Math.floor(Math.random() * GUESTS.length), who = [0, 1, 2].map((i) => GUESTS[(k + i * 2) % GUESTS.length]);
    this.names = who.map((w) => w[0]);
    this.guests = g.world.crowd.hire(who.map((w) => w[1]));
    this.guests.forEach((n, i) => Object.assign(n, { x: -309.4, z: 43.4 + i * 1.7, y: 0.12, a: Math.PI / 2 }));
  }
  aim() {
    return this.ask ? null : this.stops[Math.min(this.stop_, 2)].at;
  }
  dots() {
    return this.guests.map((n) => ({ x: n.x, z: n.z, c: '#7cd6ff' }));
  }
  tick(dt: number) {
    const p = this.g.player, T = this.trail, last = T.at(-1);
    if (!last || Math.hypot(last[0] - p.pos.x, last[1] - p.pos.z) > 0.4) T.push([p.pos.x, p.pos.z, p.pos.y]);
    if (T.length > 160) T.shift();
    this.guests.forEach((n, i) => {
      // Each walks in the footsteps of whoever is in front
      const back = T[Math.max(0, T.length - 6 - i * 4)] ?? [p.pos.x, p.pos.z, p.pos.y], side = (i - 1) * 0.5, dx = back[0] + Math.cos(p.heading) * side - n.x, dz = back[1] - Math.sin(p.heading) * side - n.z, d = Math.hypot(dx, dz), v = this.hold > 0 || d < 0.5 ? 0 : Math.min(5.6, d * 1.7);
      n.v += (v - n.v) * Math.min(1, dt * 8);
      if (d > 0.05) (n.x += (dx / d) * Math.min(d, n.v * dt)), (n.z += (dz / d) * Math.min(d, n.v * dt));
      const a = n.v > 0.4 ? Math.atan2(dx, dz) : Math.atan2(p.pos.x - n.x, p.pos.z - n.z);
      n.a += Math.atan2(Math.sin(a - n.a), Math.cos(a - n.a)) * Math.min(1, dt * 7);
      n.y = this.g.world.col.ground(n.x, n.z, n.y, 0.6);
      n.pose = this.ask && n.v < 0.4 && i === this.stop_ % 3 ? 'lambai' : null;
    });
  }
  step(dt: number) {
    const g = this.g, p = g.player.pos;
    this.t += dt;
    if (this.ask) {
      if (this.ask.wait > 0 && (this.ask.wait -= dt) <= 0) this.after();
      return;
    }
    const far = Math.max(0, ...this.guests.map((n) => Math.hypot(n.x - p.x, n.z - p.z)));
    this.mood -= dt * (0.34 + (far > 15 ? 4.5 : 0));
    this.nag -= dt;
    if (far > 15 && this.nag <= 0) {
      this.nag = 6;
      g.hud.say(g.faces[this.guests[2]?.kind ?? 'kakak'], this.names[2], 'Wait for us! We are on holiday, not a marathon.');
    }
    if (this.mood <= 0) return this.finish();
    const s = this.stops[this.stop_];
    if (Math.hypot(s.at.x - p.x, s.at.z - p.z) > 7) return;
    if (far > 9) return;
    const list = TRIVIA[s.l.id], o = list[Math.floor(Math.random() * list.length)], order = [0, 1, 2].sort(() => Math.random() - 0.5), i = this.stop_ % 3;
    this.ask = { o, order, wait: 0 };
    g.player.speed = g.player.pace = 0;
    // Everybody turns to look at what they are asking about
    const [fx, , fz] = s.l.focus[0];
    g.yaw = Math.atan2(fx - p.x, fz - p.z);
    g.sound.play('ui');
    g.hud.quiz({ img: g.faces[this.guests[i]?.kind ?? 'kakak'], name: this.names[i], ask: o.q, answers: order.map((k) => o.a[k]), pick: (n) => this.answer(n) });
  }
  answer(n: number) {
    const A = this.ask!, ok = A.order[n] === 0, g = this.g;
    g.hud.mark(A.order.indexOf(0), n);
    if (ok) {
      this.right++;
      this.mood = Math.min(100, this.mood + 16);
      const tip = 2 + Math.round(this.mood / 34);
      this.tips += tip;
      g.sound.play('coin');
      g.hud.toast(`Tip RM ${tip}`, this.stops[this.stop_].l.fact, 'good', 4200);
    } else {
      this.mood -= 18;
      g.sound.play('deny');
      g.hud.toast('Hmm, are you sure?', this.stops[this.stop_].l.fact, 'bad', 4200);
    }
    A.wait = 2.2;
  }
  private after() {
    this.ask = null;
    this.g.hud.quiz(null);
    this.stop_++;
    if (this.stop_ >= this.stops.length || this.mood <= 0) this.finish();
  }
  private finish() {
    const g = this.g, base = 4 * this.stop_, m = this.stop_ < 3 ? 0 : this.right === 3 && this.mood >= 80 ? 3 : this.right >= 2 && this.mood > 50 ? 2 : 1;
    g.leaveStreet();
    g.shift('guide', m, base, this.tips, m ? `Mood ${Math.round(this.mood)}%` : 'They took a taxi', `${this.right} of 3 questions right.`, () => g.startStreet(() => new Tour(g)));
  }
  get frozen() {
    return this.hold > 0 || !!this.ask;
  }
  panel() {
    return cell('Stop', `${Math.min(3, this.stop_ + 1)}/3`) + bar('Mood', this.mood / 100, this.mood > 78) + cell('Tips', `RM ${this.tips.toFixed(2)}`);
  }
  stop() {
    this.g.hud.quiz(null);
    this.g.world.crowd.release(this.guests);
  }
}

/* ---------------------------------------------------------------- Taman Botani plant hunt */
const PLANTS: { model: string; name: string; fact: string; s: number; tint?: number }[] = [
  { model: 'bunga', name: 'Bunga Raya', fact: 'The hibiscus has been the national flower since 1960. Five petals for the five principles of Rukun Negara.', s: 1.5, tint: 0xe2383f },
  { model: 'rafflesia', name: 'Rafflesia', fact: 'The biggest flower in the world, up to a metre across. It smells of old meat, and flies love it.', s: 1.3 },
  { model: 'periukkera', name: 'Periuk Kera', fact: 'Pitcher plants trap insects in a cup of juice. The name means monkey pot.', s: 1.5 },
  { model: 'orkid', name: 'Orkid', fact: 'Malaysia has more than two thousand kinds of wild orchid.', s: 1.4 },
  { model: 'kantan', name: 'Bunga Kantan', fact: 'Torch ginger. Shave the bud finely and your laksa is finally laksa.', s: 1.4 },
];
export class Hunt extends Street {
  readonly title = 'Plant hunt';
  readonly kind = 'botani';
  left = 110;
  hold = 2.6;
  private stuck = 0;
  readonly list: { x: number; z: number; i: number; m: THREE.Object3D; got: boolean }[] = [];
  static readonly MARKS = [15, 40, 58];
  constructor(g: Game) {
    super(g);
    g.player.setMode('walk');
    g.player.place(-344, 331, Math.PI);
    g.yaw = Math.PI;
    PLANTS.forEach((P, i) => {
      for (let t = 0; t < 200; t++) {
        const x = -360 + (Math.random() - 0.5) * 92, z = 300 + (Math.random() - 0.5) * 92;
        if (Math.hypot((x + 360) / 31, (z - 300) / 23) < 1 || g.world.col.inside(x, 0.6, z, 0.9) || Math.hypot(x + 344, z - 331) < 14 || this.list.some((q) => Math.hypot(q.x - x, q.z - z) < 17)) continue;
        const m = gear(g.kit, P.model, P.tint ?? 0xffffff);
        m.position.set(x, 0.14, z);
        m.rotation.y = Math.random() * TAU;
        m.scale.setScalar(P.s);
        g.scene.add(m);
        this.list.push({ x, z, i, m, got: false });
        break;
      }
    });
  }
  private get near() {
    const p = this.g.player.pos;
    return this.list.filter((q) => !q.got).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) })).sort((a, b) => a.d - b.d)[0];
  }
  aim() {
    // After a while with no luck, the gardener points the way
    const n = this.near;
    return n && this.stuck > 20 ? { x: n.q.x, z: n.q.z, name: 'Somewhere here' } : null;
  }
  step(dt: number) {
    const g = this.g, n = this.near;
    this.left -= dt;
    this.stuck += dt;
    for (const q of this.list) if (q.got) q.m.scale.multiplyScalar(Math.exp(-6 * dt)), (q.m.position.y += dt * 1.6);
    if (n && n.d < 2.3) {
      n.q.got = true;
      this.stuck = 0;
      g.sound.play('check');
      g.player.emote = 'cheer';
      g.xp(4);
      g.hud.toast(PLANTS[n.q.i].name, PLANTS[n.q.i].fact, 'good', 5200);
    }
    const found = this.list.filter((q) => q.got).length;
    if (found < this.list.length && this.left > 0) return;
    const all = found === this.list.length, m = all ? Hunt.MARKS.filter((q) => this.left >= q).length : 0;
    g.leaveStreet();
    g.reward('botani', m, [0, 10, 20, 35][m], Math.round(110 - this.left), false);
    if (all) g.goal('botani');
    g.job('botani');
    g.results('Taman Botani', '#386641', m, `${found} of ${this.list.length} plants`, all ? `Found with ${Math.ceil(Math.max(0, this.left))} seconds to spare.` : 'Watch the gauge: the closer you are, the warmer it gets.', () => g.startStreet(() => new Hunt(g)));
  }
  panel() {
    const n = this.near, w = n ? clamp(1 - (n.d - 2) / 38, 0, 1) : 0;
    return cell('Time', Math.max(0, this.left).toFixed(0), this.left < 15 ? 'hot' : '') + cell('Plants', `${this.list.filter((q) => q.got).length}/${this.list.length}`) + bar(w > 0.85 ? 'Panas!' : w > 0.6 ? 'Warm' : w > 0.3 ? 'Suam' : 'Sejuk', w, w > 0.85);
  }
  stop() {
    for (const q of this.list) q.m.removeFromParent();
  }
}
export { book };
