import * as THREE from 'three';

/** Linear colour, with an optional surface number (see surface.ts). */
export type RGB = readonly [number, number, number, number?];
export type Col = number | RGB;
type P3 = readonly [number, number, number];

const cache = new Map<number, RGB>();
const surfaces = new Map<number, number>();
/** Say what a colour is made of, everywhere it is used. */
export const madeOf = (surface: number, ...cols: number[]) => cols.forEach((c) => surfaces.set(c, surface));
/** The same colour in a different material. */
export const as = (surface: number, c: Col): RGB => { const v = rgb(c); return [v[0], v[1], v[2], surface]; };
const tmp = new THREE.Color();
export function rgb(c: Col): RGB {
  if (typeof c !== 'number') return c;
  let v = cache.get(c);
  if (!v) {
    tmp.setHex(c);
    v = [tmp.r, tmp.g, tmp.b, surfaces.get(c) ?? 0];
    cache.set(c, v);
  }
  return v;
}
export const mul = (c: Col, k: number): RGB => {
  const v = rgb(c);
  return [Math.min(1, v[0] * k), Math.min(1, v[1] * k), Math.min(1, v[2] * k), v[3]];
};

export interface BoxOpt {
  rot?: number;
  top?: Col;
  /** Darkens the bottom vertices: cheap baked contact shading. */
  shade?: number;
  /** Texture tiles in metres [across, up]. Tiles are rounded so windows never get cut. */
  uv?: [number, number];
  noTop?: boolean;
}
export interface LatheOpt {
  seg?: number;
  smooth?: boolean;
  uv?: [number, number];
  cap?: boolean;
  phase?: number;
  /** Keep `seg` as given, for real hexagons and the like. */
  exact?: boolean;
  colAt?: (seg: number, ring: number) => Col;
}

/** Merges many primitives into one compact, vertex-coloured BufferGeometry. */
export class Geo {
  private pos = new Float32Array(3 * 512);
  private nor = new Int8Array(4 * 512);
  private col = new Uint16Array(4 * 512);
  private uvs = new Float32Array(2 * 512);
  private idx = new Uint32Array(3 * 512);
  nv = 0;
  ni = 0;
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private a = 0;
  private c = 1;
  private s = 0;
  private k = 1;
  /** Texture coordinates in metres, taken from where each face sits in the world. */
  metric = false;
  private planar = false;

