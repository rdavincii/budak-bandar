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
      g.world.update(0.016, g.player.pos, 0, g.camera, { collected: g.collected, solidPlayer: false, carFree: false, markers: marks });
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
