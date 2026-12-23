export interface Solid {
  box: boolean;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  cx: number;
  cz: number;
  r: number;
  top: number;
}
export interface Surface {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Ramps launch and accelerate skaters; flat platforms do not. */
  ramp: boolean;
  h: (x: number, z: number) => number;
}
/** Grindable edge. */
export interface Rail {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
}

const CELL = 20;
const N = 64;
const OFF = 640;

export class Collision {
  private solids: Solid[][] = Array.from({ length: N * N }, () => []);
  private surfs: Surface[][] = Array.from({ length: N * N }, () => []);
  readonly rails: Rail[] = [];
  /** Contact normal from the last resolve(). */
  nx = 0;
  nz = 0;
  /** The last contact was with something thin enough to step around. */
  slim = false;

  constructor(private base: (x: number, z: number) => number) {}

  private each(x0: number, x1: number, z0: number, z1: number, fn: (i: number) => void) {
    const a = Math.max(0, Math.floor((x0 + OFF) / CELL)), b = Math.min(N - 1, Math.floor((x1 + OFF) / CELL));
    const c = Math.max(0, Math.floor((z0 + OFF) / CELL)), d = Math.min(N - 1, Math.floor((z1 + OFF) / CELL));
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) fn(i + j * N);
  }
  private at(x: number, z: number) {
    const i = Math.floor((x + OFF) / CELL), j = Math.floor((z + OFF) / CELL);
    return i < 0 || j < 0 || i >= N || j >= N ? -1 : i + j * N;
  }

  box(cx: number, cz: number, w: number, d: number, top = 99) {
    const s: Solid = { box: true, x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, cx, cz, r: 0, top };
    this.each(s.x0 - 1.5, s.x1 + 1.5, s.z0 - 1.5, s.z1 + 1.5, (i) => this.solids[i].push(s));
  }
  circle(cx: number, cz: number, r: number, top = 99) {
    const s: Solid = { box: false, x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r, cx, cz, r, top };
    this.each(s.x0 - 1.5, s.x1 + 1.5, s.z0 - 1.5, s.z1 + 1.5, (i) => this.solids[i].push(s));
  }
  surface(x0: number, x1: number, z0: number, z1: number, h: (x: number, z: number) => number, ramp = true) {
    const s: Surface = { x0, x1, z0, z1, h, ramp };
    this.each(x0, x1, z0, z1, (i) => this.surfs[i].push(s));
  }
  /** A block you can jump on. Its long edges can be ground on a skateboard. */
  ledge(cx: number, cz: number, w: number, d: number, top: number, grind = true) {
    this.box(cx, cz, w, d, top);
    this.surface(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, () => top, false);
    if (!grind) return;
    if (w >= d) {
      this.rail(cx - w / 2, top, cz - d / 2, cx + w / 2, top, cz - d / 2);
      if (d > 0.9) this.rail(cx - w / 2, top, cz + d / 2, cx + w / 2, top, cz + d / 2);
    } else {
      this.rail(cx - w / 2, top, cz - d / 2, cx - w / 2, top, cz + d / 2);
      if (w > 0.9) this.rail(cx + w / 2, top, cz - d / 2, cx + w / 2, top, cz + d / 2);
    }
  }
  rail(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    this.rails.push({ ax, ay, az, bx, by, bz });
  }

  /** Highest surface here, reachable or not. */
  raw(x: number, z: number) {
    let g = this.base(x, z);
    const i = this.at(x, z);
    if (i >= 0)
      for (const s of this.surfs[i])
        if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) g = Math.max(g, s.h(x, z));
    return g;
  }
  /** Highest surface that something at height y could be standing on. */
  ground(x: number, z: number, y: number, step: number) {
    let g = this.base(x, z);
    const i = this.at(x, z);
    if (i >= 0)
      for (const s of this.surfs[i])
        if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) {
          const h = s.h(x, z);
          if (h <= y + step && h > g) g = h;
        }
    return g;
  }
  /** Height of ramps only, so kerbs never launch the player. */
  rampH(x: number, z: number, y: number) {
    let g = 0;
    const i = this.at(x, z);
    if (i >= 0)
      for (const s of this.surfs[i])
        if (s.ramp && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) {
          const h = s.h(x, z);
          if (h <= y + 0.6 && h > g) g = h;
        }
    return g;
  }

  /** Push a circle out of solids. Returns true on contact. */
  resolve(p: { x: number; z: number }, y: number, r: number, step: number): boolean {
    let hit = false;
    this.nx = this.nz = 0;
    for (let it = 0; it < 2; it++) {
      const i = this.at(p.x, p.z);
      if (i < 0) return hit;
      for (const s of this.solids[i]) {
        if (y > s.top - step) continue;
        if (s.box) {
          const qx = Math.max(s.x0, Math.min(p.x, s.x1)), qz = Math.max(s.z0, Math.min(p.z, s.z1));
          let dx = p.x - qx, dz = p.z - qz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            dx /= d;
            dz /= d;
            p.x = qx + dx * r;
            p.z = qz + dz * r;
          } else {
            const l = p.x - s.x0, ri = s.x1 - p.x, n = p.z - s.z0, f = s.z1 - p.z, m = Math.min(l, ri, n, f);
            dx = dz = 0;
            if (m === l) (dx = -1), (p.x = s.x0 - r);
            else if (m === ri) (dx = 1), (p.x = s.x1 + r);
            else if (m === n) (dz = -1), (p.z = s.z0 - r);
            else (dz = 1), (p.z = s.z1 + r);
          }
          hit = true;
          this.slim = s.x1 - s.x0 < 3 && s.z1 - s.z0 < 3;
          this.nx = dx;
          this.nz = dz;
        } else {
          const dx = p.x - s.cx, dz = p.z - s.cz, rr = r + s.r, d2 = dx * dx + dz * dz;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 1e-4;
          this.nx = dx / d;
          this.nz = dz / d;
          p.x = s.cx + this.nx * rr;
          p.z = s.cz + this.nz * rr;
          hit = true;
          this.slim = s.r < 2;
        }
      }
    }
    return hit;
  }

  /** Is this point inside something solid? Used by camera and photo sight lines. */
  inside(x: number, y: number, z: number, pad = 0): boolean {
    const i = this.at(x, z);
    if (i < 0) return false;
    for (const s of this.solids[i]) {
      if (y > s.top) continue;
      if (s.box) {
        if (x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad) return true;
      } else if (s.r > 0.8 && Math.hypot(x - s.cx, z - s.cz) < s.r + pad) return true;
    }
    return false;
  }
}
