import type { Game } from '../game';
import type { SaveData } from '../core/save';
import { fares } from '../play/cab';
import { join, type Club } from '../play/clubs';
import { bagSize } from '../play/growth';
import { good, MENUS } from '../play/items';
import { BestLine, ClubRace, CopyMe } from '../play/street';
import { heal } from '../play/growth';
import { placeName, type Spot, SPOTS } from '../world/layout';
import { MapView, mapBody } from './mapview';
import { medal, rm } from './menu';
import { clubBody, foodBody, martBody, phoneBody, profileBody, rideBody, type Page } from './profile';

/** His phone: everything he can do from wherever he is standing. */
export function phone(g: Game) {
  g.input.reset();
  g.sound.play('ui');
  g.menu.show({
    title: 'Telefon', tint: '#1c4fa0', cls: 'phone', body: phoneBody(g.save, g.way ? `To ${g.way.name}` : 'Pick a place'),
    onClick: (d) => {
      if (d.do === 'ride') g.way ? ride(g, g.way) : map(g, 'Where to? Tap a place, then Order a ride.');
      else if (d.do === 'map') map(g);
      else if (d.do === 'bike') g.rideOwn();
      else if (d.do === 'acts') g.showActs();
      else if (d.do === 'album') g.showAlbum();
      else profile(g, d.do as Page);
    },
  });
}

export function profile(g: Game, page: Page) {
  g.input.reset();
  g.menu.show({
    title: 'Profil', tint: '#1f7a6d', body: profileBody(g.save, page, g.pics, g.faces),
    onClick: (d) => {
      if (d.do === 'page') profile(g, d.id as Page);
      else if (d.do === 'use') g.useItem(d.id!);
      else if (d.do === 'bike') g.rideOwn();
      else if (d.do === 'go') g.guide(d.id!);
    },
  });
}

/** The big map. Drag, pinch and tap; then follow the arrow or send for a car. */
export function map(g: Game, tip = '') {
  const p = g.player, dark = g.world.sky.night > 0.35;
  let to: { x: number; z: number; name: string } | null = null;
  g.input.reset();
  g.sound.play('ui');
  const choose = (x: number, z: number, s: Spot | null) => {
    to = s ? { x: s.x, z: s.z, name: s.name } : { x: Math.max(-415, Math.min(415, x)), z: Math.max(-355, Math.min(355, z)), name: placeName(x, z) };
    const el = g.menu.el.querySelector<HTMLElement>('.picked')!, f = fares(g.save, p.pos.x, p.pos.z, to.x, to.z);
    el.hidden = false;
    el.querySelector('b')!.textContent = to.name;
    el.querySelector('small')!.textContent = `${f.far >= 1000 ? `${(f.far / 1000).toFixed(1)} km` : `${Math.round(f.far)} m`} by road, ride from ${rm(f.taxi)}`;
    el.scrollIntoView({ block: 'nearest' });
    view.mark = to;
    view.soon();
    g.sound.play('ui');
  };
  g.menu.show({
    title: 'Peta KL', tint: '#0b5d3a', cls: 'mapboard', body: mapBody(dark),
    onClick: (d) => {
      if (d.do === 'in') view.zoom(1.5), view.soon();
      else if (d.do === 'out') view.zoom(1 / 1.5), view.soon();
      else if (d.do === 'here') view.go(p.pos.x, p.pos.z);
      else if (d.do === 'spot') {
        const s = SPOTS.find((q) => q.id === d.spot)!;
        view.go(s.x, s.z);
        choose(s.x, s.z, s);
      } else if (!to) return;
      else if (d.do === 'walk') (g.menu.hide(), g.setWay(to), g.hud.toast(to.name, 'Follow the arrow and the green line.', 'good', 2200));
      else if (d.do === 'ride') ride(g, to);
    },
  });
  const view: MapView = new MapView(g.menu.el.querySelector<HTMLCanvasElement>('#big')!, g.world.track, () => ({ me: { x: p.pos.x, z: p.pos.z, a: p.heading }, way: g.way, path: g.line?.g.pts ?? null, photos: g.save.photos, dark, slow: (x, z) => g.world.traffic.slow(x, z) }), choose);
  if (tip) g.hud.toast(tip, '', 'info', 2600);
}

export function ride(g: Game, to: { x: number; z: number; name: string }) {
  const f = fares(g.save, g.player.pos.x, g.player.pos.z, to.x, to.z);
  if (f.far < 60) return void (g.menu.hide(), g.hud.toast('That is just round the corner', 'Walk lah, good for you.'), g.setWay(to));
  g.menu.show({ title: 'Order a ride', tint: '#0c7d34', body: rideBody(to.name, f.far, f.app, f.taxi, g.save), onClick: (d) => g.callCab(d.do === 'taxi' ? 'taxi' : 'app', to, d.do === 'taxi' ? f.taxi : f.app) });
}

