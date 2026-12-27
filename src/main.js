import * as THREE from 'three';
import { Sim, DT, TUNE, WATER_X, WATER_Y } from './sim/world.js';
import { level, rough } from './sim/level.js';
import { Stone, stoneMaterial } from './render/terrain.js';
import { Sky } from './render/sky.js';
import { Water } from './render/water.js';
import { Man, SKINS } from './render/man.js';
import { buildProps, icicles } from './render/props.js';
import { Specks } from './render/specks.js';
import { Audio } from './audio.js';
import { Voice, ZONES } from './voice.js';
import { Hand } from './input.js';

const $ = (id) => document.getElementById(id);
const KEY = 'potluck.save.1', PREF = 'potluck.prefs';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const state = { mode: 'title', time: 0, falls: 0, high: 0, zone: 'lake', seen: ['lake'], ended: false };
const prefs = { sens: 1, sound: true, music: true, skin: 'nigel', ...read(PREF) };

// ---------- the picture ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
let ratio = Math.min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
const sky = new Sky(scene), water = new Water(scene), man = new Man(scene), specks = new Specks(scene);
const dot = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), new THREE.MeshBasicMaterial({ color: '#fff6e4', transparent: true, opacity: 0, depthTest: false, fog: false }));
dot.renderOrder = 9; scene.add(dot);
const audio = new Audio(), voice = new Voice($('voice'));

const mat = stoneMaterial();
const stone = new Stone();
for (const s of level.solids) {
  if (s.kind === 'rock' || s.kind === 'ice' || s.kind === 'asteroid') {
    const small = Math.abs(s.shade) === 2;
    stone.add(s.pts, {
      kind: s.kind, shade: small ? 0 : s.shade || 0,
      ...(s.big ? { back: -7, front: 1.05, taper: 1, cell: 0.5 } : small ? { back: -0.35, front: 0.4, cell: 0.16, relief: 0.12, lip: 0.1 } : s.floats ? { back: -1.7, front: 1.15, cell: 0.34, relief: 0.4, taper: 0.45 } : { back: -2.2, front: 1.1, cell: 0.38, relief: 0.45, taper: s.kind === 'ice' ? 0.94 : 0.85 }),
    });
  } else if (s.kind === 'bark') stone.add(s.pts, { kind: 'bark', back: -0.42, front: 0.42, cell: 0.17, relief: 0.2, lip: 0.08, taper: 0.7 });
}
// the back of the cave and of the yard
stone.add(rough([[20.7, 16.5], [36, 16.5], [36, 32], [24.5, 32], [22, 27], [21.4, 21]], 91, { amp: 0.35 }), { kind: 'rock', back: -8, front: -3.6, lip: -4.4, taper: 1, cell: 0.8, relief: 0.9, shade: -5 });
stone.add(rough([[23.6, 38], [35.5, 38], [35.5, 50], [25, 50], [24.6, 45]], 92, { amp: 0.35 }), { kind: 'rock', back: -8, front: -3.8, lip: -4.6, taper: 1, cell: 0.8, relief: 0.9, shade: -4 });
scene.add(stone.build(mat));
icicles(scene, level);

let live, sim;
const prev = { jar: [0, 0], ham: [0, 0] };
function newSim(save) {
  sim = new Sim(level);
  if (save) sim.restore(save);
  mark();
}
const mark = () => { const a = sim.jar.getPosition(), b = sim.hammer.getPosition(); prev.jar = [a.x, a.y]; prev.ham = [b.x, b.y]; };

// ---------- camera ----------
const focus = new THREE.Vector2(), view = { d: 17, h: 9.2, px: 60 };
function resize() {
  const w = innerWidth, h = innerHeight, k = 2 * Math.tan((camera.fov * Math.PI) / 360);
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h;
  view.d = Math.max(9.4 / k, 8.4 / (k * camera.aspect));
  view.h = view.d * k; view.px = h / view.h;
  camera.updateProjectionMatrix();
  specks.k = (h * ratio) / k;
}
addEventListener('resize', resize);
function aim(dt, snap) {
  const p = sim.jar.getPosition(), v = sim.jar.getLinearVelocity();
  const end = state.mode === 'end';
  const tx = end ? level.tea.x + 1 : p.x + THREE.MathUtils.clamp(v.x * 0.05, -0.7, 0.7);
  const ty = (end ? level.tea.y + 0.4 : p.y + 1.15 + THREE.MathUtils.clamp(v.y * 0.09, -2.4, 0.3)) + (state.mode === 'title' ? -0.02 : 0.05) * view.h;
  const far = Math.hypot(tx - focus.x, ty - focus.y);
  const k = snap ? 1 : 1 - Math.exp(-dt * (end ? 1.2 : 3.4 + far * 1.6));
  focus.x += (tx - focus.x) * k; focus.y += (ty - focus.y) * k;
  camera.position.set(focus.x, focus.y + view.d * 0.105, view.d);
  camera.lookAt(focus.x, focus.y, 0);
}

