import type { Painting } from './acts/batik';

export interface Top { id: string; name: string; price: number; main: number; alt: number; style: 'plain' | 'stripes' | 'batik' | 'hoodie' | 'melayu' | 'vest'; made?: boolean }
export interface Head { id: string; name: string; price: number; col: number; style: 'none' | 'snapback' | 'songkok' | 'bucket' | 'helmet' | 'headphones' }
export interface Low { id: string; name: string; price: number; col: number; style: 'long' | 'short' | 'sarong' }
/** `club` marks gear that only award winners may buy. */
export interface Paint { id: string; name: string; price: number; col: number; alt: number; club?: ClubId; about?: string }
/** `pop` is extra trick points, `fast` extra speed, `save` how much less stamina it costs. */
export interface Board extends Paint { pop: number; art?: 'petir' | 'naga' | 'wau' }
export interface Bike extends Paint { fast: number; race?: boolean }
export interface Shoe extends Paint { sole: number; mark: number; fast: number; save: number; style: 'street' | 'ombak' | 'sayap' | 'petir' }
export type ClubId = 'lari' | 'kayuh' | 'papan';

export const TOPS: Top[] = [
  { id: 'tee', name: 'Baju T Kuning', price: 0, main: 0xffc61a, alt: 0xffffff, style: 'plain' },
  { id: 'hoodie', name: 'Hoodie Hitam', price: 25, main: 0x2b3038, alt: 0xffc61a, style: 'hoodie' },
  { id: 'harimau', name: 'Jersi Harimau', price: 40, main: 0xffc61a, alt: 0x16181c, style: 'stripes' },
  { id: 'batik', name: 'Kemeja Batik', price: 60, main: 0x1d6f8a, alt: 0xf2a65a, style: 'batik' },
  { id: 'melayu', name: 'Baju Melayu Teluk Belanga', price: 90, main: 0x0b7a4b, alt: 0xe9c46a, style: 'melayu' },
  { id: 'rider', name: 'Vest Rider', price: 35, main: 0xe2383f, alt: 0xe8ecef, style: 'vest' },
  { id: 'sekolah', name: 'Baju Sekolah', price: 20, main: 0xf7f9fb, alt: 0x1f4e9c, style: 'plain' },
  { id: 'lukis', name: 'Batik Lukisan Saya', price: 0, main: 0x7048e8, alt: 0xf7f0df, style: 'batik', made: true },
];
/** The cloth the player painted at Pasar Seni, worn as the last top on the rack. */
export const mine: { cloth: Painting | null } = { cloth: null };
export const HEADS: Head[] = [
  { id: 'none', name: 'Tiada', price: 0, col: 0, style: 'none' },
  { id: 'snapback', name: 'Snapback Merah', price: 15, col: 0xe2383f, style: 'snapback' },
  { id: 'bucket', name: 'Topi Bucket', price: 25, col: 0x7fae6e, style: 'bucket' },
  { id: 'songkok', name: 'Songkok', price: 30, col: 0x14161a, style: 'songkok' },
  { id: 'phones', name: 'Headphone', price: 45, col: 0x1c6dd0, style: 'headphones' },
  { id: 'helmet', name: 'Helmet Skate', price: 35, col: 0xf4f6f7, style: 'helmet' },
];
export const LOWS: Low[] = [
  { id: 'jeans', name: 'Jeans', price: 0, col: 0x2f4a73, style: 'long' },
  { id: 'shorts', name: 'Seluar Pendek', price: 15, col: 0x3a3f47, style: 'short' },
  { id: 'cargo', name: 'Cargo Khaki', price: 25, col: 0xa58a5f, style: 'long' },
  { id: 'pelikat', name: 'Kain Pelikat', price: 35, col: 0x7a3b52, style: 'sarong' },
];
export const BOARDS: Board[] = [
  { id: 'maple', name: 'Papan Maple', price: 0, col: 0xd9a566, alt: 0xe2383f, pop: 0 },
  { id: 'neon', name: 'Neon Bintang', price: 40, col: 0xff2e88, alt: 0x00f0c8, pop: 0.02 },
  { id: 'gemilang', name: 'Jalur Gemilang', price: 60, col: 0x1b2a8a, alt: 0xffcc00, pop: 0.03 },
  { id: 'hibiscus', name: 'Bunga Raya', price: 80, col: 0xd7263d, alt: 0xffe066, pop: 0.04 },
  { id: 'petir', name: 'Petir Pro 8.2', price: 90, col: 0x15181f, alt: 0xf4e04a, pop: 0.1, club: 'papan', about: '+10% trick points' },
  { id: 'naga', name: 'Naga Bandar', price: 140, col: 0x0c6b58, alt: 0xff5a36, pop: 0.16, club: 'papan', about: '+16% trick points' },
  { id: 'wau', name: 'Wau Terbang', price: 200, col: 0x4a1f8f, alt: 0xffb81f, pop: 0.24, club: 'papan', about: '+24% trick points' },
];
/** Yours to call up from the bag. The hire bike is what you get at the stands until then. */
export const BIKES: Bike[] = [
  { id: 'sewa', name: 'Basikal Sewa', price: 0, col: 0x18b8a6, alt: 0x2b3035, fast: 0 },
  { id: 'kota', name: 'Kota Klasik', price: 70, col: 0xb8452e, alt: 0x7a4a26, fast: 0.03 },
  { id: 'angin', name: 'Angin Karbon', price: 120, col: 0x1b1e25, alt: 0x27d3c3, fast: 0.08, race: true, club: 'kayuh', about: '+8% speed' },
  { id: 'helang', name: 'Helang R2', price: 180, col: 0xf2f4f5, alt: 0xe2383f, fast: 0.12, race: true, club: 'kayuh', about: '+12% speed' },
  { id: 'kilatk', name: 'Kilat Aero', price: 260, col: 0x5a2bd6, alt: 0xf4e04a, fast: 0.17, race: true, club: 'kayuh', about: '+17% speed' },
];
/** Invented shoes: the race pairs belong to award-winning runners. */
export const SHOES: Shoe[] = [
  { id: 'kasut', name: 'Kasut Merah', price: 0, col: 0xe2383f, alt: 0xf7f5ef, sole: 0xf7f5ef, mark: 0xf7f5ef, fast: 0, save: 0, style: 'street' },
  { id: 'putih', name: 'Kasut Sekolah', price: 12, col: 0xf6f7f8, alt: 0xe7e9ea, sole: 0xe9e7e0, mark: 0xdfe3e6, fast: 0, save: 0.02, style: 'street' },
  { id: 'jogging', name: 'Jogging Pagi', price: 35, col: 0x2a77c9, alt: 0xffc61a, sole: 0xf2f2ee, mark: 0xffc61a, fast: 0.02, save: 0.04, style: 'street' },
  { id: 'zero', name: 'Ombak Zero', price: 120, col: 0xf3f0e6, alt: 0x16a4a0, sole: 0xfdfdfb, mark: 0x0f7f86, fast: 0.04, save: 0.12, style: 'ombak', club: 'lari', about: 'Light as nothing. +4% pace, 12% less stamina' },
  { id: 'alfa', name: 'Terbang Alfa', price: 190, col: 0xff6f91, alt: 0xffc15e, sole: 0xfff3df, mark: 0x5b2a86, fast: 0.07, save: 0.14, style: 'sayap', club: 'lari', about: 'Thick and springy. +7% pace, 14% less stamina' },
  { id: 'jet', name: 'Kilat Jet', price: 260, col: 0xc7f02e, alt: 0x14181f, sole: 0xf4fbe0, mark: 0x14181f, fast: 0.11, save: 0.1, style: 'petir', club: 'lari', about: 'For race day. +11% pace, 10% less stamina' },
];
export const KARTS: Paint[] = [
  { id: 'red', name: 'Merah Asal', price: 0, col: 0xe2383f, alt: 0xffffff },
  { id: 'teksi', name: 'Teksi KL', price: 60, col: 0x1c6dd0, alt: 0xffc61a },
  { id: 'hijau', name: 'Hijau Racun', price: 80, col: 0x38c172, alt: 0x14181f },
  { id: 'emas', name: 'Emas 118', price: 150, col: 0xe6b422, alt: 0xffffff },
];
export const CATALOG = { top: TOPS, head: HEADS, low: LOWS, shoe: SHOES, board: BOARDS, bike: BIKES, kart: KARTS } as const;
export type Slot = keyof typeof CATALOG;
export type Wear = Record<Slot, string>;
export const SLOT_NAMES: Record<Slot, string> = { top: 'Tops', head: 'Headwear', low: 'Bottoms', shoe: 'Shoes', board: 'Boards', bike: 'Bikes', kart: 'Karts' };
export const find = <S extends Slot>(slot: S, id: string): (typeof CATALOG)[S][number] =>
  ((CATALOG[slot] as readonly { id: string }[]).find((i) => i.id === id) ?? CATALOG[slot][0]) as (typeof CATALOG)[S][number];

