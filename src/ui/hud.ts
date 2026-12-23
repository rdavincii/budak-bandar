import type { Input } from '../core/input';
import { SPOTS } from '../world/layout';
import { arrow, baseMap, MS, mx, mz, pin } from './citymap';
import { icon } from './icons';
import type { Track } from '../world/track';

export type Pad = 'walk' | 'skate' | 'bike' | 'scoot' | 'kart' | 'photo' | 'ride' | 'act' | 'none';
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;

export const HUD_HTML = `
<div id="hud" hidden>
  <div id="look"></div>
  <div id="tags"></div>
  <div id="stick"><div id="base"><div id="knob"></div></div></div>
  <div class="tl">
    <button id="mini" aria-label="Open map"><canvas width="224" height="224"></canvas></button>
    <div class="info">
      <div class="sign" id="where"><b></b><span></span></div>
      <button id="task"><div><b></b><span></span></div><em>${icon('go')}</em></button>
    </div>
  </div>
  <div class="tr">
    <div id="rm" class="chip rm"><small>RM</small><b>0</b></div>
    <div id="energy" class="chip energy" role="img" aria-label="Energy">${icon('bolt')}<i><em></em></i></div>
    <button id="pause" class="rb" aria-label="Pause menu">${icon('pause')}</button>
  </div>
  <div id="panel" hidden></div>
  <div id="way" hidden>${icon('flag')}<span></span></div>
  <div id="combo" aria-live="off"><b></b><span></span></div>
  <div id="toasts" role="status"></div>
  <div id="layer"></div>
  <div id="count"></div>
  <div id="say" role="status" hidden><img alt="" /><div><b></b><p></p></div></div>
  <button id="use" hidden><span></span><kbd>E</kbd><i>${icon('chat')}</i></button>
  <div id="pad">
    <button class="rb pb a" data-a="jump"><span>${icon('jump')}</span></button>
    <button class="rb pb b" data-a="trick"><span>${icon('trick')}</span></button>
    <button class="rb pb c" data-a="mode"><span>${icon('skate')}</span></button>
    <button class="rb pb d" data-a="camera"><span>${icon('camera')}</span></button>
    <button class="rb pb e" data-a="rush" hidden><i></i><span>${icon('boost')}</span></button>
  </div>
  <div id="finder" hidden>
    <div class="frame"><i></i><i></i><i></i><i></i><b></b></div>
    <div class="shots">
      <button data-p="exit" class="rb" aria-label="Close camera">${icon('close')}</button>
      <button data-p="zoom" class="rb wide" aria-label="Zoom">1x</button>
      <button data-p="shoot" class="shutter" aria-label="Take photo"></button>
      <button data-p="selfie" class="rb" aria-label="Selfie">${icon('selfie')}</button>
    </div>
    <div class="flash"></div>
  </div>
  <div id="trip" hidden>
    <button id="skip" class="btn ghost">Skip ride</button>
    <button id="sights" class="btn" aria-pressed="false">${icon('eye')}<span>Enjoy the view</span></button>
  </div>
</div>`;

export class Hud {
  readonly root = $('#hud');
  private mini = $<HTMLCanvasElement>('#mini canvas');
  private map: HTMLCanvasElement;
  private g = this.mini.getContext('2d')!;
  private rm = $('#rm b');
  private en = $('#energy em');
  private enBox = $('#energy');
  private whereB = $('#where b');
  private whereS = $('#where span');
  private panelEl = $('#panel');
  private useEl = $<HTMLButtonElement>('#use');
  private wayEl = $('#way');
  private taskEl = $('#task');
  private sayEl = $('#say');
  private sayT = 0;
  private tagEls: HTMLElement[] = [];
  /** Runs when a speech card closes. */
  private said: (() => void) | null = null;
  private comboEl = $('#combo');
  private padEl = $('#pad');
  private toastEl = $('#toasts');
  private countEl = $('#count');
  private pad: Pad | '' = '';
  private busy = false;
  private shownRm = -1;
  private last: Record<string, string> = {};

  constructor(input: Input, track: Track) {
    this.map = baseMap(track);
    for (const b of this.padEl.querySelectorAll<HTMLElement>('[data-a]')) input.bind(b, b.dataset.a as never);
    input.bind(this.useEl, 'use');
    this.sayEl.addEventListener('click', () => this.hush());
    for (let i = 0; i < 5; i++) {
      const d = document.createElement('div');
      d.innerHTML = '<i></i><span></span><small></small>';
      d.hidden = true;
      $('#tags').append(d);
      this.tagEls.push(d);
    }
  }
  get base() {
    return this.map;
  }
  show(on: boolean) {
    this.root.hidden = !on;
  }
  private text(el: HTMLElement, k: string, v: string) {
    if (this.last[k] !== v) {
      this.last[k] = v;
      el.textContent = v;
    }
  }

