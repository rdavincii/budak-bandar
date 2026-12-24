/**
 * Balik Sebelum Maghrib.
 * Loop: slip out for santan, have as much fun as you dare, get home before Maghrib. Anything a makcik sees turns
 * into gossip you can chase and pop; gossip that lands raises the slippers; at five, Mak comes out herself.
 */
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrap } from '../core/util';
import { Mesher, type Coat } from './build';
import type { Bunyi } from './bunyi';
import { Figure, PEOPLE, SAMAR, thing, type Act, type Mood, type Name, type Person } from './cast';
import { daylight, ink, LAMPS, Press, U } from './ink';
import { along, Field, laneS, onField, Ways, type Hide, type Kampung } from './kampung';
import { DENGAR, HAL, KAWAN, MAK, PUJUK, SALAM, SAPA, TUDIA, type Hal } from './kata';
import { L } from './paint';
import type { Pad } from './pad';
import type { Msg, Ui } from './ui';

const LONG = 215, JOG = 5.3, DASH = 8.3, MAKV = 6.75, SANTAN = 3, any = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const face2 = (ax: number, az: number, bx: number, bz: number) => Math.atan2(bx - ax, bz - az);
type Phase = 'tajuk' | 'intro' | 'main' | 'potong' | 'tangkap' | 'sampai' | 'habis';
interface Wit { name: Name; label: string; f: Figure; pos: THREE.Vector3; base: number; act: Act; prop: THREE.Object3D | null; phone: THREE.Object3D; st: 'biasa' | 'nampak' | 'cerita' | 'dengar'; t: number; hal: Hal; friend: number; salam: boolean; hi: number; shot: boolean; walk: [number, number, number, number] | null; seat: number; tells: boolean }
interface Bisik { m: THREE.Group; to: THREE.Vector3; who: Wit | null; hal: Hal; hop: number; from: THREE.Vector3; t: number }
interface Slip { m: THREE.Object3D; st: 'tangan' | 'terbang' | 'tanah' | 'hilang'; v: THREE.Vector3; t: number; near: boolean }
interface Hen { m: THREE.Mesh; x: number; z: number; a: number; v: number; run: number; t: number; hop: number; mad: number }
interface Offer { label: string; d: number; hold: number; bad: boolean; run: () => void; busy?: Act }

