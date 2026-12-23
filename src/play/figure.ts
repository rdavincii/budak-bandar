import * as THREE from 'three';
import { Rng } from '../core/util';
import { parts, type Part } from '../world/models';
import { BONES } from './rig';

/** Colour, roughness and which painted layer a slot wears. */
export interface Paint { col: number; rough?: number }
export type Palette = Record<string, Paint | number | undefined>;

const SKIN_FN = `
  attribute vec4 aBone; attribute vec4 aW8;
  #ifdef CROWD
    uniform highp sampler2D uPose; attribute float aRow;
    vec4 boneRow(float b, float r){ return texelFetch(uPose, ivec2(int(b) * 3 + int(r), int(aRow)), 0); }
  #else
    uniform vec4 uBones[${BONES * 3}];
    vec4 boneRow(float b, float r){ return uBones[int(b) * 3 + int(r)]; }
  #endif
  mat4x3 figureSkin(){
    vec4 a = vec4(0.), b = vec4(0.), c = vec4(0.);
    for (int i = 0; i < INFLUENCES; i++) {
      float w = aW8[i]; if (w <= 0.) continue;
      a += boneRow(aBone[i], 0.) * w; b += boneRow(aBone[i], 1.) * w; c += boneRow(aBone[i], 2.) * w;
    }
    return mat4x3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z, a.w, b.w, c.w);
  }`;
/** Teach any built-in material to bend with our skeleton. */
export function bend(m: THREE.Material, uniforms: Record<string, THREE.IUniform>, crowd: boolean, more?: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  m.defines = { ...m.defines, INFLUENCES: 4, ...(crowd ? { CROWD: '' } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + SKIN_FN)
      .replace('#include <beginnormal_vertex>', 'mat4x3 fig = figureSkin();\nvec3 objectNormal = normalize(mat3(fig) * normal);')
      .replace('#include <begin_vertex>', `${m instanceof THREE.MeshDepthMaterial ? 'mat4x3 fig = figureSkin();\n' : ''}vec3 transformed = fig * vec4(position, 1.);`);
    more?.(s);
  };
  return m;
}

