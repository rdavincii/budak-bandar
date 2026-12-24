/** Every surface is painted here by code, once, when the game opens: a wash of colour and a wobbly pen. */
import * as THREE from 'three';
import { Rng, TAU } from '../core/util';
const S = 512;
export const L = {
  paper: 0, boards: 1, slats: 2, zinc: 3, tile: 4, plaster: 5, kerawang: 6, tar: 7, grass: 8, dirt: 9, slab: 10, shutter: 11, louvre: 12, door: 13, batik: 14, pelikat: 15,
  leaf: 16, leaf2: 17, frond: 18, banana: 19, tuft: 20, lace: 21, bunga: 22, grille: 23, tower: 24, flats: 25, goods: 26, signs: 27, signs2: 28, bark: 29, floral: 30, net: 31,
} as const;
export type Lay = number;
type G = CanvasRenderingContext2D;
const INK = '#2a1a30';
const r = new Rng(77);
/** A line that loops cleanly from one edge of the tile to the other. */
const drift = (amp: number) => {
  const p = [r.next() * TAU, r.next() * TAU, r.next() * TAU];
  return (u: number) => amp * (Math.sin(u * TAU + p[0]) + 0.6 * Math.sin(u * TAU * 3 + p[1]) + 0.35 * Math.sin(u * TAU * 7 + p[2]));
};
/** Pen stroke: swells and thins like a real nib. */
export function pen(g: G, pts: [number, number][], w = 3, col = INK, taper = true) {
  const n = pts.length, L: [number, number][] = [], R: [number, number][] = [], ph = r.next() * 9;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (n - 1);
    const k = w * 0.5 * (0.72 + 0.38 * Math.sin(ph + t * 11) * Math.sin(ph * 2 + t * 5)) * (taper ? Math.min(1, 0.25 + 4 * Math.min(t, 1 - t)) : 1);
    L.push([pts[i][0] - ((b[1] - a[1]) / l) * k, pts[i][1] + ((b[0] - a[0]) / l) * k]);
    R.push([pts[i][0] + ((b[1] - a[1]) / l) * k, pts[i][1] - ((b[0] - a[0]) / l) * k]);
  }
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(...L[0]);
  for (const p of L) g.lineTo(...p);
  for (const p of R.reverse()) g.lineTo(...p);
  g.closePath();
  g.fill();
}
const seg = (x0: number, y0: number, x1: number, y1: number, wob = 1.6, n = 14): [number, number][] => {
  const a = r.next() * TAU, b = r.next() * TAU, L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1), o = wob * (Math.sin(a + t * 7) + 0.6 * Math.sin(b + t * 15)) * Math.min(1, 6 * Math.min(t, 1 - t) + 0.2); return [x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]; });
};
const line = (g: G, x0: number, y0: number, x1: number, y1: number, w = 3, col = INK, wob = 1.6) => pen(g, seg(x0, y0, x1, y1, wob), w, col);
const loopH = (g: G, y: number, amp: number, w: number, col = INK) => { const f = drift(amp); pen(g, Array.from({ length: 65 }, (_, i) => [(i / 64) * S, y + f(i / 64)]), w, col, false); };
const loopV = (g: G, x: number, amp: number, w: number, col = INK) => { const f = drift(amp); pen(g, Array.from({ length: 65 }, (_, i) => [x + f(i / 64), (i / 64) * S]), w, col, false); };
/** Draw something so that it wraps around the tile's edges. */
const wrap = (x: number, y: number, rad: number, f: (x: number, y: number) => void) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) if (x + a > -rad && x + a < S + rad && y + b > -rad && y + b < S + rad) f(x + a, y + b); };
const blot = (g: G, x: number, y: number, R: number, col: string, a: number) => wrap(x, y, R, (X, Y) => {
  const q = g.createRadialGradient(X, Y, 0, X, Y, R);
  q.addColorStop(0, col + a.toFixed(3) + ')');
  q.addColorStop(0.7, col + (a * 0.7).toFixed(3) + ')');
  q.addColorStop(1, col + '0)');
  g.fillStyle = q;
  g.fillRect(X - R, Y - R, R * 2, R * 2);
});
const wash = (g: G, base = '#fff', n = 26, dark = 0.09) => {
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) blot(g, r.next() * S, r.next() * S, r.range(40, 150), r.chance(0.6) ? 'rgba(90,60,120,' : 'rgba(255,250,225,', r.range(0.3, 1) * dark);
};
const quad = (g: G, p: number[], col: string, w = 0) => {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
  if (w) for (let i = 0; i < p.length; i += 2) line(g, p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length], w);
};
const leafy = (g: G, seedHue: 'light' | 'dark', n: number, size: number, shape: 'round' | 'long', tint = false) => {
  // A clump: dark leaves at the back, light ones in front, each with its own ink edge
  const spots = Array.from({ length: n }, (_, i) => { const t = i / n, a = i * 2.39996, d = Math.sqrt(1 - t * 0.94) * S * 0.36; return [S / 2 + Math.cos(a) * d * r.range(0.8, 1.06), S / 2 + Math.sin(a) * d * 0.9 * r.range(0.8, 1.06), a, t]; });
  for (const [x, y, a, t] of spots) {
    const s = size * r.range(0.8, 1.2), dir = a + r.range(-0.6, 0.6), up = 1 - (y / S) * 0.4, tone = Math.round((seedHue === 'light' ? 120 : 96) + 125 * Math.min(1, t * 0.85 * up + 0.12 + r.range(-0.08, 0.08))), c = tint ? `rgb(${Math.round(tone * 0.62)},${Math.round(tone * 0.92)},${Math.round(tone * 0.36)})` : `rgb(${tone},${tone},${Math.round(tone * 0.86)})`;
    g.save();
    g.translate(x, y);
    g.rotate(dir);
    g.beginPath();
    if (shape === 'round') { g.moveTo(-s * 0.55, 0); g.quadraticCurveTo(-s * 0.1, -s * 0.52, s * 0.62, 0); g.quadraticCurveTo(-s * 0.1, s * 0.52, -s * 0.55, 0); }
    else { g.moveTo(-s * 0.8, 0); g.quadraticCurveTo(0, -s * 0.3, s, 0); g.quadraticCurveTo(0, s * 0.3, -s * 0.8, 0); }
    g.fillStyle = c;
    g.fill();
    g.lineWidth = r.range(2.2, 4.4);
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.moveTo(-s * 0.4, 0);
    g.lineTo(s * 0.42, 0);
    g.lineWidth = 1.4;
    g.globalAlpha = 0.55;
    g.stroke();
    g.restore();
  }
};
const flower = (g: G, x: number, y: number, R: number, col: string, mid = '#ffd34a') => {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + x; g.beginPath(); g.ellipse(x + Math.cos(a) * R * 0.55, y + Math.sin(a) * R * 0.55, R * 0.52, R * 0.38, a, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke(); }
  g.beginPath(); g.arc(x, y, R * 0.24, 0, 7); g.fillStyle = mid; g.fill(); g.stroke();
};
export const SIGNS = [
  ['KEDAI RUNCIT', 'PAK MAT', '#d8322f', '#fff3cf'], ['KUIH', 'KAK YATI', '#1f7a5c', '#ffe58a'], ['AIR BALANG', 'RM 2', '#e0762c', '#fff6dc'], ['AWAS ANJING?', 'takde pun', '#fff3cf', '#7a2430'],
  ['LORONG', 'RAJA MUDA MUSA 3', '#17683f', '#ffffff'], ['DILARANG', 'MAIN BOLA', '#fbf3df', '#c22a2a'], ['MANGGA', 'BUKAN FREE!', '#f7e28e', '#2a1a30'], ['BALAI RAYA', 'KG. PAYA', '#2b4c9b', '#ffe9a8'],
] as const;
const sign = (g: G, i: number, [a, b, bg, fg]: readonly [string, string, string, string]) => {
  const y = (i % 4) * 128, H = 128;
  g.fillStyle = bg;
  g.fillRect(0, y, S, H);
  for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${r.chance(0.5) ? '255,255,255' : '40,20,40'},.06)`; g.fillRect(0, y + r.next() * H, S, r.range(2, 12)); }
  g.strokeStyle = fg;
  g.lineWidth = 5;
  g.strokeRect(9, y + 9, S - 18, H - 18);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const put = (t: string, Y: number, px: number, f: string) => { g.font = `${px}px ${f}`; const w = g.measureText(t).width, k = Math.min(1, (S - 50) / w); g.save(); g.translate(S / 2, Y); g.scale(k, 1); g.lineWidth = 7; g.strokeStyle = bg; g.strokeText(t, 3, 4); g.fillStyle = 'rgba(30,15,35,.45)'; g.fillText(t, 4, 5); g.fillStyle = fg; g.fillText(t, 0, 0); g.restore(); };
  put(a, y + 45, 66, 'Bangers');
  put(b, y + 97, 40, '"Permanent Marker"');
};
const PAINT: ((g: G) => void)[] = [
  (g) => wash(g, '#fbfaf6', 40, 0.12),
  (g) => { // Wide timber boards, eight to a tile
    wash(g, '#f6f1e6', 30, 0.14);
    for (let i = 0; i < 8; i++) { const y = i * 64; g.fillStyle = `rgba(${r.chance(0.5) ? '70,35,60' : '255,248,220'},${r.range(0.03, 0.2)})`; g.fillRect(0, y, S, 64); g.fillStyle = 'rgba(60,30,70,.16)'; g.fillRect(0, y + 52, S, 12); loopH(g, y + 63, 1.1, 5.2); for (let k = 0; k < 4; k++) { const x = r.next() * S, w = r.range(40, 150); wrap(x, y, 160, (X) => line(g, X, y + r.range(12, 50), X + w, y + r.range(12, 50), 1.7, 'rgba(50,28,50,.6)', 1)); } const j = r.next() * S; line(g, j, y, j, y + 62, 3); }
  },
  (g) => { wash(g, '#f6f1e6', 30, 0.14); for (let i = 0; i < 8; i++) { const x = i * 64; g.fillStyle = `rgba(${r.chance(0.5) ? '70,35,60' : '255,248,220'},${r.range(0.03, 0.2)})`; g.fillRect(x, 0, 64, S); loopV(g, x + 63, 1.1, 5); for (let k = 0; k < 3; k++) { const y = r.next() * S, h = r.range(40, 150); wrap(x, y, 160, (_, Y) => line(g, x + r.range(12, 50), Y, x + r.range(12, 50), Y + h, 1.7, 'rgba(50,28,50,.55)', 1)); } } },
  (g) => { // Corrugated zinc with rust running down it
    wash(g, '#f3f3f0', 30, 0.12);
    for (let i = 0; i < 16; i++) { const x = i * 32, q = g.createLinearGradient(x, 0, x + 32, 0); q.addColorStop(0, 'rgba(50,40,90,.34)'); q.addColorStop(0.4, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(50,40,90,.1)'); g.fillStyle = q; g.fillRect(x, 0, 32, S); loopV(g, x + 1, 0.7, 2.6, 'rgba(42,26,48,.72)'); }
    for (let i = 0; i < 16; i++) { const x = r.next() * S, y = r.next() * S, h = r.range(50, 220); wrap(x, y, 230, (X, Y) => { const q = g.createLinearGradient(0, Y, 0, Y + h); q.addColorStop(0, 'rgba(170,74,34,.5)'); q.addColorStop(1, 'rgba(170,74,34,0)'); g.fillStyle = q; g.fillRect(X, Y, r.range(6, 26), h); }); }
    for (const y of [170, 420]) loopH(g, y, 1.6, 4.4);
    for (let i = 0; i < 22; i++) { g.fillStyle = INK; g.beginPath(); g.arc(16 + 32 * r.int(0, 15), r.chance(0.5) ? 180 : 430, 3, 0, 7); g.fill(); }
  },
  (g) => { wash(g, '#f5ece2', 30, 0.16); for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { const x = i * 64 + (j % 2) * 32, y = j * 64; g.fillStyle = `rgba(${r.chance(0.5) ? '80,20,50' : '255,235,200'},${r.range(0.02, 0.22)})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 64, y); g.lineTo(x + 64, y + 40); g.quadraticCurveTo(x + 32, y + 82, x, y + 40); g.fill(); g.lineWidth = 3.6; g.strokeStyle = INK; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 40); g.quadraticCurveTo(x + 32, y + 82, x + 64, y + 40); g.stroke(); } },
  (g) => { wash(g, '#fbf7ee', 50, 0.15); for (let i = 0; i < 7; i++) { const x = r.next() * S, y = r.next() * S; pen(g, Array.from({ length: 7 }, (_, k) => [x + k * 11 + r.range(-6, 6), y + k * r.range(3, 9)]), 1.8, 'rgba(50,30,60,.55)'); } for (let i = 0; i < 5; i++) { const x = r.range(40, 440), y = r.range(40, 440); for (let k = 0; k < 4; k++) { g.lineWidth = 1.8; g.strokeStyle = 'rgba(60,30,50,.45)'; g.strokeRect(x + (k % 2) * 34 + ((k >> 1) * 14), y + (k >> 1) * 15, 32, 13); } } },
  (g) => { wash(g, '#fbf5e8', 20, 0.1); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128, y = j * 128, c = x + 64, d = y + 64; g.fillStyle = 'rgba(48,26,62,.82)'; for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + TAU / 8; g.beginPath(); g.ellipse(c + Math.cos(a) * 28, d + Math.sin(a) * 28, 24, 14, a, 0, 7); g.fill(); } g.beginPath(); g.arc(c, d, 7, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.strokeRect(x, y, 128, 128); } },
  (g) => { // Tar, patched many times
    wash(g, '#f1eff0', 60, 0.16);
    for (let i = 0; i < 3; i++) { const x = r.next() * S, y = r.next() * S, w = r.range(70, 170), h = r.range(50, 120); wrap(x, y, 200, (X, Y) => { quad(g, [X, Y, X + w, Y + 6, X + w - 8, Y + h, X + 4, Y + h - 5], 'rgba(60,45,90,.17)'); }); }
    for (let i = 0; i < 260; i++) { g.fillStyle = r.chance(0.5) ? 'rgba(40,26,60,.28)' : 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(r.next() * S, r.next() * S, r.range(1, 3.4), r.range(0.8, 2), r.next() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 6; i++) { let x = r.next() * S, y = r.next() * S; const p: [number, number][] = [[x, y]]; for (let k = 0; k < 9; k++) p.push([(x += r.range(4, 22)), (y += r.range(-14, 14))]); pen(g, p, 2.4, 'rgba(38,22,48,.75)'); }
  },
  (g) => { wash(g, '#f4f4e2', 70, 0.2); for (let i = 0; i < 420; i++) { const x = r.next() * S, y = r.next() * S, h = r.range(8, 24), d = r.range(-7, 7), dark = r.chance(0.42); wrap(x, y, 30, (X, Y) => pen(g, [[X, Y], [X + d * 0.4, Y - h * 0.6], [X + d, Y - h]], r.range(2, 4.6), dark ? 'rgba(40,40,60,.5)' : 'rgba(255,255,215,.75)')); } },
  (g) => { wash(g, '#f7ead8', 70, 0.2); for (let i = 0; i < 130; i++) { const x = r.next() * S, y = r.next() * S, R = r.range(2, 8); wrap(x, y, 12, (X, Y) => { g.beginPath(); g.ellipse(X, Y, R, R * 0.7, r.next() * 3, 0, 7); g.fillStyle = r.chance(0.5) ? 'rgba(255,248,230,.7)' : 'rgba(110,70,80,.3)'; g.fill(); if (R > 4) { g.lineWidth = 1.6; g.strokeStyle = 'rgba(42,26,48,.6)'; g.stroke(); } }); } },
  (g) => { wash(g, '#f4f1ea', 50, 0.15); for (const p of [0, 256]) { loopH(g, p + 1, 1.4, 4.4); loopV(g, p + 1, 1.4, 4.4); } for (let i = 0; i < 4; i++) { let x = r.next() * S, y = r.next() * S; const q: [number, number][] = [[x, y]]; for (let k = 0; k < 6; k++) q.push([(x += r.range(-10, 20)), (y += r.range(4, 20))]); pen(g, q, 1.9, 'rgba(38,22,48,.6)'); } },
  (g) => { // Window with wooden shutters thrown open, a curtain and a dark room
    g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
    quad(g, [126, 34, 386, 34, 386, 478, 126, 478], '#3a2748'); g.fillStyle = 'rgba(255,214,140,.16)'; g.fillRect(130, 220, 252, 250);
    for (const s of [0, 1]) { const x = s ? 392 : 8; quad(g, [x, 26, x + 112, 26, x + 112, 486, x, 486], '#f4ead6', 6); for (let i = 0; i < 13; i++) { const y = 46 + i * 33; quad(g, [x + 12, y, x + 100, y, x + 100, y + 22, x + 12, y + 22], '#ded0c4'); line(g, x + 12, y + 23, x + 100, y + 23, 4); } }
    for (const s of [0, 1]) { g.save(); if (s) { g.translate(S, 0); g.scale(-1, 1); } g.beginPath(); g.moveTo(128, 40); g.lineTo(252, 40); g.quadraticCurveTo(226, 240, 146, 330); g.lineTo(128, 336); g.closePath(); g.fillStyle = '#ffe9ea'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); for (let i = 0; i < 4; i++) line(g, 146 + i * 25, 44, 138 + i * 12, 300 - i * 34, 2.6, 'rgba(130,60,90,.7)'); g.restore(); }
    quad(g, [120, 22, 392, 22, 392, 46, 120, 46], '#f6eedd', 5); quad(g, [112, 470, 400, 470, 400, 500, 112, 500], '#f6eedd', 5);
    for (let i = 0; i < 6; i++) line(g, 150 + i * 42, 400, 150 + i * 42, 470, 7, '#efe2cc'); line(g, 126, 398, 386, 398, 8, '#efe2cc');
  },
  (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); quad(g, [20, 20, 492, 20, 492, 492, 20, 492], '#f3ecdc', 8); for (const x of [44, 268]) { quad(g, [x, 44, x + 200, 44, x + 200, 468, x, 468], '#4a3a68', 5); for (let i = 0; i < 9; i++) { const y = 54 + i * 46; quad(g, [x + 6, y, x + 194, y, x + 194, y + 30, x + 6, y + 30], i % 3 ? '#b9cfe0' : '#d8e8ec'); line(g, x + 4, y + 32, x + 196, y + 32, 5); line(g, x + 24, y + 22, x + 74, y + 7, 3, '#fff'); } } },
  (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); quad(g, [14, 10, 498, 10, 498, 512, 14, 512], '#f4e6d0', 9); for (const x of [48, 268]) { quad(g, [x, 44, x + 196, 44, x + 196, 508, x, 508], '#e9d3b4', 6); for (const [y, h] of [[70, 150], [250, 100], [376, 110]]) quad(g, [x + 26, y, x + 170, y, x + 170, y + h, x + 26, y + h], '#d9bd98', 5); for (let i = 0; i < 5; i++) line(g, x + 44 + i * 27, 84, x + 44 + i * 27, 208, 4); } g.fillStyle = '#ffd35a'; g.beginPath(); g.arc(252, 300, 12, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); },
  (g) => { wash(g, '#ffffff', 20, 0.08); for (let i = 0; i < 9; i++) { const x = (i % 3) * 171 + 85, y = Math.floor(i / 3) * 171 + 85; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 24, 11, a, 0, 7); g.fillStyle = k % 2 ? '#ffe9a0' : '#ff9d7a'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = 'rgba(40,20,50,.85)'; g.stroke(); } g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = '#7a2a4a'; g.fill(); } for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,250,225,.95)'; g.beginPath(); g.arc(r.next() * S, r.next() * S, r.range(3, 6), 0, 7); g.fill(); } },
  (g) => { wash(g, '#ffffff', 10, 0.06); for (let i = 0; i < 4; i++) { const p = i * 128; for (const [o, w, c] of [[10, 46, 'rgba(40,30,90,.42)'], [66, 8, 'rgba(255,255,255,.9)'], [84, 20, 'rgba(160,30,60,.5)'], [112, 6, 'rgba(40,20,50,.6)']] as [number, number, string][]) { g.fillStyle = c; g.fillRect(p + o, 0, w, S); g.fillRect(0, p + o, S, w); } } },
  (g) => leafy(g, 'dark', 74, 74, 'round'), (g) => leafy(g, 'light', 60, 74, 'long'),
  (g) => { // A coconut frond, tip to the right
    pen(g, Array.from({ length: 16 }, (_, i) => [i * 34, 256 + Math.sin(i * 0.2) * 5]), 15, '#c9bd93', false);
    for (let i = 0; i < 46; i++) { const x = 16 + i * 10.6, t = i / 46, h = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 215 + 22; for (const s of [-1, 1]) { const tone = 130 + Math.round(r.next() * 105), ex = x + 46 + r.range(-8, 12), ey = 256 + s * h; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + 26, 256 + s * h * 0.4, ex, ey); g.quadraticCurveTo(x + 34, 256 + s * h * 0.42, x + 13, 256); g.closePath(); g.fillStyle = `rgb(${tone + 20},${tone + 20},${Math.round(tone * 0.85)})`; g.fill(); g.lineWidth = 1.1; g.strokeStyle = INK; g.stroke(); } }
  },
  (g) => { // Banana leaf, torn by the wind
    g.beginPath(); g.moveTo(4, 256); g.bezierCurveTo(90, 30, 380, 40, 508, 256); g.bezierCurveTo(380, 472, 90, 482, 4, 256); g.fillStyle = '#d6d6b4'; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.save(); g.clip();
    for (let i = 0; i < 30; i++) { const x = 10 + i * 17; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + 20, 256 + s * 90, x + 52, 256 + s * 240); g.lineTo(x + 66, 256 + s * 240); g.quadraticCurveTo(x + 32, 256 + s * 90, x + 9, 256); g.fillStyle = i % 2 ? 'rgba(255,255,220,.35)' : 'rgba(60,60,70,.2)'; g.fill(); line(g, x, 256, x + 58, 256 + s * 240, 1.8, 'rgba(42,26,48,.6)'); } }
    g.restore(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 7; i++) { const x = 70 + i * 58, s = i % 2 ? 1 : -1; g.beginPath(); g.moveTo(x + 14, 256 + s * 40); g.lineTo(x + 66, 256 + s * 260); g.lineTo(x + 84 + r.next() * 12, 256 + s * 260); g.fill(); } g.globalCompositeOperation = 'source-over';
    pen(g, [[0, 256], [170, 252], [340, 256], [508, 256]], 13, '#fbf6d4', false);
  },
  (g) => { for (let i = 0; i < 40; i++) { const t = i / 40, x = 256 + (r.next() - 0.5) * 330, h = r.range(190, 430) * (1 - Math.abs(x - 256) / 330), d = (x - 256) * r.range(0.2, 0.7), tone = 165 + Math.round(t * 88); g.beginPath(); g.moveTo(x - 9, 508); g.quadraticCurveTo(x + d * 0.2, 508 - h * 0.6, x + d, 508 - h); g.quadraticCurveTo(x + d * 0.3 + 10, 508 - h * 0.5, x + 11, 508); g.closePath(); g.fillStyle = `rgb(${tone},${tone},${Math.round(tone * 0.8)})`; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(); } },
  (g) => { // Carved fascia board along a kampung roof
    for (let i = 0; i < 8; i++) { const x = i * 64; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 64, 0); g.lineTo(x + 64, 210); g.quadraticCurveTo(x + 56, 330, x + 32, 480); g.quadraticCurveTo(x + 8, 330, x, 210); g.closePath(); g.fillStyle = '#fbf4e2'; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.fillStyle = 'rgba(48,26,62,.85)'; g.beginPath(); g.ellipse(x + 32, 200, 11, 34, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 32, 292, 9, 0, 7); g.fill(); } g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, S, 90); loopH(g, 88, 1, 6);
  },
  (g) => { leafy(g, 'light', 58, 78, 'round', true); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 60 + i * 13; flower(g, 256 + Math.cos(a) * d, 246 + Math.sin(a) * d * 0.85, 36, i % 3 ? '#ff4f63' : '#ff9ab4'); } },
  (g) => { g.lineWidth = 17; g.strokeStyle = '#f2ead8'; const bar = () => { for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, S); g.stroke(); } for (const y of [10, 250, 500]) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); } for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(64 + i * 128, 130, 38, 0, 7); g.stroke(); } }; g.save(); g.lineWidth = 26; g.strokeStyle = INK; bar(); g.restore(); bar(); },
  (g) => { // The Twin Towers' skin: bands of steel and glass
    wash(g, '#f7f8f6', 16, 0.08); for (let j = 0; j < 16; j++) { const y = j * 32; g.fillStyle = j % 2 ? 'rgba(74,92,150,.62)' : 'rgba(74,92,150,.5)'; g.fillRect(0, y + 13, S, 17); for (let i = 0; i < 16; i++) if (r.chance(0.42)) { g.fillStyle = 'rgba(255,240,190,.85)'; g.fillRect(i * 32 + 4, y + 15, 24, 12); } loopH(g, y + 12, 0.6, 2.4, 'rgba(42,26,60,.7)'); } for (let i = 0; i < 8; i++) loopV(g, i * 64, 0.6, 2.4, 'rgba(42,26,60,.45)'); },
  (g) => { wash(g, '#f6f3ee', 20, 0.1); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 64 + 11, y = j * 64 + 12; g.fillStyle = r.chance(0.3) ? '#fff0bd' : r.chance(0.5) ? '#7f8cc0' : '#99a8d0'; g.fillRect(x, y, 42, 36); g.lineWidth = 3; g.strokeStyle = 'rgba(42,26,60,.75)'; g.strokeRect(x, y, 42, 36); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 4, y + 4, 9, 28); } },
  (g) => { // Shop shelves: tins, packets and sachets hanging in rows
    g.fillStyle = '#6a4a3a'; g.fillRect(0, 0, S, S); const C = ['#ff6b57', '#ffd25a', '#5cc0a8', '#5c8fe0', '#ff9ac0', '#fff3d6', '#8fd16a', '#c07be0'];
    for (let j = 0; j < 5; j++) { const y = j * 102; g.fillStyle = 'rgba(30,12,40,.5)'; g.fillRect(0, y, S, 86); for (let x = 6; x < S - 20; ) { const w = r.range(20, 44), h = r.range(38, 74), c = r.pick(C); quad(g, [x, y + 86 - h, x + w, y + 86 - h, x + w, y + 86, x, y + 86], c, 3); g.fillStyle = r.pick(C); g.fillRect(x + 4, y + 86 - h * 0.65, w - 8, h * 0.3); x += w + r.range(2, 8); } g.fillStyle = '#b98455'; g.fillRect(0, y + 86, S, 16); line(g, 0, y + 87, S, y + 87, 5); line(g, 0, y + 101, S, y + 101, 5); } },
  (g) => SIGNS.slice(0, 4).forEach((s, i) => sign(g, i, s)), (g) => SIGNS.slice(4).forEach((s, i) => sign(g, i, s)),
  (g) => { wash(g, '#f5ebdf', 40, 0.2); for (let i = 0; i < 44; i++) { const x = r.next() * S, y = r.next() * S, h = r.range(50, 190); wrap(x, y, 200, (X, Y) => line(g, X, Y, X + r.range(-14, 14), Y + h, r.range(2, 5), 'rgba(42,24,46,.6)', 4)); } },
  (g) => { wash(g, '#ffffff', 12, 0.06); for (let i = 0; i < 22; i++) { const x = r.next() * S, y = r.next() * S, k = r.range(20, 40), c = r.pick(['#ffd2dc', '#fff0a8', '#ffb48f', '#ffffff']); wrap(x, y, 60, (X, Y) => { flower(g, X, Y, k, c, '#e0573f'); }); } for (let i = 0; i < 26; i++) { const x = r.next() * S, y = r.next() * S; wrap(x, y, 30, (X, Y) => { g.beginPath(); g.ellipse(X, Y, 17, 7, x, 0, 7); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); }); } },
  (g) => { g.lineWidth = 6; g.strokeStyle = '#ffffff'; for (let i = -8; i < 17; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + S, S); g.stroke(); g.beginPath(); g.moveTo(i * 64, S); g.lineTo(i * 64 + S, 0); g.stroke(); } },
];

