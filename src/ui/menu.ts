import type { SaveData } from '../core/save';
import { owns } from '../core/save';
import { BONUS, jobsOf } from '../play/daily';
import { fmtTime } from '../core/util';
import { ACTIVITIES, GOALS, JAM_TARGET, MEDAL_KEYS, MEDALS, RUN_TARGET } from '../play/goals';
import { CATALOG, Food, Slot, SLOT_NAMES } from '../play/items';
import { LANDMARKS, SPOTS, STATIONS } from '../world/layout';
import { SPOT_COLORS } from '../world/world';
import { icon } from './icons';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const rm = (n: number) => `RM ${n.toFixed(2)}`;
export const medal = (n: number) => (n ? `<i class="medal m${n}" title="${MEDALS[n]}"></i>` : '<i class="medal m0"></i>');

type Click = (d: DOMStringMap, el: HTMLElement) => void;

/** Modal layer. One screen at a time, dismissed by its close button or Escape. */
export class Menu {
  readonly el: HTMLElement;
  private onClick: Click = () => {};
  private onClose: (() => void) | null = null;
  constructor(parent: HTMLElement, private sfx: (n: 'ui' | 'back') => void) {
    this.el = document.createElement('div');
    this.el.id = 'menu';
    this.el.hidden = true;
    parent.append(this.el);
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]');
      if (!b || (b as HTMLButtonElement).disabled) return;
      if (b.dataset.do === 'close') {
        this.sfx('back');
        return this.dismiss();
      }
      this.sfx('ui');
      this.onClick(b.dataset, b);
    });
  }
  get open() {
    return !this.el.hidden;
  }
  show(o: { title: string; tint: string; body: string; foot?: string; cls?: string; closable?: boolean; onClick?: Click; onClose?: () => void }) {
    this.onClick = o.onClick ?? (() => {});
    this.onClose = o.onClose ?? null;
    const top = this.el.querySelector('.body')?.scrollTop ?? 0, same = this.el.dataset.title === o.title && !this.el.hidden;
    this.el.dataset.title = o.title;
    this.el.innerHTML = `<section class="board ${o.cls ?? ''}" role="dialog" aria-modal="true" aria-label="${esc(o.title)}" style="--tint:${o.tint}">
      <header><h2>${esc(o.title)}</h2>${o.closable === false ? '' : `<button class="rb" data-do="close" aria-label="Close">${icon('close')}</button>`}</header>
      <div class="body">${o.body}</div>${o.foot ? `<footer>${o.foot}</footer>` : ''}</section>`;
    this.el.hidden = false;
    if (same) this.el.querySelector('.body')!.scrollTop = top;
    else this.el.querySelector<HTMLElement>('footer .go, .body .go')?.focus({ preventScroll: true });
  }
  dismiss() {
    if (this.el.hidden) return;
    const f = this.onClose;
    this.hide();
    f?.();
  }
  hide() {
    this.el.hidden = true;
    this.el.innerHTML = '';
    this.onClose = null;
  }
}

/* ---------------------------------------------------------------- Screen markup */
export const pauseBody = (s: SaveData, activity: string | null) => {
  const jobs = jobsOf(s), won = MEDAL_KEYS.filter((k) => s.medals[k]).length;
  return `<div class="me"><span class="chip">${icon('wallet')}${rm(s.rm)}</span><span class="chip">${icon('flag')}Mission ${Math.min(GOALS.length, s.done.length + 1)} of ${GOALS.length}</span><span class="chip">${icon('sun')}Day ${s.day.streak} streak</span>${document.fullscreenEnabled ? `<button class="chip" data-do="full">${icon('full')}Full screen</button>` : ''}</div>
  <div class="tiles">
    <button data-do="map">${icon('map')}<b>City map</b></button>
    <button data-do="acts">${icon('trophy')}<b>Activities</b><small>${won} of ${MEDAL_KEYS.length} medals</small></button>
    <button data-do="goals">${icon('flag')}<b>Missions</b><small>${s.done.length} of ${GOALS.length}</small></button>
    <button data-do="jobs">${icon('list')}<b>Today's jobs</b><small>${s.day.paid.length} of ${jobs.length}</small></button>
    <button data-do="album">${icon('album')}<b>Photo album</b><small>${Object.keys(s.photos).length} of ${LANDMARKS.length}</small></button>
    <button data-do="wear">${icon('shirt')}<b>Wardrobe</b></button>
    <button data-do="settings">${icon('gear')}<b>Settings</b></button>
    <button data-do="help">${icon('help')}<b>How to play</b></button>
    ${activity ? `<button class="warn" data-do="quit">${icon('close')}<b>Leave</b><small>${esc(activity)}</small></button>` : ''}
  </div>`;
};

