import * as THREE from 'three';
import { Rng, TAU } from '../core/util';
import { backdrop, boundary, condos, offices, pavement, railway, roads, shops, streetSide } from './city';
import { Collision } from './collision';
import { Crowd } from './crowd';
import { scooters } from './props';
import { Geo } from './geo';
import { Anim, Build, hillH, LANDMARK_BUILDERS, TRX_ROOF } from './landmarks';
import { baseGround, BLOCKS, KERB, ROUTE_START, Spot, SPOTS } from './layout';
import { Chunk, Mats } from './mats';
import { stands } from './places';
import { Sky } from './sky';
import { skyU } from './surface';
import { buildTrack, Track } from './track';
import { Fleet, glossGeo, pieces } from './solid';
import { icon } from '../ui/icons';
import { rushHour, Traffic } from './traffic';
import { brolly } from './brolly';
import { Festive, seasonNow } from './festive';
import { Rain } from './weather';
import { HOLD, type Humanoid } from '../play/humanoid';
import { Train } from './train';

export interface Quality {
  name: 'low' | 'medium' | 'high';
  pixels: number;
  shadow: number;
  range: number;
  npcs: number;
  cars: number;
  view: number;
}
export const QUALITY: Record<Quality['name'], Quality> = {
  low: { name: 'low', pixels: 1, shadow: 0, range: 40, npcs: 32, cars: 38, view: 260 },
  medium: { name: 'medium', pixels: 1.5, shadow: 1024, range: 42, npcs: 52, cars: 66, view: 390 },
  high: { name: 'high', pixels: 2, shadow: 2048, range: 60, npcs: 70, cars: 100, view: 640 },
};
const TALL = new Set(['klcc', 'm118', 'trx', 'kltower', 'bts', 'batu']);
export const SPOT_COLORS: Record<Spot['kind'], string> = { food: '#f08a24', shop: '#d6336c', skate: '#ffc61a', kart: '#e2383f', carfree: '#12a566', rail: '#1c6dd0', bike: '#14a3b8', batik: '#7048e8', busk: '#7048e8', tawar: '#7048e8', scoot: '#a11bd1', raga: '#0b7a4b', terjun: '#0d3b9e', perahu: '#3a9bdc', tarik: '#8a4b14',
  club: '#e8590c', work: '#0f9a3f', home: '#1f8a7c', mart: '#f26522', rest: '#2f86c8', tangga: '#b8860b', roket: '#ff7f11', akuarium: '#0d7fc4', muzium: '#7a4b2a', botani: '#3f8a3a', pasar: '#2f9e63', damak: '#d6336c' };

/** What the action button shows at each kind of place. */
export const SPOT_ICONS: Record<Spot['kind'], string> = { food: 'mug', shop: 'shirt', skate: 'skate', kart: 'kart', carfree: 'run', rail: 'train', bike: 'bike', scoot: 'scoot', batik: 'brush', busk: 'note', tawar: 'bag', raga: 'sepak', terjun: 'chute', perahu: 'drop', tarik: 'mug',
  club: 'trophy', work: 'work', home: 'home', mart: 'cart', rest: 'dome', tangga: 'steps', roket: 'rocket', akuarium: 'fish', muzium: 'museum', botani: 'leaf', pasar: 'list', damak: 'dart' };

interface ChunkInfo { meshes: THREE.Mesh[]; cx: number; cz: number; r: number; tall: boolean }

export class World {
  readonly col = new Collision(baseGround);
  readonly mats = new Mats();
  readonly sky: Sky;
  readonly anims: Anim[] = [];
  readonly track = new Track(BLOCKS.find((b) => b.kind === 'kart')!.x0 + 11, BLOCKS.find((b) => b.kind === 'kart')!.z0 + 11);
  readonly coins: THREE.Vector3[] = [];
  traffic!: Traffic;
  crowd!: Crowd;
  train!: Train;
  readonly rain: Rain;
  /** The festival on the real calendar today, if any. */
  festive: Festive | null = null;
  get season() {
    return this.festive?.season ?? null;
  }
  /** How wet the roads are, 0 to 1. */
  get wet() {
    return this.rain.wet;
  }
  /** Smallest share of traffic wanted by whatever is going on. */
  jam = 0;
  private brolly: THREE.Object3D | null = null;
  private chunks: ChunkInfo[] = [];
  /** Everything above ground, put away while he is in the museum or under the sea. */
  private city: THREE.Object3D[] = [];
  private coinMesh!: THREE.InstancedMesh;
  private markers: { spot: Spot; sprite: THREE.Sprite; ring: THREE.Mesh }[] = [];
  readonly beam: THREE.Mesh;
  readonly eventArch = new THREE.Group();
  t = 0;

