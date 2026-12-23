import type { Sound } from '../core/audio';
import { fmtTime, Rng } from '../core/util';
import type { SaveData } from '../core/save';
import type { Score } from '../play/acts/act';
import { CH, Cloth, CW, DYE, DYE_NAME, motif, MOTIFS, picture, sample, type Motif, type Painting } from '../play/acts/batik';
import { accept, bargain, start, TAWAR_MARKS, total, WAYS, type Deal } from '../play/acts/tawar';
import { icon } from './icons';
import { esc, medal, type Menu } from './menu';

interface Host {
  menu: Menu;
  sound: Sound;
  save: SaveData;
  faces: Record<string, string>;
  gifts: Record<string, string>;
  toast: (title: string, body: string) => void;
  /** An order or a round of haggling is finished. */
  score: (kind: 'batik' | 'tawar', s: Score, again: () => void) => void;
  /** A free painting is finished; `wear` puts it on straight away. */
  keep: (p: Painting, wear: boolean) => void;
}
const TINT = '#7048e8';
/** Share of areas that must match, for bronze, silver and gold. Gold also needs the time. */
export const BATIK_MARKS = [70, 88, 100] as const;
const goldTime = (parts: number) => Math.round(parts * 2.9 + 8);

/** The two Pasar Seni activities that happen at a table: painting batik and haggling. */
export class Boards {
  /** For checks: what is on the table right now. */
  live: { cloth: Cloth; order: Painting | null; t: number; brush: number; set: (d: number) => void; paint: (x: number, y: number) => void; done: () => void } | null = null;
  deals: Deal[] | null = null;
  private pics = new Map<string, string>();
  constructor(private h: Host) {}

