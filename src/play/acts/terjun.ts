import * as THREE from 'three';
import { clamp, damp, dampAngle, Rng, smooth, TAU } from '../../core/util';
import { KERB } from '../../world/layout';
import { Act, cell, gauge, medalFor, type Kit } from './act';

export const JUMP_MARKS = [500, 850, 1200] as const;
/** Bullseye on the field at Dataran Merdeka. */
export const TARGET = { x: -384, z: 48 };
const TOWER = { x: -120, z: -60 }, DECK = 100, EDGE = 15.4, CEIL = 128;
const D = Math.hypot(TARGET.x - TOWER.x, TARGET.z - TOWER.z), DX = (TARGET.x - TOWER.x) / D, DZ = (TARGET.z - TOWER.z) / D, H = Math.atan2(DX, DZ);
/** The canopy opens by itself here. */
const FLOOR = 58;
const LANDING = [[3, 500, 'Tepat!'], [8, 350, 'Hampir tepat!'], [16, 200, 'Bagus!'], [30, 80, 'Selamat mendarat']] as const;

/** BASE jump off Menara KL: fall, open, steer through the rings and land on Dataran Merdeka. */
export class Terjun extends Act {
  phase: 'deck' | 'fall' | 'glide' | 'down' | 'crash' = 'deck';
  readonly p = new THREE.Vector3(TOWER.x + DX * (EDGE - 0.35), DECK + 0.06, TOWER.z + DZ * (EDGE - 0.35));
  readonly vel = new THREE.Vector3();
  heading = H;
  private bank = 0;
  private brake = 0;
  /** Pulling both toggles, 0 to 1, and how much height is left in the wing. */
  private lift = 0;
  puff = 1;
  private spin = 0;
  private turned = 0;
  private flip = 0;
  private flips = 0;
  private near = 0;
  private bonus = 0;
  private warm: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; x: number; z: number; r: number }[] = [];
  private uT = { value: 0 };
  private buzz = new Set<number>();
  private open = 0;
  private slow = 0.45;
  points = 0;
  private fell = 0;
  private hits = 0;
  private landed = 0;
  private word = '';
  private wait = 0;
  private out = 0;
  private chute = new THREE.Group();
  private sail: THREE.Mesh;
  private lines: THREE.LineSegments;
  readonly rings: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: THREE.Vector3; dir: THREE.Vector3; side: number; done: number }[] = [];
  private wind = new THREE.Vector2();
  private far: number;
  private roll = new THREE.Quaternion();
  private e = new THREE.Euler();

  constructor(k: Kit) {
    super(k);
    this.focus.copy(this.p);
    this.far = k.world.q.view;
    k.world.q = { ...k.world.q, view: this.far * 1.45 };
    const r = new Rng(Date.now() & 0xffff), wa = r.range(0, TAU), w = r.range(0.2, 1);
    this.wind.set(Math.sin(wa) * w, Math.cos(wa) * w);
    this.root.add(deck(k), bullseye());
    const { sail, lines } = canopy(k);
    this.sail = sail;
    this.lines = lines;
    this.chute.add(sail, lines);
    this.chute.visible = false;
    this.root.add(this.chute);
    const b = k.world.beam;
    b.position.set(TARGET.x, 0, TARGET.z);
    b.visible = true;
    this.pads();
  }
  private pads() {
    const p = this.phase;
    this.k.hud.setAct({ a: p === 'deck' ? ['leap', 'Terjun!'] : p === 'fall' ? ['chute', 'Buka'] : p === 'glide' ? ['up', 'Naik'] : undefined, c: p === 'fall' || p === 'glide' ? ['spin', 'Pusing'] : undefined, stick: p === 'fall' || p === 'glide' });
  }
  /** Rings lead from where the canopy opened down to the bullseye. */
  private lay() {
    const from = this.p, n = 9, g = new THREE.TorusGeometry(4.3, 0.26, 10, 44), dx = TARGET.x - from.x, dz = TARGET.z - from.z, L = Math.hypot(dx, dz), sx = -dz / L, sz = dx / L, r = new Rng(Math.floor(from.y * 100)), s = r.chance(0.5) ? 1 : -1;
    this.columns(from, dx, dz, sx, sz, s, r);
    // The canopy costs him about nine metres while it opens. Clear the roof of Sultan Abdul Samad, then drop to the field.
    const y0 = from.y - 9, high = (u: number) => (u < 0.74 ? y0 + ((20 - y0) * u) / 0.74 : 20 - ((u - 0.74) / 0.18) * 14);
    for (let i = 0; i < n; i++) {
      const u = 0.12 + (i / (n - 1)) * 0.71, off = Math.sin(u * 7.2) * 20 * s * (1 - u * 0.35), hop = i % 3 === 2 && u < 0.7 ? 12 : 0;
      const at = new THREE.Vector3(from.x + dx * u + sx * off, high(u) + hop, from.z + dz * u + sz * off);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc61a, transparent: true, opacity: 0.95, fog: false }));
      m.userData.own = true;
      m.position.copy(at);
      this.rings.push({ m, at, dir: new THREE.Vector3(), side: -1, done: 0 });
      this.root.add(m);
    }
    this.rings.forEach((q, i) => {
      const a = this.rings[i - 1]?.at ?? from, b = this.rings[i + 1]?.at ?? new THREE.Vector3(TARGET.x, KERB, TARGET.z);
      q.dir.copy(b).sub(a).setY(0).normalize();
      q.m.rotation.y = Math.atan2(q.dir.x, q.dir.z);
    });
  }
  /** Warm air rises off sun-baked roofs: three columns to climb in, each out to one side. */
  private columns(from: THREE.Vector3, dx: number, dz: number, sx: number, sz: number, s: number, r: Rng) {
    [0.27, 0.48, 0.66].forEach((u, i) => {
      const off = (i % 2 ? -1 : 1) * s * r.range(15, 24), x = from.x + dx * u + sx * off, z = from.z + dz * u + sz * off, R = 11 - i;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.75, 110, 36, 1, true).translate(0, 55, 0), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.uT },
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 v; uniform float t; void main(){ float s = sin(v.x * 50.0 + v.y * 9.0) * 0.5 + 0.5, w = fract(v.y * 7.0 - t * 0.55 + sin(v.x * 12.6) * 0.12); float a = smoothstep(0.0, 0.3, w) * smoothstep(1.0, 0.55, w) * (0.35 + s * 0.65) * smoothstep(0.0, 0.18, v.y) * smoothstep(1.0, 0.75, v.y); gl_FragColor = vec4(1.0, 0.62, 0.22, a * 0.42); }',
      }));
      m.userData.own = true;
      m.position.set(x, 0, z);
      m.renderOrder = 6;
      this.root.add(m);
      this.warm.push({ m, x, z, r: R });
    });
  }
  private shout(a: string, b: string, c: 'bank' | 'fail' | 'live') {
    this.k.hud.combo(a, b, c);
    this.out = 1.3;
  }
  leap() {
    if (this.phase !== 'deck' || this.hold > 0) return;
    this.phase = 'fall';
    this.vel.set(DX * 5.4, 2.6, DZ * 5.4);
    this.k.sound.play('ollie');
    this.k.sound.play('wow');
    this.pads();
  }
  pull(auto = false) {
    if (this.phase !== 'fall' || (this.p.y > DECK - 3 && !auto)) return;
    this.phase = 'glide';
    const off = Math.abs(((this.flip + Math.PI) % TAU) - Math.PI);
    // Opening upside down twists the lines: he spins until they clear
    this.spin = off > 0.9 ? 1.6 : 0;
    this.fell = Math.round(clamp((DECK - this.p.y) / (DECK - FLOOR), 0, 1) * 100);
    this.points += this.fell;
    this.k.sound.play('chute');
    this.shout(this.spin ? 'Tali berbelit!' : auto ? 'Buka sendiri!' : 'Payung buka!', this.spin ? 'Opened while tumbling' : `Free fall +${this.fell}`, this.spin ? 'fail' : 'bank');
    this.chute.visible = true;
    this.lay();
    this.pads();
  }

  step(real: number, live: boolean) {
    const k = this.k, i = k.input, p = this.p, t = this.t;
    if (this.out > 0 && (this.out -= real) <= 0) k.hud.combo('', '', 'off');
    const sx = live ? i.x : 0, sy = live ? i.y : 0, fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    if (this.phase === 'deck') {
      if (live && i.take('jump')) this.leap();
      k.player.stage(p.x, p.y, p.z, this.heading, live ? 'ready' : 'move', real, t, {});
      // Swing from his face to the drop beneath his toes
      const u = smooth(3.4, 0.7, this.hold), a = this.heading + Math.PI * (1 - u) + 0.35 + Math.sin(t * 0.4) * 0.08, d = 4.4 - u * 0.4;
      this.shoot(real, p.x - Math.sin(a) * d, p.y + 1.7 + u * 1.3, p.z - Math.cos(a) * d, p.x + fx * 2 * u, p.y + 1.1 - u * 1.2, p.z + fz * 2 * u, 62, 5);
      this.focus.copy(p);
      return;
    }
    if (this.phase === 'fall') {
      this.slow = damp(this.slow, 0.5, 2, real);
      const dt = real * this.slow;
      if (live) {
        this.vel.y -= 9.8 * dt;
        this.heading += -sx * 0.5 * real;
        const v = 5.4 + sy * 1.4;
        this.vel.x = damp(this.vel.x, fx * v, 2, dt);
        this.vel.z = damp(this.vel.z, fz * v, 2, dt);
        p.addScaledVector(this.vel, dt);
        // Somersaults: hold to turn, and be level again before opening
        const turn = i.held('mode') || i.held('trick');
        const was = this.flip;
        this.flip += turn ? real * 7.4 : 0;
        if (!turn) this.flip = damp(this.flip, Math.round(this.flip / TAU) * TAU, 6, real);
        if (Math.floor((this.flip + 0.5) / TAU) > Math.floor((was + 0.5) / TAU)) {
          this.flips++;
          this.points += 40;
          this.bonus += 40;
          k.sound.play('trick');
          this.shout(['Balik kuang!', 'Dua kali!', 'Tiga kali!', 'Gila!'][Math.min(3, this.flips - 1)], '+40', 'bank');
        }
        if (i.take('jump')) this.pull();
        else if (p.y <= FLOOR) this.pull(true);
      }
      this.bank = damp(this.bank, sx, 4, real);
      this.hiss = clamp(-this.vel.y / 22, 0.15, 1);
      const far = clamp((DECK - p.y) / 12, 0, 1);
      k.player.stage(p.x, p.y, p.z, this.heading, far > 0.12 ? 'dive' : 'air', real, t, { steer: this.bank, tilt: this.roll.setFromEuler(this.e.set(this.flip, 0, 0)) });
      this.shoot(real, p.x - fx * (3.2 + far) + fz * 0.6, p.y + 2.9 + far * 1.6, p.z - fz * (3.2 + far) - fx * 0.6, p.x + fx * 5, p.y - 3.4, p.z + fz * 5, 66 + far * 12, 7);
    } else if (this.phase === 'glide') {
      this.open = Math.min(1, this.open + real * 1.7);
      this.uT.value = t;
      const dive = clamp(sy, 0, 1), back = clamp(-sy, 0, 1), up = live && i.held('jump') && this.puff > 0.02, coil = live && (i.held('mode') || i.held('trick')) && p.y > 14, g0 = Math.max(KERB, k.world.col.raw(p.x, p.z));
      this.brake = damp(this.brake, Math.max(back, up ? 0.75 : 0), 5, real);
      this.lift = damp(this.lift, up ? 1 : 0, 4.5, real);
      // Diving and warm air fill the wing; climbing spends it
      const air = this.warm.find((w) => Math.hypot(p.x - w.x, p.z - w.z) < w.r), rise = air ? 1 - (Math.hypot(p.x - air.x, p.z - air.z) / air.r) ** 3 : 0;
      this.puff = clamp(this.puff + (up ? -0.42 : 0.1 + dive * 0.4 + rise * 0.6) * real, 0, 1);
      if (air && !this.buzz.has(air.x)) this.buzz.add(air.x), this.k.sound.play('boost'), this.shout('Udara panas!', 'Circle in here to climb', 'live');
      this.spin = Math.max(0, this.spin - real);
      const lean = this.spin > 0 ? 1 : coil ? (Math.abs(this.bank) > 0.25 ? Math.sign(this.bank) : Math.sign(sx) || 1) * 1.45 : sx;
      this.bank = damp(this.bank, lean, coil ? 2.6 : 3.4, real);
      const yaw = this.bank * (coil || this.spin > 0 ? 1.85 : 0.86 - this.brake * 0.2) * real;
      this.heading -= yaw;
      if (coil) {
        this.turned += Math.abs(yaw);
        if (this.turned >= TAU) {
          this.turned -= TAU;
          this.points += 60;
          this.bonus += 60;
          this.k.sound.play('trick');
          this.shout('Pusingan!', '+60', 'bank');
        }
      } else this.turned = Math.max(0, this.turned - real);
      const V = 10.5 + dive * 4 - this.brake * 3.4 + (coil ? 1.5 : 0), S = 1.35 + dive * 4.2 - back * 0.5 + Math.abs(this.bank) * 0.5 + (coil ? 2.4 : 0) - this.lift * 6.4 - rise * 5.6 * clamp((CEIL - p.y) / 12, 0, 1);
      const q = 0.35 + this.open * 2.4;
      this.vel.x = damp(this.vel.x, fx * V + this.wind.x, q, real);
      this.vel.z = damp(this.vel.z, fz * V + this.wind.y, q, real);
      this.vel.y = damp(this.vel.y, p.y > CEIL ? -1 : -S, q * 1.3, real);
      if (live) p.addScaledVector(this.vel, real);
      // Skimming a rooftop is worth something too
      if (live && g0 > 8 && p.y - g0 < 5 && p.y - g0 > 0.4) {
        if ((this.near += real) > 0.5) (this.near = -2.5), (this.points += 50), (this.bonus += 50), this.k.sound.play('coin'), this.shout('Nyaris!', 'Rooftop skim +50', 'bank');
      } else this.near = Math.min(0, this.near + real);
      this.hiss = 0.22 + dive * 0.3;
      this.wear(real, 1);
      this.gates(real);
      const g = Math.max(KERB, k.world.col.raw(p.x, p.z));
      if (live && p.y <= g + 0.05) this.touch(g);
      else if (live && k.world.col.inside(p.x, p.y + 0.6, p.z, 0.35)) this.smack();
      this.e.set(-this.lift * 0.3 + dive * 0.22, 0, this.bank * 0.5);
      k.player.stage(p.x, p.y, p.z, this.heading, p.y < g + 3 ? 'air' : 'payung', real, t, { steer: clamp(-this.bank, -1, 1), k: Math.max(this.brake, this.lift), tilt: this.roll.setFromEuler(this.e) });
      const low = smooth(16, 3, p.y);
      this.shoot(real, p.x - fx * (11.5 - low * 4), p.y + 5 - low * 1.8 - this.lift * 2.4 + dive * 1.6, p.z - fz * (11.5 - low * 4), p.x + fx * 9, p.y + 0.6 - low * 0.4 + this.lift * 2 - dive * 1.5, p.z + fz * 9, 58 + dive * 9, this.open < 1 ? 2.6 : 6);
    } else {
      this.wait -= real;
      this.hiss = damp(this.hiss, 0, 3, real);
      if (this.phase === 'crash') {
        const g = k.world.col.ground(p.x, p.z, p.y, 0.5);
        this.vel.y = Math.max(-7, this.vel.y - 9.8 * real);
        p.addScaledVector(this.vel, real);
        if (p.y < g) (p.y = g), this.vel.set(0, 0, 0);
      }
      this.sink(real);
      k.player.stage(p.x, p.y, p.z, this.heading, this.phase === 'crash' ? 'bail' : 'cheer', real, t, {});
      const a = this.heading + Math.PI - 0.5;
      this.shoot(real, p.x - Math.sin(a) * 5, p.y + 2.1, p.z - Math.cos(a) * 5, p.x, p.y + 1.1, p.z, 52, 3);
      if (this.wait <= 0) this.finishUp();
    }
    this.focus.copy(p);
  }
  /** Keep the canopy above him: it pops open, breathes and leans into turns. */
  private wear(dt: number, up: number) {
    const o = this.open, c = this.chute, pop = 1 - (1 - o) ** 3 + Math.sin(o * Math.PI) * 0.12, s = Math.sin(this.t * 2.3) * 0.012;
    c.position.set(this.p.x, this.p.y + 1.35, this.p.z);
    c.rotation.set(this.brake * 0.16 - 0.04 + s - this.lift * 0.22, this.heading, this.bank * 0.5, 'YXZ');
    c.scale.set(0.12 + pop * 0.88, up * (0.35 + pop * 0.65), 0.25 + pop * 0.75);
    void dt;
  }
  /** On the ground the canopy floats down behind him and goes flat. */
  private sink(dt: number) {
    const c = this.chute;
    c.scale.y = damp(c.scale.y, 0.08, 2.2, dt);
    c.scale.x = damp(c.scale.x, 0.9, 2, dt);
    c.position.x -= Math.sin(this.heading) * dt * 1.5;
    c.position.z -= Math.cos(this.heading) * dt * 1.5;
    c.rotation.x = damp(c.rotation.x, -0.12, 2, dt);
    c.rotation.z = damp(c.rotation.z, 0, 2, dt);
    this.lines.visible = c.scale.y > 0.4;
  }
  private gates(dt: number) {
    for (const r of this.rings) {
      if (r.done) {
        r.done += dt;
        r.m.material.opacity = Math.max(0, 0.95 - r.done * 1.6);
        if (r.m.material.color.getHex() === 0x7df0ab) r.m.scale.setScalar(1 + r.done * 0.9);
        r.m.visible = r.m.material.opacity > 0;
        continue;
      }
      const ox = this.p.x - r.at.x, oy = this.p.y + 1 - r.at.y, oz = this.p.z - r.at.z, along = ox * r.dir.x + oz * r.dir.z;
      if (r.side < 0 && along >= 0) {
        const miss = Math.hypot(ox - r.dir.x * along, oy, oz - r.dir.z * along), hit = miss < 4.7;
        r.done = 0.001;
        r.m.material.color.set(hit ? 0x7df0ab : 0x8a93a6);
        if (hit) {
          this.hits++;
          this.points += 50;
          this.k.sound.play('check');
          this.shout('+50', `Ring ${this.hits} of ${this.rings.length}`, 'bank');
        }
      }
      r.side = along >= 0 ? 1 : -1;
    }
    const next = this.rings.find((r) => !r.done);
    for (const r of this.rings) if (!r.done) r.m.scale.setScalar(r === next ? 1 + Math.sin(this.t * 5) * 0.05 : 0.92), (r.m.material.opacity = r === next ? 1 : 0.55);
  }
  private get gap() {
    return Math.hypot(this.p.x - TARGET.x, this.p.z - TARGET.z);
  }
  private touch(g: number) {
    this.p.y = g;
    this.phase = 'down';
    const d = this.gap, hit = LANDING.find((q) => d <= q[0]);
    this.landed = hit ? hit[1] : 30;
    this.word = hit ? hit[2] : 'Jauh sangat!';
    this.points += this.landed;
    this.k.sound.play('land');
    if (this.landed >= 200) this.k.sound.play('clap');
    this.k.hud.combo(this.word, `Landing +${this.landed}`, this.landed >= 200 ? 'bank' : 'live');
    this.out = 9;
    this.wait = 2.6;
    this.pads();
  }
  private smack() {
    this.phase = 'crash';
    this.vel.set(-this.vel.x * 0.35, 0.5, -this.vel.z * 0.35);
    this.p.addScaledVector(this.vel, 0.25);
    this.k.sound.play('bail');
    this.k.hud.combo('Langgar!', 'No landing points', 'fail');
    this.out = 9;
    this.wait = 2.4;
    this.pads();
  }
  private finishUp() {
    // Blown past the edge of the map? Someone walks him back to the field
    if (this.phase === 'down') this.exit = this.p.x > -412 && Math.abs(this.p.z) < 350 && !this.k.world.col.inside(this.p.x, this.p.y + 0.5, this.p.z, 0.4) ? [this.p.x, this.p.z, this.heading] : [TARGET.x, TARGET.z, this.heading];
    const s = this.points, m = medalFor(s, JUMP_MARKS), d = Math.round(this.gap);
    this.end({ medal: m, best: s, big: `${s} points`, note: `Free fall ${this.fell}, tricks ${this.bonus}, rings ${this.hits * 50}, landing ${this.landed}${this.phase === 'down' ? ` (${d} m from the middle)` : ''}.${m ? '' : ' Hold Naik to climb, and pull the stick back just before you touch down.'}` });
  }
  panel() {
    const h = Math.max(0, Math.round(this.p.y - KERB));
    return cell('Tinggi', `${h} m`, this.phase === 'fall' && this.p.y < 74 ? 'hot' : '') + cell('Mata', String(this.points)) + (this.phase === 'glide' ? gauge('Naik', this.puff, this.puff > 0.6) : '') + cell('Sasaran', `${Math.round(this.gap)} m`);
  }
  dispose() {
    const w = this.k.world;
    w.q = { ...w.q, view: this.far };
    w.beam.visible = false;
    this.k.hud.setAct(null);
    this.k.hud.combo('', '', 'off');
    super.dispose();
  }
}

