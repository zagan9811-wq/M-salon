// Violent random swings at every resting place. Nothing may tunnel into stone, blow up, or trap the player for good.
import { Sim, DT, TUNE } from '../src/sim/world.js';
import { level } from '../src/sim/level.js';
const inside = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const depth = (pts, x, y) => { let m = 1e9; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[j], [d, e] = pts[i], l = (d - a) ** 2 + (e - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (d - a) + (y - b) * (e - b)) / l)); m = Math.min(m, Math.hypot(x - a - t * (d - a), y - b - t * (e - b))); } return m; };
let bad = 0, steps = 0, worst = 0, fastest = 0; const landed = {};
for (let i = 0; i < level.path.length; i++) {
  const sim = new Sim(level); const p = level.path[i];
  for (let run = 0; run < 8; run++) {
    // start with the hammer somewhere clear of the stone
    let clear = false;
    for (let t = 0; t < 40 && !clear; t++) {
      const a = Math.random() * 7; sim.setHand(Math.cos(a) * 0.9, Math.sin(a) * 0.9); sim.place(p[0], p[1] + 0.2);
      const q = sim.hammer.getPosition(); clear = level.solids.every((s) => !inside(s.pts, q.x, q.y) && depth(s.pts, q.x, q.y) > 0.3);
    }
    if (!clear) { console.log('no clear start at', i); continue; }
    for (let k = 0; k < 360; k++) {
      if (k % 9 === 0) { const a = Math.random() * 7, r = Math.random() * TUNE.maxReach; sim.setHand(Math.cos(a) * r, Math.sin(a) * r); }
      sim.step(); steps++;
      if (k % 6) continue;
      for (const [who, b] of [['jar', sim.jar], ['hammer', sim.hammer]]) {
        const q = b.getPosition(); fastest = Math.max(fastest, b.getLinearVelocity().length());
        if (!Number.isFinite(q.x)) { console.log('NaN at', i); process.exit(1); }
        for (const s of level.solids) if (inside(s.pts, q.x, q.y)) { const d = depth(s.pts, q.x, q.y); worst = Math.max(worst, d); if (d > 0.12) { bad++; if (bad < 12) console.log(who, 'inside', s.kind, 'at', q.x.toFixed(2), q.y.toFixed(2), 'depth', d.toFixed(2), 'from', i); } }
      }
    }
  }
}
console.log({ steps, bad, worst: +worst.toFixed(3), fastest: +fastest.toFixed(1) });
process.exit(bad ? 1 : 0);
