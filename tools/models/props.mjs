/** Things people hold, ride and kick in the activities, sculpted with the same kit as the characters. Forward is +z. */
import { MORE } from './more.mjs';
import { ball, both, box, carve, cut, egg, grow, limb, melt, mesh, ring } from './sdf.mjs';

const { abs, cos, hypot, max, min, sin, sqrt, PI } = Math;
const lin = (hex, rough) => [...[16, 8, 0].map((s) => ((hex >> s) & 255) / 255).map((v) => +(v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(4)), rough, 0];
/** Flat outline (x, y) given a thickness along z. */
const slab = (f2, z0, half, r) => (x, y, z) => { const a = f2(x, y) + r, b = abs(z - z0) - half + r; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; };
const disc2 = (x0, y0, r) => (x, y) => hypot(x - x0, y - y0) - r;
const soft = (a, b, k) => (x, y) => { const p = a(x, y), q = b(x, y), h = max(k - abs(p - q), 0) / k; return min(p, q) - h * h * k * 0.25; };
/* Guitar: face to +z, neck along +x. */
const eight = soft(disc2(-0.13, 0, 0.185), disc2(0.115, 0, 0.138), 0.1);
const GITAR = [
  ['side', 0x7a3b1c, 0.35, 0.013, slab(eight, 0, 0.048, 0.014)],
  ['face', 0xe3a95c, 0.3, 0.013, slab((x, y) => eight(x, y) + 0.016, 0.045, 0.009, 0.003)],
  ['hole', 0x1b0f08, 0.8, 0.0075, slab(disc2(0.055, 0, 0.047), 0.054, 0.0045, 0.002)],
  ['neck', 0x2a170c, 0.45, 0.0095, melt(0.006, box([0.36, 0, 0.056], [0.27, 0.025, 0.012], 0.008), box([-0.215, 0, 0.056], [0.017, 0.07, 0.008], 0.005))],
  ['head', 0x6b3416, 0.35, 0.0095, melt(0.01, box([0.685, 0, 0.044], [0.075, 0.037, 0.0095], 0.006), box([0.61, 0, 0.046], [0.02, 0.026, 0.01], 0.006))],
  ['peg', 0xe9edf0, 0.2, 0.007, (x, y, z) => { let d = 9; for (const px of [0.645, 0.69, 0.735]) d = min(d, hypot(max(abs(x - px) - 0.007, 0), max(abs(abs(y) - 0.05) - 0.009, 0), z - 0.044) - 0.006); return d; }],
];

/* Pedal boat shaped like a swan. */
const hull = melt(0.16, egg([0, 0.3, -0.02], [0.8, 0.5, 1.38]), egg([0, 0.62, -1.18], [0.36, 0.34, 0.42]), egg([0, 0.86, -1.42], [0.16, 0.22, 0.24]));
const well = melt(0.1, egg([0, 0.95, -0.12], [0.56, 0.62, 0.84]), box([0, 0.75, -0.12], [0.46, 0.38, 0.62], 0.16));
const wing = both(melt(0.09, egg([0.7, 0.56, -0.18], [0.17, 0.3, 0.86]), egg([0.68, 0.76, -0.66], [0.13, 0.28, 0.5]), egg([0.62, 0.98, -1.02], [0.09, 0.2, 0.3])));
const neckPath = [[0, 0.42, 1.0], [0, 0.78, 1.3], [0, 1.16, 1.34], [0, 1.52, 1.19], [0, 1.76, 1.17]];
const neck = melt(0.12, ...neckPath.slice(1).map((p, i) => limb(neckPath[i], p, 0.27 - i * 0.045, 0.225 - i * 0.045)), egg([0, 1.86, 1.27], [0.125, 0.13, 0.2]));
const feathers = (f) => grow(f, (x, y, z) => 0.012 * sin((z + abs(x) * 0.5) * 17 + y * 6) * max(0, min(1, (y - 0.3) * 3)));
const body = cut(carve(0.05, melt(0.1, hull, feathers(wing), neck), well), [0, 0.03, 0], [0, -1, 0], 0.02);
const ANGSA = [
  ['paint', 0xffffff, 0.35, 0.05, body],
  ['bill', 0xf28a1d, 0.4, 0.022, melt(0.03, limb([0, 1.84, 1.42], [0, 1.78, 1.64], 0.064, 0.03), egg([0, 1.8, 1.5], [0.06, 0.035, 0.12]))],
  ['black', 0x16181c, 0.3, 0.018, melt(0.02, ball([0, 1.9, 1.45], 0.036), both(ball([0.104, 1.9, 1.33], 0.028)), both(limb([0.05, 1.88, 1.42], [0.1, 1.9, 1.34], 0.015)))],
  ['seat', 0x1c6dd0, 0.55, 0.036, melt(0.03, box([0, 0.36, -0.42], [0.45, 0.075, 0.25], 0.05), box([0, 0.62, -0.69], [0.45, 0.24, 0.06], 0.05))],
  ['steel', 0xc9d0d6, 0.2, 0.022, melt(0.01, limb([0, 0.3, 0.42], [0, 0.72, 0.3], 0.026), limb([-0.16, 0.73, 0.29], [0.16, 0.73, 0.29], 0.021))],
];

/* Rattan ball: six woven belts that leave the twelve five-sided holes. */
const G = (1 + sqrt(5)) / 2, AX = [[0, 1, G], [0, 1, -G], [1, G, 0], [1, -G, 0], [G, 0, 1], [-G, 0, 1]].map((v) => v.map((q) => q / hypot(1, G)));
const belt = (a, R, o, t, ph) => {
  const u = abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0], l = hypot(...u), U = u.map((q) => q / l), V = [a[1] * U[2] - a[2] * U[1], a[2] * U[0] - a[0] * U[2], a[0] * U[1] - a[1] * U[0]];
  return (x, y, z) => {
    const h = x * a[0] + y * a[1] + z * a[2], p = x * U[0] + y * U[1] + z * U[2], q = x * V[0] + y * V[1] + z * V[2], w = R + 0.0045 * cos(5 * Math.atan2(q, p) + ph);
    return hypot(hypot(p, q) - sqrt(w * w - o * o), h - o) - t;
  };
};
const straps = AX.flatMap((a, i) => [-0.021, 0, 0.021].map((o) => belt(a, 0.108, o, 0.0098, i * 1.3)));
const RAGA = [['rattan', 0xd9a154, 0.55, 0.0078, (x, y, z) => { let d = 9; for (const f of straps) d = min(d, f(x, y, z)); return d; }]];

