/** Packs meshes into one compact file: a JSON directory followed by split, delta-coded streams, then gzip. */
import { gzipSync } from 'node:zlib';
const R = 32767;
export function pack(parts) {
  const dir = [], bufs = [];
  let at = 0;
  const push = (u8) => { bufs.push(u8); at += u8.length; };
  /** 16-bit values as differences, low bytes first then high bytes: compresses far better. */
  const split = (vals, stride) => {
    const n = vals.length, lo = new Uint8Array(n), hi = new Uint8Array(n);
    for (let c = 0, q = 0; c < stride; c++) for (let i = c, prev = 0; i < n; i += stride) { const d = (vals[i] - prev) & 0xffff, z = ((d << 1) ^ (d & 0x8000 ? 0xffff : 0)) & 0xffff; prev = vals[i]; lo[q] = z & 255; hi[q++] = z >> 8; }
    push(lo); push(hi);
  };
  for (const p of parts) {
    const nv = p.pos.length / 3, ni = p.idx.length, s = Math.max(...p.pos.map(Math.abs));
    if (nv > 65535) throw new Error(p.name + ' is too big');
    const d = { n: p.name, s: p.slot, v: nv, i: ni, k: s, o: at };
    if (p.print) d.p = 1;
    if (p.face) d.f = 1;
    if (p.rgb) d.c = p.rgb;
    split(p.pos.map((v) => Math.round((v / s) * R)), 3);
    const nor = new Uint8Array(nv * 3);
    for (let c = 0; c < 3; c++) for (let i = 0, prev = 0; i < nv; i++) { const v = Math.round(p.nor[i * 3 + c] * 127); nor[c * nv + i] = (v - prev) & 255; prev = v; }
    push(nor);
    // Indices are stored against the newest vertex seen so far.
    let top = 0;
    const ix = p.idx.map((v) => { const e = top - v; top = Math.max(top, v + 1); return e; });
    const lo = new Uint8Array(ni), hi = new Uint8Array(ni);
    ix.forEach((e, i) => { lo[i] = e & 255; hi[i] = (e >> 8) & 255; });
    push(lo); push(hi);
    if (p.skin) { d.w = 1; for (const a of [p.skin, p.w8]) { const u = new Uint8Array(nv * 4); for (let c = 0; c < 4; c++) for (let i = 0; i < nv; i++) u[c * nv + i] = a[i * 4 + c]; push(u); } }
    dir.push(d);
  }
  const head = Buffer.from(JSON.stringify(dir)), len = Buffer.alloc(4);
  len.writeUInt32LE(head.length);
  return gzipSync(Buffer.concat([len, head, ...bufs]), { level: 9 });
}
/** Reorder vertices in order of first use so neighbours sit together. */
export function tidy(p) {
  const map = new Map(), o = { ...p, pos: [], nor: [], idx: [] };
  if (p.skin) (o.skin = []), (o.w8 = []);
  for (const i of p.idx) {
    let k = map.get(i);
    if (k === undefined) {
      map.set(i, (k = map.size));
      for (let c = 0; c < 3; c++) o.pos.push(p.pos[i * 3 + c]), o.nor.push(p.nor[i * 3 + c]);
      if (p.skin) for (let c = 0; c < 4; c++) o.skin.push(p.skin[i * 4 + c]), o.w8.push(p.w8[i * 4 + c]);
    }
    o.idx.push(k);
  }
  return o;
}
