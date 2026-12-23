import * as THREE from 'three';
import { Rng } from '../core/util';

/** Surface numbers. Geometry carries one per face in its colour alpha; the shader looks up the matching texture. */
export const SURF = { plain: 0, grass: 1, asphalt: 2, paving: 3, tile: 4, brick: 5, wood: 6, wall: 7, zinc: 8, block: 9, bark: 10, shutter: 11 } as const;
/** Metres covered by one repeat of each texture. */
const METRES = [6, 5, 6.5, 2.4, 1.92, 1.6, 1.6, 7, 1.3, 1.6, 1.1, 1.05];
const N = 256;

/** Tileable value noise, 0 to 1. */
function noise(cells: number, seed: number) {
  const r = new Rng(seed), g = Float32Array.from({ length: cells * cells }, () => r.next()), out = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      const q = (p: number, w: number) => g[(p % cells) + (w % cells) * cells];
      out[x + y * N] = (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t;
    }
  return out;
}
const n4 = noise(4, 3), n8 = noise(8, 11), n16 = noise(16, 5), n32 = noise(32, 7), n64 = noise(64, 9), n128 = noise(128, 13), w256 = noise(256, 17);
const at = (f: Float32Array, x: number, y: number) => f[(((x | 0) % N) + N) % N + ((((y | 0) % N) + N) % N) * N];
const fbm = (x: number, y: number) => at(n4, x, y) * 0.4 + at(n8, x, y) * 0.26 + at(n16, x, y) * 0.18 + at(n32, x, y) * 0.1 + at(n64, x, y) * 0.06;
const cell = (i: number, j: number, k = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

type Px = (x: number, y: number) => [number, number, number];
const grey = (v: number): [number, number, number] => [v, v, v];
/** Multipliers around 1; y runs upward. */
const PAINTERS: Px[] = [
  (x, y) => grey(0.95 + fbm(x, y) * 0.08 + (at(w256, x, y) - 0.5) * 0.03),
  (x, y) => {
    const b = at(n128, x, y * 0.5) * 0.5 + at(w256, x, y * 0.6) * 0.5, p = fbm(x, y), v = 0.4 + b * 0.42 + p * 0.22, dry = Math.max(0, at(n8, x + 40, y) - 0.62) * 1.2;
    return [v * (1.12 + dry * 0.9), v * (0.98 + dry * 0.12), v * (1.02 - dry * 0.2)];
  },
  (x, y) => {
    const g = at(w256, x, y), v = 0.84 + g * 0.24 + (fbm(x, y) - 0.5) * 0.3 + (g > 0.94 ? 0.22 : 0), c = Math.abs(at(n16, x, y) - 0.5) < 0.006 && at(n4, x, y) > 0.6 ? 0.72 : 1;
    return grey(v * c);
  },
  (x, y) => {
    const q = 64, i = Math.floor(x / q), j = Math.floor(y / q), u = x % q, v = y % q, e = Math.min(u, v, q - 1 - u, q - 1 - v), t = 0.93 + cell(i, j) * 0.13;
    if (e < 1.2) return grey(0.66);
    const s = t + (e < 3 && (u < 4 || v > q - 5) ? 0.06 : 0) + (at(n64, x, y) - 0.5) * 0.09 + (fbm(x, y) - 0.5) * 0.14 + (at(w256, x, y) - 0.5) * 0.05;
    return [s * (0.99 + cell(i, j, 2) * 0.03), s, s * (0.97 + cell(i, j, 3) * 0.05)];
  },
  (x, y) => {
    const rh = 32, cw = 25.6, j = Math.floor(y / rh), i = Math.floor(x / cw), u = (x % cw) / cw, v = (y % rh) / rh, t = 0.86 + cell(i, j) * 0.3;
    const round = 0.66 + 0.5 * Math.sin(u * Math.PI), lip = v < 0.1 ? 0.55 : v < 0.2 ? 1.12 : 1 - v * 0.14;
    const s = t * round * lip * (0.92 + at(n32, x, y) * 0.16), moss = Math.max(0, fbm(x + 90, y) - 0.56) * 1.4;
    return [s * (1 - moss * 0.5), s * (1 - moss * 0.1), s * (1 - moss * 0.35)];
  },
  (x, y) => {
    const rh = 16, bw = 51.2, j = Math.floor(y / rh), o = j % 2 ? bw / 2 : 0, i = Math.floor((x + o) / bw), u = (x + o) % bw, v = y % rh;
    if (v < 1.6 || u < 1.8) { const m = 1.12 + at(w256, x, y) * 0.12; return [m, m * 1.12, m * 1.18]; }
    const s = 0.82 + cell(i % 5, j) * 0.3 + (at(n64, x, y) - 0.5) * 0.16 + (v > rh - 3 ? 0.06 : 0);
    return [s, s * (0.93 + cell(i % 5, j, 4) * 0.12), s * 0.96];
  },
  (x, y) => {
    const q = 32, j = Math.floor(y / q), v = y % q, t = 0.86 + cell(1, j) * 0.24;
    const grain = at(n128, x * 0.25 + j * 37, y) * 0.16 + at(w256, x * 0.12 + j * 11, y) * 0.12;
    return grey(v < 1.6 ? 0.42 : v > q - 4 ? t * 1.1 : t * (0.84 + grain + (at(n8, x, j * 32) - 0.5) * 0.16));
  },
  (x, y) => {
    const streak = at(n32, x, y * 0.06) * 0.6 + at(n64, x, y * 0.1) * 0.4, s = 0.965 + (fbm(x, y) - 0.5) * 0.13 - Math.max(0, streak - 0.6) * 0.32 + (at(w256, x, y) - 0.5) * 0.035;
    return [s, s * 0.995, s * 0.98];
  },
  (x, y) => {
    const u = ((x % 25.6) / 25.6) * Math.PI * 2, s = 0.88 + Math.sin(u) * 0.24 + (y % 128 < 2 ? -0.2 : 0), rust = Math.max(0, fbm(x, y * 0.5) - 0.54) * 1.8;
    return [s * (1 + rust * 0.15), s * (1 - rust * 0.3), s * (1 - rust * 0.55)];
  },
  (x, y) => {
    const q = 32, i = Math.floor(x / q), j = Math.floor(y / q), flip = (i + j) % 2, u = x % q, v = y % q, a = flip ? u : v, b = flip ? v : u, h = a % 16, k = a < 16 ? 0 : 1;
    if (h < 1.2 || b < 1.2) return grey(0.62);
    const s = 0.84 + cell(i, j, k) * 0.28 + (at(n64, x, y) - 0.5) * 0.1;
    return [s, s * 0.98, s * 0.97];
  },
  (x, y) => grey(0.66 + at(n64, x, y * 0.18) * 0.42 + at(n128, x, y * 0.3) * 0.26),
  (x, y) => { const v = (y % 25.6) / 25.6; return grey(v < 0.14 ? 0.55 : 1.1 - v * 0.24 + (at(n16, x, y) - 0.5) * 0.06); },
];

export function detailTexture() {
  const L = PAINTERS.length, d = new Uint8Array(N * N * 4 * L);
  let o = 0;
  for (const f of PAINTERS)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const c = f(x, y);
        d[o++] = Math.max(0, Math.min(255, c[0] * 128));
        d[o++] = Math.max(0, Math.min(255, c[1] * 128));
        d[o++] = Math.max(0, Math.min(255, c[2] * 128));
        d[o++] = 255;
      }
  const t = new THREE.DataArrayTexture(d, N, N, L);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
function noiseTexture() {
  const d = new Uint8Array(N * N * 4);
  for (let y = 0, o = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      d[o++] = fbm(x, y) * 255;
      d[o++] = (at(n16, x, y) * 0.6 + at(n32, x, y) * 0.4) * 255;
      d[o++] = (at(n32, x + 31, y) * 0.5 + at(n64, x, y + 77) * 0.5) * 255;
      d[o++] = 255;
    }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Sky state shared by the dome and by everything that reflects it. */
export const skyU = {
  top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) },
  night: { value: 0 }, uT: { value: 0 }, uNoise: { value: noiseTexture() as THREE.Texture },
};
export const SKY_GLSL = `
  uniform vec3 top, hor, sunC, sunD; uniform float night, uT; uniform sampler2D uNoise;
  vec4 softNoise(vec2 p){ p = p * 256. + .5; vec2 i = floor(p), f = p - i; p = (i + f * f * f * (f * (f * 6. - 15.) + 10.) - .5) / 256.; return texture2D(uNoise, p); }
  float cloudMass(vec2 p){ return softNoise(p + uT * vec2(.0011, .0005)).r * .56 + softNoise(p * 2.3 - uT * vec2(.0009, .0012)).r * .26 + softNoise(p * 5.1).r * .18; }
  vec3 skyColor(vec3 n, float detail){
    float h = max(n.y, 0.);
    vec3 c = mix(hor, top, 1. - exp(-h * 3.1));
    float s = max(dot(n, sunD), 0.);
    c += sunC * (pow(s, 6.) * .1 + pow(s, 40.) * .16) * (1. - night * .7);
    if (n.y > .015) {
      vec2 p = n.xz / (n.y + .22) * .15;
      float m = cloudMass(p), k = smoothstep(.485, .66, m) * smoothstep(.015, .17, n.y);
      float l = detail > .5 ? clamp(.62 + (m - cloudMass(p + sunD.xz * .035)) * 5.5, 0., 1.) : .7;
      vec3 lit = mix(hor, sunC, .55) * 1.08 + .1, dim = mix(hor, top, .45) * .82;
      vec3 cc = mix(dim, lit, l * (1. - smoothstep(.62, .84, m) * .5));
      c = mix(c, mix(cc, hor * .9 + top * .5, night * .75), k * (.94 - night * .45));
    }
    return c;
  }`;

