import * as THREE from 'three';
import { clamp } from '../../core/util';
import { waus } from '../../world/crafts';
import { cell, Desk, gauge, gear, medalFor, type Kit } from './act';

export const QUIZ_MARKS = [3, 4, 5] as const;
const X = 0, Y = -60, Z = 292, SEC = 12;
interface Q { prop: string; paint?: number; s: number; lift?: number; name: string; ask: string; a: [string, string, string]; fact: string }
/** The first answer is the right one; they are shuffled on the board. */
const BANK: Q[] = [
  { prop: 'wau', s: 1, name: 'Wau bulan', ask: 'Wau bulan is named after the shape of its tail. What shape?', a: ['A crescent moon', 'A full moon', 'A fish'], fact: 'Bulan means moon. It is the most famous kite of Kelantan.' },
  { prop: 'labu', paint: 0x22262b, s: 2.6, name: 'Labu sayong', ask: 'What is this black clay jar from Perak for?', a: ['Keeping water cool', 'Cooking rice', 'Storing rice'], fact: 'Clay lets a little water out, and that cools the rest.' },
  { prop: 'gasing', paint: 0xc21f33, s: 4, name: 'Gasing', ask: 'A champion gasing can keep spinning for how long?', a: ['About two hours', 'About two minutes', 'About a day'], fact: 'The best tops of Kelantan and Melaka weigh as much as a baby.' },
  { prop: 'congkak', s: 1.7, name: 'Congkak', ask: 'How many small holes are on each side of a congkak board?', a: ['Seven', 'Five', 'Ten'], fact: 'Seven for the village, one bigger one for your store.' },
  { prop: 'kompang', s: 3, lift: 0.5, name: 'Kompang', ask: 'The skin of a kompang is traditionally made of…', a: ['Goat skin', 'Fish skin', 'Banana leaf'], fact: 'You hear it leading the groom at Malay weddings.' },
  { prop: 'raga', s: 3.6, lift: 0.42, name: 'Bola raga', ask: 'What is a sepak raga ball woven from?', a: ['Rattan', 'Coconut leaf', 'Rubber'], fact: 'The game was played in the palaces of Melaka.' },
  { prop: 'bunga', paint: 0xe2383f, s: 4.4, name: 'Bunga raya', ask: 'What do the five petals of the bunga raya stand for?', a: ['The five principles of Rukun Negara', 'Five sultans', 'Five islands'], fact: 'It became the national flower in 1960.' },
  { prop: 'rafflesia', paint: 0xb8402e, s: 1.5, name: 'Rafflesia', ask: 'What does the biggest flower in the world smell of?', a: ['Rotting meat', 'Vanilla', 'Durian'], fact: 'The smell calls the flies that carry its pollen.' },
  { prop: 'periukkera', paint: 0x7fae4e, s: 2.8, name: 'Periuk kera', ask: 'What does a pitcher plant catch?', a: ['Insects', 'Monkeys', 'Birds'], fact: 'Its name means monkey pot, but monkeys only sip from it.' },
  { prop: 'tanglung', paint: 0xe2383f, s: 1.9, lift: 1.15, name: 'Tanglung', ask: 'On which full moon do children carry tanglung?', a: ['The eighth lunar month', 'The first lunar month', 'The last lunar month'], fact: 'The Mid-Autumn Festival is mooncake time.' },
  { prop: 'ketupat', paint: 0xb8c65a, s: 3.4, name: 'Ketupat', ask: 'What is a ketupat case woven from?', a: ['Young coconut leaves', 'Banana skins', 'Paper'], fact: 'The rice swells in the pot until it fills the case.' },
  { prop: 'diya', paint: 0xc4622e, s: 6, name: 'Diya', ask: 'Which festival is lit with rows of these oil lamps?', a: ['Deepavali', 'Wesak Day', 'Gawai'], fact: 'Deepavali means a row of lights.' },
  { prop: 'kantan', paint: 0xf28aa0, s: 1.6, name: 'Bunga kantan', ask: 'Which dish is never the same without bunga kantan?', a: ['Asam laksa', 'Roti canai', 'Satay'], fact: 'The torch ginger bud is sliced thin and scattered on top.' },
  { prop: 'satay', s: 3.4, name: 'Satay', ask: 'Which town in Selangor is famous for satay?', a: ['Kajang', 'Klang', 'Sepang'], fact: 'Stalls there have been fanning charcoal for a hundred years.' },
  { prop: 'durian', paint: 0x8d9a4a, s: 1.9, name: 'Durian', ask: 'Musang King is a kind of…', a: ['Durian', 'Wild cat', 'Kite'], fact: 'It is registered as clone D197.' },
];

