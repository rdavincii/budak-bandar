/** Small sculpting kit: shapes are distance functions (x, y, z) => metres, blended together and then meshed smoothly. */
const { abs, min, max, hypot, sqrt, sin, cos, floor, round } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export const ball = (c, r) => (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r;
export const egg = (c, r) => (x, y, z) => {
  const X = x - c[0], Y = y - c[1], Z = z - c[2], a = hypot(X / r[0], Y / r[1], Z / r[2]), b = hypot(X / r[0] ** 2, Y / r[1] ** 2, Z / r[2] ** 2);
  return b < 1e-9 ? -min(...r) : (a * (a - 1)) / b;
};
/** Limb between two points with a radius at each end. */
export const limb = (a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / bb, 0, 1);
    return hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h);
  };
};
export const path = (pts, r) => { const s = pts.slice(1).map((p, i) => limb(pts[i], p, r)); return (x, y, z) => { let d = 1e9; for (const f of s) d = min(d, f(x, y, z)); return d; }; };
export const box = (c, h, r = 0.01) => (x, y, z) => {
  const X = abs(x - c[0]) - h[0] + r, Y = abs(y - c[1]) - h[1] + r, Z = abs(z - c[2]) - h[2] + r;
  return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r;
};
/** Body-like column. Profile rows are [y, half width, front depth, back depth, z centre]. */
export const column = (rows, e = 2.3) => (x, y, z) => {
  const y0 = rows[0][0], y1 = rows[rows.length - 1][0], q = clamp(y, y0, y1);
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][0] < q) i++;
  const A = rows[i], B = rows[i + 1], t = smooth(0, 1, (q - A[0]) / (B[0] - A[0])) * 0.55 + ((q - A[0]) / (B[0] - A[0])) * 0.45;
  const Z = z - lerp(A[4] ?? 0, B[4] ?? 0, t), a = lerp(A[1], B[1], t), b = Z > 0 ? lerp(A[2], B[2], t) : lerp(A[3], B[3], t);
  const d = ((abs(x / a) ** e + abs(Z / b) ** e) ** (1 / e) - 1) * min(a, b), dy = max(y0 - y, y - y1);
  return dy > 0 ? (d > 0 ? hypot(d, dy) : dy) : max(d, dy);
};
/** Ring around the y axis, stretched in x and z. */
export const ring = (c, rx, rz, r) => (x, y, z) => { const X = x - c[0], Z = z - c[2], k = hypot(X / rx, Z / rz); return hypot((k - 1) * min(rx, rz), y - c[1]) - r; };

const mix = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
/** Union that melts shapes together over about k metres. */
export const melt = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = mix(d, f[i](x, y, z), k); return d; };
export const carve = (k, a, b) => (x, y, z) => -mix(-a(x, y, z), b(x, y, z), k);
export const meet = (k, a, b) => (x, y, z) => -mix(-a(x, y, z), -b(x, y, z), k);
/** Keep the side of a plane that `n` points away from. */
export const cut = (f, p, n, k = 0.006) => { const l = hypot(...n), m = n.map((v) => v / l); return meet(k, f, (x, y, z) => (x - p[0]) * m[0] + (y - p[1]) * m[1] + (z - p[2]) * m[2]); };
export const both = (f) => (x, y, z) => f(abs(x), y, z);
export const grow = (f, r) => (x, y, z) => f(x, y, z) - (typeof r === 'function' ? r(x, y, z) : r);
export const turn = (f, axis, a, p = [0, 0, 0]) => {
  const c = cos(a), s = sin(a);
  return (x, y, z) => {
    let X = x - p[0], Y = y - p[1], Z = z - p[2];
    if (axis === 'x') [Y, Z] = [Y * c + Z * s, Z * c - Y * s];
    else if (axis === 'y') [X, Z] = [X * c - Z * s, Z * c + X * s];
    else [X, Y] = [X * c + Y * s, Y * c - X * s];
    return f(X + p[0], Y + p[1], Z + p[2]);
  };
};
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
export const noise = (x, y, z) => {
  const X = floor(x), Y = floor(y), Z = floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const h = (a, b, c) => hash(X + a, Y + b, Z + c);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w) * 2 - 1;
};
/** Cloth creases: soft ridges that run mostly sideways. */
export const folds = (f, amp, sx = 9, sy = 26, seed = 0) => grow(f, (x, y, z) => amp * noise(x * sx + seed + y * 7, y * sy + z * 5, z * sx + seed));

