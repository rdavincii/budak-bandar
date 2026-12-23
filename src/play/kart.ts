import * as THREE from 'three';
import { approach, clamp, damp, dampAngle, Rng, wrap } from '../core/util';
import { Track, TRACK_HALF, N_TRACK } from '../world/track';
import { Humanoid } from './humanoid';
import { kartGeo } from './rides';
import { find, type Wear } from './items';

export const LAPS = 3;
const NAMES = ['Ah Meng', 'Kumar', 'Aisyah', 'Farid', 'Mei Ling'];
const PAINT: [number, number][] = [[0x1c6dd0, 0xffffff], [0x2a9d8f, 0xffc61a], [0xd6336c, 0xffffff], [0xff7f11, 0x14181f], [0x7209b7, 0x7df9ff]];
const WEAR: Partial<Wear>[] = [{ top: 'hoodie', head: 'snapback' }, { top: 'harimau', head: 'helmet' }, { top: 'rider', head: 'helmet' }, { top: 'batik', head: 'bucket' }, { top: 'sekolah', head: 'phones' }];

export interface Kart {
  name: string;
  me: boolean;
  x: number;
  z: number;
  /** Travel direction; `slip` is the extra visual angle while drifting. */
  a: number;
  slip: number;
  v: number;
  off: number;
  offT: number;
  idx: number;
  prog: number;
  skill: number;
  boost: number;
  charge: number;
  drift: number;
  finish: number;
  spin: number;
  g: THREE.Group;
  man: Humanoid;
}

export class KartRace {
  readonly karts: Kart[] = [];
  phase: 'grid' | 'race' | 'done' = 'grid';
  count = 3.6;
  time = 0;
  lapStart = 0;
  bestLap = Infinity;
  private rng = new Rng((Date.now() & 0xffff) + 1);
  private lastBeep = 4;
  onSfx: (n: 'beep' | 'go' | 'bump' | 'boost' | 'check' | 'win') => void = () => {};
  onLap: (lap: number, t: number) => void = () => {};
  onFinish: (place: number) => void = () => {};

  constructor(private scene: THREE.Scene, private track: Track, private mat: THREE.Material, wear: Wear) {
    for (let n = 0; n < 6; n++) {
      const me = n === 0, row = [3, 0, 1, 2, 4, 5][n]; // the player starts fourth
      const col = me ? find('kart', wear.kart) : { col: PAINT[n - 1][0], alt: PAINT[n - 1][1] };
      const g = new THREE.Group(), m = new THREE.Mesh(kartGeo(col.col, col.alt), mat);
      m.castShadow = true;
      const man = new Humanoid(me ? { ...wear, head: wear.head === 'none' ? 'helmet' : wear.head } : { ...wear, top: 'tee', head: 'helmet', low: 'jeans', ...WEAR[n - 1] }, me ? undefined : [0xe0ac7e, 0x6f4429, 0xc68c5f, 0xa9744f, 0xe6b98f][n - 1], !me);
      man.snap('kart');
      man.root.scale.setScalar(0.92);
      g.add(m, man.root);
      scene.add(g);
      const i = track.start - 5 - row * 4, off = row % 2 ? -2.2 : 2.2, [x, z] = track.at(i, off);
      const j = (i + N_TRACK) % N_TRACK;
      this.karts.push({ name: me ? 'Kamu' : NAMES[n - 1], me, x, z, a: Math.atan2(track.tx[j], track.tz[j]), slip: 0, v: 0, off, offT: off, idx: j, prog: -5 - row * 4, skill: me ? 1 : [1.0, 0.985, 0.965, 0.945, 0.93][n - 1], boost: 0, charge: 0, drift: 0, finish: 0, spin: 0, g, man });
    }
    this.draw(0.1, 0, 0);
  }
  get me() {
    return this.karts[0];
  }
  get lap() {
    return clamp(Math.floor(this.me.prog / N_TRACK) + 1, 1, LAPS);
  }
  order() {
    return [...this.karts].sort((a, b) => (a.finish && b.finish ? a.finish - b.finish : a.finish ? -1 : b.finish ? 1 : b.prog - a.prog));
  }
  get place() {
    return this.order().indexOf(this.me) + 1;
  }

