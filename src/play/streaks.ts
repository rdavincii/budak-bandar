import * as THREE from 'three';
import { damp } from '../core/util';

const N = 54;
/** Speed lines: thin streaks of light rushing past the lens when he is going flat out. */
export class Streaks {
  private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private p = new Float32Array(N * 4 * 3);
  private col = new Float32Array(N * 4 * 4);
  private s = Array.from({ length: N }, () => ({ a: 0, r: 0, z: 0, l: 0, v: 0, w: 0 }));
  private k = 0;
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < N; i++) {
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
      this.seed(i, -Math.random() * 16);
    }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 900;
    scene.add(this.mesh);
  }
  private seed(i: number, z: number) {
    Object.assign(this.s[i], { a: Math.random() * Math.PI * 2, r: 1.5 + Math.random() * 2.1, z, l: 1.6 + Math.random() * 3.2, v: 26 + Math.random() * 26, w: 0.006 + Math.random() * 0.012 });
  }
  /** `want` is how strong they should be, 0 to 1. */
  update(dt: number, cam: THREE.PerspectiveCamera, want: number) {
    this.k = damp(this.k, want, want > this.k ? 5 : 8, dt);
    this.mesh.visible = this.k > 0.02;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(cam.position);
    this.mesh.quaternion.copy(cam.quaternion);
    this.s.forEach((q, i) => {
      q.z += q.v * (0.6 + this.k) * dt;
      if (q.z - q.l > -1) this.seed(i, -15 - Math.random() * 7);
      const c = Math.cos(q.a), s = Math.sin(q.a), on = i < N * (0.35 + 0.65 * this.k) ? this.k : 0, far = Math.min(1, (-q.z + 1) / 5) * Math.min(1, (22 + q.z) / 9);
      // Wider than tall, so the lines stay out of the middle of a sideways phone
      const x = c * q.r * 1.75, y = s * q.r;
      for (let e = 0; e < 4; e++) {
        const o = (i * 4 + e) * 3, side = e & 1 ? 1 : -1, z = e < 2 ? q.z : q.z - q.l;
        this.p[o] = x - s * side * q.w * 1.6;
        this.p[o + 1] = y + c * side * q.w * 1.6;
        this.p[o + 2] = z;
        const a = (i * 4 + e) * 4;
        this.col[a] = this.col[a + 1] = this.col[a + 2] = 1;
        this.col[a + 3] = e < 2 ? on * Math.max(0, far) * 0.42 : 0;
      }
    });
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}