// ---------- playing ----------
const playing = () => state.mode === 'play';
const hand = new Hand(canvas, { playing, onPause: () => pause() });
let acc = 0, clock = 0, last = 0, still = 0, peak = 0, stuck = { y: 0, t: 0 }, rest = 0, slid = false;
const contact = { jar: 0, hammer: 0 };

function tick(dt) {
  let [dx, dy] = hand.take();
  const k = (prefs.sens * (hand.touch ? 1.5 : 1)) / view.px; // mouse: the hammer crosses the screen exactly as a pointer would
  dx *= k; dy *= -k;
  acc = Math.min(acc + dt, 0.1);
  const n = Math.floor(acc / DT);
  let scrape = 0;
  if (!n) { hand.dx += dx / k; hand.dy -= dy / k; }
  for (let i = 0; i < n; i++) {
    mark();
    sim.moveHand(dx / n, dy / n);
    sim.step();
    acc -= DT;
    scrape = Math.max(scrape, hear());
  }
  if (n) state.scrape = scrape;
}

function hear() {
  let drag = 0;
  const loud = { jar: 0, hammer: 0 }, at = {};
  for (const h of sim.hits) if (h.impulse > loud[h.who]) { loud[h.who] = h.impulse; at[h.who] = h; }
  for (const who of ['jar', 'hammer']) {
    const h = at[who], fresh = sim.time - contact[who] > 0.09;
    if (!h) continue;
    contact[who] = sim.time;
    const v = who === 'jar' ? sim.jar.getLinearVelocity().length() : sim.hammer.getLinearVelocity().length();
    const gate = who === 'jar' ? 9 : 2.6;
    if ((fresh && h.impulse > gate * 0.6) || h.impulse > gate * 4) {
      const s = Math.min(1, h.impulse / (gate * (who === 'jar' ? 9 : 8)));
      audio.hit(who, h.mat, 0.12 + s);
      if (s > 0.12) specks.dust(h.x, h.y, h.mat, s);
    }
    if (h.impulse > 0.4) drag = Math.max(drag, v);
  }
  if (sim.water) { const p = Math.min(1, sim.water.speed / 11); water.splash(sim.water.x, p * 0.5, clock); audio.splash(p); specks.splash(sim.water.x, WATER_Y, p); }
  return drag;
}

function story(dt) {
  const p = sim.jar.getPosition(), v = sim.jar.getLinearVelocity().length();
  state.time += dt; state.high = Math.max(state.high, p.y);
  if (p.y < WATER_Y + 0.4 && p.x < WATER_X - 1 && !state.wet) { state.wet = true; if (peak < 4) voice.say('lake'); }
  peak = Math.max(peak, p.y);
  if (p.x < 13 && p.x > 3 && p.y > 36 && p.y < 44) slid = true;
  still = v < 0.9 && sim.time - contact.jar < 0.2 ? still + dt : state.wet && v < 0.5 ? still + dt : 0;
  if (still > 0.55) {
    const drop = peak - p.y;
    if (drop > 4) {
      state.falls++;
      voice.say(slid ? 'slide' : drop > 24 ? 'big' : drop > 10 ? 'mid' : 'small', { now: true });
      if (drop > 14) audio.guitar();
      stuck = { y: p.y, t: 0 };
    }
    peak = p.y; slid = false; if (p.x > WATER_X) state.wet = false;
    let z = level.zones[0].id;
    for (const q of level.zones) if (p.y > q.y) z = q.id;
    state.zone = z;
    if (!state.seen.includes(z)) { state.seen.push(z); voice.say(z, { now: true }); if (z !== 'boulders') audio.guitar(1); }
  }
  if (Math.abs(p.y - stuck.y) > 2.2) stuck = { y: p.y, t: 0 };
  else if ((stuck.t += dt) > 150) { voice.say('long'); stuck.t = -120; }
  const e = level.end;
  rest = p.x > e.x0 && p.x < e.x1 && p.y > e.y && v < 1 ? rest + dt : 0;
  if (rest > 0.9) finish();
}