/** Jump platform on the pod's roof: truss arm, deck boards and yellow edge. */
function deck(k: Kit) {
  const g = new THREE.Group(), env = k.world.mats.gloss.envMap;
  const mat = (color: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap: env });
  const steel = mat(0xc4ccd4, 0.8, 0.35), board = mat(0x8d9aa6, 0.2, 0.75), yellow = mat(0xffc61a, 0.1, 0.5);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    o.userData.own = true;
    g.add(o);
    return o;
  };
  for (let i = 0; i < 13; i++) add(new THREE.BoxGeometry(1.7, 0.05, 0.5), board, 0, 0.025, 9.1 + i * 0.52);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.06, 0.06, 7.2, 12).rotateX(Math.PI / 2), steel, s * 0.86, -0.02, 11.9);
    add(new THREE.CylinderGeometry(0.045, 0.045, 7.2, 12).rotateX(Math.PI / 2), steel, s * 0.6, -0.72, 11.9);
    add(new THREE.BoxGeometry(0.1, 0.09, 6.8), yellow, s * 0.86, 0.06, 11.9);
    for (let i = 0; i < 7; i++) {
      const z = 8.7 + i, d = add(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 8), steel, s * 0.73, -0.37, z + 0.5);
      d.rotation.set(i % 2 ? 0.92 : -0.92, 0, s * -0.33, 'YXZ');
    }
    // Rail that stops short of the edge
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.028, 0.028, 1.1, 10), steel, s * 0.86, 0.6, 9 + i * 1.5);
    for (const y of [0.62, 1.14]) add(new THREE.CylinderGeometry(0.026, 0.026, 4.5, 10).rotateX(Math.PI / 2), steel, s * 0.86, y, 11.25);
  }
  add(new THREE.BoxGeometry(1.7, 0.02, 0.42), yellow, 0, 0.06, 15.2);
  g.position.set(TOWER.x, DECK, TOWER.z);
  g.rotation.y = H;
  return g;
}
function bullseye() {
  const g = new THREE.Group();
  ([[16, 0xffffff, 0.5], [12, 0xe2383f, 0.85], [8, 0xffffff, 0.9], [5.4, 0xe2383f, 0.9], [3, 0xffc61a, 1]] as const).forEach(([r, c, o], i) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
    m.position.set(TARGET.x, KERB + 0.12 + i * 0.012, TARGET.z);
    m.renderOrder = 2 + i;
    m.receiveShadow = true;
    m.userData.own = true;
    g.add(m);
  });
  return g;
}

