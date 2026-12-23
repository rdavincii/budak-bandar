/**
 * Automated play-through, run inside the game page during development:
 *   const t = await import('/tests/playtest.js'); await t.all();
 * It drives the real game code with simulated thumb input, faster than real time.
 */
const g = window.game;
const DT = 1 / 60;
const pad = { x: 0, y: 0 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const layout = await import('/src/world/layout.ts');

export function hook() {
  g.renderer.setAnimationLoop(null);
  g.input.poll = () => {
    g.input.x = pad.x;
    g.input.y = pad.y;
  };
  g.world.rain.force = 0;
  g.brief = g.party = 0;
  if (g.state === 'title') g.begin();
  g.menu.hide();
}
export function unhook() {
  delete g.input.poll;
  g.last = performance.now();
  g.renderer.setAnimationLoop((n) => g.frame(n));
}
function tick() {
  g.input.poll();
  if (!g.menu.open) g.step(DT);
  g.input.flush();
}
export function run(sec, fn = () => {}) {
  for (let i = 0; i < sec / DT; i++) {
    if (fn(i * DT, i) === false) return i * DT;
    tick();
    const p = g.player.pos;
    if (![p.x, p.y, p.z, g.player.speed, g.player.heading, g.camera.position.x, g.camera.position.y].every(Number.isFinite)) throw new Error('NaN at ' + JSON.stringify(g.debug()));
    if (p.y < -0.5 && !g.act?.run.indoors) throw new Error('Under the ground ' + JSON.stringify(g.debug()));
  }
  return sec;
}
/** Point the stick at a world direction, whatever the camera is doing. */
export function aim(x, z, power = 1) {
  const p = g.player.pos, w = Math.atan2(x - p.x, z - p.z), d = wrap(w - g.yaw);
  pad.x = -Math.sin(d) * power;
  pad.y = Math.cos(d) * power;
}
const stop = () => (pad.x = pad.y = 0);
const press = (a) => (g.input.press(a), g.input.release(a));
const click = (sel) => {
  const e = document.querySelector(sel);
  if (!e) throw new Error('Missing ' + sel + ' in menu ' + g.menu.el.dataset.title);
  e.click();
};
const freshSave = () => {
  Object.assign(g.save, { rm: 200, energy: 100, health: 100, xp: 0, fit: { run: 0, ride: 0, skate: 0 }, bag: {}, clubs: {}, work: {}, coins: [], photos: {}, medals: {}, best: {}, done: [], told: [], owned: ['top:tee', 'head:none', 'low:jeans', 'shoe:kasut', 'board:maple', 'bike:sewa', 'kart:red'] });
  g.collected.clear();
  g.world.rain.force = 0;
};

const need = (ok, what) => { if (!ok) throw new Error(what); };
/* Can a walker get everywhere that matters? */
let cells = null;
export function flood() {
  if (cells) return cells;
  const c = g.world.col, X = 430, Z = 370, W = 2 * X + 1, seen = new Map(), key = (x, z, y) => (x + X + (z + Z) * W) * 4 + Math.min(3, Math.round(y / 2.4));
  const s = layout.START_POS, q = [[Math.round(s.x), Math.round(s.z), c.ground(s.x, s.z, 0.3, 0.5)]];
  seen.set(key(...[q[0][0], q[0][1], q[0][2]]), q[0]);
  for (let i = 0; i < q.length; i++) {
    const [x, z, y] = q[i];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (Math.abs(nx) > X || Math.abs(nz) > Z) continue;
      const mx = x + dx / 2, mz = z + dz / 2, my = c.ground(mx, mz, y, 0.5), ny = c.ground(nx, nz, my, 0.5);
      if (c.raw(nx, nz) > my + 0.5 && ny < c.raw(nx, nz) - 0.5 && my > ny - 0.1) continue; // blocked by a ledge or deck
      if (c.inside(nx, ny + 0.35, nz, 0.36) || c.inside(mx, my + 0.35, mz, 0.36)) continue;
      const k = key(nx, nz, ny);
      if (seen.has(k)) continue;
      const n = [nx, nz, ny];
      seen.set(k, n);
      q.push(n);
    }
  }
  return (cells = q);
}
export function reach() {
  const q = flood(), bad = [];
  const near = (x, z, y, r) => q.some((c) => Math.hypot(c[0] - x, c[1] - z) < r && Math.abs(c[2] - y) < 1.4);
  for (const s of layout.SPOTS) if (!near(s.x, s.z, g.world.col.ground(s.x, s.z, 0.3, 0.5), 2.2)) bad.push('spot ' + s.id);
  g.world.coins.forEach((c, i) => near(c.x, c.z, c.y - 0.85, 1.1) || bad.push(`coin ${i} at ${c.x.toFixed()},${c.y.toFixed(1)},${c.z.toFixed()}`));
  return { cells: q.length, coins: g.world.coins.length, bad };
}
/** For each landmark, find somewhere reachable where a normal 1x photo counts. */
export async function photos() {
  const { spotLandmark } = await import('/src/play/photo.ts');
  const q = flood(), cam = g.camera.clone(), out = {};
  cam.aspect = 844 / 390;
  cam.fov = 62;
  cam.updateProjectionMatrix();
  for (const l of layout.LANDMARKS) {
    let hits = 0, ex = null, tried = 0;
    for (let i = 0; i < q.length; i += 211) {
      const [x, z, y] = q[i], f = l.focus[0], d = Math.hypot(f[0] - x, f[2] - z);
      if (d > l.max || d < 12) continue;
      tried++;
      cam.position.set(x, y + 1.6, z);
      cam.lookAt(f[0], f[1], f[2]);
      cam.updateMatrixWorld();
      if (spotLandmark(cam, g.world.col, 1)?.id === l.id) {
        hits++;
        ex ??= [x, z];
      }
    }
    out[l.id] = `${hits}/${tried}` + (ex ? ` e.g. ${ex}` : '');
  }
  return out;
}

export function controls() {
  freshSave();
  const p = g.player, r = {};
  p.setMode('walk');
  p.place(0, 0, 0);
  g.yaw = 0;
  g.sinceDrag = -99;
  pad.y = 1;
  run(1);
  r.forwardIsNorthToSouth = p.pos.z > 3.2 && Math.abs(p.pos.x) < 1;
  p.place(0, 0, 0);
  pad.y = 0;
  pad.x = 1;
  run(1);
  // Looking along +z, the right of the screen is -x.
  r.rightIsScreenRight = p.pos.x < -3.2;
  stop();
  run(0.5);
  r.stops = p.speed === 0;
  // Tapping Lari: faster taps, faster pace, emptier lungs. Training lifts all of it.
  const dash = (gap, sec) => {
    p.place(-240, 0, Math.PI / 2);
    g.yaw = Math.PI / 2;
    p.stam = 999;
    let n = 0, v = 0;
    run(sec, (t) => {
      aim(400, 0);
      if (Math.floor(t / gap) !== n) (n = Math.floor(t / gap)), press('jump');
      v = Math.max(v, p.speed);
    });
    return [+v.toFixed(1), Math.round(p.stam)];
  };
  p.setMode('walk');
  r.jog = dash(0.42, 3);
  r.sprint = dash(0.17, 3);
  g.save.fit.run = 60;
  run(0.1);
  r.trained = dash(0.17, 3);
  g.save.fit.run = 0;
  stop();
  run(4);
  need(r.sprint[0] > r.jog[0] + 1 && r.trained[0] > r.sprint[0] + 0.8, 'Running faster does not work ' + JSON.stringify(r));
  for (const m of ['walk', 'skate', 'bike']) {
    p.setMode(m);
    p.place(-240, 0, Math.PI / 2);
    g.yaw = Math.PI / 2;
    pad.y = 1;
    g.save.energy = 100;
    let v = 0;
    run(6, () => void (v = Math.max(v, p.speed)));
    r[m] = +v.toFixed(1);
    stop();
  }
  p.setMode('walk');
  return r;
}

