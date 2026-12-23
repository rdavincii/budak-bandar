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
    if (p.y < -0.5) throw new Error('Under the ground ' + JSON.stringify(g.debug()));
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
  Object.assign(g.save, { rm: 200, energy: 100, coins: [], photos: {}, medals: {}, best: {}, done: [], told: [] });
  g.collected.clear();
};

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
  const p = g.player, r = {};
  p.setMode('walk');
  p.place(0, 0, 0);
  g.yaw = 0;
  g.sinceDrag = -99;
  pad.y = 1;
  run(1);
  r.forwardIsNorthToSouth = p.pos.z > 4 && Math.abs(p.pos.x) < 1;
  p.place(0, 0, 0);
  pad.y = 0;
  pad.x = 1;
  run(1);
  // Looking along +z, the right of the screen is -x.
  r.rightIsScreenRight = p.pos.x < -4;
  stop();
  run(0.5);
  r.stops = p.speed === 0;
  press('jump');
  let top = 0;
  run(1.2, () => void (top = Math.max(top, p.pos.y)));
  r.jump = +top.toFixed(2);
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
  for (const [x, y] of [[0, 1], [1, 0], [-1, 0], [0, -1], [0, 0]]) {
    p.place(-240, 0, Math.PI / 2);
    g.yaw = Math.PI / 2;
    pad.y = 1;
    run(1.5);
    pad.x = x;
    pad.y = y;
    press('trick');
    run(0.1);
    pad.x = 0;
    pad.y = 1;
    run(1.2);
  }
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

export async function carFree(mode) {
  const p = g.player;
  g.save.energy = 100;
  g.startRun(mode);
  await sleep(420);
  let cp = g.run.cp, last = null;
  const took = run(400, () => {
    if (!g.run) return false;
    cp = g.run.cp;
    last = g.run.t;
    // The gates run clockwise along the road centre line.
    const C = [[60, -120], [60, 0], [60, 120], [-60, 120], [-180, 120], [-180, 0], [-180, -120], [-60, -120], [0, -120]][cp];
    aim(C[0], C[1]);
  });
  stop();
  const m = g.menu.el.querySelector('.result b')?.textContent, menu = g.menu.el.dataset.title;
  if (g.menu.open) click('[data-do=done]');
  g.run = null;
  p.setMode('walk');
  return { took: +took.toFixed(1), time: last?.toFixed(1), menu, m };
}

export async function jam(every = 1.5) {
  g.startJam();
  await sleep(420);
  const p = g.player, pay = p.onBank;
  let next = 0, score = 0;
  g.save.medals = {};
  p.onBank = (s, n) => (pay(s, n), g.jam && (score = g.jam.score));
  run(90, (t) => {
    if (!g.jam) return false;
    score = Math.max(score, g.jam.score);
    // A clumsy beginner: ride circles and tap trick every second and a half.
    aim(Math.sin(t * 0.32) * 26, -180 + Math.cos(t * 0.32) * 26);
    if (t > next && p.grounded && p.speed > 4) (next = t + every), press('trick');
  });
  stop();
  p.onBank = pay;
  const o = { score, medal: g.save.medals.jam ?? 0, menu: g.menu.el.dataset.title, open: g.menu.open };
  if (g.menu.open) click('[data-do=done]');
  g.jam = null;
  p.setMode('walk');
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
  g.save.rm = 500;
  for (const s of layout.SPOTS.filter((q) => ['food', 'shop', 'bike'].includes(q.kind))) {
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
    click(s.kind === 'food' ? '[data-do=eat]' : '[data-do=buy]:not([disabled])');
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
export const tests = { controls, reach, photos, skating, carFree, jam, kart, rail, errands, fuzz };
export async function all() {
  hook();
  freshSave();
  const out = [];
  for (const n of ['controls', 'reach', 'skating', 'errands', 'rail', 'jam', 'kart']) out.push(await step(n));
  for (const m of ['walk', 'skate', 'bike']) out.push(await step('carFree', m));
  out.push(await step('photos'), await step('daily'), await step('touch'), await step('fuzz', 4));
  return out;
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
  const turned = document.body.classList.contains('turned'), by = ([x, y], dx, dy) => (turned ? [x - dy, y + dx] : [x + dx, y + dy]);
  const p = g.player, r = { turned }, st = $('#stick'), s0 = mid(st), [sx, sy] = s0;
  g.menu.hide();
  g.run = g.jam = null;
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
  const small = [...document.querySelectorAll('#hud button')].filter((b) => !b.closest('[hidden]') && b.offsetWidth).map((b) => [b.id || b.className, Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)]).filter((b) => Math.min(b[1], b[2]) < 44);
  r.tooSmall = small;
  p.setMode('walk');
  return r;
}
tests.touch = touch;
/** Daily jobs: three a day, paid once, and a streak that grows, wraps and resets. */
export async function daily() {
  const D = await import('/src/play/daily.ts'), s = { day: D.noDay() }, at = (d) => new Date(2026, 0, d, 9), r = {};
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