/* ---------------------------------------------------------------- Painted face and fabrics */
const FACE = { x0: -0.2, y0: 1.46, s: 0.4 };
const faceTex = new Map<number, THREE.Texture>();
/** Eyes, brows, nose shading and a grin, painted on a clear sheet that wraps the front of the head. */
function face(skin: number) {
  const hit = faceTex.get(skin);
  if (hit) return hit;
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, X = (x: number) => ((x - FACE.x0) / FACE.s) * S, Y = (y: number) => S - ((y - FACE.y0) / FACE.s) * S, U = S / FACE.s;
  const base = new THREE.Color(skin), tone = (k: number, a: number, r = 1, b = 1) => { const q = base.clone().multiplyScalar(k); q.r = Math.min(1, q.r * r); q.b *= b; return q.getStyle().replace('rgb(', 'rgba(').replace(')', `,${a})`); };
  const soft = (x: number, y: number, rx: number, ry: number, col: (a: number) => string, a: number) => {
    g.save();
    g.translate(X(x), Y(y));
    g.scale(rx * U, ry * U);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    q.addColorStop(0, col(a));
    q.addColorStop(0.5, col(a * 0.55));
    q.addColorStop(1, col(0));
    g.fillStyle = q;
    g.beginPath();
    g.arc(0, 0, 1, 0, 7);
    g.fill();
    g.restore();
  };
  for (const s of [-1, 1]) {
    soft(s * 0.105, 1.586, 0.05, 0.036, (a) => `rgba(224,82,62,${a})`, 0.34);
    soft(s * 0.068, 1.648, 0.05, 0.04, (a) => tone(0.42, a), 0.42);
  }
  soft(0, 1.582, 0.034, 0.014, (a) => tone(0.38, a), 0.55);
  for (const s of [-1, 1]) soft(s * 0.0115, 1.588, 0.0075, 0.0055, (a) => tone(0.16, a), 0.85);
  soft(0, 1.612, 0.011, 0.012, (a) => `rgba(255,240,220,${a})`, 0.3);
  soft(0, 1.532, 0.03, 0.009, (a) => tone(0.45, a), 0.4);
  for (const s of [-1, 1]) {
    const ex = s * 0.07, ey = 1.645, E = 1.3, P = (x: number, y: number): [number, number] => [X(ex + s * x * E), Y(ey + y * E)];
    const lid = () => {
      g.beginPath();
      g.moveTo(...P(-0.03, -0.004));
      g.bezierCurveTo(...P(-0.02, 0.024), ...P(0.016, 0.029), ...P(0.031, 0.006));
      g.bezierCurveTo(...P(0.022, -0.019), ...P(-0.014, -0.023), ...P(-0.03, -0.004));
      g.closePath();
    };
    g.save();
    lid();
    g.clip();
    g.fillStyle = '#fbf7f1';
    g.fillRect(X(ex - 0.06), Y(ey + 0.06), 0.12 * U, 0.12 * U);
    const [ix, iy] = [X(ex - s * 0.001), Y(ey + 0.002)], R = 0.0238 * U, iris = g.createRadialGradient(ix, iy + R * 0.45, R * 0.1, ix, iy, R);
    iris.addColorStop(0, '#9a5a2c');
    iris.addColorStop(0.55, '#5b3018');
    iris.addColorStop(1, '#22100a');
    g.fillStyle = iris;
    g.beginPath();
    g.arc(ix, iy, R, 0, 7);
    g.fill();
    g.fillStyle = '#0d0706';
    g.beginPath();
    g.arc(ix, iy, R * 0.48, 0, 7);
    g.fill();
    const sh = g.createLinearGradient(0, Y(ey + 0.034), 0, Y(ey + 0.008));
    sh.addColorStop(0, 'rgba(40,18,14,.6)');
    sh.addColorStop(1, 'rgba(40,18,14,0)');
    g.fillStyle = sh;
    g.fillRect(X(ex - 0.05), Y(ey + 0.04), 0.1 * U, 0.04 * U);
    g.fillStyle = 'rgba(255,255,255,.96)';
    g.beginPath();
    g.ellipse(ix - R * 0.36, iy - R * 0.4, R * 0.27, R * 0.31, 0, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    g.arc(ix + R * 0.4, iy + R * 0.42, R * 0.14, 0, 7);
    g.fill();
    g.restore();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#1a0f0c';
    g.lineWidth = 0.0058 * U;
    g.beginPath();
    g.moveTo(...P(-0.0305, -0.003));
    g.bezierCurveTo(...P(-0.02, 0.0255), ...P(0.016, 0.0305), ...P(0.032, 0.0065));
    g.lineTo(...P(0.0365, 0.0105));
    g.stroke();
    g.strokeStyle = tone(0.4, 0.75);
    g.lineWidth = 0.002 * U;
    g.beginPath();
    g.moveTo(...P(0.03, 0.004));
    g.bezierCurveTo(...P(0.021, -0.0205), ...P(-0.014, -0.0245), ...P(-0.03, -0.005));
    g.stroke();
    g.beginPath();
    g.moveTo(...P(-0.026, 0.016));
    g.quadraticCurveTo(...P(0.004, 0.0405), ...P(0.032, 0.02));
    g.stroke();
    // Brow: a tapered stroke with loose hairs
    g.fillStyle = 'rgba(24,15,12,.93)';
    g.beginPath();
    g.moveTo(...P(-0.034, 0.039));
    g.quadraticCurveTo(...P(-0.004, 0.0635), ...P(0.045, 0.043));
    g.quadraticCurveTo(...P(0.0, 0.0515), ...P(-0.033, 0.0275));
    g.closePath();
    g.fill();
  }
  // Mouth: an easy grin with a strip of teeth
  const grin = (w: number, top: number, low: number) => {
    w *= 1.25;
    g.beginPath();
    g.moveTo(X(-w), Y(1.5605));
    g.quadraticCurveTo(X(0), Y(top), X(w * 1.06), Y(1.5625));
    g.quadraticCurveTo(X(0), Y(low), X(-w), Y(1.5605));
    g.closePath();
  };
  grin(0.041, 1.5455, 1.5125);
  g.fillStyle = '#561c1c';
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = '#fffaf2';
  g.fillRect(X(-0.056), Y(1.5665), 0.112 * U, 0.0205 * U);
  soft(0, 1.528, 0.026, 0.011, (a) => `rgba(226,104,96,${a})`, 0.95);
  g.restore();
  grin(0.041, 1.5455, 1.5125);
  g.strokeStyle = tone(0.34, 0.95, 1.25);
  g.lineWidth = 0.0032 * U;
  g.stroke();
  g.lineWidth = 0.003 * U;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(X(s * 0.0535), Y(1.5625), 0.0042 * U, 0, 7);
    g.fillStyle = tone(0.4, 0.5);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.premultiplyAlpha = true;
  faceTex.set(skin, t);
  return t;
}

export type Print = 'none' | 'stripes' | 'batik' | 'songket' | 'pelikat' | 'logo';
/** A square of cloth, 40 cm across. Returns null for plain fabric. */
export function cloth(kind: Print, a: number, b: number): THREE.Texture {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, A = new THREE.Color(a), B = new THREE.Color(b), css = (q: THREE.Color, k = 1, o = 1) => q.clone().multiplyScalar(k).getStyle().replace('rgb(', 'rgba(').replace(')', `,${o})`), r = new Rng(12);
  g.clearRect(0, 0, S, S);
  // Draw with wrap-around so the tile repeats cleanly
  const wrap = (x: number, y: number, rad: number, f: () => void) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox < -rad || x + ox > S + rad || y + oy < -rad || y + oy > S + rad) continue;
      g.save();
      g.translate(x + ox, y + oy);
      f();
      g.restore();
    }
  };
  if (kind === 'stripes') {
    // Tiger slashes rather than plain bands
    g.fillStyle = css(B);
    for (let i = 0; i < 4; i++) for (const s of [0, 1]) {
      const y = i * 128 + s * 64 + 20;
      wrap(s * 256 + 128, y, 200, () => {
        g.beginPath();
        g.moveTo(-170, -34);
        g.quadraticCurveTo(-30, -26, 10, 12);
        g.quadraticCurveTo(50, -26, 170, -40);
        g.quadraticCurveTo(60, 0, 8, 40);
        g.quadraticCurveTo(-50, -2, -170, -34);
        g.fill();
      });
    }
  } else if (kind === 'batik') {
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) wrap(r.range(0, S), r.range(0, S), 160, () => { g.strokeStyle = css(A, 1.9, 0.8); g.lineWidth = 7; g.beginPath(); g.moveTo(-120, 30); g.bezierCurveTo(-40, -90, 40, 90, 120, -30); g.stroke(); });
    for (let i = 0; i < 6; i++) {
      const x = (i % 2) * 256 + 80 + r.range(-24, 24), y = Math.floor(i / 2) * 170 + 60 + (i % 2) * 70, q = r.range(52, 74), turn = r.range(0, 6), hot = i % 3 === 0;
      for (let l = 0; l < 3; l++) wrap(x, y, 170, () => { g.rotate(turn + l * 2.1); g.translate(q * 1.25, 0); g.fillStyle = css(new THREE.Color(0x5fd0a0), 0.75); g.beginPath(); g.ellipse(0, 0, 40, 15, 0, 0, 7); g.fill(); g.strokeStyle = '#fff6dc'; g.lineWidth = 3; g.stroke(); });
      wrap(x, y, 120, () => {
        g.rotate(turn);
        for (let k = 0; k < 5; k++) {
          g.rotate((Math.PI * 2) / 5);
          const gr = g.createRadialGradient(0, 0, 4, 0, 0, q);
          gr.addColorStop(0, hot ? '#b3203a' : css(B, 0.55));
          gr.addColorStop(1, hot ? '#ff7a6b' : css(B, 1.25));
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(0, 0);
          g.bezierCurveTo(q * 0.75, -q * 0.75, q * 1.25, q * 0.1, 0, 0);
          g.bezierCurveTo(q * 0.6, q * 0.55, q * 1.1, q * 0.7, 0, 0);
          g.ellipse(q * 0.58, 0, q * 0.42, q * 0.34, 0, 0, 7);
          g.fill();
          g.strokeStyle = '#fff6dc';
          g.lineWidth = 3;
          g.stroke();
        }
        g.fillStyle = '#ffd75e';
        g.beginPath();
        g.arc(0, 0, q * 0.2, 0, 7);
        g.fill();
      });
    }
    g.fillStyle = 'rgba(255,246,220,.85)';
    for (let i = 0; i < 60; i++) wrap(r.range(0, S), r.range(0, S), 4, () => { g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fill(); });
  } else if (kind === 'songket') {
    g.fillStyle = '#7c1424';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      g.save();
      g.translate(i * 64 + 32, j * 64 + 32);
      g.fillStyle = (i + j) % 2 ? '#f0c14e' : '#d99a2b';
      g.rotate(Math.PI / 4);
      if ((i + j) % 2) { g.fillRect(-17, -17, 34, 34); g.fillStyle = '#7c1424'; g.fillRect(-9, -9, 18, 18); g.fillStyle = '#f7dc8c'; g.fillRect(-4, -4, 8, 8); } else for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.fillRect(6, -4, 16, 8); }
      g.restore();
    }
    g.fillStyle = 'rgba(240,193,78,.8)';
    for (let i = 0; i < 4; i++) g.fillRect(0, i * 128 - 3, S, 5);
  } else if (kind === 'pelikat') {
    g.fillStyle = css(A);
    g.fillRect(0, 0, S, S);
    const band = (o: number, w: number, col: string) => { g.fillStyle = col; for (let i = 0; i < 2; i++) { g.fillRect(o + i * 256, 0, w, S); g.fillRect(0, o + i * 256, S, w); } };
    band(20, 90, 'rgba(26,14,40,.42)');
    band(128, 12, 'rgba(255,240,240,.75)');
    band(150, 5, 'rgba(255,240,240,.6)');
    band(200, 30, 'rgba(90,140,190,.5)');
    band(60, 5, 'rgba(255,214,120,.75)');
  } else if (kind === 'logo') {
    // Chest print for the everyday tee: a small twin-tower badge
    g.translate(256, 256);
    g.fillStyle = css(B);
    g.beginPath();
    g.roundRect(-92, -92, 184, 184, 34);
    g.fill();
    g.fillStyle = css(A);
    for (const s of [-1, 1]) { g.fillRect(s * 34 - 17, -34, 34, 96); g.beginPath(); g.moveTo(s * 34 - 17, -34); g.lineTo(s * 34, -78); g.lineTo(s * 34 + 17, -34); g.fill(); }
    g.fillRect(-20, 2, 40, 13);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.premultiplyAlpha = true;
  return t;
}

