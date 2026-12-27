// Plays the dev build the way a person would: real touch and mouse events, menus, saving, falling, the ending.
import { createRequire } from 'module';
const { chromium, devices } = createRequire('/')('playwright');
const [, , out, only] = process.argv, url = 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let bad = 0; const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, x); };
const watch = (p) => { p.on('pageerror', (e) => ok(false, 'page error', e.message)); p.on('console', (m) => m.type() === 'error' && ok(false, 'console error', m.text())); };
const ready = (p) => p.waitForFunction(() => !document.getElementById('go').disabled && window.game);
const at = (p) => p.evaluate(() => { const s = window.game.sim, j = s.jar.getPosition(); return { x: j.x, y: j.y, tx: s.target.x, ty: s.target.y, mode: window.game.state.mode, falls: window.game.state.falls, time: window.game.state.time, zone: window.game.state.zone }; });

async function phone() {
  const ctx = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1 }); const p = await ctx.newPage(); watch(p);
  await p.goto(url); await ready(p); await p.locator('#go').tap();
  const cdp = await ctx.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x, y, dx, dy, n = 8) => { await touch('touchStart', x, y); for (let i = 1; i <= n; i++) { await touch('touchMove', x + (dx * i) / n, y + (dy * i) / n); await p.waitForTimeout(16); } await touch('touchEnd'); await p.waitForTimeout(250); };
  const deltas = [];
  for (const [x, y] of [[60, 200], [300, 600]]) { await p.evaluate(() => window.game.sim.setHand(0.5, 1)); const a = await at(p); await drag(x, y, 40, -20); const c = await at(p); deltas.push([c.tx - a.tx, c.ty - a.ty]); }
  ok(Math.abs(deltas[0][0] - deltas[1][0]) < 0.02 && deltas[0][0] > 0.5, 'same drag, same hammer move, anywhere on the screen', JSON.stringify(deltas));
  await p.evaluate(() => window.game.sim.setHand(0.9, 0));
  const a = await at(p); await drag(200, 420, 30, 75); await drag(200, 420, -140, 0); const c = await at(p);
  ok(c.x > a.x + 0.4, 'planting the hammer ahead and pulling drags the man along', `${a.x.toFixed(2)} -> ${c.x.toFixed(2)}`);
  ok((await p.evaluate(() => [scrollX, scrollY, document.documentElement.scrollWidth <= innerWidth].join())) === '0,0,true', 'the page itself never moves');
  await p.locator('#pause').tap(); await p.waitForTimeout(600); await p.screenshot({ path: out + '/m-pause.png' });
  const s = await at(p); await p.reload(); await ready(p); const q = await at(p);
  ok(Math.hypot(s.x - q.x, s.y - q.y) < 0.02 && Math.abs(s.time - q.time) < 0.1, 'reload keeps the place and the time', `${q.x.toFixed(2)},${q.y.toFixed(2)}`);
  ok((await p.locator('#go').textContent()) === 'Carry on', 'the button says carry on');
  await p.locator('#go').tap();
  await p.evaluate(() => { const g = window.game; g.sim.setHand(-0.6, 1.2); g.sim.place(20.9, 36.7); });
  await p.waitForFunction(() => window.game.state.falls > 0, null, { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(600); const f = await at(p); ok(f.falls === 1, 'a long fall counts once', JSON.stringify([f.x.toFixed(1), f.y.toFixed(1), f.falls, f.zone]));
  await p.screenshot({ path: out + '/m-fall.png' });
  await p.evaluate(() => { const g = window.game, q = g.level.path.at(-1); g.sim.setHand(0.5, 1.4); g.sim.place(q[0], q[1] + 0.1); g.aim(0, true); });
  await p.waitForFunction(() => window.game.state.mode === 'end', null, { timeout: 20000 }).then(() => ok(true, 'reaching the tea ends it'), () => ok(false, 'reaching the tea ends it'));
  await p.waitForTimeout(3500); await p.screenshot({ path: out + '/m-end.png' });
  await p.locator('#again').tap(); await p.waitForTimeout(300); const z = await at(p); ok(z.mode === 'play' && z.y < 2 && z.falls === 0, 'and starts over');
  await ctx.close();
}
async function mouse() {
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); watch(p);
  await p.goto(url); await ready(p); await p.locator('#next').click(); await p.locator('#next').click(); ok((await p.locator('#who').textContent()) === 'Walt', 'the arrows change the climber'); await p.locator('#go').click(); await p.waitForTimeout(500);
  const locked = await p.evaluate(() => document.pointerLockElement?.id || 'none'); await p.mouse.move(400, 420); await p.waitForTimeout(50);
  await p.evaluate(() => window.game.sim.setHand(0.4, 1)); const a = await at(p); await p.mouse.move(460, 380, { steps: 6 }); await p.waitForTimeout(300); const c = await at(p);
  ok(c.tx > a.tx + 0.4 && c.ty > a.ty + 0.2, 'the mouse moves the hammer', `lock: ${locked}`);
  // the head of the hammer has to cross the screen exactly like a pointer, and be there at once
  await p.evaluate(() => window.game.sim.setHand(0.8, 1.2)); await p.waitForTimeout(400);
  const where = () => p.evaluate(() => { const g = window.game, h = g.sim.hammer.getPosition(), v = g.sim.jar.getPosition(), q = new g.camera.position.constructor(h.x, h.y, 0).project(g.camera); return { sx: ((q.x + 1) / 2) * innerWidth, sy: ((1 - q.y) / 2) * innerHeight, jx: v.x }; });
  await p.waitForTimeout(900); const w0 = await where(); await p.mouse.move(520, 340, { steps: 4 }); await p.waitForTimeout(250); const w1 = await where();
  ok(Math.abs(w1.sx - w0.sx - 60) < 4 && Math.abs(w1.sy - w0.sy + 40) < 4, 'mouse 60,-40 px moves the hammer the same on the screen', `${(w1.sx - w0.sx).toFixed(1)},${(w1.sy - w0.sy).toFixed(1)}`);
  ok(Math.abs(w1.jx - w0.jx) < 0.02, 'and the man stays where he is');
  await p.keyboard.press('p'); await p.waitForTimeout(500); ok((await at(p)).mode === 'pause', 'P pauses');
  await p.screenshot({ path: out + '/d-pause.png' });
  await p.locator('#reset').click(); ok((await at(p)).mode === 'pause', 'starting again asks first'); await p.locator('#reset').click(); await p.waitForTimeout(300); ok((await at(p)).time < 1, 'then does it');
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(400); await p.screenshot({ path: out + '/w-play.png' });
  await p.keyboard.press('p'); await p.waitForTimeout(600); await p.screenshot({ path: out + '/w-pause.png' });
}
if (only !== 'mouse') await phone();
if (only !== 'phone') await mouse(); await b.close(); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
