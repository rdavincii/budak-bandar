import { add, ball, both, box, carve, clamp, column, cut, egg, folds, grow, hide, lerp, limb, meet, melt, mesh, noise, path, ring, smooth, turn } from './sdf.mjs';

/* Skeleton in its modelling pose: arms held out a little. The game uses the same numbers (src/play/rig.ts). */
const A = 0.6, D = [Math.sin(A), -Math.cos(A), 0];
export const J = { hip: [0, 0.84, 0], neck: [0, 1.44, 0], S: [0.185, 1.335, -0.01], L: [0.1, 0.84, 0], K: [0.1, 0.44, 0] };
J.E = add(J.S, D, 0.27);
J.W = add(J.E, D, 0.25);
const on = (t) => (t <= 0.27 ? add(J.S, D, t) : add(J.E, D, t - 0.27));
const BONES = ['hips', 'torso', 'head', 'aL', 'fL', 'aR', 'fR', 'lL', 'sL', 'lR', 'sR'];
const flip = (p) => [-p[0], p[1], p[2]];
const SEG = {
  hips: [[0, 0.8, 0], [0, 0.95, 0], 0.14], torso: [[0, 0.99, 0], [0, 1.36, 0], 0.155], head: [[0, 1.5, 0], [0, 1.7, 0], 0.09],
  aL: [J.S, J.E, 0.06], fL: [J.E, on(0.62), 0.045], lL: [[0.1, 0.8, 0], J.K, 0.085], sL: [J.K, [0.1, 0.05, 0.02], 0.07],
};
for (const b of ['a', 'f', 'l', 's']) SEG[b + 'R'] = [flip(SEG[b + 'L'][0]), flip(SEG[b + 'L'][1]), SEG[b + 'L'][2]];
const FIELD = Object.fromEntries(Object.entries(SEG).map(([k, [a, b, r]]) => [k, limb(a, b, r)]));

