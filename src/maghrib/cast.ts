/** The people of the lane: how they look, how they feel and how they move. */
import * as THREE from 'three';
import { clamp, damp, smooth, TAU } from '../core/util';
import { BONES, palm, poseRig, reach, REST, solve, stride, type Rig } from '../play/rig';
import { loadModels, parts, type Part } from '../world/models';
import { fresh } from './build';
import { ink, Press } from './ink';
import { L } from './paint';

export const loadCast = () => loadModels('./maghrib/cast.bin');
export interface Cloth { col: number; lay?: number; m?: number; glow?: number }
export type Look = Record<string, Cloth | number>;

/* ---------------------------------------------------------------- Faces, drawn with a pen */
export type Mood = 'biasa' | 'senyum' | 'nakal' | 'terkejut' | 'marah' | 'jerit' | 'sakit' | 'curiga' | 'bisik' | 'pejam' | 'letih';
export type Who = 'adik' | 'kawan' | 'mak' | 'makcik' | 'nenek' | 'pakcik' | 'abah';
const FS = 256, INK = '#2a1628', faces = new Map<string, THREE.Texture>();
const X = (x: number) => ((x + 0.26) / 0.52) * FS, Y = (y: number) => FS - ((y - 1.42) / 0.52) * FS, U0 = FS / 0.52;
export function face(who: Who, mood: Mood) {
  const key = who + mood, hit = faces.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = FS;
  const g = c.getContext('2d')!, girl = who === 'mak' || who === 'makcik' || who === 'nenek', old = who === 'nenek' || who === 'pakcik', kid = who === 'adik' || who === 'kawan';
  g.lineCap = g.lineJoin = 'round';
  const path = (pts: number[][], w: number, col = INK, fill = '') => { g.beginPath(); g.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length; i++) { const p = pts[i]; p.length === 4 ? g.quadraticCurveTo(X(p[0]), Y(p[1]), X(p[2]), Y(p[3])) : g.lineTo(X(p[0]), Y(p[1])); } if (fill) (g.closePath(), (g.fillStyle = fill), g.fill()); if (w) (g.lineWidth = w * U0), (g.strokeStyle = col), g.stroke(); };
  const oval = (x: number, y: number, rx: number, ry: number, fill: string, w = 0, a = 0) => { g.beginPath(); g.ellipse(X(x), Y(y), rx * U0, ry * U0, a, 0, 7); if (fill) (g.fillStyle = fill), g.fill(); if (w) (g.lineWidth = w * U0), (g.strokeStyle = INK), g.stroke(); };
  // Warm cheeks
  for (const s of [-1, 1]) oval(s * 0.122, 1.632, 0.036, 0.024, mood === 'marah' || mood === 'jerit' ? 'rgba(226,50,44,.5)' : 'rgba(236,92,80,.34)');
  const wide = mood === 'terkejut' ? 1.24 : mood === 'jerit' ? 1.12 : 1, eR = (kid ? 0.047 : 0.036) * wide, eH = (kid ? 0.06 : 0.042) * wide, ey = 1.722;
  for (const s of [-1, 1]) {
    const ex = s * 0.083;
    if (mood === 'pejam' || mood === 'senyum' && !kid) path([[ex - eR, ey - 0.004], [ex, ey + (mood === 'pejam' ? -0.03 : 0.036), ex + eR, ey - 0.004]], 0.0085);
    else if (mood === 'sakit') { path([[ex - s * eR, ey + 0.03], [ex + s * eR * 0.7, ey]], 0.0095); path([[ex - s * eR, ey - 0.03], [ex + s * eR * 0.7, ey]], 0.0095); }
    else {
      oval(ex, ey, eR, eH, '#fffdf6', 0.0062);
      const p = mood === 'terkejut' ? 0.42 : mood === 'jerit' ? 0.45 : kid ? 0.68 : 0.6, dx = mood === 'nakal' ? 0.012 : mood === 'curiga' ? 0.014 : mood === 'bisik' ? 0.016 : 0;
      oval(ex + dx, ey - 0.003, eR * p, eH * p, '#22121f');
      oval(ex + dx - eR * 0.2, ey + eH * 0.25, eR * 0.2, eH * 0.2, '#fff');
      // Heavy lids for a sly or suspicious look
      const lid = mood === 'nakal' ? 0.42 : mood === 'curiga' || mood === 'letih' ? 0.62 : mood === 'marah' ? 0.4 : mood === 'bisik' ? 0.35 : 0;
      if (lid) { g.save(); g.beginPath(); g.ellipse(X(ex), Y(ey), eR * U0 + 2, eH * U0 + 2, 0, 0, 7); g.clip(); const drop = ey + eH - lid * eH, t = mood === 'marah' ? s * 0.024 : 0; path([[ex - 0.07, ey + 0.09], [ex + 0.07, ey + 0.09], [ex + 0.07, drop + t], [ex - 0.07, drop - t]], 0.007, INK, kid ? '#b97a4e' : '#b67a52'); g.restore(); oval(ex, ey, eR, eH, '', 0.0062); }
      if (girl) for (const k of [0, 1, 2]) path([[ex + s * (eR * 0.8 - k * 0.012), ey + eH * (0.6 + k * 0.16)], [ex + s * (eR * 1.3 - k * 0.012), ey + eH * (0.95 + k * 0.2)]], 0.0058);
    }
    // Brows do most of the talking
    const by = ey + eH + 0.026, tilt = { biasa: 0, senyum: -0.004, nakal: 0.012, terkejut: -0.01, marah: 0.032, jerit: 0.036, sakit: -0.024, curiga: s > 0 ? 0.02 : -0.018, bisik: -0.008, pejam: 0, letih: -0.02 }[mood], up = mood === 'terkejut' ? 0.028 : mood === 'marah' || mood === 'jerit' ? -0.012 : mood === 'curiga' && s < 0 ? 0.02 : 0, bw = who === 'mak' ? 0.013 : girl ? 0.009 : who === 'abah' ? 0.022 : 0.0165;
    path([[ex - s * 0.043, by + up - tilt], [ex, by + up + 0.017 - tilt * 0.2, ex + s * 0.05, by + up + tilt * 0.7 - 0.004]], bw, old ? '#8d8590' : INK);
  }
  // Mouths
  const lip = girl ? '#c22f4b' : INK, my = 1.6;
  const grin = (w: number, open: number, teeth = true) => { path([[-w, my + 0.008], [0, my - open * 0.35, w, my + 0.008], [0, my - open * 2, -w, my + 0.008]], 0.0075, lip, '#6e1c2c'); if (teeth) { g.save(); g.clip(); path([[-w, my + 0.02], [w, my + 0.02], [w, my - open * 0.36], [-w, my - open * 0.36]], 0, INK, '#fffdf4'); oval(0, my - open * 0.95, w * 0.5, open * 0.28, '#ea6a72'); g.restore(); path([[-w, my + 0.008], [0, my - open * 0.35, w, my + 0.008], [0, my - open * 2, -w, my + 0.008]], 0.0075, lip); } };
  if (mood === 'senyum') grin(0.07, 0.042);
  else if (mood === 'nakal') { path([[-0.05, my - 0.002], [0.015, my - 0.036, 0.078, my + 0.022]], 0.0095, lip); path([[0.07, my + 0.034], [0.086, my + 0.024, 0.084, my + 0.008]], 0.006); }
  else if (mood === 'terkejut') oval(0, my - 0.018, 0.026, 0.036, '#6e1c2c', 0.0075);
  else if (mood === 'jerit') { path([[-0.085, my + 0.034], [0, my + 0.056, 0.085, my + 0.034], [0.09, my - 0.085, 0, my - 0.088], [-0.09, my - 0.085, -0.085, my + 0.034]], 0.009, lip, '#6e1c2c'); g.save(); g.clip(); path([[-0.1, my + 0.06], [0.1, my + 0.06], [0.1, my + 0.018], [-0.1, my + 0.018]], 0.004, INK, '#fffdf4'); oval(0, my - 0.075, 0.05, 0.035, '#ea6a72'); g.restore(); }
  else if (mood === 'marah') path([[-0.058, my - 0.024], [0, my + 0.026, 0.058, my - 0.024]], 0.0115, lip);
  else if (mood === 'sakit') { path([[-0.062, my + 0.004], [-0.04, my + 0.022, -0.02, my + 0.002], [0, my - 0.018, 0.02, my + 0.002], [0.04, my + 0.022, 0.062, my + 0.002]], 0.0095, lip); oval(0.14, 1.66, 0.011, 0.019, '#8fd4f4', 0.004); }
  else if (mood === 'curiga') path([[-0.045, my - 0.008], [0.004, my + 0.006, 0.05, my - 0.01]], 0.01, lip);
  else if (mood === 'bisik') oval(0.014, my - 0.006, 0.02, 0.017, '#6e1c2c', 0.0085);
  else if (mood === 'letih') { grin(0.04, 0.03, false); oval(-0.15, 1.75, 0.012, 0.02, '#8fd4f4', 0.004); }
  else path([[-0.044, my], [0, my - 0.024, 0.048, my + 0.004]], girl ? 0.0125 : 0.0092, lip);
  if (who === 'mak') oval(0.088, 1.572, 0.0075, 0.0075, INK);
  if (who === 'pakcik' || who === 'abah') { const col = who === 'abah' ? INK : '#a39aa4'; for (const s of [-1, 1]) path([[0, 1.645], [s * 0.05, 1.66, s * 0.088, 1.614], [s * 0.05, 1.622, 0, 1.628]], 0.005, INK, col); }
  if (who === 'nenek' || who === 'abah') { for (const s of [-1, 1]) oval(s * 0.083, 1.72, 0.064, 0.058, 'rgba(225,244,255,.24)', 0.0078); path([[-0.02, 1.726], [0, 1.74, 0.02, 1.726]], 0.0078); }
  if (who === 'nenek') for (const s of [-1, 1]) path([[s * 0.09, 1.63], [s * 0.112, 1.6, s * 0.096, 1.566]], 0.004, 'rgba(60,20,40,.6)');
  if (who === 'kawan') { path([[0.1, 1.585], [0.145, 1.6]], 0.014, '#f7e2b0'); path([[0.1, 1.585], [0.145, 1.6]], 0.0035); }
  const t = new THREE.CanvasTexture(c);
  t.premultiplyAlpha = true;
  t.anisotropy = 4;
  faces.set(key, t);
  return t;
}

