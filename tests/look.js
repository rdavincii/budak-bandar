/** Development helper: place a free camera and draw one frame of the city. */
export async function setup() {
  const T = await import('/tests/playtest.js');
  T.hook();
  const g = window.game;
  window.T = T;
  window.g = g;
  window.eye = (x, y, z, tx, ty, tz, f = 50, hour = 10, marks = false) => {
    g.menu.hide();
    g.hud.hush();
    document.querySelector('#hud').hidden = true;
    g.player.pos.set(tx, 0.12, tz);
    const go = () => {
      g.camera.position.set(x, y, z);
      g.camera.fov = f;
      g.camera.updateProjectionMatrix();
      g.camera.lookAt(tx, ty, tz);
      g.world.sky.setTime(1, hour);
      g.world.update(0.016, g.player.pos, 0, g.camera, { collected: g.collected, solidPlayer: false, carFree: false, closed: false, indoors: false, cover: false, boy: null, markers: marks });
    };
    for (let i = 0; i < 5; i++) go();
    g.renderer.render(g.scene, g.camera);
    return g.renderer.info.render.triangles;
  };
  window.back = () => { document.querySelector('#hud').hidden = false; };
  return g.debug().state;
}
/** Start an activity, play it with `drive` until `until(act, t)` says stop, and draw that moment. */
export async function freeze(kind, opt, until, drive = () => {}) {
  const T = await import('/tests/playtest.js'), g = window.game;
  T.hook();
  g.menu.hide();
  document.querySelector('#hud').hidden = false;
  if (g.act) g.leaveAct(), await new Promise((r) => setTimeout(r, 420));
  g.startAct(kind, opt);
  await new Promise((r) => setTimeout(r, 420));
  const a = g.act.run;
  T.run(120, (t) => (g.menu.open || until(a, t) ? false : void drive(a, t)));
  g.paintHud();
  g.renderer.render(g.scene, g.camera);
  await new Promise((r) => setTimeout(r, 450));
  return [a.phase, a.t.toFixed(1), g.renderer.info.render.triangles, g.renderer.info.render.calls].join(' ');
}
window.freeze = freeze;
window.tap = (k) => (window.game.input.press(k), window.game.input.release(k));
/** Ride the guide line: steers at the arrow's own aim point. */
window.follow = (sec, until = () => false, power = 1) => window.T.run(sec, () => {
  const g = window.g, st = g.street, to = st ? st.aim() : g.way;
  if (!to || until()) return false;
  const p = g.player.pos, near = Math.hypot(to.x - p.x, to.z - p.z) < 16, q = near || !g.line ? to : g.line.g.aim;
  window.T.aim(q.x, q.z, power);
});
window.snap = () => { g.paintHud(); g.paintTags(); g.renderer.render(g.scene, g.camera); return [g.renderer.info.render.triangles, g.renderer.info.render.calls].join(' '); };
window.load = async (id) => { g.save.rm = 500; g.save.xp = 3000; g.brief = 0; g.party = 0; if (id) g.guide(id); };

/** Ride like a courier: keep to the gap between the two lanes, on the left of the road. */
window.weave = (sec, until = () => false) => window.T.run(sec, () => {
  const g = window.g, to = g.street.aim();
  if (until()) return false;
  const p = g.player.pos, L = g.line && g.line.g, far = Math.hypot(to.x - p.x, to.z - p.z);
  if (!L || far < 16) return void window.T.aim(to.x, to.z, far < 6 ? 0.35 : 0.7);
  // The leg the guide's aim point is on, and the gap between its two lanes
  const P = L.pts, q = L.aim; let bd = 1e9, a, b;
  for (let i = L.i; i < P.length - 1; i++) {
    const [ax, az] = P[i], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, u = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(q.x - ax - dx * u, q.z - az - dz * u);
    if (d < bd - 0.01) (bd = d), (a = P[i]), (b = P[i + 1]);
  }
  // Stuck behind somebody: lean on the horn, and if that fails back off to the side
  if (g.player.speed < 1.5) (window.jamT = (window.jamT ?? 0) + 1 / 30), window.jamT % 1.3 < 0.04 && window.tap('jump'); else window.jamT = 0;
  if (window.jamT > 2.5 && window.jamT % 5 > 2.5) return void window.T.aim(p.x + Math.sin(window.jamT * 2.1) * 9, p.z + Math.cos(window.jamT * 2.1) * 9, 0.8);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, off = len > 30 ? 3.38 : 0;
  window.T.aim(q.x + dz * off, q.z - dx * off, L.turn.side && L.turn.d < 12 ? 0.6 : 1);
});

