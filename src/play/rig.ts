import * as THREE from 'three';
import { clamp } from '../core/util';

export type Pose = 'motor' | 'move' | 'air' | 'skate' | 'crouch' | 'grind' | 'bike' | 'scoot' | 'kart' | 'bail' | 'cheer' | 'peace' | 'eat' | 'sit' | 'gitar' | 'kompang' | 'clap' | 'ready' | 'sepak' | 'lutut' | 'tanduk' | 'dive' | 'payung' | 'tarik' | 'kayuh' | 'manual' | 'indy' | 'lelah' | 'masak' | 'hidang' | 'lambai' | 'naik' | 'lontar' | 'tidur';

/** Joint channels, all in radians except the vertical hip offset. */
export interface Rig {
  /** Hip offsets: up and forward. */
  hip: number; hz: number; yaw: number; pitch: number; roll: number; torsoX: number; torsoY: number; headX: number; headY: number;
  aLx: number; aLz: number; fL: number; aRx: number; aRz: number; fR: number;
  /** Twist of each upper arm about its own length. */
  aLy: number; aRy: number;
  lLx: number; lLz: number; sL: number; lRx: number; lRz: number; sR: number;
}
export const REST: Rig = { hip: 0, hz: 0, yaw: 0, pitch: 0, roll: 0, torsoX: 0, torsoY: 0, headX: 0, headY: 0, aLx: 0, aLz: 0.12, fL: -0.15, aRx: 0, aRz: -0.12, fR: -0.15, lLx: 0, lLz: 0.02, sL: 0.03, lRx: 0, lRz: -0.02, sR: 0.03, aLy: 0, aRy: 0 };

/** Where the scooter's deck is, and how far its bars turn. */
export const SCOOT = { deck: 0.178, turn: 0.42 };
/** Height of the hip joint. */
const HIP = 0.84;
const vS = new THREE.Vector3(), vD = new THREE.Vector3(), vP = new THREE.Vector3(), vE = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vX = new THREE.Vector3(), mB = new THREE.Matrix4(), eB = new THREE.Euler();
const UPPER = 0.27, LOWER = 0.32;
/** Bend one arm so the palm lands on a point, given as if the figure stood upright at the origin. The elbow falls out to the side by `out` and down by `down`. */
export function reach(g: Rig, left: boolean, x: number, y: number, z: number, out = 0.5, down = 1, back = 0.35) {
  const s = left ? 1 : -1;
  vS.set(s * 0.185, 0.495, -0.01);
  vD.set(x, y - HIP, z).sub(vS);
  const L = clamp(vD.length(), 0.12, UPPER + LOWER - 0.003), a = (UPPER * UPPER + L * L - LOWER * LOWER) / (2 * L);
  vD.normalize();
  vP.set(s * out, -down, -back);
  vP.addScaledVector(vD, -vP.dot(vD)).normalize();
  vE.copy(vD).multiplyScalar(a).addScaledVector(vP, Math.sqrt(Math.max(0, UPPER * UPPER - a * a)));
  vA.copy(vE).normalize();
  vB.copy(vD).multiplyScalar(L).sub(vE).normalize();
  const c = clamp(vA.dot(vB), -1, 1);
  vB.addScaledVector(vA, -c).normalize();
  vA.negate();
  vX.crossVectors(vA, vB);
  eB.setFromRotationMatrix(mB.makeBasis(vX, vA, vB), 'XZY');
  const f = -Math.acos(c);
  if (left) (g.aLx = eB.x), (g.aLy = eB.y), (g.aLz = eB.z), (g.fL = f);
  else (g.aRx = eB.x), (g.aRy = eB.y), (g.aRz = eB.z), (g.fR = f);
}