export const goalsBody = (s: SaveData) => {
  const now = GOALS.find((g) => !s.done.includes(g.id));
  return `<ul class="goals">${GOALS.map((g, n) => {
    const ok = s.done.includes(g.id), c = g.count?.(s);
    return `<li class="${ok ? 'ok' : g === now ? 'now' : ''}"><i>${ok ? icon('check') : n + 1}</i><div><b>${g.title}</b><span>${ok ? 'Done' : g.hint}${c && !ok ? ` <em>${c[0]} of ${c[1]}</em>` : ''}</span></div>
  <strong>${rm(g.rm)}</strong>${!ok && (g.spot || g.photo) ? `<button class="btn mini" data-do="go" data-id="${g.id}">Guide me</button>` : ''}</li>`;
  }).join('')}</ul>`;
};
export const actsBody = (s: SaveData) => `<ul class="goals acts">${ACTIVITIES.map((a) => `<li><i>${icon(a.icon)}</i><div><b>${a.name}</b><span>${a.about}</span></div><span class="won">${a.keys.map((k) => medal(s.medals[k] ?? 0)).join('')}</span><button class="btn mini" data-do="go" data-id="${a.spot}">Guide me</button></li>`).join('')}</ul>`;
const jobList = (s: SaveData) => `<ul class="goals">${jobsOf(s).map((j) => {
  const n = s.day.n[j.id] ?? 0, ok = s.day.paid.includes(j.id);
  return `<li class="${ok ? 'ok' : ''}"><i>${ok ? icon('check') : icon('list')}</i><div><b>${j.title}</b><span class="track"><i style="width:${Math.round((n / j.n) * 100)}%"></i></span></div><span>${Math.floor(n).toLocaleString()} of ${j.n.toLocaleString()}${j.unit ?? ''}</span><strong>${rm(j.rm)}</strong></li>`;
}).join('')}</ul>`;
export const jobsBody = (s: SaveData) => `<p>Three new jobs every day. The money goes straight to your wallet.</p>${jobList(s)}`;
export const dailyBody = (s: SaveData) => `<div class="week">${BONUS.map((n, i) => `<div class="${i + 1 < s.day.streak ? 'got' : i + 1 === s.day.streak ? 'now' : ''}">Day ${i + 1}<b>RM ${n}</b></div>`).join('')}</div>${jobList(s)}`;

export const albumBody = (s: SaveData) => `<div class="album">${LANDMARKS.map((l) => {
  const p = s.photos[l.id];
  return `<button class="print ${p ? '' : 'no'}" data-do="${p ? 'view' : 'find'}" data-id="${l.id}">${p ? `<img src="${p}" alt="${esc(l.name)}" />` : `<span class="hole">${icon('camera')}</span>`}<b>${esc(l.name)}</b><small>${p ? '' : 'Guide me there'}</small></button>`;
}).join('')}</div>`;
export const viewBody = (s: SaveData, id: string) => {
  const l = LANDMARKS.find((q) => q.id === id)!;
  return `<figure class="big"><img src="${s.photos[id]}" alt="${esc(l.name)}" /><figcaption>${esc(l.fact)}</figcaption></figure>`;
};

