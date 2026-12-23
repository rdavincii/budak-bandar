import * as THREE from 'three';
import { Rng } from '../core/util';
import { as, Geo, madeOf, rgb, type Col } from './geo';
import { parts } from './models';
import { detail, glazed, glossy, glowU, leafy, SURF, wet } from './surface';

/* What each colour in the city is made of. */
madeOf(SURF.grass, 0x79b356, 0x6aa64b, 0x7db65a, 0x5f9e47, 0x7fc458, 0x74b84f, 0x7fb95c);
madeOf(SURF.asphalt, 0x696a6b, 0x9a9c9b, 0x6d7074, 0x4a4f55, 0xf1f1ea, 0xf2c230, 0xc4664a, 0x2a7f8f);
madeOf(SURF.paving, 0xd8d0c0, 0xbdb6aa, 0xcfc5b4, 0xcfcabf, 0xc9b9a0, 0xe9dcc2);
madeOf(SURF.block, 0xc6bba7, 0xa9a196, 0x9d978e, 0xe9dfca);
madeOf(SURF.tile, 0xa9472b, 0x8f3f29, 0xb65a35, 0x7f3b2a, 0x9a4a31);
madeOf(SURF.brick, 0xb5623f, 0xc06a48);
madeOf(SURF.wood, 0x9c6b3f, 0x7f9f6b, 0x5f93a8, 0xd9b26f, 0xb5745a, 0x6b4a2e, 0xb0793f, 0x5a3a24, 0xb9835a);
madeOf(SURF.zinc, 0xc8412f, 0x2f9e63, 0x38b06f, 0x2166c4, 0x1c58ab);
madeOf(SURF.shutter, 0x2a6f97, 0x386641, 0x9b2226, 0x5f0f40, 0x006d77, 0x7f4f24, 0x8a949b);
madeOf(SURF.wall, 0xe9c46a, 0xf4a261, 0x8ecae6, 0xa8dadc, 0xf7cad0, 0xb5e48c, 0xffd6a5, 0xcdb4db, 0xe5e5e5, 0xf28482, 0x84a59d, 0xfaedcd, 0x90be6d, 0xfaf7f0, 0xf0dfc0, 0xf1ede4, 0xe6dccb, 0x4d9fd6, 0xfbf8f1,
  0xcfc8bc, 0xd5d5cf, 0xc9c8c1, 0xdcdcd6, 0xc9c2b6, 0xd9d4ca, 0xd9dcdd, 0xb4babd, 0xc9ced0, 0xe6c66b, 0xf4a6a0, 0xe0d8c8, 0xbdb7ab, 0xbfb6a4, 0xf0e6d2, 0xfaf6ee, 0xf5efe0, 0xc9ab7c, 0xe9a86a);

const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
};
const tex = (c: HTMLCanvasElement, repeat = true) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};

