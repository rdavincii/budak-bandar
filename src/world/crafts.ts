import * as THREE from 'three';
import { MOTIFS, Cloth, motif, sample, type Painting } from '../play/acts/batik';
import { Rng, TAU } from '../core/util';
import type { Anim, Build } from './landmarks';
import type { Chunk } from './mats';
import { stall } from './props';

/* ---------------------------------------------------------------- Wau bulan */
const W = 512, H = 640;
type G = CanvasRenderingContext2D;
/** Moon kite in cut paper: dark ground, gold edging and curling vines. */
function drawWau() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!, x = W / 2;
  const wing = (g: G, k: number) => { g.moveTo(14 + k * 1.7, 208); g.bezierCurveTo(90 + k, 96 + k, 190, 74 + k, x, 92 + k); g.bezierCurveTo(322, 74 + k, 422 - k, 96 + k, 498 - k * 1.7, 208); g.bezierCurveTo(420 - k, 292 - k, 322, 306 - k, x, 286 - k); g.bezierCurveTo(190, 306 - k, 92 + k, 292 - k, 14 + k * 1.7, 208); g.closePath(); };
  const moon = (g: G, k: number) => { g.moveTo(92 + k * 0.9, 392 + k * 1.3); g.bezierCurveTo(66 + k, 560 - k, 176, 628 - k, x, 626 - k); g.bezierCurveTo(336, 628 - k, 446 - k, 560 - k, 420 - k * 0.9, 392 + k * 1.3); g.bezierCurveTo(392 - k * 0.4, 474 + k * 0.6, 322, 494 + k * 0.7, x, 470 + k); g.bezierCurveTo(190, 494 + k * 0.7, 120 + k * 0.4, 474 + k * 0.6, 92 + k * 0.9, 392 + k * 1.3); g.closePath(); };
  const head = (g: G, k: number) => { g.moveTo(x - 40 + k, 104 - k * 0.3); g.quadraticCurveTo(x - 30 + k, 40 + k, x, 10 + k * 1.6); g.quadraticCurveTo(x + 30 - k, 40 + k, x + 40 - k, 104 - k * 0.3); g.closePath(); };
  const waist = (g: G, k: number) => { g.moveTo(x - 30 + k, 276); g.quadraticCurveTo(x - 16 + k, 380, x - 40 + k, 492); g.lineTo(x + 40 - k, 492); g.quadraticCurveTo(x + 16 - k, 380, x + 30 - k, 276); g.closePath(); };
  for (const [f, k, col] of [[head, 0, '#d8a52a'], [waist, 0, '#d8a52a'], [wing, 0, '#d8a52a'], [moon, 0, '#d8a52a'], [head, 7, '#141a3a'], [waist, 6, '#141a3a'], [wing, 8, '#141a3a'], [moon, 8, '#141a3a'], [wing, 17, '#c21f33'], [moon, 17, '#c21f33'], [wing, 24, '#141a3a'], [moon, 24, '#141a3a']] as const) {
    g.fillStyle = col;
    g.beginPath();
    f(g, k);
    g.fill();
  }
  const petal = (a: number, R: number, w: number) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(R * 0.35, -w, R * 0.8, -w * 0.8, R, 0); g.bezierCurveTo(R * 0.8, w * 0.8, R * 0.35, w, 0, 0); g.fill(); g.restore(); };
  const bloom = (cx: number, cy: number, R: number, cols: string[], n = 8) => {
    g.save();
    g.translate(cx, cy);
    cols.forEach((c, i) => {
      g.fillStyle = c;
      for (let k = 0; k < n; k++) petal(((k + (i % 2) * 0.5) / n) * TAU, R * (1 - i * 0.28), R * 0.27 * (1 - i * 0.2));
    });
    g.fillStyle = '#ffe08a';
    g.beginPath();
    g.arc(0, 0, R * 0.17, 0, TAU);
    g.fill();
    g.restore();
  };
  /** A vine with leaves on both sides. */
  const vine = (pts: [number, number][], col: string, s = 1) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, b, 0))), n = 40;
    for (const m of [1, -1]) {
      const q = (p: THREE.Vector3) => (m > 0 ? p.x : W - p.x);
      g.strokeStyle = '#e9c15a';
      g.lineWidth = 3.4;
      g.lineCap = 'round';
      g.beginPath();
      curve.getPoints(n).forEach((p, i) => (i ? g.lineTo(q(p), p.y) : g.moveTo(q(p), p.y)));
      g.stroke();
      for (let i = 1; i < 9; i++) {
        const p = curve.getPoint(i / 9), t = curve.getTangent(i / 9), a = Math.atan2(t.y, t.x * m) + (i % 2 ? 0.95 : -0.95);
        g.save();
        g.translate(q(p), p.y);
        g.fillStyle = i % 3 === 0 ? '#fff4d6' : i % 3 === 1 ? col : '#2f9b57';
        petal(a, 25 * s, 8 * s);
        g.restore();
      }
    }
  };
  vine([[238, 138], [196, 124], [160, 160], [128, 150], [96, 192], [58, 206]], '#f6bf26');
  vine([[238, 262], [198, 272], [168, 238], [132, 254], [98, 226], [58, 210]], '#ef6f3a');
  vine([[226, 588], [180, 590], [152, 556], [134, 526], [122, 474], [114, 440]], '#f6bf26', 0.95);
  vine([[214, 524], [186, 520], [168, 532], [150, 512]], '#ef6f3a', 0.7);
  bloom(x, 190, 74, ['#f6bf26', '#c21f33', '#fff4d6', '#c21f33'], 10);
  bloom(x, 548, 62, ['#f6bf26', '#c21f33', '#fff4d6'], 9);
  for (const m of [1, -1]) {
    bloom(x + m * 132, 200, 32, ['#fff4d6', '#ef6f3a', '#f6bf26'], 7);
    bloom(x + m * 112, 540, 25, ['#fff4d6', '#ef6f3a'], 7);
  }
  bloom(x, 64, 22, ['#c21f33', '#f6bf26'], 6);
  g.fillStyle = '#d8a52a';
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.arc(x, 304 + i * 24, 5.5 - (i % 2) * 2, 0, TAU);
    g.fill();
  }
  // Bamboo spine and paper tassels at the wing tips
  g.strokeStyle = '#b98b3e';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x, 20);
  g.lineTo(x, 108);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
