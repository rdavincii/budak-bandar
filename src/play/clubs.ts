import type { Member, SaveData } from '../core/save';
import type { Skill } from './growth';
import type { ClubId } from './items';
import type { Who } from './goals';

/** One club session. Courses are road corners; the start is the first point. */
export interface Session {
  id: string;
  name: string;
  about: string;
  /** Seconds (or points for the board club) for bronze, silver and gold. */
  marks: [number, number, number];
  pts: number;
  course?: [number, number][];
  kind?: 'race' | 'line' | 'game';
  /** Skill needed before the captain lets you try it. */
  min: number;
}
export interface Club {
  id: ClubId;
  spot: string;
  name: string;
  skill: Skill;
  tint: string;
  captain: { who: Who | null; name: string; face: string };
  /** Practice needed before they take you. */
  entry: number;
  fee: number;
  award: string;
  awardLine: string;
  /** Points for the award. */
  goal: number;
  slot: 'shoe' | 'bike' | 'board';
  intro: string;
  sessions: Session[];
}
const PARK_LOOP: [number, number][] = [[180, -120], [60, -120], [60, -240], [60, -360], [300, -360], [300, -240], [300, -120], [180, -120]];
const HERITAGE: [number, number][] = [[-300, 0], [-180, 0], [-180, 120], [-300, 120], [-420, 120], [-420, 0], [-300, 0]];
export const CLUBS: Record<ClubId, Club> = {
  lari: {
    id: 'lari', spot: 'kelab-lari', name: 'Kelab Lari KL', skill: 'run', tint: '#0b7a4b', captain: { who: null, name: 'Kak Sue', face: 'atlet' }, entry: 8, fee: 10,
    award: 'Pelari Kalcer', awardLine: 'You run like the city belongs to you. The racing shoes are yours to buy now.', goal: 60, slot: 'shoe',
    intro: 'We run before work, after work, sometimes instead of work. Good shoes come later. First, find your pace.',
    sessions: [
      { id: 'lari1', name: 'Larian Santai', about: 'One easy block round Bukit Bintang. Keep it green.', marks: [100, 82, 70], pts: 10, min: 0, kind: 'race', course: [[180, -120], [180, 0], [60, 0], [60, -120], [180, -120]] },
      { id: 'lari2', name: 'Tempo KLCC', about: 'Once round the towers. Save something for the last corner.', marks: [185, 150, 126], pts: 14, min: 15, kind: 'race', course: PARK_LOOP },
      { id: 'lari3', name: 'Pecut Merdeka', about: 'Past the old towers and home. Everybody is fast here.', marks: [180, 145, 118], pts: 18, min: 32, kind: 'race', course: [[180, -120], [60, -120], [60, 0], [60, 120], [-60, 120], [-60, 0], [-60, -120], [60, -120], [180, -120]] },
    ],
  },
  kayuh: {
    id: 'kayuh', spot: 'kelab-kayuh', name: 'Geng Basikal Merdeka', skill: 'ride', tint: '#14808f', captain: { who: 'lim', name: 'Uncle Lim', face: 'uncle' }, entry: 8, fee: 10,
    award: 'Pengayuh Kalcer', awardLine: 'Smooth line, strong legs, clean bike. The carbon frames are open to you.', goal: 60, slot: 'bike',
    intro: 'Old man, old bike, still faster than you. Come, we ride round Merdeka. Bring water.',
    sessions: [
      { id: 'kayuh1', name: 'Pusing Dataran', about: 'A lap of the old city. Brake before the corner, not in it.', marks: [92, 74, 63], pts: 10, min: 0, kind: 'race', course: HERITAGE },
      { id: 'kayuh2', name: 'Litar Bandar', about: 'Two sides of the river, all right-hand turns.', marks: [128, 104, 88], pts: 14, min: 15, kind: 'race', course: [[-300, 0], [-300, -120], [-60, -120], [-60, 120], [-300, 120], [-420, 120], [-420, 0], [-300, 0]] },
      { id: 'kayuh3', name: 'Jelajah KL', about: 'Right across town and back. This one is for the legs.', marks: [190, 152, 128], pts: 18, min: 32, kind: 'race', course: [[-300, 0], [-180, 0], [-180, -240], [60, -240], [60, 0], [180, 0], [180, 120], [-60, 120], [-180, 120], [-300, 120], [-300, 0]] },
    ],
  },
  papan: {
    id: 'papan', spot: 'kelab-papan', name: 'Geng Papan Bandar', skill: 'skate', tint: '#b8420f', captain: { who: 'din', name: 'Abang Din', face: 'abang' }, entry: 8, fee: 10,
    award: 'Raja Papan', awardLine: 'Every kid at the park is copying your line. The pro decks are behind the counter for you.', goal: 60, slot: 'board',
    intro: 'No coach, no uniform, only scars. You land it, we shout. You fall, we also shout.',
    sessions: [
      { id: 'papan1', name: 'Tiru Trick', about: 'I call a trick, you land it. Five misses spell P-A-P-A-N.', marks: [5, 9, 14], pts: 10, min: 0, kind: 'game' },
      { id: 'papan2', name: 'Satu Line', about: 'One combo, as long as you can. Only the best one counts.', marks: [3000, 8000, 18000], pts: 14, min: 15, kind: 'line' },
      { id: 'papan3', name: 'Tiru Trick Laju', about: 'Same game, half the time, all the hard ones.', marks: [6, 11, 17], pts: 18, min: 32, kind: 'game' },
    ],
  },
};
export const CLUB_LIST = Object.values(CLUBS);
export const member = (s: SaveData, id: ClubId): Member | undefined => s.clubs[id];
export const join = (s: SaveData, id: ClubId) => (s.clubs[id] ??= { pts: 0, won: {}, award: false });

/** Books a finished session. A better medal than last time earns the difference in full; repeats earn a little. */
export function book(s: SaveData, c: Club, q: Session, medal: number): { pts: number; award: boolean } {
  const m = join(s, c.id), old = m.won[q.id] ?? 0, worth = (n: number) => Math.round(q.pts * [0.2, 0.7, 1, 1.4][n]);
  const pts = medal > old ? worth(medal) - (old ? worth(old) : 0) : Math.round(q.pts * 0.25);
  m.won[q.id] = Math.max(old, medal);
  m.pts += pts;
  const award = !m.award && m.pts >= c.goal && c.sessions.every((x) => (m.won[x.id] ?? 0) > 0);
  if (award) m.award = true;
  return { pts, award };
}
