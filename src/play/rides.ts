import * as THREE from 'three';
import { TAU } from '../core/util';
import { Geo, type Col } from '../world/geo';
import { glossGeo, pieces } from '../world/solid';
import { BIKES, type Bike, type Board } from './items';

export const boardGeo = (b: Board) => glossGeo([...pieces('board', { paint: b.col, alt: b.art ? b.col : b.alt }), ...(b.art ? pieces('art/' + b.art, { art: b.alt }) : [])]);
export const kartGeo = (col: number, alt: number) => glossGeo(pieces('kart', { paint: col, alt }));

/** Bicycle split so the wheels can spin. A race bike gets the aero frame and deep rims. */
export function makeBike(mat: THREE.Material, b: Bike = BIKES[0]) {
  const root = new THREE.Group(), frame = new THREE.Mesh(glossGeo(pieces(b.race ? 'aero' : 'bike', b.race ? { paint: b.col, alt: b.alt } : { paint: b.col, basket: b.alt })), mat);
  frame.castShadow = true;
  root.add(frame);
  const wheel = glossGeo(pieces(b.race ? 'rimdalam' : 'wheel', b.race ? { paint: b.alt } : {})), wheels = [-0.5, 0.55].map((z) => {
    const m = new THREE.Mesh(wheel, mat);
    m.position.set(0, 0.35, z);
    m.castShadow = true;
    root.add(m);
    return m;
  });
  return { root, wheels, drop() { root.removeFromParent(), frame.geometry.dispose(), wheel.dispose(); } };
}

/** Electric scooter: the front half turns with the bars. `kick` stands it on its side stand. */
export function makeScooter(mat: THREE.Material, paint = 0x6d3fe0) {
  const root = new THREE.Group(), front = new THREE.Group(), add = (to: THREE.Object3D, name: string, y = 0, z = 0) => {
    const m = new THREE.Mesh(glossGeo(pieces(name, { paint })), mat);
    m.position.set(0, y, z);
    m.castShadow = true;
    to.add(m);
    return m;
  };
  add(root, 'skuter');
  add(front, 'depan');
  root.add(front);
  const wheels = [add(root, 'roda', 0.112, -0.45), add(front, 'roda', 0.112, 0.485)];
  // Turning happens about the raked steering column, not about the middle of the scooter.
  const axis = new THREE.Vector3(0, 0.845, -0.09).normalize(), pivot = new THREE.Vector3(0, 0.255, 0.412);
  return {
    root, wheels,
    turn(a: number) {
      front.quaternion.setFromAxisAngle(axis, a);
      front.position.copy(pivot).applyQuaternion(front.quaternion).negate().add(pivot);
    },
  };
}

/** Light bicycle for crowds and hire stands. */
export function drawBike(g: Geo, W: Col) {
  const D = 0x2b3035;
  for (const z of [-0.5, 0.55]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU;
      g.tube([0, 0.35 + Math.sin(a) * 0.33, z + Math.cos(a) * 0.33], [0, 0.35 + Math.sin(b) * 0.33, z + Math.cos(b) * 0.33], 0.024, D, 4);
      if (i % 3 === 0) g.tube([0, 0.35, z], [0, 0.35 + Math.sin(a) * 0.33, z + Math.cos(a) * 0.33], 0.006, 0xc3cace, 3);
    }
  }
  g.tube([0, 0.42, 0.02], [0, 0.92, -0.17], 0.028, W, 6);
  g.tube([0, 0.42, 0.02], [0, 0.82, 0.42], 0.03, W, 6);
  g.tube([0, 0.86, -0.15], [0, 0.88, 0.4], 0.026, W, 6);
  g.tube([0, 0.34, -0.5], [0, 0.86, -0.15], 0.018, W, 5);
  g.tube([0, 0.34, -0.5], [0, 0.42, 0.02], 0.02, W, 5);
  g.tube([0, 0.34, 0.55], [0, 1.04, 0.37], 0.022, W, 5);
  g.tube([-0.27, 1.04, 0.33], [0.27, 1.04, 0.33], 0.02, D, 5);
  g.ball(0, 0.95, -0.2, 0.09, 0.045, D, 8, 5);
}
/** White parts take each rider's colour. */
export function bikeGeo() {
  const g = new Geo();
  drawBike(g, 0xffffff);
  return g.build();
}