let wauMat: THREE.MeshLambertMaterial | null = null;
export const wauMaterial = () => (wauMat ??= new THREE.MeshLambertMaterial({ map: drawWau(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
/** Kites merged into one mesh: centre, facing, backward lean and height. */
export function waus(list: { x: number; y: number; z: number; rot: number; lean?: number; h: number }[]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], m = new THREE.Matrix4(), v = new THREE.Vector3(), nx = 16, ny = 12;
  for (const k of list) {
    m.compose(v.set(k.x, k.y, k.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-(k.lean ?? 0), k.rot, 0, 'YXZ')), new THREE.Vector3(k.h, k.h, k.h));
    const o = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const a = i / nx - 0.5, b = j / ny - 0.5;
      // The wings bow back under the string's pull
      v.set(a * (W / H), b, -a * a * 0.42 - b * b * 0.1).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      uv.push(i / nx, j / ny);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const p = o + j * (nx + 1) + i;
      idx.push(p, p + 1, p + nx + 1, p + 1, p + nx + 2, p + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, wauMaterial());
  o.castShadow = true;
  return o;
}

/* ---------------------------------------------------------------- Batik on the line */
/** Finished cloths hung to dry. The one by the entrance shows the player's own work. */
export class Cloths {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private c = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private rest: Float32Array;
  constructor(list: { x: number; y: number; z: number; rot: number; w: number; h: number; pic: number }[]) {
    // Five pictures in one sheet: four samples, then the player's
    this.c.width = 1024;
    this.c.height = 1024;
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    MOTIFS.forEach((m, i) => this.put(i, sample(m.id)));
    this.put(4, null);
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], nx = 14, ny = 8;
    for (const k of list) {
      const o = pos.length / 3, c = Math.cos(k.rot), s = Math.sin(k.rot), [u0, v0] = this.slot(k.pic);
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const a = (i / nx - 0.5) * k.w, b = j / ny, fold = Math.sin((i / nx) * 14 + k.x) * 0.05 * (0.3 + b * 0.7);
        pos.push(k.x + a * c + fold * s, k.y - b * k.h - Math.sin((i / nx) * Math.PI) * 0.03, k.z - a * s + fold * c);
        uv.push((u0 + 6 + (i / nx) * 500) / 1024, 1 - (v0 + 4 + b * 312) / 1024);
      }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const p = o + j * (nx + 1) + i;
        idx.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.rest = new Float32Array(pos);
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: this.tex, side: THREE.DoubleSide }));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  private slot(i: number): [number, number] {
    return [(i % 2) * 512, Math.floor(i / 2) * 320];
  }
  private put(i: number, p: Painting | null) {
    const g = this.c.getContext('2d')!, [x, y] = this.slot(i);
    g.drawImage(new Cloth(p ? motif(p.m) : MOTIFS[1], p?.c ?? null).canvas, x, y, 512, 320);
    this.tex.needsUpdate = true;
  }
  /** Hang up what the player painted. */
  show(p: Painting | null) {
    this.put(4, p);
  }
  readonly wave: Anim = (t) => {
    const a = this.mesh.geometry.attributes.position as THREE.BufferAttribute, r = this.rest, row = 15 * 9;
    for (let i = 0; i < a.count; i++) {
      const j = Math.floor((i % row) / 15) / 8, x = r[i * 3], z = r[i * 3 + 2];
      a.setZ(i, z + Math.sin(t * 1.6 + x * 1.9 + z) * 0.055 * j);
    }
    a.needsUpdate = true;
  };
}