export function textures(aniso: number) {
  const data = new Uint8Array(S * S * 4 * PAINT.length), c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  PAINT.forEach((f, i) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, S, S);
    f(g);
    const d = g.getImageData(0, 0, S, S).data;
    // Pictures are stored bottom row first, and cut-out edges keep the ink colour instead of going black
    for (let y = 0; y < S; y++) data.set(d.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (i * S + y) * S * 4);
  });
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 8) (data[i] = 60), (data[i + 1] = 50), (data[i + 2] = 60);
  const t = new THREE.DataArrayTexture(data, S, S, PAINT.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, aniso);
  t.needsUpdate = true;
  return t;
}
/** Red: pen hatching. Green: brush strokes. Blue: paper and blotches. */
export function brush() {
  const N = 512, out = new Uint8ClampedArray(N * N * 4).fill(255), layer = (f: (g: G) => void, ch: number) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!; f(g); const d = g.getImageData(0, 0, N, N).data; for (let i = 0; i < d.length; i += 4) out[i + ch] = d[i]; };
  layer((g) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (let i = 0; i < 40; i++) { const o = (i / 40) * N; for (const a of [0, -N]) for (let k = 0; k < 3; k++) { const s = r.range(0, 0.25) + k * 0.33, e = s + r.range(0.2, 0.34); pen(g, seg(o + a + s * N, s * N, o + a + e * N, e * N, 1.4, 10), r.range(2.4, 5), `rgba(255,255,255,${r.range(0.55, 1)})`); pen(g, seg(o + a + N + s * N, s * N, o + a + N + e * N, e * N, 1.4, 10), 3.4, `rgba(255,255,255,.8)`); } } }, 0);
  layer((g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); for (let i = 0; i < 900; i++) { const x = r.next() * N, y = r.next() * N, w = r.range(30, 110), h = r.range(4, 15), t = r.chance(0.5) ? 255 : 0; wrap(x, y, 120, (X, Y) => { g.save(); g.translate(X, Y); g.rotate(-0.5 + r.range(-0.25, 0.25)); g.fillStyle = `rgba(${t},${t},${t},.13)`; g.beginPath(); g.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); g.fill(); g.restore(); }); } }, 1);
  layer((g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); for (let i = 0; i < 160; i++) blot(g, r.next() * N, r.next() * N, r.range(20, 110), r.chance(0.5) ? 'rgba(255,255,255,' : 'rgba(0,0,0,', 0.2); for (let i = 0; i < 9000; i++) { g.fillStyle = r.chance(0.5) ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)'; g.fillRect(r.next() * N, r.next() * N, r.range(1, 3), 1.4); } }, 2);
  const t = new THREE.DataTexture(new Uint8Array(out.buffer), N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
/** Clouds for half the horizon. Red: where there is cloud. Green: the lit side. Blue: pen lines. */
export function clouds() {
  const W = 1024, H = 512, out = new Uint8ClampedArray(W * H * 4).fill(255), c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!, banks: { x: number; y: number; s: number; p: [number, number, number][] }[] = [];
  for (const [x, y, s] of [[120, 420, 1.15], [420, 445, 0.8], [650, 405, 1.5], [930, 440, 0.9], [300, 260, 0.55], [820, 235, 0.62], [560, 190, 0.4]]) {
    const p: [number, number, number][] = [];
    for (let i = 0; i < 17; i++) { const u = i / 16 - 0.5, R = (1 - Math.abs(u) * 1.5) * 52 * s * r.range(0.75, 1.2) + 13 * s; p.push([u * 250 * s, -R * r.range(0.35, 0.95) - (0.5 - Math.abs(u)) * 46 * s * r.next(), R]); }
    banks.push({ x, y, s, p });
  }
  const each = (f: (x: number, y: number, R: number) => void) => { for (const b of banks) for (const o of [-W, 0, W]) { g.save(); g.beginPath(); g.rect(b.x + o - 400, 0, 800, b.y + 4 * b.s); g.clip(); for (const [x, y, R] of b.p) f(b.x + o + x, b.y + y, R); g.restore(); } };
  const read = (ch: number) => { const d = g.getImageData(0, 0, W, H).data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; out[((H - 1 - y) * W + x) * 4 + ch] = (d[i] * d[i + 3]) / 255; } };
  g.fillStyle = '#fff';
  each((x, y, R) => { g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); });
  read(0);
  g.clearRect(0, 0, W, H);
  each((x, y, R) => { g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - R * 0.14, y - R * 0.17, R * 0.84, 0, 7); g.fill(); });
  read(1);
  g.clearRect(0, 0, W, H);
  each((x, y, R) => { g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, R - 1, 0, 7); g.fill(); const a = r.range(-2.7, -2), b = a + r.range(1, 2.1); pen(g, Array.from({ length: 14 }, (_, i) => { const t = a + ((b - a) * i) / 13; return [x + Math.cos(t) * (R - 2), y + Math.sin(t) * (R - 2)]; }), 4, '#fff'); });
  read(2);
  const t = new THREE.DataTexture(new Uint8Array(out.buffer), W, H);
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
