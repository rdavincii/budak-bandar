/**
 * Sculpts the cast of Balik Sebelum Maghrib: node tools/models/maghrib.mjs
 * Big heads, big gestures, simple folds: shapes made to be inked. Same skeleton as the rest (src/play/rig.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { add, ball, both, box, carve, column, cut, egg, folds, grow, hide, lerp, limb, meet, melt, mesh, path, ring, smooth, turn } from './sdf.mjs';
import { armSkin, BODY, D, hand, J, kurung, LEGS, legSkin, LOWS, on, pants, shirt, skirt, weights } from './people.mjs';
import { pack, tidy } from './pack.mjs';
import { solids } from './sculta.mjs';
await S.ready;

/* ---- Heads: wide, round, with ears you could pull */
const skull = melt(0.09, egg([0, 1.74, -0.012], [0.208, 0.196, 0.205]), egg([0, 1.625, 0.03], [0.172, 0.13, 0.165]));
const headOf = (o = {}) => {
  let h = melt(0.06, skull, both(ball([0.1, 1.61, 0.085], o.cheek ?? 0.072)));
  if (o.chin) h = melt(0.05, h, egg([0, 1.53, 0.06], [0.12, 0.06, 0.1]));
  h = melt(0.018, h, egg([0, 1.672, 0.212], [o.nose ?? 0.036, 0.028, 0.034]));
  const ear = carve(0.014, both(turn(egg([0.218, 1.685, -0.012], [0.03, 0.074, 0.054]), 'y', -0.3, [0.21, 1.685, -0.012])), both(egg([0.247, 1.69, 0.006], [0.016, 0.045, 0.028])));
  return melt(0.014, h, ear, limb([0, 1.36, -0.01], [0, 1.58, 0], 0.062, 0.066));
};
const line = (z) => lerp(lerp(1.575, 1.72, smooth(-0.17, -0.03, z)), 1.862, smooth(0.0, 0.14, z));
const cap = (t) => meet(0.012, grow(skull, t), (x, y, z) => line(z) - y + Math.abs(x) * 0.1 * smooth(0, 0.1, z));
const HAIR = {
  // Thick fringe pushed to one side and a cowlick that never lies down
  adik: melt(0.022, cap(0.02), ...[-0.15, -0.095, -0.035, 0.03, 0.095, 0.15].map((x, i) => melt(0.02, limb([x * 0.8, 1.93, -0.03], [x + 0.02, 1.945 - x * x * 1.6, 0.11], 0.055, 0.045), limb([x + 0.02, 1.945 - x * x * 1.6, 0.11], [x + 0.055, 1.845 - (i % 2) * 0.022 - Math.abs(x) * 0.12, 0.205 - Math.abs(x) * 0.4], 0.043, 0.01))), melt(0.012, limb([0.02, 1.92, -0.1], [-0.015, 2.02, -0.135], 0.04, 0.026), limb([-0.015, 2.02, -0.135], [-0.075, 2.055, -0.12], 0.026, 0.007), limb([0.05, 1.92, -0.09], [0.075, 2.005, -0.13], 0.03, 0.008))),
  botak: melt(0.02, cap(0.012), egg([0, 1.86, -0.01], [0.17, 0.08, 0.17])),
  ketot: melt(0.03, cap(0.024), both(egg([0.12, 1.86, 0.03], [0.11, 0.085, 0.14])), egg([0, 1.9, -0.02], [0.16, 0.075, 0.17]), both(limb([0.19, 1.76, 0.05], [0.198, 1.66, 0.045], 0.035, 0.012))),
  tocang: melt(0.025, grow(meet(0.012, grow(skull, 0.02), (x, y, z) => line(z) - 0.02 - y), 0.004), both(melt(0.03, ball([0.2, 1.84, -0.08], 0.04), limb([0.235, 1.83, -0.1], [0.3, 1.68, -0.1], 0.055, 0.045), limb([0.3, 1.68, -0.1], [0.285, 1.58, -0.085], 0.043, 0.01)))),
};
const kopiah = column([[1.8, 0.206, 0.212, 0.212, -0.01], [1.86, 0.205, 0.211, 0.211, -0.012], [1.945, 0.19, 0.196, 0.196, -0.016]], 2.05);
const songkok = column([[1.795, 0.211, 0.222, 0.222, -0.01], [1.88, 0.208, 0.219, 0.219, -0.012], [1.985, 0.196, 0.206, 0.206, -0.014]], 2.05);
/** Headscarf: hugs the head, drapes over the shoulders. */
const tudung = (w = 1, low = 1.14) => carve(0.022, folds(melt(0.06, grow(skull, 0.032), limb([0, 1.56, -0.01], [0, 1.45, 0], 0.15 * w, 0.14 * w), column([[low, 0.24 * w, 0.205 * w, 0.17 * w], [1.27, 0.255 * w, 0.2 * w, 0.17 * w], [1.4, 0.18 * w, 0.155 * w, 0.14], [1.48, 0.13, 0.13, 0.12]], 2.1)), 0.006, 6, 7, 3), egg([0, 1.668, 0.215], [0.158, 0.168, 0.12]));
const peak = meet(0.008, ring([0, 1.7, 0.12], 0.17, 0.12, 0.022), (x, y, z) => 1.78 - y);