/* Wooden spinning top and frame drum. */
const GASING = [['paint', 0xffffff, 0.3, 0.012, melt(0.02, egg([0, 0.1, 0], [0.115, 0.055, 0.115]), limb([0, 0.1, 0], [0, 0.012, 0], 0.045, 0.008), limb([0, 0.13, 0], [0, 0.2, 0], 0.024, 0.014))], ['band', 0xf2c230, 0.3, 0.011, ring([0, 0.1, 0], 0.113, 0.113, 0.008)]];
const KOMPANG = [['wood', 0x8a4a22, 0.45, 0.013, carve(0.004, slab(disc2(0, 0, 0.165), 0, 0.045, 0.012), slab(disc2(0, 0, 0.147), -0.02, 0.05, 0.004))], ['skin', 0xf0e2c6, 0.7, 0.012, slab(disc2(0, 0, 0.153), 0.042, 0.008, 0.003)], ['stud', 0xd9a441, 0.25, 0.008, (x, y, z) => { const a = Math.round((Math.atan2(y, x) / PI) * 9) * (PI / 9); return hypot(x - cos(a) * 0.166, y - sin(a) * 0.166, z - 0.024) - 0.0085; }]];

/* Duck on the water, so only its upper half matters. */
const ITIK = [
  ['paint', 0xffffff, 0.75, 0.02, melt(0.05, egg([0, 0.07, -0.02], [0.13, 0.11, 0.21]), egg([0, 0.15, -0.2], [0.05, 0.06, 0.08]), limb([0, 0.1, 0.13], [0, 0.26, 0.17], 0.062, 0.045), egg([0, 0.3, 0.19], [0.058, 0.056, 0.07]), both(egg([0.105, 0.1, -0.05], [0.045, 0.08, 0.16])))],
  ['bill', 0xf0952a, 0.5, 0.012, egg([0, 0.285, 0.275], [0.03, 0.013, 0.05])],
  ['black', 0x14161a, 0.3, 0.009, both(ball([0.047, 0.312, 0.215], 0.012))],
];