/** Muzium Negara: five exhibits, five questions, one glass case. */
export class Muzium extends Desk {
  indoors = true;
  n = 0;
  right = 0;
  private list: Q[];
  private order: number[] = [];
  private timer = 1;
  private wait = 0;
  private chosen = -1;
  private stand = new THREE.Group();
  private grow = 0;

  constructor(k: Kit) {
    super(k, 'quiz', {});
    this.quiet = true;
    this.focus.set(X, Y, Z);
    this.list = [...BANK].sort(() => this.rng.range(-1, 1)).slice(0, 5);
    // A hall in warm wood and cream, after the palace outside
    const wood = this.mat(0x6b3f22, 0.45), cream = this.mat(0xe9dcc3, 0.9), gold = this.mat(0xd9a441, 0.3, 0.8), floor = this.mat(0xb79c7c, 0.16);
    this.box(16, 0.2, 14, floor, X, Y - 0.2, Z);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) this.box(1.78, 0.004, 1.75, this.mat(0x8f7657, 0.16), X - 7.1 + i * 1.78, Y, Z - 6.1 + j * 1.75);
    this.box(16, 5.4, 0.3, cream, X, Y, Z - 5);
    for (const s of [-1, 1]) this.box(0.3, 5.4, 14, cream, X + s * 6.4, Y, Z);
    this.box(16, 0.3, 14, 0x4a2d1a, X, Y + 5.2, Z);
    this.box(16, 1.1, 0.12, wood, X, Y, Z - 4.8);
    this.box(16, 0.08, 0.2, gold, X, Y + 1.1, Z - 4.76);
    for (let i = -2; i <= 2; i++) {
      if (i) this.box(0.42, 5.2, 0.42, wood, X + i * 2.7, Y, Z - 4.7), this.box(0.6, 0.18, 0.6, gold, X + i * 2.7, Y + 4.7, Z - 4.7), this.box(0.6, 0.24, 0.6, gold, X + i * 2.7, Y, Z - 4.7);
      this.box(0.14, 0.24, 12, 0x3a2213, X + i * 2.7, Y + 4.98, Z);
    }
    // Songket panel behind the case
    const cv = document.createElement('canvas'), g = cv.getContext('2d')!;
    cv.width = 512;
    cv.height = 384;
    g.fillStyle = '#6e1423';
    g.fillRect(0, 0, 512, 384);
    g.strokeStyle = g.fillStyle = '#e2b04a';
    g.lineWidth = 3;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
      const px = 32 + x * 64, py = 32 + y * 64;
      g.save();
      g.translate(px, py);
      g.rotate(Math.PI / 4);
      g.strokeRect(-17, -17, 34, 34);
      g.fillRect(-7, -7, 14, 14);
      g.restore();
      for (let q = 0; q < 4; q++) g.fillRect(px + Math.cos((q * Math.PI) / 2) * 30 - 2.5, py + Math.sin((q * Math.PI) / 2) * 30 - 2.5, 5, 5);
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    const pan = this.own(new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3), this.mat(0xffffff, 0.6, 0.15, { map: tx })));
    pan.position.set(X, Y + 2.85, Z - 4.63);
    this.box(4.5, 0.1, 0.1, gold, X, Y + 4.36, Z - 4.6);
    this.box(4.5, 0.1, 0.1, gold, X, Y + 1.24, Z - 4.6);
    // Plinth and case
    this.box(1.3, 0.12, 1.3, 0x2b1a10, X, Y, Z - 1.6);
    this.box(1.12, 0.92, 1.12, wood, X, Y + 0.12, Z - 1.6);
    this.box(1.24, 0.07, 1.24, gold, X, Y + 1.04, Z - 1.6);
    const glass = this.own(new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.4, 1.12).translate(0, 0.7, 0), this.mat(0xe8f6ff, 0.02, 0, { transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 2 })));
    glass.position.set(X, Y + 1.11, Z - 1.6);
    glass.castShadow = false;
    this.stand.position.set(X, Y + 1.12, Z - 1.6);
    this.root.add(this.stand);
    for (const [x, y, z, p] of [[0, 4.6, 1.2, 60], [-3.4, 3.6, -1.6, 26], [3.4, 3.6, -1.6, 26]] as const) {
      const l = new THREE.PointLight(0xffe2b0, p, 14, 1.7);
      l.position.set(X + x, Y + y, Z + z);
      this.root.add(l);
    }
    this.person(X + 3.1, Y, Z - 2.6, -2.4, 14);
    this.el.innerHTML = '<div class="ask"></div>';
    this.show();
  }
  private show() {
    const q = this.list[this.n];
    this.order = [0, 1, 2].sort(() => this.rng.range(-1, 1));
    this.timer = 1;
    this.chosen = -1;
    this.grow = 0;
    for (const o of [...this.stand.children]) o.removeFromParent();
    let o: THREE.Object3D;
    if (q.prop === 'wau') {
      o = waus([{ x: 0, y: 0.62, z: 0, rot: 0, h: 1.15 }]);
      o.traverse((m) => (m.userData.shared = true));
    } else o = gear(this.k, q.prop, q.paint ?? 0xffffff);
    if (q.prop !== 'wau') o.scale.setScalar(q.s), (o.position.y = q.lift ?? 0.01);
    this.stand.add(o);
    this.el.querySelector('.ask')!.innerHTML = `<small>${this.n + 1} of 5: ${q.name}</small><p>${q.ask}</p><div class="dk">${this.order.map((i) => `<button data-k="${i}"><b>${q.a[i]}</b></button>`).join('')}</div>`;
  }
  protected tap(k: string) {
    if (this.chosen >= 0 || this.wait > 0) return;
    this.answer(Number(k));
  }
  private answer(i: number) {
    const q = this.list[this.n], ok = i === 0;
    this.chosen = Math.max(0, i);
    this.wait = 2.6;
    if (ok) this.right++;
    this.k.sound.play(ok ? 'check' : 'deny');
    this.el.querySelectorAll<HTMLElement>('.dk [data-k]').forEach((b) => b.classList.add(b.dataset.k === '0' ? 'yes' : b.dataset.k === String(i) ? 'no' : 'dim'));
    this.shout(ok ? 'Betul!' : i < 0 ? 'Masa tamat' : 'Bukan', q.fact, ok ? 'bank' : 'fail', 2.5);
  }
  step(dt: number, live: boolean) {
    const k = this.k, t = this.t;
    this.tidy(dt);
    this.grow = Math.min(1, this.grow + dt * 2.6);
    this.stand.scale.setScalar(0.6 + 0.4 * (1 - (1 - this.grow) ** 3));
    this.stand.rotation.y = t * 0.7;
    if (live) {
      if (this.wait > 0) {
        if ((this.wait -= dt) <= 0) ++this.n < 5 ? this.show() : this.close();
      } else if ((this.timer -= dt / SEC) <= 0) this.answer(-1);
    }
    k.player.stage(X - 1.35, Y, Z - 0.5, 2.35, this.wait > 0 && this.chosen === 0 && this.right ? 'cheer' : 'move', dt, t, {});
    this.shoot(dt, X + 0.55, Y + 1.95, Z + 2.5, X + 0.15, Y + 1.28, Z - 1.6, 50, 4);
  }
  private close() {
    const m = medalFor(this.right, QUIZ_MARKS);
    this.end({ medal: m, best: this.right, big: `${this.right} of 5`, note: m === 3 ? 'The curator wants to know if you need a job.' : 'The exhibits change every visit. Read the cards, then come again.' });
  }
  panel() {
    return cell('Exhibit', `${Math.min(5, this.n + 1)}/5`) + cell('Right', String(this.right)) + gauge('Masa', clamp(this.timer, 0, 1), this.timer > 0.4);
  }
}
