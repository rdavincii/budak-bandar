import { medal } from '../../ui/menu';
import { fmtTime } from '../../core/util';
import type { SaveData } from '../../core/save';
import type { SpotKind } from '../../world/layout';
import type { JobId } from '../daily';
import type { Act, Kit, Score } from './act';
import { Busk } from './busk';
import { BOAT_MARKS, Perahu } from './perahu';
import { Raga, RAGA_MARKS } from './raga';
import { SONGS } from './songs';
import { Tarik, TARIK_MARKS } from './tarik';
import { JUMP_MARKS, Terjun } from './terjun';

export type ActKind = Extract<SpotKind, 'busk' | 'raga' | 'terjun' | 'perahu' | 'tarik'>;
interface Def {
  title: string;
  tint: string;
  /** Label of the button at the spot. */
  ask: string;
  go: string;
  body: (s: SaveData) => string;
  make: (k: Kit, opt: string) => Act;
  /** Medal and best-score key. */
  key: (opt: string) => string;
  pay: [number, number, number, number];
  /** Is a bigger number better? */
  high: boolean;
  goal: string;
  job: JobId;
  /** How far one go moves the daily job along. */
  count: (s: Score) => number;
  /** Where he stands afterwards. */
  exit: [x: number, z: number, heading: number];
}
const marks = (list: readonly number[], f: (n: number) => string, pay: readonly number[]) => `<p class="targets">${[1, 2, 3].map((m) => `${medal(m)} ${f(list[m - 1])}, RM ${pay[m]}`).join(' ')}</p>`;
const best = (s: SaveData, key: string, f: (n: number) => string) => (s.best[key] !== undefined ? `<p>Your best: <b>${f(s.best[key])}</b></p>` : '');
const PAY: Def['pay'] = [0, 10, 20, 35];

export const ACTS: Record<ActKind, Def> = {
  busk: {
    title: 'Busking Kasturi Walk', tint: '#7048e8', ask: 'Busk on Kasturi Walk', go: '',
    body: (s) => `<p>Abang Din has his kompang, you have the guitar. Tap each pad as its note lands in the ring, and the tune plays from your fingers.</p>
      <div class="tiles three">${SONGS.map((q) => `<button data-do="start" data-opt="${q.id}"><b>${q.name}</b><small>${q.about}</small><small>${s.best['busk-' + q.id] !== undefined ? `Best ${s.best['busk-' + q.id]}%` : `Gold: ${q.marks[2]}%`}</small>${medal(s.medals['busk-' + q.id] ?? 0)}</button>`).join('')}</div>`,
    make: (k, o) => new Busk(k, SONGS.find((q) => q.id === o) ?? SONGS[0]),
    key: (o) => 'busk-' + o, pay: PAY, high: true, goal: 'busk', job: 'busk', count: () => 1, exit: [-317, 154.6, Math.PI],
  },
  raga: {
    title: 'Sepak Raga', tint: '#0b7a4b', ask: 'Join the sepak raga', go: 'Join the circle',
    body: (s) => `<p>Three players, one rattan ball, no hands. Run to the ring on the ground and tap <b>Sepak</b> when the shrinking circle meets it. Foot, knee or head, you use whatever the ball needs. Three drops and it is over.</p>
      ${marks(RAGA_MARKS, (n) => `${n} touches`, PAY)}${best(s, 'raga', (n) => `${n} touches`)}`,
    make: (k) => new Raga(k),
    key: () => 'raga', pay: PAY, high: true, goal: 'raga', job: 'raga', count: (s) => s.best ?? 0, exit: [-155, -254.8, 0],
  },
  terjun: {
    title: 'KL Tower Jump', tint: '#0d3b9e', ask: 'Join the KL Tower Jump', go: 'Take the lift up',
    body: (s) => `<p>BASE jumpers have been leaping off Menara KL since 1999. Leap, fall, then open your canopy: the longer you wait, the more points. Steer through the rings and land on the bullseye at Dataran Merdeka.</p>
      <dl class="tricks"><dt>Left and right</dt><dd>Turn</dd><dt>Forward</dt><dd>Dive</dd><dt>Back</dt><dd>Brake</dd><dt>Before landing</dt><dd>Brake hard</dd></dl>
      ${marks(JUMP_MARKS, (n) => `${n}`, [0, 15, 25, 40])}${best(s, 'terjun', (n) => `${n} points`)}`,
    make: (k) => new Terjun(k),
    key: () => 'terjun', pay: [0, 15, 25, 40], high: true, goal: 'terjun', job: 'terjun', count: () => 1, exit: [-113, -10.4, 0],
  },
  perahu: {
    title: 'Perahu Angsa', tint: '#1b75bb', ask: 'Pedal a swan boat', go: 'Hop in',
    body: (s) => `<p>Kak Mira wants the lake clean. Pedal the swan to all 14 floating bottles as fast as you can. Go round the ducks and keep out of the fountains.</p>
      ${marks(BOAT_MARKS, fmtTime, PAY)}${best(s, 'perahu', fmtTime)}`,
    make: (k) => new Perahu(k),
    key: () => 'perahu', pay: PAY, high: false, goal: 'perahu', job: 'perahu', count: (s) => (s.best === null ? 7 : 14), exit: [-366, 280.2, Math.PI],
  },
  tarik: {
    title: 'Pertandingan Teh Tarik', tint: '#8a4b14', ask: 'Join the teh tarik contest', go: 'Start pulling',
    body: (s) => `<p>Forty-five seconds. Hold <b>Tarik</b> to lift the mug: the longer the fall, the faster it froths. Slide the lower mug left and right to stay under the tea, because it sways more the higher you go.</p>
      ${marks(TARIK_MARKS, (n) => `${n} glasses`, PAY)}${best(s, 'tarik', (n) => `${n.toFixed(1)} glasses`)}`,
    make: (k) => new Tarik(k),
    key: () => 'tarik', pay: PAY, high: true, goal: 'tarik', job: 'tarik', count: (s) => Math.floor(s.best ?? 0), exit: [85, 102, 0],
  },
};
