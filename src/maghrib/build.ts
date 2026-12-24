/** Builds painted geometry: boards, roofs, posts. Everything of one kind ends up in a single mesh. */
import * as THREE from 'three';
import { L, type Lay } from './paint';
import { ink } from './ink';
export interface Coat { col: number; lay?: Lay; /** Metres covered by one picture. */ m?: number; id?: number; sway?: number; glow?: number; ink?: number; /** Stretch the picture over the whole face. */ fit?: boolean | [number, number, number, number] }
const c = new THREE.Color(), P = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
type V = readonly [number, number, number];
let nextId = 1;
/** A fresh number for the ink pass: neighbours with different numbers get a line between them. */
export const fresh = () => (nextId = (nextId % 249) + 1);
export class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  dat: number[] = [];
  idx: number[] = [];
  m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  push(x = 0, y = 0, z = 0, ry = 0) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); return this; }
  tilt(rx = 0, ry = 0, rz = 0) { this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); return this; }
  pop() { this.m.copy(this.stack.pop()!); return this; }
  vert(p: V, n: V, u: number, v: number, k: Coat) {
    P.set(...p).applyMatrix4(this.m);
    N.set(...n).transformDirection(this.m);
    this.pos.push(P.x, P.y, P.z);
    this.nor.push(N.x, N.y, N.z);
    this.uv.push(u, v);
    c.set(k.col);
    this.col.push(c.r * 255, c.g * 255, c.b * 255, (k.glow ?? 0) * 255);
    this.dat.push(k.lay ?? L.paper, k.id ?? 1, (k.sway ?? 0) * 255, (k.ink ?? 1) * 255);
    return this.pos.length / 3 - 1;
  }
  /** Four corners, anticlockwise seen from outside. The picture runs from a to b, up towards d. */
  quad(a: V, b: V, cc: V, d: V, k: Coat) {
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    B.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const w = A.length(), h = B.length(), n = A.clone().cross(B).normalize(), nn: V = [n.x, n.y, n.z], m = k.m ?? 2, f = k.fit;
    const o = f ? 0 : ((a[0] * 0.37 + a[1] * 0.11 + a[2] * 0.53) % 1), [u0, v0, u1, v1] = Array.isArray(f) ? f : f ? [0, 0, 1, 1] : [o, 0, o + w / m, h / m];
    const top = Math.hypot(cc[0] - d[0], cc[1] - d[1], cc[2] - d[2]) / (w || 1), off = f ? 0 : ((d[0] - a[0]) * A.x + (d[1] - a[1]) * A.y + (d[2] - a[2]) * A.z) / ((w || 1) * m);
    const i = this.vert(a, nn, u0, v0, k), up = f ? v1 : (h * Math.sqrt(Math.max(0.01, 1 - (off * m / (h || 1)) ** 2))) / m;
    this.vert(b, nn, u1, v0, k);
    this.vert(cc, nn, f ? u1 : u0 + off + (top * w) / m, up, k);
    this.vert(d, nn, f ? u0 : u0 + off, up, k);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a: V, b: V, d: V, k: Coat) {
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    B.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const n = A.clone().cross(B).normalize(), nn: V = [n.x, n.y, n.z], w = A.length(), m = k.m ?? 2, x = B.dot(A) / w, h = Math.sqrt(Math.max(0, B.lengthSq() - x * x)), i = this.vert(a, nn, 0, 0, k);
    this.vert(b, nn, w / m, 0, k);
    this.vert(d, nn, x / m, h / m, k);
    this.idx.push(i, i + 1, i + 2);
  }
  /** Box standing on y, centred on x and z. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, k: Coat, skip = '') {
    const a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2;
    if (!skip.includes('f')) this.quad([a, y, g], [b, y, g], [b, e, g], [a, e, g], k);
    if (!skip.includes('b')) this.quad([b, y, f], [a, y, f], [a, e, f], [b, e, f], k);
    if (!skip.includes('r')) this.quad([b, y, g], [b, y, f], [b, e, f], [b, e, g], k);
    if (!skip.includes('l')) this.quad([a, y, f], [a, y, g], [a, e, g], [a, e, f], k);
    if (!skip.includes('t')) this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], k);
    if (!skip.includes('u')) this.quad([a, y, f], [b, y, f], [b, y, g], [a, y, g], k);
  }
  /** Turned shape: rows of [radius, height]. */
  lathe(rows: [number, number][], k: Coat, n = 10, x = 0, z = 0, round = true) {
    const base = this.pos.length / 3, m = k.m ?? 2;
    let v = 0;
    rows.forEach(([R, y], j) => {
      const a = rows[Math.max(0, j - 1)], b = rows[Math.min(rows.length - 1, j + 1)], dy = b[1] - a[1], dr = b[0] - a[0], l = Math.hypot(dy, dr) || 1;
      if (j) v += Math.hypot(R - rows[j - 1][0], y - rows[j - 1][1]);
      for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; this.vert([x + Math.cos(t) * R, y, z + Math.sin(t) * R], [(Math.cos(t) * dy) / l, round ? -dr / l : 0, (Math.sin(t) * dy) / l], (i / n) * Math.max(1, Math.round((rows[0][0] * 6.28) / m)), v / m, k); }
    });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i, q = p + n + 1; this.idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  /** A round bar between two points. */
  rod(a: V, b: V, ra: number, k: Coat, n = 6, rb = ra) {
    A.set(...a);
    B.set(...b);
    const l = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().compose(A.clone(), q, new THREE.Vector3(1, 1, 1)));
    this.lathe([[ra, 0], [rb, l]], k, n);
    this.pop();
  }
  /** Lumpy ball. */
  blob(x: number, y: number, z: number, R: number, k: Coat, sy = 1, n = 9) {
    const rows: [number, number][] = [];
    for (let i = 0; i <= n - 2; i++) { const a = (i / (n - 2)) * Math.PI; rows.push([Math.sin(a) * R, y - Math.cos(a) * R * sy]); }
    this.lathe(rows, k, n, x, z);
  }
  /** Gable roof over a w by d plan, ridge along x, sitting on y. Returns the ridge height. */
  gable(w: number, d: number, y: number, rise: number, over: number, k: Coat, wall: Coat, thick = 0.09) {
    const hw = w / 2 + over, hd = d / 2 + over, drop = (rise / (d / 2)) * over, e = y - drop, t = y + rise;
    for (const s of [1, -1]) {
      this.quad([-hw * s, e, hd * s], [hw * s, e, hd * s], [hw * s, t, 0], [-hw * s, t, 0], k);
      this.quad([hw * s, e - thick, hd * s], [-hw * s, e - thick, hd * s], [-hw * s, t - thick, 0], [hw * s, t - thick, 0], { ...wall, col: 0x6a4a52, lay: L.boards });
      this.quad([-hw * s, e - thick, hd * s], [hw * s, e - thick, hd * s], [hw * s, e, hd * s], [-hw * s, e, hd * s], { ...wall, col: 0xe9dcc4, lay: L.paper });
      const g = (w / 2) * s;
      this.tri([g, y, (d / 2) * s], [g, y, (-d / 2) * s], [g, t - 0.02, 0], wall);
      // Barge boards up the gable
      const x = hw * s + 0.03 * s, bb = 0.24;
      for (const q of [1, -1]) { const a: V = [x, e - bb, hd * q], b: V = [x, e, hd * q], cc: V = [x, t + 0.05, 0], dd: V = [x, t - bb, 0]; const bc: Coat = { col: 0xf3ead6, id: k.id ? (k.id % 249) + 1 : 3 }; s * q > 0 ? this.quad(a, dd, cc, b, bc) : this.quad(dd, a, b, cc, bc); }
    }
    this.box(0, t - 0.04, 0, hw * 2 + 0.1, 0.13, 0.3, { ...k, lay: L.paper, id: ((k.id ?? 1) % 249) + 1 });
    return t;
  }
  /** Sloping roof on one side only, highest at the back. */
  lean(x0: number, x1: number, zb: number, zf: number, yb: number, yf: number, k: Coat, lace = false) {
    this.quad([x0, yf, zf], [x1, yf, zf], [x1, yb, zb], [x0, yb, zb], k);
    this.quad([x1, yf - 0.07, zf], [x0, yf - 0.07, zf], [x0, yb - 0.07, zb], [x1, yb - 0.07, zb], { col: 0x6a4a52, lay: L.boards, id: k.id });
    this.quad([x0, yf - 0.07, zf], [x1, yf - 0.07, zf], [x1, yf, zf], [x0, yf, zf], { col: 0xe9dcc4, id: k.id });
    if (lace) this.quad([x0, yf - 0.36, zf + 0.02], [x1, yf - 0.36, zf + 0.02], [x1, yf, zf + 0.02], [x0, yf, zf + 0.02], { col: 0xffffff, lay: L.lace, id: ((k.id ?? 1) % 249) + 1, fit: [0, 0, (x1 - x0) / 2.6, 1] });
  }
  get size() { return this.idx.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry(), nor = new Int8Array((this.nor.length / 3) * 4);
    for (let i = 0; i < this.nor.length / 3; i++) for (let j = 0; j < 3; j++) nor[i * 4 + j] = Math.round(this.nor[i * 3 + j] * 127);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.col.map(Math.round)), 4, true));
    g.setAttribute('aDat', new THREE.BufferAttribute(new Uint8Array(this.dat.map(Math.round)), 4, false));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat = ink()) {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.matrixAutoUpdate = false;
    return m;
  }
}
/** Painted cards, thousands at a time. */
export class Cards {
  private at: number[] = [];
  private col: number[] = [];
  private dat: number[] = [];
  private nor: number[] = [];
  constructor(private kind: 'card' | 'stand') {}
  add(x: number, y: number, z: number, size: number, col: number, lay: Lay, id: number, o: { sway?: number; turn?: number; wide?: number; n?: V } = {}) {
    this.at.push(x, y, z, size);
    c.set(col);
    this.col.push(c.r * 255, c.g * 255, c.b * 255, 255);
    this.dat.push(lay, id, (o.sway ?? 0.5) * 255, Math.min(255, (o.wide ?? 1) * 128));
    this.nor.push(...(o.n ?? [0, 1, 0]), o.turn ?? 0);
  }
  get count() { return this.at.length / 4; }
  mesh() {
    const g = new THREE.InstancedBufferGeometry(), y = this.kind === 'stand' ? 0.5 : 0;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5 + y, 0, 0.5, -0.5 + y, 0, 0.5, 0.5 + y, 0, -0.5, 0.5 + y, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iAt', new THREE.InstancedBufferAttribute(new Float32Array(this.at), 4));
    g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Uint8Array(this.col.map(Math.round)), 4, true));
    g.setAttribute('iDat', new THREE.InstancedBufferAttribute(new Uint8Array(this.dat.map(Math.round)), 4, false));
    g.setAttribute('iNor', new THREE.InstancedBufferAttribute(new Float32Array(this.nor), 4));
    g.instanceCount = this.count;
    const s = new THREE.Sphere(new THREE.Vector3(), 0), b = new THREE.Box3(), p = new THREE.Vector3();
    for (let i = 0; i < this.at.length; i += 4) b.expandByPoint(p.set(this.at[i], this.at[i + 1], this.at[i + 2]));
    b.expandByScalar(3).getBoundingSphere(s);
    g.boundingSphere = s;
    const m = new THREE.Mesh(g, ink(this.kind));
    m.matrixAutoUpdate = false;
    return m;
  }
}
