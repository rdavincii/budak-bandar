/** Everything flat: clock, slippers, speech bubbles, sound words and the family chat at the end. */
import * as THREE from 'three';
import { view } from '../core/screen';
import { clamp } from '../core/util';
import './maghrib.css';
const SLIP = '<svg viewBox="0 0 28 40"><path d="M14 2C22 2 25 9 23.5 17c-1 5-1.5 8-1.3 13 .2 5-3 8-8.200 8S5.500 35 5.800 30c.2-5-.3-8-1.300-13C3 9 6 2 14 2Z" class="a" stroke="#24142e" stroke-width="2.600"/><path d="M14 8c-1 5-4 8-8 9.500M14 8c1 5 4 8 8 9.500M14 5v4" fill="none" stroke="#fff7e4" stroke-width="3.200" stroke-linecap="round"/></svg>';
export const LEVELS = ['ANAK BAIK', 'ADA YANG BERBISIK', 'GROUP KELUARGA BISING', 'SATU KAMPUNG CARI', 'ABAH DAH KELUAR', 'MAK DAH KELUAR!'];
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export interface Msg { who: string; text: string; photo?: HTMLCanvasElement; me?: boolean; voice?: string }
export interface Result { rank: string; line: string; points: number; time: string; caught: boolean; msgs: Msg[]; deeds: string[] }
interface Pin { el: HTMLElement; at: THREE.Vector3; until: number; up: number; key: object | null; born: number; sfx: boolean }

export class Ui {
  readonly root = el('ui');
  private pins: Pin[] = [];
  private p = new THREE.Vector3();
  private slips: Element[] = [];
  private level = -1;
  private sayT = 0;
  private card: HTMLCanvasElement | null = null;
  constructor() {
    this.root.innerHTML = `<div id="look"></div><div id="zone" class="play"><div id="base"><div id="knob"></div></div></div>
      <svg id="way" class="play" viewBox="0 0 44 44"><path d="M22 3 40 36 22 28 4 36Z" fill="#ffc93c" stroke="#24142e" stroke-width="4" stroke-linejoin="round"/></svg><div id="pins"></div><div id="warn">!!</div>
      <div id="clock" class="cut play"><b>5:45</b><small>petang</small><i></i></div><div id="goal" class="cut play"></div>
      <div id="heat" class="play"><div class="row">${SLIP.repeat(5)}</div><span></span></div>
      <div id="purse" class="play"><div id="money" class="cut"></div><div id="points" class="cut"></div></div>
      <button id="pause" class="cut play" aria-label="Berhenti sekejap">II</button><div id="chat" class="play"></div><div id="say" class="cut play" role="status"></div>
      <div id="btns" class="play"><button id="use"><span></span></button><button id="dash">PECUT</button><button id="jump">LOMPAT</button></div>
      <section id="cover" class="page fill"><h1><span>BALIK</span><span>SEBELUM</span><span>MAGHRIB</span></h1><p>Beli santan. Jangan buat hal. Kalau makcik nampak, Mak pun tahu.</p><button class="go cut">JOM KELUAR</button><div id="credit">Peta jalan © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · Orang dan rumah semuanya rekaan</div></section>
      <section id="stop" class="page fill"><div class="cut"><h2>REHAT SEKEJAP</h2><p>Kiri: jalan · Kanan: pusing pandangan<br>PECUT lari laju · LOMPAT elak selipar</p><button class="go cut" id="back">SAMBUNG</button><button class="soft cut" id="quiet">BUNYI: ADA</button><button class="soft cut" id="again">MULA SEMULA</button></div></section>
      <section id="end" class="page fill"><canvas width="1080" height="1350"></canvas><div class="side"><h2></h2><p></p><div class="btns"><button class="go cut" id="retry">MAIN LAGI</button><button class="soft cut" id="share">KONGSI</button></div></div></section><div id="load">SEKEJAP, PAKAI SELIPAR…</div>`;
    this.slips = [...this.root.querySelectorAll('#heat svg')];
    this.page('cover');
  }
  on = (id: string, f: () => void) => this.root.querySelector(id)!.addEventListener('click', f);
  ready() { const l = el('load'); l.classList.add('off'); setTimeout(() => l.remove(), 600); }
  page(id: '' | 'cover' | 'stop' | 'end') { for (const n of ['cover', 'stop', 'end']) { const e = el(n), on = n === id; e.classList.toggle('on', on); e.inert = !on; } }
  playing(on: boolean) { this.root.classList.toggle('on', on); }

