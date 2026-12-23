import type { Painting } from '../play/acts/batik';
import { noDay, type Day } from '../play/daily';
import type { Skill } from '../play/growth';
import type { ClubId, Slot, Wear } from '../play/items';

export interface SaveData {
  rm: number;
  energy: number;
  coins: number[];
  photos: Record<string, string>;
  owned: string[];
  wear: Wear;
  /** 1 bronze, 2 silver, 3 gold. */
  medals: Record<string, number>;
  best: Record<string, number>;
  done: string[];
  quality: 'auto' | 'low' | 'medium' | 'high';
  music: boolean;
  sfx: boolean;
  look: number;
  seenHelp: boolean;
  /** Missions whose opening line has been shown. */
  told: string[];
  day: Day;
  /** The player's own batik. */
  batik: Painting | null;
  /** Total experience; the level is worked out from it. */
  xp: number;
  /** Long-term health, 0 to 100. Energy is today's lunch, this is how he has been living. */
  health: number;
  fit: Record<Skill, number>;
  /** How many of each thing he carries. */
  bag: Record<string, number>;
  clubs: Partial<Record<ClubId, Member>>;
  /** Part-time work: shifts done and the best takings of one shift. */
  work: Record<string, { n: number; best: number }>;
  /** Festive gifts already picked up, by festival and year. */
  gifts: { key: string; got: number[]; host: string };
  /** Metres covered on foot, on a bicycle and on a board. */
  far: Record<Skill, number>;
}
/** Club life: points from sessions, which sessions are won, and the award. */
export interface Member { pts: number; won: Record<string, number>; award: boolean }
const KEY = 'budak-bandar-v1';
export const fresh = (): SaveData => ({
  rm: 20, energy: 100, coins: [], photos: {},
  owned: ['top:tee', 'head:none', 'low:jeans', 'shoe:kasut', 'board:maple', 'bike:sewa', 'kart:red'],
  wear: { top: 'tee', head: 'none', low: 'jeans', shoe: 'kasut', board: 'maple', bike: 'sewa', kart: 'red' },
  medals: {}, best: {}, done: [], quality: 'auto', music: true, sfx: true, look: 1, seenHelp: false, told: [], day: noDay(), batik: null,
  xp: 0, health: 100, fit: { run: 0, ride: 0, skate: 0 }, bag: {}, clubs: {}, work: {}, gifts: { key: '', got: [], host: '' }, far: { run: 0, ride: 0, skate: 0 },
});
/** Players from before levels existed start with credit for what they had already done. */
const credit = (s: SaveData) => s.done.length * 30 + Object.values(s.medals).reduce((a, m) => a + [0, 20, 45, 80][m], 0) + Object.keys(s.photos).length * 15;
export function load(): SaveData {
  const d = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<SaveData>;
      const v: SaveData = { ...d, ...s, wear: { ...d.wear, ...s.wear }, day: { ...d.day, ...s.day }, fit: { ...d.fit, ...s.fit }, far: { ...d.far, ...s.far }, gifts: { ...d.gifts, ...s.gifts } };
      for (const id of d.owned) if (!v.owned.includes(id)) v.owned.push(id);
      if (s.xp === undefined) v.xp = credit(v);
      return v;
    }
  } catch {
    /* Private mode or damaged data: start fresh. */
  }
  return d;
}
let warned = false;
export function store(s: SaveData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    if (!warned) console.warn('Progress could not be saved on this device.');
    warned = true;
    return false;
  }
}
export const wipe = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
};
export const owns = (s: SaveData, slot: Slot, id: string) => s.owned.includes(`${slot}:${id}`);
