/** Three tunes written for this game, so nothing has to be licensed. */
export interface Hit { t: number; lane: number; midi: number }
export interface Beat { t: number; kind: 'chord' | 'bass' | 'dum' | 'tak' | 'shake' | 'gong'; midi: number; vol: number }
export interface Song {
  id: 'santai' | 'joget' | 'zapin';
  name: string;
  about: string;
  /** Seconds per step. */
  step: number;
  /** Steps in a bar. */
  bar: number;
  /** Midi numbers that the melody digits point at. */
  scale: number[];
  /** One string per bar: a digit plays that note of the scale, a dash waits. */
  tune: string[];
  /** Chord for each bar: three midi numbers. */
  chords: string[];
  /** Drum pattern over one bar: D deep, t sharp, a dot rests. */
  drum: string;
  /** Bars where the first note is played with both hands. */
  both: number[];
  marks: [number, number, number];
}
const CH: Record<string, number[]> = { D: [50, 57, 62, 66], A: [45, 57, 61, 64], G: [43, 55, 59, 62], Bm: [47, 59, 62, 66], C: [48, 55, 60, 64], F: [41, 57, 60, 65], Am: [45, 57, 60, 64], E: [40, 56, 59, 64], Dm: [50, 57, 62, 65], Em: [40, 55, 59, 64] };

export const SONGS: Song[] = [
  {
    id: 'santai', name: 'Petang di Kasturi', about: 'Slow and easy. Good for a first try.', step: 0.326, bar: 8, scale: [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79],
    tune: ['4---2-4-', '5---4---', '7---5-7-', '5-4-2---', '4---2-4-', '5---8---', '7-5-4-2-', '1-------', '7---8---', '9---8-7-', '8---7-5-', '4-------', '5---4-2-', '4---5-7-', '8-7-5-6-', '7-------'],
    chords: ['D', 'D', 'Bm', 'G', 'D', 'A', 'G', 'A', 'Bm', 'Bm', 'G', 'A', 'G', 'D', 'A', 'D'], drum: 'D..tD.t.', both: [], marks: [50, 74, 90],
  },
  {
    id: 'joget', name: 'Joget Pasar Seni', about: 'Bouncy joget beat. Fingers ready.', step: 0.205, bar: 6, scale: [62, 64, 66, 67, 69, 71, 72, 74, 76, 78, 79],
    tune: ['3-5-7-', '8-7-5-', '6-5-4-', '5---3-', '3-5-7-', 'a-8-7-', '8-7-4-', '7-----', '7--8-a', '8-7-5-', '6--7-8', '7-5-3-', '4--5-6', '5-3-1-', '2-4-6-', '3-----',
      '3-5-7-', '8-7-5-', '6-5-4-', '5---3-', '3-5-7-', 'a-8-7-', '8-7-4-', '7-----', 'a-8-7-', '8-7-5-', '7-5-3-', '5-3-1-', '2-4-6-', '8-6-4-', '7-5-4-', '3-----'],
    chords: ['G', 'C', 'D', 'G', 'G', 'C', 'D', 'G', 'G', 'C', 'Am', 'G', 'D', 'Em', 'D', 'G', 'G', 'C', 'D', 'G', 'G', 'C', 'D', 'G', 'G', 'C', 'G', 'Em', 'D', 'D', 'D', 'G'], drum: 'D.tD.t', both: [16, 24], marks: [52, 75, 90],
  },
  {
    id: 'zapin', name: 'Zapin Tengah Malam', about: 'Quick, dark and full of doubles.', step: 0.218, bar: 8, scale: [64, 65, 68, 69, 71, 72, 74, 76, 77, 80, 81],
    tune: ['3-345-4-', '3-2-3---', '5-567-6-', '5-4-5---', '7-876-5-', '6-5-4-3-', '4-432-1-', '2---0-2-', '3-345-4-', '3-2-3---', '5-567-6-', '5-4-5---', '7-876-5-', '6-543-2-', '1-2-4-2-', '3-------',
      'a-9-a-7-', '8-7-6-5-', '7-6-5-4-', '5-4-3-2-', '3-345-6-', '7-876-5-', '4-2-1-2-', '3-------'],
    chords: ['Am', 'E', 'Am', 'Am', 'F', 'Dm', 'E', 'E', 'Am', 'E', 'Am', 'Am', 'F', 'Dm', 'E', 'Am', 'Am', 'F', 'E', 'Am', 'Am', 'F', 'E', 'Am'], drum: 'D.tDt.Dt', both: [0, 4, 8, 12, 16, 17, 18, 20], marks: [52, 74, 88],
  },
];

/** Spread a tune over four pads: higher notes sit further right. */
export function chart(s: Song): { hits: Hit[]; beats: Beat[]; end: number } {
  const hits: Hit[] = [], beats: Beat[] = [], pick = (c: string) => parseInt(c, 36);
  const all = s.tune.join('').replace(/-/g, '').split('').map(pick), lo = Math.min(...all), hi = Math.max(...all);
  let last = -1, prev = -1;
  s.tune.forEach((bar, b) => {
    const T = b * s.bar * s.step, ch = CH[s.chords[b]];
    [...bar].forEach((c, i) => {
      if (c === '-') return;
      const n = pick(c);
      let lane = Math.min(3, Math.floor(((n - lo) / (hi - lo + 0.001)) * 4));
      // Neighbouring notes that share a pad step aside, so the shape of the tune still shows
      if (lane === last && n !== prev) lane = Math.max(0, Math.min(3, lane + (n > prev ? 1 : -1)));
      hits.push({ t: T + i * s.step, lane, midi: s.scale[n] });
      if (!i && s.both.includes(b)) hits.push({ t: T, lane: lane < 2 ? lane + 2 : lane - 2, midi: s.scale[n] - 12 });
      last = lane;
      prev = n;
    });
    [...s.drum].forEach((d, i) => {
      const t = T + i * s.step;
      if (d === 'D') beats.push({ t, kind: 'dum', midi: 0, vol: 1 });
      if (d === 't') beats.push({ t, kind: 'tak', midi: 0, vol: 1 });
      if (i % 2 === 0) beats.push({ t, kind: 'shake', midi: 0, vol: 1 });
      if (i === 0 || (s.bar === 8 ? i === 4 : i === 3)) beats.push({ t, kind: 'bass', midi: ch[0] - (ch[0] > 47 ? 12 : 0), vol: i ? 0.7 : 1 });
      if (s.bar === 8 ? i % 4 === 2 : i % 3 === 2) for (const n of ch.slice(1)) beats.push({ t, kind: 'chord', midi: n, vol: 1 });
    });
    if (b % 8 === 0) beats.push({ t: T, kind: 'gong', midi: 0, vol: 1 });
  });
  hits.sort((a, b) => a.t - b.t);
  beats.sort((a, b) => a.t - b.t);
  return { hits, beats, end: s.tune.length * s.bar * s.step };
}
