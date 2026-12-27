// Screenshots of the running dev server. node tools/look.mjs outDir WxH name:pathIndex[:handX,handY] ...
import { createRequire } from 'module';
const { chromium } = createRequire('/')('playwright');
const [,, out, size, ...shots] = process.argv, [w, h] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0, 600)); });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.split('\n')[1]));
p.on('requestfailed', (r) => console.log('FAILED', r.url()));
const t0 = Date.now(); await p.goto(process.env.URL || 'http://localhost:5173/');
await p.waitForFunction(() => !document.getElementById('go').disabled, null, { timeout: 60000 });
console.log('ready in', Date.now() - t0, 'ms');
for (const s of shots) {
  const [name, i, hand] = s.split(':');
  if (i !== undefined && i !== '') await p.evaluate(([i, hand]) => {
    const g = window.game; if (g.state.mode !== 'play') g.play();
    const q = g.level.path[i]; const [x, y] = hand ? hand.split(',').map(Number) : [1.2, 0.9];
    g.state.seen = g.level.zones.map((z) => z.id); g.sim.setHand(x, y); g.sim.place(q[0], q[1] + 0.05); for (let k = 0; k < 50; k++) g.sim.step(); g.mark(); g.aim(0, true);
  }, [i, hand]);
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/${name}.png` });
}
await b.close();