  constructor(readonly scene: THREE.Scene, public q: Quality) {
    this.sky = new Sky(scene);
    this.setShadow(q);
    this.rain = new Rain(scene, q.name === 'low' ? 420 : q.name === 'medium' ? 800 : 1400);
    const g = new THREE.CylinderGeometry(1.4, 1.4, 60, 16, 1, true);
    g.translate(0, 30, 0);
    this.beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc61a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.beam.visible = false;
    scene.add(this.beam);
  }
  setShadow(q: Quality) {
    this.q = q;
    const s = this.sky.sun;
    s.castShadow = q.shadow > 0;
    if (q.shadow) {
      s.shadow.mapSize.set(q.shadow, q.shadow);
      s.shadow.map?.dispose();
      s.shadow.map = null;
      const c = s.shadow.camera;
      c.left = c.bottom = -q.range;
      c.right = c.top = q.range;
      c.updateProjectionMatrix();
    }
  }

  /** Builds block by block, yielding so the loading bar can move. */
  async build(progress: (p: number) => void) {
    const { scene, mats } = this;
    const k: Build = { col: this.col, rng: new Rng(2024), root: new THREE.Group(), anims: this.anims, parked: [], mats };
    scene.add(k.root);
    const slab = new Geo();
    slab.metric = true;
    slab.flat(-1300, -1300, 1300, 1300, 0, 0x696a6b);
    const ground = new THREE.Mesh(slab.build(), mats.solid);
    ground.receiveShadow = true;
    scene.add(ground);
    this.city.push(ground, k.root);

    const chunks = BLOCKS.map(() => new Chunk());
    let done = 0;
    const tick = async () => {
      progress(++done / (BLOCKS.length + 6));
      await new Promise((r) => setTimeout(r, 0));
    };
    for (const b of BLOCKS) {
      const ch = chunks[b.id];
      pavement(b, ch);
      if (b.kind === 'shops') shops(b, ch, k);
      else if (b.kind === 'office') offices(b, ch, k);
      else if (b.kind === 'condo') condos(b, ch, k);
      else if (b.kind === 'kart') buildTrack(b, ch, k, this.track);
      else LANDMARK_BUILDERS[b.kind]?.(b, ch, k);
      stands(b, ch, k);
      streetSide(b, ch, k);
      for (const s of SPOTS) if (s.kind === 'scoot' && s.x > b.x0 && s.x < b.x1 && s.z > b.z0 && s.z < b.z1) scooters(ch, k, s.x - Math.sin(s.a!) * 1.9, s.z - Math.cos(s.a!) * 1.9, s.a!);
      if (b.id % 2) await tick();
      else done++;
    }
    roads(chunks, k);
    const group = new THREE.Group();
    this.city.push(group);
    group.matrixAutoUpdate = false;
    scene.add(group);
    for (const b of BLOCKS) {
      const meshes = chunks[b.id].build(mats, group, true, this.q.name === 'high');
      this.chunks.push({ meshes, cx: b.cx, cz: b.cz, r: Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2, tall: TALL.has(b.kind) });
    }
    await tick();
    const rail = new Chunk();
    railway(rail, k);
    boundary(rail, k);
    rail.build(mats, group);
    const back = new Chunk();
    backdrop(back, k);
    back.build(mats, group, false);
    await tick();

    this.traffic = new Traffic(scene, this.q.cars, mats.gloss, mats.glow, k.parked!);
    this.crowd = new Crowd(scene, this.q.npcs + 28, mats.solid, [
      { x: 100, z: 97.4, a: 0 }, { x: -132, z: -261.8, a: 0 }, { x: 6, z: 66.8, a: Math.PI }, { x: -233.2, z: 178, a: -Math.PI / 2 },
      { x: -340, z: 215.4, a: 0 }, { x: 236, z: -199.6, a: 0 }, { x: -245.4, z: 203, a: Math.PI / 2 }, { x: 302.5, z: 249.6, a: Math.PI },
      // Club captains, job bosses and guides
      { x: 197.6, z: -132.4, a: 0, kind: 'atlet' }, { x: -311.6, z: 14.4, a: Math.PI / 2, kind: 'uncle' }, { x: 6.2, z: -131.3, a: 0.2, kind: 'abang' }, { x: 153.6, z: 102.4, a: 0, kind: 'kakak' }, { x: 120, z: -106.4, a: Math.PI, kind: 'abang' },
      { x: 28.6, z: -11.2, a: 0, kind: 'abang' }, { x: -88, z: -253.9, a: 0, kind: 'uncle' }, { x: -313.2, z: 46.6, a: Math.PI / 2, kind: 'kakak' }, { x: -243, z: -265.6, a: 0, kind: 'makcik' }, { x: -252, z: -265.6, a: 0, kind: 'makcik' }, { x: -226.4, z: -263.6, a: 0.2, kind: 'uncle' },
      { x: -362.6, z: -276, a: 0.3, kind: 'uncle' }, { x: 236.4, z: -101.6, a: Math.PI, kind: 'kakak' }, { x: -4.6, z: 283.6, a: Math.PI, kind: 'uncle' }, { x: 170.2, z: -210.6, a: Math.PI / 2, kind: 'kakak' }, { x: -346.4, z: 335.6, a: 0.4, kind: 'makcik' },
      { x: -312.9, z: 188, a: -Math.PI / 2 }, { x: -320.9, z: 184, a: Math.PI / 2 }, { x: -384.2, z: 205.2, a: 0 }, { x: -113, z: -14.2, a: 0 }, { x: -371.4, z: 283.9, a: Math.PI },
      // Sellers at every other stall of the pasar malam
      ...Array.from({ length: 11 }, (_, i) => ({ x: -240 + (i % 2 ? 6.6 : -6.6), z: -98 + i * 7.6 + (i % 2 ? 2 : 0), a: i % 2 ? -Math.PI / 2 : Math.PI / 2, late: true })).filter((v) => Math.abs(v.z + 72) > 4.6 && Math.abs(v.z + 48) > 4),
    ]);
    const moor = scene.getObjectByName('moored')!, tints = [0xffffff, 0xffc2d6, 0xbfe3ff];
    (moor.userData.at as number[][]).forEach(([x, z, a], i) => {
      const m = new THREE.Mesh(glossGeo(pieces('angsa', { paint: tints[i] })), mats.gloss);
      m.position.set(x, -0.14, z);
      m.rotation.y = a;
      m.castShadow = m.receiveShadow = true;
      moor.add(m);
      this.anims.push((t) => (m.position.y = -0.14 + Math.sin(t * 1.5 + i * 2) * 0.022));
    });
    this.train = new Train(scene, mats.gloss);
    const season = seasonNow();
    if (season) this.festive = new Festive(scene, mats, this.col, season);
    await tick();
    this.makeCoins(k.rng);
    this.makeMarkers();
    this.makeArch();
    await tick();
  }

