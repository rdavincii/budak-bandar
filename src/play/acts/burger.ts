import * as THREE from 'three';
import { clamp, damp } from '../../core/util';
import { KERB } from '../../world/layout';
import { cell, Desk, gauge, gear, keys, medalFor, type Kit } from './act';

export const BURGER_MARKS = [3, 5, 7] as const;
const X = -88, Z = -252.35, TOP = 1.0, LONG = 80, S = 2.1;
type Bit = 'rotibawah' | 'daging' | 'telur' | 'keju' | 'sayur' | 'sos' | 'rotiatas';
const BITS: Record<Bit, { name: string; h: number; c: string }> = {
  rotibawah: { name: 'Roti', h: 0.018, c: '#d9964a' }, daging: { name: 'Daging', h: 0.02, c: '#6b3a22' }, telur: { name: 'Telur', h: 0.012, c: '#fff6d8' }, keju: { name: 'Keju', h: 0.007, c: '#ffb81f' }, sayur: { name: 'Sayur', h: 0.013, c: '#5fae3f' }, sos: { name: 'Sos', h: 0.005, c: '#d3222a' }, rotiatas: { name: 'Tutup', h: 0.05, c: '#e0a052' },
};
/** Seconds on the hot plate, each side. */
const FLIP = [2.4, 5.2] as const, BURN = 7.4;
interface Patty { m: THREE.Mesh; x: number; z: number; t: number; side: number; char: number; tag: HTMLElement; hop: number }
const RAW = new THREE.Color(0xd8867a), DONE = new THREE.Color(0x7a4326), COAL = new THREE.Color(0x17110f), c = new THREE.Color();

/** Burger stall at night: mind the grill while stacking exactly what the slip says. */
export class Burger extends Desk {
  left = LONG;
  sold = 0;
  tips = 0;
  want: Bit[] = [];
  stack: Bit[] = [];
  readonly grill: Patty[] = [];
  private piece: THREE.Mesh[] = [];
  private pile = 0;
  private patience = 1;
  private quality = 1;
  private gone = 0;
  private wave = 0;
  private wrong = 0;
  private press = 0;
  private guest;
  private board = new THREE.Group();