export function weights(m, bones, soft = 0.022) {
  const skin = [], w8 = [];
  for (let i = 0; i < m.pos.length; i += 3) {
    const [x, y, z] = m.pos.slice(i, i + 3);
    let c = bones.filter((b) => !(b.endsWith('L') && x < -0.012) && !(b.endsWith('R') && x > 0.012)).map((b) => [BONES.indexOf(b), FIELD[b](x, y, z)]);
    const lo = Math.min(...c.map((q) => q[1]));
    c = c.map(([b, d]) => [b, Math.exp(-(d - lo) / soft)]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = c.reduce((a, q) => a + q[1], 0);
    let left = 255;
    const q = c.map(([b, w]) => [b, Math.round((w / sum) * 255)]);
    for (const e of q) left -= e[1];
    q[0][1] += left;
    while (q.length < 4) q.push([0, 0]);
    skin.push(...q.map((e) => e[0]));
    w8.push(...q.map((e) => e[1]));
  }
  return { ...m, skin, w8 };
}

/* ------------------------------------------------------------------ Skin */
const hand = (() => {
  // Built hanging straight down from the wrist, thumb forward, then swung out to the arm angle.
  const [x, y, z] = J.W, f = [];
  f.push(egg([x, y - 0.055, z + 0.004], [0.021, 0.05, 0.041]), limb([x, y + 0.02, z], [x, y - 0.03, z], 0.029, 0.027));
  for (let i = 0; i < 4; i++) {
    const zz = z - 0.028 + i * 0.0195, l = [0.056, 0.068, 0.072, 0.06][i];
    f.push(limb([x, y - 0.085, zz], [x - 0.007, y - 0.085 - l * 0.55, zz * 1.04], 0.0115, 0.0108), limb([x - 0.007, y - 0.085 - l * 0.55, zz * 1.04], [x - 0.02, y - 0.085 - l, zz], 0.0108, 0.0092));
  }
  f.push(limb([x - 0.004, y - 0.035, z + 0.03], [x - 0.012, y - 0.075, z + 0.058], 0.0165, 0.0125), limb([x - 0.012, y - 0.075, z + 0.058], [x - 0.016, y - 0.105, z + 0.062], 0.0122, 0.01));
  return turn(melt(0.009, ...f), 'z', A, J.W);
})();
const armSkin = melt(0.012, limb(J.S, J.E, 0.05, 0.041), limb(J.E, on(0.36), 0.041, 0.044), limb(on(0.36), J.W, 0.043, 0.029));
const legSkin = melt(0.014, limb(J.L, J.K, 0.082, 0.056), limb([0.1, 0.44, 0.006], [0.1, 0.33, -0.012], 0.052, 0.058), limb([0.1, 0.33, -0.012], [0.1, 0.09, -0.008], 0.057, 0.037));
const neckSkin = melt(0.03, limb([0, 1.34, -0.012], [0, 1.54, 0.0], 0.066, 0.06), limb([-0.1, 1.355, -0.015], [0.1, 1.355, -0.015], 0.045));

const skull = melt(0.07, egg([0, 1.665, -0.006], [0.168, 0.178, 0.182]), egg([0, 1.575, 0.028], [0.132, 0.108, 0.128]));
const head = (() => {
  let h = melt(0.05, skull, ball([0, 1.497, 0.082], 0.036), both(ball([0.082, 1.575, 0.092], 0.052)));
  h = carve(0.045, h, both(egg([0.068, 1.643, 0.186], [0.034, 0.024, 0.02])));
  h = melt(0.022, h, egg([0, 1.602, 0.17], [0.022, 0.02, 0.026]), limb([0, 1.655, 0.158], [0, 1.61, 0.166], 0.012, 0.016), both(egg([0.017, 1.596, 0.162], [0.013, 0.012, 0.014])));
  h = melt(0.016, h, egg([0, 1.553, 0.144], [0.036, 0.011, 0.016]));
  const ear = carve(0.012, both(turn(egg([0.176, 1.61, -0.012], [0.018, 0.046, 0.031]), 'y', -0.35, [0.17, 1.61, -0.012])), both(egg([0.194, 1.614, 0.0], [0.012, 0.028, 0.016])));
  return melt(0.012, h, ear, limb([0, 1.44, 0], [0, 1.54, 0.01], 0.057, 0.06));
})();

/* ------------------------------------------------------------------ Hair and hats */
const hairline = (z) => lerp(lerp(1.525, 1.605, smooth(-0.16, -0.03, z)), 1.742, smooth(0.0, 0.13, z));
const cap = (t = 0.012) => meet(0.012, grow(skull, t), (x, y, z) => hairline(z) - y + Math.abs(x) * 0.12 * smooth(0, 0.1, z));
const strands = (n, f, k = 0.017) => melt(k, ...Array.from({ length: n }, (_, i) => f(n > 1 ? (i / (n - 1)) * 2 - 1 : 0, i)));
const HAIR = {
  boy: melt(0.02, cap(0.013), strands(8, (u, i) => {
    const w = (i % 3) - 1, h = 1.862 - u * u * 0.035 + (i % 2) * 0.008;
    return melt(0.02, limb([u * 0.1, 1.79, -0.115], [u * 0.118 + 0.01, h, 0.01], 0.047, 0.043), limb([u * 0.118 + 0.01, h, 0.01], [u * 0.128 + 0.018, h - 0.035, 0.112], 0.042, 0.032), limb([u * 0.128 + 0.018, h - 0.035, 0.112], [u * 0.132 + 0.034 + w * 0.004, h - 0.092 - (i % 2) * 0.012, 0.174 - u * u * 0.035], 0.031, 0.009));
  })),
  under: meet(0.01, cap(0.011), (x, y) => y - 1.755),
  short: melt(0.03, cap(0.014), egg([0, 1.79, 0.012], [0.15, 0.075, 0.145])),
  bald: meet(0.012, grow(skull, 0.009), (x, y, z) => Math.max(hairline(z) - y, y - 1.71 + Math.abs(z) * 0.15)),
  pony: melt(0.03, grow(meet(0.014, grow(skull, 0.013), (x, y, z) => hairline(z) - 0.012 - y), 0.003), egg([0, 1.775, 0.02], [0.155, 0.085, 0.15]), limb([0, 1.74, -0.17], [0, 1.72, -0.235], 0.03, 0.045), limb([0, 1.72, -0.235], [0.01, 1.5, -0.25], 0.045, 0.036), limb([0.01, 1.5, -0.25], [0.015, 1.39, -0.225], 0.036, 0.01), both(limb([0.15, 1.72, 0.09], [0.158, 1.58, 0.07], 0.018, 0.007))),
  bob: melt(0.03, grow(meet(0.014, grow(skull, 0.018), (x, y, z) => hairline(z) - 0.02 - y), 0.004), both(limb([0.135, 1.74, 0.04], [0.158, 1.51, 0.03], 0.045, 0.034)), both(limb([0.11, 1.7, -0.09], [0.12, 1.48, -0.085], 0.075, 0.055)), limb([0, 1.7, -0.13], [0, 1.47, -0.12], 0.08, 0.055), strands(5, (u) => limb([u * 0.09, 1.815, 0.03], [u * 0.12 + 0.02, 1.735, 0.16 - u * u * 0.04], 0.04, 0.014))),
};
const crown = (t, y0) => meet(0.006, grow(skull, t), (x, y) => y0 - y);
const HAT = {
  snapback: (() => {
    const dome = melt(0.02, crown(0.026, 1.725), meet(0.008, egg([0, 1.745, -0.005], [0.193, 0.135, 0.205]), (x, y) => 1.725 - y));
    const peak = meet(0.006, meet(0.006, egg([0, 1.735, 0.17], [0.135, 0.3, 0.155]), (x, y, z) => Math.abs(y - (1.736 - x * x * 1.1 - (z - 0.17) * 0.14)) - 0.0065), (x, y, z) => 0.12 - z);
    return [['hat', dome], ['hatdark', peak], ['hatalt', melt(0.004, ball([0, 1.882, -0.005], 0.013), meet(0.004, box([0, 1.795, 0.18], [0.045, 0.027, 0.04], 0.012), grow(dome, 0.007)))]];
  })(),
  bucket: [['hat', melt(0.012, meet(0.012, meet(0.012, grow(skull, 0.03), (x, y) => 1.72 - y), (x, y) => y - 1.862), (x, y, z) => { const k = Math.hypot(x / 0.95, z), h = 1.735 - (k - 0.18) * 0.62; return Math.max(Math.abs(y - h) - 0.011, k - 0.29, 0.17 - k) * 0.8; })]],
  songkok: [['hat', column([[1.725, 0.187, 0.2, 0.2, -0.006], [1.78, 0.186, 0.199, 0.199, -0.008], [1.868, 0.178, 0.192, 0.192, -0.01]], 2.05)]],
  helmet: (() => {
    const s = meet(0.016, egg([0, 1.715, -0.008], [0.2, 0.178, 0.216]), (x, y, z) => 1.69 - Math.max(0, -z) * 0.25 - y);
    return [['hat', carve(0.01, s, both(egg([0.05, 1.9, 0.02], [0.012, 0.05, 0.085])))], ['hatalt', meet(0.006, grow(s, 0.006), (x, y) => Math.abs(y - 1.735) - 0.017)], ['hatdark', both(path([[0.17, 1.7, 0.02], [0.165, 1.6, 0.045], [0.09, 1.5, 0.08], [0, 1.468, 0.09]], 0.008))]];
  })(),
  headphones: [['hat', both(turn(egg([0.205, 1.62, -0.012], [0.034, 0.06, 0.054]), 'z', 0.06, [0.2, 1.62, 0]))], ['hatalt', (x, y, z) => { const a = Math.hypot(Math.hypot(x / 1.02, (y - 1.655)) - 0.215, z + 0.012) - 0.013; return Math.max(a, 1.655 - y); }], ['hatdark', both(egg([0.183, 1.62, -0.012], [0.02, 0.054, 0.048]))]],
};

/* ------------------------------------------------------------------ Clothes */
/** Torso garment. `o` sets how low it hangs, how wide it is and how long the sleeves are. */
function shirt(o = {}) {
  const w = o.w ?? 1, dpt = o.d ?? 1, hem = o.hem ?? 0.795, belly = o.belly ?? 0, flare = o.flare ?? 1, bust = o.bust ?? 0, sw = o.sw ?? 1;
  const rows = [
    ...(hem < 0.75 ? [[hem, 0.195 * w * flare, 0.158 * dpt * flare, 0.15 * dpt * flare]] : []), [Math.max(hem, 0.75), 0.193 * w, 0.137 * dpt + belly * 0.4, 0.137 * dpt], [0.86, 0.176 * w, 0.126 * dpt + belly * 0.8, 0.122 * dpt], [0.95, 0.161 * w, 0.119 * dpt + belly, 0.112 * dpt],
    [1.08, 0.166 * w, 0.121 * dpt + belly * 0.8, 0.117 * dpt], [1.23, 0.183 * w * sw, 0.127 * dpt + bust, 0.126 * dpt], [1.33, 0.172 * w * sw, 0.108 * dpt, 0.119 * dpt], [1.395, 0.108, 0.078, 0.092], [1.437, 0.074, 0.066, 0.076],
  ];
  const end = o.sleeve ?? 0.17, r = o.sr ?? 0.066, re = o.se ?? 0.076, S = J.S;
  let f = melt(0.04, column(rows, 2.35), both(limb([0.07, 1.372, -0.012], [S[0] * sw - 0.012, S[1] + 0.002, S[2]], 0.05, r - 0.012)));
  if (end > 0) {
    let s = end > 0.3 ? melt(0.01, limb(S, J.E, r, re * 0.93), limb(J.E, on(end), re * 0.93, re * 0.8)) : limb(S, on(end), r, re);
    if (o.crease !== 0) s = folds(s, 0.0055 * (o.crease ?? 1), 13, 15, 4);
    s = melt(0.004, cut(s, on(end), D, 0.008), cut(cut(limb(on(end - 0.05), on(end + 0.03), (end > 0.3 ? re * 0.8 : re) + 0.0035), on(end), D, 0.007), on(end - 0.02), D.map((v) => -v), 0.004));
    f = melt(0.03, f, both(s));
  } else f = carve(0.02, f, both(limb([S[0] + 0.035, S[1] + 0.02, S[2]], on(0.2), 0.062)));
  f = folds(f, 0.006 * (o.crease ?? 1), 6.5, 15, o.seed ?? 0);
  // Open neck and hollow hem, so skin shows where it should
  f = carve(0.008, f, limb([0, 1.405, 0.006], [0, 1.52, 0.014], 0.062, 0.095));
  // A stitched band along the bottom edge
  return grow(f, (x, y) => 0.0035 * smooth(hem + 0.028, hem + 0.018, y));
}
const collarRib = ring([0, 1.418, 0.0], 0.071, 0.078, 0.0105);
const polo = melt(0.006, ...[1, -1].map((s) => turn(meet(0.005, column([[1.4, 0.083, 0.088, 0.086, 0.004], [1.452, 0.071, 0.071, 0.078, 0.0]], 2), (x, y, z) => 0.05 - Math.hypot(x, z - 0.002) + (z > 0 ? Math.max(0, 0.022 - x * s * 1) : 0)), 'x', 0.02, [0, 1.42, 0])));
const TOPS = {
  tee: [['top', shirt()], ['topalt', collarRib]],
  jersey: [['top', shirt({ sr: 0.067, se: 0.079, w: 1.02, seed: 3 })], ['topalt', melt(0.004, collarRib, both(cut(cut(grow(limb(J.S, on(0.17), 0.067, 0.079), 0.004), on(0.17), D, 0.003), on(0.153), D.map((v) => -v), 0.003)))]],
  shirt: [['top', shirt({ sr: 0.067, se: 0.081, w: 1.04, hem: 0.78, seed: 7 })], ['topalt', melt(0.003, polo, meet(0.004, box([0, 1.1, 0.13], [0.014, 0.3, 0.05], 0.004), grow(shirt({ sr: 0.067, se: 0.081, w: 1.04, hem: 0.78, seed: 7 }), 0.004)))]],
  hoodie: [['top', melt(0.03, shirt({ w: 1.1, d: 1.13, sleeve: 0.5, sr: 0.085, se: 0.076, hem: 0.762, crease: 1.7, seed: 11 }), limb([-0.06, 1.43, -0.085], [0.06, 1.43, -0.085], 0.062), both(limb([0.07, 1.435, -0.06], [0.078, 1.415, 0.045], 0.042, 0.026)))],
    ['topdark', melt(0.01, meet(0.012, box([0, 0.93, 0.15], [0.11, 0.075, 0.04], 0.02), (x, y) => Math.abs(x) - 0.115 + smooth(0.9, 1.0, y) * 0.045), both(cut(limb(on(0.47), on(0.515), 0.053, 0.05), on(0.515), D, 0.005)), meet(0.006, column([[0.768, 0.186, 0.142, 0.138], [0.812, 0.189, 0.145, 0.142]]), (x, y) => y - 0.815))],
    ['topalt', both(melt(0.004, path([[0.028, 1.4, 0.1], [0.034, 1.34, 0.139], [0.036, 1.25, 0.152]], 0.0052), limb([0.036, 1.25, 0.152], [0.036, 1.225, 0.153], 0.0075)))]],
  melayu: [['top', shirt({ w: 1.05, d: 1.05, hem: 0.56, flare: 1.02, sleeve: 0.5, sr: 0.08, se: 0.085, crease: 0.8, seed: 5 })], ['topalt', melt(0.004, collarRib, ball([0, 1.375, 0.093], 0.008), ball([0, 1.335, 0.112], 0.008))],
    ['samping', folds(column([[0.5, 0.225, 0.18, 0.17], [0.68, 0.208, 0.168, 0.16], [0.9, 0.186, 0.144, 0.138]], 2.2), 0.005, 10, 5, 2)]],
  vest: [['top', grow(shirt({ w: 1.09, d: 1.18, sleeve: 0, hem: 0.8, crease: 0.3 }), (x, y) => 0.008 * Math.abs(Math.sin((y - 0.8) * 34)))], ['topalt', melt(0.004, meet(0.004, box([0, 1.1, 0.15], [0.011, 0.31, 0.05], 0.004), grow(shirt({ w: 1.09, d: 1.18, sleeve: 0, hem: 0.8, crease: 0.3 }), 0.0125)), limb([-0.06, 1.425, -0.05], [0.06, 1.425, -0.05], 0.03))],
    ['under', shirt({ sleeve: 0.16, crease: 0.8 })]],
};
const hipsBlock = (w = 1, b = 0) => column([[0.76, 0.158 * w, 0.112 + b * 0.5, 0.122], [0.86, 0.156 * w, 0.112 + b, 0.118], [0.96, 0.146 * w, 0.104 + b, 0.104]]);
/** Trousers down to height `to`, with radii at the thigh, knee and hem. */
function pants(to, rt, rk, re, o = {}) {
  let leg = to > 0.44 ? limb([0.098, 0.8, 0], [0.102, to, 0.004], rt, re) : melt(0.012, limb([0.093, 0.79, 0], [0.1, 0.44, 0.006], rt * 0.96, rk), limb([0.1, 0.44, 0.006], [0.1, to, -0.004], rk, re));
  leg = folds(leg, o.crease ?? 0.007, 7, 13, 9);
  leg = grow(leg, (x, y, z) => 0.007 * smooth(0.12, 0.02, Math.abs(y - to - 0.06)) * Math.sin(y * 95 + z * 14 + x * 9));
  let f = melt(0.035, hipsBlock(o.w, o.b), both(cut(leg, [0, to, 0], [0, -1, 0], 0.006)));
  if (o.pocket) f = melt(0.01, f, both(box([0.182, 0.55, 0.0], [0.02, 0.062, 0.055], 0.012)));
  return f;
}
const LOWS = { long: pants(0.075, 0.093, 0.074, 0.066), cargo: pants(0.08, 0.099, 0.084, 0.068, { pocket: 1, crease: 0.009 }), short: pants(0.475, 0.096, 0.1, 0.106), sarong: folds(column([[0.09, 0.2, 0.155, 0.15], [0.45, 0.186, 0.146, 0.145], [0.8, 0.17, 0.13, 0.134], [0.97, 0.15, 0.112, 0.112]], 2.3), 0.01, 11, 2.5, 6) };
const upper = both(meet(0.01, melt(0.035, limb([0.1, 0.062, -0.035], [0.1, 0.05, 0.12], 0.05, 0.043), limb([0.1, 0.06, -0.02], [0.1, 0.115, -0.018], 0.05, 0.047), limb([0.1, 0.095, 0.02], [0.1, 0.055, 0.11], 0.036, 0.03)), (x, y) => Math.max(0.03 - y, y - 0.128)));
const sole = both((x, y, z) => { const t = clamp((z + 0.08) / 0.24, 0, 1), w = 0.043 + 0.012 * Math.sin(t * 3.1) + 0.004 * t, c = 0.1 + 0.004 * t; const d = Math.hypot(Math.max(Math.abs(x - c) - 0.012, 0), Math.max(Math.abs(z - 0.045) - 0.095, 0)) - w + 0.012; return Math.hypot(Math.max(d + 0.006, 0), Math.max(Math.abs(y - 0.021) - 0.015, 0)) - 0.006; });
const SHOE = [['shoe', upper], ['sole', melt(0.004, sole, both(melt(0.003, ...[0, 1, 2].map((i) => limb([0.082, 0.098 - i * 0.011, 0.045 + i * 0.022], [0.118, 0.098 - i * 0.011, 0.045 + i * 0.022], 0.0055)))))], ['sock', both(limb([0.1, 0.1, -0.016], [0.1, 0.172, -0.012], 0.052, 0.052))]];
/* Race shoes: a tall curved foam sole under a thin upper. Each pair wears its own mark. */
const foam = both((x, y, z) => {
  const t = clamp((z + 0.112) / 0.288, 0, 1), w = 0.04 + 0.0135 * Math.sin(t * 3.1) + 0.0075 * smooth(0.35, 0, t), c = 0.1 + 0.004 * t, lo = 0.003 + 0.034 * smooth(0.62, 1, t) + 0.008 * smooth(0.14, 0, t), hi = 0.069 - 0.017 * t + 0.02 * smooth(0.8, 1, t);
  const d = Math.hypot(Math.max(Math.abs(x - c) - 0.012, 0), Math.max(Math.abs(z - 0.032) - 0.1, 0)) - w + 0.012, m = (lo + hi) / 2, h = (hi - lo) / 2, groove = 0.0026 * smooth(0.0045, 0.001, Math.abs(y - lo - (hi - lo) * 0.52 - 0.006 * Math.sin(z * 38)));
  return Math.hypot(Math.max(d + 0.009, 0), Math.max(Math.abs(y - m) - h + 0.009, 0)) - 0.009 + groove;
});
const knit = both(meet(0.01, melt(0.035, limb([0.1, 0.082, -0.035], [0.1, 0.064, 0.12], 0.049, 0.04), limb([0.1, 0.08, -0.024], [0.1, 0.135, -0.022], 0.049, 0.045), limb([0.1, 0.112, 0.018], [0.1, 0.07, 0.11], 0.036, 0.029)), (x, y) => Math.max(0.052 - y, y - 0.147)));
const line2 = (pts, r0, r1 = r0) => (z, y) => { let d = 9; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i], dx = c - a, dy = e - b, h = clamp(((z - a) * dx + (y - b) * dy) / (dx * dx + dy * dy), 0, 1); d = Math.min(d, Math.hypot(z - a - dx * h, y - b - dy * h) - lerp(r0, r1, (i - 1 + h) / (pts.length - 1))); } return d; };
const onSide = (f2) => meet(0.002, grow(knit, 0.0028), (x, y, z) => Math.max(f2(z, y), 0.022 - Math.abs(Math.abs(x) - 0.1)));
const swell = (y0, k) => (z, y) => Math.max(Math.abs(y - y0 - 0.0085 * Math.sin((z + k) * 82) - z * -0.16) - 0.0046, Math.abs(z - 0.028) - 0.058);
const MARKS = {
  ombak: (z, y) => Math.min(swell(0.084, 0)(z, y), swell(0.104, 0.004)(z, y) + (z > 0.062 ? (z - 0.062) * 0.6 : 0)),
  sayap: (z, y) => Math.min(line2([[0.078, 0.076], [0.02, 0.086], [-0.05, 0.121]], 0.0085, 0.002)(z, y), line2([[0.05, 0.074], [0.0, 0.081], [-0.052, 0.102]], 0.0065, 0.002)(z, y), line2([[0.02, 0.071], [-0.018, 0.075], [-0.05, 0.086]], 0.005, 0.002)(z, y)),
  petir: line2([[0.086, 0.079], [0.022, 0.104], [0.034, 0.081], [-0.05, 0.119]], 0.0075, 0.0045),
};
const RACE = [['shoe', knit], ['sole', foam],
  ['shoealt', melt(0.003, both(melt(0.003, ...[0, 1, 2, 3].map((i) => limb([0.084, 0.123 - i * 0.0105, 0.034 + i * 0.019], [0.116, 0.123 - i * 0.0105, 0.034 + i * 0.019], 0.0048)))), meet(0.003, grow(knit, 0.0022), (x, y, z) => z + 0.058), meet(0.003, grow(knit, 0.0018), (x, y, z) => 0.118 - z))],
  ['sock', both(limb([0.1, 0.12, -0.016], [0.1, 0.19, -0.012], 0.05, 0.052))]];