/** 4x4 grid of windows. Alpha says how strongly a spot mirrors the sky (half = not at all); the second canvas holds the lights that come on at night. */
function windows(kind: 'flat' | 'glass' | 'steel') {
  const S = 512, q = S / 4;
  const [a, g] = canvas(S, S);
  const [b, e] = canvas(S, S);
  const rng = new Rng(kind === 'flat' ? 7 : kind === 'glass' ? 21 : 33);
  const px = (x: number, y: number, w: number, h: number, c: string, shine = 0) => {
    g.clearRect(x, y, w, h);
    g.globalAlpha = 0.5 + shine / 2;
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    g.globalAlpha = 1;
  };
  const lit = (x: number, y: number, w: number, h: number, c: string) => {
    // Rooms glow brighter near their ceiling lights, with a hint of furniture below
    const l = e.createLinearGradient(0, y, 0, y + h);
    l.addColorStop(0, c);
    l.addColorStop(1, '#5a4526');
    e.fillStyle = l;
    e.fillRect(x, y, w, h);
    e.fillStyle = 'rgba(20,14,10,.55)';
    for (let i = 0; i < 3; i++) if (rng.chance(0.6)) e.fillRect(x + rng.range(0, w * 0.8), y + h * rng.range(0.6, 0.85), w * 0.18, h);
  };
  px(0, 0, S, S, '#fff');
  e.fillStyle = '#000';
  e.fillRect(0, 0, S, S);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * q, y = r * q;
      if (kind === 'flat') {
        const X = x + 24, Y = y + 24, W = q - 48, H = q - 58;
        px(x, y + q - 9, q, 5, '#c9c4bc');
        px(x, y + q - 4, q, 4, '#eeeae4');
        for (let i = 0; i < 5; i++) px(x + rng.range(0, q - 6), y + rng.range(0, 60), 2, rng.range(20, 60), '#efebe5');
        px(X - 6, Y - 6, W + 12, H + 12, '#8d8880');
        px(X - 4, Y - 4, W + 8, H + 9, '#f7f5f1');
        const pane = rng.pick(['#4c6472', '#56707f', '#3f5563']), curtain = rng.chance(0.45);
        for (const s of [0, 1]) {
          const w = W / 2 - 3, xx = X + s * (W / 2 + 1) + 1;
          px(xx, Y, w, H, pane, 0.9);
          if (curtain) for (let k = 0; k < 4; k++) px(xx + (s ? w - 3 - k * 5 : k * 5), Y, 4, H, k % 2 ? '#cfc4b0' : '#b9ac96', 0.35);
          px(xx, Y, w, 5, '#2b3840', 0.3);
        }
        px(X - 8, Y + H + 5, W + 16, 7, '#fbfaf7');
        px(X - 8, Y + H + 12, W + 16, 4, '#a09a90');
        if (rng.chance(0.3)) {
          px(x + 4, y + q - 42, 17, 24, '#e6e6e2');
          px(x + 6, y + q - 38, 13, 16, '#8f9494');
        }
        if (rng.chance(0.5)) lit(X, Y, W, H, rng.pick(['#ffd58a', '#ffe9bf', '#ffc061', '#cfe6ff']));
      } else if (kind === 'glass') {
        const l = 176 + rng.int(0, 44);
        for (const s of [0, 1]) px(x + s * (q / 2) + 2, y, q / 2 - 3, q - 26, `rgb(${l - 30},${l - 8},${l + 6})`, 1);
        px(x, y + q - 26, q, 26, `rgb(${l - 62},${l - 46},${l - 38})`, 0.55);
        px(x, y + q - 27, q, 3, '#dfe8ec', 0.1);
        px(x, y + q - 3, q, 3, '#8fa0a8', 0.1);
        px(x, y, 3, q, '#cfdadf', 0.1);
        px(x + q / 2, y, 2, q, '#aebcc3', 0.1);
        if (rng.chance(0.55)) lit(x + 4, y + 4, q - 8, q - 34, rng.pick(['#ffe2a8', '#d8ecff', '#fff3d6', '#9fd0ff']));
      } else {
        px(x, y, q, q, '#e4eaee', 0.3);
        px(x, y + 30, q, 54, '#5d7583', 1);
        px(x, y + 28, q, 4, '#fdfefe', 0.5);
        px(x, y + 84, q, 6, '#aebcc6', 0.5);
        px(x, y + 90, q, 4, '#fdfefe', 0.5);
        for (const o of [0, q / 2]) px(x + o, y, 3, q, '#bccad3', 0.4);
        lit(x + 5, y + 33, q - 9, 48, rng.pick(['#fff1cf', '#ffe6b0', '#ffffff']));
      }
    }
  }
  // Clean texel at uv (0,0) = bottom-left, used by roofs and caps.
  px(0, S - 10, 10, 10, '#fff');
  e.fillStyle = '#000';
  e.fillRect(0, S - 10, 10, 10);
  return { map: tex(a), emissiveMap: tex(b) };
}

