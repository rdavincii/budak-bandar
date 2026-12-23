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
  { id: 'naik', title: 'Order a ride', hint: 'Phone, then Order a ride.', rm: 5, who: 'ros', say: 'Far is it? Call a car lah. Open your phone, pick a place, somebody comes.' },
  { id: 'kerja', title: 'Finish a part-time shift', hint: 'Phone, then Part-time.', rm: 12, spot: 'work-promoter', who: 'mira', say: 'Money finish already? Bukit Bintang needs promoters. Get a job, get experience, buy your own shoes.' },
  { id: 'batik', title: 'Paint a batik at Pasar Seni', hint: 'Violet signs at Central Market.', rm: 10, spot: 'batik', who: 'mira', say: 'Come to Pasar Seni! They let you paint your own batik. Finish one and you can wear it.' },
  { id: 'jam', title: 'Win a Skate Jam medal', hint: 'Sixty seconds at Taman Skate.', rm: 15, spot: 'skate', who: 'din', say: 'Skate Jam is on at Taman Skate Bandar. Flip, grind, land it clean. Berani tak?' },
  { id: 'busk', title: 'Win a busking medal', hint: 'Play guitar on Kasturi Walk.', rm: 15, spot: 'busk', who: 'din', say: 'I play kompang at Kasturi Walk, but no guitarist today. You bring your ten fingers, can?' },
  { id: 'skuter', title: 'Ride an e-skuter', hint: 'Purple stands rent them, RM 3.', rm: 5, spot: 'scoot2', who: 'lim', say: 'Young people nowadays, standing on electric broom! No sweat, no oil. Try the purple one near Bukit Bintang.' },
  { id: 'run', title: 'Finish KL Car Free Morning', hint: 'One lap on foot, board or bike.', rm: 15, spot: 'carfree', who: 'mira', say: 'Sunday morning the roads close and the whole city comes out. One lap with me, jom!' },
  { id: 'fit', title: 'Buy something at Kedai Bundle', hint: 'Pink signs sell clothes and gear.', rm: 10, spot: 'bundle', who: 'ros', say: 'Same shirt every day! Go bundle shop, buy something smart. Songkok also have.' },
  { id: 'tawar', title: 'Haggle for three gifts', hint: 'Craft stalls beside Pasar Seni.', rm: 10, spot: 'tawar', who: 'mira', say: 'Need three gifts for my cousins. Never pay the first price! Listen how they talk, then choose your move.' },
  { id: 'raga', title: 'Win a sepak raga medal', hint: 'The court in Kampung Baru.', rm: 15, spot: 'raga', who: 'din', say: 'Kampung Baru boys are playing sepak raga. The ball cannot touch the ground. Come, one more player!' },
  { id: 'kelab', title: 'Join a club', hint: 'Get one skill to 8, then see the captain.', rm: 15, spot: 'kelab-lari', who: 'din', say: 'Runners, riders or skaters, every geng wants people who practise. Train a skill to 8, then go and ask to join.' },
  { id: 'botani', title: 'Find every plant', hint: 'Taman Botani, below the lake.', rm: 15, spot: 'botani', who: 'mira', say: 'Did you know the biggest flower in the world grows here? Go to Taman Botani and find all five plants for me.' },
  { id: 'tangga', title: 'Climb Batu Caves', hint: '272 steps, and the monkeys.', rm: 18, spot: 'tangga', who: 'lim', say: 'Two hundred and seventy two steps! I climbed when I was young. Watch out for the monkeys, they want your drink.' },
  { id: 'kart', title: 'Reach the kart podium', hint: 'Top three at Litar Go-Kart KL.', rm: 20, spot: 'kart', who: 'lim', say: 'Last time I was kart champion, you know. Hold Drift long long, then let go. Top three, can?' },
  { id: 'tarik', title: 'Win a teh tarik medal', hint: 'The contest at Mamak Bukit Bintang.', rm: 15, spot: 'tarik', who: 'ros', say: 'Teh tarik contest at the mamak! Pull high, thick froth, do not spill on my shoes.' },
  { id: 'perahu', title: 'Clean up the lake', hint: 'Swan boats at Taman Tasik Perdana.', rm: 15, spot: 'perahu', who: 'mira', say: 'People throw bottles in the lake, geram I tell you. You pedal, I pick. Mind the ducks!' },
  { id: 'terjun', title: 'Jump off Menara KL', hint: 'Win a medal at the KL Tower Jump.', rm: 25, spot: 'terjun', who: 'lim', say: 'Every year they jump from KL Tower with parachute. Me? I watch from down here. You, still young!' },
  { id: 'kalcer', title: 'Win a club award', hint: '60 points and a medal in every session.', rm: 40, who: 'din', say: 'You run, you ride, you skate, but do they know your name? Win the award of any club and they will sell you the good gear.' },
  { id: 'coins', title: 'Collect 30 gold coins', hint: 'On hills, rooftops, bridges and back lanes.', rm: 30, who: 'din', count: (s) => [s.coins.length, 30], say: 'People say got gold coins all over town. Rooftops, back lanes, even Bukit Nanas. Find thirty!' },
  { id: 'album', title: 'Fill the photo album', hint: 'All eighteen landmarks.', rm: 118, who: 'mira', count: (s) => [Object.keys(s.photos).length, LANDMARKS.length], say: 'Our album is nearly there. All eighteen landmarks, and I will pay you RM 118. Like the tower!' },
];
export interface Tier { medal: 1 | 2 | 3; rm: number }
export const MEDALS = ['', 'Gangsa', 'Perak', 'Emas'];
/** Everything that has a medal to win. */
export const MEDAL_KEYS = ['jam', 'run-walk', 'run-skate', 'run-bike', 'kart', 'batik', 'busk-santai', 'busk-joget', 'busk-zapin', 'tawar', 'raga', 'tarik', 'perahu', 'terjun', 'botani', 'tangga', 'roket', 'akuarium', 'muzium', 'pasar', 'damak', 'kerja-promoter', 'kerja-barista', 'kerja-rider', 'kerja-mamak', 'kerja-burger', 'kerja-guide'];
/** The activities list in the pause menu: where each one is and what it can win. */
export const ACTIVITIES: { spot: string; icon: string; name: string; about: string; keys: string[] }[] = [
  { spot: 'batik', icon: 'brush', name: 'Batik painting', about: 'Studio Batik, Pasar Seni', keys: ['batik'] },
  { spot: 'busk', icon: 'note', name: 'Busking', about: 'Kasturi Walk', keys: ['busk-santai', 'busk-joget', 'busk-zapin'] },
  { spot: 'tawar', icon: 'bag', name: 'Haggle for crafts', about: 'Kasturi Walk stalls', keys: ['tawar'] },
  { spot: 'terjun', icon: 'chute', name: 'KL Tower Jump', about: 'Foot of Menara KL', keys: ['terjun'] },
  { spot: 'raga', icon: 'sepak', name: 'Sepak raga', about: 'Kampung Baru', keys: ['raga'] },
  { spot: 'perahu', icon: 'drop', name: 'Swan boats', about: 'Taman Tasik Perdana', keys: ['perahu'] },
  { spot: 'tarik', icon: 'mug', name: 'Teh tarik contest', about: 'Mamak Bukit Bintang', keys: ['tarik'] },
  { spot: 'skate', icon: 'skate', name: 'Skate jam', about: 'Taman Skate Bandar', keys: ['jam'] },
  { spot: 'kart', icon: 'kart', name: 'Go-kart race', about: 'Litar Go-Kart KL', keys: ['kart'] },
  { spot: 'carfree', icon: 'run', name: 'Car free lap', about: 'Walk, skate or cycle', keys: ['run-walk', 'run-skate', 'run-bike'] },
  { spot: 'tangga', icon: 'steps', name: 'Climb Batu Caves', about: '272 steps and hungry monkeys', keys: ['tangga'] },
  { spot: 'roket', icon: 'rocket', name: 'Water rocket', about: 'Petrosains, KLCC', keys: ['roket'] },
  { spot: 'akuarium', icon: 'fish', name: 'Shark tunnel', about: 'Aquaria KLCC', keys: ['akuarium'] },
  { spot: 'muzium', icon: 'museum', name: 'Museum quiz', about: 'Muzium Negara', keys: ['muzium'] },
  { spot: 'botani', icon: 'leaf', name: 'Plant hunt', about: 'Taman Botani', keys: ['botani'] },
  { spot: 'pasar', icon: 'list', name: 'Shopping list', about: 'Pasar Chow Kit', keys: ['pasar'] },
  { spot: 'damak', icon: 'dart', name: 'Balloon darts', about: 'Pasar malam, after dark', keys: ['damak'] },
];
export const JAM_TARGET = [4000, 12000, 25000];
/** Car-free lap targets in seconds for bronze, silver, gold. */
export const RUN_TARGET: Record<'walk' | 'skate' | 'bike', [number, number, number]> = { walk: [190, 155, 130], skate: [170, 130, 108], bike: [150, 115, 95] };

