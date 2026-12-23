import type { Flick } from '../play/player';
import { point } from './screen';
import { clamp } from './util';

/** Eight ways to drag, starting at up and going clockwise. */
const WAYS: Flick[] = ['up', 'ur', 'right', 'dr', 'down', 'dl', 'left', 'ul'];
export const wayOf = (dx: number, dy: number): Flick => WAYS[(Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) + 8) % 8];
const DRAG = 24, TAP = 210;
export type Action = 'jump' | 'trick' | 'use' | 'mode' | 'camera' | 'map' | 'pause' | 'brake' | 'shutter' | 'rush' | 'phone';
const KEYS: Record<string, Action> = { Space: 'jump', KeyF: 'trick', KeyE: 'use', KeyQ: 'mode', KeyC: 'camera', KeyM: 'map', Escape: 'pause', KeyP: 'pause', Enter: 'shutter', KeyR: 'rush', KeyT: 'phone' };

/** One intent layer shared by touch, mouse and keyboard. */
export class Input {
  x = 0;
  y = 0;
  lookX = 0;
  lookY = 0;
  touch = matchMedia('(pointer: coarse)').matches;
  private keys = new Set<string>();
  private down = new Set<Action>();
  private hit = new Set<Action>();
  private stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private look = { id: -1, x: 0, y: 0 };
  /** The trick button: where the thumb went down, and what it has asked for. */
  private tr = { id: -1, x: 0, y: 0, at: 0, done: false };
  flick: Flick | null = null;
  /** Shows the wheel of tricks: direction in reach, or null when it closes. */
  onWheel: (way: Flick | 'open' | null) => void = () => {};
  /** Runs inside the first user gesture so audio can unlock. */
  onGesture: () => void = () => {};
  enabled = true;

