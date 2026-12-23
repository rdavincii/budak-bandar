import * as THREE from 'three';
import { damp, TAU } from '../core/util';
import { assemble, cloth, figureMat, parts, type Palette, type Print } from './figure';
import { fabric, mainDye, sample } from './acts/batik';
import { find, mine, type Wear } from './items';
import { BONES, chest, palm, poseRig, reach, REST, solve, stride, type Pose, type Rig } from './rig';
export type { Pose };

const shade = (c: number, k: number) => {
  const q = new THREE.Color(c);
  k < 1 ? q.multiplyScalar(k) : q.lerp(new THREE.Color(0xffffff), k - 1);
  return q.getHex();
};

/** The hand that holds an umbrella, and the height of the umbrella's own origin above it. */
export const HOLD = { x: -0.17, y: 1.2, z: 0.27, up: 0.31 };

/** The boy, or a kart rival when `rival` is set: one smooth skinned mesh, rebuilt when he changes clothes. */
export class Humanoid {
  readonly root = new THREE.Group();
  /** Pivot for tricks and tumbles. */
  readonly body = new THREE.Group();
  /** Left and right palm: hang things here to put them in his hands. */
  readonly hands = [new THREE.Group(), new THREE.Group()] as const;
  /** Moves with his chest, in standing coordinates. */
  readonly chest = new THREE.Group();
  private mesh: THREE.Mesh;
  private bones = Array.from({ length: BONES * 3 }, () => new THREE.Vector4());
  private flat = new Float32Array(BONES * 12);
  private look: ReturnType<typeof figureMat>;
  private r: Rig = { ...REST };
  private phase = 0;
  private blink = 2;
  squash = 1;
  /** Held over his head in the right hand while he is on foot. */
  brolly: THREE.Object3D | null = null;
  /** Where he is in his stride, in radians. */
  get stride() {
    return this.phase;
  }