export function skating() {
  const p = g.player, r = { tricks: [], banks: [], bails: 0, grinds: 0 };
  const on = [p.onTrick, p.onBank, p.onBail];
  p.onTrick = (n, c) => (r.tricks.push(n), on[0](n, c));
  p.onBank = (s, n) => (r.banks.push(`${s} x${n.length}`), on[1](s, n));
  p.onBail = () => (r.bails++, on[2]());
  p.setMode('skate');
  // Every flip on flat ground must land when started from an ollie.
  g.save.xp = 9000;
  for (const f of ['up', 'right', 'left', 'down', 'ul', 'ur', 'dl', 'dr', 'tap']) {
    p.place(-240, 0, Math.PI / 2);
    g.yaw = Math.PI / 2;
    pad.x = 0;
    pad.y = 1;
    run(1.5);
    g.input.flick = f;
    run(1.3);
  }
  need(new Set(r.tricks).size >= 8, 'Tricks missing: ' + r.tricks.join());
  r.flat = r.tricks.splice(0).join(', ') + ` | bails ${r.bails}`;
  r.bails = 0;
  // Quarter pipe: does it launch, and does the skater come back into the park?
  p.place(-10, -200, Math.PI);
  g.yaw = Math.PI;
  let top = 0, out = 0;
  run(20, () => void ((pad.y = 1), (top = Math.max(top, p.pos.y)), (out = Math.max(out, Math.abs(p.pos.z + 180)))));
  r.quarterTop = +top.toFixed(2);
  r.quarter = `furthest from park centre ${out.toFixed(1)}m, tricks ${r.tricks.splice(0).join(', ')}, bails ${r.bails}`;
  r.bails = 0;
  // Kicker gap and rails
  const line = (x, z, a, jumpAt, name) => {
    p.place(x, z, a);
    g.yaw = a;
    pad.x = 0;
    pad.y = 1;
    let j = false, gr = false, h = 0;
    run(3.4, () => {
      if (!j && jumpAt && jumpAt(p.pos)) (j = true), press('jump');
      gr ||= !!p.grind;
      h = Math.max(h, p.pos.y);
    });
    if (gr) r.grinds++;
    r[name] = `${gr ? 'grind' : 'no grind'}, top ${h.toFixed(2)}`;
  };
  line(-52 + 6, -182, Math.PI / 2, null, 'kicker');
  line(24, -219, 0, (q) => q.z > -204.6, 'rail');
  line(28, -192, 0, (q) => q.z > -178.5, 'ledgeStraightOn');
  line(27.1, -192, 0, (q) => q.z > -178, 'ledgeEdge');
  line(0, -200, 0, (q) => q.z > -187, 'funbox');
  stop();
  run(1);
  [p.onTrick, p.onBank, p.onBail] = on;
  return r;
}

const Street = await import('/src/play/street.ts');
const begin = async (make) => (g.menu.hide(), g.street && g.leaveStreet(), g.startStreet(make), await sleep(420), g.street);
/** Runs or rides a course along its own guide line. */
function follow(st, tap = 0.26, max = 400) {
  let n = 0;
  return run(max, (t) => {
    if (g.street !== st || g.menu.open) return false;
    aim(st.guide.aim.x, st.guide.aim.z);
    if (g.player.mode === 'walk' && Math.floor(t / tap) !== n && ((n = Math.floor(t / tap)), g.player.stam > 16)) press('jump');
  });
}
const outcome = () => {
  const m = { menu: g.menu.el.dataset.title, text: g.menu.el.querySelector('.body')?.innerText.replace(/\s+/g, ' ').slice(0, 110), open: g.menu.open };
  g.menu.hide();
  g.player.setMode('walk');
  return m;
};
export async function carFree(mode = 'walk') {
  freshSave();
  const st = await begin(() => new Street.CarFree(g, mode)), took = follow(st);
  stop();
  const o = { took: +took.toFixed(1), time: st.t.toFixed(1), ...outcome() };
  need(o.open, 'Car Free Morning never finished');
  return o;
}
export async function jam(every = 1.5) {
  freshSave();
  const st = await begin(() => new Street.Jam(g)), p = g.player;
  let next = 0;
  run(90, (t) => {
    if (g.street !== st) return false;
    // A clumsy beginner: ride circles and flick a trick every second and a half.
    aim(Math.sin(t * 0.32) * 26, -180 + Math.cos(t * 0.32) * 26);
    if (t > next && p.grounded && p.speed > 4) (next = t + every), (g.input.flick = ['up', 'left', 'right'][Math.floor(t) % 3]);
  });
  stop();
  const o = { score: st.score, medal: g.save.medals.jam ?? 0, ...outcome() };
  need(o.open && o.score > 0, 'The jam went wrong ' + JSON.stringify(o));
  return o;
}
/** Every club: too weak to join, then every session played to its end. */
export async function clubs() {
  const C = await import('/src/play/clubs.ts'), out = [];
  freshSave();
  for (const c of C.CLUB_LIST) {
    g.save.fit[c.skill] = 45;
    C.join(g.save, c.id);
    for (const q of c.sessions) {
      const st = await begin(() => (q.kind === 'race' ? new Street.ClubRace(g, c, q) : q.kind === 'line' ? new Street.BestLine(g, c, q) : new Street.CopyMe(g, c, q)));
      if (q.kind === 'race') follow(st, 0.24, 300);
      else run(300, (t, i) => {
        if (g.street !== st || g.menu.open) return false;
        aim(Math.sin(t * 0.32) * 24, -180 + Math.cos(t * 0.32) * 24);
        if (i % 75 === 0 && (q.kind === 'line' || t < 70)) g.input.flick = ['up', 'left', 'right', 'down', 'ul', 'ur', 'dl', 'dr'][(i / 75) % 8];
      });
      stop();
      const o = outcome();
      need(o.open, q.id + ' never finished');
      out.push(q.id + ': ' + o.text);
    }
  }
  return out;
}
/** Food rider: every order picked up and handed over, in the evening jam. */
export async function rider(race = false) {
  await import('/tests/look.js');
  // This very copy of the module: a second one would hold the thumb stick of nobody
  window.T = await import(/* @vite-ignore */ import.meta.url);
  window.g = g;
  freshSave();
  g.world.sky.setTime(1, 17.4);
  const st = await begin(() => new Street.Rider(g, race)), log = [];
  run(3);
  for (let i = 0; i < 6 && g.street === st; i++) {
    const a = window.weave(150, () => st.loaded), b = window.weave(170, () => !!st.use());
    aim(g.player.pos.x, g.player.pos.z, 0);
    stop();
    log.push(`${st.order.to.name} ${a.toFixed(0)}+${b.toFixed(0)} s, left ${st.left.toFixed(0)}, food ${st.food}`);
    need(st.use(), `Never reached the drop: ${log.join('; ')} at ${g.player.pos.x.toFixed()},${g.player.pos.z.toFixed()} ${g.player.mode} loaded ${st.loaded}`);
    run(0.4);
    press('use');
    run(1.2);
  }
  await sleep(900);
  const o = outcome();
  need(o.open, 'The shift never ended');
  return { log, ...o, health: Math.round(g.save.health) };
}
/** Tour guide: walk there slowly with three visitors, answer everything right. */
export async function tour() {
  freshSave();
  g.world.sky.setTime(1, 10);
  const st = await begin(() => new Street.Tour(g)), seen = [];
  run(700, () => {
    if (g.street !== st || g.menu.open) return false;
    if (st.ask) {
      if (!st.ask.wait) seen.push(st.stops[st.stop_].l.id), st.answer(st.ask.order.indexOf(0));
      return void stop();
    }
    const to = st.aim(), q = g.line && Math.hypot(to.x - g.player.pos.x, to.z - g.player.pos.z) > 15 ? g.line.g.aim : to;
    aim(q.x, q.z, 0.75);
  });
  stop();
  const o = { seen, ...outcome() };
  need(seen.length === 3 && o.open, 'Tour stopped early ' + JSON.stringify(o));
  return o;
}