  constructor(k: Kit) {
    super(k, 'burg', { a: ['spin', 'Balik'] });
    this.focus.set(X, KERB, Z);
    const plate = this.mat(0x24272b, 0.38, 0.75), steel = this.mat(0xc9d1d8, 0.28, 0.9);
    this.box(3.1, TOP - 0.04, 0.72, 0xd3222a, X, KERB, Z);
    this.box(3.14, 0.14, 0.74, 0xffc61a, X, KERB + TOP - 0.3, Z);
    this.box(3.2, 0.04, 0.84, steel, X, KERB + TOP - 0.04, Z);
    this.box(1.42, 0.05, 0.62, plate, X - 0.68, KERB + TOP, Z);
    this.box(1.46, 0.09, 0.02, steel, X - 0.68, KERB + TOP, Z - 0.32);
    this.box(0.62, 0.035, 0.46, this.mat(0xb9824e, 0.5), X + 0.55, KERB + TOP, Z + 0.04);
    for (const [x, col] of [[1.12, 0xd3222a], [1.28, 0xffc61a]] as const) {
      const b = this.own(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.04, 0], [0.043, 0.01], [0.043, 0.13], [0.03, 0.17], [0.014, 0.19], [0.006, 0.25], [0.001, 0.25]].map(([r, y]) => new THREE.Vector2(r, y)), 28), this.mat(col, 0.35)));
      b.position.set(X + x, KERB + TOP, Z + 0.05);
    }
    for (let i = 0; i < 4; i++) {
      const m = gear(k, 'daging', 0xffffff), mat = this.mat(0xffffff, 0.75);
      m.material = mat;
      m.userData.own = true;
      m.scale.setScalar(S);
      const x = X - 1.16 + (i % 2) * 0.46 + (i > 1 ? 0.24 : 0), z = Z + (i > 1 ? 0.15 : -0.14), tag = document.createElement('i');
      tag.className = 'cook';
      m.position.set(x, KERB + TOP + 0.05, z);
      this.root.add(m);
      this.grill.push({ m, x, z, t: -i * 1.3, side: 0, char: 0, tag, hop: 0 });
    }
    this.root.add(this.board);
    this.board.position.set(X + 0.55, KERB + TOP + 0.036, Z + 0.04);
    this.guest = this.person(X + 1.75, KERB, Z - 0.75, -Math.PI / 2 + 0.4);
    this.person(X + 2.6, KERB, Z - 1.5, -Math.PI / 2 + 0.3).animate('move', 0.1, 0);
    const pic = (n: Bit) => (n === 'sos' ? undefined : k.pics.prop(n, 0x2b3a5c, n === 'daging' ? 0x7a4326 : 0xffffff));
    this.el.innerHTML = `<div class="slip"></div>${keys((['daging', 'telur', 'keju', 'sayur', 'sos', 'rotiatas'] as Bit[]).map((n) => ({ k: n, name: BITS[n].name, img: pic(n), c: BITS[n].c })))}`;
    for (const p of this.grill) this.el.append(p.tag);
    this.order();
  }
  private order() {
    const r = this.rng, extra = Math.min(4, 1 + Math.floor(this.sold / 2) + r.int(0, 1)), list: Bit[] = ['rotibawah', 'daging'];
    const pool: Bit[] = ['keju', 'sayur', 'telur', 'sos'];
    for (let i = 0; i < extra; i++) list.push(pool.splice(r.int(0, pool.length - 1), 1)[0] ?? 'sos');
    if (this.sold > 3 && r.chance(0.4)) list.push('daging');
    list.push('rotiatas');
    this.want = list;
    this.stack = [];
    this.pile = 0;
    this.patience = 1;
    this.quality = 1;
    this.wrong = 0;
    for (const m of this.piece) m.removeFromParent();
    this.piece = [];
    this.board.position.x = X + 0.55;
    this.board.position.y = KERB + TOP + 0.036;
    this.drop('rotibawah');
  }
  private draw() {
    const n = this.stack.length;
    this.el.querySelector('.slip')!.innerHTML = `<b>Order ${this.sold + 1}</b><ol>${this.want.map((b, i) => `<li class="${i < n ? 'ok' : i === n ? 'now' : ''}"><i style="background:${BITS[b].c}"></i>${b === 'rotibawah' ? 'Roti' : BITS[b].name}</li>`).reverse().join('')}</ol>`;
  }
  private drop(b: Bit) {
    const m = b === 'sos' ? new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 8, 30).rotateX(Math.PI / 2).translate(0, 0.004, 0), this.mat(0xd3222a, 0.2)) : gear(this.k, b, b === 'daging' ? 0x7a4326 : 0xffffff);
    if (b === 'sos') m.userData.own = true;
    m.scale.setScalar(S);
    m.rotation.y = this.rng.range(-0.5, 0.5);
    m.position.y = this.pile + 0.42;
    m.userData.y = this.pile;
    m.castShadow = true;
    this.pile += BITS[b].h * S;
    this.board.add(m);
    this.piece.push(m);
    this.stack.push(b);
    this.draw();
  }
  /** Turns over every patty that is brown underneath. */
  flip() {
    let n = 0;
    this.press = 1;
    for (const p of this.grill) if (p.side === 0 && p.t > FLIP[0] * 0.8) {
      p.char = Math.max(p.char, clamp((p.t - FLIP[1]) / (BURN - FLIP[1]), 0, 1));
      p.side = 1;
      p.t = 0;
      p.hop = 1;
      n++;
    }
    this.k.sound.play(n ? 'sizzle' : 'deny');
    if (!n) this.shout('Belum lagi', 'Wait for the bar to turn green', 'live', 0.8);
  }
  protected tap(k: string) {
    if (this.gone > 0) return;
    const b = k as Bit, next = this.want[this.stack.length];
    if (b !== next) {
      this.wrong++;
      this.quality -= 0.2;
      this.k.sound.play('deny');
      return this.shout('Salah!', `Next is ${BITS[next].name.toLowerCase()}`, 'fail', 0.9);
    }
    if (b === 'daging') {
      const p = this.grill.filter((q) => q.side === 1 && q.t > FLIP[0] * 0.8).sort((a, z) => z.t - a.t)[0];
      if (!p) return this.k.sound.play('deny'), this.shout('Belum masak!', this.grill.some((q) => q.side === 0 && q.t > FLIP[0]) ? 'Tap Balik to turn the meat' : 'The meat is still pink', 'fail', 1);
      const burnt = Math.max(p.char, clamp((p.t - FLIP[1]) / (BURN - FLIP[1]), 0, 1));
      this.quality -= burnt * 0.5;
      if (burnt > 0.4) this.shout('Hangus sikit', 'Left on the grill too long', 'fail', 0.9);
      p.t = -0.8;
      p.side = p.char = 0;
    }
    this.k.sound.play(b === 'sos' ? 'pop' : 'land');
    this.drop(b);
    if (b === 'rotiatas') this.done1();
  }
  private done1() {
    this.sold++;
    const fast = this.patience > 0.55, clean = this.quality > 0.9, tip = (clean ? 1 : 0) + (fast ? 1 : this.patience > 0.25 ? 0.5 : 0);
    this.tips += tip;
    this.k.sound.play('coin');
    this.shout(clean && fast ? 'Padu!' : clean ? 'Sedap!' : 'Siap!', `Burger ${this.sold}${tip ? `, tip RM ${tip.toFixed(2)}` : ''}`, 'bank');
    this.gone = 1.1;
  }
  step(dt: number, live: boolean) {
    const k = this.k, t = this.t, going = live && this.left > 0;
    this.tidy(dt);
    if (going) (this.left = Math.max(0, this.left - dt)), (this.patience = Math.max(0, this.patience - dt / 19));
    if (going && k.input.take('jump')) this.flip();
    this.press = Math.max(0, this.press - dt * 3);
    let hot = 0;
    for (const p of this.grill) {
      if (live) p.t += dt;
      p.m.visible = p.t > 0;
      const u = p.t / FLIP[0], burn = clamp((p.t - FLIP[1]) / (BURN - FLIP[1]), 0, 1);
      c.copy(RAW).lerp(DONE, p.side ? 0.5 + clamp(u, 0, 1) * 0.5 : clamp(u, 0, 1) * 0.35).lerp(COAL, Math.max(burn, p.char) * 0.85);
      (p.m.material as THREE.MeshStandardMaterial).color.copy(c);
      p.hop = Math.max(0, p.hop - dt * 2.4);
      const h = Math.sin(p.hop * Math.PI);
      p.m.position.y = KERB + TOP + 0.052 + h * 0.3;
      p.m.rotation.x = p.hop * Math.PI;
      if (p.t > 0) hot++;
      const ready = p.t > FLIP[0] * 0.8 && p.t < FLIP[1];
      p.tag.style.display = p.t > 0 ? '' : 'none';
      p.tag.className = `cook ${ready ? 'ok' : p.t >= FLIP[1] ? 'bad' : ''}`;
      p.tag.style.setProperty('--u', String(clamp(p.t / FLIP[0] / 0.8, 0, 1)));
      p.tag.textContent = ready ? (p.side ? 'Masak' : 'Balik') : p.t >= FLIP[1] ? 'Hangus' : '';
      this.pin(p.tag, p.x, KERB + TOP + 0.14 + h * 0.3, p.z);
    }
    this.hiss = hot ? 0.1 : 0;
    for (const m of this.piece) m.position.y = Math.max(m.userData.y, m.position.y - dt * 3.2);
    if (this.gone > 0) {
      const u = clamp((1.1 - this.gone) * 1.7 - 0.5, 0, 1);
      this.board.position.x = X + 0.55 + u * 0.7;
      this.board.position.y = KERB + TOP + 0.036 + Math.sin(u * Math.PI) * 0.16;
      if ((this.gone -= dt) <= 0) this.left > 0 ? this.order() : (this.board.visible = false);
    }
    this.wave = damp(this.wave, this.gone > 0 ? 1 : 0, 6, dt);
    k.player.stage(X + 0.1, KERB, Z - 0.62, 0, 'masak', dt, t, { k: this.press, steer: this.press > 0 ? 1 : -0.5 });
    this.guest.animate(this.wave > 0.4 ? 'cheer' : 'move', dt, t, 0);
    this.shoot(dt, X - 0.1, KERB + TOP + 0.98, Z + 1.55, X - 0.04, KERB + TOP + 0.12, Z - 0.12, 50);
    if (this.left <= 0 && this.gone <= 0 && !this.done) this.close();
  }
  private close() {
    const m = medalFor(this.sold, BURGER_MARKS);
    this.end({ medal: m, best: this.sold, big: `${this.sold} burgers`, note: m ? 'The queue was all the way to the mosque.' : 'Tap Balik when the bars turn green, then stack from the bottom of the slip.', wage: this.sold ? 8 + m * 3 : 3, tips: this.tips });
  }
  panel() {
    return cell('Masa', `${Math.ceil(this.left)} s`, this.left < 11 ? 'hot' : '') + cell('Burgers', String(this.sold)) + cell('Tips', `RM ${this.tips.toFixed(2)}`) + gauge('Patience', this.patience, this.patience > 0.55);
  }
}