/** Wooden studio with no walls, so the painting tables and cloths show from the street. */
export function studio(ch: Chunk, k: Build, x: number, z: number) {
  const g = ch.solid, wood = 0x8a5a34, dark = 0x5f3b20, cream = 0xf5ecd8;
  ch.at(x, 0.12, z, 0, () => {
    g.box(0, 0, 0, 9.6, 0.16, 5.6, 0xb98a5a, { top: 0xc99c6a });
    for (const sx of [-4.4, -1.5, 1.5, 4.4]) for (const sz of [-2.4, 2.4]) {
      g.cyl(sx, 0.16, sz, 0.11, 0.1, 2.85, wood, 12);
      g.cyl(sx, 0.16, sz, 0.17, 0.15, 0.22, dark, 12);
    }
    for (const sz of [-2.4, 2.4]) g.box(0, 2.95, sz, 9.6, 0.2, 0.18, dark);
    for (const sx of [-4.4, 4.4]) g.box(sx, 2.95, 0, 0.18, 0.2, 5.2, dark);
    g.gable(0, 3.15, 0, 11, 1.9, 7, 0xa34a2c, cream);
    // Two frames with cloth stretched on them, dye pots and a wax stove
    for (const sx of [-2.6, 2.2]) {
      for (const [ax, az] of [[-0.95, -0.6], [0.95, -0.6], [-0.95, 0.6], [0.95, 0.6]]) g.box(sx + ax, 0.16, az + 0.4, 0.08, 0.72, 0.08, wood);
      for (const s of [-1, 1]) {
        g.box(sx, 0.86, 0.4 + s * 0.62, 2.06, 0.07, 0.07, wood);
        g.box(sx + s * 1, 0.86, 0.4, 0.07, 0.07, 1.3, wood);
      }
    }
    const dyes = [0xd8283c, 0xf6bf26, 0x1f6cc0, 0x2f9b57, 0x7a3c9e];
    g.box(-0.2, 0.16, -1.5, 2.2, 0.7, 0.6, wood, { top: 0xa87348 });
    dyes.forEach((c, i) => {
      g.lathe(-1 + i * 0.4, 0.86, -1.5, [[0.09, 0], [0.13, 0.04], [0.14, 0.15], [0.125, 0.17]], 0xe8e2d4, { seg: 18, smooth: true, cap: false });
      g.disc(-1 + i * 0.4, 1, -1.5, 0.12, 18, c);
    });
    ch.glow.box(0, 2.86, 0, 6, 0.06, 0.12, 0xfff1cf);
    ch.lightPool(0, 0.4, 5.6, 0xffdfae, 0.2);
  });
  ch.sign('STUDIO BATIK', x, 3.86, z + 3.52, 4.2, 1.0);
  for (const sx of [-4.4, 4.4]) for (const sz of [-2.4, 2.4]) k.col.circle(x + sx, z + sz, 0.2);
  k.col.box(x - 2.6, z + 0.4, 2.1, 1.4, 1);
  k.col.box(x + 2.2, z + 0.4, 2.1, 1.4, 1);
  k.col.box(x - 0.2, z - 1.5, 2.2, 0.7, 1);
  const cloths = new Cloths([
    { x: x - 2.95, y: 2.9, z: z + 2.42, rot: 0, w: 2.5, h: 1.45, pic: 0 }, { x: x + 2.95, y: 2.9, z: z + 2.42, rot: 0, w: 2.5, h: 1.45, pic: 4 },
    { x: x - 2.95, y: 2.9, z: z - 2.42, rot: Math.PI, w: 2.5, h: 1.45, pic: 1 }, { x: x, y: 2.9, z: z - 2.42, rot: Math.PI, w: 2.5, h: 1.45, pic: 2 }, { x: x + 2.95, y: 2.9, z: z - 2.42, rot: Math.PI, w: 2.5, h: 1.45, pic: 3 },
    { x: x - 4.42, y: 2.9, z: z, rot: -Math.PI / 2, w: 2.3, h: 1.4, pic: 3 }, { x: x + 4.42, y: 2.9, z: z, rot: Math.PI / 2, w: 2.3, h: 1.4, pic: 2 },
  ]);
  cloths.mesh.name = 'batik';
  cloths.mesh.userData.cloths = cloths;
  // Cloth on the frames lies flat, half painted
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.18).rotateX(-Math.PI / 2), cloths.mesh.material), two = flat.clone();
  flat.position.set(x - 2.6, 1.06, z + 0.4);
  two.position.set(x + 2.2, 1.06, z + 0.4);
  for (const [m, i] of [[flat, 0], [two, 2]] as const) {
    m.geometry = m.geometry.clone();
    const uv = m.geometry.attributes.uv as THREE.BufferAttribute;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, ((i % 2) * 512 + 6 + uv.getX(n) * 500) / 1024, 1 - (Math.floor(i / 2) * 320 + 4 + (1 - uv.getY(n)) * 312) / 1024);
    m.receiveShadow = true;
  }
  k.root.add(cloths.mesh, flat, two);
  k.anims.push(cloths.wave);
}