  /** `busy` hides the buttons that do nothing during a timed activity. */
  setPad(p: Pad, busy = false) {
    if (p === this.pad && busy === this.busy) return;
    this.pad = p;
    this.busy = busy;
    delete this.last.rushT;
    this.root.dataset.pad = p;
    this.useEl.classList.remove('held');
    this.root.toggleAttribute('data-busy', busy || p === 'kart');
    const set = (sel: string, ic: string, label: string, on: boolean) => {
      const b = $<HTMLButtonElement>(sel, this.padEl);
      b.hidden = !on;
      b.setAttribute('aria-label', label);
      $('span', b).innerHTML = icon(ic) + `<small>${label}</small>`;
    };
    set('.a', p === 'kart' ? 'drift' : 'jump', p === 'kart' ? 'Drift' : p === 'skate' ? 'Ollie' : 'Jump', p !== 'photo' && p !== 'ride');
    set('.b', 'trick', 'Trick', p === 'skate');
    set('.c', p === 'kart' ? 'brake' : p === 'walk' ? 'skate' : 'walk', p === 'kart' ? 'Brake' : p === 'walk' ? 'Skate' : p === 'scoot' ? 'Park' : 'Get off', p !== 'photo' && p !== 'ride' && !busy);
    set('.e', 'boost', 'Boost', p === 'skate');
    set('.d', 'camera', 'Photo', !busy && (p === 'walk' || p === 'skate' || p === 'bike' || p === 'scoot'));
  }

  /** Skate boost button: `k` fills up while it recovers, `on` while it burns, and `wait` counts the seconds. */
  rush(k: number, on: boolean, wait: number) {
    const e = $<HTMLButtonElement>('.e', this.padEl);
    if (e.hidden) return;
    const ready = !on && wait <= 0;
    if (ready && this.last.rush && this.last.rush !== 'ready') {
      e.classList.remove('back');
      void e.offsetWidth;
      e.classList.add('back');
    }
    this.last.rush = ready ? 'ready' : on ? 'on' : 'wait';
    e.classList.toggle('on', on);
    e.classList.toggle('wait', !ready && !on);
    e.style.setProperty('--k', k.toFixed(3));
    this.text($('small', e), 'rushT', ready ? 'Boost' : on ? 'Go!' : `${Math.ceil(wait)}s`);
  }

  /** Buttons for an activity out in the city: up to two, plus the stick if it steers something. Null hands them back. */
  setAct(o: { a?: [string, string]; c?: [string, string]; stick?: boolean } | null) {
    if (!o) return void (this.pad = '');
    this.pad = 'act';
    this.busy = true;
    this.root.dataset.pad = 'act';
    this.root.toggleAttribute('data-busy', true);
    this.root.toggleAttribute('data-stick', !!o.stick);
    for (const [sel, b] of [['.a', o.a], ['.b', undefined], ['.c', o.c], ['.d', undefined], ['.e', undefined]] as const) {
      const e = $<HTMLButtonElement>(sel, this.padEl);
      e.hidden = !b;
      if (!b) continue;
      e.setAttribute('aria-label', b[1]);
      $('span', e).innerHTML = icon(b[0]) + `<small>${b[1]}</small>`;
    }
    this.use(null);
    this.way(null);
  }
  /** Buttons for a train ride: null hides them, otherwise whether the train is going slowly. */
  trip(slow: boolean | null) {
    $('#trip').hidden = slow === null;
    this.root.toggleAttribute('data-view', !!slow);
    const b = $<HTMLButtonElement>('#sights');
    b.setAttribute('aria-pressed', String(!!slow));
    b.innerHTML = icon(slow ? 'boost' : 'eye') + `<span>${slow ? 'Full speed' : 'Enjoy the view'}</span>`;
  }
  /** Something the activity draws over the city, such as note lanes. */
  act(el: HTMLElement | null) {
    const l = $('#layer');
    el ? l.replaceChildren(el) : l.replaceChildren();
  }

