/**
 * The game is always wider than it is tall. A phone held upright gets the whole page drawn
 * sideways, so it plays the same with rotation lock on; a tall desktop window gets a letterbox.
 */
export const view = { w: 1, h: 1, turned: false };
let top = 0;
export const phone = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/.test(navigator.userAgent);

export function fit() {
  const W = Math.max(1, innerWidth), H = Math.max(1, innerHeight), b = document.body;
  view.turned = phone && H > W;
  view.w = view.turned ? H : W;
  view.h = view.turned ? W : Math.min(H, Math.round(W * 0.72));
  top = view.turned ? 0 : Math.round((H - view.h) / 2);
  b.classList.toggle('turned', view.turned);
  b.style.width = `${view.w}px`;
  b.style.height = `${view.h}px`;
  // Rotating clockwise puts the game's left edge at the phone's top, so it reads right when the phone is tipped to the left.
  b.style.transform = view.turned ? `translateX(${W}px) rotate(90deg)` : top ? `translateY(${top}px)` : '';
}
/** Pointer position in game pixels, whichever way the page is drawn. */
export const point = (e: { clientX: number; clientY: number }) => (view.turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY - top });

/** Full screen and a real landscape lock where the browser allows it (Android). iPhones ignore this and play sideways. */
export async function goWide() {
  try {
    if (document.fullscreenEnabled && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    /* Not supported here. */
  }
}