/* ---------------------------------------------------------------- Bodies */
const col = new THREE.Color();
export function assemble(list: Part[], look: Look, bones = true) {
  let nv = 0, ni = 0;
  for (const p of list) (nv += p.nv), (ni += p.idx.length);
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), cl = new Uint8Array(nv * 4), dat = new Uint8Array(nv * 4), bo = new Uint8Array(nv * 4), w8 = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), ids = new Map<string, number>();
  let v = 0, q = 0;
  for (const p of list) {
    const raw = look[p.slot] ?? look['*'] ?? 0xff00ff, k = typeof raw === 'number' ? { col: raw } as Cloth : raw, id = ids.get(p.slot) ?? fresh();
    ids.set(p.slot, id);
    col.set(k.col);
    pos.set(p.pos, v * 3);
    nor.set(p.nor, v * 4);
    if (p.bone) (bo.set(p.bone, v * 4), w8.set(p.w8!, v * 4));
    const m = k.m ?? 0.55;
    for (let i = 0; i < p.nv; i++) {
      const x = p.pos[i * 3], y = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2], o = v + i, f = p.face && z > 0.01 && y > 1.5;
      // The face sheet is pinned to the front of the head; cloth is wrapped round
      if (p.face) (uv[o * 2] = x), (uv[o * 2 + 1] = y);
      else (uv[o * 2] = (Math.asin(x / (Math.hypot(x, z) || 1)) * 0.26) / m), (uv[o * 2 + 1] = y / m);
      cl.set([col.r * 255, col.g * 255, col.b * 255, f ? 255 : (k.glow ?? 0) * 255], o * 4);
      dat.set([k.lay ?? L.paper, id, 0, p.slot === 'face' ? 60 : 190], o * 4);
    }
    for (let i = 0; i < p.idx.length; i++) idx[q++] = p.idx[i] + v;
    v += p.nv;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aCol', new THREE.BufferAttribute(cl, 4, true));
  g.setAttribute('aDat', new THREE.BufferAttribute(dat, 4, false));
  if (bones) (g.setAttribute('aBone', new THREE.BufferAttribute(bo, 4, false)), g.setAttribute('aW8', new THREE.BufferAttribute(w8, 4, true)));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}
