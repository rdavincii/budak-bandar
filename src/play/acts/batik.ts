import * as THREE from 'three';
import { Rng } from '../../core/util';

/** Cloth size in pixels. */
export const CW = 480, CH = 300;
/** Dyes add up: 1 red, 2 yellow, 4 blue, so 3 is orange, 5 purple, 6 green and 7 brown. 0 is bare cloth. */
export const DYE = ['#f7f0df', '#d8283c', '#f6bf26', '#ee7a1f', '#1f6cc0', '#7a3c9e', '#2f9b57', '#7b4a2b'];
export const DYE_NAME = ['Kosong', 'Merah', 'Kuning', 'Jingga', 'Biru', 'Ungu', 'Hijau', 'Perang'];
type G = CanvasRenderingContext2D;
export interface Motif {
  id: string;
  name: string;
  /** Draws the wax lines. */
  wax: (g: G) => void;
  /** A point inside each area and the dye the sample uses there. The first entry is the ground colour. */
  seed: [number, number, number][];
}
/** A finished cloth, small enough to keep in the save. */
export interface Painting { m: string; c: number[] }

/* ---------------------------------------------------------------- Drawing help */
const at = (x: number, y: number, a: number, r: number): [number, number] => [x + Math.cos(a) * r, y + Math.sin(a) * r];
const line = (g: G, f: () => void) => { g.beginPath(); f(); g.stroke(); };
const dots = (g: G, list: [number, number][], r = 3.2) => { for (const [x, y] of list) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
/** Flower with fat, slightly heart-shaped petals. */
const flower = (g: G, x: number, y: number, R: number, r: number, n: number, ph: number) => {
  for (let i = 0; i < n; i++) {
    const a = ph + (i / n) * Math.PI * 2, w = (Math.PI / n) * 1.16, [ax, ay] = at(x, y, a - w * 0.62, r), [bx, by] = at(x, y, a + w * 0.62, r);
    line(g, () => {
      g.moveTo(ax, ay);
      g.bezierCurveTo(...at(x, y, a - w * 1.05, R * 0.62), ...at(x, y, a - w * 0.82, R * 1.12), ...at(x, y, a - w * 0.2, R));
      g.quadraticCurveTo(...at(x, y, a, R * 0.9), ...at(x, y, a + w * 0.2, R));
      g.bezierCurveTo(...at(x, y, a + w * 0.82, R * 1.12), ...at(x, y, a + w * 1.05, R * 0.62), bx, by);
    });
  }
  line(g, () => g.arc(x, y, r, 0, 7));
};
/** Small flower painted in one go: a single outline with a waxed heart. */
const rosette = (g: G, x: number, y: number, R: number, n: number, ph: number) => {
  line(g, () => {
    for (let i = 0; i < n; i++) {
      const a = ph + (i / n) * Math.PI * 2, w = Math.PI / n;
      if (!i) g.moveTo(...at(x, y, a - w, R * 0.56));
      g.bezierCurveTo(...at(x, y, a - w * 1.05, R * 1.18), ...at(x, y, a + w * 1.05, R * 1.18), ...at(x, y, a + w, R * 0.56));
    }
    g.closePath();
  });
  dots(g, [[x, y]], R * 0.16);
  dots(g, Array.from({ length: n }, (_, i) => at(x, y, ph + ((i + 0.5) / n) * Math.PI * 2, R * 0.33)), R * 0.06);
};
/** Open tendril that curls up at the end; it decorates without closing off an area. */
type Curl = [x: number, y: number, a: number, L: number, way: number];
const curl = (g: G, ...[x, y, a, L, way]: Curl) => {
  line(g, () => {
    g.moveTo(x, y);
    let px = x, py = y, h = a;
    for (let i = 0; i < 26; i++) {
      h += way * (0.02 + (i / 26) ** 2 * 0.62);
      px += Math.cos(h) * (L / 26) * (1.25 - i / 40);
      py += Math.sin(h) * (L / 26) * (1.25 - i / 40);
      g.lineTo(px, py);
    }
  });
};
const leaf = (g: G, x: number, y: number, a: number, L: number, w: number) => {
  const [tx, ty] = at(x, y, a, L), [mx, my] = at(x, y, a, L * 0.45), c = Math.cos(a + Math.PI / 2) * w, s = Math.sin(a + Math.PI / 2) * w;
  line(g, () => { g.moveTo(x, y); g.quadraticCurveTo(mx + c, my + s, tx, ty); g.quadraticCurveTo(mx - c, my - s, x, y); g.closePath(); });
  line(g, () => { g.moveTo(x, y); g.lineTo(...at(x, y, a, L)); });
};
const leafSeeds = (x: number, y: number, a: number, L: number, w: number, dye: number): [number, number, number][] => [-1, 1].map((s) => { const [mx, my] = at(x, y, a, L * 0.48); return [mx + Math.cos(a + Math.PI / 2) * w * 0.26 * s, my + Math.sin(a + Math.PI / 2) * w * 0.26 * s, dye]; });
const petals = (x: number, y: number, R: number, r: number, n: number, ph: number, dye: number, mid: number): [number, number, number][] => [[x, y, mid], ...Array.from({ length: n }, (_, i): [number, number, number] => [...at(x, y, ph + (i / n) * Math.PI * 2, (R + r) * 0.5), dye])];
const frame = (g: G, m = 13) => line(g, () => g.rect(m, m, CW - m * 2, CH - m * 2));

const LEAVES: [number, number, number, number, number][] = [[152, 116, -2.62, 92, 34], [158, 205, 2.42, 92, 34], [341, 92, -0.78, 84, 32], [348, 196, 0.62, 92, 34]];
const TURTLE = { x: 232, y: 152 };

export const MOTIFS: Motif[] = [
  {
    id: 'raya', name: 'Bunga Raya',
    wax: (g) => {
      frame(g);
      flower(g, 248, 150, 96, 17, 5, -1.57);
      for (const l of LEAVES) leaf(g, ...l);
      rosette(g, 420, 60, 35, 5, 0.3);
      rosette(g, 64, 240, 35, 5, 0.9);
      g.lineWidth = 3.4;
      for (const c of [[156, 60, -2.9, 74, -1], [36, 176, -1.2, 78, 1], [330, 246, 0.2, 76, 1], [446, 118, 1.7, 74, 1], [300, 40, 0.1, 52, 1], [178, 262, 3.1, 56, 1]] as Curl[]) curl(g, ...c);
      dots(g, [[60, 40], [84, 34], [106, 42], [400, 262], [424, 254], [446, 262], [248, 270], [226, 266], [270, 266], [30, 150], [30, 134], [450, 150], [450, 166]]);
    },
    seed: [[30, 90, 4], [5, 5, 1], ...petals(248, 150, 96, 17, 5, -1.57, 1, 2), ...LEAVES.flatMap((l) => leafSeeds(...l, 6)), [438, 72, 3], [46, 252, 3]],
  },
  {
    id: 'wau', name: 'Wau Bulan',
    wax: (g) => {
      frame(g);
      const x = 240;
      // Wing, head, waist and crescent tail
      line(g, () => { g.moveTo(74, 122); g.quadraticCurveTo(160, 58, x, 66); g.quadraticCurveTo(320, 58, 406, 122); g.quadraticCurveTo(320, 158, x, 146); g.quadraticCurveTo(160, 158, 74, 122); g.closePath(); });
      line(g, () => { g.moveTo(x - 24, 66); g.quadraticCurveTo(x - 16, 40, x, 26); g.quadraticCurveTo(x + 16, 40, x + 24, 66); });
      line(g, () => { g.moveTo(x - 60, 66); g.quadraticCurveTo(x - 72, 106, x - 60, 148); });
      line(g, () => { g.moveTo(x + 60, 66); g.quadraticCurveTo(x + 72, 106, x + 60, 148); });
      rosette(g, x, 107, 35, 6, 0);
      line(g, () => { g.moveTo(x - 17, 146); g.lineTo(x - 13, 190); g.moveTo(x + 17, 146); g.lineTo(x + 13, 190); });
      line(g, () => { g.moveTo(134, 172); g.quadraticCurveTo(176, 282, x, 274); g.quadraticCurveTo(304, 282, 346, 172); g.quadraticCurveTo(300, 216, x, 190); g.quadraticCurveTo(180, 216, 134, 172); g.closePath(); });
      line(g, () => { g.moveTo(x - 42, 200); g.quadraticCurveTo(x - 46, 236, x - 38, 270); g.moveTo(x + 42, 200); g.quadraticCurveTo(x + 46, 236, x + 38, 270); });
      rosette(g, x, 236, 31, 5, 0.31);
      // Clouds
      for (const [cx, cy, s] of [[72, 226, 1], [408, 226, 1], [82, 56, 0.8], [400, 54, 0.8]]) line(g, () => { g.moveTo(cx - 38 * s, cy + 14 * s); g.bezierCurveTo(cx - 56 * s, cy - 12 * s, cx - 26 * s, cy - 24 * s, cx - 16 * s, cy - 12 * s); g.bezierCurveTo(cx - 6 * s, cy - 34 * s, cx + 26 * s, cy - 24 * s, cx + 20 * s, cy - 8 * s); g.bezierCurveTo(cx + 46 * s, cy - 14 * s, cx + 48 * s, cy + 14 * s, cx + 30 * s, cy + 14 * s); g.closePath(); });
      g.lineWidth = 3.4;
      for (const c of [[44, 100, 0.4, 60, 1], [436, 100, 2.74, 60, -1], [128, 34, 0.1, 56, 1], [352, 34, 3.04, 56, -1], [44, 176, -0.3, 52, -1], [436, 176, 3.44, 52, 1]] as Curl[]) curl(g, ...c);
      dots(g, [[116, 122], [134, 112], [134, 132], [364, 122], [346, 112], [346, 132], [172, 214], [308, 214], [182, 238], [298, 238]]);
    },
    seed: [[30, 150, 4], [5, 5, 2], [150, 122, 1], [330, 122, 1], [240, 74, 2], [240, 48, 3], [262, 107, 1], [240, 160, 6], [168, 226, 3], [312, 226, 3], [240, 198, 2], [259, 242, 1], [72, 226, 5], [408, 226, 5], [82, 56, 5], [400, 54, 5]],
  },
  {
    id: 'penyu', name: 'Penyu',
    wax: (g) => {
      const { x, y } = TURTLE, hex = (r: number, i: number) => at(x, y, (i / 6) * Math.PI * 2, r);
      line(g, () => g.ellipse(x, y, 92, 70, 0, 0, 7));
      line(g, () => { for (let i = 0; i <= 6; i++) g.lineTo(hex(38, i)[0], y + (hex(38, i)[1] - y) * 0.84); });
      for (let i = 0; i < 6; i++) line(g, () => { const a = (i / 6) * Math.PI * 2; g.moveTo(hex(38, i)[0], y + (hex(38, i)[1] - y) * 0.84); g.lineTo(x + Math.cos(a) * 92, y + Math.sin(a) * 70); });
      // Head, flippers and tail
      line(g, () => { g.moveTo(x + 86, y - 24); g.bezierCurveTo(x + 122, y - 46, x + 158, y - 20, x + 152, y + 2); g.bezierCurveTo(x + 150, y + 30, x + 116, y + 38, x + 86, y + 24); });
      line(g, () => { g.moveTo(x + 60, y - 53); g.bezierCurveTo(x + 84, y - 112, x + 28, y - 134, x - 4, y - 122); g.bezierCurveTo(x + 30, y - 108, x + 30, y - 82, x + 24, y - 68); });
      line(g, () => { g.moveTo(x + 60, y + 53); g.bezierCurveTo(x + 84, y + 112, x + 28, y + 134, x - 4, y + 122); g.bezierCurveTo(x + 30, y + 108, x + 30, y + 82, x + 24, y + 68); });
      line(g, () => { g.moveTo(x - 64, y - 50); g.bezierCurveTo(x - 92, y - 86, x - 128, y - 82, x - 136, y - 66); g.bezierCurveTo(x - 118, y - 54, x - 98, y - 44, x - 85, y - 27); });
      line(g, () => { g.moveTo(x - 64, y + 50); g.bezierCurveTo(x - 92, y + 86, x - 128, y + 82, x - 136, y + 66); g.bezierCurveTo(x - 118, y + 54, x - 98, y + 44, x - 85, y + 27); });
      dots(g, [[x + 126, y - 10], [x + 126, y + 12]], 4.6);
      // Sea: three bands of waves on each side, a starfish and bubbles
      const wave = (y0: number, x0: number, x1: number, n: number) => line(g, () => { g.moveTo(x0, y0); const w = (x1 - x0) / n; for (let i = 0; i < n; i++) g.quadraticCurveTo(x0 + (i + 0.5) * w, y0 + (i % 2 ? 26 : -26), x0 + (i + 1) * w, y0); });
      wave(40, 0, 212, 4);
      wave(262, 0, 212, 4);
      wave(64, 312, 480, 3);
      wave(238, 312, 480, 3);
      line(g, () => { g.moveTo(312, 64); g.quadraticCurveTo(300, 30, 318, 0); g.moveTo(312, 238); g.quadraticCurveTo(300, 270, 318, 300); });
      line(g, () => { g.moveTo(212, 40); g.quadraticCurveTo(216, 18, 206, 0); g.moveTo(212, 262); g.quadraticCurveTo(216, 282, 206, 300); });
      line(g, () => { for (let i = 0; i <= 10; i++) { const p = at(436, 152, (i / 10) * Math.PI * 2 - 1.57, i % 2 ? 13 : 31); i ? g.lineTo(...p) : g.moveTo(...p); } g.closePath(); });
      for (const [bx, by, r] of [[34, 116, 14], [58, 148, 18], [30, 184, 13]]) line(g, () => g.arc(bx, by, r, 0, 7));
      g.lineWidth = 3.4;
      for (const c of [[24, 24, 0.3, 60, 1], [24, 276, -0.3, 60, -1], [380, 26, 0.2, 60, 1], [380, 274, -0.2, 60, -1], [404, 104, -0.5, 48, 1], [404, 200, 0.5, 48, -1]] as Curl[]) curl(g, ...c);
      dots(g, [[330, 84], [342, 76], [330, 216], [342, 224], [264, 20], [276, 26], [264, 280], [276, 274]]);
    },
    seed: [[270, 18, 4], [TURTLE.x, TURTLE.y, 2], ...Array.from({ length: 6 }, (_, i): [number, number, number] => { const a = ((i + 0.5) / 6) * Math.PI * 2; return [TURTLE.x + Math.cos(a) * 62, TURTLE.y + Math.sin(a) * 50, i % 2 ? 3 : 7]; }),
      [TURTLE.x + 106, TURTLE.y, 6], [TURTLE.x + 44, TURTLE.y - 90, 6], [TURTLE.x + 44, TURTLE.y + 90, 6], [TURTLE.x - 106, TURTLE.y - 62, 6], [TURTLE.x - 106, TURTLE.y + 62, 6],
      [100, 8, 5], [100, 292, 5], [350, 12, 5], [350, 288, 5], [436, 152, 1], [34, 116, 2], [58, 148, 2], [30, 184, 2]],
  },
  {
    id: 'rebung', name: 'Pucuk Rebung',
    wax: (g) => {
      const n = 5, w = CW / n;
      for (const y of [16, 104, 196, 284]) line(g, () => { g.moveTo(0, y); g.lineTo(CW, y); });
      for (const [base, tip] of [[16, 98], [284, 202]]) for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * w, d = tip - base;
        line(g, () => { g.moveTo(x - w / 2, base); g.quadraticCurveTo(x - w * 0.2, base + d * 0.5, x, tip); g.quadraticCurveTo(x + w * 0.2, base + d * 0.5, x + w / 2, base); });
        line(g, () => { g.moveTo(x - w * 0.23, base); g.quadraticCurveTo(x - w * 0.09, base + d * 0.36, x, base + d * 0.66); g.quadraticCurveTo(x + w * 0.09, base + d * 0.36, x + w * 0.23, base); });
      }
      for (let i = 0; i < 4; i++) {
        const x = (i + 0.5) * (CW / 4);
        line(g, () => { g.moveTo(x - 56, 150); g.lineTo(x, 110); g.lineTo(x + 56, 150); g.lineTo(x, 190); g.closePath(); });
        rosette(g, x, 150, 27, 4, 0.785);
      }
      dots(g, Array.from({ length: 16 }, (_, i): [number, number] => [15 + i * 30, 7]), 2.6);
      dots(g, Array.from({ length: 16 }, (_, i): [number, number] => [15 + i * 30, 293]), 2.6);
    },
    seed: [[96, 94, 1], [96, 206, 1], [12, 3, 5], [12, 298, 5], [2, 116, 7],
      ...[0, 1, 2, 3, 4].flatMap((i): [number, number, number][] => { const x = (i + 0.5) * 96; return [[x, 80, 2], [x, 220, 2], [x, 30, i % 2 ? 6 : 4], [x, 270, i % 2 ? 6 : 4]]; }),
      ...[0, 1, 2, 3].flatMap((i): [number, number, number][] => [[(i + 0.5) * 120, 119, 4], [(i + 0.5) * 120 + 8, 158, 2]])],
  },
];
export const motif = (id: string) => MOTIFS.find((m) => m.id === id) ?? MOTIFS[0];