  private makeCoins(rng: Rng) {
    const add = (x: number, z: number, y?: number) => {
      const g = y ?? this.col.ground(x, z, 0.4, 0.6);
      this.coins.push(new THREE.Vector3(x, g + 0.85, z));
    };
    for (let i = 0; i < 5; i++) add(-120, -60 + 14 + i * 7, hillH(-120, -60 + 14 + i * 7));
    for (let i = 0; i < 4; i++) add(-12 + i * 8, -300, 5.12);
    for (let i = 0; i < 6; i++) add(272 + Math.sin((i / 6) * TAU) * 9, 187 + Math.cos((i / 6) * TAU) * 9, TRX_ROOF.y);
    for (const [x, z] of [[0, -180], [-20, -228], [20, -228], [0, -132], [28, -170]]) add(x, z, this.col.raw(x, z));
    for (let i = 0; i < 4; i++) add(-240, 146 + i * 20);
    for (let i = 0; i < 4; i++) add(-30 + i * 18, 60.6);
    for (let i = 0; i < 3; i++) add(-240, 288 + i * 12);
    for (let i = 0; i < 3; i++) add(-392 + i * 16, 50);
    for (let i = 0; i < 3; i++) add(201 + Math.sin(i * 2) * 25, -245 + Math.cos(i * 2) * 33);
    for (const [x, z] of [[-120, -300], [-146, -300], [-360, 326], [-232, 62], [-388, 88], [60, 0], [120, 104], [-300, 0], [420, 0], [-420, -100]]) add(x, z);
    let guard = 0;
    while (this.coins.length < 60 && guard++ < 900) {
      const b = rng.pick(BLOCKS), side = rng.chance(0.5), u = rng.range(20, 100), e = rng.chance(0.5);
      const x = side ? (e ? b.x0 + 9.7 : b.x1 - 9.7) : b.x0 + u, z = side ? b.z0 + u : e ? b.z0 + 9.7 : b.z1 - 9.7;
      if (this.col.inside(x, 1, z, 0.8) || this.coins.some((c) => Math.hypot(c.x - x, c.z - z) < 45)) continue;
      add(x, z, KERB);
    }
    const g = new Geo();
    g.tube([0, 0, -0.045], [0, 0, 0.045], 0.36, 0xffc61a, 28);
    for (const s of [1, -1]) g.at(0, 0, s * 0.046, s > 0 ? 0 : Math.PI, () => {
      const m = g.vert(0, 0, 0, 0, 0, 1, [1, 0.72, 0.12]);
      for (let j = 0; j <= 28; j++) g.vert(Math.cos((j / 28) * TAU) * 0.36, Math.sin((j / 28) * TAU) * 0.36, 0, 0, 0, 1, [1, 0.56, 0.03]);
      for (let j = 0; j < 28; j++) g.tri(m, m + 1 + j, m + 2 + j);
      g.box(0, -0.15, 0.01, 0.09, 0.3, 0.02, [1, 0.9, 0.55]);
    });
    this.coinMesh = new THREE.InstancedMesh(g.build(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a4b00, emissiveIntensity: 0.6 }), this.coins.length);
    this.coinMesh.frustumCulled = false;
    this.scene.add(this.coinMesh);
  }

  private makeMarkers() {
    const icon = (kind: Spot['kind']) => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!;
      // Rotated-square warning-sign shape, like Malaysian road signs
      g.translate(64, 60);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#14181f';
      g.beginPath();
      g.roundRect(-40, -40, 80, 80, 12);
      g.fill();
      g.fillStyle = SPOT_COLORS[kind];
      g.beginPath();
      g.roundRect(-35, -35, 70, 70, 9);
      g.fill();
      g.rotate(-Math.PI / 4);
      g.fillStyle = g.strokeStyle = '#fff';
      g.lineWidth = 6;
      g.lineCap = g.lineJoin = 'round';
      drawIcon(g, kind);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false });
    };
    const mats = new Map<string, THREE.SpriteMaterial>();
    const ringG = new THREE.RingGeometry(1.15, 1.5, 28).rotateX(-Math.PI / 2);
    for (const spot of SPOTS) {
      if (!mats.has(spot.kind)) mats.set(spot.kind, icon(spot.kind));
      const sprite = new THREE.Sprite(mats.get(spot.kind)!);
      const y = this.col.ground(spot.x, spot.z, 0.3, 0.5);
      sprite.position.set(spot.x, y + 3.6, spot.z);
      const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: SPOT_COLORS[spot.kind], transparent: true, opacity: 0.85, depthWrite: false }));
      ring.position.set(spot.x, y + 0.07, spot.z);
      this.scene.add(sprite, ring);
      this.markers.push({ spot, sprite, ring });
    }
  }
  private makeArch() {
    const ch = new Chunk(), [x, z] = ROUTE_START;
    ch.at(x, 0, z, 0, () => {
      for (const s of [-1, 1]) {
        ch.solid.capsule(0, 0.6, s * 6.4, 0.7, 0.6, 4.6, 0x12a566, 10);
        ch.solid.capsule(0, 2, s * 6.4, 0.72, 0.72, 0.7, 0xffc61a, 10);
      }
      ch.solid.tube([0, 5.7, -6.6], [0, 5.7, 6.6], 0.85, 0x12a566, 10);
    });
    ch.sign('KL CAR FREE MORNING', x - 0.92, 5.7, z, 11, 1.5, -Math.PI / 2);
    ch.sign('KL CAR FREE MORNING', x + 0.92, 5.7, z, 11, 1.5, Math.PI / 2);
    // Cones closing the junctions along the route
    for (const [cx, cz] of [[60, -120], [60, 0], [60, 120], [-60, 120], [-180, 120], [-180, 0], [-180, -120], [-60, -120]])
      for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ox = cx + ux * 12, oz = cz + uz * 12;
        const onRoute = ((Math.abs(oz) === 120 && ox > -180 && ox < 60) || ((ox === 60 || ox === -180) && Math.abs(oz) < 120));
        if (onRoute) continue;
        for (let i = -2; i <= 2; i++) {
          const px = ox + uz * i * 2.6, pz = oz + ux * i * 2.6;
          ch.solid.cyl(px, 0.04, pz, 0.22, 0.05, 0.75, 0xff6b1a, 7);
          ch.solid.box(px, 0, pz, 0.5, 0.05, 0.5, 0x22282c);
          ch.solid.cyl(px, 0.32, pz, 0.155, 0.115, 0.18, 0xffffff, 7, { cap: false });
        }
      }
    ch.build(this.mats, this.eventArch);
    this.eventArch.visible = false;
    this.scene.add(this.eventArch);
  }

  private grey = new THREE.Color();
  /** Clouds over: dimmer sun, closer fog, and an umbrella if he packed one. */
  /** Inside one of the halls below the map. */
  hall = false;
  private weather(dt: number, cam: THREE.PerspectiveCamera, o: { indoors: boolean; cover: boolean; boy: { human: Humanoid; pace: number } | null }) {
    const r = this.rain, S = this.sky, k = o.indoors ? 0 : r.on, day = 1 - S.night;
    r.update(dt, S.clock, cam, o.indoors, S.night, innerHeight * this.q.pixels);
    S.fog.near = 140 - 105 * k;
    S.fog.far = 760 - 400 * k;
    if (k) {
      this.grey.setHex(0x8b99a6).multiplyScalar(0.18 + 0.82 * day);
      skyU.hor.value.lerp(this.grey, 0.82 * k);
      this.grey.setHex(0x5f6e7d).multiplyScalar(0.16 + 0.84 * day);
      skyU.top.value.lerp(this.grey, 0.82 * k);
      skyU.sunC.value.multiplyScalar(1 - 0.85 * k);
      S.fog.color.copy(skyU.hor.value);
      S.sun.intensity *= 1 - 0.72 * k * day;
      S.hemi.intensity *= 1 - 0.12 * k;
      if (r.flash > 0) S.hemi.intensity += r.flash * r.flash * 3.5;
    }
    const up = !!o.boy && o.cover && k > 0.2 && o.boy.pace < 0.02;
    if (up && !this.brolly) (this.brolly = new THREE.Mesh(glossGeo(brolly(false, 0xf2b40f)), this.mats.gloss)), (this.brolly.castShadow = true);
    if (!this.brolly) return;
    if (o.boy && this.brolly.parent !== o.boy.human.root) o.boy.human.root.add(this.brolly), this.brolly.position.set(HOLD.x, HOLD.y + HOLD.up, HOLD.z), (o.boy.human.brolly = this.brolly);
    this.brolly.visible = up;
  }
  private o = new THREE.Object3D();
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  update(dt: number, focus: THREE.Vector3, speed: number, cam: THREE.PerspectiveCamera, o: { collected: Set<number>; solidPlayer: boolean; carFree: boolean; closed: boolean; markers: boolean; indoors: boolean; cover: boolean; boy: { human: Humanoid; pace: number } | null }) {
    this.t += dt;
    this.sky.update(dt, focus, cam.position, this.q.range);
    this.weather(dt, cam, o);
    this.mats.setNight(this.sky.night);
    for (const a of this.anims) a(this.t, dt, this.sky.night);
    Fleet.aim(cam);
    this.traffic.active = !o.carFree && !o.closed;
    this.traffic.level = Math.min(1, Math.max(this.jam, rushHour(this.sky.day, this.sky.hour) + this.rain.on * 0.2));
    this.crowd.dark = this.sky.night > 0.35;
    this.crowd.rain = o.indoors ? 0 : this.rain.on;
    this.festive?.update(this.t, this.sky.night);
    this.eventArch.visible = o.carFree;
    this.traffic.update(dt, focus, o.solidPlayer);
    this.crowd.update(dt, this.t, { x: focus.x, y: focus.y, z: focus.z, speed }, o.carFree);
    this.train.update(dt);

    for (const q of this.city) q.visible = !this.hall;
    if (!this.hall) for (const c of this.chunks) {
      const d = Math.hypot(c.cx - cam.position.x, c.cz - cam.position.z) - c.r, near = d < this.q.view * 0.55, vis = d < this.q.view;
      for (const m of c.meshes) {
        const n = m.name, big = n === 'flat' || n === 'glass' || n === 'steel' || n === 'solid' || n === 'glow';
        m.visible = n === 'fine' ? d < this.q.view * 0.1 : (vis && (near || big || (n === 'leaf' && d < this.q.view * 0.8))) || (c.tall && big);
      }
    }
    this.coins.forEach((p, i) => {
      if (o.collected.has(i) || Math.abs(p.x - focus.x) > 110 || Math.abs(p.z - focus.z) > 110) return this.coinMesh.setMatrixAt(i, this.zero);
      this.o.position.set(p.x, p.y + Math.sin(this.t * 2.4 + i) * 0.1, p.z);
      this.o.rotation.y = this.t * 2.6 + i;
      this.o.updateMatrix();
      this.coinMesh.setMatrixAt(i, this.o.matrix);
    });
    this.coinMesh.instanceMatrix.needsUpdate = true;
    const dark = this.sky.night > 0.35;
    for (const m of this.markers) {
      const d = Math.hypot(m.spot.x - cam.position.x, m.spot.z - cam.position.z), on = o.markers && d < 150 && (!m.spot.night || dark);
      m.sprite.visible = on;
      m.ring.visible = on && d < 60;
      const s = 1.5 + Math.max(0, d - 12) * 0.032;
      m.sprite.scale.set(s, s, 1);
      m.sprite.position.y = m.ring.position.y + 2.7 + s * 0.45 + Math.sin(this.t * 2.2) * 0.12;
      m.ring.scale.setScalar(1 + Math.sin(this.t * 3) * 0.05);
    }
  }
}