/** Two bunches of leaves on top, one palm frond along the bottom. */
function leafTexture() {
  const S = 512, [c, g] = canvas(S, S), r = new Rng(8);
  const leaf = (x: number, y: number, a: number, l: number, w: number, v: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const q = g.createLinearGradient(0, -w, 0, w);
    q.addColorStop(0, `rgb(${v},${v},${v * 0.86})`);
    q.addColorStop(1, `rgb(${v * 0.74},${v * 0.8},${v * 0.6})`);
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(-l, 0);
    g.quadraticCurveTo(0, -w * 1.5, l, 0);
    g.quadraticCurveTo(0, w * 1.5, -l, 0);
    g.fill();
    g.strokeStyle = `rgba(${v * 0.62},${v * 0.68},${v * 0.46},.8)`;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-l, 0);
    g.lineTo(l * 0.9, 0);
    g.stroke();
    g.restore();
  };
  for (const [cx, n, l, w] of [[128, 210, 25, 10], [384, 300, 17, 9]])
    for (let i = 0; i < n; i++) {
      const a = r.range(0, 7), d = Math.sqrt(1 - i / n) * 104 * (0.86 + 0.14 * Math.sin(a * 5));
      leaf(cx + Math.cos(a) * d, 128 + Math.sin(a) * d, a + r.range(-0.8, 0.8), l * r.range(0.8, 1.2), w, 140 + (i / n) * 105 + r.range(-12, 10));
    }
  for (let i = 0; i < 58; i++) for (const s of [-1, 1]) {
    const t = i / 58, x = 8 + t * 470, l = 122 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.7, v = 170 + r.range(-26, 60);
    g.strokeStyle = `rgb(${v},${v},${v * 0.78})`;
    g.fillStyle = g.strokeStyle;
    g.beginPath();
    g.moveTo(x, 384 - 4);
    g.lineTo(x + l * 0.42, 384 + s * l);
    g.lineTo(x + 8, 384 + 4);
    g.fill();
    g.lineWidth = 2.4;
    g.stroke();
  }
  g.fillStyle = 'rgb(214,206,140)';
  g.beginPath();
  g.moveTo(0, 377);
  g.lineTo(500, 383);
  g.lineTo(500, 385);
  g.lineTo(0, 391);
  g.fill();
  // Clear pixels keep a leaf colour so edges never pick up a dark fringe.
  const d = g.getImageData(0, 0, S, S), o = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (x + y * S) * 4, k = (x + (S - 1 - y) * S) * 4, on = d.data[i + 3] > 60;
    o[k] = on ? d.data[i] : 178;
    o[k + 1] = on ? d.data[i + 1] : 184;
    o[k + 2] = on ? d.data[i + 2] : 142;
    o[k + 3] = d.data[i + 3];
  }
  const t = new THREE.DataTexture(o, S, S);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export type SignStyle = [bg: string, fg: string, font?: string];
