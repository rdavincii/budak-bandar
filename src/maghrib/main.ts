import '@fontsource/bangers';
import '@fontsource/patrick-hand';
import '@fontsource/permanent-marker';
import * as THREE from 'three';
import { fit, holdWide, view } from '../core/screen';
import { Bunyi } from './bunyi';
import { loadCast } from './cast';
import { Game } from './game';
import { daylight, FAR, NEAR, Press, sky, U } from './ink';
import { build } from './kampung';
import { Pad } from './pad';
import { brush, clouds, textures } from './paint';
import { skyline } from './skyline';
import { Ui } from './ui';

const ui = new Ui(), canvas = document.getElementById('view') as HTMLCanvasElement, q = <T extends HTMLElement>(s: string) => ui.root.querySelector<T>(s)!;
/* Sizes follow the game's own height: on an upright phone the page is drawn sideways, so vh would be wrong. */
const room = () => { fit(); document.body.style.setProperty('--vh', `${view.h / 100}px`); document.body.classList.toggle('low', view.h < 350); };
room();
/** Lets the loading line show between heavy steps, without waiting for a tab that is not on screen. */
const next = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 60); });
await Promise.all([loadCast(), ...['Bangers', '"Permanent Marker"', '"Patrick Hand"'].map((f) => document.fonts.load(`40px ${f}`))]);
await next();
const press = new Press(canvas), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 2, NEAR, FAR);
U.uTex.value = textures(press.renderer.capabilities.getMaxAnisotropy());
await next();
U.uBrush.value = brush();
U.uSky.value = clouds();
await next();
const world = build();
scene.add(world.group, skyline(), sky());
const snd = new Bunyi(), pad = new Pad(q('#zone'), q('#base'), q('#knob'), q('#look'));
pad.bind(q('#jump'), 'lompat');
pad.bind(q('#dash'), 'pecut');
pad.bind(q('#use'), 'guna');
let wide = false;
pad.onTouch = () => { snd.wake(); if (!wide) (wide = true), holdWide(); };
const game = new Game(press, scene, cam, world, ui, pad, snd);

/* Sharpness follows the phone: start modest, climb if there is room, drop at once if there is not. */
const best = Math.min(devicePixelRatio || 1, 2);
press.scale = Math.min(best, 1.5);
const size = () => { room(); press.size(view.w, view.h); cam.aspect = view.w / view.h; cam.updateProjectionMatrix(); };
size();
addEventListener('resize', size);
screen.orientation?.addEventListener('change', () => setTimeout(size, 60));
daylight(0.4);
press.bake(scene, new THREE.Vector3(-92, 0, 105), 150);
let last = 0, sum = 0, n = 0, good = 0;
const frame = (now: number) => {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
  last = now;
  U.uT.value = now / 1000;
  game.update(dt);
  press.render(scene, cam, game.fig.root.position);
  if (document.hidden) return;
  sum += dt; n++;
  if (n >= 50) {
    const ms = (sum / n) * 1000;
    sum = n = 0;
    if (ms > 25) press.lite = true;
    if (ms > 25 && press.scale > 0.8) (press.scale = Math.max(0.8, press.scale - (ms > 36 ? 0.3 : 0.15))), size(), (good = -4);
    else if (ms < 17.6 && press.scale < best && ++good > 3) (press.scale = Math.min(best, press.scale + 0.15)), size(), (good = 0);
  }
};
requestAnimationFrame(frame);
ui.ready();
if (import.meta.env.DEV) Object.assign(window, { G: game, press, cam, scene, world, U, view });
