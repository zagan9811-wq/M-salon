// The mountain. Plain outlines in metres, counter-clockwise. What is written here is both what you hit and what
// gets drawn, so there is one source for the two.

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Break long straight edges into short crooked ones, so stone looks and grips like stone.
export function rough(pts, seed, { step = 0.85, amp = 0.07 } = {}) {
  const rand = rng(seed), out = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    out.push(p);
    const n = Math.min(Math.floor(len / step), 400);
    for (let k = 1; k < n; k++) {
      const t = (k + (rand() - 0.5) * 0.5) / n, o = (rand() - 0.5) * 2 * amp;
      out.push([p[0] + dx * t - (dy / len) * o, p[1] + dy * t + (dx / len) * o]);
    }
  });
  return out;
}

const solids = [];
const rock = (seed, pts, o = {}) => solids.push({ mat: 'rock', kind: 'rock', ...o, pts: rough(pts, seed, o.rough) });
const thing = (kind, mat, pts, o = {}) => solids.push({ kind, mat, pts, ...o });
const at = (x, y, pts) => pts.map((p) => [x + p[0], y + p[1]]);
const box = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// ---- the mass of the mountain: the lake bed, the bank, then the face from bottom to top, listed upwards ----
const face = [
  [-40, -3.2], [-15, -3], [-9.5, -2.3], [-6, -0.8], [-4.2, -0.1], [-1, 0], [5, 0.05], [9, 0], [20.6, 0],
  // right wall of the chimney, with its nubs
  [20.6, 7.3], [20.1, 7.55], [20.1, 7.85], [20.65, 7.95],
  [20.6, 11.7], [20.1, 11.95], [20.1, 12.25], [20.65, 12.35],
  [20.6, 15.6], [20.2, 15.85], [20.2, 16.1], [20.65, 16.2], [20.7, 17],
  // the cave with the furniture in it
  [35, 17.1], [35.2, 22.6], [33, 22.9], [33, 23.3], [35.3, 23.4], [35.4, 29.6], [30, 30.6], [23.8, 29.7],
  // the pomegranate wall: ledge over ledge, nothing under them but the lake
  [22.0, 30.1], [21.6, 30.35], [21.6, 30.6], [23.3, 30.65],
  [23.2, 32.6], [22.1, 32.95], [21.8, 33.1], [21.8, 33.3], [23.3, 33.4],
  [23.2, 35.3], [21.7, 35.6], [21.4, 35.75], [21.4, 35.95], [23.1, 36.05],
  [23.0, 37.8], [22.2, 38.1], [22, 38.3], [22, 38.55], [22.6, 38.7],
  // the yard with the bucket
  [30.8, 38.9], [31.1, 40.7], [31.6, 41.1], [34.4, 41.2], [34.6, 47.8], [31, 48.7], [23.4, 49], [22.4, 49.8], [22.5, 50.3],
];
const crown = [
  [26, 50.4], [27.5, 50.9], [33, 52.7], [33.3, 54.4], [33.7, 54.7], [36.6, 54.9], [37, 57.8], [37.6, 63.9], [40, 64.4], [45, 66.5], [52, 67],
  [52, -9], [-40, -9],
];
// listed clockwise above, so turn it round
rock(11, [...face, ...crown].reverse(), { big: true });

// ---- 2. the dead palm ----
thing('palm', 'palm', [
  [5.85, -0.16], [7.25, -0.16], [7.05, 0.55], [7.12, 1.56], [7.62, 1.79], [7.58, 1.95], [7.2, 1.89], [7.35, 2.93], [7.0, 3.08], [6.62, 2.96], [6.52, 2.30], [6.05, 2.43], [5.98, 2.29], [6.45, 2.09], [6.32, 1.36], [5.72, 1.54], [5.64, 1.39], [6.24, 1.13], [6.12, 0.47],
]);

// ---- 3. the boulders ----
rock(21, [[10, -0.3], [13.3, -0.3], [13.1, 1.2], [11.9, 1.7], [10.6, 1.25]], { shade: 1 });
rock(22, [[12.7, -0.3], [16.5, -0.3], [16.4, 2.9], [15, 3.45], [13.3, 3]], { shade: -1 });
rock(23, [[15.7, -0.3], [21, -0.3], [21, 5.4], [16.8, 5.2], [15.9, 4.5]], { shade: 1 });