const SIGN_W = 256, SIGN_H = 64, COLS = 4;
const SIGNS: Record<string, SignStyle> = {
  'KEDAI KOPI SIN HENG': ['#b3261e', '#ffe9a8'], 'RESTORAN MAMAK': ['#0b7a4b', '#ffffff'], 'NASI KANDAR': ['#f2b705', '#b3261e'], 'KLINIK KITA': ['#ffffff', '#0a6ebd'],
  'GUNTING RAMBUT': ['#1c3f94', '#ffffff'], 'DOBI EKSPRES': ['#19a7ce', '#ffffff'], 'RUNCIT ALI': ['#e2383f', '#ffffff'], 'TOMYAM KAMPUNG': ['#e85d04', '#fff3b0'],
  'KEDAI BUKU': ['#2f3e46', '#ffd166'], 'FARMASI': ['#0b7a4b', '#ffffff'], 'KEDAI BASIKAL': ['#222831', '#7ce38b'], 'KEDAI BUNDLE': ['#ffc61a', '#14181f'],
  'ROTI CANAI': ['#ffffff', '#e2383f'], 'TEH TARIK': ['#8a4b14', '#ffe3bd'], 'KEDAI EMAS': ['#7a0010', '#ffd700'], 'HOTEL BAJET': ['#3a0ca3', '#ffffff'],
  'BENGKEL MOTOR': ['#ff6b00', '#14181f'], 'KEDAI KAIN': ['#c2185b', '#ffffff'], 'BATERI & TAYAR': ['#ffd60a', '#1d3557'], 'WARUNG PAK MAT': ['#2d6a4f', '#fefae0'],
  'JALAN ALOR': ['#b00020', '#ffe600'], 'PETALING STREET': ['#0a5c36', '#ffd700'], 'PASAR SENI': ['#1b75bb', '#ffffff'], 'CENTRAL MARKET': ['#1b75bb', '#ffffff'],
  'PAVILION': ['#1a1a1a', '#f5e6c8'], 'TIMES SQUARE': ['#c8102e', '#ffffff'], 'THE EXCHANGE': ['#0d1b2a', '#9be7ff'], 'SURIA KLCC': ['#22303c', '#ffffff'],
  'LITAR GO-KART KL': ['#e2383f', '#ffffff'], 'TAMAN SKATE': ['#14181f', '#ffc61a'], 'MULA / TAMAT': ['#0b7a4b', '#ffffff'], 'KL CAR FREE MORNING': ['#0b7a4b', '#ffc61a'],
  'JOM LEPAK!': ['#ff2e63', '#ffffff'], 'BUDAK BANDAR': ['#ffc61a', '#14181f'], 'TEH TARIK KAW': ['#7b3f00', '#ffd9a0'], 'JUALAN MURAH': ['#e2383f', '#ffe600'],
  'KL TIDAK TIDUR': ['#1d1e4b', '#7df9ff'], 'MALAYSIA BOLEH': ['#010066', '#ffcc00'], 'SATAY': ['#ff4800', '#ffffff'], 'IKAN BAKAR': ['#006d77', '#ffddd2'],
  'KEPAK AYAM': ['#d00000', '#ffba08'], 'DURIAN': ['#606c38', '#fefae0'], 'CENDOL': ['#2a9d8f', '#ffffff'], 'AIR MATA KUCING': ['#5a2a0c', '#ffd166'],
  'NASI LEMAK': ['#2d6a4f', '#ffffff'], 'SEWA BASIKAL': ['#0a6ebd', '#ffffff'], 'STESEN': ['#0a3d91', '#ffffff'], 'KIOSK': ['#264653', '#e9c46a'],
  'STADIUM MERDEKA': ['#1d3557', '#ffffff'], 'MENARA KL': ['#0b7a4b', '#ffffff'], 'AWAS': ['#ffc61a', '#14181f'], 'KOPITIAM': ['#4a2511', '#f8e1b7'],
  'ELEKTRIK LIM': ['#0077b6', '#ffffff'], 'KEDAI KASUT': ['#6a040f', '#ffffff'], 'GAJET': ['#111111', '#00f5d4'], 'KARAOKE': ['#7209b7', '#ffffff'],
  'STUDIO BATIK': ['#7048e8', '#ffffff'], 'KRAF TANGAN': ['#8a4b14', '#ffe3bd'], 'KEDAI WAU': ['#c2185b', '#ffe600'], 'LABU SAYONG': ['#22262b', '#e8c35a'],
  'KL TOWER JUMP': ['#0d3b9e', '#ffc61a'], 'PERAHU ANGSA': ['#1b75bb', '#ffffff'], 'GELANGGANG RAGA': ['#0b7a4b', '#ffc61a'], 'KASTURI WALK': ['#7a4b2a', '#ffe9a8'],
  'e-SKUTER': ['#4a22b8', '#ffffff'], 'BATU CAVES': ['#7a0010', '#ffd35a'], 'PASAR CHOW KIT': ['#0b7a4b', '#ffffff'], 'AQUARIA KLCC': ['#0a4f93', '#9be7ff'],
  'PUSAT KONVENSYEN': ['#22303c', '#ffffff'], 'MASJID NEGARA': ['#f5f1e6', '#1c6dab'], 'MUZIUM NEGARA': ['#5a3a24', '#ffd98a'], 'TAMAN BOTANI': ['#386641', '#fefae0'], 'PETROSAINS': ['#1d2a4b', '#ffb000'],
  'PASAR MALAM': ['#8c1c4a', '#ffe600'], 'SERBANEKA 24 JAM': ['#f26522', '#ffffff'], 'RUMAH': ['#1f8a7c', '#ffffff'], 'KELAB LARI KL': ['#0b7a4b', '#ffc61a'], 'GENG BASIKAL': ['#0f7f90', '#ffffff'],
  'GENG PAPAN': ['#14181f', '#ff7f11'], 'HAB RIDER': ['#0c7d34', '#ffffff'], 'PELANCONG': ['#1c4fa0', '#ffffff'], 'KOPI KAW': ['#4a2511', '#f8e1b7'], 'BURGER PANAS': ['#b71f28', '#ffd35a'],
  'PROMOSI': ['#d6336c', '#ffffff'], 'BALING DAMAK': ['#1c3f94', '#ffe600'], 'AIR BALANG': ['#7209b7', '#ffffff'], 'PUTU BAMBU': ['#2d6a4f', '#fefae0'], 'BEBOLA SOTONG': ['#e85d04', '#ffffff'],
  'SELAMAT HARI RAYA': ['#0b7a4b', '#ffd35a'], 'GONG XI FA CAI': ['#b3121f', '#ffd35a'], 'SELAMAT DEEPAVALI': ['#6a1b8c', '#ffd35a'], 'HARI MERDEKA': ['#010066', '#ffcc00'], 'SELAMAT TAHUN BARU': ['#0d3b66', '#ffffff'],
  'PONDOK PENGAWAL': ['#1d3557', '#ffffff'], 'BLOK A': ['#1f8a7c', '#ffffff'], 'BLOK B': ['#b8420f', '#ffffff'], 'BLOK C': ['#5a2bd6', '#ffffff'],
};
const ROWS = Math.ceil(Object.keys(SIGNS).length / COLS);
const signUV = new Map<string, [number, number, number, number]>();