/* Black gourd water jar from Sayong, and a congkak board shaped like a boat. */
const LABU = [
  ['paint', 0xffffff, 0.3, 0.014, melt(0.05, egg([0, 0.1, 0], [0.125, 0.1, 0.125]), limb([0, 0.16, 0], [0, 0.25, 0], 0.045, 0.03), ball([0, 0.27, 0], 0.052), limb([0, 0.3, 0], [0, 0.345, 0], 0.024, 0.03))],
  ['band', 0xc9a24b, 0.3, 0.008, (x, y, z) => min(...[0.075, 0.13].map((h) => hypot(hypot(x, z) - (h < 0.1 ? 0.122 : 0.1205), y - h) - 0.0045))],
];
const pits = (x, y, z) => { let d = 9; for (let i = -3; i <= 3; i++) d = min(d, hypot(x - i * 0.083, y - 0.092, abs(z) - 0.042) - 0.034); return min(d, hypot(abs(x) - 0.345, y - 0.098, z) - 0.052); };
const CONGKAK = [
  ['wood', 0x8f4c20, 0.32, 0.0125, carve(0.006, cut(melt(0.05, egg([0, 0.085, 0], [0.45, 0.085, 0.115]), both(limb([0.38, 0.07, 0], [0.5, 0.125, 0], 0.03, 0.014))), [0, 0.092, 0], [0, 1, 0], 0.008), pits)],
  ['foot', 0x6e3714, 0.4, 0.013, both(egg([0.2, 0.012, 0], [0.06, 0.02, 0.07]))],
  ['shell', 0xf7ecd6, 0.3, 0.0085, (x, y, z) => { let d = 9; for (let i = 0; i < 9; i++) { const c = i * 37 % 7 - 3, q = i % 2 ? 1 : -1; d = min(d, hypot((x - c * 0.083 - ((i * 13) % 5 - 2) * 0.004) / 1.5, y - 0.066, z - q * 0.042 - ((i * 7) % 5 - 2) * 0.004) - 0.0075); } return d; }],
];

/* Stand-up electric scooter. The front half turns with the handlebar and the wheels spin, so each is its own model. */
const AXF = [0.112, 0.485], AXB = [0.112, -0.45];
/** A thin mudguard hugging a wheel, from `up` metres above the axle. */
const guard = ([ay, az], r, half, from, to) => (x, y, z) => { const d = hypot(y - ay, z - az), a = Math.atan2(z - az, y - ay), m = (from + to) / 2, w = (to - from) / 2; return max(hypot(max(abs(x) - half + 0.012, 0), abs(d - r - max(0, 1 - (x / half) ** 2) * 0.008)) - 0.009, (abs(a - m) - w) * d); };
const BAR = [[0, 1.145, 0.318], [0.12, 1.165, 0.312], [0.262, 1.158, 0.268]];
const SKUTER = [
  ['paint', 0xffffff, 0.24, 0.011, melt(0.035, box([0, 0.132, -0.06], [0.086, 0.034, 0.315], 0.026), limb([0, 0.14, 0.2], [0, 0.25, 0.41], 0.047, 0.041), limb([0, 0.14, -0.33], [0, 0.17, -0.4], 0.05, 0.036))],
  ['guard', 0x23272e, 0.45, 0.01, melt(0.014, guard(AXB, 0.128, 0.044, -1.75, 0.95), both(limb([0.054, 0.14, -0.3], [0.056, 0.112, -0.45], 0.019, 0.022)))],
  ['mat', 0x17191d, 0.85, 0.0095, (x, y, z) => box([0, 0.166, -0.07], [0.07, 0.009, 0.285], 0.007)(x, y, z) - 0.0022 * max(0, sin(z * 210))],
  ['trim', 0xffc61a, 0.3, 0.0085, both(limb([0.0855, 0.132, 0.2], [0.0855, 0.132, -0.32], 0.0085))],
  ['tail', 0xff2a1f, 0.3, 0.009, box([0, 0.222, -0.543], [0.03, 0.013, 0.01], 0.008)],
];
const DEPAN = [
  ['paint', 0xffffff, 0.24, 0.0105, melt(0.02, limb([0, 0.255, 0.412], [0, 1.1, 0.322], 0.037, 0.031), limb([0, 1.02, 0.332], [0, 1.135, 0.318], 0.036, 0.03))],
  ['guard', 0x23272e, 0.45, 0.01, melt(0.014, guard(AXF, 0.128, 0.044, -1.15, 1.0), both(limb([0.05, 0.27, 0.425], [0.056, 0.112, 0.485], 0.019, 0.022)), box([0, 0.262, 0.42], [0.058, 0.024, 0.032], 0.016))],
  ['bar', 0x2a2f37, 0.3, 0.0088, melt(0.012, both(melt(0.02, limb(BAR[0], BAR[1], 0.0155), limb(BAR[1], BAR[2], 0.0145))), box([0, 1.168, 0.322], [0.05, 0.02, 0.036], 0.014), both(limb([0.112, 1.163, 0.345], [0.205, 1.15, 0.345], 0.0062, 0.0075)), both(limb([0.112, 1.163, 0.31], [0.112, 1.163, 0.346], 0.011, 0.009)))],
  ['grip', 0x101114, 0.9, 0.0085, both((x, y, z) => limb([0.145, 1.164, 0.306], [0.262, 1.158, 0.268], 0.0195)(x, y, z) - 0.0013 * sin(x * 420))],
  ['trim', 0xffc61a, 0.3, 0.0095, melt(0.006, ring([0, 0.62, 0.3735], 0.0355, 0.0355, 0.0065), ring([0, 0.655, 0.3695], 0.0352, 0.0352, 0.0065))],
  ['steel', 0xc9d0d6, 0.2, 0.0085, melt(0.006, ball([-0.082, 1.187, 0.318], 0.02), ring([0, 1.095, 0.3235], 0.033, 0.033, 0.006))],
  ['lamp', 0xfff3cf, 0.15, 0.0085, egg([0, 0.985, 0.372], [0.026, 0.026, 0.013])],
  ['rim', 0x15171b, 0.4, 0.0085, melt(0.008, egg([0, 0.985, 0.356], [0.037, 0.037, 0.022]))],
  ['sign', 0x54f0b0, 0.4, 0.0085, box([0, 1.19, 0.318], [0.03, 0.0045, 0.02], 0.003)],
];
/* Lying along x, at the origin: a fat tyre round a five-hole hub. */
const RODA = [
  ['tyre', 0x15161a, 0.85, 0.0095, (x, y, z) => hypot(hypot(y, z) - 0.084, x) - 0.0275 + 0.0016 * max(0, sin(Math.atan2(y, z) * 26))],
  ['rim', 0xb7bfc7, 0.25, 0.0085, (x, y, z) => { const d = hypot(y, z), a = Math.atan2(y, z), q = a - Math.round(a / (PI / 2.5)) * (PI / 2.5); return max(max(d - 0.066, abs(x) - 0.017 - 0.006 * max(0, 1 - d / 0.04)), 0.0125 - hypot(d * cos(q) - 0.044, d * sin(q))); }],
];

