import * as THREE from 'three';
import type { Piece } from './solid';

/** Turns ordinary geometry into a piece for the glossy material. */
export function piece(g: THREE.BufferGeometry, hex: number, rough: number, tint = 0): Piece {
  const P = g.attributes.position, N = g.attributes.normal, nv = P.count, pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), c = new THREE.Color(hex);
  for (let i = 0; i < nv; i++) {
    pos.set([P.getX(i), P.getY(i), P.getZ(i)], i * 3);
    nor.set([N.getX(i) * 127, N.getY(i) * 127, N.getZ(i) * 127], i * 4);
  }
  const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: nv }, (_, i) => i);
  return { part: { nv, pos, nor, idx }, col: [c.r, c.g, c.b, rough], tint };
}

const R = 0.64, RIBS = 8;
/** Height of the cloth `u` of the way out, `s` of the way across a panel: it sags between the ribs. */
const cloth = (u: number, a: number, s: number): [number, number, number] => {
  const sag = Math.sin(s * Math.PI), r = R * u * (1 - 0.055 * sag * u * u);
  return [Math.sin(a) * r, 0.53 - 0.31 * u ** 2.1 - 0.028 * sag * u, Math.cos(a) * r];
};
/** Umbrella with a curved shaft handle. Its origin is where the shaft meets the middle; `paint` fixes the colour. */
export function brolly(far = false, paint?: number): Piece[] {
  const SUB = far ? 2 : 5, RING = far ? 3 : 7, pos: number[] = [], idx: number[] = [];
  for (const side of [1, -1]) for (let p = 0; p < RIBS; p++) {
    const base = pos.length / 3;
    for (let i = 0; i <= SUB; i++) for (let j = 0; j <= RING; j++) {
      const [x, y, z] = cloth(j / RING, ((p + i / SUB) / RIBS) * Math.PI * 2, i / SUB);
      pos.push(x, y + (side < 0 ? -0.004 : 0), z);
    }
    for (let i = 0; i < SUB; i++) for (let j = 0; j < RING; j++) {
      const a = base + i * (RING + 1) + j, b = a + RING + 1;
      side > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const out = [piece(g, paint ?? 0xffffff, 0.55, paint === undefined ? 1 : 0), piece(new THREE.CylinderGeometry(0.0085, 0.0085, 0.95, far ? 5 : 10).translate(0, 0.1, 0), 0xc9d1d8, 0.25)];
  if (far) return out;
  for (let p = 0; p < RIBS; p++) {
    const a = (p / RIBS) * Math.PI * 2, pts = [0.04, 0.35, 0.7, 1.015].map((u) => { const [x, y, z] = cloth(u, a, 0); return new THREE.Vector3(x, y - 0.009, z); });
    out.push(piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.0045, 4), 0x8b949c, 0.3));
  }
  const J = [[0, -0.28, 0], [0, -0.4, 0], [0, -0.45, 0.02], [0, -0.465, 0.055], [0, -0.44, 0.085], [0, -0.41, 0.09]].map((q) => new THREE.Vector3(...(q as [number, number, number])));
  out.push(piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(J), 18, 0.016, 9), 0x3a2417, 0.4), piece(new THREE.ConeGeometry(0.014, 0.06, 10).translate(0, 0.585, 0), 0xc9d1d8, 0.25));
  return out;
}
