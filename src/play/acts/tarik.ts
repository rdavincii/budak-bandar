import * as THREE from 'three';
import { clamp, damp } from '../../core/util';
import { KERB } from '../../world/layout';
import { Act, cell, gauge, medalFor, steel, type Kit } from './act';

/** Stall counter outside the mamak. The boy stands behind it, facing the camera. */
export const COUNTER = { x: 85, z: 99.7, top: 0.92 };
/** Glasses for bronze, silver, gold. */
export const TARIK_MARKS = [2, 3.5, 5] as const;
const X = COUNTER.x, Z = 98.8, LONG = 45;
const TEA = 0xc58646, FOAM = 0xf3dcb8;
const CROWD = [[-2.6, 2.2], [2.7, 2.1], [-3.4, 1.1], [3.5, 1], [-2.9, 3.5], [3.1, 3.4]].map(([x, z]) => ({ x: X + x, z: COUNTER.z + z, a: Math.atan2(-x, -z - 0.6), from: [X + x * 2.4, COUNTER.z + z + 4] as [number, number] }));

/** Teh tarik: the higher you pull, the thicker the froth, and the harder it is to catch. */
export class Tarik extends Act {
  left = LONG;
  /** Froth poured so far, in glasses. */
  froth = 0;
  height = 0;
  /** Where the catching mug and the falling tea are, -1 to 1. */
  mug = 0;
  aim = 0;
  catching = true;
  private served = 0;
  private spill = 0;
  private clean = 0;
  private over = 0;
  private out = 0;
  private drip = 0;
  private jug: THREE.Group;
  private cup: THREE.Group;
  private foam: THREE.Mesh;
  private stream: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private glasses: THREE.Group[] = [];
  private puddle: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private drops: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private land = new THREE.Vector3();
  private ph = Math.random() * 20;

