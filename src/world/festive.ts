import * as THREE from 'three';
import { TAU } from '../core/util';
import type { Collision } from './collision';
import { Chunk, type Mats } from './mats';
import { Fleet, pieces } from './solid';

export interface Season {
  /** Unique per festival and year, so next year's presents are new ones. */
  key: string;
  id: 'cny' | 'raya' | 'deepavali' | 'merdeka' | 'cuti';
  name: string;
  sign: string;
  greet: string;
  /** What people say when you stop them. */
  hello: string;
  /** Kak Mira explains, once a season. */
  about: string;
  item: string;
  model: string;
  tint: number;
  pay: number;
}
type Info = Omit<Season, 'key'>;
const INFO: Record<Season['id'], Info> = {
  cny: { id: 'cny', name: 'Tahun Baru Cina', sign: 'GONG XI FA CAI', greet: 'Gong Xi Fa Cai!', hello: 'Gong Xi Fa Cai! Have some mandarin oranges, take two, must be two.', about: 'Chinese New Year! Lanterns are up all over town, and I heard eight ang pau are lying around KL. Keep your eyes open.', item: 'Ang Pau', model: 'angpau', tint: 0xd01818, pay: 8 },
  raya: { id: 'raya', name: 'Hari Raya', sign: 'SELAMAT HARI RAYA', greet: 'Selamat Hari Raya!', hello: 'Selamat Hari Raya, maaf zahir batin! Come eat rendang at my house.', about: 'Selamat Hari Raya! The whole city smells of rendang. Eight packets of duit raya are waiting around KL. Go and find them.', item: 'Duit Raya', model: 'angpau', tint: 0x12804a, pay: 8 },
  deepavali: { id: 'deepavali', name: 'Deepavali', sign: 'SELAMAT DEEPAVALI', greet: 'Selamat Deepavali!', hello: 'Happy Deepavali! My mother made four kinds of murukku. Four!', about: 'Deepavali, the festival of lights! Little India is shining. Eight oil lamps are burning around the city. Find them all.', item: 'Diya', model: 'diya', tint: 0xb5562c, pay: 8 },
  merdeka: { id: 'merdeka', name: 'Bulan Kemerdekaan', sign: 'HARI MERDEKA', greet: 'Merdeka! Merdeka! Merdeka!', hello: 'Merdeka! Going to Dataran for the parade? Go early, or you only see heads.', about: 'It is Merdeka month! Flags on every street. I left eight little presents around town for whoever loves this city most.', item: 'Hadiah Merdeka', model: 'hadiah', tint: 0x1c3f94, pay: 8 },
  cuti: { id: 'cuti', name: 'Cuti Akhir Tahun', sign: 'SELAMAT TAHUN BARU', greet: 'Selamat Tahun Baru!', hello: 'Year-end holidays! The malls are so bright I need sunglasses at night.', about: 'Year-end holidays, and the malls have gone crazy with lights! Eight presents are hidden around KL. Find them before New Year.', item: 'Hadiah', model: 'hadiah', tint: 0xc4202c, pay: 8 },
};
/** Festival days, from the published calendars. Each lasts from some days before to some days after. */
const DAYS: [Season['id'], number, number, string[]][] = [
  ['cny', 14, 14, ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03']],
  ['raya', 14, 14, ['2026-03-21', '2027-03-10', '2028-02-27', '2029-02-15', '2030-02-05']],
  ['deepavali', 12, 5, ['2026-11-08', '2027-10-28', '2028-10-17', '2029-11-05', '2030-10-26']],
  ['merdeka', 15, 16, ['2026-08-31', '2027-08-31', '2028-08-31', '2029-08-31', '2030-08-31']],
  ['cuti', 16, 5, ['2026-12-27', '2027-12-27', '2028-12-27', '2029-12-27', '2030-12-27']],
];
export function seasonNow(now = new Date()): Season | null {
  const ask = new URLSearchParams(location.search).get('musim') as Season['id'] | null;
  if (ask && INFO[ask]) return { ...INFO[ask], key: ask + now.getFullYear() };
  let best: Season | null = null, near = 99;
  for (const [id, before, after, list] of DAYS) for (const d of list) {
    const n = (now.getTime() - new Date(d + 'T12:00:00').getTime()) / 864e5;
    if (n < -before || n > after || Math.abs(n) > near) continue;
    near = Math.abs(n);
    best = { ...INFO[id], key: id + d.slice(0, 4) };
  }
  return best;
}

/** Jalur Gemilang, drawn from its real proportions. */
function flag() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 14; i++) (g.fillStyle = i % 2 ? '#fff' : '#cc0001'), g.fillRect(0, (i * 128) / 14, 256, 128 / 14 + 0.5);
  g.fillStyle = '#010066';
  g.fillRect(0, 0, 128, (8 * 128) / 14);
  g.fillStyle = '#fc0';
  g.beginPath();
  g.arc(50, 36.5, 25, 0, TAU);
  g.fill();
  g.fillStyle = '#010066';
  g.beginPath();
  g.arc(58, 36.5, 22, 0, TAU);
  g.fill();
  g.fillStyle = '#fc0';
  g.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU - Math.PI / 2, r = i % 2 ? 11.5 : 22;
    g.lineTo(82 + Math.cos(a) * r, 36.5 + Math.sin(a) * r);
  }
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Roads clear of the railway, hung from side to side. */
const STREETS: [number, number, number, number][] = [[62, 120, 178, 120], [60, 4, 60, 116], [62, -120, 178, -120], [-300, 122, -300, 238], [-298, -120, -182, -120], [182, 0, 298, 0], [-58, 120, 58, 120]];
/** Where the signs hang across the road. */
const GATES: [number, number, number][] = [[120, 120, Math.PI / 2], [60, 60, 0], [-300, 180, 0], [120, -120, Math.PI / 2], [-240, -120, Math.PI / 2], [240, 0, Math.PI / 2]];
const SPOTS: [number, number][] = [[130, 107.5], [16, 50], [226, -209.6], [-306, 88], [-248, 150], [-130, 246], [252, -108], [-132, -107]];
const Y = 7.2, SAG = 1.1, HALF = 9.6, STEP = 14.5;

