import * as THREE from 'three';

const N = 26, LIFE = 0.3, GAP = 0.12;
/** Two glowing ribbons laid down by the wheels during a skate boost, fading as they age. */
export class Trail {
  readonly mesh: THREE.Mesh;
  private pos = new Float32Array(N * 4 * 3);
  private col = new Float32Array(N * 4 * 4);
  private pts: { x: number; y: number; z: number; sx: number; sz: number; age: number; hot: number }[] = [];
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < N - 1; i++) for (const s of [0, 2]) {
      const a = i * 4 + s, b = a + 4;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  clear() {
    this.pts.length = 0;
    this.mesh.visible = false;
  }
  /** `hot` is how strongly the wheels glow right now, 0 for not at all. */
  step(dt: number, x: number, y: number, z: number, heading: number, hot: number) {
    const L = this.pts;
    if (!L.length && hot <= 0) return;
    for (const p of L) p.age += dt;
    while (L.length && L[L.length - 1].age > LIFE) L.pop();
    // The newest point always sits on the board; a fresh one is left behind every so often.
    const sx = Math.cos(heading), sz = -Math.sin(heading);
    if (hot > 0) {
      if (L.length < 2 || Math.hypot(L[1].x - x, L[1].z - z) > GAP * 3) L.unshift({ x, y, z, sx, sz, age: 0, hot });
      else Object.assign(L[0], { x, y, z, sx, sz, age: 0, hot });
      if (L.length > N) L.pop();
    }
    this.mesh.visible = L.length > 1;
    if (!this.mesh.visible) return;
    for (let i = 0; i < N; i++) {
      const p = L[Math.min(i, L.length - 1)], k = Math.max(0, 1 - p.age / LIFE) * p.hot, w = 0.02 + 0.055 * k;
      for (let s = 0; s < 2; s++) for (let e = 0; e < 2; e++) {
        const o = (s ? 1 : -1) * 0.1 + (e ? w : -w), n = i * 4 + s * 2 + e;
        this.pos[n * 3] = p.x + p.sx * o;
        this.pos[n * 3 + 1] = p.y + 0.07;
        this.pos[n * 3 + 2] = p.z + p.sz * o;
        this.col[n * 4] = 1;
        this.col[n * 4 + 1] = 0.08 + 0.36 * k;
        this.col[n * 4 + 2] = 0.02 + 0.03 * k;
        this.col[n * 4 + 3] = k * 0.95;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}
