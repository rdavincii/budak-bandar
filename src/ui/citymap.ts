import { BLOCKS, HALF, RAIL, roadH, roadV, XS, ZS } from '../world/layout';
import { drawIcon, SPOT_COLORS } from '../world/world';
import { N_TRACK, Track } from '../world/track';

/** Map pixels per metre in the shared base image. */
export const MS = 2;
export const MW = 900, MH = 780;
export const mx = (x: number) => (x + MW / 2) * MS;
export const mz = (z: number) => (z + MH / 2) * MS;

const FILL: Record<string, string> = {
  klcc: '#4f9a58', saloma: '#4f9a58', kampung: '#7d9a58', skate: '#aab4bb', kltower: '#3f8450', dataran: '#5fa84f', jamek: '#7d9a78', alor: '#a5745a', pavilion: '#8d7a94',
  pasarseni: '#5f8fae', petaling: '#a5745a', m118: '#6c98a5', bts: '#a5706a', trx: '#6f8ea8', stadium: '#8fa06a', tasik: '#4f9a58', kart: '#6b8a5a', shops: '#7a7f86', office: '#6d7780', condo: '#77836f',
  batu: '#8a8f78', chowkit: '#a5745a', malam: '#a5745a', centre: '#5a86a5', negara: '#6f9a7c', muzium: '#8f8566',
};

export function baseMap(track: Track): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MW * MS;
  c.height = MH * MS;
  paintBase(c.getContext('2d')!, track);
  return c;
}
/** Roads, blocks, water, track and rail in base-map pixels; stays sharp under any transform. */
export function paintBase(g: CanvasRenderingContext2D, track: Track) {
  g.fillStyle = '#2a313a';
  g.fillRect(0, 0, MW * MS, MH * MS);
  g.strokeStyle = '#d8dde2';
  g.lineWidth = 13 * MS;
  g.lineCap = 'square';
  g.beginPath();
  XS.forEach((x, i) => ZS.forEach((z, j) => {
    if (roadV(i, j)) g.moveTo(mx(x), mz(z)), g.lineTo(mx(x), mz(ZS[j + 1]));
    if (roadH(i, j)) g.moveTo(mx(x), mz(z)), g.lineTo(mx(XS[i + 1]), mz(z));
  }));
  g.stroke();
  for (const b of BLOCKS) {
    g.fillStyle = FILL[b.kind];
    g.beginPath();
    g.roundRect(mx(b.x0 + HALF), mz(b.z0 + HALF), (b.x1 - b.x0 - 2 * HALF) * MS, (b.z1 - b.z0 - 2 * HALF) * MS, 7 * MS);
    g.fill();
  }
  const water = (f: () => void) => {
    g.fillStyle = '#4aa8d8';
    g.beginPath();
    f();
    g.fill();
  };
  water(() => g.ellipse(mx(201), mz(-245), 19 * MS, 27 * MS, 0, 0, 7));
  water(() => g.ellipse(mx(-360), mz(300), 24 * MS, 16 * MS, 0, 0, 7));
  water(() => (g.rect(mx(-12), mz(-349), 24 * MS, 98 * MS), g.rect(mx(-289), mz(84), 98 * MS, 16 * MS), g.rect(mx(-286), mz(11), 16 * MS, 80 * MS)));
  g.strokeStyle = '#3a4048';
  g.lineWidth = 9 * MS;
  g.beginPath();
  for (let i = 0; i <= N_TRACK; i += 4) g.lineTo(mx(track.x[i % N_TRACK]), mz(track.z[i % N_TRACK]));
  g.stroke();
  g.strokeStyle = '#1c6dd0';
  g.lineWidth = 3 * MS;
  g.setLineDash([9 * MS, 5 * MS]);
  g.beginPath();
  RAIL.forEach(([x, z], i) => (i ? g.lineTo(mx(x), mz(z)) : g.moveTo(mx(x), mz(z))));
  g.closePath();
  g.stroke();
  g.setLineDash([]);
}

const pins = new Map<string, HTMLCanvasElement>();
export function pin(kind: keyof typeof SPOT_COLORS, size: number): HTMLCanvasElement {
  const key = kind + size;
  let c = pins.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    g.scale(size / 64, size / 64);
    g.translate(32, 32);
    g.rotate(Math.PI / 4);
    g.fillStyle = '#14181f';
    g.beginPath();
    g.roundRect(-22, -22, 44, 44, 7);
    g.fill();
    g.fillStyle = SPOT_COLORS[kind];
    g.beginPath();
    g.roundRect(-19, -19, 38, 38, 5);
    g.fill();
    g.rotate(-Math.PI / 4);
    g.scale(0.6, 0.6);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.lineCap = g.lineJoin = 'round';
    drawIcon(g, kind);
    pins.set(key, c);
  }
  return c;
}

/** Player arrow; `a` is the world heading. */
export function arrow(g: CanvasRenderingContext2D, x: number, y: number, a: number, s: number) {
  g.save();
  g.translate(x, y);
  g.rotate(Math.PI - a);
  g.fillStyle = '#ffc61a';
  g.strokeStyle = '#14181f';
  g.lineWidth = s * 0.22;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0, -s);
  g.lineTo(s * 0.72, s * 0.8);
  g.lineTo(0, s * 0.38);
  g.lineTo(-s * 0.72, s * 0.8);
  g.closePath();
  g.stroke();
  g.fill();
  g.restore();
}

/** Paints slow stretches of a route amber and jammed ones red, on top of the green line. */
export function jamLine(g: CanvasRenderingContext2D, path: [number, number][], slow: (x: number, z: number) => number, w: number, near: { x: number; z: number; r: number } | null = null) {
  g.lineWidth = w;
  g.lineCap = 'butt';
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 24));
    for (let k = 0; k < n; k++) {
      const u = k / n, v = (k + 1) / n, x = ax + (bx - ax) * (u + v) * 0.5, z = az + (bz - az) * (u + v) * 0.5;
      if (near && Math.hypot(x - near.x, z - near.z) > near.r) continue;
      const q = slow(x, z);
      if (q < 0.3) continue;
      g.strokeStyle = q > 0.62 ? '#ff3b30' : '#ffb020';
      g.beginPath();
      g.moveTo(mx(ax + (bx - ax) * u), mz(az + (bz - az) * u));
      g.lineTo(mx(ax + (bx - ax) * v), mz(az + (bz - az) * v));
      g.stroke();
    }
  }
}