/** Target joint angles for a pose. `phase` is the stride or pedal angle, `k` a pose-specific amount. */
export function poseRig(pose: Pose, t: number, phase: number, speed = 0, steer = 0, k = 0): { g: Rig; lam: number } {
  const g: Rig = { ...REST };
  let lam = 14;
  switch (pose) {
    case 'move': {
      const run = clamp((speed - 2.5) / 4, 0, 1), mv = clamp(speed / 2, 0, 1), fast = clamp((speed - 6.4) / 3.6, 0, 1);
      const s = Math.sin(phase), c = Math.cos(phase), A = mv * (0.5 + run * 0.45 + fast * 0.2), B = mv * (0.65 + run * 0.85 + fast * 0.35);
      g.lLx = -s * A;
      g.lRx = s * A;
      g.sL = 0.06 + Math.max(0, c) * B;
      g.sR = 0.06 + Math.max(0, -c) * B;
      g.aLx = s * A * 0.95;
      g.aRx = -s * A * 0.95;
      g.fL = g.fR = -0.2 - run * 1.25;
      g.torsoX = run * 0.2 + fast * 0.12;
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
      // On a race bike he folds down onto the hoods.
      if (k > 0.5) {
        Object.assign(g, { hip: 0.12, torsoX: 0.95, headX: -0.74, roll: -steer * 0.3 });
        reach(g, true, 0.205, 1.457, 0.37, 0.7, 1, 0.1);
        reach(g, false, -0.205, 1.457, 0.37, 0.7, 1, 0.1);
      } else Object.assign(g, { hip: 0.12, torsoX: 0.62, headX: -0.45, aLx: -0.288, aRx: -0.288, aLz: 0.47, aRz: -0.47, fL: -1.644, fR: -1.644, roll: -steer * 0.3 });
      g.lLx = -0.95 - s * 0.38;
      g.sL = 1.05 + c * 0.42;
      g.lRx = -0.95 + s * 0.38;
      g.sR = 1.05 - c * 0.42;
      lam = 30;
      break;
    }
    // Standing on the deck, one foot behind the other, hands following the bars as they turn.
    case 'scoot': {
      const v = clamp(speed / 13, 0, 1), b = Math.sin(t * 17) * 0.004 * v, a = steer * SCOOT.turn;
      Object.assign(g, { hip: -0.012 - v * 0.03 + b, hz: -0.1 - v * 0.02, torsoX: 0.07 + v * 0.05, headX: -0.05 - v * 0.05, headY: steer * 0.35, lLx: -0.46 - v * 0.05, sL: 0.42 + v * 0.07, lRx: 0.05 - v * 0.1, sR: 0.1 + v * 0.14, lLz: -0.045, lRz: 0.045, torsoY: steer * 0.12 });
      // The grips swing round the steering column, which stands a little ahead of them.
      const y = 1.158 - SCOOT.deck + 0.075 + v * 0.045, C = Math.cos(a), S = Math.sin(a), x = 0.205, z = -0.145;
      reach(g, true, x * C + z * S, y, 0.412 - x * S + z * C - g.hz, 0.75, 0.8, 0.2);
      reach(g, false, -x * C + z * S, y, 0.412 + x * S + z * C - g.hz, 0.75, 0.8, 0.2);
      lam = 18;
      break;
    }
    // Astride a kapcai, knees out, leaning with it.
    case 'motor': {
      const b = Math.sin(t * 23) * 0.003 * clamp(speed / 6, 0, 1), f = clamp(speed / 14, 0, 1);
      Object.assign(g, { hip: 0.02 + b, hz: -0.18, torsoX: 0.18 + f * 0.1, headX: -0.06 - f * 0.08, headY: steer * 0.3, aLx: -1.003 - f * 0.06, aRx: -1.003 - f * 0.06, aLz: 0.248, aRz: -0.248, fL: -0.412, fR: -0.412, lLx: -1.12, lRx: -1.12, lLz: 0.22, lRz: -0.22, sL: 1.32, sR: 1.32 });
      lam = 16;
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
    // `k` is how hard the last strum landed, 1 fading to 0.
    case 'gitar': {
      const b = Math.sin(t * 5.2);
      Object.assign(g, { torsoX: 0.05, torsoY: -0.1 + b * 0.03, headX: 0.16 + k * 0.06, headY: 0.18, hip: -0.012 - Math.abs(b) * 0.012, lLz: 0.1, lRz: -0.1, lLx: -0.06, sL: 0.1 + Math.max(0, b) * 0.1, roll: b * 0.012 });
      reach(g, true, 0.47 - Math.abs(steer) * 0.1, 1.235 - Math.abs(steer) * 0.03, 0.2, 0.55, 1, 0.1);
      reach(g, false, -0.01, 1.085 - k * 0.075, 0.262, 0.9, 0.5, 0.5);
      lam = 30;
      break;
    }
    case 'kompang': {
      const b = Math.sin(t * 5.2);
      Object.assign(g, { torsoX: 0.04, headX: 0.1, headY: 0.35, hip: -0.012 - Math.abs(b) * 0.014, lLz: 0.1, lRz: -0.1, torsoY: b * 0.05 });
      reach(g, true, 0.18, 1.12, 0.22, 0.6);
      reach(g, false, -0.06 - (1 - k) * 0.1, 1.2, 0.3 + (1 - k) * 0.12, 0.8, 0.6);
      lam = 34;
      break;
    }
    case 'clap': {
      const b = Math.sin(t * 11), d = 0.045 + Math.max(0, b) * 0.13;
      Object.assign(g, { headX: -0.06, hip: -Math.abs(Math.sin(t * 5.5)) * 0.012, torsoY: Math.sin(t * 1.3) * 0.08 });
      reach(g, true, d, 1.2, 0.3, 0.7);
      reach(g, false, -d, 1.2, 0.3, 0.7);
      lam = 40;
      break;
    }
    case 'ready': {
      const b = Math.sin(t * 9);
      Object.assign(g, { hip: -0.07 + b * 0.012, hz: -0.04, torsoX: 0.2, headX: -0.22, lLz: 0.14, lRz: -0.14, lLx: -0.36, lRx: -0.36, sL: 0.55, sR: 0.55, aLx: -0.25, aRx: -0.25, aLz: 0.55, aRz: -0.55, fL: -0.7, fR: -0.7 });
      break;
    }
    // `k` runs 0 to 1 and back through the kick.
    case 'sepak':
      Object.assign(g, { hip: k * 0.05, torsoX: 0.12 - k * 0.2, torsoY: -k * 0.25, headX: 0.35, lRx: -0.95 * k, lRz: -0.12 - 0.62 * k, sR: 0.35 + 1.15 * k, lLx: -0.12, sL: 0.22, aLx: -0.35, aLz: 0.7 + k * 0.75, aRx: 0.3 * k, aRz: -0.6 - k * 0.5, fL: -0.5, fR: -0.5 });
      lam = 30;
      break;
    case 'lutut':
      Object.assign(g, { hip: k * 0.08, torsoX: 0.04, headX: 0.3, lRx: -0.2 - 1.45 * k, sR: 0.3 + 1.4 * k, lLx: -0.06, sL: 0.14, aLx: -0.5, aLz: 0.6 + k * 0.6, aRz: -0.6 - k * 0.6, fL: -0.7, fR: -0.7 });
      lam = 30;
      break;
    case 'tanduk':
      Object.assign(g, { hip: k * 0.2, torsoX: -0.16 + k * 0.36, headX: -0.55 + k * 0.6, lLx: -0.15 - k * 0.35, lRx: -0.1 + k * 0.3, sL: 0.3 + k * 0.5, sR: 0.3 + k * 0.6, aLx: -0.4, aRx: -0.4, aLz: 0.9, aRz: -0.9, fL: -0.6, fR: -0.6 });
      lam = 30;
      break;
    // Face to the ground, arched, arms and shins spread to the wind.
    case 'dive': {
      const w = Math.sin(t * 15) * 0.05;
      Object.assign(g, { pitch: 1.32, roll: -steer * 0.45, torsoX: -0.3, headX: -0.75, lLx: 0.12, lRx: 0.12, lLz: 0.36, lRz: -0.36, sL: 0.75 + w, sR: 0.75 - w, aLx: -0.35, aRx: -0.35, aLz: 1.62 + w, aRz: -1.62 + w, fL: -1.05, fR: -1.05 });
      lam = 9;
      break;
    }
    // Hanging under the canopy: `steer` pulls one toggle down, `k` pulls both.
    case 'payung': {
      const s = Math.sin(t * 1.7) * 0.06, l = clamp(steer, 0, 1), r = clamp(-steer, 0, 1);
      Object.assign(g, { torsoX: -0.06, headX: 0.22 + k * 0.1, headY: -steer * 0.25, lLx: -0.42 + s - k * 0.3, lRx: -0.3 - s - k * 0.3, sL: 0.5 + s, sR: 0.62 - s, lLz: 0.06, lRz: -0.06, roll: -steer * 0.12 });
      reach(g, true, 0.29, 1.83 - l * 0.45 - k * 0.5, 0.12 + k * 0.1, 0.8, 0.4, 0);
      reach(g, false, -0.29, 1.83 - r * 0.45 - k * 0.5, 0.12 + k * 0.1, 0.8, 0.4, 0);
      lam = 8;
      break;
    }
    // Right hand lifts the pouring mug by `k`, left hand slides the catching mug by `steer`.
    case 'tarik':
      Object.assign(g, { torsoX: 0.1 - k * 0.14, torsoY: -0.12, headX: 0.24 - k * 0.34, headY: 0.16, lLz: 0.1, lRz: -0.1, roll: -k * 0.03 });
      reach(g, false, -0.24 - k * 0.06, 1.16 + k * 0.7, 0.33 - k * 0.12, 0.9, 0.7, 0.2);
      reach(g, true, 0.1 + steer * 0.26, 0.98 - k * 0.06, 0.42, 0.7, 0.9, 0.2);
      lam = 20;
      break;
    case 'kayuh': {
      const s = Math.sin(phase), c = Math.cos(phase);
      Object.assign(g, { hip: -0.4, torsoX: -0.1, headX: 0.06, headY: steer * 0.3, lLx: -1.42 - s * 0.16, lRx: -1.42 + s * 0.16, sL: 0.72 + c * 0.28, sR: 0.72 - c * 0.28, lLz: 0.08, lRz: -0.08 });
      reach(g, true, 0.13, 1.1 + steer * 0.03, 0.5 + steer * 0.05, 0.7);
      reach(g, false, -0.13, 1.1 - steer * 0.03, 0.5 - steer * 0.05, 0.7);
      lam = 20;
      break;
    }
    // Weight over the tail, arms out for balance.
    case 'manual': {
      const w = Math.sin(t * 6.3) * 0.1, a = 0.62;
      Object.assign(g, { yaw: -1.52, headY: 1.02, torsoY: 0.4, hip: -0.4 * (2 - Math.cos(a) - Math.cos(a * 0.12)) + 0.03, hz: -0.4 * (Math.sin(a) - Math.sin(a * 0.12)) - 0.03, lLz: 0.15, lRz: -0.15, lLx: -a, lRx: -a, sL: a * 1.12, sR: a * 1.12, torsoX: 0.3, aLz: 1.35 + w, aRz: -1.35 + w, aLx: -0.1, aRx: 0.1, fL: -0.25, fR: -0.25, roll: 0.2 + w * 0.3 });
      lam = 12;
      break;
    }
    // Knees up, back hand on the edge of the board.
    case 'indy': {
      const a = 1.5;
      Object.assign(g, { yaw: -1.52, headY: 0.95, torsoY: 0.3, hip: -0.4 * (2 - Math.cos(a) - Math.cos(a * 0.12)), hz: -0.4 * (Math.sin(a) - Math.sin(a * 0.12)) - 0.03, lLz: 0.15, lRz: -0.15, lLx: -a, lRx: -a, sL: a * 1.12, sR: a * 1.12, torsoX: 0.95, aLz: 2.2, aLx: -0.2, aRx: -0.75, aRz: -0.1, fL: -0.3, fR: -0.12 });
      lam = 22;
      break;
    }
    // Out of breath: hands on knees.
    case 'lelah': {
      const b = Math.sin(t * 5.5);
      Object.assign(g, { hip: -0.05, hz: -0.1, torsoX: 0.86 + b * 0.035, headX: -0.1 + b * 0.04, lLz: 0.1, lRz: -0.1, lLx: -0.4, lRx: -0.4, sL: 0.56, sR: 0.56 });
      reach(g, true, 0.15, 0.97, 0.3, 0.9, 0.6, 0.3);
      reach(g, false, -0.15, 0.97, 0.3, 0.9, 0.6, 0.3);
      lam = 7;
      break;
    }
    // Busy behind a counter: `steer` is where the right hand works, `k` how hard it presses.
    case 'masak': {
      const b = Math.sin(t * 7) * 0.02;
      Object.assign(g, { torsoX: 0.16 + k * 0.08, headX: 0.34, headY: -steer * 0.3, torsoY: -steer * 0.25, lLz: 0.1, lRz: -0.1 });
      reach(g, true, 0.24, 1.06, 0.36, 0.7, 0.9, 0.2);
      reach(g, false, -0.16 + steer * 0.2, 1.1 - k * 0.09 + b, 0.44, 0.8, 0.8, 0.2);
      lam = 16;
      break;
    }
    // Carrying a tray at chest height, walking if there is speed.
    case 'hidang': {
      const mv = clamp(speed / 2, 0, 1), s = Math.sin(phase), c = Math.cos(phase);
      Object.assign(g, { lLx: -s * 0.55 * mv, lRx: s * 0.55 * mv, sL: 0.06 + Math.max(0, c) * 0.8 * mv, sR: 0.06 + Math.max(0, -c) * 0.8 * mv, hip: Math.abs(c) * 0.03 * mv - mv * 0.03, headX: 0.06 });
      reach(g, true, 0.19, 1.13, 0.33, 0.7);
      reach(g, false, -0.19, 1.13, 0.33, 0.7);
      lam = 22;
      break;
    }
    // Waving people over; `k` holds the flyer out instead.
    case 'lambai': {
      const w = Math.sin(t * 9) * 0.35;
      Object.assign(g, { torsoY: -0.1, headY: steer * 0.5, lLz: 0.07, lRz: -0.07, hip: Math.abs(Math.sin(t * 4.5)) * 0.015 });
      if (k > 0.5) reach(g, false, -0.16 + steer * 0.18, 1.22, 0.48, 0.6);
      else Object.assign(g, { aRx: -0.35, aRz: -2.35 + w * 0.4, fR: -0.5 + w * 0.6 });
      reach(g, true, 0.17, 1.12, 0.26, 0.6);
      lam = 14;
      break;
    }
    // Climbing steps.
    case 'naik': {
      const s = Math.sin(phase), c = Math.cos(phase), mv = clamp(speed / 1.4, 0, 1), f = clamp(speed / 5, 0, 1);
      Object.assign(g, { torsoX: 0.2 + f * 0.18, headX: -0.18, lLx: -0.32 - s * 0.62 * mv, lRx: -0.32 + s * 0.62 * mv, sL: 0.42 + Math.max(0, c) * 0.85 * mv, sR: 0.42 + Math.max(0, -c) * 0.85 * mv, aLx: s * 0.75 * mv, aRx: -s * 0.75 * mv, fL: -0.9 - f * 0.5, fR: -0.9 - f * 0.5, hip: -0.05 + Math.abs(c) * 0.045 * mv });
      lam = 24;
      break;
    }
    // Throwing a dart: `k` 0 drawn back, 1 released.
    case 'lontar':
      Object.assign(g, { torsoY: 0.45 - k * 0.5, headY: -0.35 + k * 0.4, lLz: 0.1, lRz: -0.1, lLx: -0.18, sL: 0.14, lRx: 0.14, sR: 0.1 });
      reach(g, false, -0.2 + steer * 0.1, 1.5 - k * 0.05, 0.02 + k * 0.5, 0.9, 0.2, 0.2);
      reach(g, true, 0.22, 1.1, 0.2, 0.6);
      lam = 26;
      break;
    case 'tidur':
      Object.assign(g, { hip: -0.62, pitch: -1.5, aLx: -0.3, aRx: -0.3, aLz: 0.3, aRz: -0.3, fL: -1.2, fR: -1.2, headX: 0.1 });
      break;
    case 'sit':
      Object.assign(g, { hip: -0.36, lLx: -1.5, lRx: -1.5, sL: 1.45, sR: 1.45, aLx: -0.5, aRx: -0.5, fL: -0.5, fR: -0.5 });
      break;
  }
  return { g, lam };
}
/** How fast the stride or pedal angle turns. */
export const stride = (pose: Pose, speed: number) => (pose === 'bike' ? speed * 1.05 : pose === 'kayuh' ? 1 + speed * 2.4 : pose === 'naik' ? 2.4 + speed * 2.1 : pose === 'move' || pose === 'hidang' ? speed * (1.75 - clamp((speed - 2.5) / 4, 0, 1) * 0.55) : 0);

/* Skeleton: the same numbers as tools/models/people.mjs. */
export const BONES = 11;
const ARM = 0.6;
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
  joint(3, w[1], 0.185, 0.495, -0.01, r.aLx, r.aLy, r.aLz, 'XZY');
  joint(4, w[3], 0, -0.27, 0, r.fL, 0, 0);
  joint(5, w[1], -0.185, 0.495, -0.01, r.aRx, r.aRy, r.aRz, 'XZY');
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
const grip = T(0, -LOWER, 0), unhip = T(0, -HIP, 0);
/** Where the palm of the figure solved last ended up. */
export const palm = (left: boolean, out: THREE.Matrix4) => out.multiplyMatrices(w[left ? 4 : 6], grip);
/** Where that figure's chest is, measured from standing height. */
export const chest = (out: THREE.Matrix4) => out.multiplyMatrices(w[1], unhip);
