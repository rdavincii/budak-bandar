/**
 * The living-comic look. Everything is drawn twice over in one go: painted colour, and a hidden map of
 * edges. A last pass then inks the outlines by hand, so to speak: wobbly, thicker up close, never quite still.
 * Colours are mixed as they appear on screen, the way paint is, so no colour management is used here.
 */
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;
const v = <T>(value: T) => ({ value });
export const NEAR = 0.16, FAR = 2600;
/** Shared by everything that is drawn. */
export const LAMPS = 6;
export const U = {
  uEye: v(new THREE.Vector4()), uLamps: v(Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -99, 0, 1))),
  uT: v(0), uPass: v(0), uLamp: v(0), uSun: v(new THREE.Vector3(-0.78, 0.5, 0.36).normalize()), uSunCol: v(new THREE.Color()), uShade: v(new THREE.Color()), uFog: v(new THREE.Color()),
  uTop: v(new THREE.Color()), uMid: v(new THREE.Color()), uCloud: v(new THREE.Color()), uCloudLit: v(new THREE.Color()),
  uTex: v<THREE.Texture | null>(null), uBrush: v<THREE.Texture | null>(null), uSky: v<THREE.Texture | null>(null),
  uS0: v<THREE.Texture | null>(null), uS1: v<THREE.Texture | null>(null), uM0: v(new THREE.Matrix4()), uM1: v(new THREE.Matrix4()),
};

const VERT = /* glsl */ `
precision highp float; precision highp int;
uniform float uT, uPass;
out vec3 vW; out vec3 vN; out vec2 vUv; out vec4 vCol; flat out float vLay; flat out float vId; flat out float vInk;
#ifdef CARD
  // A painted card that always faces you: leaves, grass, flowers.
  in vec4 iAt; in vec4 iCol; in vec4 iDat; in vec4 iNor;
#else
  in vec4 aCol; in vec4 aDat;
#endif
#ifdef FIG
  in vec4 aBone; in vec4 aW8; uniform vec4 uBones[33];
#endif
void main(){
  vec3 p = position, n = normal; vUv = uv;
#ifdef CARD
  vCol = vec4(iCol.rgb, 0.); vLay = iDat.x; vId = iDat.y; vInk = .35;
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  #ifdef STAND
    Up = vec3(0., 1., 0.); R = normalize(vec3(R.x, 0., R.z));
  #endif
  float c = cos(iNor.w), s = sin(iNor.w), sw = iDat.z / 255.;
  vec2 q = position.xy; q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iAt.w; q.x *= iDat.w / 128.;
  float wind = sin(uT * 1.7 + iAt.x * .7 + iAt.z * .5) + .5 * sin(uT * 3.9 + iAt.x * 2.1);
  vec3 w = iAt.xyz + R * (q.x + wind * sw * .09 * (position.y + .6)) + Up * q.y;
  vN = normalize(iNor.xyz + .45 * (R * position.x + Up * position.y)); vW = w;
  #ifdef STAND
    vInk *= 1. - smoothstep(9., 26., distance(w, cameraPosition));
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
#else
  vCol = aCol; vLay = aDat.x; vId = aDat.y; vInk = aDat.w / 255.;
  #ifdef FIG
    vec4 a = vec4(0.), b = vec4(0.), e = vec4(0.);
    for (int i = 0; i < 4; i++) { int k = int(aBone[i]) * 3; float w8 = aW8[i]; a += uBones[k] * w8; b += uBones[k + 1] * w8; e += uBones[k + 2] * w8; }
    p = vec3(dot(a, vec4(p, 1.)), dot(b, vec4(p, 1.)), dot(e, vec4(p, 1.)));
    n = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(e.xyz, n));
  #endif
  #ifdef USE_INSTANCING
    mat4 M = modelMatrix * instanceMatrix;
  #else
    mat4 M = modelMatrix;
  #endif
  vec4 w = M * vec4(p, 1.);
  // Wires carry no outline; they are kept about a pixel wide instead, so they never break into dashes
  if (aDat.w < .5) w.xyz += normalize(mat3(M) * n) * max(0., distance(w.xyz, cameraPosition) * .0011 - .012);
  float sway = aDat.z / 255.;
  if (sway > 0.) { float g = sin(uT * 1.5 + w.x * .5 + w.z * .4) + .4 * sin(uT * 4.1 + w.x * 1.3); w.x += g * sway * .22; w.z += g * sway * .12; w.y += .3 * sway * .22 * sin(uT * 2.3 + w.z); }
  vW = w.xyz; vN = mat3(M) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
#endif
}`;
const FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oN;
in vec3 vW; in vec3 vN; in vec2 vUv; in vec4 vCol; flat in float vLay; flat in float vId; flat in float vInk;
uniform float uT, uPass, uLamp; uniform vec3 uSun, uSunCol, uShade, uFog; uniform sampler2DArray uTex; uniform sampler2D uBrush;
uniform sampler2DShadow uS0, uS1; uniform mat4 uM0, uM1;
#ifdef FACE
  uniform sampler2D uFace;