export async function kart(skill = 1) {
  g.startKart();
  await sleep(420);
  const T = g.world.track, laps = [];
  const on = g.race.onLap;
  g.race.onLap = (l, t) => (laps.push(+t.toFixed(1)), on(l, t));
  let vmax = 0, offs = 0, n = 0, place = 0;
  const took = run(260, () => {
    if (!g.race || g.menu.open) return false;
    const k = g.race.me;
    const i = T.nearest(k.x, k.z, k.idx), look = Math.round(9 + k.v * 0.55), [x, z] = T.at(i + look, 0);
    const d = wrap(Math.atan2(x - k.x, z - k.z) - k.a);
    pad.x = Math.max(-1, Math.min(1, -d * 2.6)) * skill;
    vmax = Math.max(vmax, k.v);
    offs += k.off > 0 ? 1 : 0;
    n++;
    place = g.race.place;
  });
  stop();
  const o = { took: +took.toFixed(1), laps, vmax: +vmax.toFixed(1), offPct: Math.round((offs / n) * 100), place, menu: g.menu.el.dataset.title, text: g.menu.el.querySelector('.body')?.innerText.replace(/\s+/g, ' ').slice(0, 260) };
  if (g.menu.open) click('[data-do=done]');
  await sleep(500);
  o.after = g.debug().state;
  return o;
}

export async function rail() {
  const S = layout.STATIONS, out = [];
  for (let i = 0; i < S.length; i++) {
    const a = S[i], b = S[(i + 3) % S.length];
    g.save.rm = 50;
    g.player.place(a.ex, a.ez, 0);
    run(0.2);
    const label = document.querySelector('#use span').textContent;
    press('use');
    run(0.1);
    if (!g.menu.open) {
      out.push(`${a.id}: no menu (${label})`);
      continue;
    }
    click(`[data-id="${b.id}"]`);
    await sleep(420);
    const t = run(60, () => (g.ride ? undefined : false));
    await sleep(420);
    run(0.3);
    const p = g.player.pos, stuck = g.world.col.inside(p.x, p.y + 0.4, p.z, 0.3);
    pad.y = 1;
    const x = p.x, z = p.z;
    run(1);
    stop();
    out.push(`${a.id} to ${b.id}: ${t.toFixed(1)}s, ${g.state}, ${Math.hypot(x - b.ex, z - b.ez).toFixed(1)}m from door, moved ${Math.hypot(p.x - x, p.z - z).toFixed(1)}${stuck ? ' STUCK' : ''}`);
  }
  return out;
}

export async function errands() {
  const out = [];
  freshSave();
  g.save.rm = 500;
  g.save.health = 60;
  for (const s of layout.SPOTS.filter((q) => ['food', 'shop', 'bike'].includes(q.kind))) {
    g.save.energy = 30;
    g.world.sky.setTime(1, s.night ? 20.5 : 12);
    g.player.setMode('walk');
    g.player.place(s.x, s.z, 0);
    run(0.2);
    press('use');
    run(0.1);
    if (s.kind === 'bike') {
      out.push(`${s.id}: ${g.player.mode}`);
      continue;
    }
    const items = g.menu.el.querySelectorAll('.menu li, .racks > *').length, before = g.save.rm;
    need(g.menu.open, 'Nothing to order at ' + s.id);
    click(s.kind === 'food' ? '[data-do=eat]:not([disabled]), [data-do=buy]:not([disabled])' : '[data-do=buy]:not([disabled])');
    out.push(`${s.id}: ${items} items, spent ${(before - g.save.rm).toFixed(2)}`);
    g.menu.hide();
    run(0.5);
  }
  g.player.setMode('walk');
  return out;
}

