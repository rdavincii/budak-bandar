import type { Painting } from './acts/batik';

export interface Top { id: string; name: string; price: number; main: number; alt: number; style: 'plain' | 'stripes' | 'batik' | 'hoodie' | 'melayu' | 'vest'; made?: boolean }
export interface Head { id: string; name: string; price: number; col: number; style: 'none' | 'snapback' | 'songkok' | 'bucket' | 'helmet' | 'headphones' }
export interface Low { id: string; name: string; price: number; col: number; style: 'long' | 'short' | 'sarong' }
export interface Paint { id: string; name: string; price: number; col: number; alt: number }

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
export const BOARDS: Paint[] = [
  { id: 'maple', name: 'Papan Maple', price: 0, col: 0xd9a566, alt: 0xe2383f },
  { id: 'neon', name: 'Neon Bintang', price: 40, col: 0xff2e88, alt: 0x00f0c8 },
  { id: 'gemilang', name: 'Jalur Gemilang', price: 60, col: 0x1b2a8a, alt: 0xffcc00 },
  { id: 'hibiscus', name: 'Bunga Raya', price: 80, col: 0xd7263d, alt: 0xffe066 },
];
export const KARTS: Paint[] = [
  { id: 'red', name: 'Merah Asal', price: 0, col: 0xe2383f, alt: 0xffffff },
  { id: 'teksi', name: 'Teksi KL', price: 60, col: 0x1c6dd0, alt: 0xffc61a },
  { id: 'hijau', name: 'Hijau Racun', price: 80, col: 0x38c172, alt: 0x14181f },
  { id: 'emas', name: 'Emas 118', price: 150, col: 0xe6b422, alt: 0xffffff },
];
export const CATALOG = { top: TOPS, head: HEADS, low: LOWS, board: BOARDS, kart: KARTS } as const;
export type Slot = keyof typeof CATALOG;
export type Wear = Record<Slot, string>;
export const SLOT_NAMES: Record<Slot, string> = { top: 'Tops', head: 'Headwear', low: 'Bottoms', board: 'Skateboards', kart: 'Go-karts' };
export const find = <S extends Slot>(slot: S, id: string): (typeof CATALOG)[S][number] =>
  ((CATALOG[slot] as readonly { id: string }[]).find((i) => i.id === id) ?? CATALOG[slot][0]) as (typeof CATALOG)[S][number];

export interface Food { id: string; name: string; desc: string; price: number; energy: number; boost: number }
export const MENUS: Record<string, Food[]> = {
  mamak: [
    { id: 'tehtarik', name: 'Teh Tarik', desc: 'Frothy pulled tea. Speed boost for 40 s.', price: 2.5, energy: 20, boost: 40 },
    { id: 'roti', name: 'Roti Canai', desc: 'Crispy flatbread with dhal.', price: 2, energy: 30, boost: 0 },
    { id: 'maggi', name: 'Maggi Goreng', desc: 'The midnight classic, telur mata on top.', price: 7, energy: 60, boost: 0 },
    { id: 'milo', name: 'Milo Dinosaur', desc: 'Iced Milo buried in more Milo. Boost for 60 s.', price: 5.5, energy: 35, boost: 60 },
  ],
  nasilemak: [
    { id: 'bungkus', name: 'Nasi Lemak Bungkus', desc: 'Coconut rice, sambal, egg, in banana leaf.', price: 3, energy: 45, boost: 0 },
    { id: 'ayam', name: 'Nasi Lemak Ayam', desc: 'With ayam goreng berempah. Fills you right up.', price: 9, energy: 100, boost: 20 },
    { id: 'kopi', name: 'Kopi O Ais', desc: 'Black, sweet, cold. Boost for 45 s.', price: 2.5, energy: 15, boost: 45 },
  ],
  alor: [
    { id: 'satay', name: 'Satay 10 cucuk', desc: 'Peanut sauce, ketupat, smoke in your eyes.', price: 10, energy: 70, boost: 0 },
    { id: 'kepak', name: 'Kepak Ayam Bakar', desc: 'Grilled chicken wings with chilli dip.', price: 8, energy: 55, boost: 0 },
    { id: 'kelapa', name: 'Air Kelapa', desc: 'Whole young coconut. Boost for 45 s.', price: 6, energy: 30, boost: 45 },
  ],
  petaling: [
    { id: 'mata', name: 'Air Mata Kucing', desc: 'Iced longan and monk fruit. Boost for 50 s.', price: 3, energy: 25, boost: 50 },
    { id: 'apam', name: 'Apam Balik', desc: 'Peanut pancake, crispy edges.', price: 3, energy: 35, boost: 0 },
    { id: 'hokkien', name: 'Hokkien Mee KL', desc: 'Dark noodles off a charcoal wok.', price: 11, energy: 85, boost: 0 },
  ],
  cendol: [
    { id: 'cendol', name: 'Cendol Pulut', desc: 'Shaved ice, gula Melaka, santan. Boost for 45 s.', price: 4, energy: 35, boost: 45 },
    { id: 'rojak', name: 'Rojak Buah', desc: 'Fruit in sticky prawn sauce.', price: 5, energy: 40, boost: 0 },
    { id: 'keropok', name: 'Keropok Lekor', desc: 'Fried fish crackers from the east coast.', price: 3, energy: 30, boost: 0 },
  ],
  park: [
    { id: 'air', name: 'Air Mineral', desc: 'Plain and cold.', price: 1.5, energy: 25, boost: 0 },
    { id: 'aiskrim', name: 'Aiskrim Potong', desc: 'Red bean ice cream bar. Boost for 30 s.', price: 2, energy: 20, boost: 30 },
    { id: 'pisang', name: 'Pisang Goreng', desc: 'Fried bananas, still hot.', price: 3, energy: 40, boost: 0 },
  ],
};
