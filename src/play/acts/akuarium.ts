import * as THREE from 'three';
import { clamp, damp, TAU } from '../../core/util';
import { cell, Desk, gear, medalFor, type Kit } from './act';

export const SEA_MARKS = [6, 10, 14] as const;
/** The tunnel is under the convention centre, well below the street. */
const X = 240, Y = -60, Z = -90, LONG = 60, R = 2.35;
interface Kind { id: string; name: string; prop: string; paint: number; s: number; n: number; fact: string; pts: number }
const KINDS: Kind[] = [
  { id: 'jerung', name: 'Jerung (shark)', prop: 'jerung', paint: 0x7d8f9c, s: 1, n: 2, pts: 1, fact: 'Sharks were swimming before there were trees.' },
  { id: 'pari', name: 'Pari (ray)', prop: 'pari', paint: 0x7a6a58, s: 1.1, n: 2, pts: 1, fact: 'A ray breathes through holes on top of its head.' },
  { id: 'penyu', name: 'Penyu (turtle)', prop: 'penyu', paint: 0x6f8f4e, s: 1.15, n: 2, pts: 1, fact: 'Green turtles come ashore in Terengganu to lay eggs.' },
  { id: 'kuning', name: 'Ikan kuning (yellow fish)', prop: 'ikan', paint: 0xffc61a, s: 1.9, n: 5, pts: 1, fact: 'Bright colours help fish find their own school.' },
  { id: 'merah', name: 'Ikan merah (red fish)', prop: 'ikan', paint: 0xe2483f, s: 1.9, n: 5, pts: 1, fact: 'Deep down, red looks black. It is good camouflage.' },
  { id: 'biru', name: 'Ikan biru (blue fish)', prop: 'ikan', paint: 0x3f8fe8, s: 1.9, n: 5, pts: 1, fact: 'Many reef fish sleep in a bubble of slime.' },
];
interface Fin { m: THREE.Mesh; k: Kind; r: number; h: number; sp: number; a: number; len: number; bob: number; flash: number }

/** Aquaria tunnel: stand under the glass and photograph whatever the guide calls out. */
export class Akuarium extends Desk {
  indoors = true;
  left = LONG;
  found = 0;
  want = KINDS[2];
  private sea: Fin[] = [];
  private age = 0;
  private bub: THREE.InstancedMesh;
  private uT = { value: 0 };
  private snap = 0;
  private turn = 0;
  private last = '';