/** Mash everything for a while in every corner of the map. */
export function fuzz(min = 6) {
  const p = g.player, rnd = Math.random;
  let hold = 0, stuck = 0, lx = 0, lz = 0, bails = 0;
  const on = p.onBail, spots = [];
  p.onBail = () => (bails++, on());
  g.save.energy = 100;
  run(min * 60, (t, i) => {
    if (i % 2400 === 0) {
      const c = flood()[Math.floor(rnd() * flood().length)];
      p.setMode(['walk', 'skate', 'bike'][Math.floor(rnd() * 3)]);
      p.place(c[0], c[1], rnd() * 6, c[2]);
    }
    if (t > hold) {
      hold = t + rnd() * 1.6;
      const a = rnd() * 6.28, m = rnd() < 0.12 ? 0 : 1;
      pad.x = Math.sin(a) * m;
      pad.y = Math.cos(a) * m;
      if (rnd() < 0.3) press('jump');
      if (rnd() < 0.3) press('trick');
      g.save.energy = 100;
    }
    if (i % 120 === 0) {
      if (Math.hypot(p.pos.x - lx, p.pos.z - lz) < 0.15 && Math.hypot(pad.x, pad.y) > 0.5) {
        if (++stuck > 6) spots.push(g.debug().pos + ' ' + p.mode), (stuck = 0);
      } else stuck = 0;
      lx = p.pos.x;
      lz = p.pos.z;
    }
  });
  p.onBail = on;
  stop();
  return { minutes: min, bails, stuckSpots: spots };
}
export async function step(name, ...a) {
  hook();
  const t = performance.now();
  try {
    return { [name]: await tests[name](...a), ms: Math.round(performance.now() - t) };
  } catch (e) {
    return { [name]: 'FAILED ' + e.message + ' ' + (e.stack ?? '').split('\n')[1] };
  }
}
export const tests = { controls, reach, photos, skating, carFree, jam, kart, rail, errands, fuzz, clubs, tour, rider };
export async function all() {
  hook();
  freshSave();
  const out = [];
  for (const n of ['controls', 'reach', 'skating', 'errands', 'rail', 'jam', 'kart', 'clubs', 'tour']) out.push(await step(n));
  for (const race of [false, true]) out.push(await step('rider', race));
  for (const m of ['walk', 'skate', 'bike']) out.push(await step('carFree', m));
  out.push(await step('photos'), await step('daily'), await step('touch'), await step('fuzz', 4));
  out.push(await step('boost'), await step('scooter'), await step('sights'));
  return out.concat(await shifts(), await fresh7());
}
/** Trace of the quarter pipe line, to see what the skater does. */
export function pipe(sec = 14) {
  hook();
  const p = g.player, o = [];
  p.setMode('skate');
  p.place(-10, -200, Math.PI);
  g.yaw = Math.PI;
  run(sec, (t, i) => {
    pad.x = 0;
    pad.y = 1;
    if (i % 15 === 0) o.push([t.toFixed(1), p.pos.x.toFixed(0), p.pos.z.toFixed(1), p.pos.y.toFixed(2), p.speed.toFixed(1), p.heading.toFixed(1), g.yaw.toFixed(1), p.grounded ? 'gnd' : 'air', p.bailT > 0 ? 'BAIL' : ''].join(' '));
  });
  stop();
  return o;
}
/** Jump to a place and time for a look around, then let the game run normally. */
export function view(x, z, yaw, hour, pitch = 0.12, day = 6) {
  if (g.state === 'title') g.begin();
  g.menu.hide();
  g.player.place(x, z, yaw);
  g.yaw = yaw;
  g.pitch = pitch;
  g.sinceDrag = -999;
  if (hour !== undefined) g.world.sky.setTime(day, hour);
}
/** Free camera for judging the art: eye and target in world metres. */
export function look(eye, at, hour = 10, fov = 60, day = 6, ui = false) {
  if (g.state === 'title') g.begin();
  hook();
  document.querySelector('#ui').style.visibility = ui ? '' : 'hidden';
  g.world.sky.setTime(day, hour);
  g.player.place(at[0], at[2], 0);
  for (let i = 0; i < 40; i++) g.step(DT);
  const c = g.camera;
  c.fov = fov;
  c.updateProjectionMatrix();
  const put = () => (c.position.set(...eye), c.lookAt(...at));
  put();
  g.world.update(DT, g.player.pos, 0, c, { collected: g.collected, solidPlayer: false, carFree: g.world.sky.carFree, markers: false });
  put();
  g.renderer.render(g.scene, c);
  return JSON.stringify(g.debug().gpu);
}
/** Play for a while with a given stick and optional button presses, then draw one frame. */
export function act(sec, x = 0, y = 0, presses = {}) {
  hook();
  const todo = Object.entries(presses).map(([t, a]) => [Number(t), a]);
  run(sec, (t) => {
    pad.x = typeof x === 'function' ? x(t) : x;
    pad.y = typeof y === 'function' ? y(t) : y;
    while (todo.length && t >= todo[0][0]) press(todo.shift()[1]);
  });
  g.paintHud();
  g.renderer.render(g.scene, g.camera);
}
/** Kart autopilot for `sec` seconds. */
export function lapFor(sec) {
  hook();
  const T = g.world.track;
  run(sec, () => {
    if (!g.race) return false;
    const k = g.race.me, i = T.nearest(k.x, k.z, k.idx), [x, z] = T.at(i + Math.round(9 + k.v * 0.55), 0);
    pad.x = Math.max(-1, Math.min(1, -wrap(Math.atan2(x - k.x, z - k.z) - k.a) * 2.6));
  });
  g.paintHud();
  g.renderer.render(g.scene, g.camera);
}
/** Real pointer events on the real buttons, two fingers at once. */
export function touch() {
  hook();
  delete g.input.poll;
  for (const e of document.querySelectorAll('#hud *')) e.setPointerCapture = () => {};
  const ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const $ = (s) => document.querySelector(s), mid = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const frames = (n) => { for (let i = 0; i < n; i++) tick(); };
  // Finger moves are given in game pixels; an upright phone draws the game sideways.
  const turned = document.body.classList.contains('turned'), flip = document.body.classList.contains('flip'), by = ([x, y], dx, dy) => (flip ? [x + dy, y - dx] : turned ? [x - dy, y + dx] : [x + dx, y + dy]);
  const p = g.player, r = { turned }, st = $('#stick'), s0 = mid(st), [sx, sy] = s0;
  g.menu.hide();
  g.street && g.leaveStreet();
  p.setMode('walk');
  frames(2);
  // Is anything sitting on top of the controls?
  r.covered = ['#stick', '.pb.a', '.pb.c', '.pb.d', '#pause', '#mini'].filter((s) => { const [x, y] = mid($(s)); return !$(s).contains(document.elementFromPoint(x, y)); });
  p.setMode('walk');
  view(-364, 30, 0, 10); // open grass at Dataran Merdeka
  g.hud.setPad('walk');
  const z0 = p.pos.z;
  ev(st, 'pointerdown', 1, sx, sy);
  ev(st, 'pointermove', 1, ...by(s0, 0, -70));
  frames(60);
  r.walked = +(p.pos.z - z0).toFixed(1);
  ev($('.pb.a'), 'pointerdown', 2, ...mid($('.pb.a')));
  frames(8);
  r.jumpsWhileMoving = p.pos.y > 0.3;
  ev($('.pb.a'), 'pointerup', 2, 0, 0);
  frames(60);
  const yaw = g.yaw, lk = $('#look');
  const l0 = [innerWidth * 0.5, innerHeight * 0.5];
  ev(lk, 'pointerdown', 3, ...l0);
  ev(lk, 'pointermove', 3, ...by(l0, -60, 0));
  frames(3);
  r.cameraTurned = +(g.yaw - yaw).toFixed(2);
  r.speedWhileLooking = +p.speed.toFixed(1);
  ev(lk, 'pointerup', 3, 0, 0);
  ev(st, 'pointerup', 1, sx, sy);
  frames(40);
  r.stopsOnRelease = p.speed === 0;
  ev($('.pb.c'), 'pointerdown', 2, ...mid($('.pb.c')));
  ev($('.pb.c'), 'pointerup', 2, 0, 0);
  frames(3);
  r.skateButton = p.mode;
  // Boost, trick and the action button have to be free and reachable on the board too.
  const spot = layout.SPOTS.find((q) => q.kind === 'perahu'), clear = (list) => list.filter((s) => { const e = $(s); if (!e || e.hidden || !e.offsetWidth) return true; const [x, y] = mid(e); return !e.contains(document.elementFromPoint(x, y)); });
  p.place(spot.x, spot.z, 0);
  frames(20);
  r.coveredOnBoard = clear(['.pb.a', '.pb.b', '.pb.c', '.pb.d', '.pb.e', '#use']);
  ev($('.pb.e'), 'pointerdown', 2, ...mid($('.pb.e')));
  ev($('.pb.e'), 'pointerup', 2, 0, 0);
  frames(3);
  r.boostButton = p.rush > 0;
  p.setMode('walk');
  p.place(spot.x, spot.z, 0);
  frames(20);
  r.coveredAtSpot = clear(['.pb.a', '.pb.c', '.pb.d', '#use']);
  // Right thumb: close to the right edge and in the lower part of the picture.
  const u = $('#use'), pic = $('#ui');
  r.reach = [pic.offsetWidth - u.offsetLeft - u.offsetWidth, pic.offsetHeight - u.offsetTop - u.offsetHeight];
  ev(u, 'pointerdown', 2, ...mid(u));
  ev(u, 'pointerup', 2, 0, 0);
  frames(2);
  r.actionButton = g.menu.open;
  g.menu.hide();
  p.place(-364, 30, 0);
  frames(60);
  r.gone = u.hidden;
  const small = [...document.querySelectorAll('#hud button')].filter((b) => !b.closest('[hidden]') && b.offsetWidth).map((b) => [b.id || b.className, Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)]).filter((b) => Math.min(b[1], b[2]) < 44);
  r.tooSmall = small;
  p.setMode('walk');
  return r;
}
tests.touch = touch;
/** Daily jobs: three a day, paid once, and a streak that grows, wraps and resets. */
export async function daily() {
  const D = await import('/src/play/daily.ts'), s = { day: D.noDay(), clubs: {} }, at = (d) => new Date(2026, 0, d, 9), r = {};
  r.bonuses = [1, 1, 2, 3, 4, 5, 6, 7, 8, 11].map((d) => D.openDay(s, at(d))).join();
  if (r.bonuses !== '5,0,5,8,8,10,10,25,5,5') throw new Error('Bonuses ' + r.bonuses);
  r.jobs = s.day.jobs.join();
  if (new Set(s.day.jobs).size !== 3) throw new Error('Jobs repeat: ' + r.jobs);
  const id = s.day.jobs[0], first = D.bump(s, id, 1e6), again = D.bump(s, id, 1e6), other = ['move', 'eat', 'chat', 'photo', 'trick', 'race', 'lap', 'jam', 'rail', 'air'].find((q) => !s.day.jobs.includes(q));
  if (!first || again || D.bump(s, other, 1e6)) throw new Error('Paid wrongly');
  const m = g.save.rm, day = g.save.day;
  g.save.day = { key: D.dayKey(), jobs: ['chat', 'eat', 'rail'], n: {}, paid: [], streak: 1 };
  for (let i = 0; i < 6; i++) g.job('chat');
  r.paid = g.save.rm - m;
  g.save.day = day;
  if (r.paid !== 5) throw new Error('Wallet got ' + r.paid);
  return r;
}
tests.daily = daily;
/** Sitting down at the same loaded save: does everything come back? */
export function saved() {
  g.save.rm = 77;
  g.save.wear.top = 'batik';
  const ok = g.flushSave(), s = JSON.parse(localStorage.getItem('budak-bandar-v1'));
  return { ok, rm: s.rm, top: s.wear.top, kb: Math.round(localStorage.getItem('budak-bandar-v1').length / 1024) };
}
tests.saved = saved;