  update(dt: number, steer: number, brake: boolean, drift: boolean, t: number) {
    if (this.phase === 'grid') {
      this.count -= dt;
      const c = Math.ceil(this.count - 0.6);
      if (c !== this.lastBeep && c > 0 && c <= 3) this.onSfx('beep');
      this.lastBeep = c;
      if (this.count <= 0.6) {
        this.phase = 'race';
        this.onSfx('go');
      }
      this.draw(dt, t, steer);
      return;
    }
    this.count = Math.max(0, this.count - dt);
    this.time += dt;
    const n = Math.max(1, Math.ceil(dt / 0.017));
    for (let i = 0; i < n; i++) {
      this.drive(dt / n, steer, brake, drift);
      for (const k of this.karts) if (!k.me) this.rival(k, dt / n);
      this.bump();
    }
    this.draw(dt, t, steer);
  }

  private advance(k: Kart) {
    const i = this.track.nearest(k.x, k.z, k.idx);
    let d = i - k.idx;
    if (d > N_TRACK / 2) d -= N_TRACK;
    if (d < -N_TRACK / 2) d += N_TRACK;
    const before = Math.floor(k.prog / N_TRACK);
    k.idx = i;
    k.prog += d;
    const after = Math.floor(k.prog / N_TRACK);
    if (after > before && after >= 1) {
      if (k.me && !k.finish) {
        const lt = this.time - this.lapStart;
        this.lapStart = this.time;
        this.bestLap = Math.min(this.bestLap, lt);
        this.onLap(after + 1, lt);
        if (after < LAPS) this.onSfx('check');
      }
      if (after >= LAPS && !k.finish) {
        k.finish = this.time;
        if (k.me) {
          this.phase = 'done';
          this.onSfx('win');
          this.onFinish(this.place);
        }
      }
    }
  }

  private drive(dt: number, steer: number, brake: boolean, drift: boolean) {
    const k = this.me, T = this.track, done = this.phase === 'done';
    if (done) return this.rival(k, dt);
    const top = k.boost > 0 ? 23.5 : 17.4;
    k.boost = Math.max(0, k.boost - dt);
    if (brake) k.v = approach(k.v, 0, 17 * dt);
    else k.v = k.v < top ? Math.min(top, k.v + (k.boost > 0 ? 22 : 9 * (1.12 - k.v / 17.4) + 0.7) * dt) : approach(k.v, top, 7 * dt);
    if (drift && k.v > 7 && !brake) {
      if (!k.drift && Math.abs(steer) > 0.25) k.drift = Math.sign(steer);
      if (k.drift) k.charge += dt * (0.55 + Math.abs(steer) * 0.6);
    } else if (k.drift) {
      if (k.charge > 0.75) {
        k.boost = k.charge > 1.7 ? 1.5 : 0.8;
        this.onSfx('boost');
      }
      k.drift = k.charge = 0;
    }
    const grip = clamp(k.v / 5, 0, 1) * (2.35 - (k.v / 17.4) * 0.85);
    const s = k.drift ? clamp(steer * 0.75 + k.drift * 0.55, -1.25, 1.25) : steer;
    k.a -= s * grip * (k.drift ? 1.18 : 1) * dt;
    if (Math.abs(steer) > 0.7 && !k.drift) k.v = Math.max(9, k.v - 2.2 * dt);
    k.slip = damp(k.slip, k.drift ? -k.drift * 0.5 : -steer * 0.1, 8, dt);
    k.x += Math.sin(k.a) * k.v * dt;
    k.z += Math.cos(k.a) * k.v * dt;
    this.advance(k);
    // Tyre walls
    const i = k.idx, lx = T.tz[i], lz = -T.tx[i], off = (k.x - T.x[i]) * lx + (k.z - T.z[i]) * lz, lim = TRACK_HALF + 0.35;
    k.off = off;
    if (Math.abs(off) > lim) {
      const over = off - Math.sign(off) * lim;
      k.x -= lx * over;
      k.z -= lz * over;
      const ta = Math.atan2(T.tx[i], T.tz[i]), d = wrap(ta - k.a), hit = Math.abs(Math.sin(d)) * k.v;
      k.a = dampAngle(k.a, Math.abs(d) < Math.PI / 2 ? ta : ta + Math.PI, 12, dt);
      if (hit > 3) {
        k.v *= 0.72;
        k.drift = k.charge = 0;
        this.onSfx('bump');
      } else k.v = Math.max(6, k.v - 6 * dt);
    }
  }

