import type { SaveData } from '../core/save';
import { Rng } from '../core/util';

/** Three small tasks a day and a login bonus that grows over a week. */
export type JobId = 'move' | 'eat' | 'chat' | 'photo' | 'trick' | 'race' | 'lap' | 'jam' | 'rail' | 'air' | 'batik' | 'busk' | 'tawar' | 'raga' | 'tarik' | 'perahu' | 'terjun' | 'botani' | 'tangga' | 'roket' | 'akuarium' | 'muzium' | 'pasar' | 'damak' | 'kerja' | 'kelab' | 'naik' | 'sprint';
export interface Job { id: JobId; title: string; n: number; rm: number; unit?: string }
const POOL: Job[] = [
  { id: 'move', title: 'Walk, skate or cycle 1.5 km', n: 1500, rm: 8, unit: ' m' },
  { id: 'eat', title: 'Order two things to eat or drink', n: 2, rm: 6 },
  { id: 'chat', title: 'Say hi to four people', n: 4, rm: 5 },
  { id: 'photo', title: 'Photograph three landmarks', n: 3, rm: 8 },
  { id: 'trick', title: 'Bank 3,000 trick points', n: 3000, rm: 8 },
  { id: 'race', title: 'Finish a go-kart race', n: 1, rm: 10 },
  { id: 'lap', title: 'Finish a Car Free Morning lap', n: 1, rm: 10 },
  { id: 'jam', title: 'Skate one full jam', n: 1, rm: 8 },
  { id: 'rail', title: 'Ride the rail twice', n: 2, rm: 6 },
  { id: 'air', title: 'Land ten flip tricks', n: 10, rm: 7 },
  { id: 'batik', title: 'Finish a batik cloth', n: 1, rm: 8 },
  { id: 'busk', title: 'Busk two songs', n: 2, rm: 8 },
  { id: 'tawar', title: 'Haggle for three gifts', n: 3, rm: 7 },
  { id: 'raga', title: 'Keep the raga up 20 times', n: 20, rm: 8 },
  { id: 'tarik', title: 'Pull five glasses of teh tarik', n: 5, rm: 7 },
  { id: 'perahu', title: 'Fish out 14 bottles', n: 14, rm: 8 },
  { id: 'terjun', title: 'Jump off Menara KL', n: 1, rm: 10 },
  { id: 'kerja', title: 'Work a part-time shift', n: 1, rm: 8 },
  { id: 'sprint', title: 'Run 800 metres', n: 800, rm: 8, unit: ' m' },
  { id: 'kelab', title: 'Finish a club session', n: 1, rm: 9 },
  { id: 'naik', title: 'Order a ride', n: 1, rm: 5 },
  { id: 'tangga', title: 'Climb Batu Caves', n: 1, rm: 9 },
  { id: 'roket', title: 'Launch three water rockets', n: 3, rm: 7 },
  { id: 'akuarium', title: 'Spot ten sea animals', n: 10, rm: 7 },
  { id: 'muzium', title: 'Answer five museum questions', n: 5, rm: 7 },
  { id: 'botani', title: 'Finish a plant hunt', n: 1, rm: 8 },
  { id: 'pasar', title: 'Finish a market shopping list', n: 1, rm: 7 },
  { id: 'damak', title: 'Score 12 at balloon darts', n: 12, rm: 7 },
];
export const BONUS = [5, 5, 8, 8, 10, 10, 25];
export interface Day { key: string; jobs: JobId[]; n: Partial<Record<JobId, number>>; paid: JobId[]; streak: number }
export const noDay = (): Day => ({ key: '', jobs: [], n: {}, paid: [], streak: 0 });
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const jobsOf = (s: SaveData) => s.day.jobs.map((id) => POOL.find((j) => j.id === id)!).filter(Boolean);

/** Starts a new day when the date has changed. Returns the login bonus, or 0 if today is already open. */
export function openDay(s: SaveData, now = new Date()): number {
  const key = dayKey(now);
  if (s.day.key === key) return 0;
  const before = new Date(now);
  before.setDate(before.getDate() - 1);
  const streak = s.day.key === dayKey(before) ? (s.day.streak % 7) + 1 : 1, r = new Rng(Number(key.replaceAll('-', ''))), left = POOL.filter((j) => j.id !== 'kelab' || Object.keys(s.clubs).length), jobs: JobId[] = [];
  while (jobs.length < 3) jobs.push(left.splice(r.int(0, left.length - 1), 1)[0].id);
  s.day = { key, jobs, n: {}, paid: [], streak };
  return BONUS[streak - 1];
}
/** Counts progress. Returns the job when this step finishes it. */
export function bump(s: SaveData, id: JobId, by = 1): Job | null {
  const d = s.day;
  if (!d.jobs.includes(id) || d.paid.includes(id)) return null;
  const j = POOL.find((q) => q.id === id)!;
  d.n[id] = Math.min(j.n, (d.n[id] ?? 0) + by);
  if (d.n[id]! < j.n) return null;
  d.paid.push(id);
  return j;
}
