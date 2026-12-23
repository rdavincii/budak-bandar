import type { Painting } from '../play/acts/batik';
import { noDay, type Day } from '../play/daily';
import type { Slot, Wear } from '../play/items';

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
}
const KEY = 'budak-bandar-v1';
export const fresh = (): SaveData => ({
  rm: 20, energy: 100, coins: [], photos: {},
  owned: ['top:tee', 'head:none', 'low:jeans', 'board:maple', 'kart:red'],
  wear: { top: 'tee', head: 'none', low: 'jeans', board: 'maple', kart: 'red' },
  medals: {}, best: {}, done: [], quality: 'auto', music: true, sfx: true, look: 1, seenHelp: false, told: [], day: noDay(), batik: null,
});
export function load(): SaveData {
  const d = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<SaveData>;
      return { ...d, ...s, wear: { ...d.wear, ...s.wear }, day: { ...d.day, ...s.day } };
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