/** Something without bones, ready to move about. */
export function thing(name: string, look: Look, live = true) {
  const m = new THREE.Mesh(assemble(parts(name), look, false), ink());
  if (live) m.layers.set(Press.LIVE);
  return m;
}

export type Act = 'jalan' | 'kejar' | 'baling' | 'bisik' | 'telefon' | 'gambar' | 'tunjuk' | 'pinggang' | 'sapu' | 'kipas' | 'siram' | 'salam' | 'sorok' | 'jatuh' | 'petik' | 'piat' | 'tarik' | 'sorak' | 'lompat' | 'jual' | 'sepak' | 'cari';
function rigOf(act: Act, t: number, ph: number, v: number, k: number): { g: Rig; lam: number } {
  const base = () => poseRig('move', t, ph, v).g;
  let g: Rig, lam = 14;
  switch (act) {
    case 'kejar': g = base(); reach(g, false, -0.36, 1.98 + Math.sin(ph * 1) * 0.07, 0.02, 1, 0.2, 0.3); reach(g, true, 0.33, 0.86, 0.24, 1, 0.6, 0.6); g.torsoX += 0.12; lam = 24; break;
    case 'baling': {
      g = base();
      const w = smooth(0, 0.5, k) * (1 - smooth(0.6, 0.78, k)), f = smooth(0.6, 0.78, k);
      reach(g, false, -0.3 + f * 0.24, 1.95 - f * 0.6, -0.4 * w + 0.55 * f, 1, 0.3, 0.3);
      reach(g, true, 0.3, 1.35, 0.5 - f * 0.4, 1, 0.8, 0.2);
      g.torsoY = -0.75 * w + 0.5 * f; g.torsoX = -0.2 * w + 0.5 * f; g.lLx = -0.55 * w - 0.25 * f; g.sL = 0.35 * w; lam = 26; break;
    }
    case 'bisik': g = base(); reach(g, false, -0.1, 1.62, 0.27, 1, 0.8, 0.1); reach(g, true, 0.27, 1.12, 0.22, 1, 0.8, 0.3); g.torsoX = 0.24; g.torsoY = 0.35; g.headY = 0.35 + Math.sin(t * 9) * 0.05; break;
    case 'telefon': g = base(); reach(g, true, 0.06, 1.3, 0.36, 0.8); reach(g, false, -0.06 + Math.sin(t * 14) * 0.012, 1.32 + Math.sin(t * 19) * 0.012, 0.36, 0.8); g.headX = 0.42; g.torsoX = 0.08; g.headY = 0; break;
    case 'gambar': g = base(); reach(g, true, 0.09, 1.66, 0.44, 1); reach(g, false, -0.09, 1.66, 0.44, 1); g.headX = 0; g.headY = 0; break;
    case 'tunjuk': g = base(); reach(g, false, -0.2, 1.46, 0.58 + Math.sin(t * 11) * 0.02, 0.6); reach(g, true, 0.3, 1.0, 0.08, 1.2, 0.2, 0.2); g.torsoX = 0.14; g.torsoY = 0.2; g.headY = -0.1; lam = 20; break;
    case 'pinggang': g = base(); reach(g, true, 0.3, 1.0, 0.09, 1.4, 0.1, 0.4); reach(g, false, -0.3, 1.0, 0.09, 1.4, 0.1, 0.4); g.headX = -0.06; break;
    case 'sapu': { g = base(); const s = Math.sin(t * 3.4); reach(g, false, -0.12 + s * 0.12, 1.16, 0.34, 0.9); reach(g, true, 0.1 + s * 0.2, 0.92, 0.42, 0.9); g.torsoX = 0.32; g.torsoY = s * 0.28; g.headX = 0.12; g.headY = 0; break; }
    case 'kipas': g = poseRig('sit', t, ph).g; reach(g, false, -0.2 + Math.sin(t * 7) * 0.06, 1.24, 0.34, 0.9); reach(g, true, 0.16, 0.9, 0.3, 0.8); g.headY = Math.sin(t * 0.7) * 0.5; break;
    case 'siram': g = base(); reach(g, false, -0.16, 1.1, 0.42 + Math.sin(t * 1.4) * 0.03, 0.8); g.torsoX = 0.16; g.torsoY = Math.sin(t * 0.8) * 0.3; break;
    case 'jual': g = base(); reach(g, true, 0.2, 1.05, 0.34, 0.9); reach(g, false, -0.2 + Math.sin(t * 1.1) * 0.08, 1.06, 0.36, 0.9); g.torsoX = 0.1; break;
    case 'salam': g = base(); reach(g, true, 0.035, 1.2 - k * 0.12, 0.46, 0.7); reach(g, false, -0.035, 1.2 - k * 0.12, 0.46, 0.7); g.torsoX = 0.62 * k; g.headX = 0.25 * k; break;
    case 'sorok': g = { ...REST, hip: -0.5, hz: -0.04, lLx: -1.95, lRx: -1.95, sL: 2.35, sR: 2.35, torsoX: 0.5, headX: -0.25, lLz: 0.12, lRz: -0.12, headY: Math.sin(t * 1.7) * 0.5 }; reach(g, true, 0.13, 0.62, 0.4, 1); reach(g, false, -0.13, 0.62, 0.4, 1); break;
    case 'jatuh': g = { ...REST, hip: -0.16, torsoX: 0.72, headX: -0.4, lLx: -0.9, sL: 0.75, lRx: 0.35, sR: 0.55, aLx: -1.9 + Math.sin(t * 26) * 0.3, aRx: -1.6 - Math.sin(t * 24) * 0.3, aLz: 0.6, aRz: -0.6, fL: -0.4, fR: -0.4 }; lam = 26; break;
    case 'petik': g = base(); reach(g, false, -0.12, 2.02, 0.16, 0.8); reach(g, true, 0.3, 1.1, 0.05, 1); g.headX = -0.6; g.hip = 0.05; break;
    case 'piat': g = base(); g.torsoX = 0.2; reach(g, true, 0.24, 1.58, 0.16, 1); reach(g, false, -0.3, 1.02, 0.16 + Math.sin(t * 17) * 0.08, 1); g.headY = -0.35; g.lLx = -0.2 + Math.sin(t * 12) * 0.12; g.hip = -0.05; break;
    case 'tarik': g = base(); reach(g, false, -0.52, 1.26 + Math.sin(t * 9) * 0.03, 0.12, 0.6, 1, 0.1); reach(g, true, 0.3, 1.0, 0.09, 1.4, 0.1, 0.4); g.headY = -0.6; g.torsoY = -0.2; break;
    case 'sorak': g = base(); { const s = Math.abs(Math.sin(t * 7)); reach(g, true, 0.3, 1.92 + s * 0.08, 0.1, 1); reach(g, false, -0.3, 1.92 + s * 0.08, 0.1, 1); g.hip = s * 0.12; g.headX = -0.15; } break;
    case 'lompat': g = poseRig('air', t, ph, v).g; lam = 20; break;
    case 'sepak': g = base(); g.lRx = 0.9 - k * 2.3; g.sR = 1.1 * (1 - k); g.torsoX = -0.1; g.aLx = -0.9; g.aRz = -0.9; lam = 30; break;
    case 'cari': g = base(); reach(g, false, -0.1, 1.8, 0.26, 1, 0.5, 0); reach(g, true, 0.3, 1.0, 0.09, 1.4, 0.1, 0.4); g.headY = Math.sin(t * 1.9) * 0.9; g.torsoY = Math.sin(t * 1.9) * 0.3; break;
    default: g = base(); lam = 22;
  }
  return { g, lam };
}

