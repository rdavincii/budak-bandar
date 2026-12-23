import { BLOCKS, HALF, LANDMARKS, RAIL, roadH, roadV, SPOTS, XS, ZS } from '../world/layout';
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
};

export function baseMap(track: Track): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MW * MS;
  c.height = MH * MS;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2a313a';
  g.fillRect(0, 0, c.width, c.height);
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
  return c;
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

/** Full city map for the map screen. */
export function bigMap(base: HTMLCanvasElement, out: HTMLCanvasElement, me: { x: number; z: number; a: number }, way: { x: number; z: number } | null, photos: Record<string, string>) {
  out.width = base.width;
  out.height = base.height;
  const g = out.getContext('2d')!;
  g.drawImage(base, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  // Map pixels per screen pixel: labels and pins keep a readable size on small phones.
  const k = out.width / (out.clientWidth || out.width), ps = Math.max(64, 17 * k), fs = Math.max(27, 10 * k), stack = k > 3;
  for (const s of SPOTS) g.drawImage(pin(s.kind, 96), mx(s.x) - ps / 2, mz(s.z) - ps / 2, ps, ps);
  g.font = `700 ${fs}px "Overpass Variable", sans-serif`;
  for (const l of LANDMARKS) {
    const [x, , z] = l.focus[0];
    const lines = stack ? l.short.split(' ') : [l.short];
    lines.forEach((t, i) => {
      const y = mz(z) - (stack ? 0 : 34) + (i - (lines.length - 1) / 2) * fs;
      g.lineWidth = fs * 0.3;
      g.strokeStyle = '#14181f';
      g.strokeText(t, mx(x), y);
      g.fillStyle = photos[l.id] ? '#8df0b4' : '#ffffff';
      g.fillText(t, mx(x), y);
    });
  }
  if (way) {
    g.strokeStyle = '#ffc61a';
    g.lineWidth = 7;
    g.setLineDash([16, 12]);
    g.beginPath();
    g.moveTo(mx(me.x), mz(me.z));
    g.lineTo(mx(way.x), mz(way.z));
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(mx(way.x), mz(way.z), 34, 0, 7);
    g.stroke();
  }
  arrow(g, mx(me.x), mz(me.z), me.a, Math.max(26, 9 * k));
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