// ---- 4. the pillar that makes the chimney ----
rock(31, [
  [15.9, 8.3], [17.4, 8], [18, 8.6], [18, 9.5], [18.5, 9.75], [18.5, 10.05], [17.95, 10.15], [18, 13.7], [18.45, 13.95], [18.45, 14.25],
  [17.95, 14.35], [18, 17.1], [17.4, 17.5], [15.8, 17.3], [15.3, 14], [15.5, 11],
], { shade: -1 });

// ---- 5. the household ----
const F = 17.03;
thing('sofa', 'cloth', at(23.4, F, [[0, 0], [2.5, 0], [2.55, 1.35], [2.1, 1.4], [1.95, 0.62], [0.4, 0.62], [0.35, 0.85], [0, 0.85]]));
thing('fridge', 'metal', box(27, 28.4, F, F + 2.4));
thing('cupboard', 'wood', box(29.3, 31.5, F, F + 4.2));
thing('plank', 'wood', [[27.6, 24.9], [31.2, 25.15], [31.18, 25.38], [27.58, 25.13]], { ropes: 30.9 });
thing('roof', 'metal', [[22.8, 26.35], [26.4, 26.75], [26.38, 26.95], [22.78, 26.55]], { ropes: 30.7 });

// ---- 6. up to the pomegranates ----
rock(41, [[18.5, 27.6], [19.6, 27.2], [20.7, 27.7], [20.8, 28.4], [18.4, 28.5]], { shade: 1, floats: true });

// ---- 7. the yard ----
rock(51, [[23.2, 43.7], [24.4, 43.3], [25.6, 43.8], [25.7, 44.5], [23.1, 44.6]], { shade: 1, floats: true });
rock(52, [[19.3, 46.2], [20.5, 45.8], [21.6, 46.3], [21.7, 47], [19.2, 47.1]], { shade: -1, floats: true });
// the slide that keeps its promise
thing('slide', 'slide', [
  [2.2, 36.6], [6, 37.4], [10, 39.4], [14.2, 42.9], [16.2, 45.6], [17.7, 46.7], [17.7, 47.05], [16, 46.8], [13.9, 43.3], [9.7, 39.8], [5.8, 37.75], [2.2, 36.95],
]);

// ---- 8. the ice ----
const ice = (seed, pts, o) => rock(seed, pts, { mat: 'ice', kind: 'ice', rough: { step: 1.1, amp: 0.03 }, ...o });
ice(61, [[26.4, 50], [33.3, 51.6], [33.2, 53], [31, 52.45], [29, 51.7], [27.2, 51.1]]);
ice(62, [[27.6, 57.6], [30, 56.9], [33.4, 57], [34, 57.5], [30.5, 58.1], [27.6, 58.75]]);
ice(63, [[22.6, 60.3], [24.5, 59.7], [26.3, 60.1], [26.4, 60.65], [24.6, 60.75], [22.6, 61.05]]);
ice(64, [[27.7, 62.2], [29.5, 62.2], [32.2, 63.3], [32.3, 64], [30, 63.35], [27.7, 62.85]]);
ice(65, [[33, 64.4], [34.4, 63.4], [38, 63.2], [38, 65.6], [36.6, 66.1], [33.2, 65.8]]);
const stub = (seed, x, y, w = 0.5, h = 0.42) => rock(seed, [[x - w / 2, y - 0.4], [x + w / 2, y - 0.4], [x + w * 0.4, y + h * 0.8], [x, y + h], [x - w * 0.42, y + h * 0.85]], { shade: -2, rough: { step: 9 } });
stub(71, 29.4, 51.85);
stub(72, 31.9, 52.7);
stub(73, 32, 57.8);
stub(74, 28.6, 58.5);
stub(75, 24.2, 60.8);
stub(76, 28.8, 63.05);
stub(77, 31.4, 63.75);
stub(78, 34.2, 65.9);

// ---- 9. the mast: alternate arms, 2 m apart ----
const MAST = { x: 34.8, from: 65.8, to: 88 };
const arm = (x0, x1, y) => thing('arm', 'metal', box(x0, x1, y, y + 0.16));
arm(34.9, 36.6, 68.2);
arm(33, 34.7, 70.55);
arm(34.9, 36.6, 72.9);
arm(32.9, 34.6, 75.25);
arm(34.9, 36.5, 77.6);
thing('dish', 'metal', [[31.8, 80.4], [32.5, 79.85], [33.8, 79.7], [34.7, 79.9], [34.7, 80.1], [33.8, 79.95], [32.6, 80.1], [31.95, 80.6]]);
arm(35, 36.6, 82.2);
arm(33, 34.5, 84.5);
arm(35, 36.5, 86.8);

