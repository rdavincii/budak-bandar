/** Reads the sculpted meshes packed by tools/models. */
export interface Part {
  name: string;
  slot: string;
  nv: number;
  pos: Float32Array;
  nor: Int8Array;
  idx: Uint32Array;
  /** Bone numbers and weights, four per vertex. */
  bone?: Uint8Array;
  w8?: Uint8Array;
  print: boolean;
  face: boolean;
  rgb?: [number, number, number, number, number];
}
interface Dir { n: string; s: string; v: number; i: number; k: number; o: number; p?: 1; f?: 1; w?: 1; c?: Part['rgb'] }

const store = new Map<string, Part[]>();
export const parts = (name: string): Part[] => {
  const p = store.get(name);
  if (!p) throw new Error('No model called ' + name);
  return p;
};

export async function loadModels(url: string) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Could not load ${url} (${res.status})`);
  let raw = await res.arrayBuffer();
  const sig = new Uint8Array(raw, 0, 2);
  // Some hosts unzip on the way, some do not.
  if (sig[0] === 0x1f && sig[1] === 0x8b) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const len = new DataView(raw).getUint32(0, true), base = 4 + len, u8 = new Uint8Array(raw);
  const dir = JSON.parse(new TextDecoder().decode(u8.subarray(4, base))) as Dir[];
  for (const d of dir) {
    let at = base + d.o;
    const take = (n: number) => u8.subarray(at, (at += n));
    const nv = d.v, pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), lo = take(nv * 3), hi = take(nv * 3), nn = take(nv * 3);
    for (let c = 0, q = 0; c < 3; c++)
      for (let i = 0, p = 0, m = 0; i < nv; i++, q++) {
        const z = lo[q] | (hi[q] << 8);
        p = (p + ((z >> 1) ^ -(z & 1))) << 16 >> 16;
        pos[i * 3 + c] = (p / 32767) * d.k;
        m = (m + nn[q]) << 24 >> 24;
        nor[i * 4 + c] = m;
      }
    const idx = new Uint32Array(d.i), il = take(d.i), ih = take(d.i);
    for (let i = 0, top = 0; i < d.i; i++) {
      const v = top - (il[i] | (ih[i] << 8));
      idx[i] = v;
      if (v >= top) top = v + 1;
    }
    const part: Part = { name: d.n, slot: d.s, nv, pos, nor, idx, print: !!d.p, face: !!d.f, rgb: d.c };
    if (d.w) {
      const un = (s: Uint8Array) => {
        const o = new Uint8Array(nv * 4);
        for (let c = 0, q = 0; c < 4; c++) for (let i = 0; i < nv; i++) o[i * 4 + c] = s[q++];
        return o;
      };
      part.bone = un(take(nv * 4));
      part.w8 = un(take(nv * 4));
    }
    const list = store.get(d.n);
    list ? list.push(part) : store.set(d.n, [part]);
  }
}