export const PROPS = { skuter: SKUTER, depan: DEPAN, roda: RODA, labu: LABU, congkak: CONGKAK, itik: ITIK, gitar: GITAR, angsa: ANGSA, raga: RAGA, gasing: GASING, kompang: KOMPANG, ...MORE };
const bounds = (f, h) => {
  const lo = [9, 9, 9], hi = [-9, -9, -9], S = [1.2, 2.3, 2.1], s = h * 2.2;
  // Coarse scan first, wide enough that thin parts are not missed
  const n = 46;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (let k = 0; k <= n; k++) {
    const p = [(i / n) * 2 - 1, (j / n) * 1.3 - 0.3, (k / n) * 2 - 1].map((v, c) => v * S[c]), d = f(...p);
    if (d < 0.09) p.forEach((v, c) => { lo[c] = min(lo[c], v - d - s); hi[c] = max(hi[c], v + d + s); });
  }
  return [lo, hi];
};
export function props() {
  return Object.entries(PROPS).flatMap(([name, list]) => list.map(([slot, hex, rough, h, f]) => {
    let [lo, hi] = bounds(f, h);
    // Tighten the box on a finer grid, so small parts do not waste cells
    const l = [9, 9, 9], u = [-9, -9, -9], q = max(...hi.map((v, c) => v - lo[c])) / 40;
    for (let x = lo[0]; x <= hi[0]; x += q) for (let y = lo[1]; y <= hi[1]; y += q) for (let z = lo[2]; z <= hi[2]; z += q) if (f(x, y, z) < q * 1.1) [x, y, z].forEach((v, c) => { l[c] = min(l[c], v - q * 1.2); u[c] = max(u[c], v + q * 1.2); });
    if (u[0] > l[0]) (lo = l), (hi = u);
    return { name, slot, ...mesh(f, lo, hi, h, { soft: h * 0.35 }), rgb: lin(hex, rough) };
  }));
}