/** Adds code to a built-in material without losing its lights, shadows and fog. */
export type Shader = THREE.WebGLProgramParametersWithUniforms;
export function patch(m: THREE.Material, key: string, u: Record<string, THREE.IUniform>, vert: [string, string][], frag: [string, string][]) {
  m.onBeforeCompile = (s: Shader) => {
    Object.assign(s.uniforms, u);
    for (const [a, b] of vert) s.vertexShader = s.vertexShader.replace(a, b);
    for (const [a, b] of frag) s.fragmentShader = s.fragmentShader.replace(a, b);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const WORLD_V: [string, string][] = [
  ['#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vDet;'],
  ['#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.)).xyz; vWN = normal; vDet = uv;'],
];

/** Rain on the ground: 0 dry, 1 streaming. */
export const wetU = { uWet: { value: 0 } };
const detU = { uDet: { value: null as THREE.Texture | null }, uWet: wetU.uWet, top: skyU.top, hor: skyU.hor, uNoise: skyU.uNoise, uT: skyU.uT };
/** Vertex colour times the texture its surface number asks for, with broad patches so it never looks tiled. */
export function detail<T extends THREE.Material>(m: T): T {
  detU.uDet.value ??= detailTexture();
  patch(m, 'detail', detU, WORLD_V, [
    ['#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vDet; uniform sampler2DArray uDet; uniform float uWet, uT; uniform vec3 top, hor; uniform sampler2D uNoise;\nconst float METRES[${METRES.length}] = float[${METRES.length}](${METRES.map((v) => v.toFixed(3)).join(',')});`],
    ['#include <color_fragment>', `#include <color_fragment>
      int sid = int((1. - vColor.a) * 255. + .5);
      vec3 det = texture(uDet, vec3(vDet / METRES[sid], float(sid))).rgb * 2.;
      float broad = texture(uDet, vec3(vWP.xz / 47. + vWP.y * .021, 0.)).r * 2. - .985;
      diffuseColor.rgb *= det * (1. + broad * (sid == 1 ? 3.4 : 1.7));
      float damp = uWet > .01 && vWN.y > .9 ? uWet * smoothstep(1.2, .3, vWP.y) : 0., pud = damp > 0. ? damp * smoothstep(.5, .58, texture2D(uNoise, vWP.xz * .021).r * .7 + texture2D(uNoise, vWP.xz * .097).g * .3) : 0.;
      diffuseColor.rgb *= 1. - .34 * damp - .16 * pud;`],
    ['#include <opaque_fragment>', `
      if (damp > 0.) {
        vec3 vd = normalize(vWP - cameraPosition);
        vec2 rip = (texture2D(uNoise, vWP.xz * .31 + uT * .03).rg - .5) * .22 * pud;
        float up = clamp(-vd.y + rip.x, 0., 1.), fr = pow(1. - up, 5.);
        outgoingLight = mix(outgoingLight, mix(hor, top, clamp(up * 1.7 + rip.y, 0., 1.)), min(.9, damp * (.05 + .5 * fr) + pud * (.16 + .6 * fr)));
      }
      #include <opaque_fragment>`],
  ]);
  return m;
}

const HASH = 'vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }';
/** Windows mirror the sky and a soft skyline; each pane tilts a hair so the picture breaks up like real glazing. */
export function glazed(m: THREE.MeshLambertMaterial, power: number) {
  patch(m, 'glazed' + power, skyU, WORLD_V, [
    ['#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vDet;\n${HASH}\n${SKY_GLSL}`],
    ['#include <opaque_fragment>', `
      float shine = clamp((texture2D(map, vMapUv).a - .5) * 2.02, 0., 1.);
      if (shine > .01) {
        vec2 j = hash2(floor(vMapUv * 4.)) - .5;
        vec3 wn = normalize(vWN + .05 * vec3(j.x, j.y * .7, -j.x)), vd = normalize(vWP - cameraPosition), r = reflect(vd, wn);
        float fr = ${power.toFixed(2)} * (.3 + .7 * pow(1. - max(dot(-vd, wn), 0.), 3.));
        vec3 sk = skyColor(vec3(r.x, abs(r.y), r.z), 0.);
        float az = atan(r.z, r.x) * 9., b = floor(az), roof = .04 + .2 * hash2(vec2(b, 3.)).x * step(.25, hash2(vec2(b, 9.)).y);
        sk = mix(sk, mix(hor, top, .5) * (.34 + .3 * hash2(vec2(b, 5.)).x), step(r.y, roof) * .8);
        sk += sunC * pow(max(dot(r, sunD), 0.), 220.) * 5. * (1. - night);
        outgoingLight = mix(outgoingLight - totalEmissiveRadiance, sk, shine * min(fr, .92)) + totalEmissiveRadiance;
      }
      #include <opaque_fragment>`],
  ]);
  return m;
}
/** Rippling water that carries the sky. */
export function wet(m: THREE.MeshLambertMaterial) {
  patch(m, 'wet', skyU, WORLD_V, [
    ['#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vDet;\n${SKY_GLSL}`],
    ['#include <opaque_fragment>', `
      vec2 q = vWP.xz * .11;
      vec3 a = texture2D(uNoise, q + uT * vec2(.021, .013)).rgb, b = texture2D(uNoise, q * 1.7 - uT * vec2(.017, .024)).rgb;
      vec3 wn = normalize(vec3((a.g + b.b - 1.) * .32, 1., (a.b + b.g - 1.) * .32)), vd = normalize(vWP - cameraPosition), r = reflect(vd, wn);
      r.y = abs(r.y);
      float fr = .12 + .88 * pow(1. - max(dot(-vd, wn), 0.), 4.);
      outgoingLight = mix(outgoingLight * (.62 + .5 * a.r), skyColor(r, 0.), min(fr, .85));
      outgoingLight += sunC * pow(max(dot(r, sunD), 0.), 160.) * 2.6 * (1. - night * .6);
      #include <opaque_fragment>`],
  ]);
  return m;
}
/** Leaf cards: cut out by their texture, lit as one round crown, and stirred by the wind. */
export function leafy(m: THREE.MeshLambertMaterial) {
  patch(m, 'leafy', { uT: skyU.uT }, [
    ['#include <common>', '#include <common>\nuniform float uT;'],
    ['#include <begin_vertex>', `#include <begin_vertex>
      float sway = clamp((position.y - 1.) * .3, 0., 1.) * .07;
      transformed.x += sin(uT * 1.5 + position.x * .35 + position.z * .2 + position.y) * sway;
      transformed.z += cos(uT * 1.2 + position.z * .4 + position.y * .8) * sway;`],
  ], [
    ['#include <map_fragment>', '#include <map_fragment>\nvec2 lw = fwidth(vMapUv) * 512.; diffuseColor.a *= 1. + max(0., log2(max(lw.x, lw.y))) * .28;'],
    ['#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'],
  ]);
  return m;
}

/** Painted metal, glass and rubber for vehicles: `aCol` holds colour and roughness, `aTint` marks parts that take the instance colour (1) or light up at night (2). */
export const glowU = { uNight: { value: 0 } };
export function glossy() {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1 });
  patch(m, 'glossy', glowU, [
    ['#include <common>', '#include <common>\nattribute vec4 aCol; attribute float aTint; varying vec4 vCol; varying float vGlow;'],
    ['#include <begin_vertex>', `#include <begin_vertex>
      vCol = aCol; vGlow = step(1.5, aTint);
      #ifdef USE_INSTANCING_COLOR
        if (aTint > .5 && aTint < 1.5) vCol.rgb *= instanceColor;
      #endif`],
  ], [
    ['#include <common>', '#include <common>\nvarying vec4 vCol; varying float vGlow; uniform float uNight;'],
    ['#include <color_fragment>', 'diffuseColor.rgb = vCol.rgb;'],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = vCol.a;'],
    ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += vCol.rgb * vGlow * (.12 + uNight * 1.6);'],
  ]);
  return m;
}
/** A small studio of sky, street and towers for paintwork to reflect. */
export function studio(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main(){ float y = normalize(d).y; vec3 c = y > 0. ? mix(vec3(.95, 1.02, 1.08), vec3(.22, .48, .92), pow(y, .55)) : mix(vec3(.42, .4, .38), vec3(.16, .16, .17), min(1., -y * 3.)); gl_FragColor = vec4(c * 1.1, 1.); }' })));
  const add = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, k = 1) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); };
  const q = new Rng(4);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, h = q.range(4, 15); add(Math.sin(a) * 34, h / 2 - 2, Math.cos(a) * 34, 7, h, 7, q.pick([0x8c96a0, 0xb8a58c, 0x6d7f8c, 0xd2c8b8])); }
  add(18, 40, 12, 12, 2, 12, 0xfff2d8, 16);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}