/** Ram-air canopy: nine puffed cells in an arc, with its lines meeting at his shoulders. */
function canopy(k: Kit) {
  const CELLS = 9, SUB = 6, n = CELLS * SUB, P = 22, R = 5.5, ARC = 1.42, C = 2.5;
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), tones = [0x10309a, 0xffc61a, 0xe2383f, 0xffffff, 0xe2383f, 0xffffff, 0xe2383f, 0xffc61a, 0x10309a];
  const spot = (i: number, j: number): [number, number, number] => {
    const s = i / n, cellU = (i % SUB) / SUB, puff = Math.sin(cellU * Math.PI) ** 0.6, a = (s - 0.5) * ARC, edge = 1 - Math.abs(s - 0.5) ** 3 * 2.2;
    // Closed wing section, from the open nose over the top and back underneath
    const v = (j / P) * TAU, x = 0.5 + Math.cos(v) * 0.5, chord = C * edge, th = 0.36 * edge * (0.84 + puff * 0.3);
    const top = Math.sin(v) > 0, y = Math.sqrt(Math.max(0, x)) * (1 - x) * (top ? 2.2 : -0.5) * th + (top ? 0.05 : -0.03) * puff;
    const r = R + y;
    return [Math.sin(a) * r, Math.cos(a) * r, (0.38 - x) * -chord];
  };
  for (let q = 0; q < CELLS; q++) {
    c.set(tones[q]);
    const base = pos.length / 3;
    for (let i = 0; i <= SUB; i++) for (let j = 0; j <= P; j++) {
      const v = spot(q * SUB + i, j), under = Math.sin((j / P) * TAU) < 0 ? 0.82 : 1;
      pos.push(...v);
      col.push(c.r * under, c.g * under, c.b * under);
    }
    for (let i = 0; i < SUB; i++) for (let j = 0; j < P; j++) {
      const a = base + i * (P + 1) + j, b = a + P + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const sail = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, envMap: k.world.mats.gloss.envMap }));
  sail.castShadow = true;
  sail.frustumCulled = false;
  const ln: number[] = [];
  for (let q = 0; q <= CELLS; q++) for (const u of [0.12, 0.4, 0.68, 0.92]) {
    const a = (q / CELLS - 0.5) * ARC, r = R - 0.05, side = q < CELLS / 2 ? -1 : 1;
    ln.push(Math.sin(a) * r, Math.cos(a) * r, (u - 0.38) * C, side * 0.24, 0.5, u < 0.5 ? -0.05 : 0.1);
  }
  for (const s of [-1, 1]) for (const o of [-0.05, 0.1]) ln.push(s * 0.24, 0.5, o, s * 0.17, 0.02, 0);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(ln, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xf4f6fa, transparent: true, opacity: 0.75 }));
  lines.frustumCulled = false;
  sail.userData.own = lines.userData.own = true;
  return { sail, lines };
}