export type Body = 'adik' | 'mak' | 'makcik' | 'pakcik' | 'abah';
export interface Person { head?: number; body: Body; who: Who; look: Look; size?: number; wide?: number; hair?: string; hat?: string }
const keys = Object.keys(REST) as (keyof Rig)[];
export class Figure {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  /** Left and right palm. */
  readonly hands = [new THREE.Group(), new THREE.Group()] as const;
  private bones = Array.from({ length: BONES * 3 }, () => new THREE.Vector4());
  private flat = new Float32Array(BONES * 12);
  private rig: Rig = { ...REST };
  private uFace = { value: null as THREE.Texture | null };
  readonly flash = { value: 0 };
  mesh: THREE.Mesh;
  act: Act = 'jalan';
  mood: Mood = 'biasa';
  /** How far through the act, 0 to 1, for acts that have a middle. */
  k = 0;
  speed = 0;
  phase = Math.random() * 6;
  squash = 1;
  private blink = 1 + Math.random() * 3;
  private big: number;
  who: Who;
  readonly size: number;
  constructor(p: Person) {
    this.who = p.who;
    this.size = p.size ?? 1;
    this.big = p.head ?? 1.1;
    const list = [...parts(p.body).filter((q) => q.slot !== 'hair' || (!p.hair && p.body !== 'adik')), ...(p.hair ? parts('hair/' + p.hair) : []), ...(p.hat ? parts('hat/' + p.hat) : [])];
    this.mesh = new THREE.Mesh(assemble(list, { face: p.look.skin, ...p.look }), ink('figure', { uBones: { value: this.bones }, uFace: this.uFace, uFlash: this.flash }, true));
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(Press.LIVE);
    this.body.add(this.mesh, ...this.hands);
    this.root.add(this.body);
    this.root.scale.set(this.size * (p.wide ?? 1), this.size, this.size * (p.wide ?? 1));
    for (const h of this.hands) h.matrixAutoUpdate = false;
    this.snap();
  }
  wear(p: Person) {
    const list = [...parts(p.body).filter((q) => q.slot !== 'hair' || (!p.hair && p.body !== 'adik')), ...(p.hair ? parts('hair/' + p.hair) : []), ...(p.hat ? parts('hat/' + p.hat) : [])];
    this.mesh.geometry.dispose();
    this.mesh.geometry = assemble(list, { face: p.look.skin, ...p.look });
  }
  snap() { this.update(1, 0); }
  /** Only people near the boy need a moving shadow. */
  shade(on: boolean) { this.mesh.layers.set(on ? Press.LIVE : 0); }
  /** Holds a pose for one picture, then gives the body back exactly as it was. */
  strike(act: Act, mood: Mood, k: number, t: number, shoot: () => void) { const keep = { ...this.rig }, was = [this.act, this.mood, this.k] as const; this.act = act; this.mood = mood; this.k = k; this.blink = 1; this.update(1, t); shoot(); Object.assign(this.rig, keep); [this.act, this.mood, this.k] = was; }
  update(dt: number, t: number) {
    const v = this.speed / this.size;
    this.phase = (this.phase + stride('move', v) * dt) % (TAU * 8);
    const { g, lam } = rigOf(this.act, t, this.phase, v, this.k), a = dt >= 1 ? 1 : 1 - Math.exp(-lam * dt), r = this.rig as unknown as Record<string, number>, n = g as unknown as Record<string, number>;
    for (const k of keys) r[k] += (n[k] - r[k]) * a;
    solve(this.rig, this.flat);
    // Comic heads: grown from the neck up
    for (let row = 0; row < 3; row++) { const o = 24 + row * 4, f = this.flat; f[o + 3] += f[o + 1] * 1.5 * (1 - this.big); for (let c = 0; c < 3; c++) f[o + c] *= this.big; }
    for (let i = 0; i < BONES * 3; i++) this.bones[i].fromArray(this.flat, i * 4);
    this.body.rotation.set(this.rig.pitch, this.rig.yaw, this.rig.roll);
    this.squash = damp(this.squash, 1, 12, Math.min(dt, 0.05));
    const s = 1 / Math.sqrt(clamp(this.squash, 0.4, 2));
    this.body.scale.set(s, this.squash, s);
    palm(true, this.hands[0].matrix);
    palm(false, this.hands[1].matrix);
    this.blink -= dt;
    if (this.blink < -0.11) this.blink = 1.6 + Math.random() * 3.4;
    this.uFace.value = face(this.who, this.blink < 0 && (this.mood === 'biasa' || this.mood === 'curiga' || this.mood === 'nakal') ? 'pejam' : this.mood);
  }
}

