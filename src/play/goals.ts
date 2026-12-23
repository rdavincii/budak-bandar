import { LANDMARKS } from '../world/layout';
import type { SaveData } from '../core/save';

/** The regulars: a name and which body they wear. */
export const FOLK = {
  din: { name: 'Abang Din', kind: 'abang' },
  mira: { name: 'Kak Mira', kind: 'kakak' },
  ros: { name: 'Mak Cik Ros', kind: 'makcik' },
  lim: { name: 'Uncle Lim', kind: 'uncle' },
} as const;
export type Who = keyof typeof FOLK;

/** Missions, in story order. `spot` or `photo` is where the guide leads. */
export interface Goal { id: string; title: string; hint: string; rm: number; who: Who; say: string; spot?: string; photo?: string; count?: (s: SaveData) => [number, number] }
export const GOALS: Goal[] = [
  { id: 'skate', title: 'Hop on your skateboard', hint: 'Tap Skate, anywhere in the city.', rm: 5, who: 'din', say: 'Eh, new board ah? Tap Skate and show me you still got it!' },
  { id: 'klcc', title: 'Snap the KLCC towers', hint: 'Get both towers in one photo.', rm: 5, photo: 'klcc', who: 'mira', say: 'I am making a KL photo album. Start with the twin towers. Tap Photo, get both in the frame.' },
  { id: 'eat', title: 'Order at a mamak or stall', hint: 'Orange signs sell food.', rm: 5, spot: 'mamak', who: 'ros', say: 'So thin already! Go makan first. A hungry boy cannot run fast.' },
  { id: 'ride', title: 'Ride the city rail', hint: 'Blue signs are stations, RM 1.50.', rm: 5, spot: 'rail-klcc', who: 'lim', say: 'Why walk so far? Train is only one ringgit fifty. Sit, relax, see the city.' },
  { id: 'jam', title: 'Win a Skate Jam medal', hint: 'Sixty seconds at Taman Skate.', rm: 15, spot: 'skate', who: 'din', say: 'Skate Jam is on at Taman Skate Bandar. Flip, grind, land it clean. Berani tak?' },
  { id: 'run', title: 'Finish KL Car Free Morning', hint: 'One lap on foot, board or bike.', rm: 15, spot: 'carfree', who: 'mira', say: 'Sunday morning the roads close and the whole city comes out. One lap with me, jom!' },
  { id: 'fit', title: 'Buy something at Kedai Bundle', hint: 'Pink signs sell clothes and gear.', rm: 10, spot: 'bundle', who: 'ros', say: 'Same shirt every day! Go bundle shop, buy something smart. Songkok also have.' },
  { id: 'kart', title: 'Reach the kart podium', hint: 'Top three at Litar Go-Kart KL.', rm: 20, spot: 'kart', who: 'lim', say: 'Last time I was kart champion, you know. Hold Drift long long, then let go. Top three, can?' },
  { id: 'coins', title: 'Collect 30 gold coins', hint: 'On hills, rooftops, bridges and back lanes.', rm: 30, who: 'din', count: (s) => [s.coins.length, 30], say: 'People say got gold coins all over town. Rooftops, back lanes, even Bukit Nanas. Find thirty!' },
  { id: 'album', title: 'Fill the photo album', hint: 'All twelve landmarks.', rm: 118, who: 'mira', count: (s) => [Object.keys(s.photos).length, LANDMARKS.length], say: 'Our album is nearly there. All twelve landmarks, and I will pay you RM 118. Like the tower!' },
];
export interface Tier { medal: 1 | 2 | 3; rm: number }
export const MEDALS = ['', 'Gangsa', 'Perak', 'Emas'];
export const JAM_TARGET = [4000, 12000, 25000];
/** Car-free lap targets in seconds for bronze, silver, gold. */
export const RUN_TARGET: Record<'walk' | 'skate' | 'bike', [number, number, number]> = { walk: [215, 175, 150], skate: [170, 130, 108], bike: [150, 115, 95] };

/** Small talk, by who you stop. */
export const CHAT: Record<string, [string, string][]> = {
  abang: [
    ['Abang Joe', 'Hold a direction, then tap Trick. Every direction is a different one.'],
    ['Abang Man', 'The Saloma bridge changes colour after dark. Cantik gila.'],
    ['Abang Din', 'I saw gold coins on top of the TRX mall. Got ramp from the road.'],
  ],
  uncle: [
    ['Uncle Lim', 'Drift long long before you let go. The kart will fly, I tell you.'],
    ['Uncle Raju', 'Last time no Merdeka 118, only Stadium Merdeka. Now so tall!'],
    ['Pak Su', 'The top of Bukit Nanas is worth the climb. Skate down after, laju!'],
  ],
  makcik: [
    ['Mak Cik Ros', 'Jalan Alor at night, wah, so many lights. Bring your camera.'],
    ['Mak Cik Yah', 'Eh boy, already makan or not? The mamak near Pavilion is open 24 hours.'],
  ],
  kakak: [
    ['Kak Mira', 'Sunday 7 to 9 the roads close. Best time to cycle in KL.'],
    ['Kak Lin', 'Songkok with the Baju Melayu, confirm smart for Raya.'],
  ],
  pelari: [['Abang Jo', 'Running makes you tired. Teh tarik first, then you fly.']],
  atlet: [['Kak Sue', 'Water stations on the Car Free loop top up your energy. Do not skip!']],
};
