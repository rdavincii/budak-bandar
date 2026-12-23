import * as THREE from 'three';
import { clamp, damp, TAU } from '../../core/util';
import { KERB } from '../../world/layout';
import { Humanoid } from '../humanoid';
import { Act, cell, gear, medalFor, type Kit } from './act';
import { chart, type Beat, type Hit, type Song } from './songs';

const X = -317, Z = 159.4;
/** Seconds a note takes to fall. */
const FALL = 1.7;
const PERFECT = 0.07, GOOD = 0.15;
const KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
/** Places in the half circle, closest first. */
const CROWD = [[-2.1, -2.6], [2.2, -2.4], [-2.7, -1.2], [2.8, -1], [-1.9, -4], [2.1, -3.9], [-3.2, -2.6], [3.3, -2.3], [-2.9, 0.4], [3, 0.6], [-3.3, -4.1], [3.4, -3.9]].map(([x, z]) => ({ x: X + x, z: Z + z, a: Math.atan2(-x, -z), from: [X + x * 1.2 + Math.sign(x) * 1.5, Z + z - 9] as [number, number] }));

interface Note extends Hit { el: HTMLElement | null; got: boolean }

/** Busking on Kasturi Walk: tap the pads as the notes land and the tune plays from your own fingers. */
export class Busk extends Act {
  readonly hits: Note[];
  private beats: Beat[];
  private length: number;
  T = -2;
  private bi = 0;
  private ni = 0;
  private sum = 0;
  private stray = 0;
  streak = 0;
  private top = 0;
  private el: HTMLElement;
  private lanes: { el: HTMLElement; pad: HTMLElement; word: HTMLElement; free: HTMLElement[] }[] = [];
  private strum = 0;
  private drum = 0;
  private bend = 0;
  private pal: Humanoid;
  private stamp = 0;
  private off: (() => void)[] = [];
  private coins: THREE.InstancedMesh;
  private flying: { t: number; x: number; z: number; tx: number; tz: number; s: number }[] = [];
  private quavers: { s: THREE.Sprite; t: number; x: number; z: number }[] = [];
  private audience = 3;
  private tail = 0;