  stats(rm: number, energy: number, boost: boolean, place: string, clock: string) {
    if (rm !== this.shownRm) {
      const up = this.shownRm >= 0 && rm > this.shownRm;
      this.shownRm = rm;
      this.rm.textContent = rm.toFixed(2);
      if (up) {
        const p = this.rm.parentElement!;
        p.classList.remove('pop');
        void p.offsetWidth;
        p.classList.add('pop');
      }
    }
    const e = Math.round(energy) + '%';
    if (this.last.en !== e) {
      this.last.en = e;
      this.en.style.width = e;
    }
    this.enBox.classList.toggle('low', energy < 15);
    this.enBox.classList.toggle('boost', boost);
    this.text(this.whereB, 'pl', place);
    this.text(this.whereS, 'ck', clock);
  }
  /** The action button by the right thumb. It is only there while there is something to act on. */
  use(label: string | null, sign = 'chat') {
    this.useEl.hidden = !label;
    if (!label) return;
    this.text($('span', this.useEl), 'use', label);
    if (this.last.sign !== sign) {
      this.last.sign = sign;
      $('i', this.useEl).innerHTML = icon(sign);
    }
  }
  /** Mission card: `live` when the guide beam is on. */
  task(title: string, sub: string, live: boolean) {
    if (this.last.taskT !== title && this.last.taskT) {
      this.taskEl.classList.remove('pop');
      void this.taskEl.offsetWidth;
      this.taskEl.classList.add('pop');
    }
    this.text($('b', this.taskEl), 'taskT', title);
    this.text($('span', this.taskEl), 'taskS', sub);
    this.taskEl.classList.toggle('on', live);
  }
  /** Someone talks to the player. Tap the card, or wait, to close it. */
  say(img: string, name: string, line: string, then: (() => void) | null = null) {
    const f = this.said;
    this.said = then;
    f?.();
    $<HTMLImageElement>('img', this.sayEl).src = img;
    $('b', this.sayEl).textContent = name;
    $('p', this.sayEl).textContent = line;
    this.sayEl.hidden = true;
    void this.sayEl.offsetWidth;
    this.sayEl.hidden = false;
    clearTimeout(this.sayT);
    this.sayT = window.setTimeout(() => this.hush(), 3200 + line.length * 55);
  }
  hush() {
    clearTimeout(this.sayT);
    this.sayEl.hidden = true;
    const f = this.said;
    this.said = null;
    f?.();
  }
  /** Names floating over nearby places, in game pixels. */
  tags(list: { x: number; y: number; name: string; c: string; d: number }[]) {
    this.tagEls.forEach((e, i) => {
      const t = list[i];
      if (e.hidden !== !t) e.hidden = !t;
      if (!t) return;
      e.style.transform = `translate(${Math.round(t.x)}px, ${Math.round(t.y)}px) translate(-50%, -100%)`;
      e.style.opacity = t.d > 55 ? String(Math.max(0, (75 - t.d) / 20)) : '1';
      this.text(e.children[1] as HTMLElement, 'tn' + i, t.name);
      this.text(e.children[2] as HTMLElement, 'td' + i, `${Math.round(t.d)} m`);
      if (this.last['tc' + i] !== t.c) (e.children[0] as HTMLElement).style.background = this.last['tc' + i] = t.c;
    });
  }
  way(label: string | null) {
    this.wayEl.hidden = !label;
    if (label) this.text($('span', this.wayEl), 'way', label);
  }
  panel(html: string | null) {
    if (this.last.panel === (html ?? '')) return;
    this.last.panel = html ?? '';
    this.panelEl.hidden = !html;
    if (html) this.panelEl.innerHTML = html;
  }
  combo(line: string, sub: string, state: 'live' | 'bank' | 'fail' | 'off') {
    this.comboEl.className = state;
    if (state === 'off') return;
    $('b', this.comboEl).textContent = line;
    $('span', this.comboEl).textContent = sub;
  }
  count(s: string) {
    if (this.last.count === s) return;
    this.last.count = s;
    this.countEl.textContent = s;
    this.countEl.classList.remove('go');
    if (s) {
      void this.countEl.offsetWidth;
      this.countEl.classList.add('go');
    }
  }
  toast(title: string, body = '', kind: 'info' | 'good' | 'bad' = 'info', ms = 3400) {
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    const b = document.createElement('b');
    b.textContent = title;
    d.append(b);
    if (body) {
      const s = document.createElement('span');
      s.textContent = body;
      d.append(s);
    }
    while (this.toastEl.childElementCount > 1) this.toastEl.firstElementChild!.remove();
    this.toastEl.append(d);
    setTimeout(() => d.classList.add('out'), ms);
    setTimeout(() => d.remove(), ms + 300);
  }

  /** Rotating minimap: camera direction is always up. */
  drawMini(x: number, z: number, heading: number, yaw: number, way: { x: number; z: number } | null, dots: { x: number; z: number; c: string }[], span: number) {
    const g = this.g, S = 224, k = S / (span * 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#26365c';
    g.fillRect(0, 0, S, S);
    const rot = Math.PI + yaw, c = Math.cos(rot), s = Math.sin(rot);
    g.translate(S / 2, S / 2);
    g.rotate(rot);
    g.scale(k / MS, k / MS);
    g.drawImage(this.map, -mx(x), -mz(z));
    g.setTransform(1, 0, 0, 1, 0, 0);
    const pt = (wx: number, wz: number): [number, number, boolean] => {
      const dx = (wx - x) * k, dz = (wz - z) * k;
      let px = dx * c - dz * s, py = dx * s + dz * c;
      const m = Math.hypot(px, py), L = S / 2 - 18, out = m > L;
      if (out) (px *= L / m), (py *= L / m);
      return [S / 2 + px, S / 2 + py, out];
    };
    for (const q of SPOTS) {
      const [px, py, out] = pt(q.x, q.z);
      if (!out) g.drawImage(pin(q.kind, 40), px - 20, py - 20);
    }
    for (const d of dots) {
      const [px, py] = pt(d.x, d.z);
      g.fillStyle = d.c;
      g.strokeStyle = '#14181f';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(px, py, 7, 0, 7);
      g.fill();
      g.stroke();
    }
    if (way) {
      const [px, py] = pt(way.x, way.z);
      g.fillStyle = '#ffc61a';
      g.strokeStyle = '#14181f';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(px, py, 10, 0, 7);
      g.fill();
      g.stroke();
    }
    arrow(g, S / 2, S / 2, heading - yaw + Math.PI, 15);
  }
}
