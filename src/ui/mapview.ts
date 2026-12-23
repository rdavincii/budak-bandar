import type { Pt } from '../world/route';
import { LANDMARKS, SPOTS, type Spot } from '../world/layout';
import type { Track } from '../world/track';
import { SPOT_COLORS } from '../world/world';
import { arrow, jamLine, MH, MS, MW, mx, mz, paintBase, pin } from './citymap';

const MINOR = new Set<Spot['kind']>(['bike', 'scoot', 'rail']);
interface Data { me: { x: number; z: number; a: number }; way: { x: number; z: number } | null; path: Pt[] | null; photos: Record<string, string>; dark: boolean; slow: (x: number, z: number) => number }
/** The big map: drag to move, pinch or scroll to zoom, tap a place to pick it. */
export class MapView {
  /** Screen pixels per metre, and the metres in the middle of the picture. */
  k = 1;
  cx = 0;
  cz = 0;
  /** The place just tapped. */
  mark: { x: number; z: number } | null = null;
  private w = 1;
  private h = 1;
  private min = 0.4;
  private g: CanvasRenderingContext2D;
  private fingers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private spread = 0;
  private raf = 0;
  constructor(readonly el: HTMLCanvasElement, private track: Track, private data: () => Data, private pick: (x: number, z: number, near: Spot | null) => void) {
    this.g = el.getContext('2d')!;
    const at = (e: PointerEvent | WheelEvent) => ({ x: (e.offsetX / el.clientWidth) * this.w, y: (e.offsetY / el.clientHeight) * this.h });
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, at(e));
      if (this.fingers.size === 1) this.moved = 0;
      this.spread = 0;
    });
    el.addEventListener('pointermove', (e) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      const n = at(e), old = [...this.fingers.values()], mid0 = this.mid(old);
      this.fingers.set(e.pointerId, n);
      const now = [...this.fingers.values()], mid = this.mid(now);
      this.moved += Math.hypot(n.x - f.x, n.y - f.y);
      this.cx -= (mid.x - mid0.x) / this.k;
      this.cz -= (mid.y - mid0.y) / this.k;
      if (now.length === 2) {
        const d = Math.hypot(now[0].x - now[1].x, now[0].y - now[1].y);
        if (this.spread) this.zoom(d / this.spread, mid.x, mid.y);
        this.spread = d;
        this.moved = 99;
      }
      this.soon();
    });
    const up = (e: PointerEvent) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      this.fingers.delete(e.pointerId);
      this.spread = 0;
      if (e.type !== 'pointerup' || this.moved > 9 || this.fingers.size) return;
      const x = this.cx + (f.x - this.w / 2) / this.k, z = this.cz + (f.y - this.h / 2) / this.k;
      const near = SPOTS.filter((s) => this.shows(s)).map((s) => ({ s, d: Math.hypot(s.x - x, s.z - z) * this.k })).sort((a, b) => a.d - b.d)[0];
      this.pick(x, z, near && near.d < 24 ? near.s : null);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = at(e);
      this.zoom(Math.exp(-e.deltaY * 0.0016), p.x, p.y);
      this.soon();
    }, { passive: false });
    this.fit();
  }
  private mid(p: { x: number; y: number }[]) {
    return { x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length };
  }
  private shows(s: Spot) {
    return (!s.night || this.data().dark) && (!MINOR.has(s.kind) || this.k > this.min * 1.5);
  }
  /** Zoom by a factor about a point of the picture. */
  zoom(f: number, x = this.w / 2, y = this.h / 2) {
    const k = Math.max(this.min, Math.min(6, this.k * f)), wx = this.cx + (x - this.w / 2) / this.k, wz = this.cz + (y - this.h / 2) / this.k;
    this.k = k;
    this.cx = wx - (x - this.w / 2) / k;
    this.cz = wz - (y - this.h / 2) / k;
  }
  /** Start with the whole city in view. */
  fit() {
    const b = this.el.parentElement!, w = b.clientWidth, h = b.clientHeight;
    this.w = w;
    this.h = h;
    this.min = Math.min(w / MW, h / MH);
    this.k = this.min;
    this.cx = this.cz = 0;
    this.draw();
  }
  /** Glide in on somewhere. */
  go(x: number, z: number, k = Math.max(this.k, this.min * 2.6)) {
    const a = { x: this.cx, z: this.cz, k: this.k }, t0 = performance.now(), step = (n: number) => {
      const u = Math.min(1, (n - t0) / 320), e = 1 - (1 - u) ** 3;
      this.k = a.k * (k / a.k) ** e;
      this.cx = a.x + (x - a.x) * e;
      this.cz = a.z + (z - a.z) * e;
      this.draw();
      if (u < 1 && this.el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  soon() {
    this.raf ||= requestAnimationFrame(() => ((this.raf = 0), this.draw()));
  }
  draw() {
    const { el, g, w, h } = this, dpr = Math.min(2.5, devicePixelRatio || 1), D = this.data();
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      el.style.width = w + 'px';
      el.style.height = h + 'px';
    }
    // Keep some of the city on screen however far he drags
    const mx2 = Math.max(0, MW / 2 - w / this.k / 2), mz2 = Math.max(0, MH / 2 - h / this.k / 2);
    this.cx = Math.max(-mx2, Math.min(mx2, this.cx));
    this.cz = Math.max(-mz2, Math.min(mz2, this.cz));
    const X = (x: number) => w / 2 + (x - this.cx) * this.k, Y = (z: number) => h / 2 + (z - this.cz) * this.k, s = this.k / MS;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#2a313a';
    g.fillRect(0, 0, w, h);
    g.setTransform(dpr * s, 0, 0, dpr * s, dpr * (w / 2 - (this.cx + MW / 2) * this.k), dpr * (h / 2 - (this.cz + MH / 2) * this.k));
    paintBase(g, this.track);
    if (D.path) {
      g.lineCap = g.lineJoin = 'round';
      for (const [c, q] of [['#0c3a20', 9], ['#35e06f', 5.5]] as const) {
        g.strokeStyle = c;
        g.lineWidth = q / s;
        g.beginPath();
        D.path.forEach(([x, z], i) => (i ? g.lineTo(mx(x), mz(z)) : g.moveTo(mx(x), mz(z))));
        g.stroke();
      }
      jamLine(g, D.path, D.slow, 5.5 / s);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const rel = this.k / this.min, ps = Math.min(38, 17 + rel * 4), took: number[][] = [], text = (t: string, x: number, y: number, size: number, c: string) => {
      g.font = `700 ${size}px "Overpass Variable", sans-serif`;
      // First come, first served: a name that would sit on another waits until he zooms in
      const W = g.measureText(t).width / 2, H = size * 0.52;
      if (took.some(([a, b, c, d]) => Math.abs(x - a) < W + c + 2 && Math.abs(y - b) < H + d + 1)) return;
      took.push([x, y, W, H]);
      g.lineWidth = size * 0.3;
      g.strokeStyle = '#14181f';
      g.strokeText(t, x, y);
      g.fillStyle = c;
      g.fillText(t, x, y);
    };
    const later: Parameters<typeof text>[] = [];
    for (const q of SPOTS) {
      if (!this.shows(q)) continue;
      const x = X(q.x), y = Y(q.z);
      if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      const z = MINOR.has(q.kind) ? ps * 0.78 : ps;
      g.drawImage(pin(q.kind, 96), x - z / 2, y - z / 2, z, z);
      if (rel > 3.2) later.push([q.name, x, y + z / 2 + 7, 12, '#e8edf7']);
    }
    for (const l of LANDMARKS) {
      const [x, , z] = l.focus[0];
      text(l.short, X(x), Y(z) - (rel > 1.6 ? ps * 0.75 : 0), Math.min(16, 9.5 + rel * 1.8), D.photos[l.id] ? '#8df0b4' : '#ffffff');
    }
    for (const a of later) text(...a);
    if (this.mark) {
      g.fillStyle = '#ff4d5e';
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(X(this.mark.x), Y(this.mark.z), 8, 0, 7);
      g.fill();
      g.stroke();
    }
    if (D.way) {
      const x = X(D.way.x), y = Y(D.way.z);
      g.lineWidth = 5;
      g.strokeStyle = '#0c3a20';
      g.beginPath();
      g.arc(x, y, ps * 0.72, 0, 7);
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = '#ffc61a';
      g.stroke();
    }
    arrow(g, X(D.me.x), Y(D.me.z), D.me.a, 11 + rel);
  }
}
export const mapBody = (dark: boolean) => `<div class="mapwrap"><canvas id="big" aria-label="Map of the city. Drag to move, pinch to zoom, tap a place to be guided there."></canvas>
    <div class="zoomer"><button class="rb" data-do="in" aria-label="Zoom in">+</button><button class="rb" data-do="out" aria-label="Zoom out">&minus;</button><button class="rb" data-do="here" aria-label="Where am I">◎</button></div></div>
  <div class="places"><div class="picked" hidden><b></b><small></small><button class="btn mini go" data-do="walk">Follow the arrow</button><button class="btn mini" data-do="ride">Order a ride</button></div>
  ${SPOTS.filter((s) => !s.night || dark).sort((a, b) => Number(MINOR.has(a.kind)) - Number(MINOR.has(b.kind))).map((s) => `<button data-do="spot" data-spot="${s.id}"><i style="background:${SPOT_COLORS[s.kind]}"></i>${s.name}</button>`).join('')}</div>`;
