import * as THREE from 'three';
import { clamp, dampAngle } from '../../core/util';
import { KERB } from '../../world/layout';
import { cell, Desk, gauge, gear, keys, medalFor, type Kit } from './act';

export const MAMAK_MARKS = [8, 12, 15] as const;
const DISHES = [
  { k: 'gelas', name: 'Teh tarik', say: 'Teh tarik satu!' }, { k: 'milo', name: 'Koko ais', say: 'Koko ais, kaw!' }, { k: 'roti', name: 'Roti canai', say: 'Roti satu, banjir!' },
  { k: 'maggi', name: 'Mee goreng', say: 'Mee goreng, pedas!' }, { k: 'nasilemak', name: 'Nasi lemak', say: 'Nasi lemak, telur mata!' }, { k: 'satay', name: 'Satay', say: 'Satay sepuluh!' },
];
/** Seats round four of the mamak's tables: where they sit, and where the waiter stands. */
const SEATS = [[83, 88.5], [89, 88.5], [95, 88.5], [86.4, 93], [92.4, 93]].map(([x, z], i) => ({ x: x + (i % 2 ? 0.95 : -0.95), z: z - 0.1, tx: x, tz: z, a: i % 2 ? -Math.PI / 2 : Math.PI / 2 }));
const HOME = { x: 89, z: 96.2 }, ROUNDS = [2, 3, 3, 4, 4];

/** Mamak waiter: five tables shout at once, and he writes nothing down. */
export class Waiter extends Desk {
  round = 0;
  right = 0;
  asked = 0;
  tips = 0;
  phase: 'call' | 'serve' | 'rest' = 'rest';
  /** Who ordered what this round, and the order he visits them. */
  calls: { seat: number; dish: number; ok?: boolean }[] = [];
  now = 0;
  private wait = 0.4;
  private timer = 1;
  private x = HOME.x;
  private z = HOME.z;
  private face = Math.PI;
  private speed = 0;
  private tray: THREE.Mesh;
  private plate: THREE.Mesh | null = null;
  private left: THREE.Mesh[] = [];
  private folk;
  private bub: HTMLElement[] = [];
  private happy = [0, 0, 0, 0, 0];

