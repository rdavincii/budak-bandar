import * as THREE from 'three';
import { solve, type Rig } from '../play/rig';
import { parts, type Part } from './models';

type Rgbr = [number, number, number, number];
export interface Piece { part: Pick<Part, 'nv' | 'pos' | 'nor' | 'idx'>; col: Rgbr; tint: number }
const lin = (hex: number, rough: number): Rgbr => { const c = new THREE.Color(hex); return [c.r, c.g, c.b, rough]; };
/** Slots that shine by themselves after dark. */
const LAMPS = new Set(['lamp', 'tail', 'sign']);

/** A Sculta model as mergeable pieces. White `paint` takes the instance colour unless a fixed one is given for the slot. */
export function pieces(name: string, fixed: Record<string, number> = {}): Piece[] {
  return parts(name).map((p) => {
    const c = p.rgb!, f = fixed[p.slot];
    if (f !== undefined) return { part: p, col: lin(f, c[3]), tint: 0 };
    return { part: p, col: [Math.max(c[0], 0.012), Math.max(c[1], 0.012), Math.max(c[2], 0.013), c[3]], tint: p.slot === 'paint' ? 1 : LAMPS.has(p.slot) ? 2 : 0 };
  });
}
/** Somebody from the crowd frozen in one pose, for riders that never need to move. `tint` names the slot that takes the instance colour. */
export function posed(name: string, rig: Rig, hipZ: number, root: THREE.Matrix4, pal: Record<string, number>, tint = ''): Piece[] {
  const B = new Float32Array(11 * 12);
  solve(rig, B, 0, hipZ, root);
  return parts(name).filter((p) => pal[p.slot] !== undefined || p.slot === tint).map((p) => {
    const pos = new Float32Array(p.nv * 3), nor = new Int8Array(p.nv * 4), m = new Float32Array(12);
    for (let i = 0; i < p.nv; i++) {
      m.fill(0);
      for (let k = 0; k < 4; k++) { const w = p.w8![i * 4 + k] / 255, o = p.bone![i * 4 + k] * 12; if (w) for (let q = 0; q < 12; q++) m[q] += B[o + q] * w; }
      const [x, y, z] = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]], [a, b, c] = [p.nor[i * 4], p.nor[i * 4 + 1], p.nor[i * 4 + 2]];
      const n = [0, 4, 8].map((r) => m[r] * a + m[r + 1] * b + m[r + 2] * c), l = Math.hypot(n[0], n[1], n[2]) || 1;
      for (let r = 0; r < 3; r++) (pos[i * 3 + r] = m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z + m[r * 4 + 3]), (nor[i * 4 + r] = Math.round((n[r] / l) * 127));
    }
    return { part: { nv: p.nv, pos, nor, idx: p.idx }, col: lin(p.slot === tint ? 0xffffff : pal[p.slot], p.slot === 'visor' ? 0.08 : p.slot.startsWith('hat') ? 0.25 : 0.8), tint: p.slot === tint ? 1 : 0 };
  });
}
/** Joins pieces into one mesh for the glossy material. */
export function glossGeo(list: Piece[]): THREE.BufferGeometry {
  const nv = list.reduce((a, p) => a + p.part.nv, 0), ni = list.reduce((a, p) => a + p.part.idx.length, 0);
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), tint = new Uint8Array(nv), idx = new Uint32Array(ni);
  let v = 0, i = 0;
  for (const { part, col: c, tint: t } of list) {
    pos.set(part.pos, v * 3);
    nor.set(part.nor, v * 4);
    tint.fill(t, v, v + part.nv);
    for (let n = 0; n < part.nv; n++) for (let k = 0; k < 4; k++) col[(v + n) * 4 + k] = Math.min(1, c[k]) * 65535;
    for (let n = 0; n < part.idx.length; n++) idx[i + n] = part.idx[n] + v;
    v += part.nv;
    i += part.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(idx) : idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Many copies of one model: full detail nearby, a light version further off, nothing behind the camera. */
export class Fleet {
  static readonly view = new THREE.Frustum();
  static readonly eye = new THREE.Vector3();
  static aim(cam: THREE.Camera) {
    cam.updateMatrixWorld();
    Fleet.view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    Fleet.eye.setFromMatrixPosition(cam.matrixWorld);
  }
  private static probe = new THREE.Sphere();
  /** Is a ball of radius r anywhere in the picture? */
  static sees(x: number, y: number, z: number, r: number) {
    Fleet.probe.center.set(x, y, z);
    Fleet.probe.radius = r;
    return Fleet.view.intersectsSphere(Fleet.probe);
  }
  private sets: THREE.InstancedMesh[];
  private ball = new THREE.Sphere();
  constructor(group: THREE.Object3D, mat: THREE.Material, cap: number, near: Piece[], far: Piece[] | null, private r: number, private swap = 34, private reach = 260) {
    this.sets = [near, far].filter((p): p is Piece[] => !!p).map((p, i) => {
      const m = new THREE.InstancedMesh(glossGeo(p), mat, cap);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      m.frustumCulled = false;
      m.castShadow = i === 0;
      m.receiveShadow = true;
      m.count = 0;
      group.add(m);
      return m;
    });
    this.ball.radius = r;
  }
  set visible(v: boolean) {
    for (const s of this.sets) s.visible = v;
  }
  begin() {
    for (const s of this.sets) s.count = 0;
  }
  put(m: THREE.Matrix4, c: THREE.Color) {
    const e = m.elements, d = Math.hypot(e[12] - Fleet.eye.x, e[14] - Fleet.eye.z);
    if (d > this.reach) return;
    this.ball.center.set(e[12], e[13] + 1, e[14]);
    this.ball.radius = d < 20 ? this.r + 4 : this.r;
    if (!Fleet.view.intersectsSphere(this.ball)) return;
    const s = this.sets[this.sets.length > 1 && d > this.swap ? 1 : 0], i = s.count++;
    s.setMatrixAt(i, m);
    c.toArray(s.instanceColor!.array, i * 3);
  }
  end() {
    for (const s of this.sets) if (s.count) s.instanceMatrix.needsUpdate = s.instanceColor!.needsUpdate = true;
  }
}
