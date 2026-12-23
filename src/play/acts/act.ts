import { brolly } from '../../world/brolly';
import * as THREE from 'three';
import type { Sound } from '../../core/audio';
import type { Input } from '../../core/input';
import type { SaveData } from '../../core/save';
import { clamp, damp, Rng } from '../../core/util';
import { point, view } from '../../core/screen';
import type { Hud } from '../../ui/hud';
import type { Pictures } from '../../ui/pictures';
import { glossGeo, pieces } from '../../world/solid';
import type { World } from '../../world/world';
import { Humanoid } from '../humanoid';
import type { Player } from '../player';

/** What an activity gets to play with. */
export interface Kit {
  scene: THREE.Scene;
  cam: THREE.PerspectiveCamera;
  world: World;
  sound: Sound;
  input: Input;
  hud: Hud;
  player: Player;
  save: SaveData;
  pics: Pictures;
}
export interface Score {
  /** 0 none, 1 bronze, 2 silver, 3 gold. */
  medal: number;
  /** Number kept as the personal best. */
  best: number | null;
  /** Headline on the results board. */
  big: string;
  note: string;
  /** Part-time jobs: what the boss pays, and what the customers add. */
  wage?: number;
  tips?: number;
}

const v = new THREE.Vector3();
/** One activity out in the city. It owns the camera, the boy's pose and its own props until it calls `finish`. */
export abstract class Act {
  readonly root = new THREE.Group();
  /** Where the crowd, traffic and shadows gather. */
  readonly focus = new THREE.Vector3();
  /** Countdown before play starts; the game runs it down. */
  hold = 3.4;
  /** Continuous rushing sound, 0 to 1: wind, water or tea. */
  hiss = 0;
  /** Where he stands afterwards, if not at the sign he came from. */
  exit: [x: number, z: number, heading: number] | null = null;
  /** Silences the city's own music. */
  quiet = false;
  /** Under a roof: no rain, no street noise. */
  indoors = false;
  done = false;
  t = 0;
  finish: (s: Score) => void = () => {};
  protected look = new THREE.Vector3();
  private fresh = true;

  constructor(protected k: Kit) {
    k.scene.add(this.root);
    k.player.setMode('walk');
  }
  /** Called every frame. `live` is false during the countdown and after the finish. */
  abstract step(dt: number, live: boolean): void;
  /** Cells for the score panel. */
  abstract panel(): string;
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Points)) return;
      if (!o.userData.shared) (o.geometry as THREE.BufferGeometry).dispose();
      if (o.userData.own) (o.material as THREE.Material).dispose();
    });
    this.k.world.crowd.dismiss();
  }
  protected end(s: Score) {
    if (this.done) return;
    this.done = true;
    this.finish(s);
  }
  /** Ease the camera toward a spot; the first call jumps straight there. */
  protected shoot(dt: number, x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number, ease = 5) {
    const c = this.k.cam, q = this.fresh ? 1 : 1 - Math.exp(-ease * dt);
    c.position.lerp(v.set(x, y, z), q);
    this.look.lerp(v.set(tx, ty, tz), q);
    c.lookAt(this.look);
    const f = this.fresh ? fov : damp(c.fov, fov, ease, dt);
    this.fresh = false;
    if (Math.abs(c.fov - f) > 0.02) (c.fov = f), c.updateProjectionMatrix();
  }
}
const made = new Map<string, THREE.BufferGeometry>();
/** A sculpted prop. Its shape is kept for next time. */
export function gear(k: Kit, name: string, paint = 0xffffff) {
  const key = name + paint, g = made.get(key) ?? made.set(key, glossGeo(name === 'payung' ? brolly(false, paint) : pieces(name, { paint }))).get(key)!, m = new THREE.Mesh(g, k.world.mats.gloss);
  m.castShadow = m.receiveShadow = true;
  m.userData.shared = true;
  return m;
}
/** Soft round shadow for things in the air. */
export function blob(k: Kit, r: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, map: k.world.mats.pool.map, transparent: true, opacity: 0.5, depthWrite: false }));
  m.userData.own = true;
  return m;
}
export const cell = (l: string, val: string, c = '') => `<div class="${c}"><small>${l}</small><b>${val}</b></div>`;
export const gauge = (l: string, u: number, full = false) => `<div><small>${l}</small><div class="bar ${full ? 'full' : ''}"><i style="width:${Math.round(Math.max(0, Math.min(1, u)) * 100)}%"></i></div></div>`;
export const medalFor = (n: number, marks: readonly number[]) => marks.filter((m) => n >= m).length;
/** Brushed steel that picks up the sky. */
export const steel = (env: THREE.Texture | null, color = 0xd3dae0, roughness = 0.24) => new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness, envMap: env, envMapIntensity: 1.25 });