const bag = (o) => [
  ['bag', melt(0.012, folds(box([0, 1.13, -0.2], [0.135, 0.175, 0.075], 0.05), 0.004, 8, 8), both(path([[0.085, 1.29, -0.135], [0.095, 1.4 + o * 0.6, -0.075], [0.1, 1.408 + o * 0.6, 0.01], [0.1, 1.33, 0.1 + o], [0.108, 1.2, 0.13 + o], [0.128, 1.07, 0.112 + o], [0.17 + o, 0.99, 0.0], [0.13, 0.99, -0.13]], 0.019)), limb([-0.03, 1.32, -0.18], [0.03, 1.32, -0.18], 0.012))],
  ['bagalt', melt(0.008, box([0, 1.07, -0.272], [0.098, 0.082, 0.022], 0.018), limb([-0.075, 1.21, -0.273], [0.075, 1.21, -0.273], 0.0075))],
];
const BAGS = { bag: bag(0), bagwide: bag(0.028) };

/* ------------------------------------------------------------------ Townsfolk */
const NPC_FACE = [['eye', both(egg([0.062, 1.638, 0.166], [0.0135, 0.019, 0.011]))], ['hair', both(limb([0.04, 1.683, 0.17], [0.084, 1.686, 0.155], 0.0055, 0.004))], ['lip', path([[-0.034, 1.56, 0.151], [-0.018, 1.55, 0.161], [0, 1.547, 0.165], [0.018, 1.55, 0.161], [0.034, 1.56, 0.151]], 0.0055)]];
const scarf = (() => {
  const wrap = melt(0.05, grow(skull, 0.024), limb([0, 1.52, -0.01], [0, 1.42, -0.005], 0.115, 0.1), column([[1.15, 0.19, 0.16, 0.13], [1.28, 0.21, 0.15, 0.14], [1.4, 0.13, 0.115, 0.115], [1.47, 0.1, 0.1, 0.1]], 2.1));
  return carve(0.02, folds(wrap, 0.007, 7, 9, 3), egg([0, 1.605, 0.185], [0.108, 0.128, 0.09]));
})();
const sportScarf = carve(0.018, melt(0.04, grow(skull, 0.018), limb([0, 1.53, -0.01], [0, 1.39, -0.01], 0.1, 0.088)), egg([0, 1.605, 0.185], [0.106, 0.126, 0.09]));
const shoesSimple = both(melt(0.03, limb([0.1, 0.05, -0.04], [0.1, 0.045, 0.125], 0.05, 0.042), limb([0.1, 0.06, -0.02], [0.1, 0.1, -0.015], 0.05, 0.045)));
const kurung = shirt({ hem: 0.46, flare: 1.13, w: 0.95, d: 0.97, sleeve: 0.5, sr: 0.078, se: 0.086, bust: 0.018, sw: 0.94, crease: 1.2, seed: 21 });
const skirt = folds(column([[0.07, 0.2, 0.17, 0.165], [0.45, 0.185, 0.152, 0.15], [0.8, 0.165, 0.125, 0.13], [0.93, 0.14, 0.105, 0.105]], 2.2), 0.012, 12, 2.5, 8);
export const NPCS = {
  abang: [['skin', armSkin], ['skin', neckSkin], ['top', shirt({ w: 1.06, d: 1.05, seed: 2 })], ['low', pants(0.075, 0.094, 0.076, 0.067)], ['shoe', shoesSimple], ['hair', HAIR.short], ...NPC_FACE],
  uncle: [['skin', armSkin], ['skin', neckSkin], ['top', melt(0.005, shirt({ w: 1.16, d: 1.12, belly: 0.05, hem: 0.76, sr: 0.073, se: 0.086, seed: 5 }), polo)], ['low', pants(0.075, 0.1, 0.082, 0.072, { w: 1.06, b: 0.03 })], ['shoe', shoesSimple], ['eye', HAT.songkok[0][1]], ['hair', melt(0.01, HAIR.bald, both(limb([0.004, 1.577, 0.166], [0.036, 1.57, 0.15], 0.0085, 0.004)))], ...NPC_FACE],
  makcik: [['top', kurung], ['low', skirt], ['shoe', shoesSimple], ['hair', scarf], ...NPC_FACE.filter((q) => q[0] !== 'hair'), ['brow', NPC_FACE[1][1]]],
  kakak: [['skin', armSkin], ['skin', neckSkin], ['top', shirt({ w: 0.93, d: 0.94, bust: 0.018, sw: 0.93, hem: 0.82, sleeve: 0.13, seed: 6 })], ['low', pants(0.09, 0.092, 0.068, 0.055, { crease: 0.004 })], ['shoe', shoesSimple], ['hair', HAIR.pony], ...NPC_FACE],
  pelari: [['skin', armSkin], ['skin', neckSkin], ['skin', both(legSkin)], ['top', shirt({ w: 1.0, sleeve: 0, seed: 8 })], ['low', pants(0.56, 0.098, 0.1, 0.108)], ['shoe', shoesSimple], ['hair', HAIR.short], ...NPC_FACE],
  atlet: [['top', shirt({ w: 0.93, d: 0.94, bust: 0.016, sw: 0.93, hem: 0.7, flare: 0.98, sleeve: 0.5, sr: 0.068, se: 0.062, seed: 9, crease: 0.7 })], ['low', pants(0.08, 0.086, 0.06, 0.045, { crease: 0.003 })], ['shoe', shoesSimple], ['hair', sportScarf], ...NPC_FACE.filter((q) => q[0] !== 'hair'), ['brow', NPC_FACE[1][1]]],
};

