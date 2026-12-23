/**
 * The game is always wider than it is tall, and it stays put when the phone is turned. Where the
 * browser can lock the screen (Android, full screen) it does. Everywhere else a phone held upright
 * gets the page drawn sideways, on the same side as before, so the picture never moves on the glass.
 */
export const view = { w: 1, h: 1, turned: false };
let top = 0, dir: 0 | 1 | -1 = 0;
/** The way the phone was turned when it was last held wide, in degrees anticlockwise from upright. */
let wide: number | null = null;
export const phone = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/.test(navigator.userAgent);
const angle = () => ((screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0) + 360) % 360;

/** Lays the page out for the current window. True when the picture now sits differently. */
export function fit() {
  const W = Math.max(1, innerWidth), H = Math.max(1, innerHeight), b = document.body, was = dir;
  if (W >= H) (dir = 0), (wide = angle());
  else if (phone) dir = wide !== null && (wide - angle() + 360) % 360 === 270 ? -1 : 1;
  else dir = 0;
  view.turned = dir !== 0;
  view.w = dir ? H : W;
  view.h = dir ? W : Math.min(H, Math.round(W * 0.72));
  top = dir ? 0 : Math.round((H - view.h) / 2);
  b.classList.toggle('turned', dir !== 0);
  b.classList.toggle('flip', dir < 0);
  b.style.width = `${view.w}px`;
  b.style.height = `${view.h}px`;
  // Clockwise puts the game's left edge at the phone's top; anticlockwise puts it at the bottom.
  b.style.transform = dir > 0 ? `translateX(${W}px) rotate(90deg)` : dir < 0 ? `translateY(${H}px) rotate(-90deg)` : top ? `translateY(${top}px)` : '';
  return dir !== was;
}
/** Pointer position in game pixels, whichever way the page is drawn. */
export const point = (e: { clientX: number; clientY: number }) => (dir > 0 ? { x: e.clientY, y: innerWidth - e.clientX } : dir < 0 ? { x: innerHeight - e.clientY, y: e.clientX } : { x: e.clientX, y: e.clientY - top });

/** Full screen and a real landscape lock where the browser allows it (Android). iPhones ignore this and play sideways. */
export async function goWide() {
  try {
    if (document.fullscreenEnabled && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    /* Not supported here. */
  }
}
/**
 * Keeps the lock on for the rest of the session. Leaving full screen drops it, and browsers only give
 * it back on a tap, so the next tap after the phone is turned upright asks again.
 */
export function holdWide() {
  if (!phone) return;
  void goWide();
  addEventListener('pointerup', () => dir && document.fullscreenEnabled && !document.fullscreenElement && void goWide(), { capture: true });
  // Back in full screen by any other route: lock again.
  document.addEventListener('fullscreenchange', () => document.fullscreenElement && void goWide());
}
