# Budak Bandar

A free 3D game for phone browsers. You are a city boy let loose in a pocket-sized Kuala Lumpur: run, skate, cycle, race go-karts, work part-time, join a club, eat, order a ride, take the train and photograph eighteen landmarks. Two dozen missions, three small jobs a day and a login bonus keep the wallet moving.

## Growing up

- **Level**: everything he does gives experience. Levels bring money, a bigger bag, new tricks and better jobs.
- **Skills**: running, cycling and skating improve by doing them, up to 99. A fitter boy is faster and lasts longer. Expect about a week of casual play to get good.
- **Energy and health**: food, sleep and rest bring them back. At zero he slows down until he rests. Nothing is ever lost.
- **Clubs**: Kelab Lari KL (earn the Pelari Kalcer award), Geng Basikal Merdeka and Geng Papan Bandar each have three regular sessions, points, an award and special gear to buy. All brand names are invented.

## Part-time jobs

| Job | What it takes |
|---|---|
| Food rider | Squeeze a kapcai through the evening jam, then leave the food at the guard house or the right door, as the note says. The time challenge pays extra |
| Barista | Pour each layer up to its ring |
| Mamak waiter | Remember who shouted what |
| Burger stall cook | Flip on time, stack in order |
| Promoter | Hand flyers to the people who want one |
| Tour guide | Lead three visitors around and answer their questions |

## Things to do

| Activity | Where | What you do |
|---|---|---|
| Batik painting | Studio Batik, Pasar Seni | Mix three dyes and fill in the wax lines. Copy an order, or paint your own and wear it |
| Busking | Kasturi Walk | Play guitar with a kompang player, three original tunes |
| Water rocket | Petrosains, Suria KLCC | Balance water and air, then keep it straight |
| Aquarium safari | Aquaria KLCC | Photograph the animal the guide calls out |
| Museum quiz | Muzium Negara | Five exhibits, five questions |
| 272 steps | Batu Caves | Climb fast, mind the monkeys |
| Market list | Pasar Chow Kit | Remember the shopping list, find it on the stalls |
| Balloon darts | Pasar malam, Jalan Masjid India | After dark only |
| Plant hunt | Taman Botani Perdana | Find every plant on the card |
| Haggling | Kasturi Walk stalls | Bargain for three gifts; every seller has a soft spot |
| KL Tower Jump | Foot of Menara KL | Fall, open the canopy, lean, climb in warm air, fly through rings, land on Dataran Merdeka |
| Sepak raga | Kampung Baru | Kick while the ring is green. The middle of it is a perfect touch |
| Swan boats | Taman Tasik Perdana | Pedal round the lake and clear 14 bottles |
| Teh tarik contest | Mamak Bukit Bintang | Pull it high without missing the mug |
| e-Skuter | Eight purple stands | RM 3 to rent. Park it anywhere, ride it again or hand it back at any stand |
| Enjoy the view | On any train | Slows the train and moves you to the front window, with the landmarks named as they pass |
| Skate jam, go-kart race, car free lap | Taman Skate, TRX, Jalan Ampang | Medals for score, place and time |

The city keeps KL's habits: jams towards the centre in the morning and out of it in the evening, buses and motorbikes that squeeze between lanes, afternoon rain, a night market, and decorations for Chinese New Year, Hari Raya, Deepavali, Merdeka and the year-end holidays on their real dates.

The game is played in landscape. Android goes full screen and locks sideways. iPhones do not let a web page lock the screen, so there the game draws itself sideways and stays put on the glass when the phone is turned.

**Play it: https://rdavincii.github.io/budak-bandar/**

## Play on your computer

```
npm install
npm run dev
```

Open the address it prints. `npm run dev` also prints a Network address that phones on the same Wi-Fi can open.

To rebuild the 3D models after changing anything in `tools/models`:

```
npm run models
```

## Controls

| | Phone | Keyboard |
|---|---|---|
| Move | Left thumb | WASD or arrows |
| Look | Drag on the right | Drag with the mouse |
| Run | Tap the yellow button. Faster taps, faster legs, emptier lungs | Space |
| Ollie, drift | Yellow button on wheels | Space |
| Horn, while delivering | Yellow button | Space |
| Tricks | Drag the orange button in any of eight directions, tap it for a grab, hold it on the ground for a manual | F with a direction |
| Boost on the skateboard | Hold the red button; it refills when you let go | R |
| Skateboard on or off, park the scooter, brake | Green or red button | Q |
| Eat, shop, race, ride, say hi | Yellow button on the right, when something is in reach | E |
| Follow the mission | Tap the mission card | Click it |
| Photo, map, pause | Blue button, round map (pinch to zoom), pause | C, M, Esc |
| Profile, bag, clubs, jobs, order a ride | Telefon | T |

## Where things are

- `src/world`: the city. `layout.ts` holds the map, landmarks and activity spots; `landmarks.ts` builds each landmark; `surface.ts` paints the asphalt, brick, grass, water and sky.
- `src/play`: the boy, skating and cycling, karts, tricks, missions (`goals.ts`), daily jobs (`daily.ts`), outfits and food (`items.ts`).
- `src/play/street.ts`: everything played out in the streets, such as club races, food delivery and guided tours. `route.ts` finds the way and `arrow.ts` points at it.
- `src/play/growth.ts` and `clubs.ts`: levels, skills, health, clubs and their gear.
- `src/play/acts`: activities with their own camera, such as busking, sepak raga, the tower jump and the indoor jobs. `index.ts` lists their medals and pay.
- `src/ui`: on-screen buttons, menus and map. `src/core/screen.ts` keeps the game sideways.
- `tools/models`: where the 3D models come from. People, clothes, hair and crafts are sculpted in code (`people.mjs`, `props.mjs`); vehicles and street furniture are [Sculta](https://github.com/wrong-nebula/sculta) solids (`sculta/`, exported to `glb/`). `npm run models` shrinks them for phones and writes `public/models`.
- `tests/playtest.js`: an automated play-through. With `npm run dev` open, run this in the browser console: `(await import('/tests/playtest.js')).all()`

No models, pictures or sounds were downloaded or bought. Everything is made here.

## Publish

`npm run deploy` builds the game and pushes it to the `gh-pages` branch. In the repository settings, Pages must be set to serve that branch.

Built with [Three.js](https://threejs.org) and [Vite](https://vite.dev) (MIT). Fonts: Bungee, Baloo 2 and Overpass (SIL Open Font License). Sculta is only needed to change the vehicle and furniture models, not to play or build.