/** Joins parts into one mesh. Colour goes in rgb, roughness in alpha. */
export function assemble(list: Part[], pal: Palette): THREE.BufferGeometry {
  const use = list.filter((p) => pal[p.slot] !== undefined);
  const nv = use.reduce((a, p) => a + p.nv, 0), ni = use.reduce((a, p) => a + p.idx.length, 0);
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), bone = new Uint8Array(nv * 4), w8 = new Uint8Array(nv * 4), kind = new Uint8Array(nv), idx = new Uint32Array(ni);
  const c = new THREE.Color();
  let v = 0, i = 0;
  for (const p of use) {
    const q = pal[p.slot]!, pt = typeof q === 'number' ? { col: q } : q;
    c.setHex(pt.col, THREE.SRGBColorSpace);
    const [R, G, B] = c.getHex(THREE.SRGBColorSpace).toString(16).padStart(6, '0').match(/../g)!.map((h) => parseInt(h, 16)), rough = Math.round((pt.rough ?? 0.85) * 255);
    pos.set(p.pos, v * 3);
    nor.set(p.nor, v * 4);
    if (p.bone && p.w8) bone.set(p.bone, v * 4), w8.set(p.w8, v * 4);
    for (let n = 0; n < p.nv; n++) {
      const o = (v + n) * 4;
      col[o] = R; col[o + 1] = G; col[o + 2] = B; col[o + 3] = rough;
      if (!p.bone) bone[o] = 2, w8[o] = 255;
      kind[v + n] = p.face ? 1 : p.print ? 2 : 0;
    }
    for (let n = 0; n < p.idx.length; n++) idx[i + n] = p.idx[n] + v;
    v += p.nv;
    i += p.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aBone', new THREE.BufferAttribute(bone, 4));
  g.setAttribute('aW8', new THREE.BufferAttribute(w8, 4, true));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(idx) : idx, 1));
  return g;
}

