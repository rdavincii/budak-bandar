import type { SaveData } from '../core/save';
import { find } from './items';
import { clamp } from '../core/util';

/** What he trains by doing: each runs from 0 to 100. */
export type Skill = 'run' | 'ride' | 'skate';
export const SKILLS: Record<Skill, { name: string; icon: string; what: string }> = {
  run: { name: 'Larian', icon: 'run', what: 'Faster sprint, longer stamina' },
  ride: { name: 'Kayuhan', icon: 'bike', what: 'Faster on a bicycle' },
  skate: { name: 'Papan', icon: 'skate', what: 'More trick points, longer boost' },
};

/** XP needed to leave a level. Level 15 takes about a week of short sessions. */
export const need = (lv: number) => 55 + 32 * (lv - 1);
export function level(xp: number): { lv: number; into: number; of: number } {
  let lv = 1;
  while (xp >= need(lv)) xp -= need(lv++);
  return { lv, into: Math.floor(xp), of: need(lv) };
}
export const lvOf = (s: SaveData) => level(s.xp).lv;

const TITLES: [number, string][] = [[1, 'Budak Baru'], [3, 'Budak Lepak'], [5, 'Kaki Jalan'], [7, 'Budak KL'], [9, 'Kaki Lepak'], [11, 'Otai Muda'], [13, 'Otai KL'], [15, 'Budak Bandar Sejati'], [20, 'Legenda KL']];
export const titleOf = (lv: number) => TITLES.filter((t) => lv >= t[0]).at(-1)![1];

/** What opens up at each level. The keys are checked with `has`. */
export const UNLOCKS: { lv: number; key: string; name: string; icon: string }[] = [
  { lv: 1, key: 'promoter', name: 'Promoter job', icon: 'chat' },
  { lv: 2, key: 'barista', name: 'Barista job', icon: 'mug' },
  { lv: 3, key: 'varial', name: 'Varial Kickflip', icon: 'trick' },
  { lv: 3, key: 'rider', name: 'Food rider job', icon: 'scoot' },
  { lv: 4, key: 'mamak', name: 'Mamak waiter job', icon: 'plate' },
  { lv: 5, key: 'hardflip', name: 'Hardflip', icon: 'trick' },
  { lv: 5, key: 'burger', name: 'Burger stall job', icon: 'burger' },
  { lv: 6, key: 'guide', name: 'Tour guide job', icon: 'flag' },
  { lv: 7, key: 'impossible', name: 'Impossible', icon: 'trick' },
  { lv: 8, key: 'bag2', name: 'Bigger bag, 14 items', icon: 'bag' },
  { lv: 9, key: 'laser', name: 'Laser Flip', icon: 'trick' },
  { lv: 10, key: 'cab', name: 'Half-price rides', icon: 'car' },
  { lv: 12, key: 'tough', name: 'Tougher: energy lasts longer', icon: 'heart' },
  { lv: 15, key: 'tips', name: 'Double tips at every job', icon: 'wallet' },
];
export const has = (s: SaveData, key: string) => {
  const u = UNLOCKS.find((q) => q.key === key);
  return !u || lvOf(s) >= u.lv;
};
export const unlockLv = (key: string) => UNLOCKS.find((q) => q.key === key)?.lv ?? 1;
/** Pocket money for reaching a level. */
export const levelPay = (lv: number) => 5 + lv * 2;
export const bagSize = (s: SaveData) => (has(s, 'bag2') ? 14 : 8);

/** Adds XP. An exhausted boy learns half as much. Returns the levels just reached. */
export function gain(s: SaveData, n: number): number[] {
  const a = lvOf(s);
  s.xp += Math.max(0, n * (weak(s) ? 0.5 : 1));
  const b = lvOf(s);
  return Array.from({ length: b - a }, (_, i) => a + 1 + i);
}

/** Practice makes better, a little less each time. Returns true when a whole ten is crossed. */
export function train(s: SaveData, k: Skill, by: number): boolean {
  const v = s.fit[k], n = Math.min(100, v + by * (1 - v / 112));
  s.fit[k] = n;
  return Math.floor(n / 10) > Math.floor(v / 10);
}
/** Metres of effort to skill points. */
export const TRAIN = { run: 0.0125, ride: 0.0052, skate: 0.0046 };

/* ---------------------------------------------------------------- What the numbers do on the street */
export const weak = (s: SaveData) => s.health <= 0;
const shoe = (s: SaveData) => find('shoe', s.wear.shoe);
/** Metres a second flat out on foot. */
export const sprint = (s: SaveData) => (7.8 + 2.6 * (s.fit.run / 100)) * (1 + shoe(s).fast);
/** Size of the stamina tank, and how gently it empties. */
export const stamina = (s: SaveData) => 100 + s.fit.run * 0.9 + lvOf(s) * 2;
export const thrift = (s: SaveData) => 1 - shoe(s).save;
export const pedal = (s: SaveData, bike: string) => (1 + 0.2 * (s.fit.ride / 100)) * (1 + find('bike', bike).fast);
/** Trick points and boost tank. */
export const flair = (s: SaveData) => (1 + 0.4 * (s.fit.skate / 100)) * (1 + find('board', s.wear.board).pop);
export const tank = (s: SaveData) => 2.4 + 1.6 * (s.fit.skate / 100);

export const heal = (s: SaveData, n: number) => (s.health = clamp(s.health + n, 0, 100));
export const feed = (s: SaveData, n: number) => (s.energy = clamp(s.energy + n, 0, 100));
/** Pace as runners say it. City distances are squeezed, so it is stretched back to something human. */
export const pace = (v: number) => {
  if (v < 1) return '--:--';
  const sec = Math.round(1000 / (v * 0.52));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};
