/** Reads the solid models that Sculta exported (see models.mjs) into the packer's format, turned to face the game's +z. */
import { readdirSync, readFileSync } from 'node:fs';
export function solids(dir) {
  return readdirSync(dir).filter((f) => f.endsWith('.glb')).flatMap((f) => {
    const b = readFileSync(`${dir}/${f}`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
    const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), len = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type]; return Array.from({ length: len }, (_, k) => (a.componentType === 5126 ? bin.readFloatLE(at + k * 4) : a.componentType === 5125 ? bin.readUInt32LE(at + k * 4) : bin.readUInt16LE(at + k * 2))); };
    const by = new Map();
    for (const m of j.meshes) for (const p of m.primitives) {
      const mt = j.materials[p.material], q = mt.pbrMetallicRoughness, slot = mt.name;
      const o = by.get(slot) ?? by.set(slot, { name: f.slice(0, -4), slot, pos: [], nor: [], idx: [], rgb: [...q.baseColorFactor.slice(0, 3).map((v) => +v.toFixed(4)), +(q.roughnessFactor ?? 0.85).toFixed(2), 0] }).get(slot);
      const base = o.pos.length / 3, P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL);
      for (let i = 0; i < P.length; i += 3) o.pos.push(-P[i + 2], P[i + 1], P[i]), o.nor.push(-N[i + 2], N[i + 1], N[i]);
      for (const i of read(p.indices)) o.idx.push(i + base);
    }
    return [...by.values()];
  });
}