export class Festive {
  readonly count = SPOTS.length;
  private group = new THREE.Group();
  private fleet: Fleet;
  private gift: Fleet;
  private at: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  private spots: THREE.Vector3[] = [];
  private bulbs: THREE.InstancedMesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private halo: THREE.Mesh[] = [];
  private got = new Set<number>();
  private o = new THREE.Object3D();
  private white = new THREE.Color(0xffffff);
  constructor(scene: THREE.Scene, mats: Mats, col: Collision, readonly season: Season) {
    const S = season, big = S.id === 'cny' ? 1.5 : S.id === 'raya' ? 3.6 : S.id === 'deepavali' ? 1 : 1.6, name = S.id === 'cny' || S.id === 'deepavali' ? 'tanglung' : S.id === 'raya' ? 'ketupat' : 'tanglung';
    const hues = { cny: [0xd8201c], raya: [0x8fb03a, 0x2f8f52, 0xd9b44a], deepavali: [0xe0a020, 0xc93a86, 0x7a3fb5, 0xe2641c], merdeka: [], cuti: [0xc4202c, 0x1f8f4e, 0xe8c04a, 0x2b7bd0] }[S.id];
    const lights: [THREE.Vector3, THREE.Color][] = [], glow = { cny: [0xff5a3c, 0xffc266], raya: [0x7dffb0, 0xffe08a], deepavali: [0xffb52e, 0xff5fae, 0xb57bff], merdeka: [0xff5a5a, 0xffffff, 0x6a8cff], cuti: [0xffd27a, 0xff6a5e, 0x7dffb0, 0x8ac6ff] }[S.id].map((c) => new THREE.Color(c));
    const ch = new Chunk(), flags: THREE.Matrix4[] = [], o = this.o;
    for (const [x0, z0, x1, z1] of STREETS) {
      const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, n = Math.floor((L - 24) / STEP);
      for (let i = 0; i <= n; i++) {
        const s = 12 + ((L - 24) * i) / n, cx = x0 + ux * s, cz = z0 + uz * s, p = (u: number): [number, number, number] => [cx + uz * HALF * u, Y - SAG * (1 - u * u), cz - ux * HALF * u];
        if (GATES.some(([gx, gz]) => Math.hypot(gx - cx, gz - cz) < 5)) continue;
        for (let k = 0; k < 10; k++) ch.fine.tube(p(-1 + k / 5), p(-1 + (k + 1) / 5), 0.018, 0x2a2f36, 4);
        for (let k = 0; k <= 18; k++) lights.push([new THREE.Vector3(...p(-0.96 + (k / 18) * 1.92)).add(new THREE.Vector3(0, -0.07, 0)), glow[k % glow.length]]);
        for (let k = -2; k <= 2; k++) {
          const q = p(k * 0.38);
          if (S.id === 'merdeka') {
            o.position.set(q[0], q[1] - 0.52, q[2]);
            o.rotation.set(0, Math.atan2(ux, uz) + (k % 2) * 0.12, 0);
            o.scale.set(1.9, 0.95, 1);
            o.updateMatrix();
            flags.push(o.matrix.clone());
            continue;
          }
          o.position.set(q[0], q[1] - (S.id === 'raya' ? 1.05 : 0.02), q[2]);
          o.rotation.set(0, i * 1.7 + k, 0);
          o.scale.setScalar(big * (k ? 1 : 1.25));
          o.updateMatrix();
          this.at.push({ m: o.matrix.clone(), c: new THREE.Color(hues[(i + k + 8) % hues.length]) });
        }
      }
    }
    for (const [x, z, r] of GATES) {
      ch.sign(S.sign, x, 6.5, z, 11, 1.5, r, true);
      for (const e of [-1, 1]) ch.solid.cyl(x + Math.cos(r) * 7.6 * e, 0, z - Math.sin(r) * 7.6 * e, 0.11, 0.09, 7.4, 0x4a525c, 8);
      ch.solid.tube([x - Math.cos(r) * 7.6, 7.32, z + Math.sin(r) * 7.6], [x + Math.cos(r) * 7.6, 7.32, z - Math.sin(r) * 7.6], 0.06, 0x4a525c, 6);
    }
    ch.build(mats, this.group, true);
    // Bulbs run round the crown of the trees outside the malls too
    for (const [cx, cz, r, h] of [[146, 88, 5, 5], [106, -131, 4, 6], [236, 129, 4.5, 6]]) for (let i = 0; i < 90; i++) {
      const u = i / 90, a = u * TAU * 7;
      lights.push([new THREE.Vector3(cx + Math.cos(a) * r * (1 - u * 0.9), 0.4 + u * h * 1.5, cz + Math.sin(a) * r * (1 - u * 0.9)), glow[i % glow.length]]);
    }
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), lights.length);
    lights.forEach(([p, c], i) => (this.bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)), this.bulbs.setColorAt(i, c)));
    this.bulbs.frustumCulled = false;
    this.group.add(this.bulbs);
    if (flags.length) {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: flag(), side: THREE.DoubleSide }), flags.length);
      flags.forEach((f, i) => m.setMatrixAt(i, f));
      m.castShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
    }
    this.fleet = new Fleet(this.group, mats.gloss, Math.max(1, this.at.length), pieces(name), S.id === 'raya' ? null : pieces(name + '/far'), 1.2, 26, 190);
    this.gift = new Fleet(this.group, mats.gloss, SPOTS.length, pieces(S.model), null, 1, 0, 120);
    const ring = new THREE.RingGeometry(0.55, 0.72, 28).rotateX(-Math.PI / 2);
    for (const [x, z] of SPOTS) {
      let px = x, pz = z;
      for (let i = 0; i < 24 && col.inside(px, 0.8, pz, 0.8); i++) (px = x + Math.cos(i * 2.4) * (0.6 + i * 0.25)), (pz = z + Math.sin(i * 2.4) * (0.6 + i * 0.25));
      const y = col.ground(px, pz, 0.4, 0.6);
      this.spots.push(new THREE.Vector3(px, y, pz));
      const h = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, depthWrite: false }));
      h.position.set(px, y + 0.06, pz);
      this.halo.push(h);
      this.group.add(h);
    }
    scene.add(this.group);
  }
  /** Number of the present within reach, or -1. */
  near(x: number, z: number, got: number[]) {
    return this.spots.findIndex((p, i) => !got.includes(i) && Math.hypot(p.x - x, p.z - z) < 1.5);
  }
  take(got: number[]) {
    this.got = new Set(got);
  }
  update(t: number, night: number) {
    this.fleet.begin();
    for (const a of this.at) this.fleet.put(a.m, a.c);
    this.fleet.end();
    this.gift.begin();
    const o = this.o, k = this.season.model === 'diya' ? 7 : this.season.model === 'angpau' ? 3.4 : 2.6;
    this.spots.forEach((p, i) => {
      const on = !this.got.has(i);
      this.halo[i].visible = on;
      if (!on) return;
      o.position.set(p.x, p.y + 0.5 + Math.sin(t * 2 + i) * 0.1, p.z);
      o.rotation.set(0, t * 1.6 + i, 0);
      o.scale.setScalar(k);
      o.updateMatrix();
      this.gift.put(o.matrix, this.white.setHex(this.season.tint));
      this.halo[i].scale.setScalar(1 + Math.sin(t * 3 + i) * 0.12);
    });
    this.gift.end();
    this.bulbs.material.color.setScalar(0.75 + night * 0.9 + Math.sin(t * 2.4) * 0.12);
  }
}
