import { clamp, Rng } from '../../core/util';

/** Haggling at the Kasturi Walk craft stalls: three gifts, three sellers, and a price nobody tells you. */
export const TAWAR_MARKS = [45, 70, 88] as const;
export type Way = 'senyum' | 'puji' | 'cacat' | 'jalan';
export const WAYS: { id: Way; name: string; say: string; icon: string }[] = [
  { id: 'senyum', name: 'Senyum', say: 'Smile and joke', icon: 'smile' },
  { id: 'puji', name: 'Puji kraf', say: 'Praise the craft', icon: 'star' },
  { id: 'cacat', name: 'Tunjuk cacat', say: 'Point out a flaw', icon: 'eye' },
  { id: 'jalan', name: 'Buat-buat jalan', say: 'Pretend to walk off', icon: 'walk' },
];
interface Seller {
  id: string;
  name: string;
  face: string;
  /** The hint: how they greet you tells you what works. */
  hello: string;
  /** How much each approach softens the price: 1 melts them, 0 does nothing, below 0 annoys. */
  like: Record<Way, number>;
}
const SELLERS: Seller[] = [
  { id: 'tukang', name: 'Pak Su', face: 'uncle', hello: 'I made this one with my own two hands. Took me a whole week, you know.', like: { senyum: 0.45, puji: 1, cacat: -0.6, jalan: 0.15 } },
  { id: 'lawak', name: 'Mak Cik Yah', face: 'makcik', hello: 'Aiyo, so serious your face! Come, come, laugh a bit first then we talk price.', like: { senyum: 1, puji: 0.5, cacat: 0.1, jalan: -0.3 } },
  { id: 'sibuk', name: 'Abang Man', face: 'abang', hello: 'Slow day, boss. You are only my second customer. Take, take, I give good price.', like: { senyum: 0.2, puji: 0.1, cacat: 0.5, jalan: 1 } },
  { id: 'kilang', name: 'Uncle Raju', face: 'uncle', hello: 'Last few pieces, came in a big box. This one maybe got small small scratch.', like: { senyum: 0.3, puji: -0.2, cacat: 1, jalan: 0.5 } },
  { id: 'seni', name: 'Kak Lin', face: 'kakak', hello: 'See the pattern? My late grandmother drew it. Not many people notice.', like: { senyum: 0.5, puji: 1, cacat: -0.8, jalan: 0 } },
  { id: 'tutup', name: 'Kak Sue', face: 'atlet', hello: 'I am packing up already, have to catch the train. Quick, you want or not?', like: { senyum: 0.3, puji: 0, cacat: 0.2, jalan: 1 } },
];
export const GIFTS: { id: string; name: string; ask: [number, number] }[] = [
  { id: 'wau', name: 'Wau bulan', ask: [32, 44] },
  { id: 'labu', name: 'Labu Sayong', ask: [24, 34] },
  { id: 'congkak', name: 'Congkak set', ask: [36, 48] },
  { id: 'gasing', name: 'Gasing kayu', ask: [18, 26] },
  { id: 'kompang', name: 'Kompang', ask: [30, 42] },
  { id: 'raga', name: 'Bola raga rotan', ask: [16, 24] },
];
export interface Deal {
  gift: (typeof GIFTS)[number];
  who: Seller;
  ask: number;
  /** Lowest price they would ever take. */
  floor: number;
  /** What they are asking for right now. */
  now: number;
  offer: number;
  hearts: number;
  used: Way[];
  line: string;
  paid: number | null;
  /** Shares of the possible saving, 0 to 1. */
  score: number;
  /** They have named a last price. */
  final: boolean;
}
export const start = (r: Rng): Deal[] => {
  const g = [...GIFTS], s = [...SELLERS];
  return [0, 1, 2].map(() => {
    const gift = g.splice(r.int(0, g.length - 1), 1)[0], who = s.splice(r.int(0, s.length - 1), 1)[0], ask = r.int(...gift.ask), floor = Math.round(ask * r.range(0.52, 0.64));
    return { gift, who, ask, floor, now: ask, offer: Math.round(ask * 0.6), hearts: 4, used: [], line: `${who.hello} ${gift.name}, RM ${ask}.`, paid: null, score: 0, final: false };
  });
};
const pick = (list: string[], n: number) => list[n % list.length];
function close(d: Deal, price: number) {
  d.paid = price;
  d.score = clamp((d.ask - price) / (d.ask - d.floor), 0, 1);
}
/** Name your price with an approach. Returns what happened, for the sound. */
export function bargain(d: Deal, way: Way): 'deal' | 'good' | 'meh' | 'bad' {
  if (d.paid !== null) return 'deal';
  const like = d.who.like[way], again = d.used.filter((w) => w === way).length, pull = like > 0 ? like * 0.6 ** again : like, room = d.ask - d.floor;
  d.used.push(way);
  const before = d.now;
  d.now = clamp(d.now - room * (0.06 + 0.4 * Math.max(0, pull)), d.floor, d.ask);
  if (pull < 0) d.now = Math.min(d.ask, before + room * 0.05);
  const now = Math.ceil(d.now), n = d.used.length;
  if (d.offer >= now) {
    close(d, d.offer);
    d.line = pick([`Okay lah, RM ${d.offer}. For you only!`, `Jadi! RM ${d.offer}. You drive a hard bargain.`, `RM ${d.offer}, can. Don't tell the next stall.`], n);
    return 'deal';
  }
  // A silly offer costs more patience than a close one
  const rude = d.offer < d.floor * 0.72, cost = rude || pull < 0 ? 2 : 1;
  d.hearts = Math.max(0, d.hearts - cost);
  d.now = now;
  if (!d.hearts) {
    d.final = true;
    d.line = `Enough, boy. RM ${now}, last price. Take it or leave it.`;
    return 'bad';
  }
  if (rude) d.line = pick([`RM ${d.offer}? The box alone costs more! RM ${now}.`, `Wah, you want free also can say. RM ${now}.`], n);
  else if (pull < 0) d.line = pick([`Eh, like that ah? RM ${now} then.`, `You don't like, don't buy. RM ${now}.`], n);
  else if (pull > 0.7) d.line = pick([`Hah, you know how to talk! RM ${now} lah.`, `Aiya, you got me there. RM ${now}, how?`], n);
  else if (again) d.line = `You said that already. RM ${now}.`;
  else if (pull > 0.25) d.line = pick([`Hmm, okay, RM ${now}. Nice boy.`, `Can go down a bit. RM ${now}.`], n);
  else d.line = pick([`Everybody says that. RM ${now}.`, `That one doesn't work on me. RM ${now}.`], n);
  return pull > 0.7 && !rude ? 'good' : rude || pull < 0 ? 'bad' : 'meh';
}
/** Pay what they are asking. */
export function accept(d: Deal) {
  if (d.paid === null) close(d, Math.ceil(d.now));
  d.line = `Terima kasih! RM ${d.paid}. Come again.`;
}
export const total = (list: Deal[]) => Math.round((100 * list.reduce((a, d) => a + d.score, 0)) / list.length);