/* ---------------------------------------------------------------- Who is who */
const cloth = (c: number, lay: number, m = 0.55): Cloth => ({ col: c, lay, m });
const SKIN = [0xd99a68, 0xcf8d5c, 0xe3ab7a, 0xb87448, 0xf0c49a, 0x9a5f3c];
export const PEOPLE = {
  adik: { body: 'adik', who: 'adik', hair: 'adik', size: 0.79, head: 1.2, look: { skin: SKIN[0], hair: 0x33202e, top: 0xf6c12e, topalt: 0x1f6f6a, low: 0x2f5fa8, shoe: 0x3f8fd8, shoealt: 0xfff2d8 } },
  mak: { body: 'mak', who: 'mak', size: 0.95, wide: 1.1, look: { skin: SKIN[1], hair: 0xe23f6e, hairalt: 0xffd9e2, top: cloth(0x8f4fc0, L.floral, 0.5), shoe: 0xd8382f, shoealt: 0xfff2d8 } },
  bedah: { body: 'makcik', who: 'makcik', size: 0.88, wide: 1.06, look: { skin: SKIN[2], hair: 0x2f9f8f, hairalt: 0xd8f6e8, top: cloth(0xf2a03c, L.floral, 0.5), low: cloth(0xf2a03c, L.floral, 0.5), shoe: 0x6a3f8a, shoealt: 0xffffff } },
  senah: { body: 'makcik', who: 'makcik', size: 0.84, wide: 1.12, look: { skin: SKIN[0], hair: 0xf4e3c0, hairalt: 0xd8b878, top: cloth(0x3f8fd8, L.batik, 0.6), low: cloth(0xe8596a, L.batik, 0.6), shoe: 0x3a2b40, shoealt: 0xffd25a } },
  yati: { body: 'makcik', who: 'makcik', size: 0.88, look: { skin: SKIN[2], hair: 0xf07fa8, hairalt: 0xffffff, top: 0x54b86a, low: cloth(0x54b86a, L.floral, 0.5), shoe: 0xffffff, shoealt: 0xe5604c } },
  som: { body: 'makcik', who: 'nenek', size: 0.78, wide: 1.04, look: { skin: SKIN[1], hair: 0xffffff, hairalt: 0xe8e0f0, top: cloth(0xa86fc4, L.floral, 0.45), low: cloth(0x7a3f2e, L.batik, 0.5), shoe: 0x4a7fd0, shoealt: 0xffffff } },
  rokiah: { body: 'mak', who: 'makcik', size: 0.9, wide: 0.98, look: { skin: SKIN[3], hair: 0x4f5fc8, hairalt: 0xc8d4ff, top: cloth(0xe8596a, L.batik, 0.6), shoe: 0x2f9f8f, shoealt: 0xffffff } },
  mat: { body: 'pakcik', who: 'pakcik', hat: 'kopiah', size: 0.93, wide: 1.05, look: { skin: SKIN[1], hair: 0xb8b0ba, hat: 0xfdfaf0, top: 0xfbf7ee, low: cloth(0x4f8fd0, L.pelikat, 0.5), shoe: 0x7a4c38, shoealt: 0xffffff } },
  abu: { body: 'pakcik', who: 'pakcik', hat: 'songkok', size: 0.9, look: { skin: SKIN[3], hair: 0xb8b0ba, hat: 0x2a1f38, top: 0xfbf7ee, low: cloth(0xd8604c, L.pelikat, 0.5), shoe: 0x3a2b40, shoealt: 0xffffff } },
  abah: { body: 'abah', who: 'abah', hair: 'ketot', size: 1, look: { skin: SKIN[1], hair: 0x33202e, top: cloth(0x5cc0a8, L.batik, 0.7), low: 0x4a4668, shoe: 0x7a4c38, shoealt: 0xfff2d8 } },
  boon: { body: 'adik', who: 'kawan', hair: 'botak', size: 0.76, head: 1.2, look: { skin: SKIN[4], hair: 0x33202e, top: 0xe5453c, topalt: 0xffffff, low: 0x2a2f55, shoe: 0xfff2d8, shoealt: 0x3f8fd8 } },
  muthu: { body: 'adik', who: 'kawan', hair: 'ketot', size: 0.82, head: 1.16, look: { skin: SKIN[5], hair: 0x22141f, top: 0x3fa8e0, topalt: 0xffffff, low: 0xf6f0e0, shoe: 0xe5604c, shoealt: 0xffffff } },
  aina: { body: 'adik', who: 'kawan', hair: 'tocang', size: 0.72, head: 1.22, look: { skin: SKIN[2], hair: 0x33202e, top: 0xff8fc0, topalt: 0xffffff, low: 0x7a5fd0, shoe: 0xffffff, shoealt: 0xff8fc0 } },
} satisfies Record<string, Person>;
export type Name = keyof typeof PEOPLE;
/** The boy with a borrowed sheet over his head: nobody looks twice. */
export const SAMAR: Person = { body: 'makcik', who: 'adik', size: 0.7, wide: 1, look: { ...PEOPLE.adik.look, hair: cloth(0xff8fa6, L.batik, 0.5), hairalt: 0xffe0e6, top: cloth(0xff8fa6, L.batik, 0.5), low: cloth(0xff8fa6, L.batik, 0.5) } };
