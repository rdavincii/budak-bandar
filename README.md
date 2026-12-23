# Budak Bandar

A free 3D game for phone browsers. You are a city boy let loose in a pocket-sized Kuala Lumpur: skate, cycle, ride an electric scooter, race go-karts, join KL Car Free Morning, eat, ride the train and photograph the landmarks. Eighteen missions from the neighbours, three small jobs a day and a login bonus keep the wallet moving.

## Things to do

| Activity | Where | What you do |
|---|---|---|
| Batik painting | Studio Batik, Pasar Seni | Mix three dyes and fill in the wax lines. Copy an order, or paint your own and wear it |
| Busking | Kasturi Walk | Play guitar with a kompang player, three original tunes |
| Haggling | Kasturi Walk stalls | Bargain for three gifts; every seller has a soft spot |
| KL Tower Jump | Foot of Menara KL | Fall, open the canopy, steer through rings, land on Dataran Merdeka |
| Sepak raga | Kampung Baru | Keep the rattan ball off the ground |
| Swan boats | Taman Tasik Perdana | Pedal round the lake and clear 14 bottles |
| Teh tarik contest | Mamak Bukit Bintang | Pull it high without missing the mug |
| e-Skuter | Six purple stands | RM 3 to rent. Park it anywhere, ride it again or hand it back at any stand |
| Enjoy the view | On any train | Slows the train and moves you to the front window, with the landmarks named as they pass |
| Skate jam, go-kart race, car free lap | Taman Skate, TRX, Jalan Ampang | Medals for score, place and time |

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
| Jump, ollie, drift | Yellow button | Space |
| Trick (hold a direction for others) | Orange button | F |
| Boost on the skateboard | Red button | R |
| Skateboard on or off, park the scooter, brake | Green or red button | Q |
| Eat, shop, race, ride, say hi | Yellow button on the right, when something is in reach | E |
| Follow the mission | Tap the mission card | Click it |
| Photo, map, pause | Blue button, round map, pause | C, M, Esc |

## Where things are

- `src/world`: the city. `layout.ts` holds the map, landmarks and activity spots; `landmarks.ts` builds each landmark; `surface.ts` paints the asphalt, brick, grass, water and sky.
- `src/play`: the boy, skating and cycling, karts, tricks, missions (`goals.ts`), daily jobs (`daily.ts`), outfits and food (`items.ts`).
- `src/play/acts`: busking, sepak raga, the tower jump, swan boats and teh tarik, plus the rules for batik and haggling. `index.ts` lists their medals and pay.
- `src/ui`: on-screen buttons, menus and map. `src/core/screen.ts` keeps the game sideways.
- `tools/models`: where the 3D models come from. People, clothes, hair and crafts are sculpted in code (`people.mjs`, `props.mjs`); vehicles and street furniture are [Sculta](https://github.com/wrong-nebula/sculta) solids (`sculta/`, exported to `glb/`). `npm run models` shrinks them for phones and writes `public/models`.
- `tests/playtest.js`: an automated play-through. With `npm run dev` open, run this in the browser console: `(await import('/tests/playtest.js')).all()`

No models, pictures or sounds were downloaded or bought. Everything is made here.

## Publish

`npm run deploy` builds the game and pushes it to the `gh-pages` branch. In the repository settings, Pages must be set to serve that branch.

Built with [Three.js](https://threejs.org) and [Vite](https://vite.dev) (MIT). Fonts: Bungee, Baloo 2 and Overpass (SIL Open Font License). Sculta is only needed to change the vehicle and furniture models, not to play or build.