function signAtlas() {
  const [c, g] = canvas(SIGN_W * COLS, SIGN_H * ROWS);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  Object.entries(SIGNS).forEach(([text, [bg, fg]], i) => {
    const x = (i % COLS) * SIGN_W, y = Math.floor(i / COLS) * SIGN_H;
    g.fillStyle = bg;
    g.fillRect(x, y, SIGN_W, SIGN_H);
    g.strokeStyle = fg;
    g.lineWidth = 3;
    g.strokeRect(x + 6, y + 6, SIGN_W - 12, SIGN_H - 12);
    let size = 38;
    do g.font = `800 ${size}px "Overpass Variable", "Arial Narrow", Arial, sans-serif`;
    while (g.measureText(text).width > SIGN_W - 32 && --size > 12);
    g.fillStyle = fg;
    g.fillText(text, x + SIGN_W / 2, y + SIGN_H / 2 + 3);
    const p = 1;
    signUV.set(text, [(x + p) / c.width, 1 - (y + SIGN_H - p) / c.height, (x + SIGN_W - p) / c.width, 1 - (y + p) / c.height]);
  });
  const t = tex(c, false);
  t.anisotropy = 8;
  return t;
}

export function flagTexture() {
  const [c, g] = canvas(280, 140);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? '#fff' : '#cc0000';
    g.fillRect(0, i * 10, 280, 10);
  }
  g.fillStyle = '#010066';
  g.fillRect(0, 0, 140, 80);
  g.fillStyle = '#ffcc00';
  g.beginPath();
  g.arc(56, 40, 28, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#010066';
  g.beginPath();
  g.arc(65, 40, 24, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffcc00';
  g.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 11 : 24;
    g.lineTo(88 + Math.cos(a) * r, 40 + Math.sin(a) * r);
  }
  g.fill();
  return tex(c, false);
}

export function poolTexture() {
  const [c, g] = canvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,.4)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return tex(c, false);
}

export type Layer = 'solid' | 'fine' | 'leaf' | 'flat' | 'glass' | 'steel' | 'glow' | 'sign' | 'mark' | 'pool' | 'water';
export const LAYERS: Layer[] = ['solid', 'fine', 'leaf', 'flat', 'glass', 'steel', 'glow', 'sign', 'mark', 'pool', 'water'];

