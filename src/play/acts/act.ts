import * as THREE from 'three';
import type { Sound } from '../../core/audio';
import type { Input } from '../../core/input';
import type { SaveData } from '../../core/save';
import { damp } from '../../core/util';
import type { Hud } from '../../ui/hud';
import { glossGeo, pieces } from '../../world/solid';
import type { World } from '../../world/world';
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
}
export interface Score {
  /** 0 none, 1 bronze, 2 silver, 3 gold. */
  medal: number;
  /** Number kept as the personal best. */
  best: number | null;
  /** Headline on the results board. */
  big: string;
  note: string;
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
  const key = name + paint, g = made.get(key) ?? made.set(key, glossGeo(pieces(name, { paint }))).get(key)!, m = new THREE.Mesh(g, k.world.mats.gloss);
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