/** Kart rivals and delivery riders: same build as the boy, lighter mesh, visor helmet. */
const lid = melt(0.02, egg([0, 1.665, -0.004], [0.205, 0.218, 0.222]), egg([0, 1.575, 0.05], [0.16, 0.115, 0.17]));
const RACER = [['skin', armSkin], ['top', shirt({ w: 1.03, seed: 4 })], ['low', pants(0.075, 0.094, 0.076, 0.067)], ['shoe', shoesSimple],
  ['hat', carve(0.012, lid, meet(0.02, egg([0, 1.66, 0.2], [0.17, 0.068, 0.12]), (x, y, z) => 0.06 - z))], ['visor', meet(0.01, grow(lid, -0.004), (x, y, z) => Math.max(Math.abs(y - 1.66) - 0.075, 0.05 - z))],
  ['hatalt', meet(0.004, grow(lid, 0.004), (x, y) => Math.max(Math.abs(Math.abs(x) - 0.05) - 0.014, 1.72 - y))]];
NPCS.racer = RACER;

/* ------------------------------------------------------------------ Output */
const LO = [-0.72, -0.02, -0.42], HI = [0.72, 2.02, 0.42];
const bounds = (f, h = 0.05) => {
  // Coarse scan to find where the shape is, so the fine mesh only covers that.
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let x = LO[0]; x <= HI[0]; x += h) for (let y = LO[1]; y <= HI[1]; y += h) for (let z = LO[2]; z <= HI[2]; z += h) if (f(x, y, z) < h) { [x, y, z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); }
  return [lo.map((v) => v - h), hi.map((v) => v + h)];
};
const make = (f, h, o) => { const [lo, hi] = bounds(f); return mesh(f, lo, hi, h, o); };
const BODY = ['hips', 'torso', 'head', 'aL', 'fL', 'aR', 'fR'], LEGS = ['hips', 'lL', 'sL', 'lR', 'sR'], ALL = BONES;

