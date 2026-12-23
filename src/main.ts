import '@fontsource/bungee/400.css';
import '@fontsource-variable/baloo-2/wght.css';
import '@fontsource-variable/overpass/wght.css';
import './style.css';
import { fit } from './core/screen';
import { Game } from './game';
import { loadModels } from './world/models';

fit();
addEventListener('resize', fit);
const ui = document.getElementById('ui')!;
const canvas = document.getElementById('view') as HTMLCanvasElement;
ui.innerHTML = `<div id="load"><h1>Budak Bandar</h1><div class="road"><i></i></div><p>Building Kuala Lumpur</p></div>`;
const loadEl = document.getElementById('load')!;
const bar = loadEl.querySelector<HTMLElement>('i')!;

async function boot() {
  const models = Promise.all(['people', 'solids'].map((n) => loadModels(`${import.meta.env.BASE_URL}models/${n}.bin`)));
  // Signs are painted onto canvases, so their font has to be ready first.
  await Promise.race([
    Promise.all([document.fonts.load('800 38px "Overpass Variable"'), document.fonts.load('400 40px Bungee'), document.fonts.load('700 16px "Baloo 2 Variable"')]),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  await models;
  const game = new Game(canvas, ui);
  (window as never as { game: Game }).game = game;
  await game.start((p) => (bar.style.width = `${Math.round(p * 100)}%`));
  bar.style.width = '100%';
  loadEl.classList.add('done');
  setTimeout(() => loadEl.remove(), 500);
}
boot().catch((e: unknown) => {
  console.error(e);
  const p = loadEl.querySelector('p')!;
  p.textContent = 'The game could not start. It needs WebGL 2: try an up-to-date Chrome, Safari or Firefox, and close other heavy tabs.';
});

if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
