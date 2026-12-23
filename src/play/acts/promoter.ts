import * as THREE from 'three';
import { clamp, damp } from '../../core/util';
import { KERB } from '../../world/layout';
import { type Humanoid } from '../humanoid';
import { cell, Desk, medalFor, type Kit } from './act';

export const PROMO_MARKS = [10, 17, 24] as const;
/** Three streams of shoppers come down the pavement toward him. */
const X = 147, LANES = [107.4, 109.1, 110.8], FAR = 26, LONG = 55;
type Mood = 'nak' | 'fon' | 'laju' | 'vip';
const MOODS: Record<Mood, { c: string; v: [number, number] }> = { nak: { c: '#2fbf71', v: [1.5, 1.9] }, fon: { c: '#f2b40f', v: [1.1, 1.4] }, laju: { c: '#e2383f', v: [2.9, 3.5] }, vip: { c: '#b06bff', v: [1.7, 2] } };
interface Pax { man: Humanoid; tag: THREE.Sprite; mood: Mood; lane: number; x: number; v: number; got: number; live: boolean }

/** Promoter shift in Bukit Bintang: read the faces, and hand the flyer to people who want one. */
export class Promoter extends Desk {
  left = LONG;
  given = 0;
  chain = 0;
  best = 0;
  tips = 0;
  lane = 1;
  private z = LANES[1];
  private pax: Pax[] = [];
  private next = 0.2;
  private reach = 0;
  private push = 0;
  private faces: Record<Mood, THREE.SpriteMaterial>;
  private flyer: THREE.Mesh;

