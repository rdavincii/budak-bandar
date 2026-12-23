import * as THREE from 'three';
import type { Game } from '../game';
import { clamp, damp, smooth } from '../core/util';
import { nearRoad, node, route, total } from '../world/route';
import { gear } from './acts/act';
import { has } from './growth';
import type { SaveData } from '../core/save';

export type Ride = 'app' | 'taxi';
export const fares = (s: SaveData, x: number, z: number, tx: number, tz: number) => {
  const far = total(route([x, z], [tx, tz])), k = has(s, 'cab') ? 0.5 : 1, r = (n: number) => Math.round(n * k * 2) / 2;
  return { far, app: r(2.5 + far * 0.0065), taxi: r(1.5 + far * 0.0045) };
};
const TALK = [
  'Last time this whole road was rubber trees, you know. My father tapped here.',
  'KL means muddy confluence. Two rivers meet, very muddy, that is how the city started.',
  'You see the old railway station? Looks like a palace. The British built it in 1910.',
  'Thirty years I drive. Rain at four o\'clock, jam at five. Never wrong.',
  'Eat durian first, taxi later. In my car, cannot!',
  'The towers? I drove the workers there every morning. Now I bring tourists to see.',
  'Batu Caves got 272 steps. I climbed once. Once is enough.',
  'Young people order by phone. I also got phone, but I use for karaoke.',
  'Best nasi lemak is where the lorry drivers stop. Remember that.',
];
const FROM = 38, IN = 2.5, GO = 2.4, TO = 62, STOP = 3.1;
interface Kerb { x: number; z: number; dx: number; dz: number; px: number; pz: number }
/** Order a car, watch it come, and get out at the other end. */
export class Cab {
  phase: 'come' | 'go' | 'arrive' | 'leave' | 'gone' = 'come';
  private t = 0;
  private car: THREE.Object3D;
  private a: Kerb;
  private b: Kerb;
  private busy = false;
  private eye = new THREE.Vector3();
  private look = new THREE.Vector3();
  private spun: { wheel: number } = { wheel: 0 };
  constructor(private g: Game, readonly kind: Ride, readonly to: { x: number; z: number; name: string }) {
    const p = g.player;
    this.car = gear(g.kit, kind === 'taxi' ? 'taxi' : 'car', kind === 'taxi' ? 0xc81e2b : 0xf5f6f7);
    this.car.visible = false;
    g.scene.add(this.car);
    this.a = this.kerb(p.pos.x, p.pos.z);
    this.b = this.kerb(to.x, to.z);
    g.world.traffic.clear(this.a.x, this.a.z, 46);
    p.place(this.a.px, this.a.pz, Math.atan2(this.a.x - this.a.px, this.a.z - this.a.pz));
    p.emote = 'lambai';
    g.sound.play('ui');
    this.eyeAt(this.a, true);
  }
  /** The roadside nearest a place, and the lane that passes it on the left. */
  private kerb(x: number, z: number): Kerb {
    const e = nearRoad(x, z), A = node(e.a), B = node(e.b), L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, u = clamp((x - A[0]) * ux + (z - A[1]) * uz, 24, L - 24), cx = A[0] + ux * u, cz = A[1] + uz * u;
    // Left of heading (dx, dz) is (dz, -dx)
    const side = (x - cx) * uz - (z - cz) * ux >= 0 ? 1 : -1, dx = ux * side, dz = uz * side, lx = dz, lz = -dx, col = this.g.world.col;
    let px = cx + lx * 8.9, pz = cz + lz * 8.9;
    for (let i = 0; i < 14 && col.inside(px, 1, pz, 0.7); i++) (px += dx * 1.4), (pz += dz * 1.4);
    // Step out right beside the place when the kerb is close to it
    if (Math.hypot(x - px, z - pz) < 7 && !col.inside(x, 1, z, 0.6)) (px = x), (pz = z);
    return { x: cx + lx * 4.4, z: cz + lz * 4.4, dx, dz, px, pz };
  }
  private set(k: Kerb, s: number, v: number, dt: number) {
    this.car.visible = true;
    this.car.position.set(k.x + k.dx * s, 0, k.z + k.dz * s);
    this.car.rotation.y = Math.atan2(k.dx, k.dz);
    this.spun.wheel += v * dt;
    // Nose dips under braking, squats when pulling away
    this.car.rotation.x = 0;
  }
  private eyeAt(k: Kerb, snap: boolean, dt = 0) {
    // From the pavement a little ahead of the stop, looking back along the road
    const ox = k.dz, oz = -k.dx, c = this.g.camera;
    this.eye.set(k.x + k.dx * 8.5 + ox * 4.6, 2.3, k.z + k.dz * 8.5 + oz * 4.6);
    if (this.g.world.col.inside(this.eye.x, this.eye.y, this.eye.z, 0.4)) this.eye.set(k.x + k.dx * 9 + ox * 1.5, 2.5, k.z + k.dz * 9 + oz * 1.5);
    const f = this.car.visible ? this.car.position : this.eye.clone().set(k.px, 0, k.pz), tx = (f.x + k.px) / 2, tz = (f.z + k.pz) / 2;
    if (snap) c.position.copy(this.eye), this.look.set(tx, 1, tz);
    else c.position.lerp(this.eye, 1 - Math.exp(-3 * dt)), (this.look.x = damp(this.look.x, tx, 5, dt)), (this.look.z = damp(this.look.z, tz, 5, dt)), (this.look.y = 1);
    c.lookAt(this.look);
    const fov = 52;
    if (Math.abs(c.fov - fov) > 0.02) (c.fov = fov), c.updateProjectionMatrix();
  }
  step(dt: number) {
    const g = this.g, p = g.player;
    this.t += dt;
    if (this.phase === 'come') {
      const u = clamp(this.t / IN, 0, 1), s = -FROM * (1 - u) ** 2.1;
      this.set(this.a, s - 1.2, (FROM / IN) * 2 * (1 - u), dt);
      this.eyeAt(this.a, false, dt);
      if (this.t > IN + 0.45) {
        p.group.visible = false;
        p.emote = null;
        g.sound.play('door');
        this.next('go');
        if (this.kind === 'taxi') g.hud.say(g.faces.uncle, 'Uncle Teksi', TALK[Math.floor(Math.random() * TALK.length)]);
      }
    } else if (this.phase === 'go') {
      const s = 1.6 * this.t * this.t * 1.6;
      this.set(this.a, s - 1.2, 5 * this.t, dt);
      p.pos.set(this.car.position.x, 0, this.car.position.z);
      const c = g.camera;
      this.look.set(this.car.position.x, 1.1, this.car.position.z);
      c.position.y = damp(c.position.y, 3.4, 2, dt);
      c.lookAt(this.look);
      if (this.t > GO) this.cut();
    } else if (this.phase === 'arrive') {
      const u = clamp(this.t / STOP, 0, 1), s = -TO * (1 - u) ** 2;
      this.set(this.b, s - 1.2, (TO / STOP) * 2 * (1 - u), dt);
      p.pos.set(this.car.position.x, 0, this.car.position.z);
      this.eyeAt(this.b, false, dt);
      if (this.t > STOP + 0.4) this.out();
    } else if (this.phase === 'leave') {
      this.set(this.b, 3 * this.t * this.t - 1.2, 6 * this.t, dt);
      if (this.t > 2.6) this.next('gone');
    }
  }
  /** After he is out, the car drives itself away while the player already has the controls. */
  get driving() {
    return this.phase === 'come' || this.phase === 'go' || this.phase === 'arrive';
  }
  private next(p: Cab['phase']) {
    this.phase = p;
    this.t = 0;
    if (p === 'gone') this.car.removeFromParent();
  }
  private cut() {
    if (this.busy) return;
    this.busy = true;
    this.g.fade(() => {
      if (this.phase !== 'go') return;
      this.g.world.traffic.clear(this.b.x, this.b.z, 80);
      this.next('arrive');
      this.set(this.b, -TO, 0, 0);
      this.eyeAt(this.b, true);
    });
  }
  /** Straight to the other end. */
  skip() {
    if (!this.driving || this.phase === 'arrive') return void (this.phase === 'arrive' && (this.t = Math.max(this.t, STOP)));
    if (this.busy) return;
    this.phase = 'go';
    this.cut();
  }
  private out() {
    const g = this.g, p = g.player, b = this.b, h = Math.atan2(this.to.x - b.px, this.to.z - b.pz), far = Math.hypot(this.to.x - b.px, this.to.z - b.pz) > 1.5;
    this.next('leave');
    g.sound.play('door');
    p.place(b.px, b.pz, far ? h : Math.atan2(b.px - b.x, b.pz - b.z));
    p.group.visible = true;
    g.arrived(this, p.heading);
  }
  dispose() {
    this.phase = 'gone';
    this.car.removeFromParent();
  }
}
export const easeStop = smooth;