/* ---- Bodies */
const chubby = melt(0.012, limb(J.S, J.E, 0.066, 0.056), limb(J.E, on(0.36), 0.056, 0.058), limb(on(0.36), J.W, 0.057, 0.036));
const sleeve = (end, r, re, amp = 0.008) => both(cut(folds(limb(J.S, on(end), r, re), amp, 9, 9, 3), on(end), D, 0.008));
const kelawar = carve(0.01, melt(0.05, folds(column([[0.1, 0.3, 0.27, 0.25], [0.45, 0.295, 0.25, 0.25], [0.84, 0.305, 0.25, 0.275], [1.04, 0.275, 0.25, 0.215], [1.2, 0.27, 0.255, 0.185], [1.33, 0.215, 0.165, 0.15], [1.42, 0.11, 0.1, 0.1]], 2.2), 0.014, 7, 1.6, 8), sleeve(0.36, 0.1, 0.16)), limb([0, 1.4, 0.0], [0, 1.52, 0.01], 0.07, 0.1));
const baju = folds(shirt({ w: 1.13, d: 1.1, hem: 0.735, flare: 1.07, sleeve: 0.23, sr: 0.076, se: 0.102, crease: 0.5, seed: 4 }), 0.004, 5, 5, 2);
const seluar = pants(0.46, 0.1, 0.11, 0.124, { crease: 0.006 });
const singlet = shirt({ w: 1.15, d: 1.12, belly: 0.075, hem: 0.76, sleeve: 0, crease: 0.5, seed: 5 });
const kemeja = shirt({ w: 1.17, d: 1.13, belly: 0.06, hem: 0.75, sr: 0.074, se: 0.09, sleeve: 0.2, crease: 0.6, seed: 5 });
const pelikat = folds(column([[0.1, 0.235, 0.19, 0.18], [0.45, 0.22, 0.175, 0.17], [0.8, 0.205, 0.175, 0.15], [0.98, 0.19, 0.17, 0.135]], 2.2), 0.012, 9, 2, 3);
const foot = both(melt(0.02, limb([0.1, 0.075, -0.035], [0.1, 0.05, 0.1], 0.04, 0.038), limb([0.1, 0.085, -0.02], [0.1, 0.15, -0.012], 0.04, 0.04), ...[0, 1, 2].map((i) => ball([0.078 + i * 0.022, 0.05, 0.142 - i * 0.006], 0.017))));
const slab = (x, y, z) => { const t = Math.min(1, Math.max(0, (z + 0.09) / 0.26)), w = 0.047 + 0.013 * Math.sin(t * 3.1) + 0.006 * t; return Math.max(Math.hypot(Math.max(Math.abs(x) - 0.012, 0), Math.max(Math.abs(z - 0.04) - 0.1, 0)) - w + 0.012, Math.abs(y - 0.018) - 0.014); };
const strap = melt(0.004, limb([0, 0.03, 0.108], [0, 0.078, 0.078], 0.0085, 0.01), limb([0, 0.078, 0.078], [0.05, 0.034, 0.0], 0.0105, 0.0085), limb([0, 0.078, 0.078], [-0.05, 0.034, 0.0], 0.0105, 0.0085));
const at = (f, x) => (X, y, z) => f(X - x, y, z);
const selipar = [['shoe', both(at(slab, 0.1))], ['shoealt', both(at(strap, 0.1))]];