export const foodBody = (menu: Food[], s: SaveData) => `<ul class="menu">${menu.map((f, i) => `
  <li><div><b>${f.name}</b><span>${f.desc}</span><em>${icon('bolt')}+${f.energy}${f.boost ? ` and speed boost` : ''}</em></div>
  <button class="btn" data-do="eat" data-i="${i}" ${s.rm < f.price ? 'disabled' : ''}>${rm(f.price)}</button></li>`).join('')}</ul>`;

const swatch = (it: { id: string; main?: number; col?: number; alt?: number; style?: string }, img = '') => {
  if (img) return `<i class="swatch" style="background:center/cover url(${img})"></i>`;
  const a = hex(it.main ?? it.col ?? 0x59636b), b = hex(it.alt ?? it.main ?? it.col ?? 0x59636b);
  const bg = it.id === 'none' ? 'repeating-linear-gradient(45deg,#59636b 0 3px,transparent 3px 8px)' : it.style === 'stripes' ? `repeating-linear-gradient(90deg,${a} 0 9px,${b} 9px 15px)` : it.style === 'batik' ? `radial-gradient(${b} 24%,transparent 27%) 0 0/12px 12px,${a}` : `linear-gradient(135deg,${a} 62%,${b} 62%)`;
  return `<i class="swatch" style="background:${bg}"></i>`;
};
export const wearBody = (s: SaveData, slot: Slot, shop: boolean, own = '') => `
  <nav class="tabs">${(Object.keys(CATALOG) as Slot[]).map((k) => `<button data-do="tab" data-slot="${k}" aria-pressed="${k === slot}">${SLOT_NAMES[k]}</button>`).join('')}</nav>
  <div class="racks">${CATALOG[slot].map((it) => {
    const has = owns(s, slot, it.id), on = s.wear[slot] === it.id;
    if (!has && 'made' in it) return `<div class="item lock">${swatch(it)}<b>${it.name}</b><small>${icon('brush')}Paint it at Pasar Seni</small></div>`;
    if (!has && !shop) return `<div class="item lock">${swatch(it)}<b>${it.name}</b><small>${icon('lock')}At Kedai Bundle</small></div>`;
    return `<button class="item ${on ? 'on' : ''}" data-do="${has ? 'put' : 'buy'}" data-id="${it.id}" ${!has && s.rm < it.price ? 'disabled' : ''}>${swatch(it, 'made' in it ? own : '')}<b>${it.name}</b><small>${on ? 'Wearing' : has ? 'Put on' : rm(it.price)}</small></button>`;
  }).join('')}</div>`;

export const railBody = (from: string, s: SaveData) => `<ol class="line">${STATIONS.map((t) => `<li class="${t.id === from ? 'here' : ''}">
  <button data-do="ride" data-id="${t.id}" ${t.id === from || s.rm < 1.5 ? 'disabled' : ''}><i></i><b>${t.name}</b><small>${t.id === from ? 'You are here' : ''}</small></button></li>`).join('')}</ol>`;

export const runBody = (s: SaveData) => `<p>One lap of the closed roads, about a kilometre. The clock jumps to Sunday 7 am and every car clears off.</p>
  <div class="tiles three">${(['walk', 'skate', 'bike'] as const).map((m) => `<button data-do="run" data-m="${m}">${icon(m === 'walk' ? 'walk' : m === 'skate' ? 'skate' : 'drift')}<b>${{ walk: 'Run', skate: 'Skate', bike: 'Cycle' }[m]}</b><small>Gold: ${fmtTime(RUN_TARGET[m][2])}</small>${medal(s.medals['run-' + m] ?? 0)}</button>`).join('')}</div>`;