/* ---------------------------------------------------------------- Cloth */
const rgb = DYE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
/** The wax drawing cut into areas, ready to take dye. */
export class Cloth {
  /** Area number for every pixel, reaching a little way under the wax so no white fringe shows. */
  readonly area: Uint8Array;
  readonly wax: HTMLCanvasElement;
  /** Light and shade of the wet cloth: darker where dye pools against the wax. */
  private tone: Uint8Array;
  /** Dye in each area; matches `motif.seed`. */
  readonly dyes: number[];
  readonly size: number[];
  private img: ImageData;
  readonly canvas: HTMLCanvasElement;
  private g: G;
  private runs: { order: Int32Array; from: number; at: number; t: number; dur: number; dye: number; old: number }[] = [];

  constructor(readonly motif: Motif, dyes: number[] | null = null) {
    const make = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; };
    const w = (this.wax = make()), wg = w.getContext('2d', { willReadFrequently: true })!;
    wg.strokeStyle = wg.fillStyle = '#fff8e6';
    wg.lineWidth = 5;
    wg.lineCap = wg.lineJoin = 'round';
    motif.wax(wg);
    const a = wg.getImageData(0, 0, CW, CH).data, N = CW * CH, area = new Uint8Array(N).fill(255), stack = new Int32Array(N);
    this.size = motif.seed.map(() => 0);
    const wet = (i: number) => a[i * 4 + 3] < 120;
    const flood = (start: number, id: number) => {
      let n = 0, top = 0;
      if (!wet(start) || area[start] !== 255) return 0;
      stack[top++] = start;
      area[start] = id;
      while (top) {
        const i = stack[--top], x = i % CW;
        n++;
        for (const j of [x ? i - 1 : -1, x < CW - 1 ? i + 1 : -1, i - CW, i + CW]) if (j >= 0 && j < N && area[j] === 255 && wet(j)) (area[j] = id), (stack[top++] = j);
      }
      return n;
    };
    motif.seed.forEach(([x, y], id) => (this.size[id] = flood(Math.round(y) * CW + Math.round(x), id)));
    // Anything the pattern left over belongs to the ground
    for (let i = 0; i < N; i++) if (area[i] === 255 && wet(i)) this.size[0] += flood(i, 0);
    // Distance from the wax, then grow each area under the lines
    const dist = new Uint8Array(N).fill(30);
    for (let i = 0; i < N; i++) if (!wet(i)) dist[i] = 0;
    for (let i = 0; i < N; i++) dist[i] = Math.min(dist[i], (i % CW ? dist[i - 1] : 30) + 1, (i >= CW ? dist[i - CW] : 30) + 1);
    for (let i = N - 1; i >= 0; i--) dist[i] = Math.min(dist[i], (i % CW < CW - 1 ? dist[i + 1] : 30) + 1, (i < N - CW ? dist[i + CW] : 30) + 1);
    for (let k = 0; k < 4; k++) {
      const src = area.slice();
      for (let i = 0; i < N; i++) if (src[i] === 255) for (const j of [i - 1, i + 1, i - CW, i + CW]) if (j >= 0 && j < N && src[j] !== 255) { area[i] = src[j]; break; }
    }
    this.area = area;
    // Soft blotches
    const r = new Rng(5), grid = Array.from({ length: 24 * 16 }, () => r.next()), tone = (this.tone = new Uint8Array(N));
    for (let y = 0, i = 0; y < CH; y++) for (let x = 0; x < CW; x++, i++) {
      const u = x / 24, v = y / 24, iu = Math.floor(u), iv = Math.floor(v), f = u - iu, h = v - iv, q = (p: number, s: number) => grid[((iv + s) % 16) * 24 + ((iu + p) % 24)];
      const n = (q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - h) + (q(0, 1) * (1 - f) + q(1, 1) * f) * h;
      tone[i] = Math.round((0.86 + n * 0.24 - 0.26 * Math.exp(-dist[i] / 3.4)) * 200);
    }
    this.canvas = make();
    this.g = this.canvas.getContext('2d')!;
    this.img = this.g.createImageData(CW, CH);
    this.dyes = motif.seed.map((_, i) => dyes?.[i] ?? 0);
    for (let i = 0; i < N; i++) this.put(i, area[i] === 255 ? 0 : this.dyes[area[i]]);
    this.draw();
  }
  private put(i: number, dye: number, mix = 0, old = 0) {
    const d = this.img.data, t = dye ? this.tone[i] / 200 : 0.97 + this.tone[i] / 8000, o = old ? this.tone[i] / 200 : 1;
    for (let c = 0; c < 3; c++) d[i * 4 + c] = rgb[dye][c] * t * (1 - mix) + rgb[old][c] * o * mix;
    d[i * 4 + 3] = 255;
  }
  draw(lines = 1) {
    this.g.putImageData(this.img, 0, 0);
    if (lines < 1) {
      this.g.save();
      this.g.beginPath();
      this.g.rect(0, 0, CW * lines, CH);
      this.g.clip();
    }
    this.g.drawImage(this.wax, 0, 0);
    if (lines < 1) this.g.restore();
  }
  at(x: number, y: number) {
    const i = Math.floor(y) * CW + Math.floor(x);
    return x < 0 || y < 0 || x >= CW || y >= CH ? 255 : this.area[i];
  }
  /** Touch the cloth with a loaded brush: the dye runs out from there until the wax stops it. */
  touch(x: number, y: number, dye: number): boolean {
    const id = this.at(x, y);
    if (id === 255 || this.dyes[id] === dye) return false;
    const start = Math.floor(y) * CW + Math.floor(x), N = CW * CH, seen = new Uint8Array(N), step = new Uint16Array(N), queue = new Int32Array(N), area = this.area;
    let head = 0, tail = 0, far = 0;
    queue[tail++] = start;
    seen[start] = 1;
    while (head < tail) {
      const i = queue[head++], px = i % CW, d = step[i] + 1, L = px > 0, R = px < CW - 1;
      const go = (j: number) => { if (j >= 0 && j < N && !seen[j] && area[j] === id) (seen[j] = 1), (step[j] = d), (far = Math.max(far, d)), (queue[tail++] = j); };
      if (L) go(i - 1);
      if (R) go(i + 1);
      go(i - CW);
      go(i + CW);
      // Every other ring also spreads corner to corner, which rounds the puddle
      if (d % 2) (L && (go(i - CW - 1), go(i + CW - 1)), R && (go(i - CW + 1), go(i + CW + 1)));
    }
    // Ragged edge: neighbours swap places a little in the queue
    const key = new Float32Array(tail), order = queue.slice(0, tail);
    for (let i = 0; i < tail; i++) key[i] = step[order[i]] + (this.tone[order[i]] % 17) * 0.5;
    const count = new Int32Array(far + 12);
    for (let i = 0; i < tail; i++) count[Math.floor(key[i])]++;
    for (let i = 1; i < count.length; i++) count[i] += count[i - 1];
    const out = new Int32Array(tail);
    for (let i = tail - 1; i >= 0; i--) out[--count[Math.floor(key[i])]] = order[i];
    this.finish(id);
    this.runs.push({ order: out, from: id, at: 0, t: 0, dur: Math.min(0.75, 0.16 + far * 0.004), dye, old: this.dyes[id] });
    this.dyes[id] = dye;
    return true;
  }
  private finish(id: number) {
    for (const r of this.runs) if (r.from === id) this.advance(r, 1);
    this.runs = this.runs.filter((r) => r.from !== id);
  }
  private advance(r: Cloth['runs'][number], u: number) {
    const n = r.order.length, to = Math.floor(n * u);
    // The last of the old dye lingers where the new one runs thin
    for (; r.at < to; r.at++) this.put(r.order[r.at], r.dye, r.old && r.at > n * 0.72 ? ((r.at / n - 0.72) / 0.28) * 0.45 : 0, r.old);
  }
  /** Returns true while anything is still spreading. */
  update(dt: number): boolean {
    if (!this.runs.length) return false;
    for (const r of this.runs) {
      r.t += dt;
      const u = Math.min(1, r.t / r.dur);
      this.advance(r, 1 - (1 - u) ** 2);
    }
    this.runs = this.runs.filter((r) => r.t < r.dur);
    this.draw();
    return true;
  }
  /** Areas big enough to paint. */
  get parts() {
    return this.size.map((n, i) => i).filter((i) => this.size[i] > 40);
  }
}

/* ---------------------------------------------------------------- Shirt and studio cloths */
/** The cloth as a repeating fabric; mirrored at the edges so it never shows a seam. */
export function fabric(p: Painting, mirror = true) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  c.getContext('2d')!.drawImage(new Cloth(motif(p.m), p.c).canvas, 0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}
export const sample = (id: string): Painting => ({ m: id, c: motif(id).seed.map((s) => s[2]) });
/** The most common dye, for collars and buttons. */
export function mainDye(p: Painting) {
  const n = DYE.map((_, i) => p.c.filter((c) => c === i).length);
  n[p.c[0]] += 4;
  return DYE[n.indexOf(Math.max(...n))];
}
export const picture = (p: Painting, w = 240) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round((w * CH) / CW);
  c.getContext('2d')!.drawImage(new Cloth(motif(p.m), p.c).canvas, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
};
