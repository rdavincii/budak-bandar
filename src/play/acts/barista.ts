import * as THREE from 'three';
import { clamp, damp } from '../../core/util';
import { KERB } from '../../world/layout';
import { cell, Desk, gauge, keys, medalFor, pct, type Kit } from './act';

export const COFFEE_MARKS = [6, 11, 16] as const;
const X = 120, Z = -107.2, TOP = 1.02, LONG = 70, CUP = { x: X - 0.02, z: Z - 0.62, r: 0.075, h: 0.2 };
type Pour = 'kopi' | 'susu' | 'coklat' | 'buih';
const INK: Record<Pour, { name: string; c: number }> = { kopi: { name: 'Kopi', c: 0x3a1d10 }, susu: { name: 'Susu', c: 0xfaf3e3 }, coklat: { name: 'Coklat', c: 0x6b3317 }, buih: { name: 'Buih', c: 0xe9c9a0 } };
/** Layers from the bottom, each with the line it should reach. */
const MENU: { name: string; mix: [Pour, number][] }[] = [
  { name: 'Kopi O', mix: [['kopi', 0.8]] },
  { name: 'Kopi Susu', mix: [['susu', 0.28], ['kopi', 0.84]] },
  { name: 'Latte', mix: [['kopi', 0.3], ['susu', 0.86]] },
  { name: 'Cappuccino', mix: [['kopi', 0.32], ['susu', 0.6], ['buih', 0.92]] },
  { name: 'Mocha', mix: [['coklat', 0.24], ['kopi', 0.5], ['susu', 0.9]] },
  { name: 'Koko Kaw', mix: [['coklat', 0.42], ['susu', 0.7], ['buih', 0.94]] },
];
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** Barista shift: hold to pour, let go on the line. */
export class Barista extends Desk {
  left = LONG;
  points = 0;
  cups = 0;
  tips = 0;
  drink = MENU[0];
  /** What is in the cup so far. */
  mix: [Pour, number][] = [];
  private patience = 1;
  private rate = 0;
  private spill = 0;
  private serve = 0;
  private layers: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private lines: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private cup = new THREE.Group();
  private stream: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private guest;
  private guestX = -4.4;
  private last = -1;
  private stir = 0;