/** Craft stall with real goods on the counter. */
export function craftStall(ch: Chunk, k: Build, x: number, z: number, rot: number, sign: string, awning: number, goods: string[]) {
  stall(ch, k, x, z, rot, sign, awning, false);
  const r = new Rng(Math.round(z * 7)), tone: Record<string, number[]> = { labu: [0x22262b, 0x5a2f1c, 0x22262b], gasing: [0xc21f33, 0x1f6cc0, 0x2f9b57, 0x7a4b1c], raga: [0xffffff], kompang: [0xffffff], congkak: [0xffffff] };
  ch.at(x, 0.12, z, rot, () => {
    let u = -1.12;
    for (let i = 0; u < 1.1; i++) {
      const g = goods[i % goods.length], w = g === 'congkak' ? 0.62 : g === 'kompang' ? 0.36 : 0.3;
      ch.stamp(g + '/far', u + w / 2 - 0.1, COUNTER + (g === 'raga' ? 0.115 : g === 'kompang' ? 0.165 : 0), 0.34 + r.range(-0.03, 0.05), g === 'kompang' ? r.range(-0.2, 0.2) : r.range(0, 0.5), r.pick(tone[g]), 'fine', g === 'congkak' ? 0.62 : 1);
      u += w;
    }
    // A few bigger pieces stand at the back
    for (let i = 0; i < 4; i++) {
      const g = goods[(i + 1) % goods.length], s = g === 'congkak' ? 0.8 : 1.4;
      ch.stamp(g + '/far', -0.95 + i * 0.63, COUNTER + (g === 'raga' ? 0.115 : g === 'kompang' ? 0.165 : 0) * s, -0.12, r.range(-0.3, 0.3), r.pick(tone[g]), 'fine', s);
    }
  });
}
const COUNTER = 0.9;