  private pic(p: Painting, w = 240) {
    const k = p.m + p.c.join('') + w;
    return this.pics.get(k) ?? this.pics.set(k, picture(p, w)).get(k)!;
  }
  /* -------------------------------------------------------------- Batik */
  batik() {
    const s = this.h.save;
    this.h.menu.show({
      title: 'Studio Batik', tint: TINT,
      body: `<p>The wax lines are drawn already. Dip the brush, touch the cloth, and the dye runs until the wax stops it.</p>
        <div class="tiles three">
          <button data-do="order">${icon('list')}<b>Ikut tempahan</b><small>Copy a customer's order against the clock</small>${medal(s.medals.batik ?? 0)}</button>
          <button data-do="free">${icon('brush')}<b>Reka sendiri</b><small>Paint your own, then wear it as a shirt</small></button>
          ${s.batik ? `<div class="mine"><img src="${this.pic(s.batik)}" alt="Your batik" /><small>Your cloth, hanging at the studio</small></div>` : ''}
        </div>
        <p class="targets">${medal(1)} ${BATIK_MARKS[0]}% right, RM 10 ${medal(2)} ${BATIK_MARKS[1]}%, RM 20 ${medal(3)} all of it, on time, RM 35</p>`,
      onClick: (d) => (d.do === 'order' ? this.order() : this.choose()),
    });
  }
  private choose() {
    this.h.menu.show({
      title: 'Pilih corak', tint: TINT, body: `<div class="tiles cloths">${MOTIFS.map((m) => `<button data-do="m" data-id="${m.id}"><img src="${this.pic(sample(m.id))}" alt="" /><b>${m.name}</b></button>`).join('')}</div>`,
      onClick: (d) => this.paint(motif(d.id!), null),
    });
  }
  /** A customer's order: one of the four patterns in shuffled colours. */
  order() {
    const r = new Rng(Date.now() & 0xffffff), m = r.pick(MOTIFS), mix = [1, 2, 3, 4, 5, 6, 7];
    for (let i = 6; i > 0; i--) { const j = r.int(0, i); [mix[i], mix[j]] = [mix[j], mix[i]]; }
    this.paint(m, { m: m.id, c: m.seed.map((s) => (s[2] ? mix[s[2] - 1] : 0)) });
  }
  private paint(m: Motif, want: Painting | null) {
    const h = this.h, cloth = new Cloth(m), parts = cloth.parts, gold = goldTime(parts.length), limit = gold * 2.4;
    let brush = 1, t = 0, over = false;
    const pots = [1, 2, 4].map((d) => `<button class="pot" data-do="dye" data-d="${d}" style="--dye:${DYE[d]}"><i></i><b>${DYE_NAME[d]}</b></button>`).join('');
    h.menu.show({
      title: want ? 'Ikut tempahan' : m.name, tint: TINT, cls: 'studio',
      body: `<div class="table"><canvas id="cloth" width="${CW}" height="${CH}" aria-label="Cloth"></canvas></div>
        <aside>${want ? `<div class="order"><img src="${this.pic(want)}" alt="The order to copy" /></div><p class="clock">${icon('clock')}<b></b><span>Emas ${fmtTime(gold)}</span></p>` : `<p class="tip">Two pots together mix a new colour. Three make brown.</p>`}
        <div class="brush"><i></i><b></b></div><div class="pots">${pots}</div>
        <button class="btn go" data-do="done">Siap</button></aside>`,
      onClick: (d) => {
        if (d.do === 'dye') set(brush ^ Number(d.d));
        else done();
      },
    });
    const el = h.menu.el, view = el.querySelector<HTMLCanvasElement>('#cloth')!, g = view.getContext('2d')!, clock = el.querySelector('.clock b');
    const draw = () => g.drawImage(cloth.canvas, 0, 0);
    const set = (d: number) => {
      brush = d;
      const b = el.querySelector<HTMLElement>('.brush')!;
      b.style.setProperty('--dye', DYE[d]);
      b.querySelector('b')!.textContent = d ? DYE_NAME[d] : 'Air (wash out)';
      el.querySelectorAll<HTMLElement>('.pot').forEach((p) => p.setAttribute('aria-pressed', String(!!(d & Number(p.dataset.d)))));
    };
    const right = () => parts.filter((i) => cloth.dyes[i] === want!.c[i]).length;
    const paint = (x: number, y: number) => {
      // A fingertip is wider than some petals: settle for the nearest area if it lands on a dot of wax
      let q: [number, number] = [x, y];
      if (cloth.at(x, y) === 255) for (const [a, b] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) if (cloth.at(x + a, y + b) !== 255) { q = [x + a, y + b]; break; }
      if (over || !cloth.touch(...q, brush)) return;
      h.sound.play('brush');
      if (want && right() === parts.length) setTimeout(done, 700);
    };
    const done = () => {
      if (over) return;
      if (want) {
        over = true;
        this.live = null;
        const pct = Math.round((100 * right()) / parts.length), m3 = pct >= BATIK_MARKS[2] && t <= gold, medals = m3 ? 3 : pct >= BATIK_MARKS[1] ? 2 : pct >= BATIK_MARKS[0] ? 1 : 0;
        h.score('batik', { medal: medals, best: pct, big: `${pct}%`, note: medals === 3 ? `Every colour right in ${fmtTime(t)}. The customer wants ten more.` : pct === 100 ? `All correct in ${fmtTime(t)}. Beat ${fmtTime(gold)} for Emas.` : `${right()} of ${parts.length} areas match the order.` }, () => this.order());
        return;
      }
      if (parts.filter((i) => cloth.dyes[i]).length < 4) return h.toast('Still very white', 'Paint a few more areas first.');
      over = true;
      this.live = null;
      const p: Painting = { m: m.id, c: [...cloth.dyes] };
      h.keep(p, false);
      h.menu.show({
        title: 'Batik siap!', tint: TINT, body: `<div class="ready"><img src="${this.pic(p, 480)}" alt="Your batik" /><p>It is drying at the studio and folded in your wardrobe.</p></div>`,
        foot: '<button class="btn ghost" data-do="close">Back to the city</button><button class="btn go" data-do="wear">Wear it now</button>',
        onClick: () => (h.menu.hide(), h.keep(p, true)),
      });
    };
    view.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      paint((e.offsetX / view.clientWidth) * CW, (e.offsetY / view.clientHeight) * CH);
    });
    set(1);
    draw();
    const self = (this.live = { cloth, order: want, get t() { return t; }, get brush() { return brush; }, set, paint, done });
    let last = performance.now();
    const loop = (n: number) => {
      if (!view.isConnected) return void (this.live === self && (this.live = null));
      requestAnimationFrame(loop);
      const dt = Math.min(0.1, (n - last) / 1000);
      last = n;
      if (cloth.update(dt)) draw();
      if (!want || over) return;
      t += dt;
      const c = fmtTime(t);
      if (clock!.textContent !== c) clock!.textContent = c;
      clock!.classList.toggle('late', t > gold);
      if (t > limit) done();
    };
    requestAnimationFrame(loop);
  }

  /* -------------------------------------------------------------- Haggling */
  tawar() {
    const s = this.h.save;
    this.h.menu.show({
      title: 'Tawar-menawar', tint: TINT,
      body: `<p>Three gifts, three stalls. Name your price and pick how to say it. Each seller has a soft spot, and the way they greet you gives it away. Push too hard and they give you a last price.</p>
        <p class="targets">${[1, 2, 3].map((m) => `${medal(m)} ${TAWAR_MARKS[m - 1]}% of the best deal, RM ${[0, 10, 20, 35][m]}`).join(' ')}</p>${s.best.tawar !== undefined ? `<p>Your best: <b>${s.best.tawar}%</b></p>` : ''}`,
      foot: '<button class="btn go" data-do="start">Go shopping</button>', onClick: () => this.shop(start(new Rng(Date.now() & 0xffffff))),
    });
  }
  shop(list: Deal[], n = 0) {
    this.deals = list;
    const h = this.h, d = list[n], sold = d.paid !== null, ask = Math.ceil(d.now), saved = d.ask - (d.paid ?? ask);
    const step = (v: number, label: string) => `<button class="rb" data-do="step" data-v="${v}" aria-label="Offer RM ${Math.abs(v)} ${label}">${v > 0 ? '+' : '−'}${Math.abs(v)}</button>`;
    h.menu.show({
      title: `Stall ${n + 1} of ${list.length}`, tint: TINT, cls: 'stallboard', closable: true,
      body: `<div class="goods"><img src="${h.gifts[d.gift.id]}" alt="" /><b>${d.gift.name}</b><strong class="${sold ? 'sold' : ''}">RM ${sold ? d.paid : ask}</strong><small>${saved > 0 ? `<s>RM ${d.ask}</s> ${sold ? `you saved RM ${saved}` : `down RM ${saved}`}` : 'First price'}</small>
        ${sold ? `<button class="btn go" data-do="next">${n + 1 < list.length ? 'Next stall' : 'Show Kak Mira'}</button>` : `<button class="btn ${d.final ? 'go' : 'ghost'}" data-do="pay">Pay RM ${ask}</button>`}</div>
        <div class="deal"><div class="quote"><img src="${h.faces[d.who.face]}" alt="" /><div><b>${esc(d.who.name)} <span class="hearts" aria-label="Patience ${d.hearts} of 4">${[1, 2, 3, 4].map((i) => `<i class="${i <= d.hearts ? 'on' : ''}">${icon('heart')}</i>`).join('')}</span></b><p>${esc(d.line)}</p></div></div>
        ${sold || d.final ? '' : `<div class="offer">${step(-5, 'less')}${step(-1, 'less')}<b>Offer RM ${d.offer}</b>${step(1, 'more')}${step(5, 'more')}</div>
        <div class="ways">${WAYS.map((w) => `<button data-do="way" data-w="${w.id}">${icon(w.icon)}<span><b>${w.name}</b><small>${w.say}</small></span></button>`).join('')}</div>`}</div>`,
      onClose: () => (this.deals = null),
      onClick: (e) => {
        if (e.do === 'step') d.offer = Math.max(1, Math.min(ask, d.offer + Number(e.v)));
        else if (e.do === 'way') {
          const r = bargain(d, e.w as never);
          h.sound.play(r === 'deal' ? 'buy' : r === 'good' ? 'wow' : r === 'bad' ? 'deny' : 'ui');
          if (r !== 'deal') d.offer = Math.min(d.offer, Math.ceil(d.now));
        } else if (e.do === 'pay') accept(d), h.sound.play('buy');
        else if (n + 1 < list.length) return this.shop(list, n + 1);
        else {
          const q = total(list), paid = list.reduce((a, b) => a + b.paid!, 0), first = list.reduce((a, b) => a + b.ask, 0), m = TAWAR_MARKS.filter((k) => q >= k).length;
          this.deals = null;
          return h.score('tawar', { medal: m, best: q, big: `${q}% of the best deal`, note: `Kak Mira's three gifts cost RM ${paid} instead of RM ${first}.${m === 3 ? ' She says you should do all her shopping.' : ' Proud sellers love praise. Bored ones hate to see you leave.'}` }, () => this.tawar());
        }
        this.shop(list, n);
      },
    });
  }
}