#endif
uniform float uFlash, uHaze; uniform vec4 uLamps[6], uEye;
float dark(sampler2DShadow s, mat4 m, vec3 w, float bias){ vec3 p = (m * vec4(w, 1.)).xyz * .5 + .5; if (any(lessThan(p, vec3(.002))) || any(greaterThan(p, vec3(.998)))) return 1.; p.z -= bias; return texture(s, p); }
void main(){
  vec4 tx = texture(uTex, vec3(vUv, vLay));
  if (tx.a < .42) discard;
  if (uPass > .5) { oC = vec4(1.); oN = vec4(1.); return; }
  // Leaves part so you never lose sight of the boy
  if (uEye.w > .5 && vLay > 15.5 && vLay < 22.5) {
    vec3 ab = uEye.xyz - cameraPosition, ap = vW - cameraPosition; float t = dot(ap, ab) / dot(ab, ab);
    if (t < .94 && (length(ap) < .8 || length(ap - ab * t) / max(t, .12) < .95 + texture(uBrush, vUv * 2.).g * .45)) discard;
  }
  vec3 n = normalize(vN);
  #ifndef CARD
    if (!gl_FrontFacing) n = -n;
  #endif
  vec3 an = abs(n); vec2 q = an.y > .6 ? vW.xz : an.x > an.z ? vW.zy : vW.xy;
  float dist = distance(vW, cameraPosition);
  vec3 br = texture(uBrush, q * .17).rgb, big = texture(uBrush, q * .031 + .3).rgb;
  vec3 base = vCol.rgb * tx.rgb;
  #ifdef FACE
    vec2 fu = vec2((vUv.x + .26) / .52, (vUv.y - 1.42) / .52);
    if (vCol.a > .5 && fu.x > 0. && fu.x < 1. && fu.y > 0. && fu.y < 1.) { vec4 f = texture(uFace, fu); base = mix(base, f.rgb / max(f.a, .001), f.a); }
  #endif
  base *= .9 + .2 * big.b; base = mix(base, base * vec3(1.08, 1., .9), (br.g - .5) * .5);
  float l = dot(n, uSun), k = (br.g - .5);
  vec3 sp = vW + n * .05 + vec3(k * .16, 0., -k * .16);
  float s = dark(uS0, uM0, sp, .0009) * dark(uS1, uM1, vW + n * .03, .0016);
  #ifdef CARD
    float lit = smoothstep(-.25, .15, l + k * .5) * (.35 + .65 * s);
  #else
    float lit = smoothstep(-.02, .1, l + k * .2) * s;
  #endif
  float up = n.y * .5 + .5;
  vec3 shade = uShade * mix(.8, 1.12, up), sun = uSunCol * mix(.93, 1.06, smoothstep(.35, .8, l));
  vec3 c = base * mix(shade, sun, lit);
  // Street lamps come on as the sun goes
  if (uLamp > .02) { float g = 0.; for (int i = 0; i < 6; i++) { vec3 d = uLamps[i].xyz - vW; float e = dot(d, d), r = uLamps[i].w; g += max(0., 1. - e / (r * r)) * (.35 + .65 * max(0., dot(n, d) / sqrt(e))); } g += k * .22 * step(.02, g); c += base * vec3(1., .72, .36) * smoothstep(.02, .75, g) * uLamp * .95; }
  // Pen hatching in the shadows, stuck to the wall it is drawn on
  float near = 1. - smoothstep(14., 46., dist);
  #ifdef FIG
    c *= 1.08; near *= .45 * step(vCol.a, .5);
  #endif
  c *= 1. - texture(uBrush, q * .42).r * (1. - lit) * .3 * near;
  #ifdef FIG
    float rim = pow(1. - max(dot(n, normalize(cameraPosition - vW)), 0.), 3.); c += uSunCol * base * rim * .55 * (.4 + .6 * s);
  #endif
  #ifndef FACE
    c = mix(c, vec3(1., .82, .42) * (.55 + .75 * tx.rgb), vCol.a * uLamp);
  #endif
  c = mix(c, vec3(1.), uFlash);
  float f = 1. - exp(-pow(dist * .00175, 1.25)); c = mix(c, uFog, f * uHaze);
  oC = vec4(c, 1.);
  oN = vec4((mat3(viewMatrix) * n).xy * .5 + .5, vId / 255., vInk);
}`;
type Kind = 'solid' | 'card' | 'stand' | 'figure';
export function ink(kind: Kind = 'solid', own: Record<string, THREE.IUniform> = {}, face = false) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...U, uFlash: v(0), uHaze: v(0.9), ...own } });
  m.defines = { ...(kind === 'card' || kind === 'stand' ? { CARD: '' } : {}), ...(kind === 'stand' ? { STAND: '' } : {}), ...(kind === 'figure' ? { FIG: '' } : {}), ...(face ? { FACE: '' } : {}) };
  return m;
}

/** The painted sky: a wash of colour with big inked clouds that catch the last sun. */
export function sky() {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `out vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `precision highp float; layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oN; in vec3 vD; uniform vec3 uTop, uMid, uFog, uSun, uSunCol, uCloud, uCloudLit; uniform sampler2D uSky, uBrush; uniform float uT, uLamp;
    void main(){ vec3 d = normalize(vD); float a = atan(d.x, -d.z) / 6.28318, h = d.y;
      vec3 b = texture(uBrush, vec2(a * 6., h * 2.2)).rgb;
      float y = h + (b.g - .5) * .05;
      vec3 c = mix(uFog, uMid, smoothstep(.0, .2, y)); c = mix(c, uTop, smoothstep(.14, .62, y));
      float g = max(dot(d, uSun), 0.); c = mix(c, uSunCol, smoothstep(.72, 1., g) * .55);
      vec4 k = texture(uSky, vec2(a * 2. + uT * .0006, clamp(h * 1.55 - .02, .002, .998)));
      vec3 cl = mix(uCloud, uCloudLit, k.g); cl = mix(cl, uCloud * .52, k.b * .75);
      c = mix(c, cl, k.r * smoothstep(.0, .06, h));
      vec2 st = vec2(a * 260., h * 90.); vec2 ce = floor(st); float r = fract(sin(dot(ce, vec2(12.98, 78.2))) * 43758.5);
      c += step(.99, r) * smoothstep(.17, .02, length(fract(st) - .5)) * uLamp * (1. - k.r) * smoothstep(.12, .35, h);
      oC = vec4(c, 1.); oN = vec4(.5, .5, 0., 0.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m);
  s.frustumCulled = false;
  s.renderOrder = 10;
  return s;
}

const POST = /* glsl */ `
precision highp float; layout(location = 0) out vec4 o; in vec2 vU;
uniform sampler2D uC, uN, uD, uBrush; uniform vec2 uPx; uniform float uT, uLine, uRush, uHit, uGrey; uniform vec3 uInk;
float lin(float z){ return ${NEAR.toFixed(3)} * ${FAR.toFixed(1)} / (${FAR.toFixed(1)} - z * ${(FAR - NEAR).toFixed(3)}); }
vec3 nor(vec4 t){ vec2 a = t.xy * 2. - 1.; return vec3(a, sqrt(max(0., 1. - dot(a, a)))); }
void main(){
  vec2 asp = vec2(uPx.y / uPx.x, 1.);
  // The pen hand: lines drift off the paint a little and are redrawn a few times a second
  vec2 w = texture(uBrush, vU * asp * 1.3 + floor(uT * 5.) * .137).gb - .5;
  vec2 u = vU + w * uPx * 1.7 * uLine;
  float dc = lin(texture(uD, u).r); vec4 tc = texture(uN, u); vec3 nc = nor(tc);
  float r = uLine * mix(1.35, .62, smoothstep(6., 90., dc)), e = 0.;
  for (int i = 0; i < 4; i++) {
    float a = float(i) * .7854 + .39; vec2 k = vec2(cos(a), sin(a)) * uPx * r;
    vec4 p = texture(uN, u + k), q = texture(uN, u - k);
    float dp = lin(texture(uD, u + k).r), dq = lin(texture(uD, u - k).r);
    float ink = min(tc.w, min(p.w, q.w)), id = step(.002, abs(p.z - tc.z)) + step(.002, abs(q.z - tc.z));
    float cr = smoothstep(.3, .75, 1. - dot(nor(p), nc)) + smoothstep(.3, .75, 1. - dot(nor(q), nc));
    float ds = smoothstep(.012, .05, abs(dp + dq - 2. * dc) / dc);
    e += min(1., id * .55 * smoothstep(.0, .12, ink) + cr * .4 * ink + ds * mix(.12, 1., smoothstep(0., .6, ink)));
  }
  e = smoothstep(.12, .75, e * .25) * mix(1., .34, smoothstep(50., 700., dc));
  vec3 c = texture(uC, vU).rgb;
  float pr = texture(uBrush, vU * asp * 2.1).b, y = dot(c, vec3(.3, .55, .15));
  c = mix(vec3(y), c, 1.12 - uGrey); c = mix(c, c * c * (3. - 2. * c), .2);
  c *= .955 + .09 * pr;
  c = mix(c, mix(uInk, c * .34, .3), e);
  // Speed lines
  vec2 m = (vU - .5) * asp; float an = atan(m.y, m.x), ln = length(m) / length(asp * .5);
  float sp = texture(uBrush, vec2(an * 2.6 + floor(uT * 12.) * .31, .5)).r * .6 + step(.62, fract(sin(floor(an * 46.) * 12.9 + floor(uT * 12.) * 3.1) * 4375.5)) * .6;
  c = mix(c, vec3(1., .98, .92), smoothstep(.62, 1.05, ln + (sp - .5) * .2) * step(.5, sp) * uRush * .8);
  c = mix(c, uInk, smoothstep(.78, 1.25, ln) * .34 + smoothstep(.45, 1., ln) * uHit * .5);
  o = vec4(c, 1.);
}`;

export class Press {
  readonly renderer: THREE.WebGLRenderer;
  private rt!: THREE.WebGLRenderTarget;
  private still: THREE.WebGLRenderTarget;
  private live: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private page = new THREE.Scene();
  private light = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  readonly post = { uC: v<THREE.Texture | null>(null), uN: v<THREE.Texture | null>(null), uD: v<THREE.Texture | null>(null), uBrush: U.uBrush, uPx: v(new THREE.Vector2()), uT: U.uT, uLine: v(1), uRush: v(0), uHit: v(0), uGrey: v(0), uInk: v(new THREE.Color(0x24142e)) };
  /** Things that move and throw a shadow live on layer 1. */
  static readonly LIVE = 1;
  scale = 1.5;
  lite = false;
  private turn = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = true;
    this.renderer.info.autoReset = false;
    const map = (s: number) => {
      const d = new THREE.DepthTexture(s, s, THREE.UnsignedIntType);
      d.compareFunction = THREE.LessEqualCompare;
      d.minFilter = d.magFilter = THREE.LinearFilter;
      return new THREE.WebGLRenderTarget(s, s, { depthTexture: d, colorSpace: THREE.NoColorSpace });
    };
    this.still = map(Math.min(4096, this.renderer.capabilities.maxTextureSize) >= 4096 && !/Mobile|Android/.test(navigator.userAgent) ? 4096 : 2048);
    this.live = map(1024);
    U.uS0.value = this.still.depthTexture;
    U.uS1.value = this.live.depthTexture;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.post, fragmentShader: POST, vertexShader: 'out vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }' }));
    this.quad.frustumCulled = false;
    this.page.add(this.quad);
  }
  size(w: number, h: number) {
    const W = Math.round(w * this.scale), H = Math.round(h * this.scale);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    this.rt?.dispose();
    this.rt?.depthTexture?.dispose();
    this.rt = this.sheet(W, H);
    this.post.uLine.value = Math.max(0.8, this.scale * Math.min(1.25, h / 420));
  }
  private sheet(W: number, H: number) {
    const rt = new THREE.WebGLRenderTarget(W, H, { count: 2, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    rt.textures[1].minFilter = rt.textures[1].magFilter = THREE.NearestFilter;
    return rt;
  }
  private cast(rt: THREE.WebGLRenderTarget, m: THREE.Matrix4, scene: THREE.Scene, at: THREE.Vector3, half: number, layer: number) {
    const c = this.light, texel = (half * 2) / rt.width;
    c.left = c.bottom = -half;
    c.right = c.top = half;
    c.near = 1;
    c.far = 800;
    // Step in whole pixels so shadow edges do not crawl
    c.up.set(0, 1, 0);
    c.position.set(0, 0, 0);
    c.lookAt(U.uSun.value.clone().negate());
    c.updateMatrixWorld();
    const inv = c.matrixWorld.clone().invert(), p = at.clone().applyMatrix4(inv);
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(c.matrixWorld);
    c.position.copy(p).addScaledVector(U.uSun.value, 400);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    c.layers.set(layer);
    m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    U.uPass.value = 1;
    // A texture cannot be read while it is being drawn into
    const a = U.uS0.value, b = U.uS1.value;
    U.uS0.value = rt === this.still ? this.live.depthTexture : a;
    U.uS1.value = rt === this.live ? this.still.depthTexture : b;
    this.renderer.setRenderTarget(rt);
    this.renderer.clear();
    this.renderer.render(scene, c);
    U.uS0.value = a;
    U.uS1.value = b;
    U.uPass.value = 0;
  }
  /** Shadows of houses and trees: drawn once, kept. */
  bake(scene: THREE.Scene, at: THREE.Vector3, half: number) {
    this.cast(this.still, U.uM0.value, scene, at, half, 0);
  }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, at: THREE.Vector3) {
    this.renderer.info.reset();
    // On a slow phone the moving shadows are redrawn every other frame
    if (!this.lite || (this.turn ^= 1)) this.cast(this.live, U.uM1.value, scene, at, 26, Press.LIVE);
    this.draw(scene, cam, this.rt, null);
  }
  private draw(scene: THREE.Scene, cam: THREE.PerspectiveCamera, rt: THREE.WebGLRenderTarget, out: THREE.WebGLRenderTarget | null) {
    cam.layers.enable(0);
    cam.layers.enable(Press.LIVE);
    this.renderer.setRenderTarget(rt);
    this.renderer.clear();
    this.renderer.render(scene, cam);
    this.post.uC.value = rt.textures[0];
    this.post.uN.value = rt.textures[1];
    this.post.uD.value = rt.depthTexture;
    this.post.uPx.value.set(1 / rt.width, 1 / rt.height);
    this.renderer.setRenderTarget(out);
    this.renderer.render(this.page, this.flat);
  }
  /** One picture from any viewpoint: the photo a makcik takes with her phone. */
  photo(scene: THREE.Scene, cam: THREE.PerspectiveCamera, at: THREE.Vector3, W: number, H: number) {
    const rt = this.sheet(W, H), out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), line = this.post.uLine.value, rush = this.post.uRush.value, hit = this.post.uHit.value;
    this.post.uLine.value = 1.15;
    this.post.uRush.value = this.post.uHit.value = 0;
    // He strikes a pose for the picture, so his shadow has to be drawn again too
    this.cast(this.live, U.uM1.value, scene, at, 26, Press.LIVE);
    this.turn = 0;
    this.draw(scene, cam, rt, out);
    const px = new Uint8Array(W * H * 4), c = document.createElement('canvas');
    this.renderer.readRenderTargetPixels(out, 0, 0, W, H, px);
    this.renderer.setRenderTarget(null);
    this.post.uLine.value = line;
    this.post.uRush.value = rush;
    this.post.uHit.value = hit;
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!, d = g.createImageData(W, H);
    for (let y = 0; y < H; y++) d.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(d, 0, 0);
    for (const r of [rt, out]) (r.depthTexture?.dispose(), r.dispose());
    return c;
  }
}

/** The light from a quarter to six until Maghrib. */
const HOURS: { t: number; sun: number; shade: number; top: number; mid: number; fog: number; cloud: number; lit: number; lamp: number }[] = [
  { t: 0, sun: 0xfff6d2, shade: 0xa9a6dc, top: 0x2f9fd8, mid: 0x86d3e6, fog: 0xffe9bd, cloud: 0xb9c4ea, lit: 0xfffbea, lamp: 0 },
  { t: 0.45, sun: 0xffe0a0, shade: 0x9c8ed4, top: 0x3f7fd0, mid: 0x9fb8e4, fog: 0xffc98a, cloud: 0xa793d6, lit: 0xffe2b0, lamp: 0 },
  { t: 0.75, sun: 0xffbe88, shade: 0x8a72c6, top: 0x4a55b4, mid: 0xd08ac4, fog: 0xff9a6c, cloud: 0x8463b8, lit: 0xffb487, lamp: 0.55 },
  { t: 1, sun: 0xe8949c, shade: 0x7260b4, top: 0x2a2b78, mid: 0x8b4fa8, fog: 0xf0706c, cloud: 0x55418f, lit: 0xff8a84, lamp: 1 },
];
const cA = new THREE.Color(), cB = new THREE.Color();
export function daylight(t: number) {
  t = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < HOURS.length - 2 && HOURS[i + 1].t < t) i++;
  const a = HOURS[i], b = HOURS[i + 1], k = (t - a.t) / (b.t - a.t), mix = (o: THREE.Color, n: 'sun' | 'shade' | 'top' | 'mid' | 'fog' | 'cloud' | 'lit') => o.copy(cA.set(a[n]).lerp(cB.set(b[n]), k));
  mix(U.uSunCol.value, 'sun');
  mix(U.uShade.value, 'shade');
  mix(U.uTop.value, 'top');
  mix(U.uMid.value, 'mid');
  mix(U.uFog.value, 'fog');
  mix(U.uCloud.value, 'cloud');
  mix(U.uCloudLit.value, 'lit');
  U.uLamp.value = a.lamp + (b.lamp - a.lamp) * k;
}