  constructor(private zone: HTMLElement, private base: HTMLElement, private knob: HTMLElement, surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      this.onGesture();
      const a = KEYS[e.code];
      if (a && !e.repeat) {
        this.press(a);
        // With the keyboard the arrows choose the trick, exactly like a drag.
        if (a === 'trick') {
          this.tr = { id: -2, x: 0, y: 0, at: performance.now(), done: false };
          const k = this.arrows();
          if (k.x || k.y) this.fire(wayOf(k.x, k.y));
        }
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.enabled) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const a = KEYS[e.code];
      if (a) this.release(a);
      if (a === 'trick' && this.tr.id === -2) this.lift();
    });
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => this.reset());
    addEventListener('contextmenu', (e) => e.preventDefault());
    // iOS Safari still pinch-zooms without this.
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    addEventListener('pointerdown', () => this.onGesture(), { capture: true });

    zone.addEventListener('pointerdown', (e) => {
      if (this.stick.id >= 0) return;
      if (e.pointerType === 'touch') this.touch = true;
      zone.setPointerCapture(e.pointerId);
      const q = point(e);
      Object.assign(this.stick, { id: e.pointerId, ox: q.x, oy: q.y, x: 0, y: 0 });
      base.classList.add('on');
      this.paint();
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stick.id) return;
      const R = 52, s = this.stick, q = point(e);
      let dx = q.x - s.ox, dy = q.y - s.oy;
      const l = Math.hypot(dx, dy);
      // The base follows a thumb that slides past the rim.
      if (l > R * 1.35) {
        s.ox += dx * (1 - (R * 1.35) / l);
        s.oy += dy * (1 - (R * 1.35) / l);
        dx = q.x - s.ox;
        dy = q.y - s.oy;
      }
      const m = Math.max(1, Math.hypot(dx, dy) / R);
      s.x = dx / R / m;
      s.y = dy / R / m;
      this.paint();
    });
    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== this.stick.id) return;
      Object.assign(this.stick, { id: -1, x: 0, y: 0 });
      base.classList.remove('on');
      this.paint();
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(n, endStick);

    surface.addEventListener('pointerdown', (e) => {
      if (this.look.id >= 0) return;
      surface.setPointerCapture(e.pointerId);
      Object.assign(this.look, { id: e.pointerId, ...point(e) });
    });
    surface.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.look.id) return;
      const q = point(e);
      this.lookX += q.x - this.look.x;
      this.lookY += q.y - this.look.y;
      Object.assign(this.look, q);
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId === this.look.id) this.look.id = -1;
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) surface.addEventListener(n, endLook);
  }

  private paint() {
    const s = this.stick, on = s.id >= 0;
    if (on) {
      this.base.style.left = `${s.ox - this.zone.offsetLeft}px`;
      this.base.style.top = `${s.oy - this.zone.offsetTop}px`;
    } else {
      this.base.style.left = '';
      this.base.style.top = '';
    }
    this.knob.style.transform = `translate(${s.x * 40}px, ${s.y * 40}px)`;
    this.base.classList.toggle('run', Math.hypot(s.x, s.y) > 0.86);
  }

  bind(el: HTMLElement, a: Action) {
    const up = () => {
      el.classList.remove('held');
      this.release(a);
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.touch = true;
      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      el.classList.add('held');
      this.press(a);
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, up);
  }
  /** Drag to throw a trick, tap to grab, hold still for a manual. */
  bindTrick(el: HTMLElement) {
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.touch = true;
      e.preventDefault();
      e.stopPropagation();
      if (this.tr.id >= 0) return;
      el.setPointerCapture(e.pointerId);
      el.classList.add('held');
      this.tr = { id: e.pointerId, ...point(e), at: performance.now(), done: false };
      this.press('trick');
      this.onWheel('open');
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.tr.id) return;
      const q = point(e), dx = q.x - this.tr.x, dy = this.tr.y - q.y, d = Math.hypot(dx, dy);
      if (this.tr.done) {
        // Slide back to the middle and the next trick is ready, without lifting the thumb.
        if (d < DRAG * 0.55) (this.tr.done = false), (this.tr.at = 0), this.onWheel('open');
      } else if (d > DRAG) this.fire(wayOf(dx, dy));
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== this.tr.id) return;
      el.classList.remove('held');
      this.release('trick');
      this.lift();
      this.onWheel(null);
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, up);
  }
  private fire(w: Flick) {
    this.tr.done = true;
    this.flick = w;
    this.onWheel(w);
  }
  private lift() {
    if (!this.tr.done && this.tr.at && performance.now() - this.tr.at < TAP) this.flick = 'tap';
    this.tr.id = -1;
    this.tr.done = false;
  }
  /** Held still long enough to mean a manual. */
  get pinned() {
    return this.down.has('trick') && !this.tr.done && this.tr.at > 0 && performance.now() - this.tr.at >= TAP;
  }
  takeFlick() {
    const f = this.flick;
    this.flick = null;
    return f;
  }
  press(a: Action) {
    this.down.add(a);
    this.hit.add(a);
  }
  release(a: Action) {
    this.down.delete(a);
  }
  held(a: Action) {
    return this.down.has(a);
  }
  /** True once per press. */
  take(a: Action) {
    return this.hit.delete(a);
  }

  private arrows() {
    const k = (...c: string[]) => (c.some((n) => this.keys.has(n)) ? 1 : 0);
    return { x: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y: k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') };
  }
  poll() {
    let { x, y } = this.arrows();
    if (x || y) {
      const l = Math.hypot(x, y), m = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 0.55 : 1;
      x = (x / l) * m;
      y = (y / l) * m;
    } else {
      x = this.stick.x;
      y = -this.stick.y;
      const l = Math.hypot(x, y), dead = 0.12;
      if (l < dead) x = y = 0;
      else {
        const m = clamp((l - dead) / (1 - dead), 0, 1) / l;
        x *= m;
        y *= m;
      }
    }
    this.x = x;
    this.y = y;
  }
  /** Clear one-frame state after the game has read it. */
  flush() {
    this.hit.clear();
    this.lookX = this.lookY = 0;
  }
  reset() {
    this.keys.clear();
    this.down.clear();
    this.hit.clear();
    Object.assign(this.stick, { id: -1, x: 0, y: 0 });
    this.look.id = -1;
    this.tr.id = -1;
    this.flick = null;
    this.onWheel(null);
    this.base.classList.remove('on', 'run');
    this.paint();
  }
}
