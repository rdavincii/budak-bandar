/** Kuala Lumpur beyond the rooftops. Bearings are true; heights are trimmed so the towers fit on a phone screen. */
import * as THREE from 'three';
import { Rng } from '../core/util';
import { fresh, Mesher, type Coat } from './build';
import { ink } from './ink';
import { L } from './paint';
export function skyline() {
  const m = new Mesher(), R = new Rng(88), steel: Coat = { col: 0xdfe6f2, lay: L.tower, m: 34, glow: 0.4 };
  // Eight-pointed plan with round bays between the points
  const star = (x: number, z: number, rows: [number, number][], k: Coat) => { const n = 32, base = m.pos.length / 3; rows.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, q = r * (0.9 + 0.1 * Math.abs(Math.cos(a * 4)) ** 0.6 + 0.035 * Math.cos(a * 16)), b = j ? rows[j - 1] : rows[1], t = Math.abs(r - b[0]) > Math.abs(y - b[1]) ? 0.8 : 0.05; m.vert([x + Math.cos(a) * q, y, z + Math.sin(a) * q], [Math.cos(a) * (1 - t) + 0.1 * Math.cos(a * 9), t, Math.sin(a) * (1 - t)], (i / n) * 6, y / 34, k); } }); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i, q = p + n + 1; m.idx.push(p, q, p + 1, p + 1, q, q + 1); } };
  const S = 0.64, tw = [[-36, 43], [36, -43]] as const, cx = 311, cz = 630;
  for (const [dx, dz] of tw) {
    const x = cx + dx, z = cz + dz, id = fresh(), k = { ...steel, id }, h = (v: number) => v * S, r = (v: number) => v * 0.98;
    star(x, z, [[r(24), 0], [r(24), h(262)], [r(22.4), h(263)], [r(22.4), h(312)], [r(20), h(313)], [r(20), h(344)], [r(16.4), h(345)], [r(16.4), h(362)], [r(12), h(363)], [r(11), h(376)], [r(6), h(378)], [r(4), h(394)]], k);
    m.lathe([[3, h(392)], [2, h(402)], [1.2, h(430)], [0.4, h(456)]], { col: 0xf6f3ea, id: fresh(), glow: 0.8 }, 8, x, z);
    m.blob(x, h(416), z, 3, { col: 0xf6f3ea, id: fresh(), glow: 0.8 }, 1, 8);
    // Side drums
    const s = dx < 0 ? -1 : 1; star(x + s * 24, z - s * 18, [[r(12), 0], [r(12), h(176)], [r(2), h(180)]], { ...k, id: fresh() });
  }
  { const id = fresh(), a = Math.atan2(43 * 2, 72); m.push(cx, 0, cz, a); m.box(0, 168 * S, 0, 72, 9 * S, 6, { ...steel, id }); m.pop(); for (const [dx, dz] of tw) m.rod([cx, 166 * S, cz], [cx + dx * 0.62, 116 * S, cz + dz * 0.62], 1.3, { col: 0xdfe6f2, id }, 6); }
  // KL Tower and the tall one behind it
  { const x = -300, z = 1010, k: Coat = { col: 0xf3ece0, lay: L.plaster, m: 30, id: fresh() }; m.lathe([[13, 0], [8, 24], [7, 150], [9, 158]], k, 14, x, z); m.lathe([[9, 156], [24, 170], [26, 178], [26, 186], [17, 194], [15, 206], [6, 212], [4, 230], [2, 262], [0.4, 290]], { col: 0xe8a86c, lay: L.tower, m: 30, id: fresh(), glow: 0.7 }, 18, x, z); }
  { const x = -640, z = 1700, id = fresh(), k: Coat = { col: 0xcfe0ee, lay: L.tower, m: 60, id, glow: 0.4 }; m.push(x, 0, z, 0.5); for (let i = 0; i < 4; i++) { m.push(0, 0, 0, (i * Math.PI) / 2); m.tri([-42, 0, 42], [42, 0, 42], [0, 300, 30], k); m.tri([42, 0, 42], [30, 300, 0], [0, 300, 30], k); m.pop(); } m.lathe([[22, 300], [10, 330], [3, 420], [0.5, 470]], k, 8); m.pop(); }
  for (let i = 0; i < 150; i++) {
    // Thick towards the city centre in the south, thin to the north where the kampung goes on
    const a = R.range(-Math.PI, Math.PI), city = Math.max(0, Math.cos(a - 0.35)), d = R.range(430, 1500), x = -80 + Math.sin(a) * d, z = 100 + Math.cos(a) * d;
    if (R.next() > 0.18 + city * 0.95 || Math.hypot(x - cx, z - cz) < 95) continue;
    // Leave the lane's view of the Twin Towers clear
    const off = Math.abs(Math.atan2(x + 79, z - 109) - Math.atan2(390, 521)), h = Math.min(off < 0.17 ? 46 : 400, (22 + R.next() ** 2 * 120) * (0.55 + city * 0.8)), w = R.range(16, 38);
    m.push(x, 0, z, R.range(0, 1.5));
    m.box(0, 0, 0, w, h, w * R.range(0.6, 1), { col: R.pick([0xf3dcc0, 0xd6e2ee, 0xf0c8b4, 0xe6e0f0, 0xcfe4dc, 0xf6ead0]), lay: R.chance(0.35) ? L.tower : L.flats, m: 26, id: fresh(), glow: 0.35 }, 'u');
    if (R.chance(0.5)) m.box(0, h, 0, w * 0.5, R.range(4, 12), w * 0.4, { col: 0xe9e2d6, id: fresh() }, 'u');
    m.pop();
  }
  // The elevated highway behind the kampung
  for (let i = 0; i < 9; i++) { const x = -230 + i * 62, z = 262 - i * 15; m.push(x, 0, z, 0.235); m.box(0, 9, 0, 66, 1.6, 15, { col: 0xd9d2cc, lay: L.plaster, m: 12, id: 246 }); m.box(0, 10.6, 7.3, 66, 0.9, 0.3, { col: 0xf0ebe2, id: 247 }); m.box(0, 10.6, -7.3, 66, 0.9, 0.3, { col: 0xf0ebe2, id: 247 }); m.box(0, 0, 0, 2.6, 9, 3, { col: 0xc9c2c4, lay: L.plaster, id: 248 }, 'u'); m.pop(); }
  const g = m.mesh(ink('solid', { uHaze: { value: 0.62 } }));
  g.frustumCulled = false;
  return g;
}
void THREE;