const p3 = new THREE.Vector3();
/** An activity played with buttons on the screen and taps on the scene. */
export abstract class Desk extends Act {
  protected el = document.createElement('div');
  protected rng = new Rng(Date.now() & 0xffffff);
  /** Button being held down right now. */
  protected down: string | null = null;
  private off: (() => void)[] = [];
  private out = 0;
  private cast: Humanoid[] = [];
  constructor(k: Kit, cls: string, pads: Parameters<Hud['setAct']>[0] = {}) {
    super(k);
    this.el.className = 'desk ' + cls;
    k.hud.setAct(pads);
    k.hud.act(this.el);
    this.el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]');
      if (b) {
        this.down = b.dataset.k!;
        b.classList.remove('hit');
        void b.offsetWidth;
        b.classList.add('hit');
        if (this.hold <= 0 && !this.done) this.tap(b.dataset.k!);
      } else if (this.hold <= 0 && !this.done) {
        const q = point(e);
        this.poke(q.x, q.y);
      }
    });
    const up = () => (this.down = null), on = (type: string, f: (e: never) => void) => (addEventListener(type, f as EventListener), this.off.push(() => removeEventListener(type, f as EventListener)));
    on('pointerup', up);
    on('pointercancel', up);
    // Number keys stand in for the buttons, left to right
    on('keydown', (e: KeyboardEvent) => {
      const n = Number(e.key) - 1, b = n >= 0 && !e.repeat ? this.el.querySelectorAll<HTMLElement>('.dk [data-k]')[n] : null;
      if (!b || !k.input.enabled || this.hold > 0 || this.done) return;
      this.down = b.dataset.k!;
      this.tap(this.down);
    });
    on('keyup', up);
  }
  /** A button on the overlay. */
  protected tap(_k: string) {}
  /** A tap on the scene, in game pixels. */
  protected poke(_x: number, _y: number) {}
  /** Where a point in the world shows on the screen. */
  protected at(x: number, y: number, z: number) {
    p3.set(x, y, z).project(this.k.cam);
    return { x: (p3.x * 0.5 + 0.5) * view.w, y: (0.5 - p3.y * 0.5) * view.h, front: p3.z < 1 };
  }
  /** Pins an overlay element to a point in the world. */
  protected pin(e: HTMLElement, x: number, y: number, z: number) {
    const q = this.at(x, y, z);
    e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  protected shout(a: string, b: string, c: 'bank' | 'fail' | 'live', sec = 1.1) {
    this.k.hud.combo(a, b, c);
    this.out = sec;
  }
  protected own<T extends THREE.Object3D>(o: T): T {
    o.traverse((q) => {
      q.userData.own = true;
      if (q instanceof THREE.Mesh) q.castShadow = q.receiveShadow = true;
    });
    this.root.add(o);
    return o;
  }
  protected mat(color: number, roughness = 0.6, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: this.k.world.mats.gloss.envMap, ...more });
  }
  protected box(w: number, h: number, d: number, color: number | THREE.Material, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? this.mat(color) : color);
    m.position.set(x, y + h / 2, z);
    return this.own(m);
  }
  /** Somebody with a role to play. */
  protected person(x: number, y: number, z: number, a: number, i = this.rng.int(0, 99)) {
    const tops = ['tee', 'hoodie', 'batik', 'melayu', 'sekolah', 'harimau'], low = ['jeans', 'shorts', 'cargo', 'jeans'], head = ['none', 'none', 'bucket', 'none', 'snapback', 'songkok'], skin = [0x8d5a3a, 0xa9744f, 0xc68c5f, 0xe0ac7e, 0x6f4429, 0xd9a273];
    const h = new Humanoid({ top: tops[i % 6], low: low[(i * 3) % 4], head: head[(i * 5 + 1) % 6], shoe: ['putih', 'kasut', 'jogging'][i % 3], board: 'maple', bike: 'sewa', kart: 'red' }, skin[(i * 7) % 6], false, false);
    h.root.position.set(x, y, z);
    h.root.rotation.y = a;
    this.root.add(h.root);
    this.cast.push(h);
    return h;
  }
  /** Runs down the last shout. Call it every frame. */
  protected tidy(dt: number) {
    if (this.out > 0 && (this.out -= dt) <= 0) this.k.hud.combo('', '', 'off');
  }
  dispose() {
    for (const f of this.off) f();
    for (const h of this.cast) h.dispose();
    this.k.hud.act(null);
    this.k.hud.setAct(null);
    this.k.hud.combo('', '', 'off');
    super.dispose();
  }
}
/** Room for `n` buttons along the bottom: picture or colour, and a name. */
export const keys = (list: { k: string; name: string; img?: string; c?: string }[]) => `<div class="dk">${list.map((b) => `<button data-k="${b.k}">${b.img ? `<img src="${b.img}" alt=""/>` : `<i style="background:${b.c}"></i>`}<b>${b.name}</b></button>`).join('')}</div>`;
export const pct = (u: number) => `${Math.round(clamp(u, 0, 1) * 100)}%`;