  constructor(k: Kit) {
    super(k, 'laut', {});
    this.quiet = true;
    this.focus.set(X, Y, Z);
    // Deep water all round, lighter toward the surface
    const dome = new THREE.Mesh(new THREE.SphereGeometry(34, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { t: this.uT },
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 p; uniform float t; void main(){ float u = clamp(p.y * 0.5 + 0.5, 0.0, 1.0), a = atan(p.x, p.z); float ray = pow(max(0.0, sin(a * 9.0 + t * 0.21) * 0.5 + sin(a * 23.0 - t * 0.33) * 0.5), 2.0) * smoothstep(0.35, 1.0, u); vec3 c = mix(vec3(0.004, 0.045, 0.11), vec3(0.03, 0.36, 0.52), pow(u, 1.5)) + ray * vec3(0.05, 0.16, 0.18); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
    }));
    dome.position.set(X, Y + 2, Z);
    dome.castShadow = false;
    dome.userData.own = true;
    dome.renderOrder = -5;
    this.root.add(dome);
    const rock = this.mat(0x3f5a62, 0.95), sand = this.mat(0x9aa88c, 1), carpet = this.mat(0x1b2f55, 0.9), steel = this.mat(0x93a4ae, 0.35, 0.8), glow = new THREE.MeshBasicMaterial({ color: 0x8fe9ff });
    this.box(60, 0.4, 60, sand, X, Y - 0.62, Z);
    this.box(R * 2 + 0.5, 0.5, 40, 0x24323a, X, Y - 0.5, Z);
    this.box(2.6, 0.03, 40, carpet, X, Y, Z);
    for (const s of [-1, 1]) this.box(0.07, 0.05, 40, glow, X + s * 1.36, Y, Z), this.box(0.5, 0.5, 40, 0x2c3d46, X + s * (R + 0.05), Y - 0.02, Z);
    for (let i = -7; i <= 7; i++) {
      const o = this.own(new THREE.Mesh(new THREE.TorusGeometry(R, 0.055, 10, 40, Math.PI), steel));
      o.position.set(X, Y + 0.42, Z + i * 2.8);
    }
    const g = this.own(new THREE.Mesh(new THREE.CylinderGeometry(R, R, 40, 48, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), this.mat(0xbfeaff, 0.03, 0, { transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 })));
    g.position.set(X, Y + 0.42, Z);
    g.castShadow = g.receiveShadow = false;
    const weed = [0x2f8f6a, 0x4fae5a, 0xc2577a, 0xe08a4a, 0x7a5ac0];
    for (let i = 0; i < 46; i++) {
      const s = i % 2 ? 1 : -1, x = X + s * this.rng.range(3.4, 12), z = Z - this.rng.range(-12, 16), b = this.own(new THREE.Mesh(new THREE.IcosahedronGeometry(this.rng.range(0.4, 1.3), 3), rock));
      b.position.set(x, Y - 0.3, z);
      b.scale.set(1, this.rng.range(0.5, 1.1), 1);
      for (let q = 0; q < 3; q++) {
        const h = this.rng.range(0.5, 1.7), c = this.own(new THREE.Mesh(i % 3 ? new THREE.CapsuleGeometry(0.07, h, 6, 12).translate(0, h / 2, 0) : new THREE.SphereGeometry(0.34, 20, 14), this.mat(weed[(i + q) % 5], 0.75)));
        c.position.set(x + this.rng.range(-0.9, 0.9), Y + (i % 3 ? 0 : 0.25), z + this.rng.range(-0.9, 0.9));
        c.rotation.set(this.rng.range(-0.3, 0.3), 0, this.rng.range(-0.3, 0.3));
      }
    }
    const warm = new THREE.PointLight(0x9fe8ff, 26, 16, 1.6);
    warm.position.set(X, Y + 2.2, Z + 1.5);
    this.root.add(warm);
    // One swimming material: bodies sway from the shoulders back
    const swim = k.world.mats.gloss.clone(), base = k.world.mats.gloss.onBeforeCompile;
    swim.onBeforeCompile = (s, r) => {
      base?.call(k.world.mats.gloss, s, r);
      s.uniforms.uSwim = this.uT;
      s.vertexShader = 'uniform float uSwim;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  float back = max(0.0, 0.35 - position.z);\n  transformed.x += sin(uSwim * 5.0 + position.z * 1.6 + modelMatrix[3].y * 3.0) * back * back * 0.075;');
    };
    swim.customProgramCacheKey = () => 'swim';
    for (const q of KINDS) for (let i = 0; i < q.n; i++) {
      const m = gear(k, q.prop, q.paint), fish = q.prop === 'ikan';
      m.material = swim;
      m.castShadow = false;
      m.scale.setScalar(q.s * this.rng.range(0.92, 1.12));
      this.root.add(m);
      this.sea.push({ m, k: q, r: this.rng.range(fish ? 3 : 3.5, fish ? 4.6 : 5.4), h: this.rng.range(fish ? 0.9 : 1.4, fish ? 3 : 3.6), sp: this.rng.range(0.7, 1.1) * (fish ? 1.25 : 0.95) * this.rng.pick([-1, 1]), a: this.rng.range(0, TAU), len: this.rng.range(6, 9), bob: this.rng.range(0, 9), flash: 0 });
    }
    this.bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 10, 8), this.mat(0xffffff, 0.05, 0, { transparent: true, opacity: 0.5 }), 90);
    this.bub.frustumCulled = false;
    this.bub.userData.own = true;
    this.root.add(this.bub);
    this.el.innerHTML = '<div class="ask"><img alt=""/><div><small>Photograph the</small><b></b></div></div><i class="flash"></i>';
    this.pick();
  }
  private pick() {
    let q = this.want;
    while (q.id === this.last || q === this.want) q = this.rng.pick(KINDS);
    this.last = this.want.id;
    this.want = q;
    this.age = 0;
    this.el.querySelector('img')!.src = this.k.pics.prop(q.prop, 0x0f4a6b, q.paint, [1, 0.45, 0.5]);
    this.el.querySelector('.ask b')!.textContent = q.name;
  }
  protected poke(x: number, y: number) {
    const v = new THREE.Vector3();
    let hit: Fin | null = null, d = 62;
    for (const f of this.sea) {
      f.m.getWorldPosition(v);
      const q = this.at(v.x, v.y, v.z);
      if (!q.front) continue;
      const near = Math.hypot(q.x - x, q.y - y) - (f.k.prop === 'ikan' ? 0 : 26);
      if (near < d) (d = near), (hit = f);
    }
    this.snap = 1;
    this.k.sound.play('shutter');
    const fl = this.el.querySelector<HTMLElement>('.flash')!;
    fl.classList.remove('on');
    void fl.offsetWidth;
    fl.classList.add('on');
    if (!hit) return this.shout('Nothing there', 'Tap right on the animal', 'live', 0.7);
    if (hit.k !== this.want) {
      this.left = Math.max(0, this.left - 2);
      this.k.sound.play('deny');
      return this.shout('Bukan!', `That is ${hit.k.name.toLowerCase()}. 2 s lost`, 'fail', 1);
    }
    this.found++;
    hit.flash = 1;
    this.k.sound.play('check');
    this.shout(this.age < 2.2 ? 'Tajam mata!' : 'Dapat!', hit.k.fact, 'bank', 1.8);
    if (this.age < 2.2) this.left = Math.min(LONG, this.left + 1);
    this.pick();
  }
  step(dt: number, live: boolean) {
    const k = this.k, t = this.t;
    this.tidy(dt);
    this.uT.value = t;
    if (live && this.left > 0) (this.left = Math.max(0, this.left - dt)), (this.age += dt);
    for (const f of this.sea) {
      // Long loops down one side of the tunnel and back over the top or the other side
      f.a += (f.sp * dt) / f.len;
      const a = f.a, z = Math.cos(a) * f.len, x = Math.sin(a) * f.r * 1.25, over = Math.exp(-((x / 3) ** 2)) * 1.9, y = f.h + over + Math.sin(t * 0.7 + f.bob) * 0.25;
      const na = a + 0.02 * Math.sign(f.sp), nz = Math.cos(na) * f.len, nx = Math.sin(na) * f.r * 1.25;
      f.m.position.set(X + x, Y + y, Z - 5 + z);
      f.m.rotation.set(0, Math.atan2(nx - x, nz - z), Math.sin(t * 0.9 + f.bob) * 0.12, 'YXZ');
      f.flash = Math.max(0, f.flash - dt);
      if (f.flash) f.m.rotation.y += Math.sin(f.flash * Math.PI) * 0.8;
    }
    const M = new THREE.Matrix4();
    for (let i = 0; i < 90; i++) {
      const c = i % 6, u = (t * 0.22 + i * 0.137) % 1;
      this.bub.setMatrixAt(i, M.makeTranslation(X + (c % 2 ? 1 : -1) * (3.2 + c * 0.7) + Math.sin(t * 2 + i) * 0.08, Y + u * 7, Z - 3 - c * 1.7 + Math.cos(t * 1.7 + i) * 0.08));
    }
    this.bub.instanceMatrix.needsUpdate = true;
    this.snap = Math.max(0, this.snap - dt * 2.5);
    this.turn = damp(this.turn, clamp(k.input.x, -1, 1) * 0.5, 4, dt);
    k.player.stage(X - 0.75, Y + 0.03, Z + 1.2, Math.PI - 0.25 - this.turn, this.snap > 0 ? 'peace' : 'move', dt, t, {});
    this.shoot(dt, X + 0.35, Y + 1.35, Z + 4.1, X + 0.1 + this.turn * 3, Y + 1.95, Z - 3, 68, 5);
    if (this.left <= 0 && !this.done) this.close();
  }
  private close() {
    const m = medalFor(this.found, SEA_MARKS);
    this.end({ medal: m, best: this.found, big: `${this.found} photos`, note: m ? KINDS[this.found % KINDS.length].fact : 'Read the card, then tap that animal as it swims past.' });
  }
  panel() {
    return cell('Masa', `${Math.ceil(this.left)} s`, this.left < 11 ? 'hot' : '') + cell('Photos', String(this.found)) + cell('Next', String(SEA_MARKS.find((q) => q > this.found) ?? 'Max'));
  }
}
