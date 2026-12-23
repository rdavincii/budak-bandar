/**
 * Condensed central KL. Landmarks keep their real compass relationships at roughly
 * 1:4 of real distance. +x is east, +z is south, units are metres.
 */
export const XS = [-420, -300, -180, -60, 60, 180, 300, 420];
export const ZS = [-360, -240, -120, 0, 120, 240, 360];
export const HALF = 7; // half road width
export const INSET = 11; // road centre to building line (road + pavement)
export const KERB = 0.12;
export const BOUND_X = 430;
export const BOUND_Z = 370;

export const V_NAMES = ['Jalan Kuching', 'Jalan Raja Laut', 'Jalan Tuanku Abdul Rahman', 'Jalan Dang Wangi', 'Jalan Sultan Ismail', 'Jalan Bukit Bintang', 'Jalan Tun Razak', 'Jalan Cochrane'];
export const H_NAMES = ['Jalan Raja Muda', 'Jalan Raja Abdullah', 'Jalan Ampang', 'Jalan Raja Chulan', 'Jalan Pudu', 'Jalan Imbi', 'Jalan Loke Yew'];

export type Kind =
  | 'klcc' | 'saloma' | 'kampung' | 'skate' | 'kltower' | 'dataran' | 'jamek' | 'alor' | 'pavilion' | 'pasarseni'
  | 'petaling' | 'm118' | 'bts' | 'trx' | 'stadium' | 'tasik' | 'kart' | 'shops' | 'office' | 'condo';

export interface Block {
  id: number;
  kind: Kind;
  name: string;
  c: number;
  r: number;
  w: number;
  h: number;
  /** Road centre lines around the block. */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  cx: number;
  cz: number;
}

const DEF: [Kind, string, number, number, number?, number?][] = [
  ['condo', 'Segambut', 0, 0], ['shops', 'Chow Kit', 1, 0], ['kampung', 'Kampung Baru', 2, 0], ['saloma', 'Saloma Link', 3, 0], ['klcc', 'KLCC', 4, 0, 2, 2], ['condo', 'Ampang Hilir', 6, 0],
  ['shops', 'Jalan Ipoh', 0, 1], ['office', 'Jalan Raja Laut', 1, 1], ['office', 'Dang Wangi', 2, 1], ['skate', 'Taman Skate Bandar', 3, 1], ['condo', 'Embassy Row', 6, 1],
  ['shops', 'Little India', 0, 2], ['shops', 'Jalan Masjid India', 1, 2], ['kltower', 'Bukit Nanas', 2, 2], ['office', 'Raja Chulan', 3, 2], ['office', 'P. Ramlee', 4, 2], ['office', 'Conlay', 5, 2], ['condo', 'U-Thant', 6, 2],
  ['dataran', 'Dataran Merdeka', 0, 3], ['jamek', 'Masjid Jamek', 1, 3], ['shops', 'Lebuh Ampang', 2, 3], ['alor', 'Jalan Alor', 3, 3], ['pavilion', 'Bukit Bintang', 4, 3], ['shops', 'Changkat', 5, 3], ['condo', 'Kampung Pandan', 6, 3],
  ['pasarseni', 'Pasar Seni', 0, 4], ['petaling', 'Petaling Street', 1, 4], ['m118', 'Merdeka 118', 2, 4], ['shops', 'Pudu', 3, 4], ['bts', 'Imbi', 4, 4], ['trx', 'Tun Razak Exchange', 5, 4, 2, 1],
  ['tasik', 'Taman Tasik Perdana', 0, 5], ['stadium', 'Stadium Merdeka', 1, 5], ['shops', 'Kampung Attap', 2, 5], ['condo', 'Loke Yew', 3, 5], ['office', 'Chan Sow Lin', 4, 5], ['kart', 'Litar Go-Kart KL', 5, 5, 2, 1],
];

