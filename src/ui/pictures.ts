import { brolly } from '../world/brolly';
import * as THREE from 'three';
import { assemble, figureMat } from '../play/figure';
import { Humanoid } from '../play/humanoid';
import { find, type Shoe, type Slot, type Wear } from '../play/items';
import { boardGeo, kartGeo, makeBike } from '../play/rides';
import { BONES, REST, solve } from '../play/rig';
import { parts } from '../world/models';
import { glossGeo, pieces } from '../world/solid';

/** Which sculpt stands for a dish. */
const DISH: Record<string, string> = {
  tehtarik: 'gelas', roti: 'roti', maggi: 'maggi', milo: 'milo', bungkus: 'nasilemak', ayam: 'nasilemak', kopi: 'kopi', satay: 'satay', kelapa: 'kelapa', mata: 'ais', hokkien: 'maggi', cendol: 'cendol', pisang: 'pisang', tembikai: 'tembikai', durian: 'durian', burgerd: 'burger', balang: 'ais', payung: 'payung', latte: 'latte',
};
/** Shop pictures drawn with the game's own models, the first time each is needed. */
export class Pictures {
  private done = new Map<string, string>();
  constructor(private r: THREE.WebGLRenderer, private gloss: THREE.Material, private env: THREE.Texture | null) {}

  private shoot(o: THREE.Object3D, bg: number, w: number, h: number, dir: [number, number, number], fill: number, fov = 24, box?: THREE.Box3) {
    const r = this.r, size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, w / h, 0.02, 60), sun = new THREE.DirectionalLight(0xfff2dc, 2.5), c = new THREE.Vector3(), e = new THREE.Vector3();
    scene.background = new THREE.Color(bg);
    sun.position.set(1.6, 3, 2.4);
    scene.add(o, sun, new THREE.HemisphereLight(0xffffff, 0xb0a090, 1.55));
    scene.updateMatrixWorld(true);
    const b = box ?? new THREE.Box3().setFromObject(o);
    b.getCenter(c);
    b.getSize(e);
    const v = new THREE.Vector3(...dir).normalize(), across = Math.hypot(e.x * v.z, e.z * v.x) || 0.1, tall = e.y * Math.hypot(v.x, v.z) + Math.hypot(e.x * v.x, e.z * v.z) * Math.abs(v.y), t = Math.tan((fov * Math.PI) / 360), d = Math.max(tall / 2 / t, across / 2 / (t * (w / h))) / fill + Math.hypot(e.x * v.x, e.z * v.z) / 2;
    cam.position.copy(c).addScaledVector(v, d);
    cam.lookAt(c);
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    r.render(scene, cam);
    const q = document.createElement('canvas');
    q.width = w;
    q.height = h;
    q.getContext('2d')!.drawImage(r.domElement, 0, 0);
    r.setPixelRatio(pr);
    r.setSize(size.x, size.y, false);
    return q.toDataURL('image/jpeg', 0.88);
  }
  private keep(key: string, make: () => string) {
    return this.done.get(key) ?? this.done.set(key, make()).get(key)!;
  }
  /** A sculpted prop on a plain colour. */
  prop(name: string, bg = 0x2f7f86, paint = 0xffffff, dir: [number, number, number] = [0.35, 0.55, 1]) {
    return this.keep(name + bg + paint, () => {
      const g = glossGeo(name === 'payung' ? brolly(false, 0xf2b40f) : pieces(name, { paint })), s = this.shoot(new THREE.Mesh(g, this.gloss), bg, 160, 160, dir, 0.82);
      g.dispose();
      return s;
    });
  }
  dish(id: string): string | null {
    const n = DISH[id];
    return n ? this.prop(n, [0xb5732e, 0x2f7f86, 0x3566b0, 0x7a4d94, 0x2a8a5c][id.length % 5]) : null;
  }
  /** Shoes, boards, bikes and karts. Null for clothes, which keep their swatches. */
  item(slot: Slot, id: string): string | null {
    if (slot === 'shoe') return this.keep('shoe' + id, () => this.shoe(find('shoe', id)));
    if (slot === 'board') return this.keep('board' + id, () => {
      const g = boardGeo(find('board', id)), m = new THREE.Mesh(g, this.gloss), o = new THREE.Group();
      m.rotation.set(0, 0, 0.0);
      m.rotation.order = 'YXZ';
      m.rotation.set(-1.25, Math.PI / 2, 0);
      o.add(m);
      const s = this.shoot(o, 0x3a4c78, 240, 150, [0.12, 0.3, 1], 0.86);
      g.dispose();
      return s;
    });
    if (slot === 'bike') return this.keep('bike' + id, () => {
      const b = makeBike(this.gloss, find('bike', id)), s = this.shoot(b.root, 0x3a4c78, 240, 150, [1, 0.16, 0.42], 0.9);
      b.drop();
      return s;
    });
    if (slot === 'kart') return this.keep('kart' + id, () => {
      const p = find('kart', id), g = kartGeo(p.col, p.alt), s = this.shoot(new THREE.Mesh(g, this.gloss), 0x3a4c78, 240, 150, [0.8, 0.5, 1], 0.88);
      g.dispose();
      return s;
    });
    return null;
  }
  private figure(list: ReturnType<typeof parts>, pal: Parameters<typeof assemble>[1], fn: (m: THREE.Mesh) => string) {
    const flat = new Float32Array(BONES * 12), bones = Array.from({ length: BONES * 3 }, () => new THREE.Vector4());
    solve(REST, flat);
    bones.forEach((b, i) => b.fromArray(flat, i * 4));
    const { m, depth, U } = figureMat(bones, 0xc68a5c), g = assemble(list, pal), mesh = new THREE.Mesh(g, m);
    m.envMap = this.env;
    mesh.frustumCulled = false;
    const s = fn(mesh);
    g.dispose();
    m.dispose();
    depth.dispose();
    U.uFace.value.dispose();
    return s;
  }
  private shoe(s: Shoe) {
    const race = s.style !== 'street', list = [...parts(race ? 'shoe/race' : 'shoe'), ...(race ? parts('shoe/' + s.style) : [])];
    return this.figure(list, { shoe: { col: s.col, rough: 0.5 }, shoealt: { col: s.alt, rough: 0.45 }, mark: { col: s.mark, rough: 0.4 }, sole: { col: s.sole, rough: 0.6 }, sock: 0xf4f6f7, skin: 0xc68a5c }, (m) =>
      this.shoot(m, 0x3a4c78, 240, 150, [1, 0.42, 0.62], 0.92, 22, new THREE.Box3(new THREE.Vector3(-0.17, 0, -0.1), new THREE.Vector3(0.17, 0.15, 0.24))));
  }
  /** The boy as he is dressed right now, head to toe. */
  me(w: Wear) {
    const h = new Humanoid(w);
    h.snap('peace');
    const s = this.shoot(h.root, 0x2b4a78, 240, 400, [0.32, 0.1, 1], 0.94, 20, new THREE.Box3(new THREE.Vector3(-0.42, 0, -0.3), new THREE.Vector3(0.42, 1.82, 0.3)));
    h.dispose();
    return s;
  }
}