export function people(log) {
  const out = [], put = (name, slot, m, extra = {}) => { out.push({ name, slot, ...m, ...extra }); log(name, slot, m.idx.length / 3); };
  put('skin/hands', 'skin', weights(make(both(hand), 0.0105), ['fL', 'fR']));
  put('skin/arms', 'skin', weights(make(both(armSkin), 0.021), BODY));
  put('skin/neck', 'skin', weights(make(neckSkin, 0.022), ['torso', 'head'], 0.03));
  put('skin/legs', 'skin', weights(make(both(legSkin), 0.024), LEGS));
  put('head', 'skin', make(head, 0.0145, { soft: 0.004 }), { face: true });
  for (const k of ['boy', 'under']) put('hair/' + k, 'hair', make(HAIR[k], 0.0155, { soft: 0.004 }));
  for (const [k, parts] of Object.entries(HAT)) for (const [s, f] of parts) put('hat/' + k, s, make(f, s === 'hat' ? 0.0145 : 0.0095, { soft: 0.003 }));
  for (const [k, parts] of Object.entries(TOPS)) for (const [s, f] of parts) {
    const others = parts.filter((p) => p[1] !== f && p[0] !== 'under').map((p) => p[1]);
    let m = make(f, s === 'topalt' ? 0.0115 : 0.021, { soft: 0.006 });
    if (s !== 'topalt') m = hide(m, others.length ? others : [() => 1], 0.014);
    put('top/' + k, s, weights(m, s === 'samping' ? ['hips', 'lL', 'lR'] : k === 'melayu' ? [...BODY, 'lL', 'lR'] : BODY, s === 'samping' ? 0.05 : 0.022), { print: s === 'top' || s === 'samping' });
  }
  for (const [k, f] of Object.entries(LOWS)) put('low/' + k, 'low', weights(make(f, 0.022, { soft: 0.007 }), LEGS, k === 'sarong' ? 0.05 : 0.022), { print: k === 'sarong' });
  for (const [s, f] of SHOE) put('shoe', s, weights(make(f, s === 'sock' ? 0.018 : 0.0125, { soft: 0.004 }), ['sL', 'sR']));
  for (const [s, f] of RACE) put('shoe/race', s, weights(make(f, s === 'sock' ? 0.018 : s === 'shoealt' ? 0.0085 : 0.0105, { soft: 0.0035 }), ['sL', 'sR']));
  for (const [k, f] of Object.entries(MARKS)) put('shoe/' + k, 'mark', weights(make(onSide(f), 0.0068, { soft: 0.003 }), ['sL', 'sR']));
  for (const [k, b] of Object.entries(BAGS)) for (const [s, f] of b) put(k, s, weights(make(f, 0.0185, { soft: 0.005 }), ['torso']));
  const FINE = new Set(['eye', 'lip', 'brow']);
  for (const [k, parts] of Object.entries(NPCS)) for (const [lod, h] of [[0, 0.035], [1, 0.066]]) {
    const solids = [...parts.map((p) => p[1]), ...(k === 'racer' ? [] : [head])];
    const list = [...parts, ...(k === 'racer' ? [] : [['skin', head]]), ...(lod ? [] : [['skin', both(hand)]])];
    for (const [s, f] of list) {
      const small = FINE.has(s) && f !== HAT.songkok[0][1], isHead = f === head || s === 'hair' || s === 'hat' || s === 'visor' || s === 'hatalt' || f === HAT.songkok[0][1];
      if (small && lod) continue;
      if (lod && f === polo) continue;
      const q = small ? 0.011 : f === head ? h * 0.78 : isHead ? h * 0.82 : s === 'shoe' ? h * 0.8 : lod === 0 && list.indexOf(list.find((e) => e[1] === f)) === list.length - 1 ? 0.018 : h;
      let m = make(f === armSkin ? both(f) : f, q, { soft: small ? 0.003 : 0.009 });
      m = hide(m, solids.filter((g) => g !== f && !(g === armSkin)), h * 0.22);
      if (!m.idx.length) continue;
      const bones = small || (isHead && f !== scarf && f !== sportScarf) ? ['head'] : f === scarf || f === sportScarf ? ['torso', 'head'] : s === 'shoe' ? ['sL', 'sR'] : s === 'low' ? LEGS : f === kurung ? [...BODY, 'lL', 'lR'] : s === 'top' ? BODY : ALL;
      put(`npc/${k}/${lod}`, s, weights(m, bones, f === skirt || f === kurung ? 0.05 : 0.022));
    }
  }
  return out;
}
void noise;
/** Shared with the other sculpting scripts. */
export { armSkin, BODY, D, hand, kurung, LEGS, legSkin, LOWS, on, pants, shirt, skirt };
