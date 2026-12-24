/** Thumbs, mouse and keys, all turned into the same few wishes. */
import { point } from '../core/screen';
import { clamp } from '../core/util';
export type Btn = 'lompat' | 'pecut' | 'guna';
const KEYS: Record<string, Btn> = { Space: 'lompat', ShiftLeft: 'pecut', ShiftRight: 'pecut', KeyE: 'guna', Enter: 'guna', KeyF: 'guna' };
export class Pad {
  x = 0; y = 0; lookX = 0; lookY = 0;
  held = new Set<Btn>();
  private hit = new Set<Btn>();
  private keys = new Set<string>();
  private stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private look = { id: -1, x: 0, y: 0 };
  /** Runs inside every touch, so sound and full screen are allowed to start. */
  onTouch: () => void = () => {};
  constructor(zone: HTMLElement, private base: HTMLElement, private knob: HTMLElement, surface: HTMLElement) {
    addEventListener('keydown', (e) => { this.onTouch(); const b = KEYS[e.code]; if (b && !e.repeat) (this.held.add(b), this.hit.add(b)); this.keys.add(e.code); if (/Space|Arrow/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const b = KEYS[e.code]; if (b) this.held.delete(b); });
    for (const n of ['blur', 'pagehide'] as const) addEventListener(n, () => this.reset());
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    addEventListener('pointerdown', () => this.onTouch(), { capture: true });
    zone.addEventListener('pointerdown', (e) => { if (this.stick.id >= 0) return; zone.setPointerCapture(e.pointerId); const q = point(e); this.stick = { id: e.pointerId, ox: q.x, oy: q.y, x: 0, y: 0 }; this.paint(); e.preventDefault(); });
    zone.addEventListener('pointermove', (e) => {
      const s = this.stick, q = point(e), R = 50;
      if (e.pointerId !== s.id) return;
      let dx = q.x - s.ox, dy = q.y - s.oy;
      const l = Math.hypot(dx, dy);
      if (l > R * 1.3) { const k = 1 - (R * 1.3) / l; s.ox += dx * k; s.oy += dy * k; dx = q.x - s.ox; dy = q.y - s.oy; }
      const m = Math.max(1, Math.hypot(dx, dy) / R);
      s.x = dx / R / m; s.y = dy / R / m;
      this.paint();
    });
    const off = (e: PointerEvent) => { if (e.pointerId === this.stick.id) (this.stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }), this.paint(); };
    surface.addEventListener('pointerdown', (e) => { if (this.look.id < 0) (surface.setPointerCapture(e.pointerId), (this.look = { id: e.pointerId, ...point(e) })); });
    surface.addEventListener('pointermove', (e) => { if (e.pointerId !== this.look.id) return; const q = point(e); this.lookX += q.x - this.look.x; this.lookY += q.y - this.look.y; this.look.x = q.x; this.look.y = q.y; });
    const end = (e: PointerEvent) => { if (e.pointerId === this.look.id) this.look.id = -1; };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) (zone.addEventListener(n, off), surface.addEventListener(n, end));
  }
  bind(el: HTMLElement, b: Btn) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); el.classList.add('held'); this.held.add(b); this.hit.add(b); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, () => { el.classList.remove('held'); this.held.delete(b); });
  }
  private paint() {
    const s = this.stick, z = this.base.parentElement!;
    this.base.style.left = s.id >= 0 ? `${s.ox - z.offsetLeft}px` : '';
    this.base.style.top = s.id >= 0 ? `${s.oy - z.offsetTop}px` : '';
    this.base.classList.toggle('on', s.id >= 0);
    this.knob.style.transform = `translate(${s.x * 38}px, ${s.y * 38}px)`;
  }
  poll() {
    const k = (...c: string[]) => (c.some((n) => this.keys.has(n)) ? 1 : 0);
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; }
    else { x = this.stick.x; y = -this.stick.y; const l = Math.hypot(x, y); if (l < 0.14) x = y = 0; else { const m = clamp((l - 0.14) / 0.72, 0, 1) / l; x *= m; y *= m; } }
    this.x = x; this.y = y;
  }
  take(b: Btn) { return this.hit.delete(b); }
  flush() { this.hit.clear(); this.lookX = this.lookY = 0; }
  reset() { this.keys.clear(); this.held.clear(); this.hit.clear(); this.stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }; this.look.id = -1; this.paint(); }
}