  constructor(k: Kit) {
    super(k);
    this.focus.set(X, KERB, Z);
    const env = k.world.mats.gloss.envMap, metal = steel(env), tea = new THREE.MeshStandardMaterial({ color: TEA, roughness: 0.28, envMap: env }), foam = new THREE.MeshStandardMaterial({ color: FOAM, roughness: 0.9, envMap: env });
    const own = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      o.userData.own = true;
      return o;
    };
    const mug = (r: number, h: number) => {
      const g = new THREE.Group(), v = (x: number, y: number) => new THREE.Vector2(x, y);
      g.add(own(new THREE.LatheGeometry([v(0.001, 0), v(r * 0.86, 0), v(r * 0.95, 0.004), v(r * 0.97, h * 0.3), v(r, h * 0.97), v(r + 0.004, h), v(r - 0.003, h), v(r - 0.006, h * 0.9), v(r * 0.9, 0.01), v(0.001, 0.008)], 36), metal));
      const ear = own(new THREE.TorusGeometry(h * 0.3, 0.0065, 10, 24, Math.PI * 1.15).rotateZ(-Math.PI * 0.575), metal);
      ear.position.set(r * 0.92, h * 0.5, 0);
      g.add(ear);
      this.root.add(g);
      return g;
    };
    this.jug = mug(0.062, 0.135);
    this.cup = mug(0.066, 0.12);
    this.foam = own(new THREE.SphereGeometry(0.06, 24, 10, 0, 7, 0, Math.PI / 2).scale(1, 0.4, 1), foam);
    this.cup.add(this.foam);
    const s = new THREE.BufferGeometry(), RINGS = 26, SEG = 8, idx: number[] = [];
    s.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RINGS * SEG * 3), 3));
    s.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(RINGS * SEG * 3), 3));
    for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SEG; j++) {
      const p = i * SEG + j, q = i * SEG + ((j + 1) % SEG);
      idx.push(p, p + SEG, q, q, p + SEG, q + SEG);
    }
    s.setIndex(idx);
    this.stream = own(s, tea) as typeof this.stream;
    this.stream.frustumCulled = false;
    this.root.add(this.stream);
    this.puddle = own(new THREE.CircleGeometry(0.5, 36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: TEA, roughness: 0.08, transparent: true, opacity: 0.85, envMap: env })) as typeof this.puddle;
    this.puddle.castShadow = false;
    this.puddle.position.set(X + 0.08, KERB + COUNTER.top + 0.004, COUNTER.z - 0.05);
    this.puddle.scale.setScalar(0.001);
    this.root.add(this.puddle);
    // Glass mugs of finished teh tarik line up along the counter
    const clear = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.3, envMap: env, envMapIntensity: 2 });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group(), c = own(new THREE.CylinderGeometry(0.046, 0.04, 0.12, 28, 1, true).translate(0, 0.06, 0), clear), t = own(new THREE.CylinderGeometry(0.042, 0.037, 0.085, 28).translate(0, 0.046, 0), tea), f = own(new THREE.CylinderGeometry(0.043, 0.042, 0.028, 28).translate(0, 0.1, 0), foam), h = own(new THREE.TorusGeometry(0.028, 0.006, 8, 20, Math.PI).rotateZ(-Math.PI / 2), clear);
      const cap = own(new THREE.SphereGeometry(0.043, 24, 8, 0, 7, 0, Math.PI / 2).scale(1, 0.35, 1), foam);
      cap.position.y = 0.113;
      h.position.set(0.042, 0.062, 0);
      g.add(c, t, f, cap, h);
      g.position.set(X + (i % 2 ? 1 : -1) * (0.46 + Math.floor(i / 2) * 0.13), KERB + COUNTER.top, COUNTER.z + 0.1 + (i % 3) * 0.035);
      g.visible = false;
      this.root.add(g);
      this.glasses.push(g);
    }
    const dg = new THREE.SphereGeometry(0.011, 10, 8);
    for (let i = 0; i < 18; i++) {
      const m = own(dg, tea);
      m.visible = false;
      this.root.add(m);
      this.drops.push({ m, v: new THREE.Vector3(), t: 9 });
    }
    k.world.crowd.gather(CROWD);
    k.hud.setAct({ a: ['mug', 'Tarik'], stick: true });
  }

  step(dt: number, live: boolean) {
    const k = this.k, i = k.input, t = this.t, going = live && this.left > 0;
    if (this.out > 0 && (this.out -= dt) <= 0) k.hud.combo('', '', 'off');
    if (going) this.left = Math.max(0, this.left - dt);
    const up = going && i.held('jump');
    this.height = clamp(this.height + (up ? 0.85 : -1.25) * dt, 0, 1);
    this.mug = damp(this.mug, going ? clamp(i.x, -1, 1) : 0, 14, dt);
    // The stream wanders more the higher it falls, and faster as the clock runs down
    const pace = 1 + (1 - this.left / LONG) * 0.7;
    this.ph += dt * pace;
    const q = this.ph, way = Math.sin(q * 1.13) * 0.62 + Math.sin(q * 1.93 + 2) * 0.38;
    this.aim = way * (0.22 + 0.78 * this.height);

    k.player.stage(X, KERB, Z, 0, this.over > 0 ? 'cheer' : 'tarik', dt, t, { k: this.height, steer: this.mug });
    const h = k.player.human;
    h.root.updateWorldMatrix(true, true);
    this.a.setFromMatrixPosition(h.hands[1].matrixWorld);
    this.b.setFromMatrixPosition(h.hands[0].matrixWorld);
    // Mugs sit in the fists: the jug tips over toward the cup
    const tip = 1.05 + this.height * 0.5;
    this.jug.rotation.set(0, 0, -tip);
    this.jug.position.set(this.a.x - 0.01, this.a.y + 0.02, this.a.z + 0.055);
    this.cup.rotation.set(0, 0, 0.12 + this.height * 0.1);
    this.cup.position.set(this.b.x - 0.035, this.b.y - 0.045, this.b.z + 0.06);
    const lipX = this.jug.position.x + Math.sin(tip) * 0.135 + Math.cos(tip) * 0.05, lipY = this.jug.position.y + Math.cos(tip) * 0.135 - Math.sin(tip) * 0.055, mouth = this.cup.position.y + 0.115;
    // Same reach as his catching hand, so the stick position is where the mug goes
    const centre = X + 0.065, tx = centre + this.aim * 0.26, off = Math.abs(tx - this.cup.position.x);
    this.catching = off < 0.085;
    const pouring = this.left > 0 && this.over === 0;
    const floor = this.catching ? this.cup.position.y + 0.03 : KERB + COUNTER.top;
    this.land.set(tx, floor, this.cup.position.z);
    this.stream.visible = pouring;
    if (pouring) this.shape(lipX, lipY, this.jug.position.z, this.land, t);
    if (going) {
      if (this.catching) {
        const rate = 0.028 + 0.17 * this.height ** 1.35;
        this.froth += rate * dt;
        this.clean += dt;
        if (Math.floor(this.froth) > this.served) {
          this.served++;
          const g = this.glasses[this.served - 1];
          if (g) g.visible = true;
          k.sound.play('check');
          k.hud.combo(['Kaw!', 'Padu!', 'Mantap!'][this.served % 3], `Glass ${this.served} ready`, 'bank');
          this.out = 1.1;
        }
      } else {
        this.clean = 0;
        this.spill += dt;
        this.froth = Math.max(this.served, this.froth - (0.05 + 0.09 * this.height) * dt);
        this.puddle.scale.setScalar(clamp(0.1 + this.spill * 0.14, 0, 0.8));
        if ((this.drip -= dt) <= 0) {
          this.drip = 0.07;
          const d = this.drops.reduce((a, b) => (a.t > b.t ? a : b));
          d.t = 0;
          d.m.position.copy(this.land);
          d.v.set((Math.random() - 0.5) * 1.4, 1 + Math.random() * 1.1, (Math.random() - 0.3) * 1.2);
        }
        if (this.out <= 0) k.hud.combo('Tumpah!', 'Slide the mug under the tea', 'fail'), (this.out = 0.7);
      }
    }
    for (const d of this.drops) {
      d.t += dt;
      d.m.visible = d.t < 0.5;
      d.v.y -= 9.8 * dt;
      d.m.position.addScaledVector(d.v, dt);
    }
    const part = this.froth - Math.floor(this.froth);
    this.foam.position.y = 0.05 + part * 0.066;
    this.foam.scale.set(0.9 + part * 0.13, 0.5 + part * 1.1, 0.9 + part * 0.13);
    this.hiss = pouring && live ? 0.12 + this.height * 0.16 : 0;
    k.world.crowd.glee = damp(k.world.crowd.glee, this.over > 0 ? 1 : clamp(this.clean / 9, 0, 0.8) * this.height, 2, dt);
    void mouth;
    const w = Math.sin(t * 0.35) * 0.14;
    this.shoot(dt, X + 0.35 + w, 1.72 + this.height * 0.1, Z + 3.35, X + 0.02, 1.42 + this.height * 0.14, Z, 42, 4);
    if (live && this.left <= 0) {
      if (!this.over) k.sound.play('clap', 1.4);
      this.over += dt;
      if (this.over > 2) {
        const g = Math.floor(this.froth * 10) / 10, m = medalFor(g, TARIK_MARKS);
        this.end({ medal: m, best: g, big: `${g.toFixed(1)} glasses`, note: m === 3 ? 'The mamak boss wants to hire you.' : `Next medal at ${TARIK_MARKS[m]} glasses. Pull higher once you can follow the stream.` });
      }
    }
  }
  /** Bend the tea between the two mugs: it leaves sideways, then falls. */
  private shape(x: number, y: number, z: number, to: THREE.Vector3, t: number) {
    const pos = this.stream.geometry.attributes.position as THREE.BufferAttribute, nor = this.stream.geometry.attributes.normal as THREE.BufferAttribute, R = 26, S = 8;
    for (let i = 0; i < R; i++) {
      const u = i / (R - 1), s = Math.sqrt(u), wob = Math.sin(u * 13 - t * 16) * 0.004 * u, cx = x + (to.x - x) * s + wob, cy = y + (to.y - y) * u, cz = z + (to.z - z) * s, r = 0.0125 - 0.0045 * u + Math.sin(u * 22 - t * 26) * 0.0011;
      for (let j = 0; j < S; j++) {
        const a = (j / S) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
        pos.setXYZ(i * S + j, cx + c * r, cy, cz + d * r);
        nor.setXYZ(i * S + j, c, 0.1, d);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
  panel() {
    return cell('Masa', this.left.toFixed(0), this.left < 10 ? 'hot' : '') + cell('Gelas', String(this.served)) + gauge('Buih', this.froth - Math.floor(this.froth), this.height > 0.75 && this.catching);
  }
  dispose() {
    this.k.hud.setAct(null);
    this.k.hud.combo('', '', 'off');
    super.dispose();
  }
}
