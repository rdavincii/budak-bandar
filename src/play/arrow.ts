import * as THREE from 'three';
import { clamp, damp, dampAngle, wrap } from '../core/util';

const e = new THREE.Euler(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** The big arrow that floats at the top of the picture and turns toward the next corner, the way racing games do it. */
export class Arrow {
  readonly mesh: THREE.Group;
  private body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private a = 0;
  private size = 0;
  private wrong = 0;
  private c = new THREE.Color();
  constructor(scene: THREE.Scene, env: THREE.Texture | null) {
    // A swept chevron with a tail, bevelled so its edges catch the light
    const s = new THREE.Shape();
    s.moveTo(0, 1.12);
    s.lineTo(0.84, 0.02);
    s.quadraticCurveTo(0.86, -0.12, 0.7, -0.12);
    s.lineTo(0.34, -0.12);
    s.lineTo(0.4, -0.95);
    s.lineTo(0, -0.72);
    s.lineTo(-0.4, -0.95);
    s.lineTo(-0.34, -0.12);
    s.lineTo(-0.7, -0.12);
    s.quadraticCurveTo(-0.86, -0.12, -0.84, 0.02);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 5, curveSegments: 14 });
    // Lying flat, pointing along +z
    g.translate(0, 0, -0.06).rotateX(Math.PI / 2).rotateY(Math.PI);
    g.scale(1, 1, -1);
    const idx = g.index ? g.index.array : null;
    if (!idx) {
      // Mirroring turned the faces inside out: swap two corners of every triangle
      for (const n of ['position', 'normal', 'uv']) {
        const at = g.attributes[n] as THREE.BufferAttribute, k = at.itemSize, v = at.array as Float32Array;
        for (let t = 0; t < at.count; t += 3) for (let e = 0; e < k; e++) [v[(t + 1) * k + e], v[(t + 2) * k + e]] = [v[(t + 2) * k + e], v[(t + 1) * k + e]];
      }
    }
    g.computeVertexNormals();
    this.body = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x35e06f, emissive: 0x12a04a, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.1, envMap: env, envMapIntensity: 1.2, fog: false, depthTest: true, transparent: true }));
    this.rim = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b1a12, side: THREE.BackSide, fog: false, transparent: true, opacity: 0.55 }));
    this.rim.scale.set(1.1, 1.35, 1.09);
    this.mesh = new THREE.Group();
    this.mesh.add(this.rim, this.body);
    this.mesh.visible = false;
    for (const m of [this.rim, this.body]) {
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = false;
    }
    // Drawn last over a cleared depth, so towers and trees never cut into it
    this.rim.renderOrder = 998;
    this.body.renderOrder = 999;
    this.rim.onBeforeRender = (r) => r.clearDepth();
    scene.add(this.mesh);
  }
  hide() {
    this.size = 0;
    this.mesh.visible = false;
  }
  /** Call after the camera has moved. `to` is the point to aim for, or null to tuck it away. */
  update(dt: number, t: number, cam: THREE.PerspectiveCamera, from: { x: number; z: number }, face: number, moving: boolean, to: { x: number; z: number } | null, near: number, up = 0.66) {
    this.size = damp(this.size, to ? 1 : 0, 9, dt);
    this.mesh.visible = this.size > 0.02;
    if (!this.mesh.visible) return;
    if (to) this.a = dampAngle(this.a, Math.atan2(to.x - from.x, to.z - from.z), 9, dt);
    const m = this.mesh, h = Math.tan((cam.fov * Math.PI) / 360), D = 7;
    // Held at a fixed place on the glass whatever the lens is doing
    m.position.set(0, h * D * up + Math.sin(t * 3.2) * 0.03, -D).applyQuaternion(cam.quaternion).add(cam.position);
    // Tipped toward the player so its whole face shows, then turned to the way ahead
    e.setFromQuaternion(cam.quaternion, 'YXZ');
    const look = e.y + Math.PI;
    m.quaternion.setFromEuler(e.set(-0.98, look, 0, 'YXZ')).multiply(q.setFromAxisAngle(UP, this.a - look));
    const bump = to && near < 30 ? 1 + 0.09 * Math.sin(t * 9) : 1;
    m.scale.setScalar(h * 1.02 * this.size * bump);
    // Green when he is heading the right way, amber and then red as he turns his back on it
    this.wrong = damp(this.wrong, moving ? clamp((Math.abs(wrap(this.a - face)) - 0.9) / 1.3, 0, 1) : 0, 6, dt);
    const k = this.body.material;
    this.c.setHSL(0.385 - 0.385 * this.wrong, 0.86, 0.5);
    k.color.copy(this.c);
    k.emissive.copy(this.c).multiplyScalar(0.55);
  }
}