const CAST = {
  adik: { h: 0.024, keep: 0.36, parts: [['face', headOf()], ['skin', both(armSkin)], ['skin', both(limb([0.1, 0.62, 0], [0.1, 0.3, 0], 0.052, 0.05)), 1], ['skin', melt(0.02, both(legSkin), foot)], ['skin', both(hand), 0.013], ['top', baju], ['topalt', melt(0.004, ring([0, 1.418, 0], 0.074, 0.08, 0.013), both(cut(cut(grow(limb(J.S, on(0.23), 0.076, 0.102), 0.007), on(0.23), D, 0.003), on(0.2), D.map((v) => -v), 0.003)))], ['low', seluar], ...selipar] },
  mak: { h: 0.028, keep: 0.28, parts: [['face', headOf({ cheek: 0.088, chin: 1, nose: 0.034 })], ['hair', tudung(1.12, 1.16)], ['hairalt', peak], ['skin', both(chubby)], ['skin', both(grow(hand, 0.004)), 0.014], ['top', kelawar], ['skin', foot], ...selipar] },
  makcik: { h: 0.03, keep: 0.22, parts: [['face', headOf({ cheek: 0.082, chin: 1 })], ['hair', tudung(1, 1.08)], ['hairalt', peak], ['skin', both(hand), 0.016], ['top', melt(0.02, grow(kurung, 0.012))], ['low', grow(skirt, 0.006)], ['skin', foot], ...selipar] },
  pakcik: { h: 0.03, keep: 0.22, parts: [['face', headOf({ cheek: 0.078, chin: 1, nose: 0.043 })], ['hair', HAIR.botak], ['skin', both(chubby)], ['skin', limb([0, 1.3, -0.01], [0, 1.45, 0], 0.09, 0.075)], ['skin', both(limb([0.1, 1.37, -0.01], J.S, 0.055, 0.07))], ['skin', both(hand), 0.016], ['top', singlet], ['low', pelikat], ['skin', foot], ...selipar] },
  abah: { h: 0.03, keep: 0.22, parts: [['face', headOf({ cheek: 0.076, chin: 1, nose: 0.042 })], ['hair', HAIR.ketot], ['skin', both(chubby)], ['skin', both(hand), 0.016], ['top', kemeja], ['low', LOWS.long], ['skin', foot], ...selipar] },
};
const bounds = (f, h = 0.05) => {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let x = -0.8; x <= 0.8; x += h) for (let y = -0.05; y <= 2.15; y += h) for (let z = -0.5; z <= 0.5; z += h) if (f(x, y, z) < h) [x, y, z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
  return [lo.map((v) => v - h), hi.map((v) => v + h)];
};
const make = (f, h, soft) => { const [lo, hi] = bounds(f); return mesh(f, lo, hi, h, { soft }); };
const slim = (p, keep, err) => {
  // The boy is seen up close; everyone else can be rounder
  if (p.name && !/adik/.test(p.name) && p.slot !== 'face') err = Math.max(err, 0.008);
  const pos = Float32Array.from(p.pos), nor = Float32Array.from(p.nor), idx = Uint32Array.from(p.idx), scale = S.getScale(pos, 3);
  const [out] = S.simplifyWithAttributes(idx, pos, 3, nor, 3, [0.35, 0.35, 0.35], null, Math.max(3, Math.floor((idx.length * keep) / 3)) * 3, err / scale, ['LockBorder']);
  return tidy({ ...p, idx: [...out] });
};
const out = [], sum = {};
const put = (name, slot, m, keep, err = 0.004, extra = {}) => { const p = slim({ name, slot, ...m, ...extra }, keep, err); out.push(p); sum[name] = (sum[name] ?? 0) + p.idx.length / 3; };
for (const [name, c] of Object.entries(CAST)) {
  const solid = c.parts.filter((p) => p[2] !== 1).map((p) => p[1]);
  for (const [slot, f, q] of c.parts) {
    if (q === 1) continue;
    const small = slot === 'shoe' || slot === 'shoealt' || slot === 'topalt', h = q ?? (slot === 'face' || slot === 'hair' ? 0.018 : small ? 0.0125 : f === foot ? 0.016 : c.h);
    let m = make(f, h, slot === 'face' ? 0.006 : small ? 0.004 : 0.012);
    if (!small) m = hide(m, solid.filter((g) => g !== f && g !== foot), 0.012);
    if (!m.idx.length) continue;
    const bones = slot === 'face' ? ['torso', 'head'] : slot === 'hair' && name.startsWith('mak') ? ['torso', 'head'] : slot === 'hair' || slot === 'hairalt' ? ['head'] : small && slot !== 'topalt' ? ['sL', 'sR'] : f === foot ? ['sL', 'sR'] : slot === 'low' ? LEGS : slot === 'top' && (f === kelawar) ? [...BODY, 'lL', 'sL', 'lR', 'sR'] : slot === 'top' && name === 'makcik' ? [...BODY, 'lL', 'lR'] : slot === 'skin' && name === 'adik' && f !== c.parts[1][1] ? (q ? ['fL', 'fR'] : LEGS) : BODY;
    put(name, slot, weights(m, bones, slot === 'low' || f === kelawar ? 0.06 : 0.022), c.keep, slot === 'face' ? 0.0015 : 0.004, slot === 'face' ? { face: true } : {});
  }
}
for (const [k, f] of Object.entries(HAIR)) put('hair/' + k, 'hair', weights(make(f, 0.018, 0.005), ['head']), 0.5, 0.003);
put('hat/kopiah', 'hat', weights(make(kopiah, 0.02, 0.004), ['head']), 0.4);
put('hat/songkok', 'hat', weights(make(songkok, 0.02, 0.004), ['head']), 0.4);