/** Draws one of the menu icons on a canvas, centred. */
function strokeIcon(g: CanvasRenderingContext2D, name: string) {
  const src = icon(name), num = (t: string, k: string) => Number(new RegExp(`\\b${k}="([\\d.]+)"`).exec(t)?.[1] ?? 0);
  g.save();
  g.scale(2, 2);
  g.translate(-12, -12);
  g.lineWidth = 2.6;
  for (const [t, tag] of src.matchAll(/<(path|circle|rect)[^>]*>/g)) {
    if (tag === 'path') g.stroke(new Path2D(/ d="([^"]+)"/.exec(t)![1]));
    else {
      g.beginPath();
      tag === 'circle' ? g.arc(num(t, 'cx'), num(t, 'cy'), num(t, 'r'), 0, TAU) : g.roundRect(num(t, 'x'), num(t, 'y'), num(t, 'width'), num(t, 'height'), num(t, 'rx'));
      g.stroke();
    }
  }
  g.restore();
}
export function drawIcon(g: CanvasRenderingContext2D, kind: Spot['kind']) {
  const L = (...p: number[]) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]);
    g.stroke();
  };
  const C = (x: number, y: number, r: number, fill = false) => {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    fill ? g.fill() : g.stroke();
  };
  switch (kind) {
    case 'food':
      L(-15, -6, -11, 18, 9, 18, 13, -6, -15, -6);
      g.beginPath();
      g.arc(14, 4, 8, -1.3, 1.5);
      g.stroke();
      L(-7, -14, -5, -20);
      L(4, -14, 6, -20);
      break;
    case 'shop':
      L(-8, -18, -20, -9, -14, 0, -11, -2, -11, 18, 11, 18, 11, -2, 14, 0, 20, -9, 8, -18);
      g.beginPath();
      g.arc(0, -19, 8, 0.2, 2.9);
      g.stroke();
      break;
    case 'skate':
      L(-24, -5, -16, 2, 16, 2, 24, -5);
      C(-11, 12, 4, true);
      C(11, 12, 4, true);
      break;
    case 'kart':
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2 === 0) g.fillRect(-14 + c * 8, -18 + r * 8, 8, 8);
      L(-17, -20, -17, 20);
      break;
    case 'carfree':
      C(4, -17, 5, true);
      L(-12, -3, 0, -7, 6, 3, -2, 9, 3, 20);
      L(6, -2, 15, 2);
      L(-2, 9, -14, 14);
      break;
    case 'rail':
      g.beginPath();
      g.roundRect(-13, -20, 26, 30, 7);
      g.stroke();
      L(-12, -4, 12, -4);
      L(-9, 13, -14, 21);
      L(9, 13, 14, 21);
      break;
    case 'batik':
      L(-20, -14, 20, -14);
      L(-15, -14, -15, 16, 15, 16, 15, -14);
      for (let i = 0; i < 5; i++) C(Math.sin((i / 5) * TAU) * 7, 2 - Math.cos((i / 5) * TAU) * 7, 3.6, true);
      break;
    case 'busk':
      C(-9, 13, 6, true);
      C(12, 8, 6, true);
      L(-4, 12, -4, -15, 17, -20, 17, 7);
      L(-4, -6, 17, -11);
      break;
    case 'tawar':
      L(-4, -20, 18, -20, 18, 2, -2, 21, -21, 1, -4, -20);
      C(9, -11, 3, true);
      L(-10, 2, 1, 12);
      break;
    case 'raga':
      C(0, 0, 18);
      L(-16, -7, 16, -7);
      L(-16, 7, 16, 7);
      L(-7, -16, -7, 16);
      L(7, -16, 7, 16);
      break;
    case 'terjun':
      g.beginPath();
      g.arc(0, -3, 20, Math.PI, TAU);
      g.closePath();
      g.stroke();
      L(-20, -3, 0, 18, 20, -3);
      L(0, -3, 0, 18);
      C(0, 20, 3.5, true);
      break;
    case 'perahu':
      g.beginPath();
      g.moveTo(16, -16);
      g.bezierCurveTo(8, -24, 0, -16, 6, -7);
      g.bezierCurveTo(12, 2, 4, 6, -20, -4);
      g.bezierCurveTo(-20, 14, -8, 18, 4, 18);
      g.bezierCurveTo(18, 18, 20, 4, 14, -5);
      g.stroke();
      L(16, -16, 23, -13);
      break;
    case 'tarik':
      L(-22, -20, -8, -20, -10, -8, -20, -8, -22, -20);
      L(4, 6, 20, 6, 18, 20, 6, 20, 4, 6);
      g.beginPath();
      g.moveTo(-8, -14);
      g.quadraticCurveTo(10, -14, 12, 4);
      g.stroke();
      break;
    case 'scoot':
      C(-14, 15, 5.5);
      C(15, 15, 5.5);
      L(-8, 14, 8, 14, 3, -20, -7, -20);
      break;
    case 'bike':
      C(-13, 9, 9);
      C(13, 9, 9);
      L(-13, 9, -5, -7, 8, -7, 13, 9);
      L(-5, -7, 0, 9, 8, -7);
      break;
    default:
      strokeIcon(g, SPOT_ICONS[kind]);
  }
}
