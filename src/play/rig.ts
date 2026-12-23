import * as THREE from 'three';
import { clamp } from '../core/util';

export type Pose = 'move' | 'air' | 'skate' | 'crouch' | 'grind' | 'bike' | 'kart' | 'bail' | 'cheer' | 'peace' | 'eat' | 'sit';

/** Joint channels, all in radians except the vertical hip offset. */
export interface Rig {
  /** Hip offsets: up and forward. */
  hip: number; hz: number; yaw: number; pitch: number; roll: number; torsoX: number; torsoY: number; headX: number; headY: number;
  aLx: number; aLz: number; fL: number; aRx: number; aRz: number; fR: number;
  lLx: number; lLz: number; sL: number; lRx: number; lRz: number; sR: number;
}
export const REST: Rig = { hip: 0, hz: 0, yaw: 0, pitch: 0, roll: 0, torsoX: 0, torsoY: 0, headX: 0, headY: 0, aLx: 0, aLz: 0.12, fL: -0.15, aRx: 0, aRz: -0.12, fR: -0.15, lLx: 0, lLz: 0.02, sL: 0.03, lRx: 0, lRz: -0.02, sR: 0.03 };

/** Target joint angles for a pose. `phase` is the stride or pedal angle, `k` a pose-specific amount. */
export function poseRig(pose: Pose, t: number, phase: number, speed = 0, steer = 0, k = 0): { g: Rig; lam: number } {
  const g: Rig = { ...REST };
  let lam = 14;
  switch (pose) {
    case 'move': {
      const run = clamp((speed - 2.5) / 4, 0, 1), mv = clamp(speed / 2, 0, 1);
      const s = Math.sin(phase), c = Math.cos(phase), A = mv * (0.5 + run * 0.45), B = mv * (0.65 + run * 0.85);
      g.lLx = -s * A;
      g.lRx = s * A;
      g.sL = 0.06 + Math.max(0, c) * B;
      g.sR = 0.06 + Math.max(0, -c) * B;
      g.aLx = s * A * 0.95;
      g.aRx = -s * A * 0.95;
      g.fL = g.fR = -0.2 - run * 1.25;
      g.torsoX = run * 0.2;
      g.torsoY = -s * 0.12 * mv;
      g.hip = Math.abs(c) * (0.03 + run * 0.05) * mv - mv * 0.03 + (1 - mv) * Math.sin(t * 2) * 0.006;
      g.aLz += (1 - mv) * Math.sin(t * 2) * 0.02;
      g.headY = (1 - mv) * Math.sin(t * 0.6) * 0.35;
      lam = 24;
      break;
    }
    case 'air':
      Object.assign(g, { lLx: -0.7, sL: 1, lRx: 0.15, sR: 0.7, aLx: -0.5, aRx: -0.5, aLz: 1.2, aRz: -1.2, torsoX: 0.12 });
      break;
    case 'skate':
    case 'crouch':
    case 'grind': {
      const low = pose === 'crouch' ? 1 : pose === 'grind' ? 0.55 : 0.12 + clamp(speed / 14, 0, 1) * 0.28;
      // k > 0 while pushing: turn forward and swing the back leg.
      // Feet square across the deck with flat soles; hips sit back as the knees bend.
      const a = 0.42 + low * 0.72;
      g.yaw = -1.52;
      g.headY = 1.02;
      g.torsoY = 0.45;
      g.hip = -0.4 * (2 - Math.cos(a) - Math.cos(a * 0.12));
      g.hz = -0.4 * (Math.sin(a) - Math.sin(a * 0.12)) - 0.03;
      g.lLz = 0.15;
      g.lRz = -0.15;
      g.lLx = g.lRx = -a;
      g.sL = g.sR = a * 1.12;
      g.torsoX = 0.26 + low * 0.42;
      g.aLz = 0.75 + low * 0.35;
      g.aRz = -0.75 - low * 0.35;
      g.aLx = -0.15;
      g.aRx = 0.1;
      g.fL = g.fR = -0.4;
      g.roll = -steer * 0.28;
      if (k > 0) {
        const s = Math.sin(t * 7.5);
        Object.assign(g, { yaw: -0.4, headY: 0.35, torsoY: 0.1, hip: -0.1, hz: -0.06, torsoX: 0.34, lLz: 0.02, lLx: -0.7, sL: 0.55, lRz: -0.1 });
        g.lRx = 0.1 + s * 0.6;
        g.sR = 0.1 + Math.max(0, -s) * 0.5;
      }
      break;
    }
    case 'bike': {
      const s = Math.sin(phase), c = Math.cos(phase);
      Object.assign(g, { hip: 0.12, torsoX: 0.62, headX: -0.45, aLx: -0.288, aRx: -0.288, aLz: 0.47, aRz: -0.47, fL: -1.644, fR: -1.644, roll: -steer * 0.3 });
      g.lLx = -0.95 - s * 0.38;
      g.sL = 1.05 + c * 0.42;
      g.lRx = -0.95 + s * 0.38;
      g.sR = 1.05 - c * 0.42;
      lam = 30;
      break;
    }
    case 'kart':
      Object.assign(g, { hip: -0.5, torsoX: -0.18, headX: 0.12, headY: steer * 0.3, lLx: -1.35, lRx: -1.35, sL: 0.35, sR: 0.35, lLz: 0.12, lRz: -0.12, aLx: -0.874 + steer * 0.1, aRx: -0.874 - steer * 0.1, aLz: 0.005, aRz: -0.005, fL: -0.685, fR: -0.685, roll: steer * 0.08 });
      break;
    case 'bail':
      Object.assign(g, { hip: -0.55, pitch: 1.35, aLx: -2.4, aRx: -2.2, aLz: 0.5, aRz: -0.6, lLx: 0.3, sL: 0.5, lRx: -0.4, sR: 0.9 });
      break;
    case 'cheer': {
      const b = Math.abs(Math.sin(t * 7));
      Object.assign(g, { hip: b * 0.12, aLz: 2.7, aRz: -2.7, fL: -0.3, fR: -0.3, lLx: -b * 0.15, sL: b * 0.3, lRx: -b * 0.15, sR: b * 0.3 });
      break;
    }
    case 'peace':
      Object.assign(g, { aRx: -2.2, aRz: -0.35, fR: -0.9, headX: -0.05, roll: 0.05, aLz: 0.35, fL: -0.9, lLz: 0.08 });
      break;
    case 'eat':
      Object.assign(g, { aRx: -0.9, fR: -1.75 + Math.sin(t * 5) * 0.25, headX: 0.12, aLx: -0.6, fL: -1.2 });
      break;
    case 'sit':
      Object.assign(g, { hip: -0.36, lLx: -1.5, lRx: -1.5, sL: 1.45, sR: 1.45, aLx: -0.5, aRx: -0.5, fL: -0.5, fR: -0.5 });
      break;
  }
  return { g, lam };
}
/** How fast the stride or pedal angle turns. */
export const stride = (pose: Pose, speed: number) => (pose === 'bike' ? speed * 1.05 : pose === 'move' ? speed * (1.75 - clamp((speed - 2.5) / 4, 0, 1) * 0.55) : 0);

