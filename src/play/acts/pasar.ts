import * as THREE from 'three';
import { KERB } from '../../world/layout';
import { cell, Desk, gear, medalFor, type Kit } from './act';

export const MARKET_MARKS = [7, 11, 15] as const;
const X = -228, Z = -266.6, LONG = 90, ROUNDS = [4, 5, 6];
const GOODS: { k: string; name: string; en: string; paint: number; s: number; n: number }[] = [
  { k: 'nanas', name: 'Nanas', en: 'pineapple', paint: 0xd9902f, s: 1, n: 5 }, { k: 'pisang', name: 'Pisang', en: 'bananas', paint: 0xf3cf3a, s: 1.15, n: 5 }, { k: 'durian', name: 'Durian', en: 'durian', paint: 0x8d9a4a, s: 0.95, n: 4 },
  { k: 'tembikai', name: 'Tembikai', en: 'watermelon', paint: 0xffffff, s: 1, n: 4 }, { k: 'kelapa', name: 'Kelapa', en: 'coconut', paint: 0x7fae4e, s: 1, n: 5 }, { k: 'cili', name: 'Cili', en: 'chillies', paint: 0xd3222a, s: 1.7, n: 7 },
  { k: 'eggs', name: 'Telur', en: 'eggs', paint: 0xd9a57a, s: 1.35, n: 4 }, { k: 'ayam', name: 'Ayam', en: 'chicken', paint: 0xf0d2a8, s: 1.3, n: 5 }, { k: 'ikan', name: 'Ikan', en: 'fish', paint: 0x8fa9bd, s: 1.15, n: 6 },
  { k: 'sayur', name: 'Sayur', en: 'greens', paint: 0xffffff, s: 2.6, n: 5 }, { k: 'kantan', name: 'Bunga kantan', en: 'torch ginger', paint: 0xf28aa0, s: 0.62, n: 6 }, { k: 'ketupat', name: 'Ketupat', en: 'rice cakes', paint: 0xb8c65a, s: 1.3, n: 6 },
];

/** Pasar Chow Kit: Mak reads the list once. Remember it, and find everything on the stall. */
export class Pasar extends Desk {
  left = LONG;
  round = 0;
  got = 0;
  phase: 'list' | 'find' | 'rest' = 'list';
  list: { i: number; ok: boolean }[] = [];
  private wait = 3.6;
  private bins: { x: number; y: number; z: number; g: THREE.Group; hop: number }[] = [];
  private basket = 0;
  private fly: { m: THREE.Mesh; a: THREE.Vector3; t: number }[] = [];
  private seller;
  private reach = 0;

