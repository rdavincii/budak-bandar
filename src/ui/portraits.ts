import * as THREE from 'three';
import { assemble, figureMat, type Palette } from '../play/figure';
import { BONES, REST, solve } from '../play/rig';
import { GIFTS } from '../play/acts/tawar';
import { waus } from '../world/crafts';
import { parts } from '../world/models';
import { glossGeo, pieces } from '../world/solid';

const LOOK: Record<string, { pal: Palette; bg: number }> = {
  abang: { bg: 0x2f7f86, pal: { skin: 0xb07a50, top: 0xe2383f, low: 0x2b3a55, hair: 0x17110f, eye: 0x120c0a, lip: 0x8f4238, brow: 0x1b1412 } },
  uncle: { bg: 0xb5732e, pal: { skin: 0xd9a273, top: 0xf4f1ea, low: 0x3a3f47, hair: 0x8b8782, eye: 0x120c0a, lip: 0x9a5040, brow: 0x6a6560 } },
  makcik: { bg: 0x7a4d94, pal: { skin: 0xc68c5f, top: 0xd6336c, low: 0xd6336c, hair: 0xf7cad0, eye: 0x120c0a, lip: 0xa8404a, brow: 0x1b1412 } },
  kakak: { bg: 0x3566b0, pal: { skin: 0xe0ac7e, top: 0xffc61a, low: 0x2b3a55, hair: 0x241a15, eye: 0x120c0a, lip: 0xb04a50, brow: 0x1b1412 } },
  pelari: { bg: 0x2a8a5c, pal: { skin: 0x8d5a3a, top: 0xffc61a, low: 0x1f2a36, hair: 0x17110f, eye: 0x120c0a, lip: 0x7a382e, brow: 0x1b1412 } },
  atlet: { bg: 0x2a8a5c, pal: { skin: 0xd9a273, top: 0x2a9d8f, low: 0x1f2a36, hair: 0x3a3f47, eye: 0x120c0a, lip: 0xa8404a, brow: 0x1b1412 } },
};
/** Head-and-shoulders pictures of the townsfolk for their speech cards, drawn once with the game's own models. */
export function portraits(r: THREE.WebGLRenderer, env: THREE.Texture | null): Record<string, string> {
  const S = 160, out: Record<string, string> = {}, size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio();
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 10), flat = new Float32Array(BONES * 12), bones = Array.from({ length: BONES * 3 }, () => new THREE.Vector4());
  solve({ ...REST, headY: -0.12, headX: 0.02 }, flat);
  bones.forEach((b, i) => b.fromArray(flat, i * 4));
  cam.position.set(0.5, 1.66, 2.35);
  cam.lookAt(0, 1.55, 0);
  r.setPixelRatio(1);
  r.setSize(S, S, false);
  for (const kind in LOOK) {
    const scene = new THREE.Scene(), { m, depth, U } = figureMat(bones, LOOK[kind].pal.skin as number), sun = new THREE.DirectionalLight(0xfff2dc, 2.6);
    scene.background = new THREE.Color(LOOK[kind].bg);
    m.envMap = env;
    sun.position.set(2, 3, 3);
    const g = assemble(parts(`npc/${kind}/0`), LOOK[kind].pal), mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    scene.add(mesh, sun, new THREE.HemisphereLight(0xffffff, 0xb0a090, 1.5));
    r.render(scene, cam);
    const c = document.createElement('canvas');
    c.width = c.height = S;
    c.getContext('2d')!.drawImage(r.domElement, 0, 0);
    out[kind] = c.toDataURL('image/jpeg', 0.86);
    g.dispose();
    m.dispose();
    depth.dispose();
    U.uFace.value.dispose();
  }
  r.setPixelRatio(pr);
  r.setSize(size.x, size.y, false);
  return out;
}

/** Pictures of the craft goods for the haggling board. */
export function gifts(r: THREE.WebGLRenderer, gloss: THREE.Material): Record<string, string> {
  const S = 240, out: Record<string, string> = {}, size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio(), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20), box = new THREE.Box3(), c = new THREE.Vector3(), e = new THREE.Vector3();
  r.setPixelRatio(1);
  r.setSize(S, S, false);
  for (const { id } of GIFTS) {
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff2dc, 2.4), m = id === 'wau' ? waus([{ x: 0, y: 0, z: 0, rot: 0.25, h: 0.6 }]) : new THREE.Mesh(glossGeo(pieces(id, { paint: id === 'labu' ? 0x23272c : 0xb3202f })), gloss);
    scene.background = new THREE.Color({ wau: 0x3566b0, labu: 0xb5732e, congkak: 0x2f7f86, gasing: 0x2a8a5c, kompang: 0x7a4d94, raga: 0x3566b0 }[id]);
    sun.position.set(1.5, 3, 2.5);
    if (id === 'congkak') m.rotation.y = 0.35;
    if (id === 'kompang') m.rotation.y = 0.45;
    m.castShadow = false;
    scene.add(m, sun, new THREE.HemisphereLight(0xffffff, 0xb0a090, 1.5));
    m.updateMatrixWorld();
    box.setFromObject(m);
    box.getCenter(c);
    box.getSize(e);
    const d = Math.max(e.x, e.y, e.z) * (id === 'congkak' ? 1.95 : 2.9);
    cam.position.set(c.x + d * 0.22, c.y + d * (id === 'wau' ? 0.05 : id === 'congkak' ? 0.95 : 0.4), c.z + d);
    cam.lookAt(c);
    r.render(scene, cam);
    const q = document.createElement('canvas');
    q.width = q.height = S;
    q.getContext('2d')!.drawImage(r.domElement, 0, 0);
    out[id] = q.toDataURL('image/jpeg', 0.88);
    m.geometry.dispose();
  }
  r.setPixelRatio(pr);
  r.setSize(size.x, size.y, false);
  return out;
}