const cell: number[][] = Array.from({ length: 7 }, () => Array(6).fill(-1));
export const BLOCKS: Block[] = DEF.map(([kind, name, c, r, w = 1, h = 1], id) => {
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cell[c + i][r + j] = id;
  const x0 = XS[c], x1 = XS[c + w], z0 = ZS[r], z1 = ZS[r + h];
  return { id, kind, name, c, r, w, h, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
});

/** Road along XS[i] between ZS[j] and ZS[j+1]. Missing where a big site swallowed it. */
export const roadV = (i: number, j: number) =>
  j >= 0 && j < 6 && i >= 0 && i < 8 && (i === 0 || i === 7 || cell[i - 1][j] !== cell[i][j]);
/** Road along ZS[j] between XS[i] and XS[i+1]. */
export const roadH = (i: number, j: number) =>
  i >= 0 && i < 7 && j >= 0 && j < 7 && (j === 0 || j === 6 || cell[i][j - 1] !== cell[i][j]);

export function blockAt(x: number, z: number): Block | null {
  const c = Math.floor((x + 420) / 120), r = Math.floor((z + 360) / 120);
  if (c < 0 || c > 6 || r < 0 || r > 5) return null;
  return BLOCKS[cell[c][r]];
}
export function baseGround(x: number, z: number): number {
  const b = blockAt(x, z);
  return b && x > b.x0 + HALF && x < b.x1 - HALF && z > b.z0 + HALF && z < b.z1 - HALF ? KERB : 0;
}
export function placeName(x: number, z: number): string {
  const b = blockAt(x, z);
  if (b && x > b.x0 + HALF && x < b.x1 - HALF && z > b.z0 + HALF && z < b.z1 - HALF) return b.name;
  let best = 'Kuala Lumpur', d = 1e9;
  XS.forEach((v, i) => {
    if (Math.abs(x - v) < d) (d = Math.abs(x - v)), (best = V_NAMES[i]);
  });
  ZS.forEach((v, i) => {
    if (Math.abs(z - v) < d) (d = Math.abs(z - v)), (best = H_NAMES[i]);
  });
  return best;
}

/** Elevated city rail loop (corner points) and its stops. */
export const RAIL: [number, number][] = [[-180, -240], [60, -240], [60, 0], [180, 0], [180, 240], [-180, 240]];
export interface Station {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Pavement entrance. */
  ex: number;
  ez: number;
}
export const STATIONS: Station[] = [
  { id: 'klcc', name: 'KLCC', x: 60, z: -180, ex: 69.4, ez: -180 },
  { id: 'nanas', name: 'Bukit Nanas', x: -180, z: -60, ex: -170.6, ez: -60 },
  { id: 'kampung', name: 'Kampung Baru', x: -120, z: -240, ex: -120, ez: -249.4 },
  { id: 'jamek', name: 'Masjid Jamek', x: -180, z: 60, ex: -189.4, ez: 60 },
  { id: 'merdeka', name: 'Merdeka', x: -120, z: 240, ex: -120, ez: 230.6 },
  { id: 'trx', name: 'TRX', x: 180, z: 180, ex: 189.4, ez: 180 },
  { id: 'bintang', name: 'Bukit Bintang', x: 180, z: 60, ex: 170.6, ez: 60 },
];

export interface Landmark {
  id: string;
  name: string;
  /** Map label. */
  short: string;
  fact: string;
  /** Any of these points in frame counts. */
  focus: [number, number, number][];
  max: number;
}
export const LANDMARKS: Landmark[] = [
  { id: 'klcc', name: 'Menara Berkembar KLCC', short: 'KLCC', fact: 'The twin towers were the tallest buildings in the world from 1998 to 2004.', focus: [[116, 85, -245], [116, 52, -245]], max: 340 },
  { id: 'saloma', name: 'Saloma Link', short: 'Saloma Link', fact: 'The footbridge joining Kampung Baru and KLCC is shaped like a sirih junjung.', focus: [[0, 9, -300], [-22, 8, -300], [22, 8, -300]], max: 130 },
  { id: 'kltower', name: 'Menara KL', short: 'Menara KL', fact: 'It stands on Bukit Nanas, a rainforest reserve in the middle of the city.', focus: [[-120, 108, -60], [-120, 70, -60]], max: 320 },
  { id: 'm118', name: 'Merdeka 118', short: 'Merdeka 118', fact: 'At 678.9 metres it is the second tallest building in the world.', focus: [[-120, 120, 180], [-120, 70, 180]], max: 420 },
  { id: 'trx', name: 'The Exchange TRX', short: 'TRX', fact: 'The Exchange 106 tower rises over a rooftop park you can walk on.', focus: [[368, 100, 172], [368, 60, 172]], max: 360 },
  { id: 'bintang', name: 'Bukit Bintang', short: 'Bukit Bintang', fact: 'The shopping heart of KL, with the crystal fountain outside the mall.', focus: [[146, 5, 88], [120, 22, 62]], max: 100 },
  { id: 'dataran', name: 'Dataran Merdeka', short: 'Dataran Merdeka', fact: 'The Malayan flag was raised here at midnight on 31 August 1957.', focus: [[-322, 18, 60], [-388, 36, 98]], max: 150 },
  { id: 'jamek', name: 'Masjid Jamek', short: 'Masjid Jamek', fact: 'Built in 1909 where the Klang and Gombak rivers meet.', focus: [[-232, 12, 48]], max: 120 },
  { id: 'petaling', name: 'Petaling Street', short: 'Petaling Street', fact: "KL's Chinatown, famous for its covered market street.", focus: [[-240, 8, 132], [-240, 8, 228], [-240, 7, 180]], max: 85 },
  { id: 'pasarseni', name: 'Pasar Seni', short: 'Pasar Seni', fact: 'Central Market began as a wet market in 1888 and now sells arts and crafts.', focus: [[-360, 9, 180], [-360, 9, 206]], max: 120 },
  { id: 'alor', name: 'Jalan Alor', short: 'Jalan Alor', fact: "KL's best known street-food strip comes alive after dark.", focus: [[-46, 7, 60], [46, 7, 60], [0, 5, 60]], max: 85 },
  { id: 'bts', name: 'Berjaya Times Square', short: 'Times Square', fact: 'This twin-tower mall has a roller coaster inside.', focus: [[120, 50, 180], [120, 18, 180]], max: 240 },
];

export type SpotKind = 'food' | 'shop' | 'skate' | 'kart' | 'carfree' | 'rail' | 'bike' | 'scoot' | 'batik' | 'busk' | 'tawar' | 'raga' | 'terjun' | 'perahu' | 'tarik';
export interface Spot {
  id: string;
  kind: SpotKind;
  name: string;
  x: number;
  z: number;
  /** Which way the stand behind it faces. */
  a?: number;
}
export const SPOTS: Spot[] = [
  { id: 'skate', kind: 'skate', name: 'Taman Skate Bandar', x: 40, z: -139 },
  { id: 'kart', kind: 'kart', name: 'Litar Go-Kart KL', x: 300, z: 249 },
  { id: 'carfree', kind: 'carfree', name: 'KL Car Free Morning', x: -8, z: -110.6 },
  { id: 'batik', kind: 'batik', name: 'Studio Batik Pasar Seni', x: -384, z: 212.8 },
  { id: 'busk', kind: 'busk', name: 'Busking Kasturi Walk', x: -317, z: 153 },
  { id: 'tawar', kind: 'tawar', name: 'Tawar-menawar Kraf', x: -316.6, z: 188 },
  { id: 'raga', kind: 'raga', name: 'Gelanggang Sepak Raga', x: -155, z: -254.6 },
  { id: 'terjun', kind: 'terjun', name: 'KL Tower Jump', x: -113, z: -10.4 },
  { id: 'perahu', kind: 'perahu', name: 'Perahu Angsa Tasik Perdana', x: -366, z: 280.4 },
  { id: 'tarik', kind: 'tarik', name: 'Pertandingan Teh Tarik', x: 85, z: 102 },
  { id: 'mamak', kind: 'food', name: 'Mamak Bukit Bintang', x: 100, z: 101 },
  { id: 'nasilemak', kind: 'food', name: 'Nasi Lemak Kampung Baru', x: -132, z: -258 },
  { id: 'alor', kind: 'food', name: 'Gerai Jalan Alor', x: 6, z: 63.5 },
  { id: 'petaling', kind: 'food', name: 'Air Mata Kucing', x: -236.5, z: 178 },
  { id: 'cendol', kind: 'food', name: 'Cendol Pasar Seni', x: -340, z: 219 },
  { id: 'park', kind: 'food', name: 'Kiosk Taman KLCC', x: 236, z: -196 },
  { id: 'bundle', kind: 'shop', name: 'Kedai Bundle Petaling', x: -243.5, z: 204 },
  { id: 'bundle2', kind: 'shop', name: 'Kedai Bundle Changkat', x: 214, z: 9 },
  { id: 'bike1', kind: 'bike', name: 'Sewa Basikal KLCC', x: 262, z: -150 },
  { id: 'bike2', kind: 'bike', name: 'Sewa Basikal Merdeka', x: -352, z: 100 },
  { id: 'bike3', kind: 'bike', name: 'Sewa Basikal TRX', x: 236, z: 141 },
  { id: 'scoot1', kind: 'scoot', name: 'e-Skuter KLCC', x: 229.5, z: -221.5, a: -Math.PI / 2 },
  { id: 'scoot2', kind: 'scoot', name: 'e-Skuter Bukit Bintang', x: 151, z: 75.2, a: 0 },
  { id: 'scoot3', kind: 'scoot', name: 'e-Skuter Kampung Baru', x: -145, z: -252.3, a: 0 },
  { id: 'scoot4', kind: 'scoot', name: 'e-Skuter Pasar Seni', x: -309.8, z: 164, a: -Math.PI / 2 },
  { id: 'scoot5', kind: 'scoot', name: 'e-Skuter TRX', x: 250, z: 140.6, a: 0 },
  { id: 'scoot6', kind: 'scoot', name: 'e-Skuter Tasik Perdana', x: -330, z: 250.7, a: Math.PI },
  ...STATIONS.map((s): Spot => ({ id: 'rail-' + s.id, kind: 'rail', name: 'Stesen ' + s.name, x: s.ex, z: s.ez })),
];

/** KL Car Free Morning loop, clockwise from the start arch. */
export const ROUTE: [number, number][] = [[60, -120], [60, 120], [-180, 120], [-180, -120]];
export const ROUTE_START: [number, number] = [0, -120];
export const START_POS = { x: 226, z: -226, heading: -Math.PI / 2 - 0.12 };