/** Small talk, by who you stop. */
export const CHAT: Record<string, [string, string][]> = {
  abang: [
    ['Abang Joe', 'Drag the Trick button. Up is a kickflip, and every direction is a different one.'],
    ['Abang Man', 'The Saloma bridge changes colour after dark. Cantik gila.'],
    ['Abang Zul', 'Busking tip: watch the ring, not the note. Your ears will do the rest.'],
    ['Abang Din', 'I saw gold coins on top of the TRX mall. Got ramp from the road.'],
  ],
  uncle: [
    ['Uncle Lim', 'Drift long long before you let go. The kart will fly, I tell you.'],
    ['Uncle Osman', 'Five o\'clock jam, don\'t take car. The motorbikes go in between, you see?'],
    ['Uncle Raju', 'Last time no Merdeka 118, only Stadium Merdeka. Now so tall!'],
    ['Pak Su', 'The top of Bukit Nanas is worth the climb. Skate down after, laju!'],
  ],
  makcik: [
    ['Mak Cik Ros', 'Jalan Alor at night, wah, so many lights. Bring your camera.'],
    ['Mak Cik Leha', 'Pasar malam opens when the lights come on. Try the putu bambu!'],
    ['Mak Cik Som', 'At the craft stalls, if they are proud of it, praise it. If they are bored, walk away. Works every time.'],
    ['Mak Cik Yah', 'Eh boy, already makan or not? The mamak near Pavilion is open 24 hours.'],
  ],
  kakak: [
    ['Kak Mira', 'Sunday 7 to 9 the roads close. Best time to cycle in KL.'],
    ['Kak Nana', 'It rains at three almost every day. Buy an umbrella at the Serbaneka.'],
    ['Kak Ika', 'Red and yellow make orange, blue and yellow make green. Batik is just patience.'],
    ['Kak Lin', 'Songkok with the Baju Melayu, confirm smart for Raya.'],
  ],
  pelari: [['Abang Jo', 'Running makes you tired. Teh tarik first, then you fly.']],
  atlet: [['Kak Sue', 'Water stations on the Car Free loop top up your energy. Do not skip!']],
};