/* Skeleton: the same numbers as tools/models/people.mjs. */
export const BONES = 11;
const HIP = 0.84, ARM = 0.6;
const m = () => new THREE.Matrix4();
const T = (x: number, y: number, z: number) => m().makeTranslation(x, y, z);
const bind = [T(0, HIP, 0), T(0, HIP, 0), T(0, 1.44, 0)];
for (const s of [1, -1]) {
  const a = T(s * 0.185, 1.335, -0.01).multiply(m().makeRotationZ(s * ARM));
  bind.push(a, a.clone().multiply(T(0, -0.27, 0)));
}
for (const s of [1, -1]) bind.push(T(s * 0.1, HIP, 0), T(s * 0.1, 0.44, 0));
const inverse = bind.map((b) => b.clone().invert());
const w = Array.from({ length: BONES }, m), e = new THREE.Euler(), M = m(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion();
const joint = (i: number, parent: THREE.Matrix4 | null, x: number, y: number, z: number, rx: number, ry: number, rz: number, order: THREE.EulerOrder = 'XYZ') => {
  M.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, order)), one);
  parent ? w[i].multiplyMatrices(parent, M) : w[i].copy(M);
};
/** Turn joint angles into skinning matrices, three rows of four numbers per bone. `root` places the figure in the world. */
export function solve(r: Rig, out: Float32Array, at = 0, hipZ = 0, root: THREE.Matrix4 | null = null) {
  joint(0, root, 0, HIP + r.hip, hipZ + r.hz, 0, 0, 0);
  joint(1, w[0], 0, 0, 0, r.torsoX, r.torsoY, 0);
  joint(2, w[1], 0, 0.6, 0, r.headX - r.torsoX * 0.5, r.headY, 0, 'YXZ');
  joint(3, w[1], 0.185, 0.495, -0.01, r.aLx, 0, r.aLz);
  joint(4, w[3], 0, -0.27, 0, r.fL, 0, 0);
  joint(5, w[1], -0.185, 0.495, -0.01, r.aRx, 0, r.aRz);
  joint(6, w[5], 0, -0.27, 0, r.fR, 0, 0);
  joint(7, w[0], 0.1, 0, 0, r.lLx, 0, r.lLz);
  joint(8, w[7], 0, -0.4, 0, r.sL, 0, 0);
  joint(9, w[0], -0.1, 0, 0, r.lRx, 0, r.lRz);
  joint(10, w[9], 0, -0.4, 0, r.sR, 0, 0);
  for (let i = 0; i < BONES; i++) {
    const a = M.multiplyMatrices(w[i], inverse[i]).elements, o = at + i * 12;
    for (let row = 0; row < 3; row++) for (let c = 0; c < 4; c++) out[o + row * 4 + c] = a[c * 4 + row];
  }
}