export function club(g: Game, c: Club) {
  const s = g.save;
  g.menu.show({
    title: c.name, tint: c.tint, body: clubBody(s, c, g.pics, g.faces),
    onClick: (d) => {
      if (d.do === 'join') {
        if (s.rm < c.fee) return g.broke();
        g.earn(-c.fee);
        join(s, c.id);
        g.sound.play('win');
        g.xp(25);
        g.goal('kelab');
        g.flushSave();
        club(g, c);
      } else if (d.do === 'go') {
        const q = c.sessions.find((x) => x.id === d.id)!;
        g.menu.hide();
        g.startStreet(() => (q.kind === 'race' ? new ClubRace(g, c, q) : q.kind === 'line' ? new BestLine(g, c, q) : new CopyMe(g, c, q)));
      } else if (d.do === 'gear') {
        const key = `${c.slot}:${d.id}`;
        g.buyGear(c.slot, d.id!, key);
        club(g, c);
      }
    },
  });
}

export function food(g: Game, spot: Spot) {
  const s = g.save, list = MENUS[spot.id];
  g.menu.show({
    title: spot.name, tint: '#a35a0c', body: foodBody(list, s, g.pics),
    onClick: (d) => {
      const f = list[Number(d.i)];
      if (s.rm < f.price) return g.broke();
      g.earn(-f.price);
      g.job('eat');
      g.goal('eat');
      if (d.do === 'pack') {
        s.bag[f.id] = (s.bag[f.id] ?? 0) + 1;
        g.sound.play('buy');
        g.hud.toast(`${f.name} packed`, 'It is in your bag for later.', 'good', 1800);
        g.flushSave();
        return food(g, spot);
      }
      g.menu.hide();
      g.player.emote = 'eat';
      g.player.speed = 0;
      g.xp(3);
      g.take({ ...f, hp: f.hp ?? 5 });
    },
  });
}

export function mart(g: Game, name: string) {
  const s = g.save;
  g.menu.show({
    title: name, tint: '#b9480f', body: martBody(s, g.pics),
    onClick: (d) => {
      const t = good(d.id!)!;
      if (s.rm < t.price) return g.broke();
      if (Object.values(s.bag).reduce((a, b) => a + b, 0) >= bagSize(s)) return;
      g.earn(-t.price);
      s.bag[t.id] = (s.bag[t.id] ?? 0) + 1;
      g.sound.play('buy');
      g.flushSave();
      mart(g, name);
    },
  });
}

export function home(g: Game) {
  const s = g.save;
  g.menu.show({
    title: 'Rumah', tint: '#1f7a6d',
    body: `<p>Third floor, no lift, best view of the car park. Mak is not home yet.</p><div class="tiles three">
      <button data-do="sleep"><b>Tidur</b><small>Wake up at 7 tomorrow. Health and energy full.</small></button>
      <button data-do="nap"><b>Baring sekejap</b><small>Two hours. Energy +60, health +30.</small></button>
      <button data-do="wear"><b>Wardrobe</b><small>Change clothes, shoes and boards.</small></button></div>`,
    onClick: (d) => {
      g.menu.hide();
      if (d.do === 'wear') return g.showWear('top', false, 'Wardrobe');
      g.fade(() => {
        const k = g.world.sky, all = d.do === 'sleep';
        if (all) k.setTime((k.hour < 6 ? k.day : k.day + 1) % 7, 7);
        else k.clock += 2;
        heal(s, all ? 100 : 30);
        g.feed(all ? 100 : 60);
        g.player.stam = g.player.fit.stam;
        if (all) g.goal('tidur');
        g.hud.toast(all ? 'Selamat pagi!' : 'Segar!', all ? `${k.label}. Fully rested.` : 'Much better.', 'good');
        g.flushSave();
      });
    },
  });
}

/** The two jobs that happen out in the city. */
export const streetJob = (s: SaveData, id: string) => (id === 'rider'
  ? `<p>Three orders through the evening jam. Collect the food, then follow the arrow and the green line to the building.</p>
    <dl class="tricks"><dt>Jam</dt><dd>Ride between the lanes. Every five cars passed cleanly pays extra</dd><dt>Bumps</dt><dd>Shake the food, and the tip with it</dd><dt>The note</dt><dd>Says <b>guard house</b> or <b>front door</b>. Leave it at the right one</dd><dt>Speed</dt><dd>Kilat, Cepat or on time: faster means bigger tips</dd></dl>
    <p><b>Time challenge:</b> a fifth less time on every order, tips up by 40%, and up to RM 20 more for a fast shift.${s.best['rider-race'] ? ` Your record: ${Math.floor(s.best['rider-race'] / 60)}:${String(Math.floor(s.best['rider-race'] % 60)).padStart(2, '0')}.` : ''}</p>`
  : `<p>Three tourists, three sights. Follow the arrow, but do not run off without them, and answer whatever they ask when you get there.</p>
    <p>Right answers lift their mood, and a good mood means good tips.</p>`) + `<p class="targets">${medal(s.medals['kerja-' + id] ?? 0)}${s.work[id] ? ` ${s.work[id].n} shift${s.work[id].n > 1 ? 's' : ''}, best pay ${rm(s.work[id].best)}` : ' First shift. Good luck!'}</p>`;
