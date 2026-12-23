/** Sculpts every character and packs it for the game: npm run models */
import { mkdirSync, writeFileSync } from 'node:fs';
import { people } from './people.mjs';
import { pack, tidy } from './pack.mjs';
import { solids } from './sculta.mjs';
import { props } from './props.mjs';
import { FAR2, SLIM } from './more.mjs';
import { MeshoptSimplifier as S } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
await S.ready;
const t = Date.now();
/** Fewer triangles, spent where the shape bends. `err` is the most a surface may move, in metres. */
const slim = (p, keep, err) => {
  const pos = Float32Array.from(p.pos), nor = Float32Array.from(p.nor), idx = Uint32Array.from(p.idx), scale = S.getScale(pos, 3);
  const [out] = S.simplifyWithAttributes(idx, pos, 3, nor, 3, [0.35, 0.35, 0.35], null, Math.max(3, Math.floor((idx.length * keep) / 3)) * 3, err / scale, ['LockBorder']);
  return tidy({ ...p, idx: [...out] });
};
const count = (list) => { const o = {}; for (const p of list) o[p.name] = (o[p.name] ?? 0) + p.idx.length / 3; return o; };
const half = process.argv.find((a) => a === 'people' || a === 'solids');
if (half !== 'solids') {
const parts = people(() => {}).map((p) => {
  const [a, , lod] = p.name.split('/'), fine = p.name === 'skin/hands' || p.name.startsWith('shoe');
  return a === 'npc' ? slim(p, lod === '1' ? 0.55 : 0.5, lod === '1' ? 0.012 : 0.005) : slim(p, p.face ? 0.6 : fine ? 0.3 : 0.3, p.face ? 0.001 : fine ? 0.0016 : 0.003);
});
mkdirSync('public/models', { recursive: true });
const out = pack(parts);
writeFileSync('public/models/people.bin', out);
console.log('people.bin', (out.length / 1024).toFixed(0), 'KB,', parts.length, 'parts,', Date.now() - t, 'ms');
if (process.argv.includes('-v')) console.log(JSON.stringify(count(parts)));
}
if (half !== 'people') {
const raw = solids('tools/models/glb').map(tidy), FAR = { car: 0.22, taxi: 0.22, bus: 0.2, kapcai: 0.25, kart: 0.4 };
const hard = [...raw.map((p) => slim(p, 0.75, 0.003)), ...raw.filter((p) => FAR[p.name]).map((p) => ({ ...slim(p, FAR[p.name] * (p.slot === 'tyre' || p.slot === 'rim' ? 0.7 : 1), 0.09), name: p.name + '/far' })).filter((p) => p.idx.length)];
const hand = props().map((p) => slim(tidy(p), { raga: 0.17, angsa: 0.27, gitar: 0.3, kompang: 0.3, skuter: 0.2, depan: 0.22, roda: 0.2 }[p.name] ?? SLIM[p.name]?.[0] ?? 0.32, { angsa: 0.006, raga: 0.0035, skuter: 0.0011, depan: 0.0011, roda: 0.0012 }[p.name] ?? SLIM[p.name]?.[1] ?? (p.name.startsWith('art/') ? 0.0006 : 0.0009)));
// Lighter copies for the rows of goods on the craft stalls
const rows = hand.filter((p) => ['labu', 'congkak', 'raga', 'kompang', 'gasing', 'skuter', 'depan', 'roda'].includes(p.name)).map((p) => ({ ...slim(p, 0.17, 0.05), name: p.name + '/far' }));
rows.push(...hand.filter((p) => FAR2[p.name]).map((p) => ({ ...slim(p, ...FAR2[p.name]), name: p.name + '/far' })).filter((p) => p.idx.length));
const out2 = pack([...hard, ...hand, ...rows]);
writeFileSync('public/models/solids.bin', out2);
if (process.argv.includes('-v')) console.log(JSON.stringify({ ...count(hard), ...count(hand), ...count(rows) }));
console.log('solids.bin', (out2.length / 1024).toFixed(0), 'KB,', Date.now() - t, 'ms');
}