// ---- 10. space ----
const drift = (seed, x, y, w, h) => rock(seed, Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * Math.PI * 2, k = 0.82 + 0.25 * rng(seed * 31 + i)();
  return [x + Math.cos(a) * w * k, y + Math.sin(a) * h * k];
}), { mat: 'asteroid', kind: 'asteroid', floats: true });
drift(81, 33, 89, 1.1, 0.7);
drift(82, 36.6, 91.6, 1.2, 0.8);
drift(83, 33, 94.2, 1.1, 0.75);
drift(84, 29.4, 97.2, 1.3, 0.8);
drift(85, 33.4, 100.4, 1.1, 0.8);
drift(86, 37, 103.8, 1.2, 0.8);
rock(87, [[31.2, 107.2], [33, 106.4], [34.6, 107.2], [34.8, 107.9], [31.1, 107.9]], { mat: 'asteroid', kind: 'asteroid', floats: true });

export const level = {
  start: { x: 0, y: 0.6 },
  solids,
  mast: MAST,
  tea: { x: 32.1, y: 107.9 },
  end: { x0: 30.6, x1: 35.3, y: 108.2 },
  space: { from: 87, to: 104, least: 0.32 },
  bounds: { left: -22, right: 48 },
  swings: [{
    x: 28.2, y: 48.7, rope: 6.1, mat: 'wood', density: 9,
    shapes: [
      [[-0.62, -0.5], [0.62, -0.5], [0.78, 0.42], [-0.78, 0.42]],
    ],
  }],
  fruit: [
    { x: 22.7, y: 30.9, r: 0.17 }, { x: 23, y: 30.9, r: 0.15 }, { x: 22.6, y: 33.6, r: 0.17 }, { x: 22.95, y: 33.6, r: 0.16 },
    { x: 22.4, y: 36.25, r: 0.17 }, { x: 22.75, y: 36.3, r: 0.15 }, { x: 24.2, y: 39, r: 0.17 }, { x: 24.6, y: 39, r: 0.16 }, { x: 25.1, y: 39, r: 0.18 },
  ],
  // Where a careful climber comes to rest on the way up. Used for testing and for naming the places.
  path: [
    [0, 0.5], [6.95, 3.45], [8.6, 0.5], [11.9, 2.2], [14.8, 3.95], [18.2, 5.8], [19.3, 9.2], [19.3, 12.6], [22, 17.5], [25.2, 18.4], [27.7, 19.95], [30.4, 21.75],
    [33.9, 23.85], [29.2, 25.8], [24.6, 27.3], [19.6, 28.95], [22.3, 31.15], [22.4, 33.85], [22.1, 36.5], [23.2, 39.25], [32.8, 41.7], [28.2, 43.6],
    [24.4, 45.1], [20.4, 47.6], [23.8, 50.9], [28.6, 52.1], [35.2, 55.4], [31.2, 58.55], [28.0, 59.2], [24.6, 61.3], [28.3, 63.4], [31, 64.1], [35.2, 66.5],
    [35.8, 68.9], [33.8, 71.2], [35.8, 73.6], [33.7, 75.9], [35.7, 78.3], [33.6, 80.5], [35.8, 82.9], [33.7, 85.2], [35.8, 87.5],
    [33, 90.2], [36.6, 92.9], [33, 95.4], [29.4, 98.5], [33.4, 101.7], [37, 105.1], [33.4, 108.4],
  ],
  zones: [
    { id: 'lake', y: -9 }, { id: 'boulders', y: 1.6 }, { id: 'chimney', y: 6.5 }, { id: 'house', y: 17.2 }, { id: 'fruit', y: 27.9 },
    { id: 'yard', y: 38.9 }, { id: 'ice', y: 50.3 }, { id: 'mast', y: 67.5 }, { id: 'space', y: 88.5 },
  ],
};
// Nobody should fall off the edge of the world.
for (const [x0, x1] of [[level.bounds.left - 1, level.bounds.left], [level.bounds.right, level.bounds.right + 1]]) {
  solids.push({ mat: 'slide', kind: 'none', pts: box(x0, x1, -10, 140) });
}
