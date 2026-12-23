import * as THREE from 'three';
import { clamp, damp } from '../core/util';
import { wetU } from './surface';

const BOX = new THREE.Vector3(26, 15, 26);
const WRAP = `uniform vec3 uCam, uBox; uniform float uT, uOn;
  vec3 wrap(vec3 p){ return uCam + mod(p - uCam + uBox * .5, uBox) - uBox * .5; }`;

/** The afternoon downpour: comes over most days around three, and is gone in time for dinner. */
export class Rain {
  /** How hard it is coming down, and how wet the ground still is. */
  on = 0;
  wet = 0;
  /** Set to 0..1 to hold the weather where you want it. */
  force: number | null = null;
  flash = 0;
  onThunder: () => void = () => {};
  private day = -1;
  private from = 99;
  private to = 99;
  private next = 6;
  private drops: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rings: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private u = { uCam: { value: new THREE.Vector3() }, uBox: { value: BOX }, uT: { value: 0 }, uOn: { value: 0 }, uPx: { value: 400 } };
  constructor(scene: THREE.Scene, n: number) {
    const q = new URLSearchParams(location.search).get('hujan');
    if (q !== null) this.force = clamp(Number(q) || 1, 0, 1);
    const pos = new Float32Array(n * 6), end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = [Math.random() * BOX.x, Math.random() * BOX.y, Math.random() * BOX.z];
      pos.set([...p, ...p], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('e', new THREE.BufferAttribute(end, 1));
    this.drops = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, fog: false,
      vertexShader: `${WRAP} attribute float e; varying float vA;
        void main(){ vec3 p = position; p.xz += uT * vec2(1.4, .6); p.y -= uT * (15. + fract(position.x * 7.3) * 5.); p = wrap(p); p += e * vec3(-.045, .62, -.02);
          float d = distance(p, uCam); vA = uOn * smoothstep(13., 5., d) * smoothstep(.5, 2.2, d) * (.1 + .3 * e);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(.8, .88, .96, vA); }',
    }));
    const m = Math.round(n * 0.45), at = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) at.set([Math.random() * BOX.x, Math.random(), Math.random() * BOX.z], i * 3);
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.BufferAttribute(at, 3));
    this.rings = new THREE.Points(r, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, fog: false,
      vertexShader: `${WRAP} uniform float uPx; varying float vU, vA;
        void main(){ float n = uT * 2.6 + position.y * 7.; vU = fract(n); vec3 p = position; p.xz += floor(n) * vec2(3.71, 5.13); p = wrap(p); p.y = .17;
          vec4 v = viewMatrix * vec4(p, 1.); vA = uOn * (1. - vU) * smoothstep(13., 6., length(v.xyz)); gl_PointSize = uPx * (.05 + .13 * vU) / -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying float vU, vA;
        void main(){ vec2 q = gl_PointCoord * 2. - 1.; q.y *= 2.4; float d = length(q); gl_FragColor = vec4(.85, .92, 1., vA * .6 * smoothstep(.16, .0, abs(d - .82))); }`,
    }));
    for (const o of [this.drops, this.rings]) (o.frustumCulled = false), (o.visible = false), (o.renderOrder = 5), scene.add(o);
  }
  update(dt: number, clock: number, cam: THREE.PerspectiveCamera, indoors: boolean, night: number, px: number) {
    const d = Math.floor(clock / 24), h = clock % 24;
    if (d !== this.day) {
      this.day = d;
      const comes = Math.random() < 0.55;
      this.from = comes ? 14.2 + Math.random() * 1.6 : 99;
      this.to = this.from + 1.6 + Math.random() * 1.8;
    }
    const want = this.force ?? (h > this.from && h < this.to ? 1 : 0);
    this.on = damp(this.on, want, 0.35, dt);
    if (this.on < 0.004) this.on = 0;
    this.wet = clamp(this.wet + dt * (this.on > 0.2 ? 0.09 * this.on : -0.022), 0, 1);
    wetU.uWet.value = indoors ? 0 : this.wet;
    const show = this.on > 0.02 && !indoors;
    this.drops.visible = this.rings.visible = show;
    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (!show) return;
    this.u.uT.value = (this.u.uT.value + dt) % 600;
    this.u.uCam.value.copy(cam.position);
    this.u.uOn.value = this.on * (1 - night * 0.35);
    this.u.uPx.value = (px / 2) * cam.projectionMatrix.elements[5];
    if (this.on > 0.7 && (this.next -= dt) < 0) {
      this.next = 14 + Math.random() * 26;
      this.flash = 1;
      this.onThunder();
    }
  }
}