  clock(t: number) { const m = 345 + t * 90, h = Math.floor(m / 60), s = `${h}:${String(Math.floor(m % 60)).padStart(2, '0')}`, c = el('clock'), b = c.firstElementChild!; if (b.textContent !== s) (b.textContent = s), c.style.setProperty('--t', `${100 - t * 100}%`), c.classList.toggle('late', t > 0.86); return s; }
  goal(text: string, d: number) { const h = `${text}<em>${Math.round(d)} m</em>`, g = el('goal'); if (g.dataset.h !== h) (g.dataset.h = h), (g.innerHTML = h); }
  purse(money: number, points: number) { const m = `RM${money}`, p = `${points}`, M = el('money'), P = el('points'); if (M.textContent !== m) M.textContent = m; if (P.dataset.p !== p) { P.dataset.p = p; P.innerHTML = `${p}<small>seronok</small>`; P.classList.remove('up'); void P.offsetWidth; P.classList.add('up'); } }
  heat(n: number) { if (n === this.level) return; const up = n > this.level; this.slips.forEach((s, i) => { s.classList.toggle('on', i < n); s.classList.toggle('new', up && i === n - 1); }); el('heat').className = `play h${n}`; el('heat').querySelector('span')!.textContent = LEVELS[n]; this.level = n; }
  dash(k: number, out: boolean) { const d = el('dash'); d.style.setProperty('--s', `${Math.round(k * 100)}%`); d.classList.toggle('out', out); }
  use(label: string | null, k = 0) { const u = el('use'), s = u.firstElementChild!; u.classList.toggle('on', !!label); if (label && s.textContent !== label) s.textContent = label; u.style.setProperty('--k', String(k)); }
  say(text: string, sec = 3.2) { const s = el('say'); s.textContent = text; s.classList.add('on'); this.sayT = sec; }
  chat(who: string, text: string) { const c = el('chat'), d = document.createElement('div'), b = document.createElement('b'); d.className = 'msg cut'; b.textContent = who; d.append(b, text); c.append(d); while (c.children.length > 2) c.firstChild!.remove(); setTimeout(() => d.remove(), 5200); }

  private pin(cls: string, text: string, at: THREE.Vector3, sec: number, up: number, key: object | null, now: number, sfx: boolean) {
    // One bubble per speaker: the newest line wins
    if (key) this.pins = this.pins.filter((q) => q.key !== key || (q.el.remove(), false));
    if (this.pins.length > 9) this.pins.shift()!.el.remove();
    const e = document.createElement('div');
    e.className = cls;
    e.textContent = text;
    e.style.visibility = 'hidden';
    el('pins').append(e);
    this.pins.push({ el: e, at, until: now + sec, up, key, born: now, sfx });
  }
  /** Speech. `at` is followed, so pass the speaker's own position. */
  talk(key: object, text: string, at: THREE.Vector3, now: number, kind: '' | 'loud' | 'mak' = '', sec = 2.4, up = 1.95) { this.pin(`bub cut ${kind}`, text, at, sec, up, key, now, false); }
  boom(text: string, at: THREE.Vector3, now: number, kind: '' | 'red' | 'good' | 'big' = '', sec = 0.95) { this.pin(`sfx ${kind}`, text, at.clone(), sec, 1.2, null, now, true); }
  hush() { for (const p of this.pins) p.el.remove(); this.pins = []; el('chat').textContent = ''; }

