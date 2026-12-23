import { roadH, roadV, XS, ZS } from './layout';

export type Pt = [number, number];
const NI = XS.length, NJ = ZS.length;
const id = (i: number, j: number) => i * NJ + j;
/** Which way each junction can go. */
const LINKS: number[][] = Array.from({ length: NI * NJ }, () => []);
for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
  if (roadH(i, j)) LINKS[id(i, j)].push(id(i + 1, j)), LINKS[id(i + 1, j)].push(id(i, j));
  if (roadV(i, j)) LINKS[id(i, j)].push(id(i, j + 1)), LINKS[id(i, j + 1)].push(id(i, j));
}
export const node = (n: number): Pt => [XS[Math.floor(n / NJ)], ZS[n % NJ]];

interface Edge { a: number; b: number; p: Pt; d: number }
/** The nearest point on a road, and the two junctions either side of it. */
export function nearRoad(x: number, z: number): Edge {
  let best: Edge = { a: 0, b: 0, p: [x, z], d: 1e9 };
  for (let n = 0; n < LINKS.length; n++) for (const m of LINKS[n]) {
    if (m < n) continue;
    const A = node(n), B = node(m), px = Math.max(Math.min(A[0], B[0]), Math.min(Math.max(A[0], B[0]), x)), pz = Math.max(Math.min(A[1], B[1]), Math.min(Math.max(A[1], B[1]), z)), d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { a: n, b: m, p: [px, pz], d };
  }
  return best;
}
const len = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Shortest way along the streets, as corner points from here to there. */
export function route(from: Pt, to: Pt): Pt[] {
  const s = nearRoad(...from), e = nearRoad(...to);
  // Close enough, or on the same stretch of road: no need for the map
  if (len(from, to) < 45 || (s.a === e.a && s.b === e.b)) return [from, ...(len(from, to) < 45 ? [] : [s.p, e.p]), to];
  const cost = new Map<number, number>([[s.a, len(s.p, node(s.a))], [s.b, len(s.p, node(s.b))]]), prev = new Map<number, number>(), open = new Set([s.a, s.b]), shut = new Set<number>();
  while (open.size) {
    let n = -1, c = 1e9;
    for (const q of open) if (cost.get(q)! < c) (c = cost.get(q)!), (n = q);
    open.delete(n);
    shut.add(n);
    for (const m of LINKS[n]) {
      if (shut.has(m)) continue;
      const v = c + len(node(n), node(m));
      if (v < (cost.get(m) ?? 1e9)) cost.set(m, v), prev.set(m, n), open.add(m);
    }
  }
  const end = [e.a, e.b].reduce((a, b) => (cost.get(a)! + len(node(a), e.p) <= cost.get(b)! + len(node(b), e.p) ? a : b)), mid: Pt[] = [];
  for (let n: number | undefined = end; n !== undefined; n = prev.get(n)) mid.unshift(node(n));
  const list: Pt[] = [from, s.p, ...mid, e.p, to], out: Pt[] = [];
  for (const p of list) {
    const a = out.at(-1), b = out.at(-2);
    if (a && len(a, p) < 0.5) continue;
    // Straight on through a junction is not a corner
    if (a && b && out.length > 2 && Math.abs((a[0] - b[0]) * (p[1] - a[1]) - (a[1] - b[1]) * (p[0] - a[0])) < 0.5) out.pop();
    out.push(p);
  }
  return out;
}
export const total = (p: Pt[]) => p.slice(1).reduce((a, q, i) => a + len(p[i], q), 0);

/** Follows somebody along a route: where they are on it, how far is left and which way to point them. */
export class Guide {
  /** What is still ahead: from his feet to the end. */
  rest(x: number, z: number): Pt[] {
    const P = this.pts, a = P[this.i], b = P[this.i + 1] ?? a, dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return [[x, z], [a[0] + dx * u, a[1] + dz * u], ...P.slice(this.i + 1)];
  }
  private i = 0;
  left = 0;
  off = 0;
  /** The point to aim for, a few steps ahead. */
  readonly aim: { x: number; z: number } = { x: 0, z: 0 };
  /** Metres to the next corner, and which side it is on: -1 left, 1 right, 0 none. */
  turn = { d: 0, side: 0 };
  constructor(readonly pts: Pt[]) {}
  update(x: number, z: number, ahead: number) {
    const P = this.pts;
    let best = 1e9, bi = this.i, bu = 0;
    for (let i = Math.max(0, this.i - 1); i < P.length - 1; i++) {
      const [ax, az] = P[i], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(ax + dx * u - x, az + dz * u - z);
      // Later legs must be clearly nearer, or a loop would skip its own middle
      if (d < best - (i > this.i ? 1.5 : 0)) (best = d), (bi = i), (bu = u);
      if (i > this.i + 2 && best < 20) break;
    }
    this.i = bi;
    this.off = best;
    const seg = len(P[bi], P[bi + 1] ?? P[bi]);
    let rest = seg * (1 - bu), k = bi;
    this.left = rest + best;
    for (let i = bi + 1; i < P.length - 1; i++) this.left += len(P[i], P[i + 1]);
    this.turn = { d: rest, side: 0 };
    if (P[bi + 2]) {
      const c = (P[bi + 1][0] - P[bi][0]) * (P[bi + 2][1] - P[bi + 1][1]) - (P[bi + 1][1] - P[bi][1]) * (P[bi + 2][0] - P[bi + 1][0]);
      this.turn.side = Math.abs(c) < 1 ? 0 : Math.sign(c);
    }
    let go = ahead;
    while (go > rest && k < P.length - 2) (go -= rest), k++, (rest = len(P[k], P[k + 1]));
    const L = len(P[k], P[k + 1] ?? P[k]) || 1, u = Math.min(1, 1 - (rest - Math.min(go, rest)) / L), q = P[k + 1] ?? P[k];
    this.aim.x = P[k][0] + (q[0] - P[k][0]) * u;
    this.aim.z = P[k][1] + (q[1] - P[k][1]) * u;
  }
}