/* ---- Things without bones */
const solidPart = (name, slot, f, h, keep, lo, hi) => put(name, slot, mesh(f, lo, hi, h, { soft: h * 0.4 }), keep, 0.003);
solidPart('selipar', 'shoe', slab, 0.011, 0.5, [-0.1, -0.02, -0.15], [0.1, 0.08, 0.22]);
solidPart('selipar', 'shoealt', strap, 0.008, 0.5, [-0.1, 0, -0.1], [0.1, 0.12, 0.16]);
// A hen, one to a stride
const hen = { body: melt(0.05, egg([0, 0.24, 0], [0.1, 0.11, 0.15]), limb([0, 0.28, 0.1], [0, 0.42, 0.15], 0.05, 0.036), egg([0, 0.43, 0.155], [0.036, 0.038, 0.042]), both(egg([0.085, 0.25, -0.01], [0.03, 0.07, 0.11])), ...[-1, 0, 1].map((i) => limb([0, 0.29, -0.12], [i * 0.05, 0.42 + (i ? 0 : 0.03), -0.24], 0.04, 0.012))), comb: melt(0.008, egg([0, 0.482, 0.15], [0.01, 0.026, 0.034]), egg([0, 0.395, 0.19], [0.01, 0.022, 0.012])), beak: melt(0.006, limb([0, 0.432, 0.19], [0, 0.422, 0.222], 0.014, 0.004), both(limb([0.035, 0.15, 0.01], [0.04, 0.01, 0.02], 0.009)), both(melt(0.004, ...[-0.03, 0, 0.03].map((x) => limb([0.04, 0.01, 0.02], [0.04 + x, 0.008, 0.07], 0.008, 0.005))))) };
solidPart('ayam', 'body', hen.body, 0.017, 0.5, [-0.2, 0, -0.32], [0.2, 0.55, 0.28]);
solidPart('ayam', 'comb', hen.comb, 0.009, 0.6, [-0.05, 0.34, 0.08], [0.05, 0.54, 0.24]);
solidPart('ayam', 'beak', hen.beak, 0.009, 0.5, [-0.12, -0.01, -0.04], [0.12, 0.47, 0.25]);
const cat = melt(0.05, limb([0, 0.21, -0.14], [0, 0.23, 0.13], 0.085, 0.078), egg([0, 0.35, 0.2], [0.085, 0.075, 0.075]), both(limb([0.05, 0.4, 0.19], [0.062, 0.455, 0.19], 0.03, 0.006)), both(limb([0.05, 0.18, 0.13], [0.05, 0.02, 0.14], 0.032, 0.024)), both(limb([0.05, 0.18, -0.14], [0.055, 0.02, -0.14], 0.042, 0.024)), path([[0, 0.24, -0.2], [0.02, 0.3, -0.32], [0.0, 0.44, -0.36], [-0.04, 0.5, -0.32]], 0.022));
solidPart('kucing', 'body', cat, 0.017, 0.5, [-0.2, 0, -0.44], [0.2, 0.55, 0.34]);
solidPart('kucing', 'eye', both(ball([0.036, 0.362, 0.268], 0.012)), 0.007, 0.6, [-0.08, 0.32, 0.22], [0.08, 0.4, 0.3]);
// Abah's old saloon: all corners, freshly waxed
const wheel = (z) => both(turn(limb([0.62, 0.3, z], [0.78, 0.3, z], 0.3, 0.3), 'x', 0, [0, 0, 0]));
const arch = (z) => both((x, y, zz) => Math.max(Math.hypot(y - 0.3, zz - z) - 0.36, 0.5 - x));
const tyre = (z) => both((x, y, zz) => Math.max(Math.hypot(y - 0.3, zz - z) - 0.3, Math.abs(x - 0.69) - 0.1) - 0.01);
void wheel;
let body = melt(0.03, box([0, 0.62, 0], [0.8, 0.3, 2.02], 0.09), box([0, 0.83, -0.1], [0.76, 0.14, 1.9], 0.1));
body = carve(0.02, carve(0.02, body, arch(1.28)), arch(-1.24));
const cabin = (x, y, z) => { const t = (y - 0.9) / 0.5, w = lerp(0.72, 0.58, t), f = lerp(0.62, 0.26, t), b = lerp(-1.18, -0.86, t); return Math.max(Math.abs(x) - w, z - f, b - z, y - 1.41, 0.85 - y) * 0.9; };
const roofShell = grow(cabin, 0.02), glass = meet(0.01, grow(cabin, 0.012), (x, y) => Math.max(0.95 - y, y - 1.33));
const pillars = (x, y, z) => Math.min(Math.abs(z + 0.28) - 0.035, 99);
const CAR = { lo: [-1, 0, -2.2], hi: [1, 1.5, 2.2] };
solidPart('kereta', 'body', melt(0.01, body, carve(0.006, roofShell, (x, y, z) => { const t = (y - 0.9) / 0.5, side = Math.max(Math.abs(y - 1.14) - 0.17, Math.abs(z + 0.27 + 0.0) - lerp(0.78, 0.52, t), -pillars(x, y, z)), end = Math.max(Math.abs(y - 1.14) - 0.17, Math.abs(x) - lerp(0.6, 0.48, t)); return Math.min(side, z > 0.1 || z < -0.75 ? end : 9); })), 0.04, 0.14, CAR.lo, CAR.hi);
solidPart('kereta', 'glass', grow(cabin, -0.012), 0.07, 0.15, CAR.lo, CAR.hi);
solidPart('kereta', 'tyre', melt(0, tyre(1.28), tyre(-1.24)), 0.036, 0.16, CAR.lo, CAR.hi);
solidPart('kereta', 'rim', both((x, y, z) => Math.max(Math.min(Math.hypot(y - 0.3, z - 1.28), Math.hypot(y - 0.3, z + 1.24)) - 0.17, Math.abs(x - 0.79) - 0.025)), 0.026, 0.5, CAR.lo, CAR.hi);
solidPart('kereta', 'chrome', melt(0, box([0, 0.46, 2.06], [0.82, 0.06, 0.07], 0.03), box([0, 0.46, -2.06], [0.82, 0.06, 0.07], 0.03), box([0, 0.7, 2.01], [0.42, 0.085, 0.03], 0.01)), 0.028, 0.5, CAR.lo, [1, 1.5, 2.3]);
solidPart('kereta', 'lamp', both(box([0.6, 0.7, 2.01], [0.15, 0.085, 0.035], 0.015)), 0.022, 0.6, CAR.lo, [1, 1.5, 2.3]);
solidPart('kereta', 'tail', both(box([0.6, 0.72, -2.0], [0.17, 0.08, 0.035], 0.015)), 0.022, 0.6, CAR.lo, CAR.hi);
for (const p of solids('tools/models/glb').map(tidy)) if (p.name === 'kapcai') { const q = slim(p, 0.14, 0.012); out.push(q); sum.kapcai = (sum.kapcai ?? 0) + q.idx.length / 3; }
mkdirSync('public/maghrib', { recursive: true });
const bin = pack(out);
writeFileSync('public/maghrib/cast.bin', bin);
console.log((bin.length / 1024).toFixed(0), 'KB', JSON.stringify(sum));