  constructor(k: Kit) {
    super(k, 'mamak');
    this.focus.set(89, KERB, 92);
    this.folk = SEATS.map((s, i) => {
      const h = this.person(s.x, KERB, s.z, s.a, i * 13 + this.rng.int(0, 40)), st = this.own(gearStool(this));
      st.position.set(s.x, KERB, s.z);
      h.snap('sit');
      return h;
    });
    this.tray = gear(k, 'dulang');
    this.root.add(this.tray);
    this.el.innerHTML = keys(DISHES.map((d) => ({ k: d.k, name: d.name, img: k.pics.prop(d.k, 0x2f5d50) })));
    this.bub = SEATS.map(() => {
      const b = document.createElement('div');
      b.className = 'bub';
      b.hidden = true;
      this.el.append(b);
      return b;
    });
  }
  stool() {
    return this.mat(0xd3222a, 0.45);
  }
  private begin() {
    const n = ROUNDS[this.round], seats = [0, 1, 2, 3, 4].sort(() => this.rng.range(-1, 1)).slice(0, n);
    for (const m of this.left) m.removeFromParent();
    this.left = [];
    this.calls = seats.map((seat) => ({ seat, dish: this.rng.int(0, DISHES.length - 1) }));
    // Nobody orders the same thing twice in a small round, so every answer matters
    if (n < 4) this.calls.forEach((c, i) => { while (this.calls.slice(0, i).some((q) => q.dish === c.dish)) c.dish = (c.dish + 1) % DISHES.length; });
    this.phase = 'call';
    this.now = 0;
    this.wait = 0;
    this.el.classList.add('shut');
  }
  private bubble(seat: number, html: string, cls = '') {
    const b = this.bub[seat];
    b.hidden = !html;
    b.className = 'bub ' + cls;
    b.innerHTML = html;
  }
  protected tap(k: string) {
    if (this.phase !== 'serve') return;
    const c = this.calls[this.now], i = DISHES.findIndex((d) => d.k === k);
    if (!c || c.ok !== undefined || i < 0) return;
    this.asked++;
    c.ok = i === c.dish;
    this.plate = gear(this.k, k);
    this.plate.scale.setScalar(1.35);
    this.root.add(this.plate);
    this.k.sound.play(c.ok ? 'check' : 'deny');
    const d = DISHES[c.dish];
    this.bubble(c.seat, c.ok ? `<img src="${this.k.pics.prop(d.k, 0x2f5d50)}" alt=""/><b>Betul!</b>` : `<img src="${this.k.pics.prop(d.k, 0x2f5d50)}" alt=""/><b>Saya order ${d.name.toLowerCase()}!</b>`, c.ok ? 'ok' : 'bad');
    if (c.ok) {
      const tip = this.timer > 0.55 ? 1 : 0.5;
      this.right++;
      this.tips += tip;
      this.happy[c.seat] = 1.6;
      this.shout('Betul!', `Tip RM ${tip.toFixed(2)}`, 'bank', 0.8);
    } else this.shout('Alamak!', `That was ${d.name.toLowerCase()}`, 'fail', 1.2);
    this.wait = c.ok ? 1 : 1.5;
  }
  step(dt: number, live: boolean) {
    const k = this.k, t = this.t;
    this.tidy(dt);
    let gx = HOME.x, gz = HOME.z;
    if (live) {
      if (this.phase === 'rest') {
        if ((this.wait -= dt) <= 0) this.round < ROUNDS.length ? this.begin() : this.close();
      } else if (this.phase === 'call') {
        if ((this.wait -= dt) <= 0) {
          for (let i = 0; i < 5; i++) this.bubble(i, '');
          const c = this.calls[this.now++];
          if (c) {
            const d = DISHES[c.dish];
            this.bubble(c.seat, `<img src="${k.pics.prop(d.k, 0x2f5d50)}" alt=""/><b>${d.say}</b>`);
            k.sound.play('ui');
            this.wait = 1.75 - this.round * 0.12;
          } else {
            this.phase = 'serve';
            this.now = 0;
            this.timer = 1;
            // He does not go round in the order they shouted
            if (this.round) this.calls.sort(() => this.rng.range(-1, 1));
            this.el.classList.remove('shut');
            this.bubble(this.calls[0].seat, '<b>?</b>', 'ask');
          }
        }
      } else {
        const c = this.calls[this.now], s = SEATS[c.seat];
        (gx = s.tx - Math.sign(s.x - s.tx) * 0.2), (gz = s.tz + 1.25);
        if (c.ok === undefined) {
          if ((this.timer -= dt / (7 - this.round * 0.5)) <= 0) this.tap(DISHES[(c.dish + 1) % DISHES.length].k);
        } else if ((this.wait -= dt) <= 0) {
          if (this.plate) (this.plate.position.set(s.tx, KERB + 0.76, s.tz + 0.15), this.left.push(this.plate), (this.plate = null));
          this.bubble(c.seat, '');
          this.timer = 1;
          if (++this.now >= this.calls.length) {
            const all = this.calls.every((q) => q.ok);
            if (all) (this.tips += 1), this.shout('Semua betul!', 'Extra RM 1.00 from the boss', 'bank', 1.4), k.sound.play('clap');
            this.phase = 'rest';
            this.wait = 1.5;
            this.round++;
            this.el.classList.add('shut');
          } else this.bubble(this.calls[this.now].seat, '<b>?</b>', 'ask');
        }
      }
    }
    // Walk round the tables, never through them
    const dx = gx - this.x, dz = gz - this.z, d = Math.hypot(dx, dz), v = Math.min(5.2, d * 5);
    this.speed = v;
    if (d > 0.05) {
      this.x += (dx / d) * v * dt;
      this.z += (dz / d) * v * dt;
    }
    const s = this.phase === 'serve' ? SEATS[this.calls[this.now].seat] : null;
    this.face = dampAngle(this.face, d > 0.5 ? Math.atan2(dx, dz) : s ? Math.atan2(s.x - this.x, s.z - this.z) : Math.PI, 9, dt);
    k.player.stage(this.x, KERB, this.z, this.face, 'hidang', dt, t, { speed: v });
    const f = 0.42, tx = this.x + Math.sin(this.face) * f, tz = this.z + Math.cos(this.face) * f;
    this.tray.position.set(tx, KERB + 1.14, tz);
    if (this.plate) this.plate.position.set(tx, KERB + 1.16, tz);
    SEATS.forEach((q, i) => {
      this.happy[i] = Math.max(0, this.happy[i] - dt);
      this.folk[i].animate('sit', dt, t + i, 0);
      this.folk[i].root.position.y = KERB + Math.abs(Math.sin(this.happy[i] * 9)) * 0.05 * clamp(this.happy[i], 0, 1);
      if (!this.bub[i].hidden) this.pin(this.bub[i], q.x, KERB + 1.62, q.z);
    });
    this.shoot(dt, 89, 3.15, 97.6, 89, 0.45, 90.2, 64);
  }
  private close() {
    const total = ROUNDS.reduce((a, b) => a + b, 0), m = medalFor(this.right, MAMAK_MARKS);
    this.end({ medal: m, best: this.right, big: `${this.right} of ${total} right`, note: m ? 'Boss says: "This boy has a computer inside his head."' : 'Say each order to yourself as they shout, then match the face to the food.', wage: 9 + m * 3, tips: this.tips });
  }
  panel() {
    return cell('Round', `${Math.min(ROUNDS.length, this.round + 1)}/${ROUNDS.length}`) + cell('Right', String(this.right)) + cell('Tips', `RM ${this.tips.toFixed(2)}`) + (this.phase === 'serve' ? gauge('Hurry', this.timer, this.timer > 0.55) : cell('', this.phase === 'call' ? 'Listen!' : 'Ready?'));
  }
}
/** Red plastic stool. */
function gearStool(w: Waiter) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0.44], [0.16, 0.44], [0.175, 0.425], [0.17, 0.4], [0.2, 0.02], [0.215, 0], [0.19, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 28), w.stool()));
  return g;
}