/* ------------------------------------------------ The Pasar Seni update */
/** Starts an activity and plays it with `drive` until its results come up. */
async function perform(kind, opt, drive, max = 240) {
  hook();
  g.menu.hide();
  const old = g.save.medals, best = g.save.best, geo = g.renderer.info.memory.geometries;
  g.save.medals = {};
  g.save.best = {};
  g.startAct(kind, opt);
  await sleep(420);
  if (!g.act) throw new Error(kind + ' did not start');
  const a = g.act.run, sec = run(max, (t, i) => (g.menu.open ? false : void drive(a, t, i)));
  stop();
  g.input.release('jump');
  if (!g.menu.open) throw new Error(kind + ' never finished');
  const r = { sec: +sec.toFixed(1), medals: { ...g.save.medals }, best: Object.fromEntries(Object.entries(g.save.best).map(([k, v]) => [k, +(+v).toFixed(1)])), text: g.menu.el.querySelector('.result').innerText.replace(/\s+/g, ' ') };
  g.save.medals = old;
  g.save.best = best;
  click('[data-do=done]');
  await sleep(420);
  run(0.2);
  const p = g.player.pos;
  if (g.state !== 'play' || g.act) throw new Error('Still in ' + g.state);
  if (g.world.col.inside(p.x, p.y + 0.4, p.z, 0.3)) r.STUCK = p.toArray();
  if (g.player.human.chest.children.length) r.LEFTOVER = 'chest';
  r.at = p.toArray().map((n) => +n.toFixed(1)).join();
  g.renderer.render(g.scene, g.camera);
  r.geometries = g.renderer.info.memory.geometries - geo;
  return r;
}
const jitter = (s) => (Math.random() + Math.random() + Math.random() - 1.5) * 2 * s;
export async function busk(opt = 'santai', sloppy = 0.05, miss = 0) {
  let plan = null, n = 0;
  return perform('busk', opt, (a) => {
    plan ??= a.hits.map((h) => ({ at: h.t + jitter(sloppy), lane: h.lane, skip: Math.random() < miss })).sort((x, y) => x.at - y.at);
    while (n < plan.length && a.T >= plan[n].at) {
      if (!plan[n].skip) a.press(plan[n].lane, a.T);
      n++;
    }
  });
}
export async function raga(sloppy = 0.09, slow = 0.35) {
  let last = 9, err = 0, see = 0;
  return perform('raga', '', (a, t) => {
    if (a.left > last) (err = jitter(sloppy)), (see = t + slow);
    last = a.left;
    stop();
    if (a.to !== 0 || t < see) return;
    // The camera looks east here: up is +x, right is +z
    const dx = a.spot.x - a.me.x, dz = a.spot.z - a.me.z, d = Math.hypot(dx, dz);
    if (d > 0.15) (pad.x = dz / Math.max(d, 0.6)), (pad.y = dx / Math.max(d, 0.6));
    if (a.left < err + 0.01 && a.left > -0.2) press('jump'), (err = -9);
  });
}
export async function terjun(open = 66, skill = 1) {
  return perform('terjun', '', (a) => {
    stop();
    if (a.phase === 'deck' && a.hold <= 0) return press('jump');
    if (a.phase === 'fall' && a.p.y < open) return press('jump');
    if (a.phase !== 'glide') return;
    const r = a.rings.find((q) => !q.done), to = r && skill ? r.at : { x: -384, y: 0.2, z: 48 }, d = Math.hypot(to.x - a.p.x, to.z - a.p.z), w = Math.atan2(to.x - a.p.x, to.z - a.p.z);
    pad.x = Math.max(-1, Math.min(1, -wrap(w - a.heading) * 2.2));
    // Compare the glide needed with the glide the canopy gives
    const need = (a.p.y + 1 - to.y) / Math.max(d, 1);
    pad.y = Math.max(0, Math.min(1, (10 * need - 1.9) / 2));
    if (a.p.y < 3) pad.y = -1;
  });
}
export async function perahu() {
  return perform('perahu', '', (a) => {
    const left = a.bottles.filter((b) => !b.got);
    if (!left.length) return stop();
    const b = left.reduce((m, q) => { const c = (v) => { const dx = v.x - a.p.x, dz = v.z - a.p.z; return Math.hypot(dx, dz) + Math.abs(wrap(Math.atan2(dx, dz) - a.heading)) * 2.2; }; return c(q) < c(m) ? q : m; });
    let dx = b.x - a.p.x, dz = b.z - a.p.z;
    for (const [jx, jz] of [[-366, 300], [-352, 303]]) { const x = a.p.x - jx, z = a.p.z - jz, d = Math.hypot(x, z); if (d < 3.4) (dx += (z / d) * 4), (dz += (-x / d) * 4); }
    const d = wrap(Math.atan2(dx, dz) - a.yaw);
    pad.x = -Math.sin(d);
    pad.y = Math.cos(d);
  });
}
export async function tarik(lag = 0.22, bold = 0.75) {
  const past = [];
  return perform('tarik', '', (a) => {
    past.push(a.aim);
    pad.x = past[Math.max(0, past.length - 1 - Math.round(lag / DT))];
    a.height < bold && a.catching ? g.input.press('jump') : g.input.release('jump');
  });
}
export async function batik(wrong = 0) {
  hook();
  const s = layout.SPOTS.find((q) => q.id === 'batik'), out = {};
  g.player.setMode('walk');
  g.player.place(s.x, s.z, 0);
  run(0.2);
  press('use');
  run(0.1);
  click('[data-do=order]');
  let b = g.boards.live;
  const parts = b.cloth.parts, m = b.order;
  out.pattern = m.m;
  parts.forEach((i, n) => {
    const [x, y] = b.cloth.motif.seed[i];
    b.set(n < wrong ? 0 : m.c[i]);
    b.paint(x, y);
  });
  if (g.menu.el.querySelector('#cloth')) b.done();
  await sleep(850);
  out.order = g.menu.el.querySelector('.result')?.innerText.replace(/\s+/g, ' ');
  click('[data-do=done]');
  run(0.1);
  press('use');
  run(0.1);
  click('[data-do=free]');
  click('[data-id=penyu]');
  b = g.boards.live;
  b.cloth.parts.forEach((i, n) => (b.set((n % 7) + 1), b.paint(b.cloth.motif.seed[i][0], b.cloth.motif.seed[i][1])));
  const painted = b.cloth.dyes.filter(Boolean).length;
  click('[data-do=done]');
  out.free = `${painted} areas, ${g.menu.el.dataset.title}`;
  click('[data-do=wear]');
  out.wearing = g.save.wear.top;
  out.saved = JSON.stringify(g.save.batik).length + ' bytes';
  if (g.save.wear.top !== 'lukis' || !g.save.owned.includes('top:lukis')) throw new Error('Shirt missing');
  return out;
}
export async function tawar(rounds = 6) {
  hook();
  const M = await import('/src/play/acts/tawar.ts'), { Rng } = await import('/src/core/util.ts'), rate = (plan, n = 400) => {
    let sum = 0;
    const medals = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const list = M.start(new Rng(i + 1));
      for (const d of list) {
        for (let k = 0; k < 9 && d.paid === null && !d.final; k++) plan(M, d, k);
        if (d.paid === null) M.accept(d);
      }
      const q = M.total(list);
      sum += q;
      medals[M.TAWAR_MARKS.filter((m) => q >= m).length]++;
    }
    return `${Math.round(sum / n)}% (medals ${medals.map((m) => Math.round((100 * m) / n) + '%').join(' / ')})`;
  };
  const ways = ['senyum', 'puji', 'cacat', 'jalan'], out = {};
  out.payFirst = rate((M, d) => M.accept(d));
  out.random = rate((M, d) => { d.offer = Math.round(d.now * 0.8); M.bargain(d, ways[Math.floor(Math.random() * 4)]); });
  out.goodEar = rate((M, d, k) => { d.offer = Math.round(d.ask * (0.57 + k * 0.035)); M.bargain(d, Object.entries(d.who.like).sort((a, b) => b[1] - a[1])[k % 2][0]); });
  // And once through the real board
  g.boards.tawar();
  click('[data-do=start]');
  for (let i = 0; i < 40 && g.menu.el.dataset.title.startsWith('Stall'); i++) {
    const b = g.menu.el.querySelector('[data-do=next], [data-w=senyum]');
    if (b) b.click();
    else click('[data-do=pay]');
  }
  out.board = g.menu.el.querySelector('.result')?.innerText.replace(/\s+/g, ' ');
  click('[data-do=done]');
  return out;
}
/** Walk to each new sign and start it the way a player would. */
export async function doors() {
  const out = [];
  for (const s of layout.SPOTS.filter((q) => ['busk', 'raga', 'terjun', 'perahu', 'tarik', 'batik', 'tawar'].includes(q.kind))) {
    hook();
    g.menu.hide();
    g.player.setMode('skate');
    g.player.place(s.x, s.z, 0);
    run(0.2);
    const label = document.querySelector('#use span').textContent;
    press('use');
    run(0.1);
    const title = g.menu.open && g.menu.el.dataset.title;
    const b = g.menu.el.querySelector('[data-do=start]');
    if (b && s.kind !== 'tawar') {
      b.click();
      await sleep(420);
      run(1);
      const st = g.state;
      g.showPause();
      click('[data-do=quit]');
      await sleep(420);
      run(0.2);
      out.push(`${s.id}: ${label} > ${title} > ${st} > left to ${g.state} at ${g.player.pos.x.toFixed()},${g.player.pos.z.toFixed()}`);
    } else out.push(`${s.id}: ${label} > ${title}`);
    g.menu.hide();
  }
  g.player.setMode('walk');
  return out;
}
Object.assign(tests, { busk, raga, terjun, perahu, tarik, batik, tawar, doors });
/** Every new activity, once clumsily and once well. */
export async function fresh7() {
  hook();
  const out = [];
  for (const a of [['doors'], ['batik', 0], ['batik', 5], ['tawar'], ['busk', 'santai', 0.09, 0.15], ['busk', 'santai', 0.035], ['busk', 'joget', 0.045, 0.05], ['busk', 'zapin', 0.05, 0.05], ['raga', 0.2, 0.5], ['raga', 0.07, 0.25], ['terjun', 78, 0], ['terjun', 66, 1], ['perahu'], ['tarik', 0.35, 0.5], ['tarik', 0.18, 0.85]]) out.push(JSON.stringify([a.slice(1), await step(...a)]));
  return out;
}