// ---------- screens ----------
const num = (n) => Math.round(n).toLocaleString('en-GB');
const clockText = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), q = Math.floor(s % 60), f = (x) => x.toLocaleString('en-GB', { minimumIntegerDigits: 2 }); return (h ? f(h) + ':' : '') + f(m) + ':' + f(q); };
const fallsText = (n) => (n === 0 ? 'without a single fall' : n === 1 ? 'with one fall' : `with ${num(n)} falls`);
function show(mode) {
  state.mode = mode;
  $('title').classList.toggle('on', mode === 'title'); $('menu').classList.toggle('on', mode === 'pause'); $('end').classList.toggle('on', mode === 'end');
  document.body.classList.toggle('playing', mode === 'play');
}
function save() {
  if (state.mode === 'title') return;
  write(KEY, { snap: sim.snapshot(), time: state.time, falls: state.falls, high: state.high, seen: state.seen, zone: state.zone, used: voice.used, ended: state.ended });
}
function play(e) {
  audio.start(); audio.hush(false);
  const first = state.time === 0, from = state.mode;
  show('play'); hand.take(); acc = 0;
  peak = sim.jar.getPosition().y;
  if (e && e.pointerType === 'mouse') hand.capture(canvas);
  if (from === 'title') { if (first) voice.say('start', { all: true }); else voice.say('back'); }
}
function pause() {
  if (!playing()) return;
  show('pause'); hand.release(); audio.hush(true); save();
  $('s-zone').textContent = ZONES[state.zone]; $('s-high').textContent = num(Math.max(0, sim.jar.getPosition().y - 0.5)) + ' m';
  $('s-time').textContent = clockText(state.time); $('s-falls').textContent = num(state.falls);
  $('reset').textContent = 'Start again'; $('reset').dataset.sure = '';
  $('resume').focus({ preventScroll: true });
}
// ---------- who is climbing ----------
function dress(step = 0) {
  const i = Math.max(0, SKINS.findIndex((q) => q.id === prefs.skin)), S = SKINS[(i + step + SKINS.length) % SKINS.length];
  prefs.skin = S.id; if (step) write(PREF, prefs);
  man.wear(S); voice.drink = S.drink;
  $('who').textContent = S.name; $('whence').textContent = S.from;
  $('e-line').textContent = S.drink === 'tea' ? 'The tea\u2019s gone cold. You made it, though.' : 'The coffee\u2019s gone cold. You made it, though.';
}
$('prev').addEventListener('click', () => dress(-1));
$('next').addEventListener('click', () => dress(1));
function restart() {
  Object.assign(state, { time: 0, falls: 0, high: 0, zone: 'lake', seen: ['lake'], ended: false, wet: false });
  voice.queue = []; stuck = { y: 0, t: 0 }; rest = 0; peak = 0;
  newSim(); aim(0, true); show('title'); play();
}
function finish() {
  state.ended = true; save(); show('end'); hand.release(); audio.guitar(2);
  $('e-stats').textContent = `${clockText(state.time)}, ${fallsText(state.falls)}.`;
}
$('go').addEventListener('click', play);
$('resume').addEventListener('click', play);
$('pause').addEventListener('click', pause);
$('again').addEventListener('click', restart);
$('reset').addEventListener('click', (e) => { const b = e.currentTarget; if (b.dataset.sure) restart(); else { b.dataset.sure = '1'; b.textContent = 'Sure? You lose the height'; } });
$('sens').value = prefs.sens;
$('sens').addEventListener('input', (e) => { prefs.sens = +e.target.value; write(PREF, prefs); });
for (const [id, k] of [['snd', 'sound'], ['mus', 'music']]) {
  const b = $(id), put = () => { b.setAttribute('aria-pressed', prefs[k]); audio[k] = prefs[k] ? 1 : 0; audio.level(); };
  b.addEventListener('click', () => { prefs[k] = !prefs[k]; write(PREF, prefs); put(); }); put();
}
addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow') && state.mode === 'title') { if (e.key === 'ArrowLeft') dress(-1); if (e.key === 'ArrowRight') dress(1); } else if (e.key === 'Escape' || e.key === 'p') { if (playing()) pause(); else if (state.mode === 'pause' && e.key === 'p') play(); } });
addEventListener('visibilitychange', () => { if (document.hidden) { if (playing()) pause(); audio.hush(true); } });
addEventListener('pagehide', save);
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); save(); });
canvas.addEventListener('webglcontextrestored', () => location.reload());
setInterval(() => playing() && save(), 2000);

