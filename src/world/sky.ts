import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/util';
import { SKY_GLSL, skyU } from './surface';

interface Key { h: number; top: number; hor: number; sun: number; si: number; sky: number; gnd: number; hi: number }
/** Hour-by-hour look of the KL sky. */
const KEYS: Key[] = [
  { h: 0, top: 0x0b1230, hor: 0x2a2f57, sun: 0xa9bdff, si: 1.1, sky: 0xa6b2e6, gnd: 0x7a7088, hi: 2.9 },
  { h: 5.6, top: 0x1a2450, hor: 0x5b4a78, sun: 0xa9bdff, si: 1.1, sky: 0xaab6e6, gnd: 0x80768c, hi: 2.9 },
  { h: 7, top: 0x5a9ad6, hor: 0xffcf9e, sun: 0xffc78a, si: 2.6, sky: 0xd3e2f5, gnd: 0xb59c80, hi: 2.3 },
  { h: 9, top: 0x3f93e0, hor: 0xcfe9f5, sun: 0xfff0d2, si: 3.3, sky: 0xdfeeff, gnd: 0xc0ae92, hi: 2.4 },
  { h: 15.5, top: 0x3a8ddd, hor: 0xd3ebf4, sun: 0xfff2d8, si: 3.4, sky: 0xdfeeff, gnd: 0xc0ae92, hi: 2.4 },
  { h: 18.2, top: 0x4f7fc4, hor: 0xffb872, sun: 0xffac5e, si: 2.8, sky: 0xd8d2ea, gnd: 0xb8947a, hi: 2.1 },
  { h: 19.3, top: 0x2e3a7a, hor: 0xf07f6a, sun: 0xff8f6b, si: 1.2, sky: 0x9f97d2, gnd: 0x8d7a90, hi: 2.5 },
  { h: 20.3, top: 0x0f1738, hor: 0x35366a, sun: 0xa9bdff, si: 1.1, sky: 0xa8b4e6, gnd: 0x7a7088, hi: 2.9 },
  { h: 24, top: 0x0b1230, hor: 0x2a2f57, sun: 0xa9bdff, si: 1.1, sky: 0xa6b2e6, gnd: 0x7a7088, hi: 2.9 },
];
const DAYS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];

export class Sky {
  /** Hours since Sunday 00:00. */
  clock = 6 * 24 + 9.2;
  /** Game hours per real second: one day is 16 minutes. */
  rate = 24 / (16 * 60);
  night = 0;
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5);
  /** Warm street glow that follows the player after dark. */
  readonly lamp = new THREE.PointLight(0xffc98a, 0, 26, 1.4);
  readonly fog = new THREE.Fog(0xcfe9f5, 140, 760);
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private a = new THREE.Color();
  private b = new THREE.Color();
  readonly dir = new THREE.Vector3(0.4, 0.8, 0.3);

  constructor(scene: THREE.Scene) {
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1000, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: skyU,
        vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `
          varying vec3 d;
          ${SKY_GLSL}
          float hash(vec3 p){ return fract(sin(dot(p, vec3(12.98,78.23,37.72))) * 43758.54); }
          float hills(float a, float k){ return .012 * sin(a * 7. + k) + .008 * sin(a * 17. + 1. + k * 3.) + .004 * sin(a * 41. + k) + .0018 * sin(a * 97.); }
          void main(){
            vec3 n = normalize(d);
            vec3 c = skyColor(n, 1.);
            float s = max(dot(n, sunD), 0.);
            c += sunC * pow(s, 900.) * 5. * (1. - night * .55);
            // Titiwangsa range on the horizon in two hazy layers, taller to the east
            float a = atan(n.z, n.x), far = .05 + .034 * cos(a) + hills(a, 2.), near = .028 + .02 * cos(a + .5) + hills(a, 0.) * .8;
            vec3 green = top * .32 + vec3(.0, .05, .025) * (1. - night);
            c = mix(c, mix(hor, green, .34), smoothstep(far + .0025, far - .0025, n.y));
            c = mix(c, mix(hor, green, .56), smoothstep(near + .0025, near - .0025, n.y));
            vec3 q = floor(n * 190.);
            float st = step(.9975, hash(q)) * smoothstep(.08, .35, n.y) * night;
            c += st * (.35 + .65 * hash(q + 3.));
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome, this.sun, this.sun.target, this.hemi, this.lamp);
    scene.fog = this.fog;

    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 420;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
  }

  get hour() {
    return this.clock % 24;
  }
  get day() {
    return Math.floor(this.clock / 24) % 7;
  }
  get label() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour % 1) * 6) * 10;
    return `${DAYS[this.day]} ${((h + 11) % 12) + 1}:${m < 10 ? '0' : ''}${m} ${h < 12 ? 'AM' : 'PM'}`;
  }
  /** KL Car Free Morning runs every Sunday, 7 to 9 am. */
  get carFree() {
    return this.day === 0 && this.hour >= 7 && this.hour < 9;
  }
  setTime(day: number, hour: number) {
    this.clock = day * 24 + hour;
  }

  update(dt: number, focus: THREE.Vector3, camera: THREE.Vector3, shadowRange: number) {
    this.clock = (this.clock + dt * this.rate) % 168;
    const h = this.hour;
    let i = 0;
    while (KEYS[i + 1].h < h) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = clamp((h - A.h) / (B.h - A.h), 0, 1);
    const mix = (c: THREE.Color, x: number, y: number) => c.copy(this.a.setHex(x)).lerp(this.b.setHex(y), t);
    const u = skyU;
    mix(u.top.value, A.top, B.top);
    mix(u.hor.value, A.hor, B.hor);
    mix(this.sun.color, A.sun, B.sun);
    u.sunC.value.copy(this.sun.color);
    mix(this.hemi.color, A.sky, B.sky);
    mix(this.hemi.groundColor, A.gnd, B.gnd);
    this.sun.intensity = lerp(A.si, B.si, t);
    this.hemi.intensity = lerp(A.hi, B.hi, t);
    this.fog.color.copy(u.hor.value);
    this.night = h > 12 ? smooth(18.7, 19.9, h) : 1 - smooth(6, 7, h);
    u.night.value = this.night;

    const isDay = h > 6.3 && h < 19.6;
    const arc = isDay ? (h - 6.3) / 13.3 : ((h + (h < 12 ? 24 : 0)) - 19.6) / 10.7;
    const el = Math.sin(clamp(arc, 0, 1) * Math.PI) * 1.15, az = lerp(-1.4, 1.4, arc);
    this.dir.set(-Math.sin(az) * Math.cos(el), Math.sin(el), 0.45 * Math.cos(el)).normalize();
    u.sunD.value.copy(this.dir);
    // The light never sinks fully: long but readable shadows.
    const l = this.dir;
    const ly = Math.max(l.y, 0.42);
    const step = (shadowRange * 2) / 512;
    const fx = Math.round(focus.x / step) * step, fz = Math.round(focus.z / step) * step;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + l.x * 200, ly * 200, fz + l.z * 200);
    this.sun.target.updateMatrixWorld();
    this.lamp.intensity = this.night * 26;
    this.lamp.position.set(focus.x + (camera.x - focus.x) * 0.45, focus.y + 5.2, focus.z + (camera.z - focus.z) * 0.45);
    this.dome.position.copy(camera);
    skyU.uT.value += dt;
  }
}
