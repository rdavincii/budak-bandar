/**
 * Turns the OpenStreetMap extract into the compact street plan the game loads.
 *   node tools/map/build.mjs
 * Map data © OpenStreetMap contributors, Open Database License (see tools/map/LICENCE.md).
 * Metres, x east and z south, measured from a point beside the field at Kampung Paya.
 */
import { readFileSync, writeFileSync } from 'node:fs';
const LAT = 3.1636, LON = 101.7088, kx = 111320 * Math.cos((LAT * Math.PI) / 180), kz = 110574;
const xy = (p) => [+((p.lon - LON) * kx).toFixed(1), +(-(p.lat - LAT) * kz).toFixed(1)];
const d = JSON.parse(readFileSync(new URL('./kampung-baru.osm.json', import.meta.url), 'utf8')).elements;
const box = [-232, -34, 62, 268], inside = ([x, z]) => x > box[0] && x < box[2] && z > box[1] && z < box[3];
/** Smallest rectangle round a footprint: centre, half sizes and turn. Houses are built on these. */
const rect = (P) => {
  let best = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1) continue;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], s = P.map((p) => p[0] * u[0] + p[1] * u[1]), t = P.map((p) => -p[0] * u[1] + p[1] * u[0]);
    const s0 = Math.min(...s), s1 = Math.max(...s), t0 = Math.min(...t), t1 = Math.max(...t), A = (s1 - s0) * (t1 - t0);
    if (!best || A < best.A) best = { A, cx: ((s0 + s1) / 2) * u[0] - ((t0 + t1) / 2) * u[1], cz: ((s0 + s1) / 2) * u[1] + ((t0 + t1) / 2) * u[0], hw: (s1 - s0) / 2, hd: (t1 - t0) / 2, a: Math.atan2(u[1], u[0]) };
  }
  return ['cx', 'cz', 'hw', 'hd', 'a'].map((k) => +best[k].toFixed(k === 'a' ? 3 : 1));
};
const area = (P) => Math.abs(P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const houses = [], roads = [], parks = [];
for (const e of d) {
  if (e.type !== 'way' || !e.geometry) continue;
  const t = e.tags ?? {}, P = e.geometry.map(xy);
  if (t.building) {
    P.pop();
    const c = [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
    if (inside(c)) houses.push({ r: rect(P), m: Math.round(area(P)), p: P });
  } else if (t.highway && t.highway !== 'motorway' && !/footway|steps/.test(t.highway) && P.some(inside)) roads.push({ n: t.name ?? '', w: t.highway === 'service' ? 3 : 4.6, p: P });
  else if (t.leisure && P.some(inside)) parks.push(P.slice(0, -1));
}
writeFileSync(new URL('../../src/maghrib/kampung.json', import.meta.url), JSON.stringify({ houses, roads, parks }));
console.log(houses.length, 'houses', roads.length, 'roads', parks.length, 'parks');
for (const r of roads.filter((q) => /Lorong Raja Muda Musa [1235]|Yassin|Pintasan Raja/.test(q.n))) console.log(r.n, JSON.stringify(r.p));
console.log(JSON.stringify(parks));