  constructor(k: Kit, readonly song: Song) {
    super(k);
    this.quiet = true;
    this.focus.set(X, KERB, Z);
    const c = chart(song);
    this.hits = c.hits.map((h) => ({ ...h, el: null, got: false }));
    this.beats = c.beats;
    this.length = c.end;
    const g = gear(k, 'gitar');
    g.position.set(-0.02, 1.09, 0.2);
    g.rotation.set(0, -0.2, 0.2, 'YZX');
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.83, 3).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8e4da }));
      s.position.set(0.2, -0.021 + i * 0.0084, 0.0745);
      s.userData.own = true;
      g.add(s);
    }
    k.player.human.chest.add(g);
    this.pal = new Humanoid({ top: 'melayu', head: 'songkok', low: 'jeans', shoe: 'putih', board: 'maple', bike: 'sewa', kart: 'red' }, 0xa9744f);
    const d = gear(k, 'kompang');
    d.position.set(0.1, 1.17, 0.25);
    d.rotation.y = -0.35;
    this.pal.chest.add(d);
    this.pal.root.position.set(X + 1.35, KERB, Z + 0.55);
    this.pal.root.rotation.y = Math.PI + 0.25;
    this.pal.snap('kompang');
    this.root.add(this.pal.root);
    this.root.add(guitarCase(k));

    const cg = new THREE.CylinderGeometry(0.075, 0.075, 0.016, 18);
    this.coins = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 0.85, roughness: 0.3, envMap: k.world.mats.gloss.envMap }), 60);
    this.coins.userData.own = true;
    this.coins.count = 0;
    this.coins.frustumCulled = false;
    this.root.add(this.coins);
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: quaver(i % 2), color: [0xffc61a, 0xff7fb0, 0x7df0ab, 0x7cc8ff][i % 4], transparent: true, depthWrite: false }));
      s.visible = false;
      this.root.add(s);
      this.quavers.push({ s, t: 9, x: 0, z: 0 });
    }
    k.world.crowd.gather(CROWD.slice(0, this.audience));

    this.el = document.createElement('div');
    this.el.className = 'lanes';
    this.el.innerHTML = [0, 1, 2, 3].map((i) => `<div class="lane l${i}"><i class="track"></i><b></b><button class="hit" aria-label="Pad ${i + 1}"><kbd>${KEYS[i].slice(3)}</kbd></button></div>`).join('');
    k.hud.setAct({});
    k.hud.act(this.el);
    this.el.querySelectorAll<HTMLElement>('.lane').forEach((el, i) => {
      const pad = el.querySelector<HTMLElement>('.hit')!;
      this.lanes.push({ el, pad, word: el.querySelector('b')!, free: [] });
      // The whole lane counts: thumbs rarely land dead on the pad
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.press(i);
      });
    });
    const key = (e: KeyboardEvent) => {
      const i = KEYS.indexOf(e.code);
      if (i >= 0 && !e.repeat && k.input.enabled) this.press(i);
    };
    addEventListener('keydown', key);
    this.off.push(() => removeEventListener('keydown', key));
  }

  /** Song position right now, between frames too. */
  private get now() {
    return this.T + Math.min(0.05, (performance.now() - this.stamp) / 1000);
  }
  press(lane: number, at = this.now) {
    const L = this.lanes[lane];
    L.pad.classList.remove('on');
    void L.pad.offsetWidth;
    L.pad.classList.add('on');
    if (this.hold > 0 || this.done || this.T < -GOOD) return;
    let best: Note | null = null, d = GOOD;
    for (let i = this.ni; i < this.hits.length && this.hits[i].t < at + GOOD; i++) {
      const n = this.hits[i], e = Math.abs(n.t - at);
      if (!n.got && n.lane === lane && e <= d) (d = e), (best = n);
    }
    if (!best) {
      this.stray++;
      this.k.sound.note('tak', 0, 0, 0.5);
      return;
    }
    best.got = true;
    const good = d <= PERFECT;
    this.sum += good ? 1 : 0.6;
    this.streak++;
    this.top = Math.max(this.top, this.streak);
    this.strum = 1;
    this.bend = lane / 3;
    this.k.sound.note('gitar', best.midi, 0, good ? 1 : 0.75);
    this.word(lane, good ? 'Ngam!' : 'Boleh', good ? 'p' : 'g');
    if (best.el) this.drop(best, true);
    if (good) this.sing(lane);
    if (this.streak % 8 === 0) this.tip();
    if (this.streak === 20 || this.streak === 45) {
      this.k.sound.play('clap');
      this.k.hud.combo(this.streak === 20 ? 'Meriah!' : 'Padu gila!', `${this.streak} notes in a row`, 'bank');
      setTimeout(() => this.k.hud.combo('', '', 'off'), 1500);
    }
    const want = Math.min(CROWD.length, 3 + Math.floor(this.top / 5));
    if (want > this.audience) this.k.world.crowd.gather(CROWD.slice(0, (this.audience = want)));
  }
  private word(lane: number, s: string, c: string) {
    const w = this.lanes[lane].word;
    w.textContent = s;
    w.className = '';
    void w.offsetWidth;
    w.className = c;
  }
  private drop(n: Note, hit: boolean) {
    const el = n.el!, L = this.lanes[n.lane];
    n.el = null;
    el.classList.add(hit ? 'pop' : 'gone');
    setTimeout(() => {
      el.hidden = true;
      L.free.push(el);
    }, 160);
  }
  private sing(lane: number) {
    const q = this.quavers.reduce((a, b) => (a.t > b.t ? a : b));
    q.t = 0;
    q.x = X - 0.5 + lane * 0.3;
    q.z = Z - 0.3;
  }
  private tip() {
    const c = CROWD[Math.floor(Math.random() * this.audience)], i = this.flying.length;
    if (i < 60) this.flying.push({ t: 0, x: c.x, z: c.z, tx: X - 1.18 + ((i * 37) % 21) / 60, tz: Z - 0.95 + ((i * 53) % 17) / 70, s: i });
  }

  step(dt: number, live: boolean) {
    const k = this.k, t = this.t;
    this.stamp = performance.now();
    if (live) this.T += dt;
    const T = this.T;
    // The band is written ahead of time, a moment before it sounds
    while (live && this.bi < this.beats.length && this.beats[this.bi].t < T + 0.13) {
      const b = this.beats[this.bi++];
      k.sound.note(b.kind, b.midi, b.t - T, b.vol);
      if (b.kind === 'dum' || b.kind === 'tak') setTimeout(() => (this.drum = 1), Math.max(0, (b.t - T) * 1000));
    }
    // Notes on the lanes
    const h = this.lanes[0].el.clientHeight || 300, land = h - 46;
    for (let i = this.ni; i < this.hits.length; i++) {
      const n = this.hits[i];
      if (n.t > T + FALL) break;
      if (n.got) continue;
      if (T - n.t > GOOD) {
        n.got = true;
        this.streak = 0;
        if (n.el) this.drop(n, false);
        this.word(n.lane, 'Alamak', 'm');
        continue;
      }
      if (!n.el) {
        const L = this.lanes[n.lane];
        let e = L.free.pop();
        if (!e) {
          e = document.createElement('i');
          L.el.append(e);
        }
        e.className = 'note';
        e.hidden = false;
        n.el = e;
      }
      const u = 1 - (n.t - T) / FALL;
      n.el.style.transform = `translate3d(-50%, ${(-24 + (land + 24) * u).toFixed(1)}px, 0) scale(${(0.72 + 0.28 * Math.min(1, u)).toFixed(3)})`;
    }
    while (this.ni < this.hits.length && this.hits[this.ni].got) this.ni++;

    this.strum = Math.max(0, this.strum - dt * 5);
    this.drum = Math.max(0, this.drum - dt * 6);
    const over = T > this.length + 0.6;
    k.player.stage(X, KERB, Z, Math.PI + 0.12, over ? 'cheer' : 'gitar', dt, t, { k: this.strum, steer: this.bend });
    this.pal.animate('kompang', dt, t, 0, 0, this.drum);
    k.world.crowd.glee = damp(k.world.crowd.glee, over ? 1 : clamp(this.streak / 24, 0, 1), 2, dt);

    // Tips land in the open case
    const o = this.o;
    this.coins.count = this.flying.length;
    this.flying.forEach((c, i) => {
      c.t = Math.min(1, c.t + dt * 1.6);
      const u = c.t;
      o.position.set(c.x + (c.tx - c.x) * u, KERB + 1.2 * (1 - u) + 0.1 * u + Math.sin(u * Math.PI) * 1.1, c.z + (c.tz - c.z) * u);
      o.rotation.set(u < 1 ? t * 14 : (c.s % 3) * 0.12, c.s, 0);
      o.updateMatrix();
      this.coins.setMatrixAt(i, o.matrix);
    });
    this.coins.instanceMatrix.needsUpdate = true;
    for (const q of this.quavers) {
      q.t += dt;
      q.s.visible = q.t < 1.4;
      if (!q.s.visible) continue;
      q.s.position.set(q.x + Math.sin(q.t * 5 + q.x * 9) * 0.12, KERB + 1.5 + q.t * 0.95, q.z);
      q.s.scale.setScalar(0.3 + q.t * 0.08);
      q.s.material.opacity = clamp((1.4 - q.t) * 2.2, 0, 1);
    }
    const sway = Math.sin(t * 0.4) * 0.5;
    this.shoot(dt, X + 0.7 + sway, 1.75, Z - 6.7, X + 0.35, 1.2, Z, 41, 2.5);
    if (over && live) {
      if (!this.tail) k.sound.play('clap', 1.6);
      this.tail += dt;
      if (this.tail > 2.2) this.finishUp();
    }
  }
  private o = new THREE.Object3D();
  get accuracy() {
    return Math.max(0, Math.round((100 * this.sum) / this.hits.length - this.stray * 0.5));
  }
  private finishUp() {
    const a = this.accuracy, m = medalFor(a, this.song.marks), hit = this.hits.length;
    this.end({ medal: m, best: a, big: `${a}%`, note: `Best run: ${this.top} of ${hit} notes in a row.${m ? '' : ` Gangsa needs ${this.song.marks[0]}%. Watch the ring, not the note.`}` });
  }
  panel() {
    return cell('Lagu', `${Math.round(clamp(this.T / this.length, 0, 1) * 100)}%`) + cell('Tepat', `${this.ni ? Math.max(0, Math.round((100 * this.sum) / Math.max(1, this.ni))) : 0}%`) + cell('Berturut', String(this.streak), this.streak >= 20 ? 'hot' : '');
  }
  dispose() {
    for (const f of this.off) f();
    this.k.hud.act(null);
    this.k.hud.setAct(null);
    this.k.hud.combo('', '', 'off');
    const g = this.k.player.human.chest;
    for (const c of [...g.children]) {
      c.removeFromParent();
      for (const s of c.children) if (s instanceof THREE.Mesh) s.geometry.dispose(), (s.material as THREE.Material).dispose();
    }
    this.pal.dispose();
    for (const q of this.quavers) q.s.material.dispose();
    super.dispose();
  }
}