// ---------- every frame ----------
const lerp = (a, b, k) => a + (b - a) * k;
let slow = 0, frames = 0;
function draw(dt) {
  const k = playing() ? acc / DT : 1, j = sim.jar.getPosition(), h = sim.hammer.getPosition(), v = sim.jar.getLinearVelocity();
  aim(dt);
    // when something holds the hammer back, a faint dot shows where the hand has got to
  const gx = sim.target.x - (h.x - j.x), gy = sim.target.y + TUNE.pivot.y - (h.y - j.y), away = playing() ? THREE.MathUtils.smoothstep(Math.hypot(gx, gy), 0.35, 0.8) : 0;
  dot.material.opacity += (away * 0.5 - dot.material.opacity) * Math.min(1, dt * 12); dot.visible = dot.material.opacity > 0.01;
  dot.position.set(j.x + sim.target.x, j.y + TUNE.pivot.y + sim.target.y, 1.4);
  man.update({ jx: lerp(prev.jar[0], j.x, k), jy: lerp(prev.jar[1], j.y, k), hx: lerp(prev.ham[0], h.x, k), hy: lerp(prev.ham[1], h.y, k), ground: sim.groundAngle, vx: v.x, vy: v.y, force: playing() ? sim.force || 0 : 40, target: sim.target }, dt, clock);
  sim.swings.forEach((b, i) => { const p = b.getPosition(); live.buckets[i].position.set(p.x, p.y, 0); live.buckets[i].rotation.z = b.getAngle(); });
  sim.loose.forEach((b, i) => { const p = b.getPosition(); live.fruit[i].position.set(p.x, p.y, 0); live.fruit[i].rotation.z = b.getAngle(); });
  sky.update(focus.y - 1, clock, dt, focus);
  water.update(clock, sky, camera);
  specks.update(dt, clock, focus, view.h);
  live.wind.value = clock;
  live.reeds.visible = focus.y < 22;
  live.lantern.intensity = 16 + Math.sin(clock * 9) * 0.8 + Math.sin(clock * 23) * 0.6;
  live.lantern.visible = Math.abs(focus.y - 12) < 18; live.bulb.visible = !live.lantern.visible;
  live.lamp.visible = clock % 1.8 < 1.1;
  audio.ambience({ y: Math.max(0, j.y), speed: v.length(), scrape: playing() ? state.scrape || 0 : 0, lake: THREE.MathUtils.clamp(1 - j.y / 9, 0, 1) * THREE.MathUtils.clamp(1.3 - (j.x + 4) / 16, 0.15, 1), air: THREE.MathUtils.clamp((106 - j.y) / 22, 0.08, 1) });
  renderer.render(scene, camera);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  const dt = Math.min(Math.max(raw, 0), 0.05);
  clock += dt;
  if (playing()) { tick(dt); if (playing()) story(dt); }
  voice.update(clock);
  draw(dt);
  // a phone that cannot keep up gets fewer pixels, not fewer frames
  if (playing() && raw < 0.2) { frames++; slow += raw; if (frames === 90) { if (slow / 90 > 0.0205 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); resize(); } frames = slow = 0; } }
}

async function boot() {
  resize();
  const old = read(KEY);
  newSim(old && !old.ended ? old.snap : null);
  if (old && !old.ended) { Object.assign(state, { time: old.time || 0, falls: old.falls || 0, high: old.high || 0, seen: old.seen || ['lake'], zone: old.zone || 'lake' }); voice.used = old.used || {}; }
  await Promise.race([Promise.all(['600 40px "Zilla Slab"', '500 40px "Zilla Slab"', '400 40px Caprasimo'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  live = buildProps(scene, level);
  dress(); aim(0, true);
  $('go').disabled = false; $('go').textContent = state.time ? 'Carry on' : 'Start climbing';
  $('hint').textContent = hand.touch ? 'Drag anywhere. The hammer follows your finger.' : 'Move the mouse. The hammer follows it.';
  requestAnimationFrame((t) => { last = t; frame(t); });
  if (import.meta.env.DEV) window.game = { get sim() { return sim; }, state, level, play, renderer, scene, camera, focus, view, hand, aim, mark, finish, dress, man, TUNE };
}
boot();
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