/** Starts a delivery shift at rush hour and says how it stands. */
window.shiftGo = async (race = false, hour = 17.4) => {
  g.world.rain.force = 0; g.world.sky.setTime(1, hour); g.save.work = { rider: { n: 1, best: 10 } };
  const S = await import('/src/play/street.ts'); g.startStreet(() => new S.Rider(g, race)); await new Promise((r) => setTimeout(r, 400)); window.T.run(3.2);
};
window.shiftSay = () => { const s = g.street, o = s?.order; return s ? JSON.stringify({ n: s.n, from: o?.from.name, to: o?.to.name, put: o?.put, lim: o?.limit, left: +(s.left ?? 0).toFixed(1), loaded: s.loaded, food: s.food, tips: s.tips, p: [g.player.pos.x, g.player.pos.z, g.player.speed].map((v) => +v.toFixed(1)), aim: s.aim() }) : 'no shift, state ' + g.state; };
/** Cars on the busy route, near him, and how fast they go. */
window.jamSay = () => { const p = g.player.pos, T = g.world.traffic, n = T.cars.filter((c) => !c.off && Math.hypot(c.x - p.x, c.z - p.z) < 60); return `at ${p.x | 0},${p.z | 0} going ${g.player.speed.toFixed(1)}, ${n.length} within 60 m at ${(n.reduce((a, c) => a + c.v, 0) / Math.max(1, n.length)).toFixed(1)}`; };
/** Drives one order: collect, weave, stop at the spot and hand it over. */
window.order = () => {
  const s = g.street, n = s.n, log = [shiftSay()];
  log.push('to food ' + weave(100, () => s.loaded).toFixed(1));
  for (let i = 0; i < 4; i++) weave(6, () => !!s.use()), log.push(jamSay());
  log.push('to door ' + weave(120, () => !!s.use()).toFixed(1), shiftSay());
  T.aim(g.player.pos.x, g.player.pos.z, 0);
  tap('use'); T.run(1.5);
  log.push('handed over: ' + (s.n > n), shiftSay());
  return log.join('\n');
};
/** Opens a screen from src/ui/screens.ts and lets it settle. */
window.scr = async (name, ...a) => { const S = await import('/src/ui/screens.ts'); S[name](g, ...a); await new Promise((r) => setTimeout(r, 450)); const m = document.querySelector('#menu'); return m ? m.innerText.replace(/\s+/g, ' ').slice(0, 400) : 'no menu'; };
/** Starts an activity and draws it `sec` seconds after the countdown, playing it with `drive`. */
window.look = async (kind, sec = 2, drive = () => {}, opt = '') => freeze(kind, opt, (a, t) => t > 3.6 + sec, (a, t) => t > 3.5 && drive(a, t));
/** Everything a fresh page needs before a check. */
window.ready = async (hour = 11) => { await setup(); await load(); Object.assign(g.save, { health: 90, energy: 90, fit: { run: 20, bike: 20, skate: 20 } }); g.world.rain.force = 0; g.world.sky.setTime(1, hour); };
/** A club session by number, or the tour: 'lari1', 'papan1', 'tour'. */
window.street = async (id) => {
  const S = await import('/src/play/street.ts'), C = await import('/src/play/clubs.ts');
  if (g.street) g.quitStreet?.();
  if (g.act) g.leaveAct(), await new Promise((r) => setTimeout(r, 420));
  g.menu.hide();
  if (id === 'tour') g.startStreet(() => new S.Tour(g));
  else { const c = C.CLUB_LIST.find((c) => c.sessions.some((q) => q.id === id)), q = c.sessions.find((q) => q.id === id); g.startStreet(() => (q.kind === 'race' ? new S.ClubRace(g, c, q) : q.kind === 'line' ? new S.BestLine(g, c, q) : new S.CopyMe(g, c, q))); }
  await new Promise((r) => setTimeout(r, 450));
};
/** Looks at a spot from behind the boy standing there, with people and traffic settled in. */
window.stand = (x, z, face, hour, sec = 2) => { g.menu.hide(); g.hud.hush(); document.querySelector('#hud').hidden = true; g.world.sky.setTime(1, hour); g.player.setMode('walk'); g.player.place(x, z, face); g.yaw = face; g.pitch = 0.1; T.run(sec); g.renderer.render(g.scene, g.camera); return g.renderer.info.render.triangles + ' ' + g.renderer.info.render.calls; };