  constructor(k: Kit) {
    super(k, 'kopi', { a: ['mug', 'Hidang'] });
    this.focus.set(X, KERB, Z);
    const glass = this.mat(0xffffff, 0.04, 0, { transparent: true, opacity: 0.26, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false });
    this.cup.add(new THREE.Mesh(new THREE.CylinderGeometry(CUP.r * 1.06, CUP.r * 0.92, CUP.h, 48, 1, true).translate(0, CUP.h / 2, 0), glass), new THREE.Mesh(new THREE.CylinderGeometry(CUP.r * 0.93, CUP.r * 0.9, 0.012, 48).translate(0, 0.006, 0), this.mat(0xe8f2f5, 0.05, 0, { transparent: true, opacity: 0.6 })), new THREE.Mesh(new THREE.TorusGeometry(CUP.r * 1.06, 0.003, 8, 48).rotateX(Math.PI / 2).translate(0, CUP.h, 0), this.mat(0xffffff, 0.05)));
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(CUP.r * 0.98, CUP.r * 0.98, 1, 40).translate(0, 0.5, 0), this.mat(0xffffff, 0.3)), l = new THREE.Mesh(new THREE.TorusGeometry(CUP.r * 1.09, 0.0042, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.visible = false;
      this.layers.push(m);
      this.lines.push(l);
      this.cup.add(m, l);
    }
    this.own(this.cup).position.set(CUP.x, KERB + TOP, CUP.z);
    this.stream = this.own(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 1, 14).translate(0, 0.5, 0), this.mat(0xffffff, 0.2)));
    // A wooden bar in front of the van, with jugs, a grinder and a stack of cups
    this.box(2.9, TOP - 0.05, 0.55, 0x3b2519, X, KERB, Z - 0.62);
    this.box(3.1, 0.05, 0.68, this.mat(0xb9824e, 0.42), X, KERB + TOP - 0.05, Z - 0.62);
    for (let i = 0; i < 9; i++) this.box(0.03, TOP - 0.2, 0.02, 0x5c3a26, X - 1.32 + i * 0.33, KERB + 0.06, Z - 0.905);
    const metal = this.mat(0xd3dae0, 0.22, 0.92);
    (Object.keys(INK) as Pour[]).forEach((p, i) => {
      const x = X + 0.98 - i * 0.2, jug = this.own(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.062, 0], [0.066, 0.02], [0.05, 0.1], [0.046, 0.13], [0.056, 0.16], [0.05, 0.158]].map(([r, y]) => new THREE.Vector2(r, y)), 36), metal));
      jug.position.set(x, KERB + TOP, Z - 0.56);
      const top = this.own(new THREE.Mesh(new THREE.CircleGeometry(0.046, 30).rotateX(-Math.PI / 2), this.mat(INK[p].c, 0.35)));
      top.position.set(x, KERB + TOP + 0.146, Z - 0.56);
    });
    const body = this.own(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.3, 36).translate(0, 0.15, 0), this.mat(0xb71f28, 0.28))), cone = this.own(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 0.17, 36).translate(0, 0.39, 0), this.mat(0x5a3a28, 0.1, 0, { transparent: true, opacity: 0.8 })));
    body.position.set(X - 0.95, KERB + TOP, Z - 0.6);
    cone.position.copy(body.position);
    for (let i = 0; i < 7; i++) {
      const c = this.own(new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.034, 0.1, 28).translate(0, 0.05, 0), this.mat(0xfbf7ee, 0.5)));
      c.position.set(X - 0.66, KERB + TOP + i * 0.022, Z - 0.56);
    }
    this.guest = this.person(X - 4.2, KERB, Z + 0.35, Math.PI / 2);
    this.el.innerHTML = `<div class="slip"></div>${keys((Object.keys(INK) as Pour[]).map((p) => ({ k: p, name: INK[p].name, c: css(INK[p].c) })))}`;
    this.next();
  }
  private next() {
    let i = this.last;
    const top = this.cups < 2 ? 3 : MENU.length;
    while (i === this.last) i = this.rng.int(0, top - 1);
    this.last = i;
    this.drink = MENU[i];
    this.mix = [];
    this.patience = 1;
    this.rate = 0;
    this.guestX = -4.4;
    this.draw();
    this.lines.forEach((l, n) => {
      const q = this.drink.mix[n];
      l.visible = !!q;
      if (q) (l.position.y = 0.012 + q[1] * (CUP.h - 0.02)), l.material.color.set(INK[q[0]].c === 0x3a1d10 ? 0xff9a3d : INK[q[0]].c === 0x6b3317 ? 0xff6f91 : 0xffffff);
    });
  }
  /** The order slip: the finished drink, drawn to scale. */
  private draw() {
    const D = this.drink, n = this.mix.length;
    let y = 96;
    const bars = D.mix.map(([p, v], i) => {
      const y0 = 96 - v * 90, h = y - y0, s = `<rect x="16" y="${y0.toFixed(1)}" width="48" height="${h.toFixed(1)}" fill="${css(INK[p].c)}"/><text x="70" y="${(y0 + h / 2 + 4).toFixed(1)}" ${i < n - (this.down ? 1 : 0) ? 'opacity=".35"' : ''}>${INK[p].name}</text>`;
      y = y0;
      return s;
    });
    this.el.querySelector('.slip')!.innerHTML = `<b>${D.name}</b><svg viewBox="0 0 122 102">${bars.join('')}<path d="M14 4v92h52V4" fill="none" stroke="#24344f" stroke-width="3" stroke-linejoin="round"/></svg>`;
  }
  protected tap(k: string) {
    if (this.serve > 0 || this.spill > 0) return;
    const p = k as Pour, top = this.mix.at(-1);
    this.rate = 0.12;
    if (top?.[0] !== p) {
      if (this.mix.length >= 3) return;
      this.mix.push([p, top?.[1] ?? 0]);
    }
    this.draw();
  }
  private hand() {
    const D = this.drink.mix, got = this.mix;
    if (!got.length || this.serve > 0) return;
    let err = Math.abs(D.length - got.length) * 0.3;
    D.forEach(([p, v], i) => (err += got[i] ? (got[i][0] === p ? Math.abs(got[i][1] - v) : 0.35) : 0));
    const q = clamp(1 - (err / D.length) * 2.6, 0, 1), rank = q > 0.9 ? 3 : q > 0.74 ? 2 : q > 0.45 ? 1 : 0;
    this.points += rank;
    this.cups++;
    const tip = rank < 2 ? 0 : (rank === 3 ? 1.5 : 0.5) + (this.patience > 0.5 ? 0.5 : 0);
    this.tips += tip;
    this.k.sound.play(rank > 1 ? 'coin' : rank ? 'buy' : 'deny');
    this.shout(['Eh, apa ni?', 'Boleh lah', 'Good!', 'Perfect!'][rank], `${pct(q)} match${tip ? `, tip RM ${tip.toFixed(2)}` : ''}`, rank > 1 ? 'bank' : rank ? 'live' : 'fail');
    this.guest.animate('cheer', 0.01, 0);
    this.serve = 1.1;
  }
  step(dt: number, live: boolean) {
    const k = this.k, t = this.t, going = live && this.left > 0;
    this.tidy(dt);
    if (going) this.left = Math.max(0, this.left - dt);
    const pour = going && this.serve <= 0 && this.spill <= 0 && this.down && this.down in INK ? (this.down as Pour) : null, top = this.mix.at(-1);
    if (pour && top?.[0] === pour) {
      this.rate = Math.min(0.46, this.rate + dt * 0.55);
      top[1] += this.rate * dt;
      this.hiss = 0.35;
      if (top[1] > 1.02) {
        this.spill = 1;
        this.k.sound.play('miss');
        this.shout('Melimpah!', 'Start that cup again', 'fail');
      }
    } else this.hiss = 0;
    if (this.spill > 0 && (this.spill -= dt) <= 0) (this.mix = []), this.draw();
    if (going) this.patience = Math.max(0, this.patience - dt / 16);
    if (going && k.input.take('jump')) this.hand();
    if (this.serve > 0 && (this.serve -= dt) <= 0 && this.left > 0) this.next();
    let base = 0;
    this.layers.forEach((m, i) => {
      const q = this.mix[i];
      m.visible = !!q && q[1] - base > 0.002;
      if (!q) return;
      m.position.y = 0.012 + base * (CUP.h - 0.02);
      m.scale.y = Math.max(0.0001, (q[1] - base) * (CUP.h - 0.02));
      m.material.color.set(INK[q[0]].c);
      base = q[1];
    });
    const flow = !!pour && top?.[0] === pour, y0 = 0.012 + base * (CUP.h - 0.02), away = this.serve > 0 ? clamp((1.1 - this.serve) * 2.4 - 0.5, 0, 1) : 0;
    this.stream.visible = flow;
    if (flow) {
      this.stream.position.set(CUP.x, KERB + TOP + y0, CUP.z);
      this.stream.scale.set(1, 0.36 - y0, 1);
      this.stream.material.color.set(INK[pour!].c);
    }
    this.cup.position.z = CUP.z - away * 0.25;
    this.cup.position.y = KERB + TOP + Math.sin(away * Math.PI * 0.5) * 0.1;
    this.cup.visible = away < 1;
    this.stir = damp(this.stir, flow ? 1 : 0, 10, dt);
    k.player.stage(X + 0.08, KERB, Z + 0.02, Math.PI, 'masak', dt, t, { k: 1 - this.stir, steer: flow ? 0.7 : 0.2 });
    this.guestX = damp(this.guestX, this.serve > 0 && this.serve < 0.5 ? -4.4 : -1.5, 3.4, dt);
    this.guest.root.position.x = X + this.guestX;
    this.guest.root.rotation.y = this.serve > 0 && this.serve < 0.5 ? -Math.PI / 2 : Math.PI / 2 + 0.35;
    this.guest.animate(this.serve > 0.5 && this.points ? 'cheer' : 'move', dt, t, Math.abs(this.guestX + 1.5) > 0.2 ? 2.6 : 0);
    this.shoot(dt, X - 0.32, KERB + TOP + 0.62, Z - 2.05, X + 0.06, KERB + TOP + 0.2, Z - 0.3, 46);
    if (this.left <= 0 && this.serve <= 0 && !this.done) this.close();
  }
  private close() {
    const m = medalFor(this.points, COFFEE_MARKS);
    this.end({ medal: m, best: this.points, big: `${this.cups} cups`, note: m ? `${this.points} quality points. The regulars know your name.` : `Watch the coloured rings on the glass: let go when the drink touches them.`, wage: this.cups ? 8 + m * 2 : 3, tips: this.tips });
  }
  panel() {
    return cell('Masa', `${Math.ceil(this.left)} s`, this.left < 11 ? 'hot' : '') + cell('Cups', String(this.cups)) + cell('Tips', `RM ${this.tips.toFixed(2)}`) + gauge('Patience', this.patience, this.patience > 0.5);
  }
}