/** `hp` is what it does for his health over time: soup and fruit beat anything deep fried. */
export interface Food { id: string; name: string; desc: string; price: number; energy: number; boost: number; hp?: number }
export const MENUS: Record<string, Food[]> = {
  mamak: [
    { id: 'tehtarik', name: 'Teh Tarik', desc: 'Frothy pulled tea. Speed boost for 40 s.', price: 2.5, energy: 20, boost: 40, hp: 2 },
    { id: 'roti', name: 'Roti Canai', desc: 'Crispy flatbread with dhal.', price: 2, energy: 30, boost: 0, hp: 5 },
    { id: 'maggi', name: 'Mee Goreng Mamak', desc: 'The midnight classic, telur mata on top.', price: 7, energy: 60, boost: 0, hp: 4 },
    { id: 'milo', name: 'Koko Dinosaur', desc: 'Iced chocolate malt buried in more of it. Boost for 60 s.', price: 5.5, energy: 35, boost: 60, hp: 4 },
  ],
  nasilemak: [
    { id: 'bungkus', name: 'Nasi Lemak Bungkus', desc: 'Coconut rice, sambal, egg, in banana leaf.', price: 3, energy: 45, boost: 0, hp: 12 },
    { id: 'ayam', name: 'Nasi Lemak Ayam', desc: 'With ayam goreng berempah. Fills you right up.', price: 9, energy: 100, boost: 20, hp: 14 },
    { id: 'kopi', name: 'Kopi O Ais', desc: 'Black, sweet, cold. Boost for 45 s.', price: 2.5, energy: 15, boost: 45, hp: 2 },
  ],
  alor: [
    { id: 'satay', name: 'Satay 10 cucuk', desc: 'Peanut sauce, ketupat, smoke in your eyes.', price: 10, energy: 70, boost: 0, hp: 12 },
    { id: 'kepak', name: 'Kepak Ayam Bakar', desc: 'Grilled chicken wings with chilli dip.', price: 8, energy: 55, boost: 0, hp: 8 },
    { id: 'kelapa', name: 'Air Kelapa', desc: 'Whole young coconut. Boost for 45 s.', price: 6, energy: 30, boost: 45, hp: 12 },
  ],
  petaling: [
    { id: 'mata', name: 'Air Mata Kucing', desc: 'Iced longan and monk fruit. Boost for 50 s.', price: 3, energy: 25, boost: 50, hp: 10 },
    { id: 'apam', name: 'Apam Balik', desc: 'Peanut pancake, crispy edges.', price: 3, energy: 35, boost: 0, hp: 5 },
    { id: 'hokkien', name: 'Hokkien Mee KL', desc: 'Dark noodles off a charcoal wok.', price: 11, energy: 85, boost: 0, hp: 10 },
  ],
  cendol: [
    { id: 'cendol', name: 'Cendol Pulut', desc: 'Shaved ice, gula Melaka, santan. Boost for 45 s.', price: 4, energy: 35, boost: 45, hp: 5 },
    { id: 'rojak', name: 'Rojak Buah', desc: 'Fruit in sticky prawn sauce.', price: 5, energy: 40, boost: 0, hp: 12 },
    { id: 'keropok', name: 'Keropok Lekor', desc: 'Fried fish crackers from the east coast.', price: 3, energy: 30, boost: 0, hp: 4 },
  ],
  park: [
    { id: 'air', name: 'Air Mineral', desc: 'Plain and cold.', price: 1.5, energy: 25, boost: 0, hp: 6 },
    { id: 'aiskrim', name: 'Aiskrim Potong', desc: 'Red bean ice cream bar. Boost for 30 s.', price: 2, energy: 20, boost: 30, hp: 2 },
    { id: 'pisang', name: 'Pisang Goreng', desc: 'Fried bananas, still hot.', price: 3, energy: 40, boost: 0, hp: 6 },
  ],
  chowkit: [
    { id: 'tembikai', name: 'Jus Tembikai', desc: 'Watermelon, pressed while you wait. Boost for 40 s.', price: 2, energy: 25, boost: 40, hp: 12 },
    { id: 'sup', name: 'Sup Tulang', desc: 'Bone soup with bread. Good for tired legs.', price: 6, energy: 60, boost: 0, hp: 25 },
    { id: 'kuih', name: 'Kuih Campur', desc: 'Onde-onde, seri muka and karipap.', price: 1.5, energy: 25, boost: 0, hp: 4 },
    { id: 'durian', name: 'Durian Kampung', desc: 'Creamy, bitter, loud. You love it or you leave.', price: 8, energy: 75, boost: 30, hp: 8 },
  ],
  malam: [
    { id: 'burgerd', name: 'Burger Daging Special', desc: 'Wrapped in egg, dripping with sauce.', price: 4, energy: 55, boost: 0, hp: 3 },
    { id: 'takoyaki', name: 'Bebola Sotong', desc: 'Hot squid balls, eight to a boat.', price: 3, energy: 35, boost: 0, hp: 5 },
    { id: 'balang', name: 'Air Balang', desc: 'Purple, green or orange? Boost for 50 s.', price: 1.5, energy: 20, boost: 50, hp: 1 },
    { id: 'putu', name: 'Putu Bambu', desc: 'Steamed in bamboo with gula Melaka.', price: 1.5, energy: 30, boost: 0, hp: 5 },
  ],
};