const notes: THREE.Texture[] = [];
function quaver(kind: number) {
  if (notes[kind]) return notes[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = 8;
  g.lineCap = g.lineJoin = 'round';
  const head = (x: number, y: number) => { g.save(); g.translate(x, y); g.rotate(-0.4); g.beginPath(); g.ellipse(0, 0, 14, 10, 0, 0, TAU); g.fill(); g.restore(); };
  g.beginPath();
  if (kind) { head(26, 74); head(70, 66); g.beginPath(); g.moveTo(37, 72); g.lineTo(37, 24); g.lineTo(81, 16); g.lineTo(81, 64); g.moveTo(37, 38); g.lineTo(81, 30); } else { head(36, 74); g.beginPath(); g.moveTo(48, 72); g.lineTo(48, 16); g.quadraticCurveTo(54, 34, 74, 44); }
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (notes[kind] = t);
}

/** Open guitar case on the ground, lined in red. */
function guitarCase(k: Kit) {
  const s = new THREE.Shape();
  s.moveTo(-0.36, 0);
  s.bezierCurveTo(-0.36, -0.27, 0.02, -0.25, 0.08, -0.18);
  s.bezierCurveTo(0.18, -0.2, 0.3, -0.18, 0.34, -0.09);
  s.lineTo(0.86, -0.075);
  s.quadraticCurveTo(0.92, 0, 0.86, 0.075);
  s.lineTo(0.34, 0.09);
  s.bezierCurveTo(0.3, 0.18, 0.18, 0.2, 0.08, 0.18);
  s.bezierCurveTo(0.02, 0.25, -0.36, 0.27, -0.36, 0);
  const g = new THREE.Group(), env = k.world.mats.gloss.envMap, shell = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.55, envMap: env }), plush = new THREE.MeshStandardMaterial({ color: 0xa3182c, roughness: 0.95, envMap: env });
  const half = () => {
    const h = new THREE.Group(), a = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4, curveSegments: 20 }), shell), b = new THREE.Mesh(new THREE.ShapeGeometry(s, 20), plush);
    b.position.z = 0.0915;
    a.userData.own = b.userData.own = true;
    a.castShadow = a.receiveShadow = b.receiveShadow = true;
    h.add(a, b);
    return h;
  };
  const base = half(), lid = half();
  base.rotation.x = -Math.PI / 2;
  lid.rotation.set(-0.42, 0, 0);
  lid.position.set(0, 0.24, 0.3);
  g.add(base, lid);
  g.position.set(X - 1.1, KERB + 0.02, Z - 0.85);
  g.rotation.y = Math.PI + 0.15;
  return g;
}
