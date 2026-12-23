import * as THREE from 'three';
import { Sound } from './core/audio';
import { Input } from './core/input';
import { fit, goWide, holdWide, view } from './core/screen';
import { fresh, load, owns, SaveData, store, wipe } from './core/save';
import { clamp, damp, dampAngle, fmtTime, Rng, smooth, TAU } from './core/util';
import { bump, jobsOf, openDay, type JobId } from './play/daily';
import { CHAT, FOLK, Goal, GOALS, JAM_TARGET, MEDALS, RUN_TARGET } from './play/goals';
import type { Act, Kit, Score } from './play/acts/act';
import { picture } from './play/acts/batik';
import { ACTS, type ActKind } from './play/acts';
import { CATALOG, find, MENUS, mine, Slot } from './play/items';
import { KartRace, LAPS } from './play/kart';
import { capture, spotLandmark } from './play/photo';
import { Mode, multiplier, Player } from './play/player';
import { makeScooter } from './play/rides';
import { bigMap, MH, MW } from './ui/citymap';
import { Hud, HUD_HTML } from './ui/hud';
import { gifts, portraits } from './ui/portraits';
import { Boards } from './ui/boards';
import { actsBody, albumBody, dailyBody, foodBody, goalsBody, helpBody, jamBody, jobsBody, kartBody, medal, Menu, pauseBody, placesBody, railBody, rm, runBody, settingsBody, viewBody, wearBody } from './ui/menu';
import { BLOCKS, BOUND_X, BOUND_Z, Landmark, LANDMARKS, placeName, Spot, SPOTS, START_POS, STATIONS } from './world/layout';
import type { Cloths } from './world/crafts';
import { N_TRACK } from './world/track';
import { RAIL_Y } from './world/city';
import { studio } from './world/surface';
import { Quality, QUALITY, SPOT_COLORS, SPOT_ICONS, World } from './world/world';

type State = 'title' | 'play' | 'kart' | 'photo' | 'ride' | 'act';
interface Way { x: number; z: number; name: string }
type Lap = Exclude<Mode, 'scoot'>;
interface Run { m: Lap; t: number; hold: number; cp: number }
interface Jam { t: number; score: number; hold: number }