/** Things that go in the bag. Food packed to go lives there too, under its own id. */
export interface Good { id: string; name: string; desc: string; price: number; icon: string; energy: number; hp: number; boost: number; stam?: boolean; keep?: boolean }
export const TOOLS: Good[] = [
  { id: 'isotonik', name: 'Air Isotonik', desc: 'Refills your stamina on the spot, even mid-run.', price: 3, icon: 'drop', energy: 20, hp: 4, boost: 0, stam: true },
  { id: 'gel', name: 'Gel Gula Melaka', desc: 'A runner\'s secret. Stamina back and 25 s of boost.', price: 5, icon: 'bolt', energy: 25, hp: 2, boost: 25, stam: true },
  { id: 'gamat', name: 'Minyak Gamat', desc: 'Rub it in. Health +35.', price: 6, icon: 'heart', energy: 0, hp: 35, boost: 0 },
  { id: 'payung', name: 'Payung Lipat', desc: 'Opens by itself when it rains. Keep one in the bag.', price: 9, icon: 'umbrella', energy: 0, hp: 0, boost: 0, keep: true },
];
const FOODS = Object.values(MENUS).flat();
export function good(id: string): Good | undefined {
  const f = FOODS.find((q) => q.id === id);
  return f ? { id, name: f.name, desc: f.desc, price: f.price, icon: f.boost ? 'mug' : 'bag', energy: f.energy, hp: f.hp ?? 5, boost: f.boost } : TOOLS.find((q) => q.id === id);
}
