import * as THREE from 'three';
import { RAIL_Y } from './city';
import { RAIL, Station, STATIONS } from './layout';
import { glossGeo, pieces, type Piece } from './solid';

const TRIM = 11;
/** Three-car train circling the elevated loop, with a continuous path helper for rides. */
export class Train {
  readonly group = new THREE.Group();
  readonly length: number;
  private xs: number[] = [];
  private zs: number[] = [];
  private cars: THREE.Mesh[] = [];
  /** Distance along the loop. */
  s = 0;
  speed = 14;
  private hold = 0;
  private stops: { s: number; st: Station }[];
  ride = false;

  constructor(scene: THREE.Scene, body: THREE.Material) {
    const n = RAIL.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = RAIL[i], [bx, bz] = RAIL[(i + 1) % n], [cx, cz] = RAIL[(i + 2) % n];
      const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, m = Math.hypot(cx - bx, cz - bz), ex = (cx - bx) / m, ez = (cz - bz) / m;
      for (let d = TRIM; d < l - TRIM; d += 1) this.push(ax + dx * d, az + dz * d);
      for (let q = 0; q < 18; q++) {
        const t = q / 18, u = 1 - t;
        this.push(u * u * (bx - dx * TRIM) + 2 * u * t * bx + t * t * (bx + ex * TRIM), u * u * (bz - dz * TRIM) + 2 * u * t * bz + t * t * (bz + ez * TRIM));
      }
    }
    this.length = this.xs.length;
    this.stops = STATIONS.map((st) => ({ st, s: this.near(st.x, st.z) }));
    for (let i = 0; i < 3; i++) {
      // A cab on the outer end of the first and last car
      const cab = (flip: boolean): Piece[] => pieces('cab').map((p) => (flip ? { ...p, col: p.tint === 2 ? [0.7, 0.03, 0.03, 0.2] : p.col, part: { ...p.part, pos: p.part.pos.map((v, k) => (k % 3 === 1 ? v : -v)), nor: p.part.nor.map((v, k) => (k % 4 === 1 ? v : -v)) } } : p));
      const m = new THREE.Mesh(glossGeo([...pieces('train'), ...(i === 0 ? cab(false) : []), ...(i === 2 ? cab(true) : [])]), body);
      m.castShadow = true;
      this.cars.push(m);
      this.group.add(m);
    }
    scene.add(this.group);
  }
  private push(x: number, z: number) {
    this.xs.push(x);
    this.zs.push(z);
  }
  near(x: number, z: number) {
    let b = 0, d = 1e9;
    this.xs.forEach((v, i) => {
      const e = Math.hypot(v - x, this.zs[i] - z);
      if (e < d) (d = e), (b = i);
    });
    return b;
  }
  at(s: number, out: { x: number; z: number; a: number }) {
    const L = this.length;
    s = ((s % L) + L) % L;
    const i = Math.floor(s), j = (i + 1) % L, f = s - i;
    out.x = this.xs[i] + (this.xs[j] - this.xs[i]) * f;
    out.z = this.zs[i] + (this.zs[j] - this.zs[i]) * f;
    out.a = Math.atan2(this.xs[j] - this.xs[i], this.zs[j] - this.zs[i]);
    return out;
  }
  private o = { x: 0, z: 0, a: 0 };
  update(dt: number) {
    if (!this.ride) {
      if (this.hold > 0) this.hold -= dt;
      else {
        const prev = this.s;
        this.s = (this.s + this.speed * dt) % this.length;
        for (const p of this.stops) if (prev < p.s + 8 && this.s >= p.s + 8) this.hold = 5;
      }
    }
    this.cars.forEach((c, i) => {
      this.at(this.s - i * 8, this.o);
      c.position.set(this.o.x, RAIL_Y + 0.5, this.o.z);
      c.rotation.y = this.o.a;
    });
  }
}