  /** Run `fn` with a local origin, heading and scale. */
  at(x: number, y: number, z: number, rot: number, fn: () => void, scale = 1) {
    const { ox, oy, oz, a, c, s, k } = this;
    this.ox = ox + (x * c + z * s) * k;
    this.oy = oy + y * k;
    this.oz = oz + (-x * s + z * c) * k;
    this.a = a + rot;
    this.c = Math.cos(this.a);
    this.s = Math.sin(this.a);
    this.k = k * scale;
    fn();
    this.ox = ox;
    this.oy = oy;
    this.oz = oz;
    this.a = a;
    this.c = c;
    this.s = s;
    this.k = k;
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGB, u = 0, v = 0) {
    const n = this.nv;
    if (n * 3 + 3 > this.pos.length) {
      const grow = <T extends Float32Array | Int8Array | Uint16Array>(src: T): T => {
        const d = new (src.constructor as new (n: number) => T)(src.length * 2);
        d.set(src as never);
        return d;
      };
      this.pos = grow(this.pos);
      this.nor = grow(this.nor);
      this.col = grow(this.col);
      this.uvs = grow(this.uvs);
    }
    const p = n * 3;
    this.pos[p] = this.ox + (x * this.c + z * this.s) * this.k;
    this.pos[p + 1] = this.oy + y * this.k;
    this.pos[p + 2] = this.oz + (-x * this.s + z * this.c) * this.k;
    const q = n * 4;
    this.nor[q] = Math.round((nx * this.c + nz * this.s) * 127);
    this.nor[q + 1] = Math.round(ny * 127);
    this.nor[q + 2] = Math.round((-nx * this.s + nz * this.c) * 127);
    this.col[q] = c[0] * 65535;
    this.col[q + 1] = c[1] * 65535;
    this.col[q + 2] = c[2] * 65535;
    this.col[q + 3] = 65535 - (c[3] ?? 0) * 257;
    if (this.metric && this.planar) {
      const X = this.pos[p], Y = this.pos[p + 1], Z = this.pos[p + 2], gx = nx * this.c + nz * this.s, gz = -nx * this.s + nz * this.c, h = Math.hypot(gx, gz);
      if (h < 0.22) (u = X), (v = -Z);
      else (u = (X * gz - Z * gx) / h), (v = Y / h);
    }
    this.uvs[n * 2] = u;
    this.uvs[n * 2 + 1] = v;
    return this.nv++;
  }

  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.idx.length) {
      const d = new Uint32Array(this.idx.length * 2);
      d.set(this.idx);
      this.idx = d;
    }
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  /** Counter-clockwise quad; the normal is derived from the points. */
  quad(a: P3, b: P3, c: P3, d: P3, col: Col, uv?: [number, number, number, number], colB?: Col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const top = rgb(col);
    const bot = colB === undefined ? top : rgb(colB);
    const [u0, v0, u1, v1] = uv ?? [0, 0, 1, 1];
    this.planar = true;
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, bot, u0, v0);
    this.vert(b[0], b[1], b[2], nx, ny, nz, bot, u1, v0);
    this.vert(c[0], c[1], c[2], nx, ny, nz, top, u1, v1);
    this.vert(d[0], d[1], d[2], nx, ny, nz, top, u0, v1);
    this.planar = false;
    this.tri(i, i + 1, i + 2);
    this.tri(i, i + 2, i + 3);
  }

  quad2(a: P3, b: P3, c: P3, d: P3, col: Col) {
    this.quad(a, b, c, d, col);
    this.quad(b, a, d, c, col);
  }

  tri3(a: P3, b: P3, c: P3, col: Col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const cc = rgb(col);
    this.planar = true;
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, cc, 0, 0);
    this.vert(b[0], b[1], b[2], nx, ny, nz, cc, 1, 0);
    this.vert(c[0], c[1], c[2], nx, ny, nz, cc, 0.5, 1);
    this.planar = false;
    this.tri(i, i + 1, i + 2);
  }

  /** Box standing on y0, without a bottom face. */
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, col: Col, o: BoxOpt = {}) {
    if (o.rot) {
      this.at(cx, y0, cz, o.rot, () => this.box(0, 0, 0, w, h, d, col, { ...o, rot: 0 }));
      return;
    }
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    const bot = o.shade ? mul(col, o.shade) : col;
    const tiles = (len: number, t: number) => Math.max(1, Math.round((len / t) * 4)) / 4;
    const uw = o.uv ? tiles(w, o.uv[0]) : 1;
    const ud = o.uv ? tiles(d, o.uv[0]) : 1;
    const vh = o.uv ? tiles(h, o.uv[1]) : 1;
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, [0, 0, ud, vh], bot);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, [0, 0, ud, vh], bot);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [0, 0, uw, vh], bot);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, [0, 0, uw, vh], bot);
    if (!o.noTop) this.flat(x0, z0, x1, z1, y1, o.top ?? col);
  }

  /** Upward-facing rectangle. */
  flat(x0: number, z0: number, x1: number, z1: number, y: number, col: Col) {
    // A tiny uv keeps textured materials on a plain wall texel.
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col, [0.004, 0.004, 0.008, 0.008]);
  }

  /** Surface of revolution from [radius, y] pairs, bottom to top. */
  lathe(cx: number, y0: number, cz: number, prof: readonly (readonly [number, number])[], col: Col, o: LatheOpt = {}) {
    const big = Math.max(...prof.map((p) => p[0])) * this.k;
    // Curves get as many sides as their size deserves, unless a pattern or a true polygon asks for an exact count.
    const seg = o.colAt || o.exact ? (o.seg ?? 8) : Math.max(o.seg ?? 8, big > 6 ? 32 : big > 2 ? 24 : big > 0.6 ? 16 : big > 0.16 ? 10 : 7);
    if (o.smooth && !o.colAt && big > 0.8 && prof.length > 2 && prof.length < 9) prof = finer(prof);
    const ph = o.phase ?? 0;
    const segN: [number, number][] = [];
    for (let i = 0; i < prof.length - 1; i++) {
      const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1];
      const l = Math.hypot(dr, dy) || 1;
      segN.push([dy / l, -dr / l]);
    }
    const base = rgb(col);
    let run = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, ya] = prof[i], [r1, yb] = prof[i + 1];
      let n0 = segN[i], n1 = segN[i];
      if (o.smooth) {
        const avg = (p: [number, number], q: [number, number]): [number, number] => {
          const x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y) || 1;
          return [x / l, y / l];
        };
        if (i > 0) n0 = avg(segN[i - 1], n0);
        if (i < segN.length - 1) n1 = avg(n1, segN[i + 1]);
      }
      const len = Math.hypot(r1 - r0, yb - ya);
      const v0 = o.uv ? run / o.uv[1] : this.metric ? run : 0, v1 = o.uv ? (run + len) / o.uv[1] : this.metric ? run + len : 1;
      run += len;
      const uMax = o.uv ? Math.max(1, Math.round((Math.max(r0, r1) * Math.PI * 2) / o.uv[0])) : this.metric ? big * Math.PI * 2 : 1;
      if (o.colAt) {
        for (let j = 0; j < seg; j++) {
          const c = rgb(o.colAt(j, i));
          const a0 = ph + (j / seg) * Math.PI * 2, a1 = ph + ((j + 1) / seg) * Math.PI * 2;
          const s0 = Math.sin(a0), c0 = Math.cos(a0), s1 = Math.sin(a1), c1 = Math.cos(a1);
          const uA = this.metric ? a0 * big : 0, uB = this.metric ? a1 * big : 1;
          const k = this.vert(cx + s0 * r0, y0 + ya, cz + c0 * r0, s0 * n0[0], n0[1], c0 * n0[0], c, uA, v0);
          this.vert(cx + s1 * r0, y0 + ya, cz + c1 * r0, s1 * n0[0], n0[1], c1 * n0[0], c, uB, v0);
          this.vert(cx + s1 * r1, y0 + yb, cz + c1 * r1, s1 * n1[0], n1[1], c1 * n1[0], c, uB, v1);
          this.vert(cx + s0 * r1, y0 + yb, cz + c0 * r1, s0 * n1[0], n1[1], c0 * n1[0], c, uA, v1);
          this.tri(k, k + 1, k + 2);
          this.tri(k, k + 2, k + 3);
        }
        continue;
      }
      const start = this.nv;
      for (let j = 0; j <= seg; j++) {
        const an = ph + (j / seg) * Math.PI * 2, s = Math.sin(an), c = Math.cos(an), u = (j / seg) * uMax;
        this.vert(cx + s * r0, y0 + ya, cz + c * r0, s * n0[0], n0[1], c * n0[0], base, u, v0);
        this.vert(cx + s * r1, y0 + yb, cz + c * r1, s * n1[0], n1[1], c * n1[0], base, u, v1);
      }
      for (let j = 0; j < seg; j++) {
        const k = start + j * 2;
        if (r0 > 1e-4) this.tri(k, k + 2, k + 1);
        if (r1 > 1e-4) this.tri(k + 1, k + 2, k + 3);
      }
    }
    if (o.cap !== false) {
      const [r, y] = prof[prof.length - 1];
      if (r > 1e-3) this.disc(cx, y0 + y, cz, r, seg, col, ph);
    }
  }

  disc(cx: number, y: number, cz: number, r: number, seg: number, col: Col, ph = 0, rz = r) {
    const c = rgb(col);
    this.planar = true;
    const k = this.vert(cx, y, cz, 0, 1, 0, c, 0.004, 0.004);
    for (let j = 0; j <= seg; j++) {
      const an = ph + (j / seg) * Math.PI * 2;
      this.vert(cx + Math.sin(an) * r, y, cz + Math.cos(an) * rz, 0, 1, 0, c, 0.004, 0.004);
    }
    this.planar = false;
    for (let j = 0; j < seg; j++) this.tri(k, k + 1 + j, k + 2 + j);
  }

  cyl(cx: number, y0: number, cz: number, r0: number, r1: number, h: number, col: Col, seg = 8, o: LatheOpt = {}) {
    this.lathe(cx, y0, cz, [[r0, 0], [r1, h]], col, { seg, ...o });
  }

  ball(cx: number, cy: number, cz: number, rx: number, ry: number, col: Col, seg = 8, rings = 5, o: LatheOpt = {}) {
    const prof: [number, number][] = [];
    for (let i = 0; i <= rings; i++) {
      const a = -Math.PI / 2 + (i / rings) * Math.PI;
      prof.push([Math.max(0, Math.cos(a) * rx), Math.sin(a) * ry]);
    }
    this.lathe(cx, cy, cz, prof, col, { seg, smooth: true, cap: false, ...o });
  }

  capsule(cx: number, y0: number, cz: number, r0: number, r1: number, h: number, col: Col, seg = 8, o: LatheOpt = {}) {
    const p: [number, number][] = [[0.001, -r0 * 0.75], [r0 * 0.7, -r0 * 0.5], [r0, 0], [r1, h], [r1 * 0.7, h + r1 * 0.55], [0.001, h + r1 * 0.8]];
    this.lathe(cx, y0, cz, p, col, { seg, smooth: true, cap: false, ...o });
  }

  /** Copy a ready-made mesh in at a place and heading. */
  mesh(p: { pos: Float32Array; nor: Int8Array; idx: Uint32Array; nv: number }, x: number, y: number, z: number, rot: number, col: Col, scale = 1) {
    const c = rgb(col);
    this.at(x, y, z, rot, () => {
      const k = this.nv, f = 1 / 127;
      for (let i = 0; i < p.nv; i++) this.vert(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], p.nor[i * 4] * f, p.nor[i * 4 + 1] * f, p.nor[i * 4 + 2] * f, c, p.pos[i * 3] + p.pos[i * 3 + 2], p.pos[i * 3 + 1]);
      for (let i = 0; i < p.idx.length; i += 3) this.tri(k + p.idx[i], k + p.idx[i + 1], k + p.idx[i + 2]);
    }, scale);
  }

  /** Gable roof with the ridge along local x. */
  gable(cx: number, y0: number, cz: number, w: number, h: number, d: number, col: Col, end: Col = col) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, cz], [x0, y1, cz], col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, cz], [x1, y1, cz], col);
    this.tri3([x1, y0, z1], [x1, y0, z0], [x1, y1, cz], end);
    this.tri3([x0, y0, z0], [x0, y0, z1], [x0, y1, cz], end);
  }

  pyramid(cx: number, y0: number, cz: number, w: number, h: number, d: number, col: Col) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, t: P3 = [cx, y0 + h, cz];
    this.tri3([x0, y0, z1], [x1, y0, z1], t, col);
    this.tri3([x1, y0, z1], [x1, y0, z0], t, mul(col, 0.92));
    this.tri3([x1, y0, z0], [x0, y0, z0], t, mul(col, 0.85));
    this.tri3([x0, y0, z0], [x0, y0, z1], t, mul(col, 0.95));
  }

  /** Walls between stacked outlines that share a point count. */
  loft(rings: { y: number; pts: readonly (readonly [number, number])[] }[], col: Col, uv?: [number, number], cap = true) {
    for (let i = 0; i < rings.length - 1; i++) {
      const A = rings[i], B = rings[i + 1], n = A.pts.length;
      let u = 0;
      for (let j = 0; j < n; j++) {
        const p = A.pts[j], q = A.pts[(j + 1) % n], r = B.pts[(j + 1) % n], s = B.pts[j];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const u1 = u + (uv ? len / uv[0] : 1);
        const uvq: [number, number, number, number] = uv ? [u, A.y / uv[1], u1, B.y / uv[1]] : [0, 0, 1, 1];
        this.quad([p[0], A.y, p[1]], [q[0], A.y, q[1]], [r[0], B.y, r[1]], [s[0], B.y, s[1]], col, uvq);
        u = u1;
      }
    }
    if (cap) {
      const T = rings[rings.length - 1];
      this.poly(T.pts, T.y, col);
    }
  }

  /** Flat convex cap. Points run counter-clockwise seen from above. */
  poly(pts: readonly (readonly [number, number])[], y: number, col: Col) {
    const c = rgb(col);
    const k = this.nv;
    this.planar = true;
    for (const p of pts) this.vert(p[0], y, p[1], 0, 1, 0, c, 0.004, 0.004);
    this.planar = false;
    for (let j = 1; j < pts.length - 1; j++) this.tri(k, k + j, k + j + 1);
  }

  /** Thin strut between two points. */
  tube(a: P3, b: P3, r: number, col: Col, seg = 4) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length() || 1;
    d.divideScalar(len);
    const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(up, d).normalize();
    const v = new THREE.Vector3().crossVectors(d, u);
    const c = rgb(col);
    const k = this.nv;
    for (let j = 0; j <= seg; j++) {
      const an = (j / seg) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an);
      const nx = u.x * cs + v.x * sn, ny = u.y * cs + v.y * sn, nz = u.z * cs + v.z * sn;
      this.vert(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, c, an * r, 0);
      this.vert(b[0] + nx * r, b[1] + ny * r, b[2] + nz * r, nx, ny, nz, c, an * r, len);
    }
    for (let j = 0; j < seg; j++) {
      const i = k + j * 2;
      this.tri(i, i + 2, i + 1);
      this.tri(i + 1, i + 2, i + 3);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.nv * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.nv * 4), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.nv * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uvs.slice(0, this.nv * 2), 2));
    const idx = this.idx.slice(0, this.ni);
    g.setIndex(new THREE.BufferAttribute(this.nv < 65536 ? new Uint16Array(idx) : idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Passes a smooth curve through a turned profile. */
function finer(prof: readonly (readonly [number, number])[]): [number, number][] {
  const n = prof.length, d = prof.slice(1).map((p, i) => Math.hypot(p[0] - prof[i][0], p[1] - prof[i][1]) || 1e-6), out: [number, number][] = [];
  const slope = (i: number, c: 0 | 1) => {
    if (i === 0) return (prof[1][c] - prof[0][c]) / d[0];
    if (i === n - 1) return (prof[i][c] - prof[i - 1][c]) / d[i - 1];
    const a = (prof[i][c] - prof[i - 1][c]) / d[i - 1], b = (prof[i + 1][c] - prof[i][c]) / d[i];
    return (a * d[i] + b * d[i - 1]) / (d[i] + d[i - 1]);
  };
  for (let i = 0; i < n - 1; i++)
    for (let q = 0; q < 3; q++) {
      const t = q / 3, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((c) => (2 * t3 - 3 * t2 + 1) * prof[i][c] + (t3 - 2 * t2 + t) * d[i] * slope(i, c as 0) + (3 * t2 - 2 * t3) * prof[i + 1][c] + (t3 - t2) * d[i] * slope(i + 1, c as 0)) as [number, number]);
    }
  out.push([...prof[n - 1]] as [number, number]);
  return out.map((p) => [Math.max(0, p[0]), p[1]]);
}
