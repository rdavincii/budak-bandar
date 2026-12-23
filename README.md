# Budak Bandar

A free 3D game for phone browsers. You are a city boy let loose in a pocket-sized Kuala Lumpur: skate, cycle, race go-karts, join KL Car Free Morning, eat, ride the train and photograph the landmarks. Ten missions from the neighbours, three small jobs a day and a login bonus keep the wallet moving.

The game is played in landscape. Android goes full screen and locks sideways; on an iPhone, or with rotation lock on, the page is drawn sideways so you just turn the phone.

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
| Skateboard on or off, brake | Green or red button | Q |
| Eat, shop, race, ride, say hi | Yellow prompt | E |
| Follow the mission | Tap the mission card | Click it |
| Photo, map, pause | Blue button, round map, pause | C, M, Esc |

## Where things are

- `src/world`: the city. `layout.ts` holds the map, landmarks and activity spots; `landmarks.ts` builds each landmark; `surface.ts` paints the asphalt, brick, grass, water and sky.
- `src/play`: the boy, skating and cycling, karts, tricks, missions (`goals.ts`), daily jobs (`daily.ts`), outfits and food (`items.ts`).
- `src/ui`: on-screen buttons, menus and map. `src/core/screen.ts` keeps the game sideways.
- `tools/models`: where the 3D models come from. People, clothes and hair are sculpted in code (`people.mjs`); vehicles and street furniture are [Sculta](https://github.com/wrong-nebula/sculta) solids (`sculta/`, exported to `glb/`). `npm run models` shrinks them for phones and writes `public/models`.
- `tests/playtest.js`: an automated play-through. With `npm run dev` open, run this in the browser console: `(await import('/tests/playtest.js')).all()`

No models, pictures or sounds were downloaded or bought. Everything is made here.

## Publish

`npm run deploy` builds the game and pushes it to the `gh-pages` branch. In the repository settings, Pages must be set to serve that branch.

Built with [Three.js](https://threejs.org) and [Vite](https://vite.dev) (MIT). Fonts: Bungee, Baloo 2 and Overpass (SIL Open Font License). Sculta is only needed to change the vehicle and furniture models, not to play or build.