export const jamBody = (s: SaveData) => `<p>Sixty seconds. Chain flips and grinds before you roll away and the whole combo multiplies.</p>
  <dl class="tricks"><dt>Tap Trick</dt><dd>Kickflip</dd><dt>Hold left</dt><dd>Pop Shove-it</dd><dt>Hold right</dt><dd>Heelflip</dd><dt>Hold back</dt><dd>360 Flip</dd><dt>Land on a rail</dt><dd>Grind</dd></dl>
  <p class="targets">${medal(1)} ${JAM_TARGET[0].toLocaleString()} ${medal(2)} ${JAM_TARGET[1].toLocaleString()} ${medal(3)} ${JAM_TARGET[2].toLocaleString()}</p>
  ${s.best.jam ? `<p>Your best: <b>${s.best.jam.toLocaleString()}</b></p>` : ''}`;
export const kartBody = (s: SaveData) => `<p>Three laps against five rivals. The kart accelerates by itself: steer, brake for hairpins, and hold Drift through a corner to charge a boost.</p>
  <p class="targets">${medal(3)} 1st, RM 40 ${medal(2)} 2nd, RM 25 ${medal(1)} 3rd, RM 15</p>
  ${s.best.lap ? `<p>Your best lap: <b>${fmtTime(s.best.lap)}</b></p>` : ''}`;

export const settingsBody = (s: SaveData) => {
  const seg = (k: string, v: string, opts: [string, string][]) => `<div class="seg">${opts.map(([id, n]) => `<button data-do="set" data-k="${k}" data-v="${id}" aria-pressed="${id === v}">${n}</button>`).join('')}</div>`;
  return `<div class="rows">
    <div><b>Music</b>${seg('music', String(s.music), [['true', 'On'], ['false', 'Off']])}</div>
    <div><b>Sound effects</b>${seg('sfx', String(s.sfx), [['true', 'On'], ['false', 'Off']])}</div>
    <div><b>Graphics</b>${seg('quality', s.quality, [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</div>
    <div><b>Camera speed</b>${seg('look', String(s.look), [['0.6', 'Slow'], ['1', 'Normal'], ['1.6', 'Fast']])}</div>
    <div><b>Progress</b><button class="btn mini danger" data-do="wipe">Erase my progress</button></div></div>`;
};

export const helpBody = (touch: boolean) => `<ul class="help">
  <li><i>${icon('walk')}</i><div><b>${touch ? 'Left thumb to move' : 'WASD or arrows'}</b><span>${touch ? 'Drag anywhere on the left. Push further to run.' : 'Hold Shift to walk slowly.'}</span></div></li>
  <li><i>${icon('selfie')}</i><div><b>${touch ? 'Right thumb to look' : 'Drag to look'}</b><span>${touch ? 'Drag any empty space on the right.' : 'Any empty space, with the mouse.'}</span></div></li>
  <li><i>${icon('skate')}</i><div><b>Skate${touch ? '' : ' (Q)'}</b><span>On or off your board, anywhere.${touch ? '' : ' Space to ollie, F for tricks.'}</span></div></li>
  <li><i>${icon('boost')}</i><div><b>Boost${touch ? '' : ' (R)'}</b><span>A burst of speed on your board. Ready again after 6 seconds.</span></div></li>
  <li><i>${icon('scoot')}</i><div><b>e-Skuter</b><span>Rent one at a purple stand. Park it anywhere and come back to it.</span></div></li>
  <li><i>${icon('camera')}</i><div><b>Photo${touch ? '' : ' (C)'}</b><span>Landmarks pay RM 10 the first time.</span></div></li>
  <li><i>${icon('flag')}</i><div><b>Mission card</b><span>Tap it for a yellow beam to follow.</span></div></li>
  <li><i>${icon('chat')}</i><div><b>Yellow button${touch ? '' : ' (E)'}</b><span>Shows up${touch ? ' by your right thumb' : ''} when you can eat, shop, play, ride or say hi.</span></div></li></ul>`;

export const placesBody = () => `<div class="mapwrap"><canvas id="big" aria-label="Map of the city"></canvas></div>
  <div class="places">${SPOTS.map((s) => `<button data-do="go" data-spot="${s.id}"><i style="background:${SPOT_COLORS[s.kind]}"></i>${esc(s.name)}</button>`).join('')}</div>`;
export { esc, rm };
