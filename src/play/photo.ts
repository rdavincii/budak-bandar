import * as THREE from 'three';
import { blockAt, Landmark, LANDMARKS } from '../world/layout';
import type { Collision } from '../world/collision';

const v = new THREE.Vector3();
/** Which landmark is well framed, in range and not hidden behind a building? */
export function spotLandmark(cam: THREE.PerspectiveCamera, col: Collision, zoom: number): Landmark | null {
  let best: Landmark | null = null, score = 1e9;
  for (const l of LANDMARKS) {
    for (const f of l.focus) {
      v.set(f[0], f[1], f[2]);
      const d = v.distanceTo(cam.position);
      if (d > l.max * (0.8 + zoom * 0.2)) continue;
      v.project(cam);
      if (v.z > 1 || Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.86) continue;
      const s = Math.hypot(v.x, v.y) + d * 0.0004;
      if (s < score && clearView(cam.position, f, d, col)) (score = s), (best = l);
    }
  }
  return best;
}
function clearView(c: THREE.Vector3, f: readonly number[], d: number, col: Collision) {
  const own = blockAt(f[0], f[2])?.id;
  for (let q = 2; q < d - 4; q += 2.5) {
    const t = q / d, x = c.x + (f[0] - c.x) * t, y = c.y + (f[1] - c.y) * t, z = c.z + (f[2] - c.z) * t;
    if (blockAt(x, z)?.id === own) return true;
    if (col.inside(x, y, z)) return false;
  }
  return true;
}
export function capture(src: HTMLCanvasElement): string {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 360;
  const g = c.getContext('2d')!, a = c.width / c.height, b = src.width / src.height;
  const w = b > a ? src.height * a : src.width, h = b > a ? src.height : src.width / a;
  g.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.78);
}