  constructor(k: Kit) {
    super(k, 'pasar', { a: ['list', 'Tengok'] });
    this.focus.set(X, KERB, Z);
    const deal = [...GOODS.keys()].sort(() => this.rng.range(-1, 1)), wood = this.mat(0xa87848, 0.75), dark = this.mat(0x7c5531, 0.8), leaf = this.mat(0x4f8a4a, 0.7);
    this.order = deal;
    for (let i = 0; i < 12; i++) {
      const c = i % 4, r = Math.floor(i / 4), x = X - 1.68 + c * 1.12, y = KERB + 0.42 + r * 0.42, z = Z + 0.8 - r * 0.72, G = GOODS[deal[i]], g = new THREE.Group();
      this.box(1.08, y - KERB, 0.7, dark, x, KERB, z);
      this.box(1.02, 0.03, 0.64, leaf, x, y, z);
      for (const [w, d, ox, oz] of [[1.06, 0.03, 0, 0.33], [1.06, 0.03, 0, -0.33], [0.03, 0.66, 0.52, 0], [0.03, 0.66, -0.52, 0]]) this.box(w, 0.12, d, wood, x + ox, y, z + oz);
      for (let q = 0; q < G.n; q++) {
        const m = gear(k, G.k, G.paint);
        m.scale.setScalar(G.s);
        m.castShadow = false;
        m.position.set(((q % 3) - 1) * 0.31 + (q > 2 ? 0.14 : 0) + this.rng.range(-0.03, 0.03), 0.03 + (q > 2 ? 0.02 : 0), (q > 2 ? 0.14 : -0.12) + this.rng.range(-0.03, 0.03));
        m.rotation.y = this.rng.range(-0.6, 0.6) + (G.k === 'ikan' ? 1.57 : 0);
        g.add(m);
      }
      g.position.set(x, y + 0.02, z);
      this.root.add(g);
      this.bins.push({ x, y, z, g, hop: 0 });
    }
    // Striped awning on poles
    for (const s of [-1, 1]) this.box(0.07, 2.9, 0.07, this.mat(0xc9d1d8, 0.3, 0.8), X + s * 2.5, KERB, Z + 1.3), this.box(0.07, 3.3, 0.07, this.mat(0xc9d1d8, 0.3, 0.8), X + s * 2.5, KERB, Z - 1.4);
    for (let i = 0; i < 10; i++) {
      const p = this.box(0.52, 0.03, 3.1, i % 2 ? 0xfbf7ee : 0x1f8a7c, X - 2.34 + i * 0.52, KERB + 3.05, Z - 0.05);
      p.rotation.x = 0.13;
    }
    this.seller = this.person(X - 0.2, KERB + 0.4, Z - 1.55, 0, 7);
    this.el.innerHTML = '<div class="slip"></div>';
    this.begin();
  }
  private order: number[];
  private begin() {
    const pool = [...GOODS.keys()].sort(() => this.rng.range(-1, 1));
    this.list = pool.slice(0, ROUNDS[this.round]).map((i) => ({ i, ok: false }));
    this.phase = 'list';
    this.wait = 2.6 + this.list.length * 0.55;
    this.slip(true);
  }
  private slip(open: boolean) {
    const n = this.list.filter((q) => q.ok).length;
    this.el.querySelector('.slip')!.innerHTML = open ? `<b>Senarai Mak</b><ul>${this.list.map((q) => `<li class="${q.ok ? 'ok' : ''}">${GOODS[q.i].name}<small>${GOODS[q.i].en}</small></li>`).join('')}</ul>` : `<b>Senarai Mak</b><p>${n} of ${this.list.length} found</p>`;
  }
  private peek = 0;
  protected poke(x: number, y: number) {
    if (this.phase !== 'find') return;
    let best = -1, d = 74;
    this.bins.forEach((b, i) => {
      const q = this.at(b.x, b.y + 0.14, b.z), e = Math.hypot(q.x - x, (q.y - y) * 1.15);
      if (e < d) (d = e), (best = i);
    });
    if (best < 0) return;
    const b = this.bins[best], gi = this.order[best], want = this.list.find((q) => q.i === gi);
    b.hop = 1;
    this.reach = 1;
    if (!want || want.ok) {
      this.left = Math.max(0, this.left - 3);
      this.k.sound.play('deny');
      return this.shout(want ? 'Dah ada!' : 'Bukan!', `${GOODS[gi].name} ${want ? 'is already in the basket' : 'is not on the list'}. 3 s lost`, 'fail', 1);
    }
    want.ok = true;
    this.got++;
    this.k.sound.play('check');
    this.shout(GOODS[gi].name, GOODS[gi].en, 'bank', 0.8);
    const m = gear(this.k, GOODS[gi].k, GOODS[gi].paint);
    m.scale.setScalar(GOODS[gi].s);
    this.root.add(m);
    this.fly.push({ m, a: new THREE.Vector3(b.x, b.y + 0.2, b.z), t: 0 });
    this.slip(this.peek > 0);
    if (this.list.every((q) => q.ok)) {
      this.phase = 'rest';
      this.wait = 1.3;
      this.round++;
      this.k.sound.play('clap');
      this.shout('Lengkap!', this.round < ROUNDS.length ? 'Mak remembers a few more things' : 'Everything is in the basket', 'bank', 1.3);
    }
  }
  step(dt: number, live: boolean) {
    const k = this.k, t = this.t;
    this.tidy(dt);
    if (live) {
      if (this.phase === 'find') this.left = Math.max(0, this.left - dt);
      if (this.phase === 'list' && (this.wait -= dt) <= 0) {
        this.phase = 'find';
        this.slip(false);
        k.sound.play('go');
      } else if (this.phase === 'rest' && (this.wait -= dt) <= 0) this.round < ROUNDS.length ? this.begin() : this.close();
      if (k.input.take('jump') && this.phase === 'find' && this.peek <= 0) {
        this.peek = 1.5;
        this.left = Math.max(0, this.left - 4);
        this.slip(true);
      }
      if (this.peek > 0 && (this.peek -= dt) <= 0 && this.phase === 'find') this.slip(false);
      if (this.left <= 0 && !this.done) return this.close();
    }
    for (const b of this.bins) {
      b.hop = Math.max(0, b.hop - dt * 3);
      b.g.position.y = b.y + 0.02 + Math.sin(b.hop * Math.PI) * 0.12;
    }
    const bx = X + 1.55, bz = Z + 2.3;
    this.fly = this.fly.filter((f) => {
      f.t += dt * 1.9;
      const u = Math.min(1, f.t);
      f.m.position.set(f.a.x + (bx - f.a.x) * u, f.a.y + (KERB + 1.05 - f.a.y) * u + Math.sin(u * Math.PI) * 0.7, f.a.z + (bz - f.a.z) * u);
      f.m.rotation.y = u * 5;
      f.m.scale.multiplyScalar(u > 0.8 ? 1 - dt * 5 : 1);
      if (u < 1) return true;
      f.m.removeFromParent();
      this.basket++;
      return false;
    });
    this.reach = Math.max(0, this.reach - dt * 2.4);
    k.player.stage(X + 1.75, KERB, Z + 2.15, Math.PI + 0.45, this.phase === 'rest' ? 'cheer' : this.reach > 0 ? 'masak' : 'move', dt, t, { k: this.reach, steer: -0.6 });
    this.seller.animate(this.phase === 'rest' ? 'cheer' : 'move', dt, t, 0);
    this.shoot(dt, X + 0.15, KERB + 2.75, Z + 4.5, X + 0.05, KERB + 1, Z - 0.1, 52, 4);
  }
  private close() {
    const m = medalFor(this.got, MARKET_MARKS);
    this.end({ medal: m, best: this.got, big: `${this.got} of 15`, note: m === 3 ? `With ${Math.round(this.left)} seconds to spare. Mak is making asam laksa.` : 'Say the list out loud while it is open. Tengok shows it again, for four seconds.' });
  }
  panel() {
    return cell('Masa', `${Math.ceil(this.left)} s`, this.left < 16 ? 'hot' : '') + cell('List', `${Math.min(3, this.round + 1)}/3`) + cell('Found', String(this.got)) + (this.phase === 'list' ? cell('', 'Remember!') : '');
  }
}
