import type { Build } from './landmarks';
import { type Block, BLOCKS } from './layout';
import type { Chunk } from './mats';

/** Places people order food to: one guard house by the gate, and the front doors inside. */
export interface Door { x: number; z: number; name: string }
export interface Site {
  block: number;
  name: string;
  /** Where the arrow leads: the mouth of the driveway. */
  gate: { x: number; z: number };
  guard: { x: number; z: number };
  doors: Door[];
  /** Doorways to draw: centre, and which way they face. */
  walls: [x: number, z: number, rot: number, letter: string][];
  /** Driveway heading in from the road: +1 toward +z, -1 toward -z. */
  way: 1 | -1;
}
const NAMES: Record<string, string> = { 'Embassy Row': 'Residensi Embassy', 'U-Thant': 'Pangsapuri U-Thant', 'Kampung Pandan': 'Pandan Heights', 'Jalan Raja Laut': 'Menara Raja Laut', 'Dang Wangi': 'Wisma Dang Wangi', 'Raja Chulan': 'Menara Chulan', 'P. Ramlee': 'Plaza Ramlee', 'Chan Sow Lin': 'Menara Sow Lin' };

export const SITES: Site[] = BLOCKS.filter((b) => b.kind === 'condo' || b.kind === 'office').map((b) => {
  const { cx: x, cz: z } = b, name = NAMES[b.name] ?? b.name;
  if (b.kind === 'condo') {
    // Three towers along a driveway that runs right through the block
    return {
      block: b.id, name, way: -1 as const, gate: { x: x - 2, z: z + 52 }, guard: { x: x + 0.6, z: z + 43.6 },
      doors: [{ x: x - 12, z: z - 18.2, name: 'Block A' }, { x: x + 15.6, z: z - 14, name: 'Block B' }, { x: x - 12, z: z + 19.4, name: 'Block C' }],
      walls: [[x - 12, z - 19.5, 0, 'A'], [x + 17.5, z - 14, -Math.PI / 2, 'B'], [x - 12, z + 21.5, Math.PI, 'C']] as Site['walls'],
    };
  }
  // Four office towers with their lobbies on the inside passage
  return {
    block: b.id, name, way: -1 as const, gate: { x: x - 3.4, z: z + 52 }, guard: { x: x + 0.4, z: z + 45 },
    doors: [{ x: x - 9.6, z: z + 32, name: 'Tower A' }, { x: x + 9.6, z: z - 32, name: 'Tower B' }],
    walls: [[x - 11.6, z + 32, Math.PI / 2, 'A'], [x + 11.6, z - 32, -Math.PI / 2, 'B']] as Site['walls'],
  };
});
export const siteOf = (b: Block) => SITES.find((s) => s.block === b.id);

/** Guard house, boom gate, and a lit doorway with its letter for each building. */
export function dropPoints(b: Block, ch: Chunk, k: Build) {
  const S = siteOf(b);
  if (!S) return;
  const g = ch.solid, gx = S.guard.x + 2.5, gz = S.guard.z;
  // Pondok pengawal: tiled roof, windows all round, a counter toward the driveway
  g.box(gx, 0.12, gz, 2.3, 1.05, 2.5, 0xf2eee2);
  g.box(gx, 0.12, gz, 2.42, 0.3, 2.62, 0x7b8b94);
  ch.glow.box(gx, 1.17, gz, 2.12, 1.1, 2.32, 0xcfe7ee);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(gx + sx * 1.1, 1.17, gz + sz * 1.2, 0.13, 1.15, 0.13, 0xf2eee2);
  g.box(gx - 1.36, 1.08, gz, 0.5, 0.07, 1.6, 0x8a5a34);
  const e = 1.62, f = 1.72, y = 2.32, p = 3.3;
  for (const [ax, az, bx, bz] of [[-e, f, e, f], [e, f, e, -f], [e, -f, -e, -f], [-e, -f, -e, f]]) g.quad2([gx + ax, y, gz + az], [gx + bx, y, gz + bz], [gx, p, gz], [gx, p, gz], 0xa8432e);
  g.box(gx, y - 0.1, gz, e * 2, 0.1, f * 2, 0xf7f3ea);
  ch.sign('PONDOK PENGAWAL', gx - 1.63, 2.12, gz, 2.1, 0.34, -Math.PI / 2);
  ch.sign('PONDOK PENGAWAL', gx, 2.12, gz + f + 0.01, 2.1, 0.34, 0);
  ch.lightPool(S.guard.x, gz, 4, 0xe8f4ff);
  k.col.box(gx, gz, 2.5, 2.7, 3);
  // Boom gate, always up for riders in a hurry
  const px = S.guard.x + 1.0, pz = gz - 2.4;
  g.box(px, 0.12, pz, 0.36, 1.05, 0.36, 0xf2b40f);
  for (let i = 0; i < 6; i++) ch.fine.tube([px - i * 0.24, 1.05 + i * 0.62, pz], [px - (i + 1) * 0.24, 1.05 + (i + 1) * 0.62, pz], 0.055, i % 2 ? 0xffffff : 0xd3222a, 6);
  k.col.circle(px, pz, 0.24, 1.3);
  for (const [wx, wz, r, letter] of S.walls) ch.at(wx, 0.12, wz, r, () => {
    g.box(0, 0, 0.05, 3.6, 2.95, 0.12, 0x4a3f38);
    ch.glow.box(0, 0.06, 0.1, 2.7, 2.42, 0.06, 0xffedc9);
    for (const s of [-1.36, 0, 1.36]) g.box(s, 0, 0.15, 0.09, 2.5, 0.08, 0x2c2622);
    for (const s of [-0.16, 0.16]) g.tube([s, 0.85, 0.24], [s, 1.6, 0.24], 0.022, 0xd8c28a, 6);
    g.box(0, 2.62, 0.75, 3.9, 0.16, 1.5, 0xf2eee2);
    g.box(0, 0.0, 0.95, 1.9, 0.035, 1, 0x6b3a26);
    ch.sign('BLOK ' + letter, 0, 2.98, 0.2, 1.5, 0.42);
    for (const s of [-2.15, 2.15]) (g.cyl(s, 0, 0.75, 0.3, 0.38, 0.55, 0xb5562c, 10), ch.fine.capsule(s, 0.8, 0.75, 0.34, 0.34, 0.3, 0x3f8a3a, 8));
    ch.lightPool(0, 1.4, 3.4, 0xffd9a0);
  });
}