export class Game {
  phase: Phase = 'tajuk';
  t = 0;
  /** 0 at a quarter to six, 1 at Maghrib. */
  day = 0.42;
  level = 0;
  points = 0;
  boy = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, a: 0, sta: 1, stun: 0, tired: false, hide: null as Hide | null, veil: 0, santan: false, money: 5, kuih: 0, step: 0, sawHide: false };
  readonly fig: Figure;
  readonly mak: Figure;
  makAt = { x: 0, z: 0, a: 0, out: false, st: 'rumah' as 'rumah' | 'kejar' | 'cari' | 'baling' | 'pulang', t: 0, cool: 2, know: { x: 0, z: 0 }, sees: false, lost: 0, bare: false, talk: 0, sense: 6, threw: false, wait: 0, thrill: 0 };
  wits: Wit[] = [];
  slips: Slip[] = [];
  private gossip: Bisik[] = [];
  private kids: { f: Figure; x: number; z: number; a: number; home: [number, number]; t: number }[] = [];
  ball = { m: null as unknown as THREE.Mesh, p: new THREE.Vector3(), v: new THREE.Vector3(), win: 0, own: 0, mine: false };
  private hens: Hen[] = [];
  private scare: number[] = [];
  private cat!: THREE.Mesh;
  car = { m: null as unknown as THREE.Mesh, s: 20, dir: 1, v: 0, out: false, hon: 0, x: 0, z: 0, a: 0 };
  private ways: Ways;
  private toBoy: Field;
  private toKnow: Field;
  private plan = 0;
  private yaw = 0;
  private pitch = 0.13;
  private free = 0;
  private shake = 0;
  private stop = 0;
  private calm = 0;
  private hold = 0;
  private busy: Act | null = null;
  private doors: { x: number; z: number; hx: number; hz: number; used: boolean; t: number }[] = [];
  private mangoes = 3;
  private goals = 0;
  private deeds = new Set<Hal>();
  private msgs: Msg[] = [];
  private photos: HTMLCanvasElement[] = [];
  private papped: HTMLCanvasElement | null = null;
  private told = new Set<number>();
  private bag: THREE.Object3D;
  private puffs: { p: THREE.Vector3; v: THREE.Vector3; t: number; s: number }[] = [];
  private puffM: THREE.InstancedMesh;
  private script: [number, () => void][] = [];
  private pt = 0;
  private lampT = 0;
  private seen = 0;
  private tip = new Set<string>();
  private home: { x: number; z: number; a: number };
  private at = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private look = new THREE.Vector3();
  private shot = new THREE.PerspectiveCamera(30, 1.6, 0.16, 2600);
  private tapped = false;
  private dashSnd = 0;

  constructor(private press: Press, private scene: THREE.Scene, private cam: THREE.PerspectiveCamera, private k: Kampung, private ui: Ui, private pad: Pad, private snd: Bunyi) {
    this.ways = new Ways(k.bumps);
    this.toBoy = new Field(this.ways);
    this.toKnow = new Field(this.ways);
    this.home = k.homes[58].stairs;
    const small = (f: (m: Mesher) => void) => { const m = new Mesher(); f(m); const o = m.mesh(); o.matrixAutoUpdate = true; o.layers.set(Press.LIVE); return o; };
    this.fig = new Figure(PEOPLE.adik);
    this.mak = new Figure(PEOPLE.mak);
    scene.add(this.fig.root, this.mak.root);
    this.bag = small((m) => { m.blob(0, -0.2, 0, 0.15, { col: 0xf4fff4, id: 201 }, 1.1, 9); m.box(0, -0.3, 0, 0.17, 0.13, 0.12, { col: 0x4fae6a, id: 202 }); m.rod([0, -0.06, -0.05], [0, 0.03, 0], 0.012, { col: 0xf4fff4, id: 201 }, 4); });
    this.fig.hands[0].add(this.bag);
    for (let i = 0; i < 2; i++) this.slips.push({ m: thing('selipar', { shoe: 0xe5352c, shoealt: 0xfff2d8 }), st: 'tangan', v: new THREE.Vector3(), t: 0, near: false });
    // What people hold
    const phone = () => small((m) => m.box(0, -0.06, 0.02, 0.09, 0.17, 0.02, { col: 0x3a2a58, id: 203 }));
    const props: Partial<Record<Act, () => THREE.Object3D>> = {
      sapu: () => small((m) => { m.tilt(0.5, 0, 0.1); m.rod([0, -0.95, 0], [0, 0.55, 0], 0.017, { col: 0xd8a24a, id: 204 }, 5); m.lathe([[0.13, -1.25], [0.03, -0.85]], { col: 0xb5803c, lay: L.slats, m: 0.3, id: 205 }, 8); }),
      kipas: () => small((m) => m.box(0, 0.12, 0.03, 0.3, 0.27, 0.015, { col: 0xf6dfa6, lay: L.pelikat, m: 0.25, id: 206 })),
      siram: () => small((m) => { m.lathe([[0.12, -0.3], [0.14, -0.1], [0.12, -0.05]], { col: 0x5cc0a8, id: 207 }, 9); m.rod([0, -0.25, 0.1], [0, -0.04, 0.36], 0.025, { col: 0x5cc0a8, id: 208 }, 6); }),
    };
    const alt: Person = { ...PEOPLE.bedah, wide: 1, look: { ...PEOPLE.bedah.look, hair: 0xd9602c, hairalt: 0xffe0c8, top: { col: 0x2f9f8f, lay: L.batik, m: 0.5 }, low: { col: 0x2f9f8f, lay: L.batik, m: 0.5 } } };
    const add = (name: Name, label: string, s: number, o: number, act: Act, p: Person = PEOPLE[name], seat = 0, walk: Wit['walk'] = null, tells = true) => {
      const q = along(s, o), c = along(s, 0), f = new Figure(p), prop = props[act]?.() ?? null, ph = phone();
      if (prop) f.hands[1].add(prop);
      f.hands[1].add(ph);
      ph.visible = false;
      f.act = act;
      scene.add(f.root);
      this.wits.push({ name, label, f, pos: f.root.position.set(q.x, seat, q.z), base: face2(q.x, q.z, c.x, c.z), act, prop, phone: ph, st: 'biasa', t: 0, hal: 'mangga', friend: 0, salam: false, hi: 0, shot: false, walk, seat, tells });
    };
    add('bedah', 'Makcik Bedah', 67.5, 4.9, 'sapu');
    add('senah', 'Makcik Senah', 63.2, -4.35, 'kipas', undefined, 0.17);
    add('som', 'Nek Som', 65, -4.35, 'kipas', undefined, 0.2);
    add('yati', 'Kak Yati', 96, -5.75, 'jual');
    add('rokiah', 'Makcik Rokiah', 117, 5.3, 'siram');
    add('bedah', 'Makcik Leha', 141, -4.5, 'pinggang', alt);
    { const a = along(30, -7.5), b = along(46.5, -8.2); add('abu', 'Pak Abu', 36, -8, 'jalan', undefined, 0, [a.x, a.z, b.x, b.z]); }
    add('mat', 'Pak Mat', 154.4, 6.95, 'jual', undefined, 0.24, null, false);
    for (const n of ['boon', 'muthu', 'aina'] as const) { const f = new Figure(PEOPLE[n]), i = this.kids.length, h: [number, number] = [[-66, 92], [-54, 104], [-72, 84]][i] as [number, number]; scene.add(f.root); this.kids.push({ f, x: h[0], z: h[1], a: 0, home: h, t: 1 + i }); }
    this.ball.m = small((m) => { m.blob(0, 0, 0, 0.19, { col: 0xffffff, id: 210 }, 1, 11); for (let i = 0; i < 6; i++) { const a = i * 1.05; m.blob(Math.cos(a) * 0.125, (i % 2 ? 0.085 : -0.085), Math.sin(a) * 0.125, 0.062, { col: 0x33283c, id: 211 }, 1, 6); } }) as THREE.Mesh;
    this.cat = thing('kucing', { body: 0xf0a050, eye: 0x2a1628 });
    this.car.m = thing('kereta', { body: 0xe8c04a, glass: 0x6f86b4, tyre: 0x33283c, rim: 0xe8e4ea, chrome: 0xf2efe8, lamp: { col: 0xfff3c4, glow: 1 }, tail: 0xe5453c });
    scene.add(this.ball.m, this.cat, this.car.m);
    { const c = along(127, 4.9); this.cat.position.set(c.x, 0, c.z); this.cat.rotation.y = c.a - 1.6; }
    let n = 0;
    for (let i = 0; i < 400 && n < 7; i++) { const q = along(100 + Math.random() * 14, 4.6 + Math.random() * 6); if (!k.free(q.x, q.z, 0.35)) continue; const m = thing('ayam', { body: [0xfff2dc, 0xe8a05a, 0x7a4a3c][n % 3], comb: 0xe5453c, beak: 0xf0a83c }); scene.add(m); this.hens.push({ m, x: q.x, z: q.z, a: Math.random() * 6, v: 0, run: 0, t: Math.random() * 2, hop: 0, mad: 0 }); n++; }
    // Parked motorbikes, one per gate
    for (const [s, o, c] of [[27, 5.2, 0xd8382f], [74, 6, 0x2f8f82], [148.5, 7.8, 0x3f6fd0], [124, 6.6, 0xf2f0ea]] as const) { const q = along(s, o); if (!k.free(q.x, q.z, 0.5)) continue; const b = thing('kapcai', { bike: c, paint: 0xfff6e8, white: 0xffffff, lamp: 0xfff0c0, rim: 0xc8c8d8, trim: 0x33283c, tail: 0xe5453c, tyre: 0x33283c }, false); b.position.set(q.x, 0, q.z); b.rotation.y = q.a + 1.9; b.updateMatrix(); scene.add(b); k.bumps.add({ x: q.x, z: q.z, r: 0.42, top: 1 }); }
    for (const h of Object.entries(k.homes).filter(([i, h]) => +i !== 58 && laneS(h.stairs.x, h.stairs.z).s > 40).map(([, h]) => h).sort((p, q) => laneS(p.stairs.x, p.stairs.z).d - laneS(q.stairs.x, q.stairs.z).d).slice(0, 6)) this.doors.push({ x: h.stairs.x, z: h.stairs.z, hx: h.front.x, hz: h.front.z, used: false, t: 0 });
    const pm = new Mesher();
    pm.blob(0, 0, 0, 1, { col: 0xfff7ea, id: 215 } as Coat, 1, 7);
    this.puffM = new THREE.InstancedMesh(pm.geometry(), ink(), 40);
    this.puffM.frustumCulled = false;
    scene.add(this.puffM);
    ui.on('#cover .go', () => this.begin());
    ui.on('#pause', () => this.pause(true));
    ui.on('#back', () => this.pause(false));
    ui.on('#again', () => this.begin());
    ui.on('#retry', () => this.begin());
    ui.on('#share', () => void ui.share());
    ui.on('#quiet', () => { snd.setMute(!snd.mute); document.getElementById('quiet')!.textContent = snd.mute ? 'BUNYI: TUTUP' : 'BUNYI: ADA'; });
    addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') this.pause(!this.paused); });
    addEventListener('pointerdown', () => (this.tapped = true));
    document.addEventListener('visibilitychange', () => document.hidden && this.pause(true));
    this.reset();
  }

  paused = false;
  pause(on: boolean) {
    if (on && !['main', 'intro', 'potong'].includes(this.phase)) return;
    this.paused = on;
    this.snd.playing = !on;
    this.ui.page(on ? 'stop' : '');
    this.pad.reset();
  }

  /* ---------------------------------------------------------------- Setting up a round */
  private reset() {
    const b = this.boy, h = this.home, f = { x: Math.sin(h.a), z: Math.cos(h.a) };
    Object.assign(b, { x: h.x + f.x * 1.7, z: h.z + f.z * 1.7, y: 0, vx: 0, vz: 0, vy: 0, a: h.a + Math.PI, sta: 1, stun: 0, tired: false, hide: null, veil: 0, santan: false, money: 5, kuih: 0, sawHide: false });
    this.fig.wear(PEOPLE.adik);
    Object.assign(this.makAt, { x: h.x - f.x * 0.2, z: h.z - f.z * 0.2, a: h.a, out: false, st: 'rumah', t: 0, cool: 2, know: { x: h.x, z: h.z }, sees: false, lost: 0, bare: false, talk: 0, sense: 6 });
    this.level = this.points = this.goals = this.calm = this.hold = this.stop = this.seen = 0;
    this.day = 0;
    this.mangoes = 3;
    this.deeds.clear();
    this.msgs = [];
    this.photos = [];
    this.papped = null;
    this.told.clear();
    this.scare = [];
    this.script = [];
    this.pt = 0;
    for (const g of this.gossip) this.scene.remove(g.m);
    this.gossip = [];
    for (const w of this.wits) Object.assign(w, { st: 'biasa', t: 0, friend: 0, salam: false, hi: 0, shot: false }), (w.f.mood = 'biasa');
    for (const d of this.doors) (d.used = false), (d.t = 0);
    this.slips.forEach((s, i) => { s.st = 'tangan'; s.t = 0; this.mak.hands[i ? 0 : 1].add(s.m); s.m.position.set(0, -0.05, 0.05); s.m.rotation.set(1.9, 0, 0); s.m.visible = i === 0; });
    Object.assign(this.car, { s: 13, dir: 1, v: 0, out: false, hon: 0 });
    this.ball.p.set(-60, 0.19, 97);
    this.ball.v.set(0, 0, 0);
    this.bag.visible = false;
    this.ui.hush();
    this.ui.heat(0);
    this.parkCar();
  }
  private begin() {
    this.reset();
    this.paused = false;
    this.ui.page('');
    this.ui.playing(false);
    this.phase = 'intro';
    this.tapped = false;
    this.snd.playing = true;
    this.snd.heat = 0;
    this.yaw = this.home.a;
    const m = this.mak.root.position, me = this.fig.root.position, say = (who: object, t: string, at: THREE.Vector3, kind: '' | 'loud' | 'mak', sec: number, up?: number) => () => this.ui.talk(who, t, at, this.t, kind, sec, up);
    this.script = [
      [0.35, () => { this.snd.play('eh'); say(this.mak, 'ADIK! Santan habis. Pergi kedai Pak Mat.', m, 'loud', 2.3, 2.12)(); }],
      [2.75, () => { this.snd.play('jerit', 0.6); say(this.mak, 'BALIK SEBELUM MAGHRIB! JANGAN BUAT HAL!', m, 'mak', 2.3, 2.12)(); }],
      [5.1, () => { say(this.fig, 'Ye lah Mak…', me, '', 1.5, 1.6)(); this.fig.mood = 'nakal'; }],
      [6.5, () => this.go()],
    ];
  }
  private go() {
    this.script = [];
    this.pt = 0;
    this.phase = 'main';
    this.ui.playing(true);
    this.boy.a = this.home.a;
    this.yaw = face2(this.boy.x, this.boy.z, along(38).x, along(38).z);
    this.boy.a = this.yaw;
    this.ui.say('Kedai Pak Mat hujung lorong. Tapi… banyak benda best tepi jalan.', 4.5);
  }
  private once(key: string, text: string, sec = 4) { if (!this.tip.has(key)) (this.tip.add(key), this.ui.say(text, sec)); }

  /* ---------------------------------------------------------------- Seeing and telling */
  private sees(w: Wit, x: number, z: number) {
    const dx = x - w.pos.x, dz = z - w.pos.z, d = Math.hypot(dx, dz), r = w.name === 'som' ? 10 : this.day > 0.8 ? 15 : 21;
    if (d > r || w.friend > 0 || !w.tells) return false;
    if (d > 2 && Math.abs(wrap(Math.atan2(dx, dz) - w.f.root.rotation.y)) > 1.25) return false;
    return !this.k.bumps.blocked(w.pos.x, w.pos.z, x, z, 1.4);
  }
  private watchers() { const b = this.boy; return b.hide || b.veil > 0 ? [] : this.wits.filter((w) => w.st === 'biasa' && this.sees(w, b.x, b.z)); }
  private add(n: number, text = `+${n}`, kind: '' | 'good' | 'red' = 'good') { this.points = Math.max(0, this.points + n); this.ui.boom(text, this.at.set(this.boy.x, this.boy.y + 0.9, this.boy.z), this.t, kind); }
  /** Something naughty happened. Who saw? */
  private crime(hal: Hal, pts: number, loud = 0, sure: Wit | null = null) {
    const b = this.boy;
    this.deeds.add(hal);
    let ws = sure ? [sure] : this.watchers();
    if (!ws.length && loud && !b.veil) ws = this.wits.filter((w) => w.st === 'biasa' && w.tells && !w.friend && Math.hypot(w.pos.x - b.x, w.pos.z - b.z) < loud);
    this.add(pts);
    if (!ws.length) { this.once('clear', 'Tak ada saksi! Kalau makcik tak nampak, cerita tak sampai kat Mak.'); return; }
    const w = ws.sort((p, q) => Math.hypot(p.pos.x - b.x, p.pos.z - b.z) - Math.hypot(q.pos.x - b.x, q.pos.z - b.z))[0];
    Object.assign(w, { st: 'nampak', t: 0, hal, shot: false });
    w.f.mood = 'terkejut';
    this.snd.play('eh');
    this.ui.talk(w, any(HAL[hal].eh), w.pos, this.t, 'loud', 2.2);
    this.once('saksi', `${w.label} nampak! Cepat pujuk dia, atau kejar cerita dia bila dia mula berbisik.`, 5.5);
  }
  private raise(n: number, hal: Hal, from: string) {
    const was = this.level;
    this.level = clamp(this.level + n, 0, 5);
    this.calm = 0;
    const text = any(from === 'MAK' ? MAK.risau : HAL[hal].chat);
    if (!this.msgs.some((m) => m.text === text)) { this.msgs.push({ who: from, text, photo: this.photos.pop() }); this.ui.chat(from, text); this.snd.play('ting'); }
    if (this.level === was) return;
    this.ui.heat(this.level);
    this.snd.play('naik');
    if (this.level >= 4 && !this.car.out) { this.car.out = true; this.snd.play('hon', 0.6); this.once('abah', 'Abah dah keluar naik kereta. Jangan bagi dia nampak!', 4); }
    if (this.level === 5 && was < 5) this.makOut();
    else if (was < 3 && this.level >= 3) this.once('satu', 'Satu kampung dah tahu. Menyorok, atau pinjam kain kat ampaian!', 4.5);
  }
  private makOut() {
    const m = this.makAt;
    if (!m.out) {
      m.out = true;
      m.st = 'kejar';
      m.cool = 2.6;
      m.wait = 1.4;
      m.sense = 6;
      this.phase = 'potong';
      this.pt = 0;
      this.ui.playing(false);
      this.ui.hush();
      this.snd.play('jerit');
      this.ui.talk(this.mak, MAK.keluar, this.mak.root.position, this.t, 'mak', 1.8, 2.05);
    }
    m.know = { x: this.boy.x, z: this.boy.z };
  }
  private send(w: Wit, hop = 0) {
    // The nearest ear that has not heard it yet; after that, straight to Mak
    const o = hop ? null : this.wits.filter((q) => q !== w && q.tells && !q.friend && q.st === 'biasa' && Math.hypot(q.pos.x - w.pos.x, q.pos.z - w.pos.z) > 6).sort((p, q) => Math.hypot(p.pos.x - w.pos.x, p.pos.z - w.pos.z) - Math.hypot(q.pos.x - w.pos.x, q.pos.z - w.pos.z))[0] ?? null;
    if (!o && this.makAt.out) return;
    const m = new Mesher(), g = new THREE.Group();
    m.blob(0, 0, 0, 0.42, { col: 0xfff7e4, id: 220 }, 0.72, 11);
    m.rod([0.1, -0.22, 0], [0.3, -0.52, 0], 0.1, { col: 0xfff7e4, id: 220 }, 6, 0.01);
    for (const x of [-0.17, 0, 0.17]) for (const z of [-0.36, 0.36]) m.blob(x, 0.02, z * (x ? 0.94 : 1.03), 0.062, { col: 0xe5453c, id: 221 }, 1, 6);
    const o3 = m.mesh();
    o3.matrixAutoUpdate = true;
    o3.layers.set(Press.LIVE);
    g.add(o3);
    g.position.copy(w.pos).setY(1.75);
    this.scene.add(g);
    this.gossip.push({ m: g, to: o ? o.pos : new THREE.Vector3(this.home.x, 0, this.home.z), who: o, hal: w.hal, hop, from: w.pos.clone(), t: 0 });
    this.snd.play('bisik');
    this.once('cerita', 'Cerita tengah terbang! PECUT dan langgar gelembung tu sebelum sampai.', 4.5);
  }
  /** Caught in the act: struck for the photo only, he is himself again by the next frame. */
  private guilty(hal: Hal, to: number, shoot: () => void) {
    const f = this.fig, act = ({ mangga: 'petik', bola: 'sepak', cermin: 'sepak', ayam: 'sorak', kain: 'lompat', selipar: 'sorak', ketuk: 'lompat', lewat: 'jalan' } as const)[hal];
    f.root.rotation.y = to + Math.PI + 0.35;
    f.root.position.y = act === 'lompat' ? 0.28 : 0;
    f.strike(act, 'terkejut', 0.6, this.t, shoot);
  }
  /** A slightly crooked phone picture, taken from where the witness stands. */
  private snap(x: number, y: number, z: number, hide: THREE.Object3D | null) {
    const b = this.boy, c = this.shot, d = Math.hypot(b.x - x, b.z - z);
    c.fov = clamp((Math.atan(1.5 / Math.max(1, d)) * 360) / Math.PI, 9, 62);
    c.updateProjectionMatrix();
    c.position.set(x, y, z);
    c.up.set(0.13, 1, 0.05).normalize();
    c.lookAt(b.x, b.y + 0.72, b.z);
    c.updateMatrixWorld();
    if (hide) hide.visible = false;
    const p = this.press.photo(this.scene, c, this.fig.root.position, 480, 300);
    if (hide) hide.visible = true;
    return p;
  }

  /* ---------------------------------------------------------------- One frame */
  update(real: number) {
    this.t += this.paused ? 0 : real;
    this.snd.beat();
    if (this.paused) return;
    let dt = Math.min(real, 0.05);
    if (this.stop > 0) { this.stop -= dt; dt *= 0.06; }
    this.pt += dt;
    this.pad.poll();
    if (this.phase === 'tajuk') this.title(dt);
    else if (this.phase === 'intro') { while (this.script.length && this.script[0][0] <= this.pt) this.script.shift()![1](); if (this.tapped && this.pt > 0.7 && this.phase === 'intro') (this.ui.hush(), this.go()); }
    const live = this.phase === 'main';
    if (live) {
      this.day += dt / LONG;
      // She worries: first she asks around, then she comes herself
      if (this.day > 0.56 && !this.told.has(1)) { this.told.add(1); if (this.level < 4) this.raise(2, 'lewat', 'MAK'); }
      if (this.day > 0.78 && !this.told.has(2)) { this.told.add(2); this.ui.say('Dah nak Maghrib! Lari balik!', 3); this.deeds.add('lewat'); if (this.level < 5) this.raise(5, 'lewat', 'Makcik Bedah'); }
      if (this.day >= 1) this.end('lewat');
    }
    if (this.phase === 'potong') { if (this.pt > 1.75) { this.phase = 'main'; this.ui.playing(true); this.once('mak', 'Mak dah keluar! LOMPAT elak selipar. Menyorok bawah rumah — Mak tak muat.', 5); } }
    if (this.phase === 'tangkap' || this.phase === 'sampai') this.ending();
    if (live) this.player(dt);
    const slow = this.phase === 'potong' ? 0 : dt;
    if (this.phase !== 'tajuk') { this.witnesses(slow); this.whispers(slow); this.mother(this.phase === 'potong' ? 0 : dt); this.wheels(slow); }
    this.playground(slow);
    this.poultry(slow);
    if (live) this.cool(dt);
    this.pose(this.phase === 'potong' ? dt : dt);
    this.dust(dt);
    this.camera(real);
    this.light(dt);
    this.hud(real);
    this.tapped = false;
    this.pad.flush();
  }

  private player(dt: number) {
    const b = this.boy, p = this.pad, g = this.k;
    b.stun = Math.max(0, b.stun - dt);
    if (b.veil > 0 && (b.veil -= dt) <= 0) { b.veil = 0; this.fig.wear(PEOPLE.adik); this.fig.squash = 1.3; this.snd.play('kain'); this.ui.boom('KAIN JATUH!', this.at.set(b.x, 0.9, b.z), this.t, 'red'); }
    if (b.hide) {
      this.offer([{ label: 'KELUAR', d: 0, hold: 0, bad: false, run: () => this.leave() }], dt);
      if (Math.hypot(p.x, p.y) > 0.8 && this.pt > 0.6) this.leave();
      return;
    }
    // Run where the thumb points, seen from the camera
    const mag = Math.hypot(p.x, p.y), dash = p.held.has('pecut') && !b.tired && mag > 0.3 && !b.stun && !this.busy, s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = s * p.y - c * p.x, dz = c * p.y + s * p.x;
    let top = dash ? DASH : JOG * smooth(0.05, 0.8, mag);
    if (b.stun) top *= 0.28;
    if (this.busy) top = 0;
    if (b.veil > 0) top *= 0.88;
    b.sta = clamp(b.sta + dt * (dash ? -0.2 : mag < 0.2 ? 0.42 : 0.24), 0, 1);
    if (b.sta <= 0) (b.tired = true);
    if (b.tired && b.sta > 0.35) b.tired = false;
    const k = 1 - Math.exp(-(b.y > 0 ? 2.6 : 11) * dt), l = mag || 1;
    b.vx += ((dx / l) * top - b.vx) * k;
    b.vz += ((dz / l) * top - b.vz) * k;
    if (p.take('lompat') && b.y <= 0.001 && !b.stun && !this.busy) { b.vy = 5.5; b.y = 0.01; this.fig.squash = 1.25; this.snd.play('lompat'); this.puff(b.x, 0.1, b.z, 3); }
    if (b.y > 0) { b.vy -= 15.5 * dt; b.y += b.vy * dt; if (b.y <= 0) { b.y = 0; b.vy = 0; this.fig.squash = 0.76; this.snd.play('darat', 0.7); this.puff(b.x, 0.08, b.z, 4); } }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    g.bumps.clear(b, 0.33, b.y);
    for (const w of this.wits) this.apart(w.pos.x, w.pos.z, 0.62);
    if (this.car.out) for (const o of [-1.2, 0, 1.2]) this.apart(this.car.x + Math.sin(this.car.a) * o, this.car.z + Math.cos(this.car.a) * o, 1.2);
    // The edge of the map is the edge of what Mak allows
    const ox = b.x, oz = b.z;
    b.x = clamp(b.x, -198, 2);
    b.z = clamp(b.z, 6, 206);
    if (ox !== b.x || oz !== b.z) this.once('jauh', 'Mak pesan: jangan pergi jauh-jauh.', 2.5);
    const v = Math.hypot(b.vx, b.vz);
    if (v > 0.4) b.a = dampAngle(b.a, Math.atan2(b.vx, b.vz), 13, dt);
    b.step += v * dt;
    if (b.step > (v > 6 ? 1.75 : 1.15) && b.y <= 0) { b.step = 0; this.snd.play('tapak', v > 6 ? 1.5 : 0.8); if (v > 6.4) this.puff(b.x - b.vx * 0.05, 0.06, b.z - b.vz * 0.05, 1); }
    if (dash && this.dashSnd <= 0) (this.dashSnd = 1.4), this.snd.play('zass', 0.28);
    this.dashSnd -= dt;
    this.offers(dt);
    // Home, with the santan
    if (b.santan && Math.hypot(b.x - this.home.x, b.z - this.home.z) < 2.3) this.end('sampai');
  }
  private apart(x: number, z: number, r: number) { const b = this.boy, dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d < r && d > 0.001) { b.x = x + (dx / d) * r; b.z = z + (dz / d) * r; } }

  /* ---- The one button on the right: only ever offers the nearest sensible thing */
  private offers(dt: number) {
    const b = this.boy, k = this.k, o: Offer[] = [], near = (x: number, z: number) => Math.hypot(b.x - x, b.z - z);
    if (!b.santan) { const d = near(k.till.x, k.till.z); if (d < 2.6) o.push({ label: `BELI SANTAN RM${SANTAN}`, d: d - 3, hold: 0.5, bad: false, run: () => { b.santan = true; b.money -= SANTAN; this.bag.visible = true; this.snd.play('duit'); this.wits.at(-1)!.f.mood = 'senyum'; this.ui.talk(this.wits.at(-1)!, 'Santan sekotak. Kirim salam kat Mak!', this.wits.at(-1)!.pos, this.t, '', 3); this.ui.say('Dapat santan! Sekarang balik. Jangan nampak mencurigakan.', 4); } }); }
    { const d = near(k.stall.x, k.stall.z), left = b.money - (b.santan ? 0 : SANTAN); if (d < 2.3) o.push(left > 0 ? { label: 'KUIH LAPIS RM1', d, hold: 0.35, bad: false, run: () => { b.money--; b.kuih++; this.snd.play('duit'); this.ui.boom('+1 KUIH', this.at.set(b.x, 1, b.z), this.t, 'good'); this.once('kuih', 'Kuih boleh tutup mulut makcik. Bagi dia bila dia nampak!', 4.5); } } : { label: 'DUIT TAK CUKUP', d: d + 1, hold: 0, bad: false, run: () => this.snd.play('tik') }); }
    for (const w of this.wits) {
      const d = near(w.pos.x, w.pos.z);
      if (d > 2.1 || !w.tells || w.friend > 0) continue;
      if (b.kuih && (w.st !== 'biasa' || this.level > 0)) o.push({ label: 'BAGI KUIH', d: d - 2, hold: 0.25, bad: false, run: () => { b.kuih--; w.st = 'biasa'; w.friend = 45; w.f.mood = 'senyum'; this.ui.talk(w, any(PUJUK), w.pos, this.t, '', 2.8); this.snd.play('ting'); this.lower(1); this.add(10); } });
      else if (!w.salam && w.st === 'biasa') o.push({ label: 'SALAM', d: d + 0.4, hold: 0.45, bad: false, busy: 'salam', run: () => { w.salam = true; w.hi = 0; w.friend = 16; w.f.mood = 'senyum'; this.ui.talk(w, any(SALAM), w.pos, this.t, '', 2.6); this.add(10, '+10 SOPAN'); if (this.level < 4) this.lower(1); this.once('salam', 'Salam dulu! Makcik yang sayang kau, tutup sebelah mata sekejap.', 4); } });
    }
    if (this.mangoes && !b.veil) { const d = near(k.mango.x, k.mango.z); if (d < 2.4) o.push({ label: 'PETIK MANGGA', d, hold: 1.1, bad: true, busy: 'petik', run: () => { this.mangoes--; this.snd.play('petik'); this.puff(b.x, 1.6, b.z, 3); this.crime('mangga', 50); } }); }
    for (const q of this.doors) if (!q.used) { const d = near(q.x, q.z); if (d < 2.2) o.push({ label: 'KETUK & LARI', d, hold: 0.3, bad: true, run: () => { q.used = true; q.t = 2.6; this.snd.play('ketuk'); this.ui.boom('TOK TOK TOK!', this.at.set(q.hx, 1.6, q.hz), this.t); this.ui.say('Lari! Dia nak buka pintu!', 2); } }); }
    for (const q of k.lines.slice(0, 2)) { const d = near(q.x, q.z); if (d < 2.7 && !b.veil) o.push({ label: 'PINJAM KAIN', d, hold: 0.6, bad: true, run: () => { this.crime('kain', 20); b.veil = 15; this.fig.wear(SAMAR); this.fig.squash = 1.35; this.snd.play('kain'); this.lower(0); this.once('samar', 'Menyamar! 15 saat, makcik dan Abah tak kenal kau. Mak kenal kalau dekat.', 4.5); } }); }
    for (const h of k.hides) { const d = near(h.x, h.z); if (d < 1.9 && laneS(h.x, h.z).d < 40) o.push({ label: `SOROK ${h.name === 'tempayan' ? 'DALAM TEMPAYAN' : 'BAWAH RUMAH'}`, d: d + (this.level >= 3 ? -1 : 0.8), hold: 0.15, bad: false, run: () => this.enter(h) }); }
    { const d = near(this.ball.p.x, this.ball.p.z); if (d < 1.7) o.push({ label: 'SEPAK', d: d - 0.6, hold: 0, bad: false, run: () => this.kick(b.a, 15.5, 4.6) }); }
    { const d = near(this.cat.position.x, this.cat.position.z); if (d < 1.7 && !this.tip.has('kucing' + this.points)) o.push({ label: 'USAP KUCING', d: d + 0.5, hold: 0.7, bad: false, busy: 'salam', run: () => { this.tip.add('kucing' + (this.points + 5)); this.add(5, 'MEOW'); this.lower(0); } }); }
    for (const s of this.slips) if (s.st === 'tanah') { const d = near(s.m.position.x, s.m.position.z); if (d < 1.5) o.push({ label: 'CURI SELIPAR!', d: d - 1.5, hold: 0, bad: true, run: () => { s.st = 'hilang'; s.m.visible = false; this.snd.play('menang', 0.6); this.crime('selipar', 60); this.ui.talk(this.mak, any(MAK.kaki), this.mak.root.position, this.t, 'mak', 2, 2.05); } }); }
    this.offer(o, dt);
  }
  private offer(list: Offer[], dt: number) {
    const o = list.sort((a, b) => a.d - b.d)[0];
    this.busy = null;
    if (!o) { this.hold = 0; this.ui.use(null); this.pad.take('guna'); return; }
    const watched = o.bad && this.watchers().length > 0, u = document.getElementById('use')!;
    u.style.setProperty('background', !o.bad ? '#1f8f82' : watched ? '#e5453c' : '#7a4fc0', 'important');
    const tapped = this.pad.take('guna');
    if (o.hold ? this.pad.held.has('guna') : tapped) {
      this.hold += dt;
      if (o.hold) this.busy = o.busy ?? null;
      if (!o.hold || this.hold >= o.hold) { this.hold = 0; this.pad.held.delete('guna'); this.busy = null; o.run(); }
    } else this.hold = 0;
    this.ui.use(watched ? `${o.label} · ADA MATA!` : o.label, o.hold ? this.hold / o.hold : 0);
  }
  private enter(h: Hide) {
    const b = this.boy;
    b.hide = h;
    b.sawHide = this.makAt.out && this.makAt.sees && Math.hypot(b.x - this.makAt.x, b.z - this.makAt.z) < 11;
    b.x = h.in.x; b.z = h.in.z; b.y = 0; b.vx = b.vz = 0; b.a = h.in.a;
    this.pt = 0;
    this.snd.play('kain', 0.7);
    this.puff(h.x, 0.2, h.z, 5);
    this.once('sorok', 'Diam-diam… bila tak ada orang nampak, cerita pun reda.', 3.5);
  }
  private leave() { const b = this.boy, h = b.hide!; b.hide = null; b.x = h.x; b.z = h.z; this.fig.squash = 1.2; this.puff(h.x, 0.2, h.z, 3); this.yaw = h.a; }
  private lower(n: number) { if (n && this.level > 0 && !(this.day > 0.78)) { this.level = Math.max(0, this.level - n); this.ui.heat(this.level); } this.calm = Math.max(0, this.calm - 2) + 2; }

  /* ---- People who see things */
  private witnesses(dt: number) {
    const b = this.boy, t = this.t;
    this.wits.forEach((w, i) => {
      const d = Math.hypot(b.x - w.pos.x, b.z - w.pos.z), r = w.f.root, to = face2(w.pos.x, w.pos.z, b.x, b.z);
      w.t += dt;
      w.friend = Math.max(0, w.friend - dt);
      w.hi = Math.max(0, w.hi - dt);
      w.f.speed = 0;
      const calm = w.st === 'biasa';
      w.phone.visible = w.st === 'nampak' || w.st === 'dengar';
      if (w.prop) w.prop.visible = calm;
      if (calm) {
        w.f.act = w.act;
        if (w.f.mood !== 'senyum' || w.friend <= 0) w.f.mood = this.level >= 3 ? 'curiga' : 'biasa';
        let a = w.base + Math.sin(t * 0.45 + i * 1.9) * 0.85;
        if (w.walk) {
          // Pak Abu guards his mangoes, but only one end at a time
          const [ax, az, bx, bz] = w.walk, k = (t * 0.055 + 0.2) % 2, u = k < 1 ? smooth(0.14, 0.86, k) : 1 - smooth(1.14, 1.86, k), x = lerp(ax, bx, u), z = lerp(az, bz, u), sp = dt > 0 ? Math.hypot(x - w.pos.x, z - w.pos.z) / dt : 0;
          if (sp > 0.15 && sp < 8) a = Math.atan2(x - w.pos.x, z - w.pos.z);
          w.pos.x = x; w.pos.z = z; w.f.speed = Math.min(sp, 2);
        }
        if (d < 4.5 && !b.veil && !b.hide) a = to;
        r.rotation.y = dampAngle(r.rotation.y, w.seat && w.act === 'kipas' ? w.base + clamp(wrap(a - w.base), -0.7, 0.7) : a, 4, dt);
        if (this.phase === 'main' && d < 6 && !b.hide && w.hi <= 0) {
          w.hi = 13 + Math.random() * 9;
          if (b.veil) this.ui.talk(w, any(['Siapa tu? Anak dara siapa?', 'Tinggi jugak makcik ni…']), w.pos, t, '', 2.2);
          else if (this.level >= 3 && w.tells && !w.friend) { this.ui.talk(w, any(TUDIA), w.pos, t, 'loud', 1.6); w.f.act = 'tunjuk'; this.spotted(); }
          else this.ui.talk(w, any(SAPA), w.pos, t, '', 2.2);
        }
        if (this.level >= 3 && w.hi > 11.4 && w.tells && !b.veil) (w.f.act = 'tunjuk'), (w.f.mood = 'jerit');
      } else if (w.st === 'nampak') {
        w.f.act = w.t < 0.3 ? 'pinggang' : 'gambar';
        w.f.mood = w.t < 0.8 ? 'terkejut' : 'curiga';
        r.rotation.y = dampAngle(r.rotation.y, to, 9, dt);
        if (!w.shot && w.t > 0.7) { w.shot = true; if (!b.hide && d < 26) { this.guilty(w.hal, to, () => this.photos.push(this.snap(w.pos.x + Math.sin(to) * 0.5, 1.5, w.pos.z + Math.cos(to) * 0.5, w.f.root))); this.snd.play('klik'); this.ui.boom('KLIK!', w.pos, t); } }
        if (w.t > 2.5) { w.st = 'cerita'; w.t = 0; this.send(w); }
      } else if (w.st === 'cerita') {
        w.f.act = 'bisik';
        w.f.mood = 'bisik';
        if (w.t > 2.2) (w.st = 'biasa'), (w.hi = 6);
      } else {
        w.f.act = 'telefon';
        w.f.mood = w.t < 0.9 ? 'terkejut' : 'curiga';
        if (w.t > 1.5 && !w.shot) { w.shot = true; if (!this.makAt.out) this.send(w, 1); }
        if (w.t > 3) (w.st = 'biasa'), (w.hi = 5);
      }
    });
    for (const q of this.doors) if (q.t > 0 && (q.t -= dt) <= 0) {
      const d = Math.hypot(b.x - q.hx, b.z - q.hz), caught = d < 11 && !b.hide && !b.veil && !this.k.bumps.blocked(q.x, q.z, b.x, b.z, 1.4), w = this.wits.filter((p) => p.tells && p.st === 'biasa' && !p.friend).sort((p, r) => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) - Math.hypot(r.pos.x - q.x, r.pos.z - q.z))[0] ?? null;
      this.ui.talk(q, caught ? 'HOI! BAJU KUNING!' : 'SIAPA TU? …Eh, takde orang?', new THREE.Vector3(q.hx, 1.2, q.hz), t, 'loud', 2.4);
      if (caught) this.crime('ketuk', 20, 0, w);
      else this.deeds.add('ketuk'), this.add(45, '+45 LICIN!');
    }
  }
  private spotted() { this.calm = 0; this.makAt.know = { x: this.boy.x, z: this.boy.z }; }

  private whispers(dt: number) {
    const b = this.boy;
    this.gossip = this.gossip.filter((g) => {
      g.t += dt;
      const p = g.m.position, dx = g.to.x - p.x, dz = g.to.z - p.z, d = Math.hypot(dx, dz), v = 4.9 + g.hop * 0.7;
      p.x += (dx / (d || 1)) * v * dt;
      p.z += (dz / (d || 1)) * v * dt;
      p.y = 1.35 + Math.sin(g.t * 5) * 0.16 + smooth(3, 0, d) * 0.2;
      g.m.rotation.y = Math.atan2(this.cam.position.x - p.x, this.cam.position.z - p.z);
      g.m.scale.setScalar(Math.min(1, g.t * 3) * (1 + Math.sin(g.t * 13) * 0.06));
      if (Math.floor(g.t * 1.4) !== Math.floor((g.t - dt) * 1.4)) this.snd.play('bisik', clamp(1 - Math.hypot(p.x - b.x, p.z - b.z) / 26, 0, 1) * 0.6);
      if (!b.hide && Math.hypot(p.x - b.x, p.z - b.z) < 1.15) {
        this.scene.remove(g.m);
        this.puff(p.x, p.y, p.z, 9);
        this.snd.play('pop');
        this.stop = 0.05;
        this.shake = 0.35;
        this.add(35, 'POTONG CERITA! +35');
        return false;
      }
      if (d > 0.7) return true;
      this.scene.remove(g.m);
      if (g.who) { Object.assign(g.who, { st: 'dengar', t: 0, hal: g.hal, shot: false }); this.ui.talk(g.who, any(DENGAR), g.who.pos, this.t, 'loud', 1.8); this.raise(1, g.hal, g.who.label); }
      else { this.ui.talk(this.mak, 'APA DIA BUAT?!', this.mak.root.position, this.t, 'mak', 2, 2.05); this.raise(2, g.hal, 'Mak Long'); }
      return false;
    });
  }

  /* ---- Mak */
  private mother(dt: number) {
    const m = this.makAt, b = this.boy, f = this.mak, h = this.home;
    f.speed = 0;
    if (this.phase === 'potong') { f.act = 'kejar'; f.mood = 'jerit'; f.speed = 6; return; }
    if (this.phase !== 'main') return;
    if (!m.out) {
      // Waiting at the steps, sweeping the same clean spot
      f.act = this.level >= 3 ? 'telefon' : 'pinggang';
      f.mood = this.level >= 2 ? 'marah' : 'biasa';
      this.slips[0].m.visible = this.level >= 3;
      return;
    }
    if ((m.wait -= dt) > 0) { f.act = 'tunjuk'; f.mood = 'jerit'; m.a = dampAngle(m.a, face2(m.x, m.z, b.x, b.z), 8, dt); return; }
    m.t += dt; m.cool -= dt; m.talk -= dt; m.sense -= dt;
    const d = Math.hypot(b.x - m.x, b.z - m.z), clear = !this.k.bumps.blocked(m.x, m.z, b.x, b.z, 1.4), was = m.sees;
    m.sees = b.hide ? b.sawHide && d < 14 : clear && d < (b.veil > 0 ? 5 : 30);
    if (m.sees) { m.know = { x: b.x, z: b.z }; m.lost = 0; this.calm = 0; if (!was && m.talk < 0) (m.talk = 4), this.ui.talk(f, any(MAK.nampak), f.root.position, this.t, 'mak', 1.6, 2.05), this.snd.play('eh', 1.2); } else m.lost += dt;
    const hands = this.slips.filter((s) => s.st === 'tangan').length, dropped = this.slips.filter((s) => s.st === 'tanah').sort((p, q) => p.m.position.distanceToSquared(f.root.position) - q.m.position.distanceToSquared(f.root.position))[0];
    m.bare = hands === 0;
    // The best part of being naughty
    if (m.sees && d < 13 && !b.hide && b.stun <= 0 && (m.thrill += dt) > 2) { m.thrill = 0; this.add(15, any(['HAHA! +15', 'TAK DAPAT! +15', 'WEEE! +15'])); }
    if (m.st === 'pulang') {
      if (this.level >= 5) (m.st = 'kejar'), (m.sense = 5);
      else if (Math.hypot(h.x - m.x, h.z - m.z) < 1.6) { m.out = false; m.st = 'rumah'; m.a = h.a; this.slips.forEach((s, i) => { if (s.st !== 'hilang' || i === 0) (s.st = 'tangan'), this.mak.hands[i ? 0 : 1].add(s.m), s.m.position.set(0, -0.05, 0.05), s.m.rotation.set(1.9, 0, 0); }); return; }
    } else if (this.level < 5) { m.st = 'pulang'; this.ui.talk(f, any(MAK.letih), f.root.position, this.t, 'mak', 2.4, 2.05); }
    if (m.st === 'baling') {
      const s = this.slips.find((q) => q.st === 'tangan');
      f.k = clamp(m.t / 0.82, 0, 1);
      f.act = 'baling'; f.mood = 'jerit';
      m.a = dampAngle(m.a, face2(m.x, m.z, b.x, b.z), 10, dt);
      if (s && f.k > 0.66 && !m.threw) (m.threw = true), this.hurl(s, d);
      if (f.k >= 1) (m.st = 'kejar'), (m.t = 0);
      return;
    }
    // Where to?
    let gx = m.know.x, gz = m.know.z, v = MAKV + this.day * 0.45;
    if (m.st === 'pulang') (gx = h.x), (gz = h.z), (v = 3.4);
    else if (dropped && (m.bare || dropped.m.position.distanceTo(f.root.position) < 4)) { const p = dropped.m.position; if (!m.sees || p.distanceTo(f.root.position) < 13) (gx = p.x), (gz = p.z); if (p.distanceTo(f.root.position) < 0.9) { dropped.st = 'tangan'; const i = this.slips.indexOf(dropped); this.mak.hands[i ? 0 : 1].add(dropped.m); dropped.m.position.set(0, -0.05, 0.05); dropped.m.rotation.set(1.9, 0, 0); m.cool = Math.max(m.cool, 1.3); this.snd.play('kain', 0.5); } }
    if (m.bare) { v *= 0.8; if (m.talk < 0) (m.talk = 5), this.ui.talk(f, any(MAK.kaki), f.root.position, this.t, 'mak', 1.7, 2.05); }
    const gd = Math.hypot(gx - m.x, gz - m.z);
    if (m.st === 'cari') { f.act = 'cari'; f.mood = 'curiga'; m.a += Math.sin(this.t * 1.1) * dt; if (m.sees || m.t > 2.8) (m.st = 'kejar'), (m.t = 0); return; }
    if (m.st === 'kejar' && !m.sees && gd < 1.4) { m.st = 'cari'; m.t = 0; if (m.talk < 0) (m.talk = 5), this.ui.talk(f, any(MAK.cari), f.root.position, this.t, '', 2.2, 2.05); const n = along(laneS(b.x, b.z).s + (Math.random() - 0.5) * 34, 0); m.know = { x: n.x, z: n.z }; return; }
    // A mother always knows roughly where you are
    if (!m.sees && m.sense < 0 && m.st === 'kejar') { m.sense = b.hide ? 9 : 5.5; const r = b.hide ? 13 : 7, a = Math.random() * 6.3; m.know = { x: b.x + Math.cos(a) * r, z: b.z + Math.sin(a) * r }; }
    if (m.st === 'kejar' && m.sees && !b.hide && hands && m.cool < 0 && d > 4.2 && d < 14 && !this.k.bumps.blocked(m.x, m.z, b.x, b.z, 0.6, true)) { m.st = 'baling'; m.t = 0; m.threw = false; m.cool = 3.3; this.snd.play('eh', 0.8); this.ui.talk(f, any(MAK.baling), f.root.position, this.t, 'mak', 1, 2.05); this.once('elak', 'LOMPAT! Selipar terbang rendah.', 2.5); return; }
    this.plan -= dt;
    if (this.plan <= 0) (this.plan = 0.3), this.toBoy.aim(gx, gz);
    const go = { x: 0, z: 0 };
    if ((gd < 5 && !this.k.bumps.blocked(m.x, m.z, gx, gz, 0.4)) || !this.toBoy.step(m.x, m.z, go)) (go.x = (gx - m.x) / (gd || 1)), (go.z = (gz - m.z) / (gd || 1));
    if (gd < 0.5) v = 0;
    m.a = dampAngle(m.a, Math.atan2(go.x, go.z), 9, dt);
    m.x += Math.sin(m.a) * v * dt;
    m.z += Math.cos(m.a) * v * dt;
    this.k.bumps.clear(m, 0.4);
    f.speed = v;
    f.act = m.st === 'pulang' ? 'pinggang' : hands ? 'kejar' : 'jalan';
    f.mood = m.st === 'pulang' ? 'marah' : m.sees ? 'jerit' : 'marah';
    if (d < (b.hide ? 1.9 : 1.02) && (!b.hide || b.sawHide) && b.y < 0.75) this.end('tangkap');
  }
  private hurl(s: Slip, d: number) {
    const m = this.makAt, b = this.boy, p = s.m.position, lead = d / 15;
    this.scene.attach(s.m);
    s.st = 'terbang';
    s.t = 0;
    s.near = false;
    s.m.visible = true;
    p.set(m.x + Math.sin(m.a) * 0.8, 1.25, m.z + Math.cos(m.a) * 0.8);
    const tx = b.x + b.vx * lead * 0.72 - p.x, tz = b.z + b.vz * lead * 0.72 - p.z, l = Math.hypot(tx, tz) || 1;
    s.v.set((tx / l) * 15, 0, (tz / l) * 15);
    this.snd.play('zass');
    this.ui.boom('ZASSS!', this.at.copy(p).setY(1.7), this.t, 'red');
  }
  private flying(dt: number) {
    const b = this.boy;
    for (const s of this.slips) {
      if (s.st !== 'terbang') continue;
      s.t += dt;
      const p = s.m.position, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      // It bends towards you a little: that is what makes it a mother's slipper
      if (s.t < 0.75 && !b.hide) { const a = Math.atan2(s.v.x, s.v.z), n = a + clamp(wrap(Math.atan2(dx, dz) - a), -1, 1) * Math.min(1, 1.25 * dt), v = Math.hypot(s.v.x, s.v.z); s.v.x = Math.sin(n) * v; s.v.z = Math.cos(n) * v; }
      p.addScaledVector(s.v, dt);
      p.y = s.t < 1.15 ? damp(p.y, 0.55, 5, dt) : Math.max(0.03, p.y - 3.4 * dt);
      s.m.rotation.set(0.2, this.t * 19, 0.15);
      if (d < 0.62 && !b.hide && b.stun <= 0 && p.y > 0.2) {
        if (b.y > 0.42) { if (!s.near) { s.near = true; this.add(20, 'FUHH! +20'); } }
        else { b.stun = 1.05; b.vx = s.v.x * 0.35; b.vz = s.v.z * 0.35; s.v.multiplyScalar(-0.12); s.t = 1.2; this.stop = 0.1; this.shake = 1; this.fig.flash.value = 1; this.fig.squash = 0.6; this.busy = null; this.snd.play('pap'); this.ui.boom('PAP!', this.at.set(b.x, 0.9, b.z), this.t, 'big', 0.8); this.puff(b.x, 0.8, b.z, 8); this.points = Math.max(0, this.points - 10); if (!this.papped) this.wantPap = true; }
      } else if (d > 0.62 && d < 1.3 && s.near === false && b.y > 0.42) (s.near = true), this.add(20, 'FUHH! +20');
      const q = { x: p.x, z: p.z };
      if (this.k.bumps.clear(q, 0.12, p.y) > 0) { p.x = q.x; p.z = q.z; s.v.multiplyScalar(-0.2); s.t = Math.max(s.t, 1.2); }
      if (p.y <= 0.04) { s.st = 'tanah'; p.y = 0.03; s.m.rotation.set(0, Math.random() * 6, 0); this.once('ambil', 'Selipar Mak jatuh. Curi! Tanpa selipar, Mak lari perlahan.', 4); }
    }
  }
  private wantPap = false;

  /* ---- Abah, at the speed of a man who has been told to go and look */
  private parkCar() { const c = this.car, p = along(c.s, 1.1); c.x = p.x; c.z = p.z; c.a = p.a; c.m.position.set(p.x, 0, p.z); c.m.rotation.y = p.a; }
  private wheels(dt: number) {
    const c = this.car, b = this.boy;
    if (!c.out || !dt) return;
    if (this.level < 4 && !this.makAt.out && c.s < 15) { c.out = false; return; }
    const home = this.level < 4 && !this.makAt.out, want = home ? -1 : c.dir, d = Math.hypot(b.x - c.x, b.z - c.z), fx = Math.sin(c.a), fz = Math.cos(c.a), ahead = ((b.x - c.x) * fx + (b.z - c.z) * fz) / (d || 1);
    if (home) c.dir = -1;
    c.hon -= dt;
    const block = d < 4.2 && ahead > 0.55 && !b.hide;
    c.v = damp(c.v, block ? 0 : 4.7, 2.4, dt);
    c.s += want * c.v * dt;
    if (c.s > 188) (c.s = 188), (c.dir = -1);
    if (c.s < 13) (c.s = 13), (c.dir = 1);
    const p = along(c.s, c.dir * 1.1);
    c.x = damp(c.x, p.x, 5, dt);
    c.z = damp(c.z, p.z, 5, dt);
    c.a = dampAngle(c.a, p.a + (c.dir < 0 ? Math.PI : 0), 2.6, dt);
    c.m.position.set(c.x, Math.abs(Math.sin(this.t * 9)) * 0.012 * c.v, c.z);
    c.m.rotation.y = c.a;
    if (!home && d < 19 && ahead > 0.62 && !b.hide && !b.veil && c.hon < 0 && !this.k.bumps.blocked(c.x, c.z, b.x, b.z, 1.2)) {
      c.hon = 6;
      this.snd.play('hon');
      this.ui.talk(c, block ? 'HAA! NAIK KERETA!' : 'TU DIA! MAK, SINI!', c.m.position, this.t, 'loud', 2);
      this.spotted();
      if (this.level < 5) { this.level = 5; this.ui.heat(5); this.makOut(); }
    }
  }

  /* ---- The field: friends and a ball */
  private kick(a: number, v: number, up: number) { const B = this.ball; B.v.set(Math.sin(a) * v, up, Math.cos(a) * v); B.own = 0.35; B.mine = true; this.snd.play('sepak'); this.puff(B.p.x, 0.1, B.p.z, 3); this.fig.squash = 0.9; }
  private playground(dt: number) {
    const B = this.ball, b = this.boy, p = B.p, v = B.v;
    B.own -= dt; B.win -= dt;
    const pd = Math.hypot(b.x - p.x, b.z - p.z), sp = Math.hypot(b.vx, b.vz);
    if (this.phase === 'main' && !b.hide && pd < 0.55 && b.y < 0.4 && B.own < 0 && sp > 0.5) { const a = Math.atan2(p.x - b.x, p.z - b.z); v.set(b.vx * 1.12 + Math.sin(a) * 1.6, 0.9, b.vz * 1.12 + Math.cos(a) * 1.6); B.own = 0.12; B.mine = true; }
    v.y -= 14 * dt;
    p.addScaledVector(v, dt);
    if (p.y < 0.19) { p.y = 0.19; v.y = v.y < -1.2 ? -v.y * 0.56 : 0; const f = Math.exp(-0.85 * dt); v.x *= f; v.z *= f; }
    const q = { x: p.x, z: p.z }, hit = this.k.bumps.clear(q, 0.2, p.y - 0.1), sv = Math.hypot(v.x, v.z);
    if (hit > 0.001) {
      const nx = (q.x - p.x) / hit, nz = (q.z - p.z) / hit, n = v.x * nx + v.z * nz;
      if (n < 0) { v.x -= 1.55 * n * nx; v.z -= 1.55 * n * nz; }
      p.x = q.x; p.z = q.z;
      if (n < -8 && B.mine && this.phase === 'main' && p.y > 0.5 && B.win < 0 && this.k.bumps.near(p.x, p.z).some((s) => s.hw > 2.5 && Math.hypot(p.x - s.x, p.z - s.z) < Math.hypot(s.hw, s.hd) + 1)) { B.win = 5; this.snd.play('prang'); this.ui.boom('PRANGGG!', p, this.t, 'red'); this.shake = 0.5; this.crime('cermin', 70, 24); }
    }
    for (const w of this.wits) if (sv > 5 && p.y < 1.7 && Math.hypot(w.pos.x - p.x, w.pos.z - p.z) < 0.6 && w.st === 'biasa' && this.phase === 'main') { v.multiplyScalar(-0.4); this.snd.play('pap', 0.7); this.ui.boom('BONK!', p, this.t); if (B.mine) this.crime('bola', 40, 0, w); else this.ui.talk(w, any(HAL.bola.eh), w.pos, this.t, 'loud', 2); }
    for (const g of this.k.goals) if (B.win < 0 && sv > 1.5 && p.y < 1.95) { const dx = p.x - g.x, dz = p.z - g.z, u = dx * Math.cos(g.a) - dz * Math.sin(g.a), f = dx * Math.sin(g.a) + dz * Math.cos(g.a); if (Math.abs(u) < 1.65 && Math.abs(f) < 0.45) { B.win = 3; this.snd.play('gol'); this.ui.boom('GOLLL!', p, this.t, 'big', 1.2); v.multiplyScalar(0.15); if (this.phase === 'main' && this.goals++ < 3 && Math.hypot(b.x - p.x, b.z - p.z) < 24) this.add(30); for (const c of this.kids) (c.f.act = 'sorak'), (c.t = -2); } }
    if (!onField(p.x, p.z) && Math.hypot(b.x - p.x, b.z - p.z) > 26 && sv < 0.5) (p.set(-60, 0.19, 97), v.set(0, 0, 0));
    B.m.position.copy(p);
    if (sv > 0.05) B.m.rotateOnWorldAxis(this.at.set(v.z / sv, 0, -v.x / sv), (sv * dt) / 0.19);
    // The friend nearest the ball goes for it, the rest keep their places
    let near = this.kids[0];
    for (const c of this.kids) if (Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(near.x - p.x, near.z - p.z)) near = c;
    this.kids.forEach((c, i) => {
      c.t += dt;
      if (c.t < 0) { c.f.speed = 0; c.f.mood = 'senyum'; }
      else {
        const on = c === near && onField(p.x, p.z), gx = on ? p.x : c.home[0] + Math.sin(this.t * 0.3 + i * 2) * 4, gz = on ? p.z : c.home[1] + Math.cos(this.t * 0.27 + i) * 4, d = Math.hypot(gx - c.x, gz - c.z), s = on ? 4 : Math.min(2.4, d);
        c.f.act = 'jalan'; c.f.mood = i ? 'senyum' : 'biasa';
        if (d > 0.45) { c.a = dampAngle(c.a, Math.atan2(gx - c.x, gz - c.z), 8, dt); c.x += Math.sin(c.a) * s * dt; c.z += Math.cos(c.a) * s * dt; c.f.speed = s; } else c.f.speed = 0;
        if (on && d < 0.6 && B.own < 0) { const o = this.kids[(i + 1 + Math.floor(this.t) % 2) % 3], toMe = this.phase === 'main' && Math.hypot(b.x - c.x, b.z - c.z) < 16 && !b.veil, a = toMe && Math.random() < 0.6 ? face2(c.x, c.z, b.x, b.z) : face2(c.x, c.z, o.x, o.z); B.v.set(Math.sin(a) * 8.5, 2.6, Math.cos(a) * 8.5); B.own = 0.5; B.mine = false; this.snd.play('sepak', clamp(1 - Math.hypot(b.x - c.x, b.z - c.z) / 40, 0, 1) * 0.6); if (toMe) this.ui.talk(c, this.level >= 3 ? 'Wei, Mak kau cari!' : any(KAWAN), c.f.root.position, this.t, '', 1.4, 1.6); }
      }
      this.k.bumps.clear(c, 0.3);
      c.f.root.position.set(c.x, 0, c.z);
      c.f.root.rotation.y = c.a;
    });
    this.flying(dt);
  }
  private poultry(dt: number) {
    const b = this.boy, live = this.phase === 'main' && !b.hide, sp = Math.hypot(b.vx, b.vz);
    for (const h of this.hens) {
      const d = Math.hypot(b.x - h.x, b.z - h.z);
      h.t -= dt; h.run -= dt; h.mad -= dt;
      if (live && d < 2.1 && sp > 3 && h.run < 0.4) { h.run = 1.3; h.a = Math.atan2(h.x - b.x, h.z - b.z) + (Math.random() - 0.5); if (h.mad < 0) { h.mad = 2.4; this.scare.push(this.t); this.snd.play('ayam'); this.puff(h.x, 0.4, h.z, 4); this.add(5, 'KOK KOK!', 'good'); this.scare = this.scare.filter((s) => this.t - s < 9); if (this.scare.length >= 4) (this.scare = []), this.crime('ayam', 30, 14); } }
      if (h.t < 0 && h.run < 0) (h.t = 1 + Math.random() * 3), (h.a += (Math.random() - 0.5) * 2.4), (h.v = Math.random() < 0.6 ? 0 : 0.6);
      const v = h.run > 0 ? 5.2 : h.v;
      h.x += Math.sin(h.a) * v * dt;
      h.z += Math.cos(h.a) * v * dt;
      const q = { x: h.x, z: h.z };
      if (this.k.bumps.clear(q, 0.22) > 0) (h.x = q.x), (h.z = q.z), (h.a += 1.7 * dt * 8);
      const l = laneS(h.x, h.z);
      if (h.run < 0 && (l.d > 12 || l.s < 96 || l.s > 122)) h.a = dampAngle(h.a, face2(h.x, h.z, along(108, 6).x, along(108, 6).z), 3, dt);
      h.m.position.set(h.x, h.run > 0 ? Math.abs(Math.sin(this.t * 16 + h.x)) * 0.42 : 0, h.z);
      h.m.rotation.set(h.run > 0 ? -0.2 : Math.max(0, Math.sin(this.t * 2.3 + h.x * 9)) ** 6 * 0.7, h.a, h.run > 0 ? Math.sin(this.t * 30) * 0.25 : 0);
    }
    this.cat.scale.y = 1 + Math.sin(this.t * 2.2) * 0.015;
  }
  /** Trouble fades when nobody has eyes on you. */
  private cool(dt: number) {
    const b = this.boy;
    this.snd.heat = this.makAt.out && this.makAt.st !== 'pulang' ? 2 : this.level >= 3 ? 1 : 0;
    if (!this.level || this.day > 0.78) return;
    this.calm += dt * (b.hide ? 2.3 : b.veil ? 1.6 : 1);
    if (this.calm > (this.level === 5 ? 32 : 30)) { this.calm = 4; this.level--; this.ui.heat(this.level); this.ui.boom('REDA SIKIT…', this.at.set(b.x, 1, b.z), this.t, 'good', 1.3); }
  }

  /* ---------------------------------------------------------------- Endings */
  private how: 'tangkap' | 'lewat' | 'sampai' = 'sampai';
  end(how: 'tangkap' | 'lewat' | 'sampai') {
    if (this.phase !== 'main') return;
    const b = this.boy, m = this.makAt, h = this.home;
    this.how = how;
    this.busy = null;
    b.stun = 0;
    if (b.veil) (b.veil = 0), this.fig.wear(PEOPLE.adik);
    if (b.hide) this.leave();
    b.y = b.vx = b.vz = 0;
    this.phase = how === 'sampai' ? 'sampai' : 'tangkap';
    this.pt = 0;
    this.ui.playing(false);
    this.ui.hush();
    for (const g of this.gossip) this.scene.remove(g.m);
    this.gossip = [];
    if (how === 'sampai') {
      const f = { x: Math.sin(h.a), z: Math.cos(h.a) };
      b.x = h.x + f.x * 1.5; b.z = h.z + f.z * 1.5; b.a = h.a + Math.PI;
      m.x = h.x - f.x * 0.2; m.z = h.z - f.z * 0.2; m.a = h.a;
      const bonus = Math.round((1 - this.day) * 100);
      this.points += 50 + bonus;
      this.snd.heat = 0;
      this.script = [[0.4, () => this.ui.talk(this.mak, m.out ? 'Eh? Dah ada kat rumah?! Penat Mak kejar!' : 'Lamanya beli santan?', this.mak.root.position, this.t, 'loud', 2, 2.05)], [2.3, () => { this.ui.talk(this.fig, 'Kedai ramai orang, Mak…', this.fig.root.position, this.t, '', 1.9, 1.6); }], [4.1, () => { this.snd.play('ting'); this.ui.boom('TING!', this.mak.root.position, this.t, 'big', 1.1); }], [5.2, () => this.report()]];
    } else {
      // Mak stands beside him with one hand on the evidence
      const a = this.stage(this.yaw + Math.PI);
      m.x = b.x + Math.cos(a) * 0.62; m.z = b.z - Math.sin(a) * 0.62;
      b.a = m.a = a;
      this.shake = 1;
      this.stop = 0.12;
      this.snd.playing = false;
      this.snd.play('pap');
      this.ui.boom('PIAT!', this.at.set(b.x, 1.1, b.z), this.t, 'big', 1.5);
      this.script = [[0.5, () => { this.snd.play('jerit'); this.ui.talk(this.mak, how === 'lewat' ? 'LAMPU DAH PASANG, KAU BARU NAK BALIK?!' : 'APA MAK PESAN TADI?!', this.mak.root.position, this.t, 'mak', 2.2, 2.05); }], [2.6, () => this.ui.talk(this.fig, 'Adoi adoi! Ye Mak, ye!', this.fig.root.position, this.t, '', 1.7, 1.55)], [1.4, () => (this.papped = this.pair(a))], [4.2, () => this.snd.play('kalah')], [5, () => this.report()]].sort((p, q) => (p[0] as number) - (q[0] as number)) as typeof this.script;
    }
  }
  /** This is the moment people remember, so find a side where nothing stands in front of it. */
  private stage(want: number) {
    const b = this.boy, wall = this.k.bumps;
    for (let i = 0; i < 24; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.262, mx = b.x + Math.cos(a) * 0.31, mz = b.z - Math.sin(a) * 0.31, eye = { x: mx + Math.sin(a) * 3.1, z: mz + Math.cos(a) * 3.1 }, mak = { x: b.x + Math.cos(a) * 0.62, z: b.z - Math.sin(a) * 0.62 };
      if (wall.clear({ ...eye }, 0.45) || wall.clear(mak, 0.25)) continue;
      if ([-0.2, 0, 0.2].some((o) => wall.blocked(eye.x, eye.z, mx + Math.cos(a) * o * 3, mz - Math.sin(a) * o * 3, 0.5, true))) continue;
      return a;
    }
    // Boxed in: step out to the middle of the lane, where the whole kampung can see
    const p = along(laneS(b.x, b.z).s);
    b.x = p.x; b.z = p.z;
    return p.a + Math.PI;
  }
  /** Mak Long's own picture of it. */
  private pair(a: number) {
    const b = this.boy, m = this.makAt, c = this.shot, x = (b.x + m.x) / 2, z = (b.z + m.z) / 2;
    c.fov = 40;
    c.updateProjectionMatrix();
    c.position.set(x + Math.sin(a - 0.16) * 2.7, 1.3, z + Math.cos(a - 0.16) * 2.7);
    c.up.set(-0.1, 1, 0.04).normalize();
    c.lookAt(x, 1.14, z);
    c.updateMatrixWorld();
    return this.press.photo(this.scene, c, this.fig.root.position, 480, 300);
  }
  private ending() { while (this.script.length && this.script[0][0] <= this.pt) this.script.shift()![1](); }
  private report() {
    this.phase = 'habis';
    this.snd.playing = false;
    if (this.how === 'sampai') this.snd.play('menang');
    const p = this.points, time = this.ui.clock(Math.min(1, this.day)), won = this.how === 'sampai', deeds = [...this.deeds].map((d) => HAL[d].deed);
    const rank = !won ? (this.how === 'lewat' ? 'LAMPU DAH PASANG' : p > 250 ? 'TELINGA MERAH, HATI PUAS' : 'TELINGA MERAH') : p < 190 ? 'ANAK CONTOH' : p < 330 ? 'NAMPAK BAIK JE' : p < 520 ? 'KAKI LEPAK' : 'LEGENDA KAMPUNG';
    const line = !won ? (this.how === 'lewat' ? 'Mak marah sebab risau. Nasi dah sejuk, tapi ada lauk disimpan untuk kau.' : 'Mak marah sebab sayang. Lepas tu dia suruh makan, macam biasa.') : p < 190 ? 'Baik sangat hari ni. Mak pun pelik.' : this.msgs.length ? 'Kau dah sampai rumah. Tapi group keluarga tak pernah tidur.' : 'Tak ada seorang pun nampak. Licin!';
    if (!this.msgs.length) this.msgs.push({ who: 'Makcik Bedah', text: won ? 'Baiknya anak Mak Nah petang ni. Pelik saya.' : 'Kesian pulak tengok telinga dia tadi' });
    if (this.papped) this.msgs.push({ who: 'Mak Long', text: won ? 'Sempat saya ambil gambar 🩴' : any(['Sempat saya ambil gambar 😂', 'Kenangan. Simpan sampai dia kahwin 😂', 'Padan muka 😂']), photo: this.papped });
    this.msgs.push({ who: 'MAK', text: '', voice: won && p < 190 ? '0:03' : '4:27' });
    this.msgs.push({ who: 'Aku', text: won ? 'Bukan saya. Kembar saya.' : 'Ampun Mak 😭', me: true });
    let best = 0;
    try { best = +(localStorage.getItem('maghrib.rekod') ?? 0) || 0; if (p > best) localStorage.setItem('maghrib.rekod', String(p)); } catch { /* Private window: no record, no harm. */ }
    this.ui.finish({ rank, line: `${line} ${p > best && best ? 'REKOD BARU!' : `Rekod: ${Math.max(p, best)}.`}`, points: p, time, caught: !won, msgs: this.msgs, deeds });
  }

  /* ---------------------------------------------------------------- Bodies, camera, light */
  private pose(dt: number) {
    const b = this.boy, f = this.fig, t = this.t, v = Math.hypot(b.vx, b.vz), m = this.makAt;
    f.flash.value = Math.max(0, f.flash.value - dt * 7);
    if (this.phase === 'tangkap') { f.act = 'piat'; f.mood = 'sakit'; f.speed = 0; this.mak.act = 'tarik'; this.mak.mood = this.pt < 2.6 ? 'jerit' : 'marah'; this.mak.speed = 0; }
    else if (this.phase === 'sampai') { f.act = 'jalan'; f.speed = 0; f.mood = this.pt < 2.2 ? 'letih' : this.pt < 4.1 ? 'senyum' : 'terkejut'; this.mak.act = this.pt > 4.3 ? 'telefon' : 'pinggang'; this.mak.speed = 0; this.mak.mood = this.pt > 4.6 ? 'jerit' : 'curiga'; }
    else if (this.phase === 'intro') { f.act = 'jalan'; f.speed = 0; if (this.pt < 5) f.mood = this.pt > 2.7 ? 'terkejut' : 'biasa'; this.mak.act = this.pt > 2.7 ? 'tunjuk' : 'pinggang'; this.mak.speed = 0; this.mak.mood = this.pt > 2.7 ? 'marah' : 'biasa'; this.slips[0].m.visible = false; }
    else if (this.phase !== 'tajuk') {
      f.speed = v;
      f.act = b.hide ? 'sorok' : b.stun > 0 ? 'jatuh' : b.y > 0.05 ? 'lompat' : this.busy ?? 'jalan';
      if (this.busy === 'salam') f.k = 1;
      const chased = m.out && m.sees && Math.hypot(m.x - b.x, m.z - b.z) < 14;
      f.mood = b.stun > 0 ? 'sakit' : b.hide ? (m.out ? 'terkejut' : 'nakal') : chased ? 'terkejut' : b.tired ? 'letih' : this.level >= 1 || this.busy === 'petik' ? 'nakal' : 'biasa';
    }
    f.root.position.set(b.x, b.y, b.z);
    f.root.rotation.y = b.a;
    this.mak.root.position.set(m.x, 0, m.z);
    this.mak.root.rotation.y = m.a;
    if (this.phase !== 'intro') this.slips.forEach((s, i) => { if (s.st === 'tangan') s.m.visible = !['tangkap', 'sampai', 'habis'].includes(this.phase) && (i === 0 ? m.out || this.phase === 'tajuk' || this.level >= 3 : this.slips[0].st !== 'tangan' && m.out); });
    f.update(dt, t);
    this.mak.update(dt, t);
    // Far away people are drawn but hold still: nobody can tell
    const c = this.cam.position, e = this.cam.matrixWorld.elements;
    for (const [q, x, z] of [...this.wits.map((w) => [w.f, w.pos.x, w.pos.z] as const), ...this.kids.map((k) => [k.f, k.x, k.z] as const)]) {
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), ahead = -(dx * e[8] + dz * e[10]);
      if (!(q.root.visible = d < 75 && ahead > -5)) continue;
      q.shade(Math.hypot(x - b.x, z - b.z) < 28);
      if (d < 45 || Math.floor(t * 20) % 3 === 0) q.update(d < 45 ? dt : dt * 3, t);
    }
    if (this.wantPap && this.stop <= 0) { this.wantPap = false; this.fig.flash.value = 0; const a = b.a + ([0.55, -0.55, 1.2, -1.2].find((o) => !this.k.bumps.blocked(b.x + Math.sin(b.a + o) * 2.6, b.z + Math.cos(b.a + o) * 2.6, b.x, b.z, 0.6, true)) ?? 0.55); f.strike('jatuh', 'sakit', 0, t, () => (this.papped = this.snap(b.x + Math.sin(a) * 2.5, 1.05, b.z + Math.cos(a) * 2.5, null))); }
  }
  private puff(x: number, y: number, z: number, n: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3; this.puffs.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.cos(a) * 1.5, 0.6 + Math.random() * 1.2, Math.sin(a) * 1.5), t: 0, s: 0.07 + Math.random() * 0.09 }); } while (this.puffs.length > 40) this.puffs.shift(); }
  private pm = new THREE.Matrix4();
  private dust(dt: number) {
    this.puffs = this.puffs.filter((p) => (p.t += dt) < 0.5);
    for (let i = 0; i < 40; i++) { const p = this.puffs[i]; if (p) { p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-3 * dt)); const s = p.s * Math.sin(Math.min(1, p.t / 0.5) * Math.PI) * 1.6 + 0.001; this.pm.makeScale(s, s, s).setPosition(p.p); } else this.pm.makeScale(0, 0, 0).setPosition(0, -50, 0); this.puffM.setMatrixAt(i, this.pm); }
    this.puffM.instanceMatrix.needsUpdate = true;
  }

  /** On the cover, the whole game in one picture: him, her, the slipper and the towers. */
  private title(dt: number) {
    const s = 128 - ((this.pt * 5.2) % 74), p = along(s, 0.2), q = along(s + 2.9, -1.75), b = this.boy, m = this.makAt;
    this.day = 0.5;
    b.x = p.x; b.z = p.z; b.a = p.a + Math.PI;
    m.x = q.x; m.z = q.z; m.a = q.a + Math.PI;
    this.fig.act = 'jalan'; this.fig.speed = 7.6; this.fig.mood = 'nakal';
    this.mak.act = 'kejar'; this.mak.speed = 6.4; this.mak.mood = 'jerit';
    const c = along(s - 3.7, 1.75), l = along(s + 9, -3.9);
    this.cam.position.set(c.x, 1.02, c.z);
    this.look.set(l.x, 2.05, l.z);
    void dt;
  }
  private camera(dt: number) {
    const b = this.boy, c = this.cam, p = this.pad;
    let fov = 58, y = 0;
    if (this.phase === 'tajuk') fov = 60;
    else if (this.phase === 'intro' || this.phase === 'sampai') {
      const h = this.home, s = Math.sin(h.a), k = Math.cos(h.a), side = this.phase === 'intro' ? 1 : -1, w = this.pt > 4.6 && this.phase === 'intro' ? 1 : 0;
      c.position.set(h.x + s * (3.4 - w * 0.4) + k * 2.6 * side, 1.35, h.z + k * (3.4 - w * 0.4) - s * 2.6 * side);
      this.look.set(h.x + s * 0.65, 1.12, h.z + k * 0.65);
      fov = 42 - this.pt * 0.7;
    } else if (this.phase === 'potong') {
      const m = this.makAt, k = smooth(0, 1.6, this.pt);
      c.position.set(m.x + Math.sin(m.a + 0.35) * (2.7 - k * 1.1), 1.0 + k * 0.35, m.z + Math.cos(m.a + 0.35) * (2.7 - k * 1.1));
      this.look.set(m.x, 1.62, m.z);
      fov = 50;
      this.shake = Math.max(this.shake, 0.35);
    } else if (this.phase === 'tangkap' || this.phase === 'habis') {
      const a = b.a + Math.sin(this.pt * 0.4) * 0.2;
      if (this.how !== 'sampai') { const mx = (b.x + this.makAt.x) / 2, mz = (b.z + this.makAt.z) / 2; c.position.set(mx + Math.sin(a) * 2.9, 1.2, mz + Math.cos(a) * 2.9); this.look.set(mx, 1.1, mz); fov = 46; }
    } else if (b.hide) {
      const h = b.hide;
      this.free += p.lookX * 0.004;
      c.position.set(...h.eye);
      this.look.set(h.x + Math.sin(h.a) * 2 + Math.cos(h.a) * this.free * 3, h.name === 'tempayan' ? 0.9 : 0.75, h.z + Math.cos(h.a) * 2 - Math.sin(h.a) * this.free * 3);
      fov = 62;
    } else {
      const v = Math.hypot(b.vx, b.vz), m = this.makAt, md = Math.hypot(m.x - b.x, m.z - b.z), chased = m.out && m.sees && md < 16;
      if (p.lookX || p.lookY) this.free = 1.1;
      else this.free = Math.max(0, this.free - dt);
      this.yaw -= p.lookX * 0.0052;
      this.pitch = clamp(this.pitch + p.lookY * 0.0036, -0.12, 0.7);
      if (this.free <= 0 && v > 1) { const d = wrap(Math.atan2(b.vx, b.vz) - this.yaw); this.yaw += d * (1 - Math.exp(-1.7 * dt * (Math.abs(d) > 2.3 ? 0.25 : 1))); this.pitch = damp(this.pitch, 0.13, 0.8, dt); }
      // Step back when she is right behind you, so you can see the slipper coming
      let far = 4.7 + (chased ? 0.9 : 0) + v * 0.08;
      const s = Math.sin(this.yaw), k = Math.cos(this.yaw), hx = b.x, hz = b.z, hy = 1.42;
      for (let r = 0.8; r < far; r += 0.35) { const x = hx - s * r, z = hz - k * r; if (this.k.bumps.near(x, z).some((q) => { if (q.top < 2.2 || q.r > 0) return false; const dx = x - q.x, dz = z - q.z; return Math.abs(dx * q.c + dz * q.s) < q.hw + 0.3 && Math.abs(-dx * q.s + dz * q.c) < q.hd + 0.3; })) { far = Math.max(1.3, r - 0.3); break; } }
      this.at.set(hx - s * far * Math.cos(this.pitch) - k * 0.35, hy + Math.sin(this.pitch) * far + 0.15, hz - k * far * Math.cos(this.pitch) + s * 0.35);
      if (this.at.y < 0.35) this.at.y = 0.35;
      const snap = this.aim.distanceToSquared(this.at) > 90;
      this.aim.lerp(this.at, snap ? 1 : 1 - Math.exp(-13 * dt));
      c.position.copy(this.aim);
      this.look.set(hx + s * 2.4 - k * 0.35, hy + 0.12 + b.y * 0.4 - this.pitch * 0.9, hz + k * 2.4 + s * 0.35);
      fov = 58 + smooth(6, 8.4, v) * 8;
      y = 1;
    }
    if (!y) this.aim.set(1e4, 0, 0);
    this.shake = Math.max(0, this.shake - dt * 1.9);
    c.fov = this.phase === 'main' ? damp(c.fov, fov, 6, dt) : fov;
    c.updateProjectionMatrix();
    c.lookAt(this.look);
    const q = this.shake * this.shake;
    if (q > 0.001) { c.position.x += (Math.random() - 0.5) * q * 0.4; c.position.y += (Math.random() - 0.5) * q * 0.3; c.rotateZ((Math.random() - 0.5) * q * 0.09); }
    c.updateMatrixWorld();
    U.uEye.value.set(b.x, b.y + 0.95, b.z, y && !b.hide ? 1 : 0);
    const fast = this.phase === 'main' ? smooth(6.6, 8.2, Math.hypot(b.vx, b.vz)) * 0.55 : this.phase === 'potong' ? 1 : this.phase === 'tajuk' ? 0.25 : 0;
    this.press.post.uRush.value = damp(this.press.post.uRush.value, fast, 8, dt);
    this.press.post.uHit.value = damp(this.press.post.uHit.value, b.stun > 0.6 ? 1 : 0, 9, dt);
  }
  private light(dt: number) {
    daylight(this.day);
    this.snd.dusk(this.day);
    if ((this.lampT -= dt) > 0) return;
    this.lampT = 0.4;
    const c = this.phase === 'main' ? this.boy : this.cam.position, l = [...this.k.lamps].sort((a, b) => Math.hypot(a[0] - c.x, a[2] - c.z) - Math.hypot(b[0] - c.x, b[2] - c.z));
    for (let i = 0; i < LAMPS; i++) if (l[i]) U.uLamps.value[i].set(l[i][0], l[i][1], l[i][2], 9.5);
  }
  private hud(dt: number) {
    const b = this.boy, live = this.phase === 'main', to = b.santan ? this.home : this.k.till, g = this.at.set(to.x, 0, to.z), m = this.makAt;
    this.ui.clock(this.day);
    this.ui.goal(b.santan ? 'Balik rumah' : 'Beli santan', Math.hypot(b.x - to.x, b.z - to.z));
    this.ui.purse(b.money, this.points);
    this.ui.dash(b.sta, b.tired);
    if (live && m.out && m.st !== 'pulang') document.querySelector('#heat span')!.textContent = `MAK ${Math.round(Math.hypot(m.x - b.x, m.z - b.z))} M`;
    // The arrow leads down the lane, not through somebody's kitchen
    const near = Math.hypot(b.x - to.x, b.z - to.z) < 3, sb = laneS(b.x, b.z).s, st = laneS(to.x, to.z).s;
    if (Math.abs(st - sb) > 22) { const q = along(sb + Math.sign(st - sb) * 17); g.set(q.x, 0, q.z); }
    const d = this.slips.find((s) => s.st === 'terbang' && s.t < 1.1), throwing = m.out && m.st === 'baling';
    this.ui.frame(dt, this.t, this.cam, live && !near && !b.hide ? g.clone() : null, live && (d || throwing) ? this.mak.root.position : null);
  }
}