const CPS: [number, number][] = [[60, -120], [60, 0], [60, 120], [-60, 120], [-180, 120], [-180, 0], [-180, -120], [-60, -120], [0, -120]];
const PARK = { x0: -53, x1: 53, z0: -233, z1: -127 };
const FARE = 1.5, RENT = 2, UNLOCK = 3;
/** Metres a second while enjoying the view from the train; full speed is 26 or more. */
const VIEW_SPEED = 7;

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.25, 1500);
  readonly renderer: THREE.WebGLRenderer;
  readonly sound = new Sound();
  save: SaveData = load();
  world!: World;
  player!: Player;
  input!: Input;
  hud!: Hud;
  menu!: Menu;
  state: State = 'title';
  private race: KartRace | null = null;
  private raceEnd = 0;
  private run: Run | null = null;
  private jam: Jam | null = null;
  act: { kind: ActKind; opt: string; run: Act } | null = null;
  boards!: Boards;
  private way: Way | null = null;
  private spot: Spot | null = null;
  private met = false;
  /** The hired scooter, wherever it was left standing. */
  private parked: { x: number; z: number; a: number } | null = null;
  private stand!: ReturnType<typeof makeScooter>;
  private boost = 0;
  private t = 0;
  private last = 0;
  private tick = 0;
  private tick2 = 0;
  private rng = new Rng(Date.now() & 0xffffff);
  private collected = new Set<number>();
  private titleEl!: HTMLElement;
  private fadeEl!: HTMLElement;
  private quality!: Quality;
  private pixels = 1;
  private size = '';
  /** Shrinks the picture for good on a phone that cannot keep up. */
  private lower = 1;
  private perf = { n: 0, t: 0, slow: 0, tier: 0 };
  private dirty = false;
  private faces: Record<string, string> = {};
  /** Seconds until the next mission giver speaks up. */
  private brief = 0;
  private walked = 0;
  private comboHide = 0;
  // Camera rig
  private yaw = START_POS.heading;
  private pitch = 0.16;
  private dist = 5;
  private sinceDrag = 9;
  private fov = 60;
  private zoom = 1;
  private selfie = false;
  private framed: Landmark | null = null;
  private shake = 0;
  /** `slow` is Enjoy the view, `seat` how far the camera has moved to the front window, `seen` how long each sight has been looked at. */
  private ride: { to: string; end: number; from: number; look: number; slow: boolean; v: number; seat: number; up: number; yaw: number; seen: Record<string, number> } | null = null;
  private target = new THREE.Vector3();
  private v = new THREE.Vector3();
  private o = { x: 0, z: 0, a: 0 };

  constructor(private canvas: HTMLCanvasElement, private ui: HTMLElement) {
    this.quality = this.pickQuality();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality.name !== 'low', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.hud?.toast('Graphics were reset by your phone', 'Reload the page to continue. Your progress is saved.', 'bad', 20000);
    });
  }

  private pickQuality(): Quality {
    if (this.save.quality !== 'auto') return QUALITY[this.save.quality];
    const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4, mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
    if (!touch) return QUALITY.high;
    return cores <= 4 || mem <= 2 ? QUALITY.low : QUALITY.medium;
  }

  async start(progress: (p: number) => void) {
    mine.cloth = this.save.batik;
    this.world = new World(this.scene, this.quality);
    const env = studio(this.renderer);
    this.world.mats.gloss.envMap = env;
    this.faces = portraits(this.renderer, env);
    await this.world.build(progress);
    this.player = new Player(this.scene, this.world.mats.gloss, this.save.wear, this.world.col, this.world.traffic);
    this.stand = makeScooter(this.world.mats.gloss);
    this.stand.root.visible = false;
    this.scene.add(this.stand.root);
    this.ui.insertAdjacentHTML('beforeend', `<div id="fade"></div>${HUD_HTML}<div id="title"><div id="tip"><i></i>Pusing telefon</div><h1>Budak<span>Bandar</span></h1><p>Skate, cycle, race and lepak around a pocket-sized Kuala Lumpur.</p><div class="row"><button class="btn" id="play">Main sekarang</button><button class="btn ghost" id="how">How to play</button></div></div>`);
    const q = <T extends HTMLElement>(s: string) => this.ui.querySelector<T>(s)!;
    this.titleEl = q('#title');
    this.fadeEl = q('#fade');
    this.input = new Input(q('#stick'), q('#base'), q('#knob'), q('#look'));
    this.input.onGesture = () => this.sound.unlock();
    this.hud = new Hud(this.input, this.world.track);
    this.menu = new Menu(this.ui, (n) => this.sound.play(n));
    this.boards = new Boards({
      menu: this.menu, sound: this.sound, save: this.save, faces: this.faces, gifts: gifts(this.renderer, this.world.mats.gloss),
      toast: (a, b) => this.hud.toast(a, b, 'bad'),
      score: (kind, s, again) => {
        this.score(kind, s, [0, 10, 20, 35], true);
        this.goal(kind);
        this.job(kind, kind === 'tawar' ? 3 : 1);
        this.results(kind === 'batik' ? 'Studio Batik' : 'Tawar-menawar', '#7048e8', s.medal, s.big, s.note, again);
      },
      keep: (p, wear) => {
        const v = this.save;
        if (!wear) {
          v.batik = mine.cloth = p;
          if (!owns(v, 'top', 'lukis')) v.owned.push('top:lukis');
          this.hang();
          this.goal('batik');
          this.job('batik');
        } else v.wear.top = 'lukis';
        // Repaint the shirt too if it is the one he has on
        if (v.wear.top === 'lukis') this.player.dress(v.wear);
        this.flushSave();
      },
    });
    this.hang();
    this.sound.music = this.save.music;
    this.sound.sfx = this.save.sfx;
    this.collected = new Set(this.save.coins);
    this.wire(q);
    this.player.place(START_POS.x, START_POS.z, START_POS.heading);
    this.resize();
    addEventListener('resize', () => this.resize());
    // Phones report the new size a little after they say they have turned.
    const turned = () => [0, 120, 350, 700].forEach((ms) => setTimeout(() => this.resize(), ms));
    addEventListener('orientationchange', turned);
    screen.orientation?.addEventListener?.('change', turned);
    addEventListener('pagehide', () => this.flushSave());
    // Compile shaders and upload the city before the title appears, so the first step is smooth.
    this.titleCamera(0);
    this.world.update(0.016, this.player.pos, 0, this.camera, { collected: this.collected, solidPlayer: false, carFree: false, markers: false });
    this.renderer.render(this.scene, this.camera);
    this.last = performance.now();
    this.renderer.setAnimationLoop((n) => this.frame(n));
  }

  private wire(q: <T extends HTMLElement>(s: string) => T) {
    q('#play').addEventListener('click', () => this.begin());
    q('#how').addEventListener('click', () => (this.sound.play('ui'), this.showHelp()));
    q('#pause').addEventListener('click', () => this.showPause());
    q('#mini').addEventListener('click', () => this.state === 'play' && this.showMap());
    q('#task').addEventListener('click', () => this.tapTask());
    q('#skip').addEventListener('click', () => this.endRide());
    q('#sights').addEventListener('click', () => this.sights());
    q('#finder').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-p]');
      if (!b) return;
      if (b.dataset.p === 'exit') this.exitPhoto();
      else if (b.dataset.p === 'shoot') this.shoot();
      else if (b.dataset.p === 'selfie') (this.selfie = !this.selfie), this.sound.play('ui');
      else {
        this.zoom = this.zoom >= 3 ? 1 : this.zoom + 1;
        b.textContent = `${this.zoom}x`;
        this.sound.play('ui');
      }
    });
    const p = this.player;
    p.onSfx = (n, k) => this.sound.play(n, k);
    p.onTrick = (name, c) => {
      this.hud.combo(name, c.names.length > 1 ? `Combo x${multiplier(c.names)}` : `+${Math.round(c.pts)}`, 'live');
      this.comboHide = 9;
    };
    p.onBank = (score, names) => {
      if (names.length > 1 || score >= 400) this.hud.combo(score.toLocaleString(), names.slice(-3).join(' + ') + (names.length > 1 ? ` x${multiplier(names)}` : ''), 'bank');
      this.comboHide = 1.8;
      this.job('trick', score);
      const flips = names.filter((n) => /flip|shove/i.test(n)).length;
      if (flips) this.job('air', flips);
      if (this.jam) this.jam.score += score;
      else {
        const pay = Math.min(5, Math.floor(score / 800));
        if (pay) this.earn(pay);
      }
    };
    p.onBail = () => {
      this.hud.combo('Aduh!', 'Combo lost', 'fail');
      this.comboHide = 1.4;
      this.shake = 0.5;
    };
    p.onHit = () => {
      this.save.energy = Math.max(0, this.save.energy - 8);
      this.sound.play('horn');
    };
    this.world.traffic.onHonk = (x, z) => {
      if (Math.hypot(x - p.pos.x, z - p.pos.z) < 30 && this.state === 'play') this.sound.play('horn');
    };
  }

  /* -------------------------------------------------------------- Frame */
  private resize() {
    // A thumb already on the glass would steer the wrong way once the picture turns under it.
    if (fit()) this.input.reset();
    const { w, h } = view, full = Math.min(devicePixelRatio || 1, this.quality.pixels), px = Math.max(Math.min(full, 0.8), full * this.lower), size = `${w} ${h} ${px}`;
    if (size === this.size) return;
    this.size = size;
    this.pixels = px;
    this.renderer.setPixelRatio(this.pixels);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame(now: number) {
    const raw = (now - this.last) / 1000;
    this.last = now;
    const dt = clamp(raw, 0, 0.05);
    this.input.poll();
    this.input.enabled = !this.menu.open;
    if (this.input.take('pause')) this.menu.open ? this.menu.dismiss() : this.state === 'photo' ? this.exitPhoto() : this.state !== 'title' && this.showPause();
    // The city holds still behind menus; redraw it occasionally to save battery.
    if (this.menu.open && this.state !== 'title') {
      if (++this.tick2 % 6 === 0) this.renderer.render(this.scene, this.camera);
      this.sound.mix(0, 0, 0, 0.3);
      this.input.flush();
      return;
    }
    this.step(dt);
    this.renderer.render(this.scene, this.camera);
    this.input.flush();
    this.adapt(raw);
  }

  step(dt: number) {
    this.t += dt;
    const p = this.player, s = this.save;
    this.boost = Math.max(0, this.boost - dt);
    p.power = this.boost > 0 ? 1.22 : 1;
    p.tired = s.energy <= 0;
    let focus = p.pos, speed = p.speed;

    if (this.state === 'title') {
      p.emote = 'peace';
      p.update(dt, { x: 0, y: 0, jump: false, trick: false }, 0, this.t);
      this.titleCamera(dt);
    } else if (this.state === 'play') this.play(dt);
    else if (this.state === 'photo') this.photo(dt);
    else if (this.state === 'kart') {
      this.kart(dt);
      const k = this.race?.me;
      if (k) {
        this.target.set(k.x, 0, k.z);
        focus = this.target;
        speed = k.v;
      }
    } else if (this.state === 'ride') this.riding(dt);
    else if (this.state === 'act' && this.act) {
      const a = this.act.run;
      a.t += dt;
      const wait = !a.done && this.countdown(a, dt);
      a.step(dt, !wait && !a.done);
      focus = a.focus;
      speed = 0;
    }

    const w = this.world;
    w.update(dt, focus, speed, this.camera, {
      collected: this.collected,
      solidPlayer: this.state === 'play' || this.state === 'photo',
      carFree: !!this.run || w.sky.carFree,
      markers: this.state === 'play' && !this.run && !this.jam,
    });
    this.paintTags();
    if (this.comboHide > 0 && (this.comboHide -= dt) <= 0) this.hud.combo('', '', 'off');

    this.tick += dt;
    if (this.tick > 0.07) {
      this.tick = 0;
      this.paintHud();
    }
    const roll = this.state === 'play' && p.grounded && p.mode !== 'walk' ? clamp(p.speed / 12, 0, 1) * (p.mode === 'bike' || p.mode === 'scoot' ? 0.35 : 1) : 0;
    const kv = this.state === 'kart' && this.race ? this.race.me.v / 17.4 : 0;
    this.sound.hush = !!this.act?.run.quiet;
    this.sound.mix(roll, this.state === 'kart' ? 1 : 0, kv, this.state === 'title' ? 0.4 : 1, this.act?.run.hiss ?? 0, this.state === 'play' && p.mode === 'scoot' && !this.menu.open ? 0.08 + clamp(p.speed / 13.6, 0, 1) * 0.92 : 0);
    if (this.dirty && this.t % 4 < dt) this.flushSave();
  }

  private paintHud() {
    if (this.state === 'title') return;
    const p = this.player, w = this.world, s = this.save, h = this.hud;
    if (this.act) return h.stats(s.rm, s.energy, false, '', ''), h.panel(this.act.run.panel());
    const r = this.race, x = r ? r.me.x : p.pos.x, z = r ? r.me.z : p.pos.z;
    h.stats(s.rm, s.energy, this.boost > 0, placeName(x, z), w.sky.label);
    const cp = this.run ? CPS[this.run.cp] : null, way = cp ? { x: cp[0], z: cp[1], name: 'Next gate' } : this.way;
    const dots: { x: number; z: number; c: string }[] = r ? r.karts.filter((k) => !k.me).map((k) => ({ x: k.x, z: k.z, c: '#ffffff' })) : this.parked && !this.run ? [{ x: this.parked.x, z: this.parked.z, c: '#c77dff' }] : [];
    h.drawMini(x, z, r ? r.me.a : p.heading, this.yaw, way, dots, r ? 62 : 105);
    h.way(cp ? `Next gate  ${Math.round(Math.hypot(cp[0] - x, cp[1] - z))} m` : null);
    this.paintTask(x, z);
    const cell = (l: string, v: string, c = '') => `<div class="${c}"><small>${l}</small><b>${v}</b></div>`;
    if (r) {
      const ch = r.charge;
      h.panel(cell('Place', `${r.place}/6`) + cell('Lap', `${r.lap}/${LAPS}`) + cell('Time', fmtTime(r.time)) + `<div><small>${r.me.boost > 0 ? 'Boost!' : 'Drift'}</small><div class="bar ${ch >= 0.99 || r.me.boost > 0 ? 'full' : ''}"><i style="width:${Math.round((r.me.boost > 0 ? 1 : ch) * 100)}%"></i></div></div>`);
    } else if (this.run) h.panel(cell('Time', fmtTime(this.run.t)) + cell('Gate', `${this.run.cp}/${CPS.length}`) + cell('Gold', fmtTime(RUN_TARGET[this.run.m][2]), this.run.t > RUN_TARGET[this.run.m][2] ? 'hot' : ''));
    else if (this.jam) h.panel(cell('Time', this.jam.t.toFixed(1), this.jam.t < 10 ? 'hot' : '') + cell('Score', this.jam.score.toLocaleString()) + cell('Next', (JAM_TARGET.find((q) => q > this.jam!.score) ?? JAM_TARGET[2]).toLocaleString()));
    else h.panel(null);
    if (this.state === 'photo') {
      this.framed = spotLandmark(this.camera, w.col, this.zoom);
      const f = this.ui.querySelector('#finder')!;
      f.classList.toggle('hit', !!this.framed);
      f.querySelector('.frame b')!.textContent = this.framed?.name ?? '';
    }
  }

  /** Float the names of nearby places over their markers. */
  private paintTags() {
    if (this.state !== 'play' || this.run || this.jam) return;
    const p = this.player.pos, near = SPOTS.map((s) => ({ s, d: Math.hypot(s.x - p.x, s.z - p.z) })).filter((q) => q.d < 75 && q.d > 5).sort((a, b) => a.d - b.d).slice(0, 5), out = [];
    for (const { s, d } of near) {
      this.v.set(s.x, 3.5, s.z).project(this.camera);
      if (this.v.z < 1 && Math.abs(this.v.x) < 1.05) out.push({ x: (this.v.x * 0.5 + 0.5) * view.w, y: Math.max(26, (0.5 - this.v.y * 0.5) * view.h), name: s.name, c: SPOT_COLORS[s.kind], d });
    }
    this.hud.tags(out);
  }

  /** Step detail down if the phone cannot keep up. Never steps back up, to avoid flicker. */
  private adapt(raw: number) {
    if (this.save.quality !== 'auto' || raw > 0.5 || document.hidden) return;
    const f = this.perf;
    f.n++;
    f.t += raw;
    if (f.t < 2.5) return;
    const fps = f.n / f.t;
    f.n = f.t = 0;
    f.slow = fps < 40 ? f.slow + 1 : 0;
    if (f.slow < 2) return;
    f.slow = 0;
    f.tier++;
    if (f.tier <= 2 && this.pixels > 0.85) {
      this.lower *= 0.8;
      this.pixels = Math.max(0.8, this.pixels * 0.8);
      this.renderer.setPixelRatio(this.pixels);
    } else if (this.quality.shadow) {
      this.quality = { ...this.quality, shadow: 0 };
      this.world.setShadow(this.quality);
    } else if (this.quality.view > 220) {
      this.quality = { ...this.quality, view: this.quality.view * 0.75 };
      this.world.q = this.quality;
    }
  }

  /* -------------------------------------------------------------- Cameras */
  private titleCamera(dt: number) {
    const p = this.player.pos, c = this.camera, sway = Math.sin(this.t * 0.25);
    c.position.set(p.x + 3.7, p.y + 1.05, p.z + 1.5 + sway * 0.12);
    c.lookAt(p.x - 24, 6.4, p.z + 4.4 + sway * 0.8);
    if (c.fov !== 58) {
      c.fov = 58;
      c.updateProjectionMatrix();
    }
    this.player.heading = Math.PI / 2 - 0.25;
    void dt;
  }

  private rig(dt: number, x: number, y: number, z: number, heading: number, speed: number, dist: number, follow: number, baseFov: number) {
    const i = this.input, k = this.save.look;
    if (i.lookX || i.lookY) {
      this.sinceDrag = 0;
      this.yaw -= i.lookX * 0.0052 * k;
      this.pitch = clamp(this.pitch + i.lookY * 0.0042 * k, -0.42, 1.15);
    } else this.sinceDrag += dt;
    if (this.sinceDrag > 1.3 && speed > 1) {
      const d = Math.abs(Math.atan2(Math.sin(heading - this.yaw), Math.cos(heading - this.yaw)));
      // Ease off when running toward the camera, or it would chase its own tail.
      this.yaw = dampAngle(this.yaw, heading, follow * Math.max(0, Math.cos(d / 2)) ** 1.5, dt);
      this.pitch = damp(this.pitch, 0.17, 0.8, dt);
    }
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp;
    const col = this.world.col, want = dist;
    let d = 0.4;
    for (; d < want; d += 0.3) if (col.inside(x + dx * d, y + dy * d, z + dz * d, 0.3)) break;
    d = Math.min(want, d);
    this.dist = d < this.dist ? damp(this.dist, d, 18, dt) : damp(this.dist, d, 3.5, dt);
    const c = this.camera, D = Math.max(0.7, this.dist);
    c.position.set(x + dx * D, y + dy * D, z + dz * D);
    c.position.y = Math.max(c.position.y, col.ground(c.position.x, c.position.z, y, 0.6) + 0.35);
    this.v.set(x, y, z);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.5);
      const q = this.shake * this.shake;
      c.position.x += Math.sin(this.t * 71) * q * 0.5;
      c.position.y += Math.sin(this.t * 93) * q * 0.4;
    }
    c.lookAt(this.v);
    this.fov = damp(this.fov, baseFov, 5, dt);
    if (Math.abs(c.fov - this.fov) > 0.02) {
      c.fov = this.fov;
      c.updateProjectionMatrix();
    }
    this.player.group.visible = D > 1.1;
  }

  /* -------------------------------------------------------------- City */
  private play(dt: number) {
    const p = this.player, i = this.input, s = this.save;
    const held = (this.run?.hold ?? 0) > 0 || (this.jam?.hold ?? 0) > 0;
    if (i.take('mode') && !this.run && !this.jam) {
      if (p.mode === 'walk') {
        p.setMode('skate');
        this.sound.play('ollie');
        this.goal('skate');
      } else {
        if (p.mode === 'bike') this.hud.toast('Bike returned', 'Another rental stand is never far.');
        if (p.mode === 'scoot') this.leaveScooter(), this.hud.toast('e-Skuter parked', 'It waits right here for you.');
        p.setMode('walk');
      }
    }
    if (Math.hypot(i.x, i.y) > 0.1 || i.held('jump')) p.emote = null;
    p.update(dt, held ? { x: 0, y: 0, jump: false, trick: false, rush: false } : { x: i.x, y: i.y, jump: i.take('jump'), trick: i.take('trick'), rush: i.take('rush') }, this.yaw, this.t);
    p.pos.x = clamp(p.pos.x, -BOUND_X, BOUND_X);
    p.pos.z = clamp(p.pos.z, -BOUND_Z, BOUND_Z);

    // Energy: running costs most, standing around slowly restores a little.
    s.energy = clamp(s.energy - p.effort * 0.5 * dt + (p.speed < 1 ? 0.5 * dt : 0), 0, 100);

    this.world.coins.forEach((c, n) => {
      if (this.collected.has(n)) return;
      if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) < 1.35 && Math.abs(c.y - p.pos.y - 0.8) < 1.7) {
        this.collected.add(n);
        s.coins = [...this.collected];
        this.sound.play('coin');
        this.earn(1);
        this.hud.toast(`Gold coin ${s.coins.length} of ${this.world.coins.length}`, '', 'good', 1600);
        if (s.coins.length >= 30) this.goal('coins');
      }
    });

    // What can the player interact with here?
    this.spot = null;
    let label: string | null = null, sign = 'chat';
    if (!this.run && !this.jam) {
      let best = 3.4;
      for (const q of SPOTS) {
        const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z);
        if (d < best && p.pos.y < 3) (best = d), (this.spot = q);
      }
      if (this.spot) (label = this.prompt(this.spot)), (sign = SPOT_ICONS[this.spot.kind]);
      const w = this.parked;
      // Your own scooter comes first when it is the closest thing around.
      const mine = !!w && p.mode === 'walk' && p.pos.y < 3 && Math.hypot(w.x - p.pos.x, w.z - p.pos.z) < Math.min(2.4, this.spot ? best : 9);
      if (mine) (label = 'Ride your e-skuter'), (sign = 'scoot'), (this.spot = null);
      // People: only when walking up to somebody, and held on to for a moment so the button does not blink.
      const n = !this.spot && !mine && p.mode === 'walk' && p.speed < 5 && p.grounded ? this.world.crowd.near(p.pos.x, p.pos.z, this.met ? 3.1 : 2.5, this.met ? null : p.heading) : null;
      this.met = !!n;
      if (n) label = 'Say hi';
      if (label && i.take('use')) {
        if (mine) {
          p.heading = this.yaw = w!.a;
          p.pos.x = w!.x;
          p.pos.z = w!.z;
          this.mount();
        } else if (this.spot) this.enter(this.spot);
        else if (n) {
          n.react = 4;
          const c = this.rng.pick(CHAT[n.kind]);
          this.hud.say(this.faces[n.kind], c[0], c[1]);
          this.sound.play('ui');
          this.job('chat');
        }
      }
      if (i.take('camera') && p.grounded) return this.enterPhoto();
      if (i.take('map')) return this.showMap();
    }
    this.hud.use(label, sign);
    this.hud.setPad(p.mode, !!this.run || !!this.jam);
    this.hud.rush(p.charge, p.rush > 0, p.rest);

    if (this.way && Math.hypot(this.way.x - p.pos.x, this.way.z - p.pos.z) < 7) {
      this.hud.toast('You have arrived', this.way.name, 'good');
      this.sound.play('check');
      this.setWay(null);
    }
    if (this.run) this.runStep(dt);
    if (this.jam) this.jamStep(dt);

    // Missions: the next person speaks up a moment after the last one is done.
    if (this.brief > 0 && !this.run && !this.jam && (this.brief -= dt) <= 0) this.tell();
    this.walked += p.speed * dt;
    if (this.walked > 25) {
      this.job('move', this.walked);
      this.walked = 0;
    }

    const sk = p.mode === 'skate', bk = p.mode === 'bike' || p.mode === 'scoot';
    // Swing round with the skater on a quarter pipe, so holding the stick forward keeps meaning forward.
    if (p.vert > 0) this.yaw = dampAngle(this.yaw, p.heading, 3.6, dt);
    this.rig(dt, p.pos.x, p.pos.y + (bk ? 1.55 : 1.45), p.pos.z, p.heading, p.speed, (bk ? 5.6 : sk ? 5.1 : 4.5) + p.speed * 0.08, sk || bk ? 2.5 : 1.3, 56 + p.speed * 0.7 + (p.rush > 0 ? 9 : 0));
  }

  private prompt(s: Spot) {
    switch (s.kind) {
      case 'food': return `Order at ${s.name}`;
      case 'shop': return `Shop at ${s.name}`;
      case 'skate': return 'Start Skate Jam';
      case 'kart': return 'Race go-karts';
      case 'carfree': return 'Join Car Free Morning';
      case 'rail': return `Enter ${s.name}`;
      case 'bike': return this.player.mode === 'bike' ? 'Return the bike' : `Rent a bike, ${rm(RENT)}`;
      case 'scoot': return this.player.mode === 'scoot' ? 'Return the e-skuter' : `Rent an e-skuter, ${rm(UNLOCK)}`;
      case 'batik': return 'Paint a batik';
      case 'tawar': return 'Haggle for crafts';
      default: return ACTS[s.kind].ask;
    }
  }

  private enter(s: Spot) {
    const p = this.player, sv = this.save;
    p.finishCombo();
    this.sound.play('ui');
    if (s.kind === 'food') this.showFood(s);
    else if (s.kind === 'shop') this.showWear('top', true, s.name);
    else if (s.kind === 'rail') this.showRail(s.id.slice(5));
    else if (s.kind === 'bike') {
      if (p.mode === 'bike') {
        p.setMode('walk');
        this.hud.toast('Bike returned');
      } else if (sv.rm < RENT) this.broke();
      else {
        this.dropScooter();
        this.earn(-RENT);
        p.setMode('bike');
        this.sound.play('bell');
        this.hud.toast('Bike rented', 'Get off any time to give it back.');
      }
    } else if (s.kind === 'scoot') {
      if (p.mode === 'scoot') {
        p.setMode('walk');
        this.hud.toast('e-Skuter returned', 'Terima kasih!');
      } else if (sv.rm < UNLOCK) this.broke();
      else {
        this.earn(-UNLOCK);
        p.heading = this.yaw = s.a!;
        this.mount();
        this.sound.play('buy');
        this.hud.toast('e-Skuter unlocked', 'No pedalling, no sweat. Park it anywhere.');
        this.goal('skuter');
      }
    } else if (s.kind === 'skate')
      this.menu.show({ title: 'Skate Jam', tint: '#b8420f', body: jamBody(sv), foot: '<button class="btn go" data-do="start">Drop in</button>', onClick: () => (this.menu.hide(), this.startJam()) });
    else if (s.kind === 'kart')
      this.menu.show({ title: 'Litar Go-Kart KL', tint: '#b71f28', body: kartBody(sv), foot: '<button class="btn go" data-do="start">Start race</button>', onClick: () => (this.menu.hide(), this.startKart()) });
    else if (s.kind === 'batik') this.boards.batik();
    else if (s.kind === 'tawar') this.boards.tawar();
    else if (s.kind !== 'carfree') {
      const k = s.kind, a = ACTS[k];
      this.menu.show({ title: a.title, tint: a.tint, body: a.body(sv), foot: a.go ? `<button class="btn go" data-do="start">${a.go}</button>` : '', onClick: (d) => (this.menu.hide(), this.startAct(k, d.opt ?? '')) });
    } else this.menu.show({ title: 'KL Car Free Morning', tint: '#0b7a4b', body: runBody(sv), onClick: (d) => (this.menu.hide(), this.startRun(d.m as Lap)) });
  }

  private mount() {
    this.parked = null;
    this.stand.root.visible = false;
    this.player.setMode('scoot');
    this.sound.play('check');
  }
  private dropScooter() {
    if (this.player.mode === 'scoot') this.leaveScooter();
  }
  /** Stand the scooter beside the player, on whichever side has room. */
  private leaveScooter() {
    const p = this.player, col = this.world.col, a = p.heading;
    let x = p.pos.x, z = p.pos.z;
    for (const s of [-0.75, 0.75]) {
      const u = p.pos.x + Math.cos(a) * s, v = p.pos.z - Math.sin(a) * s;
      if (!col.inside(u, p.pos.y + 0.5, v, 0.5) && Math.abs(col.ground(u, v, p.pos.y, 0.5) - p.pos.y) < 0.3) {
        x = u;
        z = v;
        break;
      }
    }
    this.parked = { x, z, a };
    const r = this.stand.root;
    r.visible = true;
    r.position.set(x, col.ground(x, z, p.pos.y, 0.5), z);
    r.rotation.set(0, a, 0.09, 'YXZ');
    this.stand.turn(0.35);
  }

  /* -------------------------------------------------------------- Activities */
  private fade(fn: () => void) {
    this.fadeEl.classList.add('on');
    setTimeout(() => {
      fn();
      setTimeout(() => this.fadeEl.classList.remove('on'), 90);
    }, 290);
  }
  private startJam() {
    this.fade(() => {
      this.dropScooter();
      this.player.setMode('skate');
      this.player.place(0, -146, Math.PI);
      this.yaw = Math.PI;
      this.setWay(null);
      this.jam = { t: 60, score: 0, hold: 3.4 };
      this.goal('skate');
    });
  }
  private jamStep(dt: number) {
    const j = this.jam!;
    if (this.countdown(j, dt)) return;
    const p = this.player.pos;
    j.t = Math.max(0, j.t - dt);
    if (p.x < PARK.x0 || p.x > PARK.x1 || p.z < PARK.z0 || p.z > PARK.z1) {
      this.player.place(0, -146, Math.PI);
      this.yaw = Math.PI;
      this.hud.toast('Stay in the park', 'The jam counts tricks inside the fence.', 'bad');
    }
    // Let the last combo finish before the results come up.
    if (j.t <= 0 && this.player.grounded && !this.player.grind) {
      this.player.finishCombo();
      const sc = j.score, m = JAM_TARGET.filter((q) => sc >= q).length;
      this.jam = null;
      this.reward('jam', m, [0, 10, 20, 35][m], sc, true);
      if (m) this.goal('jam');
      this.job('jam');
      this.results('Skate Jam', '#b8420f', m, sc.toLocaleString(), m ? '' : `Bronze needs ${JAM_TARGET[0].toLocaleString()}. Chain flips into a grind to multiply.`, () => this.startJam());
    }
  }
  private startRun(m: Lap) {
    this.fade(() => {
      this.world.sky.setTime(0, 7.05);
      this.dropScooter();
      this.player.setMode(m);
      this.player.place(-8, -122.5, Math.PI / 2);
      this.yaw = Math.PI / 2;
      this.setWay(null);
      this.run = { m, t: 0, hold: 3.4, cp: 0 };
    });
  }
  private countdown(o: { hold: number }, dt: number) {
    if (o.hold <= 0) return false;
    const a = Math.ceil(o.hold - 0.4);
    o.hold -= dt;
    const b = Math.ceil(o.hold - 0.4);
    if (a !== b && b > 0) this.sound.play('beep');
    this.hud.count(b > 0 ? String(b) : 'Jom!');
    if (b <= 0) {
      o.hold = 0;
      this.sound.play('go');
      setTimeout(() => this.hud.count(''), 700);
    }
    return o.hold > 0;
  }
  private runStep(dt: number) {
    const r = this.run!, p = this.player.pos;
    if (this.world.sky.hour > 8.8) this.world.sky.setTime(0, 8.8);
    this.beam(CPS[r.cp]);
    if (this.countdown(r, dt)) return;
    r.t += dt;
    const c = CPS[r.cp];
    if (Math.hypot(p.x - c[0], p.z - c[1]) < 11) {
      r.cp++;
      this.save.energy = Math.min(100, this.save.energy + 9);
      if (r.cp < CPS.length) {
        this.sound.play('check');
        if (r.cp % 3 === 0) this.hud.toast('Water station', 'Energy topped up. Keep going!', 'good', 1800);
        return;
      }
      const T = RUN_TARGET[r.m], m = r.t <= T[2] ? 3 : r.t <= T[1] ? 2 : r.t <= T[0] ? 1 : 0;
      this.run = null;
      this.beam(null);
      this.reward('run-' + r.m, m, [5, 10, 20, 35][m], r.t, false);
      this.goal('run');
      this.job('lap');
      this.results('KL Car Free Morning', '#0b7a4b', m, fmtTime(r.t), m ? '' : `Bronze is ${fmtTime(T[0])}. A teh tarik first gives you a speed boost.`, () => this.startRun(r.m));
    }
  }
  private startKart() {
    this.fade(() => {
      this.dropScooter();
      this.player.group.visible = false;
      this.player.setMode('walk');
      this.setWay(null);
      this.race = new KartRace(this.scene, this.world.track, this.world.mats.gloss, this.save.wear);
      this.race.onSfx = (n) => this.sound.play(n);
      this.race.onLap = (l, t) => {
        if (!this.save.best.lap || t < this.save.best.lap) this.save.best.lap = t;
        if (l <= LAPS) this.hud.toast(l === LAPS ? 'Last lap!' : `Lap ${l}`, `${fmtTime(t)}`, 'good', 1800);
      };
      this.race.onFinish = () => (this.raceEnd = 3.2);
      this.yaw = this.race.me.a;
      this.pitch = 0.2;
      this.state = 'kart';
      this.hud.use(null);
      this.hud.setPad('kart');
    });
  }
  private kart(dt: number) {
    const r = this.race!, i = this.input, k = r.me;
    r.update(dt, i.x, i.held('mode') || i.held('brake') || i.y < -0.72, i.held('jump'), this.t);
    this.hud.count(r.phase === 'grid' ? (Math.ceil(r.count - 0.6) <= 3 ? String(Math.max(1, Math.ceil(r.count - 0.6))) : '') : r.count > 0 ? 'Jom!' : '');
    this.sinceDrag = 9;
    this.input.lookX = this.input.lookY = 0;
    const back = r.phase === 'done' ? Math.PI * 0.85 * smooth(3.2, 1.6, this.raceEnd) : 0;
    this.yaw = dampAngle(this.yaw, k.a + back, 7, dt);
    this.pitch = damp(this.pitch, 0.26, 4, dt);
    this.rig(dt, k.x, 1.25, k.z, this.yaw, 0, 4.7, 0, 60 + k.v * 0.55 + (k.boost > 0 ? 9 : 0));
    this.player.group.visible = false;
    if (r.phase === 'done' && this.raceEnd > 0 && (this.raceEnd -= dt) <= 0) {
      const place = r.order().indexOf(k) + 1, m = place <= 3 ? 4 - place : 0;
      this.reward('kart', m, [0, 15, 25, 40][m], place, false);
      if (m) this.goal('kart');
      this.job('race');
      const list = `<ol class="standings">${r.order().map((q, n) => `<li class="${q.me ? 'me' : ''}">${n + 1}. ${q.name}<span>${q.finish ? fmtTime(q.finish) : `${Math.max(1, Math.round(((LAPS * N_TRACK - q.prog) / N_TRACK) * this.world.track.length))} m behind`}</span></li>`).join('')}</ol>`;
      this.results('Race results', '#b71f28', m, `P${place}`, list, () => (this.leaveKart(false), this.startKart()), () => this.leaveKart(true));
    }
  }
  private leaveKart(fade: boolean) {
    const go = () => {
      this.race?.dispose();
      this.race = null;
      this.state = 'play';
      this.hud.count('');
      this.player.place(300, 247.5, Math.PI);
      this.player.group.visible = true;
      this.yaw = Math.PI;
    };
    fade ? this.fade(go) : go();
  }
  /* Activities with their own stage: busking, sepak raga, the tower jump, swan boats and teh tarik */
  startAct(kind: ActKind, opt = '') {
    this.fade(() => {
      this.dropScooter();
      this.act?.run.dispose();
      this.setWay(null);
      this.comboHide = 0;
      this.hud.combo('', '', 'off');
      this.hud.hush();
      this.state = 'act';
      const kit: Kit = { scene: this.scene, cam: this.camera, world: this.world, sound: this.sound, input: this.input, hud: this.hud, player: this.player, save: this.save }, d = ACTS[kind], run = d.make(kit, opt);
      this.act = { kind, opt, run };
      this.input.reset();
      run.finish = (s) => {
        this.score(d.key(opt), s, d.pay, d.high);
        if (s.medal) this.goal(d.goal);
        const n = d.count(s);
        if (n) this.job(d.job, n);
        this.results(d.title, d.tint, s.medal, s.big, s.note, () => this.startAct(kind, opt), () => this.leaveAct());
      };
    });
  }
  private leaveAct() {
    this.fade(() => {
      const a = this.act;
      if (!a) return;
      const [x, z, h] = a.run.exit ?? ACTS[a.kind].exit;
      a.run.dispose();
      this.act = null;
      this.state = 'play';
      this.setWay(this.way);
      this.hud.count('');
      this.hud.panel(null);
      this.player.place(x, z, h);
      this.player.group.visible = true;
      this.yaw = h;
      this.pitch = 0.17;
      this.sinceDrag = 9;
      this.fov = this.camera.fov;
      this.tick = 1;
    });
  }
  private score(key: string, s: Score, pay: readonly number[], high: boolean) {
    const old = this.save.best[key];
    this.reward(key, s.medal, pay[s.medal], s.best ?? 0, high);
    if (s.best === null) old === undefined ? delete this.save.best[key] : (this.save.best[key] = old);
  }
  /** Hang the player's cloth at the studio in Pasar Seni. */
  private hang() {
    if (this.save.batik) (this.scene.getObjectByName('batik')!.userData.cloths as Cloths).show(this.save.batik);
  }
  private reward(key: string, m: number, pay: number, best: number, high: boolean) {
    const s = this.save, old = s.medals[key] ?? 0;
    // Repeat wins still pay, just less, so the first of each medal feels special.
    const amount = m > old ? pay : Math.round(pay * 0.4);
    s.medals[key] = Math.max(old, m);
    const b = s.best[key];
    if (b === undefined || (high ? best > b : best < b)) s.best[key] = best;
    if (amount) this.earn(amount);
    this.lastPay = amount;
    this.flushSave();
  }
  private lastPay = 0;
  private results(title: string, tint: string, m: number, big: string, extra: string, again: () => void, done: () => void = () => {}) {
    this.sound.play(m ? 'win' : 'back');
    this.player.emote = m ? 'cheer' : null;
    if (!this.act) this.hud.setPad('none');
    this.menu.show({
      title, tint, closable: false,
      body: `<div class="result">${medal(m)}<strong>${big}</strong><b>${m ? `${MEDALS[m]}!` : 'No medal this time'}${this.lastPay ? ` You earned ${rm(this.lastPay)}.` : ''}</b>${extra.startsWith('<') ? extra : `<span>${extra}</span>`}</div>`,
      foot: '<button class="btn ghost" data-do="again">Try again</button><button class="btn go" data-do="done">Back to the city</button>',
      onClick: (d) => {
        this.menu.hide();
        d.do === 'again' ? again() : done();
      },
      onClose: done,
    });
  }

  /* -------------------------------------------------------------- Photo mode */
  private enterPhoto() {
    const p = this.player;
    p.finishCombo();
    p.speed = 0;
    this.state = 'photo';
    this.zoom = 1;
    this.selfie = false;
    this.pitch = -0.12;
    this.ui.querySelector<HTMLElement>('#finder')!.hidden = false;
    this.ui.querySelector('[data-p=zoom]')!.textContent = '1x';
    this.hud.use(null);
    this.hud.setPad('photo');
    this.sound.play('ui');
  }
  private exitPhoto() {
    this.state = 'play';
    this.player.emote = null;
    this.player.group.visible = true;
    this.pitch = 0.17;
    this.ui.querySelector<HTMLElement>('#finder')!.hidden = true;
    this.sound.play('back');
  }
  private photo(dt: number) {
    const p = this.player, i = this.input, c = this.camera, k = (0.0044 * this.save.look) / this.zoom;
    this.yaw -= i.lookX * k + i.x * dt * 1.1;
    this.pitch = clamp(this.pitch + i.lookY * k - i.y * dt * 0.8, -1.2, 0.8);
    p.emote = this.selfie ? 'peace' : null;
    if (this.selfie) p.heading = this.yaw + Math.PI;
    p.update(dt, { x: 0, y: 0, jump: false, trick: false }, this.yaw, this.t);
    const f = this.v.set(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    p.group.visible = this.selfie;
    if (this.selfie) c.position.set(p.pos.x - Math.sin(this.yaw) * 1.7 + Math.cos(this.yaw) * 0.5, p.pos.y + 1.5, p.pos.z - Math.cos(this.yaw) * 1.7 - Math.sin(this.yaw) * 0.5);
    else c.position.set(p.pos.x, p.pos.y + 1.6, p.pos.z);
    c.lookAt(c.position.x + f.x, c.position.y + f.y, c.position.z + f.z);
    const fov = 62 / (this.zoom === 1 ? 1 : this.zoom * 0.86);
    this.fov = damp(this.fov, fov, 14, dt);
    c.fov = this.fov;
    c.updateProjectionMatrix();
    if (i.take('camera')) this.exitPhoto();
    if (i.take('shutter')) this.shoot();
  }
  private lastShot = '';
  private shoot() {
    // Same task as the draw, so the canvas still holds the picture.
    this.renderer.render(this.scene, this.camera);
    const img = capture(this.canvas), l = spotLandmark(this.camera, this.world.col, this.zoom);
    this.sound.play('shutter');
    const fl = this.ui.querySelector<HTMLElement>('.flash')!;
    fl.classList.remove('on');
    void fl.offsetWidth;
    fl.classList.add('on');
    if (!l) return this.hud.toast('No landmark in frame', 'The corners turn green when you have one.');
    const isNew = !this.save.photos[l.id];
    if (l.id !== this.lastShot) this.job('photo');
    this.lastShot = l.id;
    this.save.photos[l.id] = img;
    if (isNew) {
      this.earn(10);
      this.hud.toast(`${l.name}, RM 10`, l.fact, 'good', 5200);
      if (l.id === 'klcc') this.goal('klcc');
      if (Object.keys(this.save.photos).length === LANDMARKS.length) this.goal('album');
    } else this.hud.toast('Album updated', l.name, 'good', 1800);
    if (!this.flushSave()) this.hud.toast('Photo not saved', 'Your browser is out of storage or in private mode.', 'bad');
  }

  /* -------------------------------------------------------------- Rail */
  private startRide(from: string, to: string) {
    const T = this.world.train, A = STATIONS.find((s) => s.id === from)!, B = STATIONS.find((s) => s.id === to)!;
    this.earn(-FARE);
    this.sound.play('train');
    this.fade(() => {
      const a = T.near(A.x, A.z), b = T.near(B.x, B.z);
      T.ride = true;
      T.s = a + 8;
      this.ride = { to, from: a + 8, end: b + 8 > a + 8 ? b + 8 : b + 8 + T.length, look: 0, slow: false, v: 2.5, seat: 0, up: 0, yaw: T.at(a + 8, this.o).a, seen: {} };
      this.dropScooter();
      this.player.setMode('walk');
      this.player.group.visible = false;
      this.state = 'ride';
      this.hud.use(null);
      this.hud.setPad('ride');
      this.hud.trip(false);
      this.hud.toast(`Next stop: ${B.name}`, 'Drag to look around.');
    });
  }
  private riding(dt: number) {
    const r = this.ride;
    if (!r) return;
    const T = this.world.train, total = r.end - r.from, gone = T.s - r.from, left = r.end - T.s;
    const top = r.slow ? VIEW_SPEED : Math.max(26, total / 17);
    // Ease between the two speeds, but always brake for the platform.
    r.v = damp(r.v, Math.min(top, 5 + gone * 1.1), 1.6, dt);
    T.s += Math.max(2.5, Math.min(r.v, 2 + left * 0.9)) * dt;
    T.at(T.s - 8, this.o);
    const p = this.player.pos;
    p.set(this.o.x, 0, this.o.z);
    const i = this.input;
    if (i.lookX || i.lookY) this.sinceDrag = 0;
    else this.sinceDrag += dt;
    r.look -= i.lookX * 0.005 * this.save.look;
    if (r.slow) r.up = clamp(r.up - i.lookY * 0.004 * this.save.look, -0.5, 0.9);
    else this.pitch = clamp(this.pitch + i.lookY * 0.004, 0.05, 1);
    const a = this.o.a + r.look + 0.62 + Math.sin(this.t * 0.22) * 0.25;
    this.yaw = this.o.a;
    const c = this.camera, d = 17;
    this.v.set(this.o.x - Math.sin(a) * d, 10 + Math.sin(this.pitch) * d, this.o.z - Math.cos(a) * d);
    // Outside view: it trails the train, so keep it apart from the seat below.
    this.trail.lerp(this.v, gone < 4 ? 1 : 1 - Math.exp(-4 * dt));
    c.position.copy(this.trail);
    c.lookAt(this.o.x, 10.4, this.o.z);
    r.seat = clamp(r.seat + (r.slow ? dt : -dt) / 1.3, 0, 1);
    this.frontSeat(r, dt);
    const fov = 60 + 6 * r.seat;
    if (Math.abs(c.fov - fov) > 0.01) {
      c.fov = this.fov = fov;
      c.updateProjectionMatrix();
    }
    if (left <= 0.3) this.endRide();
  }
  private trail = new THREE.Vector3();
  private qa = new THREE.Quaternion();
  /** Toggle between full speed and a slow ride at the front window. */
  private sights() {
    const r = this.ride;
    if (!r) return;
    r.slow = !r.slow;
    r.look = r.up = 0;
    this.sinceDrag = 9;
    this.sound.play('ui');
    this.hud.trip(r.slow);
    if (r.slow) this.hud.toast('Front seat, best seat', 'Drag to look anywhere you like.', 'info', 3200);
  }
  /** The front seat: looks down the track, and turns to each landmark as it comes by unless the player is looking around. */
  private frontSeat(r: NonNullable<Game['ride']>, dt: number) {
    const T = this.world.train, f = T.at(T.s + 5.4, this.o), x = f.x, y = RAIL_Y + 3.05, z = f.z;
    r.yaw = r.seat > 0 ? dampAngle(r.yaw, f.a, 3, dt) : f.a;
    if (r.slow && this.sinceDrag > 2.5) {
      let best: Landmark | null = null, look = Math.sin(this.t * 0.35) * 0.16, up = 0.05, d = 1e9;
      for (const l of LANDMARKS) for (const [lx, ly, lz] of l.focus) {
        if (r.seen[l.id] > 7) continue;
        const far = Math.hypot(lx - x, lz - z), turn = Math.atan2(Math.sin(Math.atan2(lx - x, lz - z) - r.yaw), Math.cos(Math.atan2(lx - x, lz - z) - r.yaw));
        // Close enough to matter, not behind the train, nearest first, and a few seconds each.
        if (far < Math.min(150, l.max * 0.62) && Math.abs(turn) < 1.75 && far < d) (d = far), (best = l), (look = turn), (up = clamp(Math.atan2(ly * 0.62 - y, far), -0.12, 0.5));
      }
      r.look = damp(r.look, look, 1.1, dt);
      r.up = damp(r.up, up, 1.1, dt);
      if (best && r.seat >= 1 && Math.abs(r.look - look) < 0.5) {
        if (!r.seen[best.id]) this.hud.toast(best.name, best.fact, 'good', 6500);
        r.seen[best.id] = (r.seen[best.id] ?? 0) + dt;
      }
    }
    if (r.seat <= 0) return;
    const c = this.camera, k = smooth(0, 1, r.seat), a = r.yaw + r.look, h = Math.cos(r.up);
    this.v.set(x, y, z);
    this.qa.copy(c.quaternion);
    c.position.lerp(this.v, k);
    this.v.set(c.position.x + Math.sin(a) * h, c.position.y + Math.sin(r.up), c.position.z + Math.cos(a) * h);
    c.lookAt(this.v);
    c.quaternion.slerpQuaternions(this.qa, this.v2.copy(c.quaternion), k);
    this.yaw = a;
  }
  private v2 = new THREE.Quaternion();
  private endRide() {
    const r = this.ride;
    if (!r) return;
    this.ride = null;
    this.hud.trip(null);
    this.fade(() => {
      const s = STATIONS.find((q) => q.id === r.to)!, T = this.world.train;
      T.ride = false;
      T.s = r.end % T.length;
      const dx = Math.sign(s.ex - s.x), dz = Math.sign(s.ez - s.z), h = Math.atan2(dz, -dx) || 0;
      this.player.place(s.ex + Math.abs(dz) * 4, s.ez + Math.abs(dx) * 4, h);
      this.player.group.visible = true;
      this.yaw = h;
      this.state = 'play';
      this.pitch = 0.12;
      this.goal('ride');
      this.job('rail');
    });
  }

  /* -------------------------------------------------------------- Progress */
  private earn(n: number) {
    this.save.rm = Math.max(0, Math.round((this.save.rm + n) * 100) / 100);
    this.dirty = true;
  }
  private goal(id: string) {
    if (this.save.done.includes(id)) return;
    const g = GOALS.find((q) => q.id === id)!;
    this.save.done.push(id);
    this.earn(g.rm);
    this.sound.play('win');
    this.hud.toast(`Mission done: ${g.title}`, `${rm(g.rm)} added to your wallet.`, 'good', 4200);
    this.brief = 4.6;
    this.flushSave();
  }
  private get mission(): Goal | undefined {
    return GOALS.find((g) => !this.save.done.includes(g.id));
  }
  /** The current mission's owner says their piece, then the guide lights up. */
  private tell() {
    const g = this.mission;
    if (!g) return void (this.save.told.includes('end') || (this.save.told.push('end'), this.hud.say(this.faces.kakak, FOLK.mira.name, 'You did everything! You are the real budak bandar now. Come lepak any time.')));
    const f = FOLK[g.who], first = !this.save.told.includes(g.id);
    if (first) this.save.told.push(g.id);
    this.hud.say(this.faces[f.kind], f.name, g.say, first && !this.way ? () => this.state === 'play' && this.mission === g && !this.way && this.lead(g) : null);
    this.sound.play('ui');
  }
  /** Point the guide at a mission. False if it can be done anywhere. */
  private lead(g: Goal): boolean {
    if (g.spot) this.guide(g.spot);
    else if (g.photo) this.findPhoto(g.photo);
    return !!(g.spot || g.photo);
  }
  private tapTask() {
    if (this.state !== 'play') return;
    this.sound.play('ui');
    if (this.way) return this.setWay(null);
    const g = this.mission;
    if (!g || !this.lead(g)) this.tell();
  }
  private paintTask(x: number, z: number) {
    const w = this.way, g = this.mission, far = w ? `${Math.round(Math.hypot(w.x - x, w.z - z))} m to ${w.name}` : '';
    const c = g?.count?.(this.save);
    this.hud.task(g ? g.title : 'Free roam', w ? far : g ? (c ? `${c[0]} of ${c[1]}` : g.hint) : 'All missions done. Lepak!', !!w);
  }
  private job(id: JobId, by = 1) {
    const j = bump(this.save, id, by);
    this.dirty = true;
    if (!j) return;
    this.earn(j.rm);
    this.sound.play('win');
    const left = jobsOf(this.save).length - this.save.day.paid.length;
    this.hud.toast(`Job done: ${j.title}`, `${rm(j.rm)} earned. ${left ? `${left} more today.` : 'That is all for today, syabas!'}`, 'good', 3800);
  }
  private broke() {
    this.sound.play('deny');
    this.hud.toast('Not enough RM', 'Coins, photos and medals all pay.', 'bad');
  }
  flushSave() {
    this.dirty = false;
    return store(this.save);
  }
  private setWay(w: Way | null) {
    this.way = w;
    // The tower jump borrows the beam for its landing spot
    if (!this.act) this.beam(w ? [w.x, w.z] : null);
  }
  private beam(p: [number, number] | null) {
    const b = this.world.beam;
    b.visible = !!p;
    if (p) b.position.set(p[0], 0, p[1]);
  }

  /* -------------------------------------------------------------- Screens */
  private begin() {
    this.sound.unlock();
    this.sound.play('go');
    this.titleEl.hidden = true;
    this.hud.show(true);
    this.state = 'play';
    this.player.emote = null;
    this.player.place(START_POS.x, START_POS.z, START_POS.heading);
    this.yaw = START_POS.heading;
    this.pitch = 0.02;
    this.sinceDrag = 0;
    this.fov = 60;
    this.hud.setPad('walk');
    const bonus = openDay(this.save);
    if (bonus) this.earn(bonus);
    this.paintHud();
    if (this.input.touch) holdWide();
    this.brief = 0.8;
    if (!this.save.seenHelp) {
      this.save.seenHelp = true;
      this.flushSave();
      this.showHelp(() => bonus && this.hud.toast('Selamat datang ke KL!', `Daily bonus: ${rm(bonus)}`, 'good', 3600));
    } else if (bonus) {
      this.flushSave();
      this.menu.show({ title: 'Selamat kembali!', tint: '#0b7a4b', body: dailyBody(this.save), foot: `<button class="btn go" data-do="close">Take RM ${bonus}, jom!</button>` });
    }
  }
  private showHelp(then: () => void = () => {}) {
    this.menu.show({ title: 'How to play', tint: '#0b7a4b', body: helpBody(this.input.touch), foot: '<button class="btn go" data-do="close">Faham!</button>', onClose: then });
  }
  private showPause() {
    if (this.state === 'photo') this.exitPhoto();
    if (this.state === 'ride') return;
    const act = this.run ? 'Car Free Morning' : this.jam ? 'Skate Jam' : this.race ? 'the race' : this.act ? ACTS[this.act.kind].title : null;
    this.input.reset();
    this.sound.play('ui');
    this.menu.show({
      title: 'Rehat sekejap', tint: '#2b4f9a', body: pauseBody(this.save, act), foot: '<button class="btn go" data-do="close">Sambung main</button>',
      onClick: (d) => {
        if (d.do === 'map') this.showMap();
        else if (d.do === 'goals') this.showGoals();
        else if (d.do === 'acts') this.menu.show({ title: 'Activities', tint: '#7048e8', body: actsBody(this.save), onClick: (q) => q.id && this.guide(q.id) });
        else if (d.do === 'jobs') this.menu.show({ title: "Today's jobs", tint: '#a35a0c', body: jobsBody(this.save) });
        else if (d.do === 'full') document.fullscreenElement ? void document.exitFullscreen() : void goWide();
        else if (d.do === 'album') this.showAlbum();
        else if (d.do === 'wear') this.showWear('top', false, 'Wardrobe');
        else if (d.do === 'settings') this.showSettings();
        else if (d.do === 'help') this.showHelp();
        else if (d.do === 'quit') this.quitActivity();
      },
    });
  }
  private quitActivity() {
    this.menu.hide();
    this.run = this.jam = null;
    this.beam(null);
    this.hud.count('');
    if (this.race) this.leaveKart(true);
    if (this.act) this.leaveAct();
  }
  private guide(id: string) {
    const s = SPOTS.find((q) => q.id === id)!;
    this.setWay({ x: s.x, z: s.z, name: s.name });
    this.menu.hide();
  }
  private showGoals() {
    this.menu.show({ title: 'Missions', tint: '#0b7a4b', body: goalsBody(this.save), onClick: (d) => d.id && this.lead(GOALS.find((g) => g.id === d.id)!) });
  }
  private showAlbum() {
    this.menu.show({
      title: 'Photo album', tint: '#1667a8', body: albumBody(this.save),
      onClick: (d) => {
        if (d.do === 'view') this.showPhoto(d.id!);
        else this.findPhoto(d.id!);
      },
    });
  }
  private findPhoto(id: string) {
    const l = LANDMARKS.find((q) => q.id === id)!, [x, , z] = l.focus[0], b = BLOCKS.find((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)!;
    // Aim for the pavement nearest the landmark rather than its walls.
    const px = this.player.pos;
    const ex = clamp(px.x, b.x0 + 9.5, b.x1 - 9.5), ez = clamp(px.z, b.z0 + 9.5, b.z1 - 9.5);
    const inside = ex > b.x0 + 10 && ex < b.x1 - 10 && ez > b.z0 + 10 && ez < b.z1 - 10;
    this.setWay({ x: ex, z: inside ? b.z1 - 9.5 : ez, name: l.name });
    this.menu.hide();
  }
  private showPhoto(id: string) {
    const l = LANDMARKS.find((q) => q.id === id)!;
    this.menu.show({
      title: l.name, tint: '#1667a8', body: viewBody(this.save, id), foot: '<button class="btn ghost" data-do="save">Save picture</button><button class="btn go" data-do="back">Back to album</button>',
      onClick: (d) => {
        if (d.do === 'back') return this.showAlbum();
        const a = document.createElement('a');
        a.href = this.save.photos[id];
        a.download = `budak-bandar-${id}.jpg`;
        a.click();
      },
    });
  }
  private showFood(s: Spot) {
    const menu = MENUS[s.id];
    this.menu.show({
      title: s.name, tint: '#b8560c', body: foodBody(menu, this.save),
      onClick: (d) => {
        const f = menu[Number(d.i)];
        if (this.save.rm < f.price) return this.broke();
        this.earn(-f.price);
        this.save.energy = Math.min(100, this.save.energy + f.energy);
        this.boost = Math.max(this.boost, f.boost);
        this.menu.hide();
        this.player.emote = 'eat';
        this.player.speed = 0;
        this.sound.play('eat');
        this.hud.toast(`${f.name}, sedap!`, f.boost ? `Speed boost for ${f.boost} seconds.` : `Energy +${f.energy}.`, 'good');
        this.goal('eat');
        this.job('eat');
      },
    });
  }
  private showWear(slot: Slot, shop: boolean, title: string) {
    this.menu.show({
      title, tint: '#a3245a', body: wearBody(this.save, slot, shop, slot === 'top' && this.save.batik ? picture(this.save.batik, 160) : ''),
      onClick: (d) => {
        const s = this.save;
        if (d.do === 'tab') return this.showWear(d.slot as Slot, shop, title);
        const it = find(slot, d.id!);
        if (d.do === 'buy') {
          if (s.rm < it.price) return this.broke();
          this.earn(-it.price);
          s.owned.push(`${slot}:${it.id}`);
          this.sound.play('buy');
          this.goal('fit');
        }
        if (owns(s, slot, it.id) || CATALOG[slot][0].id === it.id) s.wear[slot] = it.id;
        this.player.dress(s.wear);
        this.flushSave();
        this.showWear(slot, shop, title);
      },
    });
  }
  private showRail(from: string) {
    this.menu.show({ title: `Stesen ${STATIONS.find((s) => s.id === from)!.name}`, tint: SPOT_COLORS.rail, body: `<p>Any stop, ${rm(FARE)}.</p>` + railBody(from, this.save), onClick: (d) => (this.menu.hide(), this.startRide(from, d.id!)) });
  }
  private showMap() {
    this.input.reset();
    this.menu.show({ title: 'Kuala Lumpur', tint: '#0b7a4b', cls: 'mapboard', body: placesBody(), onClick: (d) => d.spot && this.guide(d.spot) });
    const c = this.menu.el.querySelector<HTMLCanvasElement>('#big')!, p = this.player;
    const draw = () => bigMap(this.hud.base, c, { x: p.pos.x, z: p.pos.z, a: p.heading }, this.way, this.save.photos);
    draw();
    c.addEventListener('click', (e) => {
      const x = (e.offsetX / c.clientWidth) * MW - MW / 2, z = (e.offsetY / c.clientHeight) * MH - MH / 2;
      const near = SPOTS.map((s) => ({ s, d: Math.hypot(s.x - x, s.z - z) })).sort((a, b) => a.d - b.d)[0];
      const w = near.d < 26 ? { x: near.s.x, z: near.s.z, name: near.s.name } : { x: clamp(x, -418, 418), z: clamp(z, -358, 358), name: placeName(x, z) };
      this.setWay(w);
      this.sound.play('check');
      draw();
    });
  }
  private showSettings() {
    const s = this.save;
    this.menu.show({
      title: 'Settings', tint: '#2b4f9a', body: settingsBody(s),
      onClick: (d) => {
        if (d.do === 'wipe')
          return this.menu.show({
            title: 'Erase progress?', tint: '#b71f28', body: '<p>Your money, outfits, photos and medals on this device will be gone for good.</p>', foot: '<button class="btn ghost" data-do="no">Keep playing</button><button class="btn danger" data-do="yes">Erase everything</button>',
            onClick: (e) => {
              if (e.do === 'no') return this.showSettings();
              wipe();
              this.save = fresh();
              store(this.save);
              location.reload();
            },
          });
        if (d.k === 'music') s.music = d.v === 'true';
        if (d.k === 'sfx') s.sfx = d.v === 'true';
        if (d.k === 'look') s.look = Number(d.v);
        if (d.k === 'quality') {
          s.quality = d.v as SaveData['quality'];
          this.quality = this.pickQuality();
          this.world.setShadow(this.quality);
          this.resize();
        }
        this.sound.music = s.music;
        this.sound.sfx = s.sfx;
        this.sound.apply();
        this.flushSave();
        this.showSettings();
      },
    });
  }

  /** Read-only snapshot plus a few shortcuts for automated checks. */
  debug() {
    const p = this.player, i = this.renderer.info;
    return {
      state: this.state, mode: p.mode, pos: p.pos.toArray().map((n) => +n.toFixed(2)), heading: +(p.heading % TAU).toFixed(2), speed: +p.speed.toFixed(2), grounded: p.grounded, grind: !!p.grind, bail: p.bailT > 0,
      rm: this.save.rm, energy: +this.save.energy.toFixed(1), done: this.save.done, photos: Object.keys(this.save.photos), clock: this.world.sky.label, menu: this.menu.open ? this.menu.el.dataset.title : null,
      act: this.act && { kind: this.act.kind, hold: +this.act.run.hold.toFixed(2), done: this.act.run.done },
      run: this.run && { ...this.run }, jam: this.jam && { ...this.jam }, race: this.race && { phase: this.race.phase, lap: this.race.lap, place: this.race.place, v: +this.race.me.v.toFixed(1), prog: this.race.karts.map((k) => Math.round(k.prog)) },
      gpu: { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures }, pixels: this.pixels, quality: this.quality.name,
    };
  }
}