export class Mats {
  readonly solid = detail(new THREE.MeshLambertMaterial({ vertexColors: true }));
  /** Small things that only matter up close; same surface, own mesh. */
  readonly fine = this.solid;
  readonly leaf = leafy(new THREE.MeshLambertMaterial({ vertexColors: true, map: leafTexture(), alphaTest: 0.42, side: THREE.DoubleSide }));
  /** Paint, chrome and rubber for vehicles. */
  readonly gloss = glossy();
  readonly flat: THREE.MeshLambertMaterial;
  readonly glass: THREE.MeshLambertMaterial;
  readonly steel: THREE.MeshLambertMaterial;
  readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly sign: THREE.MeshLambertMaterial;
  readonly mark = detail(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  readonly pool: THREE.MeshBasicMaterial;
  readonly water = wet(new THREE.MeshLambertMaterial({ vertexColors: true }));

  constructor() {
    const win = (k: 'flat' | 'glass' | 'steel') =>
      new THREE.MeshLambertMaterial({ vertexColors: true, ...windows(k), emissive: 0xffffff, emissiveIntensity: 0 });
    this.flat = glazed(win('flat'), 0.7);
    this.glass = glazed(win('glass'), 1);
    this.steel = glazed(win('steel'), 0.8);
    const atlas = signAtlas();
    this.sign = new THREE.MeshLambertMaterial({ map: atlas, emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: 0.25 });
    this.pool = new THREE.MeshBasicMaterial({ vertexColors: true, map: poolTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  }

  /** 0 = full day, 1 = full night. */
  setNight(n: number) {
    this.flat.emissiveIntensity = n * 0.95;
    this.glass.emissiveIntensity = n * 0.85;
    this.steel.emissiveIntensity = n * 0.9;
    this.sign.emissiveIntensity = 0.22 + n * 0.75;
    this.glow.color.setScalar(0.8 + n * 0.4);
    this.pool.opacity = n * 1.15;
    this.pool.visible = n > 0.03;
    glowU.uNight.value = n;
    this.gloss.envMapIntensity = 1 - n * 0.78;
  }
}

/** One set of merged layers per city block: a handful of draw calls each. */
export class Chunk {
  readonly g = {} as Record<Layer, Geo>;
  constructor() {
    for (const l of LAYERS) this.g[l] = new Geo();
    this.g.solid.metric = this.g.fine.metric = this.g.mark.metric = true;
  }
  get solid() { return this.g.solid; }
  get fine() { return this.g.fine; }
  get leaf() { return this.g.leaf; }
  get flat() { return this.g.flat; }
  get glass() { return this.g.glass; }
  get steel() { return this.g.steel; }
  get glow() { return this.g.glow; }
  get mark() { return this.g.mark; }
  get water() { return this.g.water; }

  /** Work in a local frame across every layer at once. */
  at(x: number, y: number, z: number, rot: number, fn: () => void, scale = 1) {
    const step = (i: number) => {
      if (i === LAYERS.length) return fn();
      this.g[LAYERS[i]].at(x, y, z, rot, () => step(i + 1), scale);
    };
    step(0);
  }
  /** Drop in a Sculta model. `tint` colours its paintable parts. */
  stamp(name: string, x: number, y: number, z: number, rot: number, tint: Col = 0xffffff, layer: 'solid' | 'fine' = 'fine', scale = 1, skip = '') {
    for (const p of parts(name)) {
      if (skip.includes(p.slot)) continue;
      const c = p.rgb!, dark = (v: number) => Math.max(v, 0.022);
      const col = p.slot === 'tint' || p.slot === 'paint' ? rgb(tint) : ([dark(c[0]), dark(c[1]), dark(c[2]), 0] as const);
      this.g[layer].mesh(p, x, y, z, rot, p.slot === 'wood' ? as(SURF.wood, [c[0] * 1.5, c[1] * 1.8, c[2] * 2]) : col, scale);
    }
  }
  /** Sign facing local +z (plus rot). */
  sign(text: string, cx: number, cy: number, cz: number, w: number, h: number, rot = 0, both = false) {
    const uv = signUV.get(text);
    if (!uv) throw new Error('Unknown sign: ' + text);
    this.g.sign.at(cx, cy, cz, rot, () => {
      this.g.sign.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], 0xffffff, uv);
      if (both) this.g.sign.quad([w / 2, -h / 2, -0.02], [-w / 2, -h / 2, -0.02], [-w / 2, h / 2, -0.02], [w / 2, h / 2, -0.02], 0xffffff, uv);
    });
  }
  /** Pool of lamp light on the ground, only visible at night. */
  lightPool(x: number, z: number, r: number, col = 0xffc070, y = 0.16) {
    this.g.pool.quad([x - r, y, z + r], [x + r, y, z + r], [x + r, y, z - r], [x - r, y, z - r], col);
  }
  build(m: Mats, group: THREE.Group, shadows = true, fine = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const l of LAYERS) {
      const g = this.g[l];
      if (!g.nv) continue;
      const mesh = new THREE.Mesh(g.build(), m[l]);
      mesh.castShadow = shadows && (l === 'solid' || (l === 'fine' && fine) || l === 'leaf' || l === 'flat' || l === 'glass' || l === 'steel');
      mesh.receiveShadow = l !== 'glow' && l !== 'pool' && l !== 'sign';
      if (l === 'pool') mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      mesh.name = l;
      group.add(mesh);
      out.push(mesh);
    }
    return out;
  }
}
export const SHOP_SIGNS = ['KEDAI KOPI SIN HENG', 'RESTORAN MAMAK', 'NASI KANDAR', 'KLINIK KITA', 'GUNTING RAMBUT', 'DOBI EKSPRES', 'RUNCIT ALI', 'TOMYAM KAMPUNG', 'KEDAI BUKU', 'FARMASI', 'KEDAI BASIKAL', 'ROTI CANAI', 'TEH TARIK', 'KEDAI EMAS', 'HOTEL BAJET', 'BENGKEL MOTOR', 'KEDAI KAIN', 'BATERI & TAYAR', 'WARUNG PAK MAT', 'KOPITIAM', 'ELEKTRIK LIM', 'KEDAI KASUT', 'GAJET', 'KARAOKE'];
export const LED_SIGNS = ['JOM LEPAK!', 'BUDAK BANDAR', 'TEH TARIK KAW', 'JUALAN MURAH', 'KL TIDAK TIDUR', 'MALAYSIA BOLEH'];
