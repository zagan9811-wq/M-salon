// The climber: plays the real simulation with human-speed hand moves and has to get from each resting place to the next.
//   node tools/climb.mjs            every stretch
//   node tools/climb.mjs 14 18      stretches starting at 14..18 (a third number: seconds allowed per try)
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { Sim, DT, TUNE } from '../src/sim/world.js';
import { level } from '../src/sim/level.js';

const HAND = 11; // m/s, a brisk but human hand
function climb(i, seed) {
  let a = seed * 7919 + i * 104729 + 1;
  const R = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const sim = new Sim(level, { loose: false });
  const from = level.path[i], to = level.path[i + 1];
  sim.place(from[0], from[1] + 0.25);
  for (let k = 0; k < 90; k++) sim.step();
  const act = (m) => {
    for (const [x, y, hold] of m) {
      for (let k = 0, n = Math.round(hold / DT); k < n; k++) {
        const dx = x - sim.target.x, dy = y - sim.target.y, d = Math.hypot(dx, dy), s = Math.min(1, (HAND * DT) / (d || 1));
        sim.moveHand(dx * s, dy * s);
        sim.step();
      }
    }
  };
  const cost = () => {
    const p = sim.jar.getPosition(), v = sim.jar.getLinearVelocity();
    const dy = to[1] - p.y;
    return Math.hypot(p.x - to[0], dy > 0 ? dy * 1.6 : dy * 0.7) + Math.max(0, v.length() - 2.5) * 0.12;
  };
  let pool = [{ s: sim.snapshot(), c: cost(), n: 0 }];
  let best = pool[0].c, tries = 0;
  const until = Date.now() + workerData.seconds * 1000;
  for (let gen = 0; gen < 60 && Date.now() < until; gen++) {
    const next = [];
    for (let k = 0; k < 180; k++) {
      const p = pool[Math.floor(R() * R() * pool.length)];
      const m = Array.from({ length: 1 + Math.floor(R() * 3) }, () => {
        const an = R() * Math.PI * 2, r = 0.5 + R() * (TUNE.maxReach - 0.5);
        return [Math.cos(an) * r, Math.sin(an) * r, 0.12 + R() * 0.45];
      });
      sim.restore(p.s); act(m); tries++;
      const c = cost();
      const pos = sim.jar.getPosition();
      if (Math.abs(pos.x - to[0]) < 0.9 && Math.abs(pos.y - to[1]) < 0.6) {
        const s = sim.snapshot();
        act([[sim.target.x, sim.target.y, 0.7]]);
        const q = sim.jar.getPosition();
        if (Math.abs(q.x - to[0]) < 1.1 && Math.abs(q.y - to[1]) < 0.7 && sim.jar.getLinearVelocity().length() < 1) return { i, ok: true, moves: gen + 1, tries };
        next.push({ s, c });
      } else next.push({ s: sim.snapshot(), c });
    }
    next.sort((x, y) => x.c - y.c);
    // keep the best, and a few odd ones so it can go round an overhang
    pool = [...next.slice(0, 14), ...Array.from({ length: 6 }, () => next[14 + Math.floor(R() * 50)])];
    best = Math.min(best, pool[0].c);
  }
  return { i, ok: false, best: +best.toFixed(2), tries };
}

if (!isMainThread) {
  parentPort.on('message', (i) => {
    let r;
    for (let s = 1; s <= workerData.seeds; s++) { r = climb(i, s); r.seed = s; if (r.ok) break; }
    parentPort.postMessage(r);
  });
} else {
  const [a = 0, b = level.path.length - 2, seconds = 9] = process.argv.slice(2).map(Number);
  const jobs = Array.from({ length: b - a + 1 }, (_, k) => a + k), res = [];
  await Promise.all(Array.from({ length: 4 }, () => new Promise((done) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { seeds: 2, seconds } });
    const feed = () => (jobs.length ? w.postMessage(jobs.shift()) : (w.terminate(), done()));
    w.on('message', (r) => { res.push(r); feed(); });
    w.on('error', (e) => { console.error(e); done(); });
    feed();
  })));
  res.sort((x, y) => x.i - y.i);
  for (const r of res) console.log(`${r.i}->${r.i + 1}`, r.ok ? `ok in ${r.moves} moves (seed ${r.seed})` : `STUCK, closest ${r.best}`);
  const bad = res.filter((r) => !r.ok);
  console.log(bad.length ? `${bad.length} stretches not climbed` : 'every stretch climbed');
  process.exit(bad.length ? 1 : 0);
}