  constructor(k: Kit) {
    super(k, 'promo', { a: ['list', 'Bagi'], stick: true });
    this.focus.set(X, KERB, LANES[1]);
    this.faces = Object.fromEntries((Object.keys(MOODS) as Mood[]).map((m) => [m, new THREE.SpriteMaterial({ map: face(m), depthWrite: false, transparent: true })])) as Record<Mood, THREE.SpriteMaterial>;
    for (let i = 0; i < 9; i++) {
      const man = this.person(X + 99, KERB, LANES[1], -Math.PI / 2, i * 5 + 2), tag = new THREE.Sprite(this.faces.nak);
      tag.scale.setScalar(0.62);
      this.root.add(tag);
      this.pax.push({ man, tag, mood: 'nak', lane: 1, x: 0, v: 1, got: 0, live: false });
    }
    this.flyer = this.own(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.21, 0.006), this.mat(0xffc61a, 0.5)));
    this.el.innerHTML = `<div class="moods">${[['nak', 'Give'], ['fon', 'Wait, then give'], ['laju', 'Leave alone'], ['vip', 'Worth three']].map(([m, w]) => `<span><i style="background:${MOODS[m as Mood].c}"></i>${w}</span>`).join('')}</div>`;
  }
  private spawn() {
    const p = this.pax.find((q) => !q.live);
    if (!p) return;
    const r = this.rng.range(0, 1), late = 1 - this.left / LONG;
    p.mood = r < 0.5 - late * 0.06 ? 'nak' : r < 0.67 ? 'fon' : r < 0.93 ? 'laju' : 'vip';
    // Never two side by side at the same moment in the same lane
    const free = [0, 1, 2].filter((l) => !this.pax.some((q) => q.live && q.lane === l && q.x > FAR - 4));
    p.lane = free.length ? this.rng.pick(free) : this.rng.int(0, 2);
    p.v = this.rng.range(...MOODS[p.mood].v) * (1.25 + late * 0.75);
    p.x = FAR;
    p.got = 0;
    p.live = true;
    p.tag.material = this.faces[p.mood];
  }
  private give() {
    this.reach = 1;
    const p = this.pax.filter((q) => q.live && !q.got && q.lane === this.lane && q.x > -0.6 && q.x < 2.7).sort((a, b) => a.x - b.x)[0], S = this.k.sound;
    if (!p) return S.play('whoosh');
    if (p.mood === 'laju' || (p.mood === 'fon' && p.x > 1.35)) {
      p.got = -1;
      this.chain = 0;
      S.play('deny');
      this.push = 1;
      return this.shout(p.mood === 'laju' ? 'Nak cepat lah!' : 'Hm? Tak nak.', p.mood === 'laju' ? 'Red faces are in a hurry' : 'Wait until they look up, right in front of you', 'fail', 0.9);
    }
    const n = p.mood === 'vip' ? 3 : 1;
    p.got = 1;
    this.given += n;
    this.chain++;
    this.best = Math.max(this.best, this.chain);
    const tip = p.mood === 'vip' ? 1.5 : this.chain % 5 === 0 ? 1 : 0;
    this.tips += tip;
    S.play(tip ? 'coin' : 'check');
    this.shout(p.mood === 'vip' ? 'Wah, borong!' : ['Terima kasih!', 'Menarik!', 'Boleh, boleh'][this.given % 3], this.chain > 2 ? `${this.chain} in a row${tip ? `, RM ${tip.toFixed(2)} bonus` : ''}` : '', 'bank', 0.7);
  }
  private flicked = 0;
  step(dt: number, live: boolean) {
    const k = this.k, i = k.input, t = this.t, going = live && this.left > 0;
    this.tidy(dt);
    if (going) {
      this.left = Math.max(0, this.left - dt);
      if ((this.next -= dt) <= 0) (this.spawn(), (this.next = this.rng.range(0.75, 1.25) - (1 - this.left / LONG) * 0.38));
      // One push of the stick is one lane; screen right is south
      const s = i.x > 0.45 ? 1 : i.x < -0.45 ? -1 : 0;
      if (s !== this.flicked) {
        this.flicked = s;
        if (s) (this.lane = clamp(this.lane + s, 0, 2)), k.sound.play('step');
      }
      if (i.take('jump')) this.give();
    }
    const gz = LANES[this.lane], v = (gz - this.z) * 9;
    this.z = damp(this.z, gz, 9, dt);
    this.reach = Math.max(0, this.reach - dt * 3.4);
    this.push = Math.max(0, this.push - dt * 3);
    k.player.stage(X - this.push * 0.3, KERB, this.z, Math.PI / 2 + clamp(v * 0.05, -0.5, 0.5) * -1, 'lambai', dt, t, { k: this.reach > 0.05 ? 1 : 0, steer: 0 });
    this.flyer.position.set(X + 0.34 + Math.sin(this.reach * Math.PI) * 0.26, KERB + 1.2, this.z + 0.12);
    this.flyer.rotation.set(-0.3, Math.PI / 2, 0);
    for (const p of this.pax) {
      p.man.root.visible = p.tag.visible = p.live;
      if (!p.live) continue;
      if (live) p.x -= p.v * dt;
      if (p.x < -7) p.live = false;
      // They step aside as they reach him
      const side = clamp(1 - Math.abs(p.x - 0.1) / 2.4, 0, 1) * (p.lane === this.lane ? 0.8 : 0) * (p.lane === 2 ? 1 : p.lane === 0 ? -1 : p.man.root.id % 2 ? 1 : -1), z = LANES[p.lane] + side;
      p.man.root.position.set(X + p.x + 0.55, KERB, z);
      p.man.animate(p.mood === 'fon' && p.x > 1.35 && !p.got ? 'eat' : 'move', dt, t, live ? p.v : 0);
      if (p.mood === 'fon' && p.x > 1.35) p.man.root.position.y = KERB + Math.abs(Math.sin(t * p.v * 2.4)) * 0.02;
      p.tag.position.set(X + p.x + 0.55, KERB + 2.12 + Math.sin(t * 4 + p.lane) * 0.03, z);
      p.tag.visible = !p.got && p.x > -0.8;
    }
    this.shoot(dt, X - 4.6, 2.75, LANES[1] + (this.z - LANES[1]) * 0.35, X + 5, 1.1, LANES[1] + (this.z - LANES[1]) * 0.2, 54, 6);
    if (this.left <= 0 && !this.done) this.close();
  }
  private close() {
    const m = medalFor(this.given, PROMO_MARKS);
    this.end({ medal: m, best: this.given, big: `${this.given} flyers`, note: m ? `Longest streak: ${this.best}. The shop is full.` : 'Green faces want a flyer. Move into their lane early and tap as they reach you.', wage: this.given ? 7 + m * 2 : 3, tips: this.tips });
  }
  panel() {
    return cell('Masa', `${Math.ceil(this.left)} s`, this.left < 11 ? 'hot' : '') + cell('Flyers', String(this.given)) + cell('Streak', String(this.chain)) + cell('Bonus', `RM ${this.tips.toFixed(2)}`);
  }
  dispose() {
    for (const m of Object.values(this.faces)) m.map?.dispose(), m.dispose();
    super.dispose();
  }
}
/** Round face with a mood, drawn once per shift. */
function face(m: Mood) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 128;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(64, 60, 58, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(48, 108);
  g.lineTo(64, 128);
  g.lineTo(80, 108);
  g.fill();
  g.fillStyle = MOODS[m].c;
  g.beginPath();
  g.arc(64, 60, 50, 0, 7);
  g.fill();
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = 9;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (m === 'fon') {
    g.roundRect(45, 28, 38, 64, 8);
    g.stroke();
    g.beginPath();
    g.arc(64, 81, 3.5, 0, 7);
    g.fill();
  } else if (m === 'vip') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 15 : 36;
      i ? g.lineTo(64 + Math.cos(a) * r, 61 + Math.sin(a) * r) : g.moveTo(64 + Math.cos(a) * r, 61 + Math.sin(a) * r);
    }
    g.fill();
  } else {
    g.arc(46, 48, 6, 0, 7);
    g.arc(82, 48, 6, 0, 7);
    g.fill();
    g.beginPath();
    m === 'nak' ? g.arc(64, 62, 24, 0.35, Math.PI - 0.35) : g.arc(64, 98, 24, Math.PI + 0.5, -0.5);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