/* ------------------------------------------------ Part-time shifts, sights and stalls added with the growing-up update */
/** Plays one of them well enough, or just stands there, right to the results. */
export async function shift(kind, idle = false) {
  const btn = (k) => g.act.run.tap(k);
  const D = {
    barista: (a) => {
      if (a.serve > 0) return void (a.down = null);
      const lv = a.mix.at(-1)?.[1] ?? 0, i = a.drink.mix.findIndex((q) => q[1] - 0.02 > lv);
      if (i < 0) return (a.down = null), a.mix.length && a.serve <= 0 && press('jump');
      if (a.down !== a.drink.mix[i][0]) (a.down = a.drink.mix[i][0]), a.tap(a.down);
    },
    burger: (a, t, i) => {
      if (a.grill.some((q) => q.side === 0 && q.t > 2.5)) press('jump');
      if (i % 24 || a.gone > 0) return;
      const n = a.want[a.stack.length];
      if (n && (n !== 'daging' || a.grill.some((q) => q.side === 1 && q.t > 2.5))) btn(n);
    },
    mamak: (a, t, i) => void (i % 40 === 0 && a.phase === 'serve' && a.calls[a.now] && a.calls[a.now].ok === undefined && btn(a.el.querySelectorAll('.dk [data-k]')[a.calls[a.now].dish].dataset.k)),
    promoter: (a, t, i) => {
      const q = a.pax.filter((p) => p.live && !p.got && p.mood !== 'laju' && p.x > 0.2 && p.x < 4.5).sort((x, y) => x.x - y.x)[0];
      pad.x = q && q.lane !== a.lane && i % 12 < 6 ? Math.sign(q.lane - a.lane) : 0;
      if (q && q.lane === a.lane && q.x < 1.2 && i % 8 === 0) press('jump');
    },
    tangga: (a, t, i) => {
      const bad = (l) => a.monkeys.some((m) => !m.hit && m.lane === l && m.n > a.n - 1 && m.n < a.n + 14);
      if (a.stam > 26 && a.v < 11) i % 12 === 0 ? g.input.press('jump') : i % 12 === 6 && g.input.release('jump');
      else if (i % 12 === 0) g.input.press('jump');
      const to = bad(a.lane) ? [a.lane - 1, a.lane + 1].find((l) => l >= 0 && l < 4 && !bad(l)) : undefined;
      pad.x = to !== undefined && i % 14 < 7 ? to - a.lane : 0;
    },
    roket: (a, t, i) => {
      a.water = 0.34;
      if (a.phase === 'fly') return void (pad.x = Math.max(-1, Math.min(1, -(a.tilt * 3 + a.drift))));
      pad.x = 0;
      if (a.phase === 'fill' && i % 10 === 0) press(a.air > 8 ? 'mode' : 'jump');
    },
    akuarium: (a, t, i) => {
      if (i % 30) return;
      for (const f of a.sea.filter((q) => q.k === a.want)) {
        const q = a.at(...f.m.position.toArray());
        if (q.front && q.x > 60 && q.x < 780 && q.y > 60 && q.y < 340) return a.poke(q.x, q.y);
      }
    },
    muzium: (a, t, i) => void (i % 100 === 0 && btn('0')),
    pasar: (a, t, i) => {
      const n = i % 45 === 0 && a.phase === 'find' && a.list.find((q) => !q.ok);
      if (!n) return;
      const b = a.bins[a.order.indexOf(n.i)].g.position, q = a.at(b.x, b.y + 0.1, b.z);
      a.poke(q.x, q.y);
    },
    damak: (a, t, i) => {
      const b = a.bal.filter((q) => !q.pop).sort((x, y) => Math.hypot(x.u - a.aimU, x.v - a.aimV) - Math.hypot(y.u - a.aimU, y.v - a.aimV))[0];
      if (!b) return;
      pad.x = Math.max(-1, Math.min(1, (b.u - a.aimU) * 2));
      pad.y = Math.max(-1, Math.min(1, (b.v - a.aimV) * 2));
      if (Math.hypot(b.u - a.aimU, b.v - a.aimV) < 0.1 && a.wait <= 0) press('jump');
    },
  }[kind];
  freshSave();
  const r = await perform(kind, undefined, idle ? () => {} : D, 260);
  g.input.release('jump');
  stop();
  return { ...r, rm: +(g.save.rm - 200).toFixed(2), xp: Math.round(g.save.xp) };
}
export async function shifts() {
  hook();
  const out = [];
  for (const k of ['barista', 'burger', 'mamak', 'promoter', 'tangga', 'roket', 'akuarium', 'muzium', 'pasar', 'damak']) out.push(await step('shift', k), await step('shift', k, true));
  return out;
}
Object.assign(tests, { shift, shifts });