/** Mesh a shape: evenly spaced quads whose vertices sit exactly on the surface, with normals from the shape itself. */
export function mesh(f, lo, hi, h, o = {}) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 2), [nx, ny, nz] = n, sx = 1, sy = nx, sz = nx * ny;
  const v = new Float32Array(nx * ny * nz), P = (i, j, k) => [lo[0] + (i - 0.5) * h, lo[1] + (j - 0.5) * h, lo[2] + (k - 0.5) * h];
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[q++] = f(...P(i, j, k));
  const id = new Int32Array(v.length).fill(-1), pos = [], nor = [], idx = [], e = o.soft ?? h * 0.45;
  const grad = (x, y, z, s) => { const a = f(x + s, y, z) - f(x - s, y, z), b = f(x, y + s, z) - f(x, y - s, z), c = f(x, y, z + s) - f(x, y, z - s); return [a / (2 * s), b / (2 * s), c / (2 * s)]; };
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + j * sy + k * sz, d = C.map((c) => v[q + c[0] * sx + c[1] * sy + c[2] * sz]), m = d.reduce((a, b, t) => a | (b < 0 ? 1 << t : 0), 0);
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, c = 0;
    for (const [a, b] of E) if (d[a] < 0 !== d[b] < 0) { const t = d[a] / (d[a] - d[b]); X += lerp(C[a][0], C[b][0], t); Y += lerp(C[a][1], C[b][1], t); Z += lerp(C[a][2], C[b][2], t); c++; }
    let p = add(P(i, j, k), [X / c, Y / c, Z / c], h);
    for (let s = 0; s < 3; s++) { const g = grad(...p, h * 0.15), D = f(...p), l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1; p = add(p, g, clamp(-D / l, -h * 0.4, h * 0.4)); }
    const g = grad(...p, e), l = hypot(...g) || 1;
    id[q] = pos.length / 3;
    pos.push(...p);
    nor.push(g[0] / l, g[1] / l, g[2] / l);
  }
  const quad = (a, b, c, d) => {
    const D = (i, j) => hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]);
    D(a, c) <= D(b, d) ? idx.push(a, b, c, a, c, d) : idx.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + j * sy + k * sz, s = v[q] < 0;
    for (const [du, dv, dw] of [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]]) {
      if (s === v[q + du] < 0) continue;
      const a = id[q], b = id[q - dv], c = id[q - dv - dw], d = id[q - dw];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      s ? quad(a, b, c, d) : quad(a, d, c, b);
    }
  }
  return { pos, nor, idx };
}
/** Drop faces buried inside other shapes: nobody ever sees them. */
export function hide(m, others, by = 0.004) {
  const inside = [];
  for (let i = 0; i < m.pos.length; i += 3) inside.push(others.some((f) => f(m.pos[i], m.pos[i + 1], m.pos[i + 2]) < -by));
  const idx = [];
  for (let i = 0; i < m.idx.length; i += 3) if (!(inside[m.idx[i]] && inside[m.idx[i + 1]] && inside[m.idx[i + 2]])) idx.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]);
  return compact({ ...m, idx });
}
export function compact(m) {
  const map = new Map(), out = { ...m, pos: [], nor: [], idx: [] };
  for (const i of m.idx) {
    if (!map.has(i)) { map.set(i, out.pos.length / 3); out.pos.push(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); out.nor.push(m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]); }
    out.idx.push(map.get(i));
  }
  return out;
}
void sqrt; void round;