  /** Where something is on screen, in page pixels. z > 1 means behind you. */
  spot(at: THREE.Vector3, up: number, cam: THREE.Camera) { const p = this.p.copy(at); p.y += up; const back = p.clone().applyMatrix4(cam.matrixWorldInverse).z > -0.1; p.project(cam); return { x: (p.x * 0.5 + 0.5) * view.w, y: (0.5 - p.y * 0.5) * view.h, back }; }
  frame(dt: number, now: number, cam: THREE.Camera, target: THREE.Vector3 | null, danger: THREE.Vector3 | null) {
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) el('say').classList.remove('on');
    this.pins = this.pins.filter((q) => q.until > now || (q.el.remove(), false));
    for (const q of this.pins) {
      const s = this.spot(q.at, q.up, cam), w = q.el.offsetWidth, h = q.el.offsetHeight, a = now - q.born, left = q.until - now;
      const pop = a < 0.16 ? 0.4 + (a / 0.16) * 0.75 : 1 + Math.max(0, 0.15 - (a - 0.16)), out = clamp(left / 0.14, 0, 1);
      if (s.back) { q.el.style.visibility = 'hidden'; continue; }
      const x = clamp(s.x - w / 2, 8, view.w - w - 8), y = clamp(s.y - h - 12, this.root.classList.contains('on') ? 46 : 8, view.h - h - 20);
      q.el.style.visibility = 'visible';
      q.el.style.opacity = String(out);
      q.el.style.transform = `translate(${x}px, ${y - (q.sfx ? a * 26 : 0)}px) rotate(${q.sfx ? -9 : -1.4}deg) scale(${pop})`;
    }
    const way = el('way'), warn = el('warn');
    if (target) {
      const s = this.spot(target, 2.9, cam), cx = view.w / 2, cy = view.h / 2, mx = view.w / 2 - 66, my = view.h / 2 - 62, dx = (s.x - cx) * (s.back ? -1 : 1), dy = s.back ? Math.abs(s.y - cy) + 80 : s.y - cy, off = s.back || Math.abs(dx) > mx || Math.abs(dy) > my, k = off ? Math.min(mx / Math.max(1, Math.abs(dx)), my / Math.max(1, Math.abs(dy))) : 1;
      way.style.visibility = 'visible';
      way.style.transform = `translate(${cx + dx * k}px, ${cy + dy * k + (off ? 0 : Math.sin(now * 5) * 5)}px) rotate(${off ? Math.atan2(dx, -dy) : Math.PI}rad)`;
    } else way.style.visibility = 'hidden';
    if (danger) { const s = this.spot(danger, 1.5, cam), x = s.back ? view.w - s.x : s.x; warn.classList.add('on'); warn.style.transform = `translate(${clamp(x, 40, view.w - 70)}px, ${s.back ? view.h - 74 : clamp(s.y - 50, 60, view.h - 80)}px)`; } else warn.classList.remove('on');
  }

  /** The family group chat, ready to be sent to the real one. */
  finish(r: Result) {
    const c = el('end').querySelector('canvas')!, g = c.getContext('2d')!, W = 1080, H = 1350, INK = '#24142e';
    this.card = c;
    const box = (x: number, y: number, w: number, h: number, fill: string, rad = 26, line = 6, drop = 8) => { if (drop) (g.fillStyle = INK), g.beginPath(), g.roundRect(x + drop, y + drop, w, h, rad), g.fill(); g.beginPath(); g.roundRect(x, y, w, h, rad); g.fillStyle = fill; g.fill(); if (line) (g.lineWidth = line), (g.strokeStyle = INK), g.stroke(); };
    const wrap = (t: string, w: number) => { const out: string[] = []; let l = ''; for (const q of t.split(' ')) { if (l && g.measureText(l + ' ' + q).width > w) (out.push(l), (l = q)); else l = l ? l + ' ' + q : q; } return [...out, l]; };
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.fillStyle = '#ffdf9a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(229,96,76,.16)';
    for (let y = 0; y < H; y += 34) for (let x = (y / 34) % 2 ? 17 : 0; x < W; x += 34) { g.beginPath(); g.arc(x, y, 4 + (y / H) * 7, 0, 7); g.fill(); }
    g.fillStyle = '#1f8f82'; g.fillRect(0, 0, W, 138); g.fillStyle = INK; g.fillRect(0, 136, W, 7);
    g.beginPath(); g.arc(84, 68, 44, 0, 7); g.fillStyle = '#ffc93c'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
    g.fillStyle = INK; g.beginPath(); g.moveTo(52, 70); g.lineTo(84, 40); g.lineTo(116, 70); g.lineTo(106, 70); g.lineTo(106, 96); g.lineTo(62, 96); g.lineTo(62, 70); g.fill();
    g.fillStyle = '#fff7e4'; g.font = '56px Bangers'; g.fillText('KELUARGA HAJI DAUD', 152, 70); g.font = '33px "Patrick Hand"'; g.fillText('Mak, Abah, Mak Long, Makcik Bedah, +23 lagi', 152, 112);
    // Newest at the bottom; whatever does not fit at the top is dropped
    const LIMIT = 1350 - 262, rows = r.msgs.map((m) => { g.font = '40px "Patrick Hand"'; const ph = m.photo ? 300 : 0, L = m.voice ? [] : wrap(m.text, 640), w = Math.max(m.photo ? 470 : 0, m.voice ? 520 : 0, ...L.map((t) => g.measureText(t).width), g.measureText(m.who).width) + 48; return { m, L, w, h: 56 + ph + L.length * 43 + (m.voice ? 66 : 0) + 14, ph }; });
    let y = 172, total = rows.reduce((a, q) => a + q.h + 22, 0);
    // Too long for one page: keep the freshest photo, the voice note and his excuse; older ones lose their picture, then go
    for (const q of rows.slice(0, rows.map((o) => !!o.ph).lastIndexOf(true))) if (q.ph && y + total > LIMIT) { total -= q.ph; q.h -= q.ph; q.ph = 0; q.m = { ...q.m, photo: undefined }; }
    while (y + total > LIMIT && rows.length > 2) total -= rows.splice(0, 1)[0].h + 22;
    for (const { m, L, w, h, ph } of rows) {
      const x = m.me ? W - w - 44 : 40;
      box(x, y, w, h, m.me ? '#d8f7c4' : '#fff7e4');
      g.fillStyle = m.me ? '#1f8f82' : ['#e23f6e', '#8f4fc0', '#d9602c', '#2f5fa8'][m.who.length % 4];
      g.font = '35px Bangers'; g.fillText(m.who, x + 24, y + 42);
      let ty = y + 56;
      if (m.photo) { g.save(); g.beginPath(); g.roundRect(x + 20, ty, w - 40, ph - 8, 16); g.clip(); const k = Math.max((w - 40) / m.photo.width, (ph - 8) / m.photo.height); g.drawImage(m.photo, x + 20 + (w - 40 - m.photo.width * k) / 2, ty + (ph - 8 - m.photo.height * k) / 2, m.photo.width * k, m.photo.height * k); g.restore(); g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.roundRect(x + 20, ty, w - 40, ph - 8, 16); g.stroke(); ty += ph; }
      if (m.voice) { g.beginPath(); g.arc(x + 54, ty + 30, 27, 0, 7); g.fillStyle = '#e5453c'; g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff7e4'; g.beginPath(); g.moveTo(x + 46, ty + 16); g.lineTo(x + 70, ty + 30); g.lineTo(x + 46, ty + 44); g.fill(); g.fillStyle = INK; for (let i = 0; i < 34; i++) { const b = 8 + 44 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6 + 1)) + (i % 5) * 2; g.fillRect(x + 96 + i * 9.6, ty + 30 - b / 2, 5, b); } g.font = '30px "Patrick Hand"'; g.fillText(m.voice, x + w - 92, ty + 40); ty += 66; }
      g.fillStyle = INK; g.font = '40px "Patrick Hand"'; L.forEach((t, i) => g.fillText(t, x + 24, ty + 34 + i * 43));
      y += h + 22;
    }
    // Verdict
    box(40, H - 238, W - 80, 158, r.caught ? '#e5453c' : '#ffc93c', 30, 8, 10);
    g.fillStyle = r.caught ? '#fff7e4' : INK; g.textAlign = 'center'; g.font = '82px Bangers';
    const s = Math.min(1, 930 / g.measureText(r.rank).width); g.save(); g.translate(W / 2, H - 156); g.scale(s, 1); g.fillText(r.rank, 0, 0); g.restore();
    g.font = '40px "Patrick Hand"'; g.fillText(`${r.points} seronok · ${r.time} · ${r.deeds.length ? r.deeds.slice(0, 2).join(', ') : 'tak buat apa-apa. Betul?'}`, W / 2, H - 104, W - 130);
    g.fillStyle = INK; g.font = '37px Bangers'; g.fillText('BALIK SEBELUM MAGHRIB  ·  KAMPUNG BARU, KL', W / 2, H - 26);
    const side = el('end').querySelector('.side')!;
    side.querySelector('h2')!.textContent = r.rank;
    side.querySelector('p')!.textContent = r.line;
    this.page('end');
  }
  async share() {
    const c = this.card;
    if (!c) return;
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
    if (!blob) return;
    const f = new File([blob], 'balik-sebelum-maghrib.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [f] })) return void (await navigator.share({ files: [f], text: 'Mak dah tahu. Kau pulak cuba.' }));
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}