/* ------------------------------------------------ Boost, e-skuter, slow train and landscape lock */
const label = () => (document.querySelector('#use').hidden ? null : document.querySelector('#use span').textContent);
/** Skate boost: faster for a moment, then a wait, and never anywhere but on the board. */
export function boost() {
  const p = g.player, r = {}, btn = document.querySelector('.pb.e'), clear = () => g.world.traffic.clear(p.pos.x, p.pos.z, 60), go = (sec, fn) => run(sec, (t) => (clear(), aim(p.pos.x + 60, 0), fn?.(t)));
  g.save.energy = g.save.health = 100;
  p.setMode('walk');
  p.place(-240, 0, Math.PI / 2);
  g.yaw = Math.PI / 2;
  run(0.1);
  need(btn.hidden, 'Boost shows while walking');
  p.setMode('skate');
  p.place(-290, 0, Math.PI / 2);
  go(2.5);
  need(!btn.hidden, 'Boost not offered on the board');
  r.cruise = +p.speed.toFixed(1);
  g.input.press('rush');
  let burn = 0;
  go(6, () => void (p.rush && (burn += DT)));
  r.burn = +burn.toFixed(1);
  need(burn > 1.5 && burn < 5 && !p.rush, 'The tank never empties: ' + burn);
  g.input.release('rush');
  p.place(-290, 0, Math.PI / 2);
  go(5);
  // Hold, let go, hold again: works both times, and rests in between
  g.input.press('rush');
  go(0.8);
  r.top = +p.speed.toFixed(1);
  need(p.rush && r.top > r.cruise * 1.3, 'Boost is not faster ' + JSON.stringify(r));
  g.input.release('rush');
  go(0.3);
  need(!p.rush, 'Boost runs on after letting go');
  g.input.press('rush');
  go(0.3);
  need(p.rush, 'Boost refuses a second hold');
  g.input.release('rush');
  stop();
  p.setMode('walk');
  return r;
}
/** Every e-skuter stand: rent, ride, park, find it again, hand it back. */
export async function scooter() {
  const p = g.player, out = [], stands = layout.SPOTS.filter((s) => s.kind === 'scoot');
  g.street && g.leaveStreet();
  for (const s of stands) {
    p.setMode('walk');
    g.save.rm = 20;
    p.place(s.x, s.z, 0);
    run(0.2);
    need(label()?.startsWith('Rent an e-skuter'), s.id + ' offers ' + label());
    press('use');
    run(0.1);
    need(p.mode === 'scoot', s.id + ' did not start');
    const paid = 20 - g.save.rm + (g.save.rm > 20 ? 5 : 0);
    g.yaw = p.heading;
    pad.y = 1;
    let top = 0;
    run(3, () => void (top = Math.max(top, p.speed)));
    out.push(`${s.id}: paid ${paid}, reached ${top.toFixed(1)}, moved ${Math.hypot(p.pos.x - s.x, p.pos.z - s.z).toFixed(0)}m`);
  }
  // An empty tummy slows legs, not a motor.
  p.place(-290, 0, Math.PI / 2);
  g.yaw = Math.PI / 2;
  g.save.energy = 0;
  pad.y = 1;
  run(3);
  need(p.speed > 13, 'Tired riders are slow: ' + p.speed);
  need(g.save.energy < 1, 'Riding changed energy'); // standing still at the start rests a little
  pad.x = 1;
  run(1.2);
  stop();
  run(5);
  need(p.speed === 0, 'It never stops');
  const rmNow = g.save.rm;
  press('mode');
  run(0.4);
  need(p.mode === 'walk' && g.parked && g.stand.root.visible, 'Did not park');
  need(label() === 'Ride your e-skuter', 'Parked scooter offers ' + label());
  press('use');
  run(0.3);
  need(p.mode === 'scoot' && !g.parked && g.save.rm === rmNow, 'Did not get back on');
  // Starting an activity leaves it standing outside.
  g.save.energy = 100;
  await begin(() => new Street.Jam(g));
  need(p.mode === 'skate' && g.parked, 'Lost the scooter to the jam');
  g.leaveStreet();
  g.hud.count('');
  p.setMode('walk');
  p.place(g.parked.x, g.parked.z, 0);
  run(0.2);
  press('use');
  run(0.2);
  const s = stands[1];
  p.place(s.x, s.z, 0);
  run(0.2);
  need(label() === 'Return the e-skuter', 'Stand offers ' + label());
  press('use');
  run(0.2);
  need(p.mode === 'walk' && !g.parked, 'Not returned');
  g.save.rm = 1;
  press('use');
  run(0.2);
  need(p.mode === 'walk', 'Rented for free');
  g.menu.hide();
  g.save.rm = 200;
  return out;
}
/** The slow train ride: much slower, still arrives, and the camera stays out of the scenery. */
export async function sights() {
  const out = [], btn = document.querySelector('#sights'), trip = document.querySelector('#trip');
  const ride = async (a, b, slow) => {
    g.save.rm = 50;
    g.startRide(a, b);
    await sleep(420);
    need(!trip.hidden, 'No ride buttons');
    run(1);
    if (slow) btn.click();
    let far = 0, last = null;
    const t = run(400, (q) => {
      if (!g.ride) return false;
      const c = g.camera.position;
      if (q > 3 && last) far = Math.max(far, c.distanceTo(last));
      last = c.clone();
    });
    const seen = document.querySelectorAll('#toasts .toast').length;
    await sleep(420);
    need(g.state === 'play' && trip.hidden && !document.querySelector('#hud').hasAttribute('data-view'), 'Ride left something behind');
    return { t: +(t + 1).toFixed(0), jump: +far.toFixed(2), seen };
  };
  for (const [a, b] of [['klcc', 'bintang'], ['kampung', 'klcc'], ['merdeka', 'jamek']]) {
    const f = await ride(a, b, false), s = await ride(a, b, true);
    need(s.t > f.t * 1.8, `${a} to ${b} is not slower: ${s.t} against ${f.t}`);
    need(s.jump < 0.6, `Camera jumps ${s.jump}m`);
    out.push(`${a} to ${b}: ${f.t}s, slow ${s.t}s, captions ${s.seen}`);
  }
  // Back to full speed half way, and skipping from the slow ride.
  g.startRide('klcc', 'trx');
  await sleep(420);
  btn.click();
  run(6);
  const v0 = g.ride.v;
  btn.click();
  run(4);
  out.push(`speeds up again: ${v0.toFixed(0)} to ${g.ride.v.toFixed(0)}`);
  need(g.ride.v > v0 * 2.5, 'Stuck slow');
  btn.click();
  run(1);
  document.querySelector('#skip').click();
  await sleep(420);
  run(0.2);
  need(g.state === 'play' && trip.hidden, 'Skip failed');
  return out;
}
/** Turns a pretend phone every way round and checks that the picture stays put on the glass. */
export async function lock() {
  const S = await import('/src/core/screen.ts'), out = [];
  need(S.phone, 'Run this with a phone-sized window');
  const own = [innerWidth, innerHeight], was = ['innerWidth', 'innerHeight'].map((k) => [k, Object.getOwnPropertyDescriptor(window, k)]), put = (o, k, v) => Object.defineProperty(o, k, { configurable: true, get: () => v });
  const turn = (a) => {
    const w = a % 180 ? 844 : 390;
    put(window, 'innerWidth', w);
    put(window, 'innerHeight', 1234 - w);
    put(screen.orientation, 'angle', a);
    g.resize();
    // Where the pause button and the stick land on the phone itself, whatever the page thinks is up.
    const glass = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return (a === 90 ? [390 - y, x] : a === 270 ? [y, 844 - x] : a === 180 ? [390 - x, 844 - y] : [x, y]).map(Math.round).join(); };
    const e = document.querySelector('#pause').getBoundingClientRect(), q = S.point({ clientX: e.x + e.width / 2, clientY: e.y + e.height / 2 });
    need(q.x > S.view.w - 90 && q.y < 90, `Touches land wrong at ${a}: ${q.x}, ${q.y}`);
    need(S.view.w === 844 && S.view.h === 390, `Not landscape at ${a}`);
    return glass('#pause') + ' ' + glass('#mini');
  };
  for (const seq of [[90, 0, 90, 180, 90], [270, 0, 270, 180, 270]]) {
    const at = seq.map(turn);
    out.push(`${seq.join(' ')}: ${at.join(' | ')}`);
    need(new Set(at).size === 1, 'The picture moved: ' + at.join(' | '));
  }
  for (const [k, d] of was) Object.defineProperty(window, k, d);
  delete screen.orientation.angle;
  g.resize();
  need(innerWidth === own[0] && innerHeight === own[1], 'Window not restored');
  return out;
}
Object.assign(tests, { boost, scooter, sights, lock });
