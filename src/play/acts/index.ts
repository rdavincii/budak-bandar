import { medal } from '../../ui/menu';
import { fmtTime } from '../../core/util';
import type { SaveData } from '../../core/save';
import type { SpotKind } from '../../world/layout';
import type { JobId } from '../daily';
import type { Act, Kit, Score } from './act';
import { Akuarium, SEA_MARKS } from './akuarium';
import { Barista, COFFEE_MARKS } from './barista';
import { Burger, BURGER_MARKS } from './burger';
import { Busk } from './busk';
import { Damak, DART_MARKS } from './damak';
import { MAMAK_MARKS, Waiter } from './mamak';
import { Muzium, QUIZ_MARKS } from './muzium';
import { MARKET_MARKS, Pasar } from './pasar';
import { BOAT_MARKS, Perahu } from './perahu';
import { PROMO_MARKS, Promoter } from './promoter';
import { Raga, RAGA_MARKS } from './raga';
import { ROCKET_MARKS, Roket } from './roket';
import { SONGS } from './songs';
import { CLIMB_MARKS, Tangga } from './tangga';
import { Tarik, TARIK_MARKS } from './tarik';
import { JUMP_MARKS, Terjun } from './terjun';

export type ActKind = Extract<SpotKind, 'busk' | 'raga' | 'terjun' | 'perahu' | 'tarik' | 'akuarium' | 'damak' | 'muzium' | 'pasar' | 'roket' | 'tangga'> | 'promoter' | 'barista' | 'mamak' | 'burger';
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
  /** Part-time job this belongs to: wages instead of prize money. */
  work?: string;
}
const marks = (list: readonly number[], f: (n: number) => string, pay: readonly number[]) => `<p class="targets">${[1, 2, 3].map((m) => `${medal(m)} ${f(list[m - 1])}, RM ${pay[m]}`).join(' ')}</p>`;
const best = (s: SaveData, key: string, f: (n: number) => string) => (s.best[key] !== undefined ? `<p>Your best: <b>${f(s.best[key])}</b></p>` : '');
const PAY: Def['pay'] = [0, 10, 20, 35];
/** A part-time shift at a counter: wages and tips, no prize money. */
const shift = (id: string, title: string, tint: string, what: string, list: readonly number[], f: (n: number) => string, make: Def['make'], exit: Def['exit']): Def => ({
  title, tint, ask: title, go: 'Start shift', make, work: id, exit, key: () => 'kerja-' + id, pay: PAY, high: true, goal: 'kerja', job: 'kerja', count: () => 1,
  body: (s) => `${what}<p class="targets">${[1, 2, 3].map((m) => `${medal(m)} ${f(list[m - 1])}`).join(' ')}</p><p>${s.work[id] ? `${s.work[id].n} shift${s.work[id].n > 1 ? 's' : ''} so far, best pay <b>RM ${s.work[id].best.toFixed(2)}</b>.` : 'First shift. Wages and tips are paid when it ends.'}</p>`,
});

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
    body: (s) => `<p>Three players, one rattan ball, no hands. The ring shows where the ball lands, and he walks there himself. Tap <b>Sepak</b> while the ring is <b class="green">green</b>: near the middle is Good, right on time is Perfect. Three drops and it is over.</p>
      ${marks(RAGA_MARKS, (n) => `${n} touches`, PAY)}${best(s, 'raga', (n) => `${n} touches`)}`,
    make: (k) => new Raga(k),
    key: () => 'raga', pay: PAY, high: true, goal: 'raga', job: 'raga', count: (s) => s.best ?? 0, exit: [-155, -254.8, 0],
  },
  terjun: {
    title: 'KL Tower Jump', tint: '#0d3b9e', ask: 'Join the KL Tower Jump', go: 'Take the lift up',
    body: (s) => `<p>BASE jumpers have been leaping off Menara KL since 1999. Leap, turn somersaults on the way down, then open your canopy. Ride the warm air back up, collect rings, and land on the bullseye at Dataran Merdeka.</p>
      <dl class="tricks"><dt>Free fall</dt><dd>Hold Pusing to somersault, then open level</dd><dt>Stick left, right</dt><dd>Lean and turn</dd><dt>Stick forward</dt><dd>Dive for speed</dd><dt>Hold Naik</dt><dd>Climb: speed becomes height</dd><dt>Hold Pusing</dt><dd>Spiral for points</dd><dt>Orange columns</dt><dd>Warm air lifts you</dd></dl>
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
  tangga: {
    title: 'Tangga Batu Caves', tint: '#b8420f', ask: 'Climb the 272 steps', go: 'Start climbing',
    body: (s) => `<p>272 steps to the cave. Hold <b>Naik</b> to climb steadily, tap it fast to sprint, and move left or right to change flights. Monkeys grab your drink; coconuts give stamina back.</p>
      ${marks(CLIMB_MARKS, fmtTime, PAY)}${best(s, 'tangga', fmtTime)}`,
    make: (k) => new Tangga(k),
    key: () => 'tangga', pay: PAY, high: false, goal: 'tangga', job: 'tangga', count: () => 1, exit: [-360, -327, 0],
  },
  roket: {
    title: 'Petrosains Water Rocket', tint: '#d96200', ask: 'Launch a water rocket', go: 'Set it up',
    body: (s) => `<p>Three launches. Choose how much water, tap <b>Pam</b> to pump air, then <b>Lancar</b>. Over 9 bar the bottle may burst. On the way up, nudge left and right to keep it straight.</p>
      ${marks(ROCKET_MARKS, (n) => `${n} m`, PAY)}${best(s, 'roket', (n) => `${n} m`)}`,
    make: (k) => new Roket(k),
    key: () => 'roket', pay: PAY, high: true, goal: 'roket', job: 'roket', count: () => 3, exit: [173, -210, 0],
  },
  akuarium: {
    title: 'Aquaria KLCC', tint: '#0d5c8c', ask: 'Walk the shark tunnel', go: 'Go down',
    body: (s) => `<p>Under the convention centre, with sharks over your head. The card says which animal to photograph: tap it as it swims by. A wrong photo costs two seconds, a quick one gives one back.</p>
      ${marks(SEA_MARKS, (n) => `${n} photos`, PAY)}${best(s, 'akuarium', (n) => `${n} photos`)}`,
    make: (k) => new Akuarium(k),
    key: () => 'akuarium', pay: PAY, high: true, goal: 'akuarium', job: 'akuarium', count: (s) => s.best ?? 0, exit: [240, -105.4, Math.PI],
  },
  muzium: {
    title: 'Muzium Negara', tint: '#6e1423', ask: 'Take the museum quiz', go: 'Go inside',
    body: (s) => `<p>Five exhibits come up in the glass case, each with one question about it. Twelve seconds to answer. They change every visit.</p>
      ${marks(QUIZ_MARKS, (n) => `${n} right`, PAY)}${best(s, 'muzium', (n) => `${n} of 5`)}`,
    make: (k) => new Muzium(k),
    key: () => 'muzium', pay: PAY, high: true, goal: 'muzium', job: 'muzium', count: (s) => s.best ?? 0, exit: [0, 266.6, Math.PI],
  },
  pasar: {
    title: 'Pasar Chow Kit', tint: '#1f6f54', ask: "Do Mak's shopping", go: 'Take the basket',
    body: (s) => `<p>Mak reads out her list once, then it is gone. Tap everything you remember on the stall. A wrong pick costs three seconds. <b>Tengok</b> opens the list again, for four.</p>
      ${marks(MARKET_MARKS, (n) => `${n} items`, PAY)}${best(s, 'pasar', (n) => `${n} of 15`)}`,
    make: (k) => new Pasar(k),
    key: () => 'pasar', pay: PAY, high: true, goal: 'pasar', job: 'pasar', count: () => 1, exit: [-228, -261, 0],
  },
  damak: {
    title: 'Baling Damak', tint: '#1c3f94', ask: 'Throw balloon darts', go: 'Ten darts, please',
    body: (s) => `<p>Your hand shakes, so the ring never stops. Steer it with the stick and throw as it crosses a balloon. Small ones score two, gold ones five.</p>
      ${marks(DART_MARKS, (n) => `${n} points`, PAY)}${best(s, 'damak', (n) => `${n} points`)}`,
    make: (k) => new Damak(k),
    key: () => 'damak', pay: PAY, high: true, goal: 'damak', job: 'damak', count: (s) => Math.min(10, s.best ?? 0), exit: [-242, -72, Math.PI / 2],
  },
  barista: shift('barista', 'Barista shift', '#4a2511', '<p>Hold a jug to pour, and let go when the drink reaches its coloured ring. Build the layers in the order on the slip, then tap <b>Hidang</b>.</p>', COFFEE_MARKS, (n) => `${n} quality`, (k) => new Barista(k), [120, -110, Math.PI]),
  burger: shift('burger', 'Burger stall shift', '#b71f28', '<p>Four patties on the grill. When a bar turns green, tap <b>Balik</b> to turn them. When it is green again the meat is ready. Stack each burger from the bottom of the slip.</p>', BURGER_MARKS, (n) => `${n} burgers`, (k) => new Burger(k), [-88, -249.6, 0]),
  mamak: shift('mamak', 'Mamak waiter shift', '#1f6f54', '<p>The tables shout their orders once. Remember who wants what, then serve each table when it lights up. Quick, right answers get tips.</p>', MAMAK_MARKS, (n) => `${n} right`, (k) => new Waiter(k), [92.5, 106, 0]),
  promoter: shift('promoter', 'Promoter shift', '#a3245a', '<p>Move left and right between three streams of shoppers and tap <b>Bagi</b> to hand out a flyer. Green faces want one. Wait for people on their phone to look up. Leave red faces alone.</p>', PROMO_MARKS, (n) => `${n} flyers`, (k) => new Promoter(k), [150, 109, 0]),
};