/** Surface for the boy and the kart drivers: skinned, with painted face and cloth prints. */
export function figureMat(bones: THREE.Vector4[], skin: number) {
  const U = { uBones: { value: bones }, uFace: { value: face(skin) }, uCloth: { value: null as THREE.Texture | null }, uPrint: { value: new THREE.Vector4(0, 0, 0, 0) }, uBlink: { value: 0 }, uLid: { value: new THREE.Color(skin).multiplyScalar(0.9) } };
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1, envMapIntensity: 0.55 });
  bend(m, U, false, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCol; attribute float aKind; varying vec4 vCol; varying vec3 vRest; varying vec3 vRestN; flat varying float vKind;')
      .replace('vec3 transformed = fig * vec4(position, 1.);', 'vec3 transformed = fig * vec4(position, 1.);\nvCol = aCol; vRest = position; vRestN = normal; vKind = aKind;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vCol; varying vec3 vRest; varying vec3 vRestN; flat varying float vKind;
        uniform sampler2D uFace, uCloth; uniform vec4 uPrint; uniform float uBlink; uniform vec3 uLid;
        vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }`)
      .replace('#include <map_fragment>', `
        vec3 base = toLin(vCol.rgb);
        vec2 fuv = (vRest.xy - vec2(${FACE.x0.toFixed(3)}, ${FACE.y0.toFixed(3)})) / ${FACE.s.toFixed(3)};
        vec4 ft = texture2D(uFace, fuv);
        if (vKind > .5 && vKind < 1.5) {
          float front = smoothstep(.02, .07, vRest.z);
          // Blinking slides a skin-coloured lid over the eyes
          float eye = smoothstep(.05, .044, abs(abs(vRest.x) - .07)) * step(1.608, vRest.y) * step(vRest.y, 1.689);
          float shut = eye * uBlink;
          base = mix(ft.rgb + base * (1. - ft.a), uLid, shut);
          if (shut > .5 && abs(vRest.y - 1.626 - (abs(vRest.x) - .07) * (abs(vRest.x) - .07) * 6.) < .0036) base = vec3(.02, .01, .01);
          base = mix(toLin(vCol.rgb), base, front);
          // Warmth where light would pass through ears and nose
          base += vec3(.05, .008, .0) * smoothstep(.15, .2, abs(vRest.x));
        } else if (vKind > 1.5 && uPrint.x > 0.) {
          vec3 w = pow(abs(normalize(vRestN)), vec3(9.)); w /= w.x + w.y + w.z;
          vec4 p;
          if (uPrint.y > .5) {
            vec2 q = (vRest.xy - uPrint.zw) * uPrint.x + .5;
            p = texture2D(uCloth, q) * step(0., vRest.z) * step(abs(q.x - .5), .49) * step(abs(q.y - .5), .49);
          } else {
            p = texture2D(uCloth, vRest.zy * uPrint.x) * w.x + texture2D(uCloth, vRest.xz * uPrint.x) * w.y + texture2D(uCloth, vRest.xy * uPrint.x) * w.z;
          }
          base = p.rgb + base * (1. - p.a);
        }
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCol.a;')
      .replace('#include <opaque_fragment>', `
        // Soft rim so the figure stands out from the street
        float rim = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.);
        outgoingLight += rim * .16 * (irradiance * RECIPROCAL_PI) * (.4 + base);
        #include <opaque_fragment>`);
  });
  const depth = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { uBones: U.uBones }, false);
  return { m, depth, U };
}
export { parts };