  private rival(k: Kart, dt: number) {
    const T = this.track, N = N_TRACK;
    let bend = 0;
    for (let q = 2; q < 16; q += 3) bend = Math.max(bend, T.curve[(k.idx + q) % N]);
    const gap = (this.me.prog - k.prog) / N;
    const band = k.me ? 1 : 1 + clamp(gap * 0.5, -0.09, 0.08);
    const want = (k.finish ? 9 : clamp(18 - bend * 5.5, 13, 17.4)) * k.skill * band;
    k.v = approach(k.v, want, (k.v < want ? 6.6 : 12) * dt);
    if (this.rng.chance(dt * 0.35)) k.offT = this.rng.range(-3, 3);
    for (const o of this.karts) {
      if (o === k) continue;
      let ahead = o.prog - k.prog;
      if (ahead > 0 && ahead < 5 && Math.abs(o.off - k.off) < 1.6) {
        k.offT = clamp(o.off + (o.off > 0 ? -2.6 : 2.6), -3.8, 3.8);
        ahead = 0;
      }
    }
    k.off = approach(k.off, k.offT, 2.3 * dt);
    // Walk along the centre line, then sit at the lateral offset.
    const f = ((k.prog % N) + N) % N;
    const step = (k.v * dt * N) / T.length;
    const old = Math.floor(k.prog / N);
    k.prog += step;
    const p = (f + step + T.start) % N;
    const i = Math.floor(p), r = p - i, [ax, az] = T.at(i, k.off), [bx, bz] = T.at(i + 1, k.off);
    k.x = ax + (bx - ax) * r;
    k.z = az + (bz - az) * r;
    k.idx = i;
    k.a = dampAngle(k.a, Math.atan2(T.tx[i], T.tz[i]), 10, dt);
    k.slip = damp(k.slip, 0, 6, dt);
    if (Math.floor(k.prog / N) > old && Math.floor(k.prog / N) >= LAPS && !k.finish) k.finish = this.time;
  }

  private bump() {
    const me = this.me;
    for (const k of this.karts) {
      if (k.me) continue;
      const dx = me.x - k.x, dz = me.z - k.z, d = Math.hypot(dx, dz);
      if (d > 1.7 || d < 1e-3) continue;
      const push = (1.7 - d) / d;
      me.x += dx * push * 0.7;
      me.z += dz * push * 0.7;
      const i = k.idx, side = dx * this.track.tz[i] - dz * this.track.tx[i];
      k.offT = clamp(k.off - Math.sign(side) * 1.5, -4, 4);
      k.off = clamp(k.off - Math.sign(side) * 0.12, -4.4, 4.4);
      const front = Math.sin(me.a) * dx + Math.cos(me.a) * dz;
      if (front < -0.7 && me.v > k.v) {
        me.v = k.v * 0.96;
        this.onSfx('bump');
      }
    }
  }

  private draw(dt: number, t: number, steer: number) {
    for (const k of this.karts) {
      k.g.position.set(k.x, 0.17, k.z);
      k.g.rotation.set(0, k.a + k.slip, k.me ? steer * -0.03 : 0);
      if (k.v > 1) k.g.position.y += Math.abs(Math.sin(t * 31 + k.prog)) * 0.012;
      k.man.animate(this.phase === 'done' && k.me && this.place <= 3 ? 'cheer' : 'kart', dt, t, k.v, k.me ? steer : 0);
      if (this.phase === 'done' && k.me && this.place <= 3) k.man.root.position.y = -0.35;
    }
  }
  /** Drift charge 0..1 for sparks and the HUD. */
  get charge() {
    return clamp(this.me.charge / 1.7, 0, 1);
  }
  dispose() {
    for (const k of this.karts) {
      this.scene.remove(k.g);
      k.g.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    }
  }
}