  constructor(wear: Wear, private skin = 0xc68a5c, private rival = false, private pack = true) {
    this.look = figureMat(this.bones, skin);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.look.m);
    this.mesh.customDepthMaterial = this.look.depth;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.root.add(this.body);
    this.body.add(this.mesh, this.chest, ...this.hands);
    for (const h of [this.chest, ...this.hands]) h.matrixAutoUpdate = false;
    this.dress(wear);
    this.pose(0);
  }

  dress(w: Wear) {
    const top = find('top', w.top), hat = find('head', w.head), low = find('low', w.low), shoe = find('shoe', w.shoe), race = shoe.style !== 'street', skin = { col: this.skin, rough: 0.62 }, U = this.look.U;
    U.uCloth.value?.dispose();
    U.uCloth.value = null;
    U.uPrint.value.set(0, 0, 0, 0);
    this.mesh.geometry.dispose();
    if (this.rival) {
      this.mesh.geometry = assemble(parts('npc/racer/0'), { skin, top: top.main, low: low.col, shoe: 0xf1f1ee, hat: { col: hat.col, rough: 0.25 }, hatalt: { col: top.main, rough: 0.3 }, visor: { col: 0x10161d, rough: 0.08 } });
      return;
    }
    const style = top.style, legs = low.style, own = top.id === 'lukis' ? mine.cloth ?? sample('raya') : null;
    const pal: Palette = {
      skin, hair: { col: 0x1b1412, rough: 0.5 }, shoe: { col: shoe.col, rough: 0.55 }, shoealt: { col: shoe.alt, rough: 0.5 }, mark: { col: shoe.mark, rough: 0.4 }, sole: { col: shoe.sole, rough: 0.7 }, sock: legs === 'long' ? undefined : 0xf4f6f7,
      top: top.main, topalt: top.alt, topdark: shade(top.main, 0.7), under: 0xf4f1ea, samping: 0x7c1424, low: low.col,
      bag: { col: 0x23517e, rough: 0.75 }, bagalt: { col: 0xe2383f, rough: 0.75 },
      hat: { col: hat.col, rough: hat.style === 'helmet' ? 0.25 : hat.style === 'headphones' ? 0.35 : 0.9 }, hatdark: { col: shade(hat.col, 0.55), rough: 0.8 }, hatalt: { col: hat.style === 'helmet' ? 0xe2383f : 0xf6f4ee, rough: 0.6 },
    };
    if (style === 'hoodie') pal.topalt = top.alt;
    const list = [...parts('head'), ...parts('skin/hands'), ...parts('skin/neck'), ...parts(race ? 'shoe/race' : 'shoe')];
    if (race) list.push(...parts('shoe/' + shoe.style));
    if (style !== 'hoodie' && style !== 'melayu') list.push(...parts('skin/arms'));
    if (legs !== 'long') list.push(...parts('skin/legs'));
    if (this.pack && style !== 'melayu') list.push(...parts(style === 'hoodie' || style === 'vest' ? 'bagwide' : 'bag'));
    list.push(...parts(hat.style === 'none' || hat.style === 'headphones' ? 'hair/boy' : 'hair/under'));
    if (hat.style !== 'none') list.push(...parts('hat/' + hat.style));
    const cut = style === 'stripes' ? 'jersey' : style === 'batik' || top.id === 'sekolah' ? 'shirt' : style === 'plain' ? 'tee' : style;
    list.push(...parts('top/' + cut));
    list.push(...parts(legs === 'long' ? (low.id === 'cargo' ? 'low/cargo' : 'low/long') : 'low/' + legs));
    if (own) pal.top = new THREE.Color(mainDye(own)).getHex(), (pal.topalt = shade(pal.top as number, 0.72));
    else if (cut === 'shirt') pal.topalt = style === 'batik' ? shade(top.main, 0.75) : 0xe9edf2;
    if (cut === 'tee') pal.topalt = shade(top.main, 0.88);

    // One cloth print at a time: the top wins, a plain top lets the sarong show its checks
    const print: Print = style === 'stripes' ? 'stripes' : style === 'batik' ? 'batik' : style === 'melayu' ? 'songket' : legs === 'sarong' ? 'pelikat' : cut === 'tee' ? 'logo' : 'none';
    const only = print === 'songket' ? 'samping' : print === 'pelikat' ? 'low' : 'top';
    this.mesh.geometry = assemble(list.map((p) => (p.print && p.slot !== only ? { ...p, print: false } : p)), pal);
    if (print !== 'none') {
      U.uCloth.value = own ? fabric(own) : print === 'pelikat' ? cloth(print, low.col, 0xffffff) : cloth(print, top.main, print === 'logo' ? 0x1b2a3a : top.alt);
      print === 'logo' ? U.uPrint.value.set(4.6, 1, 0, 1.215) : U.uPrint.value.set(own ? 1.9 : print === 'batik' ? 2.7 : print === 'songket' ? 5 : 3.2, 0, 0, 0);
    }
  }

  /** `speed` is ground speed, `steer` -1..1, `k` a pose-specific amount. */
  animate(pose: Pose, dt: number, t: number, speed = 0, steer = 0, k = 0) {
    this.phase = (this.phase + dt * stride(pose, speed)) % TAU;
    const { g, lam } = poseRig(pose, t, this.phase, speed, steer, k), r = this.r;
    if (this.brolly?.visible) reach(g, false, HOLD.x, HOLD.y, HOLD.z, 0.6, 1, 0.3);
    for (const key in g) r[key as keyof Rig] = damp(r[key as keyof Rig], g[key as keyof Rig], lam, dt);
    this.squash = damp(this.squash, 1, 12, dt);
    this.body.scale.set(1 / Math.sqrt(this.squash), this.squash, 1 / Math.sqrt(this.squash));
    this.body.rotation.set(r.pitch, r.yaw, r.roll, 'YXZ');
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 3.5;
    this.look.U.uBlink.value = this.blink < 0 || pose === 'bail' ? 1 : 0;
    this.pose(pose === 'bike' ? -0.2 : pose === 'kart' ? -0.15 : 0);
  }
  private pose(hipZ: number) {
    solve(this.r, this.flat, 0, hipZ);
    this.bones.forEach((b, i) => b.fromArray(this.flat, i * 4));
    this.hands.forEach((h, i) => (palm(!i, h.matrix), (h.matrixWorldNeedsUpdate = true)));
    chest(this.chest.matrix);
    this.chest.matrixWorldNeedsUpdate = true;
  }
  dispose() {
    this.root.removeFromParent();
    this.look.U.uCloth.value?.dispose();
    this.mesh.geometry.dispose();
    this.look.m.dispose();
    this.look.depth.dispose();
  }
  /** Snap straight to a pose, e.g. for menus and spawns. */
  snap(pose: Pose) {
    for (let i = 0; i < 20; i++) this.animate(pose, 0.1, 0);
    this.blink = 2;
    this.look.U.uBlink.value = 0;
  }
}
