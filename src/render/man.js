// The men, their pots and the hammer. Every pot keeps to the same collider; everything above it is a puppet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TUNE } from '../sim/world.js';

const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const canvas = (w, h, draw) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const V2 = (a) => a.map((p) => new THREE.Vector2(p[0], p[1]));

// one mesh per material inside a group that moves as a whole
const fuse = (g, keep = []) => {
  const bins = new Map();
  for (const m of [...g.children]) {
    if (!m.isMesh || keep.includes(m) || Array.isArray(m.material)) continue;
    m.updateMatrix();
    const k = m.material.uuid, q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    q.applyMatrix4(m.matrix); q.clearGroups();
    if (!bins.has(k)) bins.set(k, [m.material, []]);
    bins.get(k)[1].push(q); g.remove(m);
  }
  for (const [mat, list] of bins.values()) g.add(mesh(mergeGeometries(list), mat));
};
const speckle = (x, w, h, n, c, a, sw = 60, sh = 2) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${c[i % c.length]},${Math.random() * a})`; x.fillRect(Math.random() * w - sw / 2, Math.random() * h, 6 + Math.random() * sw, 1 + Math.random() * sh); } };

// ---- what they sit in. Every profile keeps to the same collider. ----
const POTS = {
  cauldron(g) {
    const iron = new THREE.MeshStandardMaterial({ roughness: 0.62, map: canvas(512, 256, (x, w, h) => { x.fillStyle = '#4b4f56'; x.fillRect(0, 0, w, h); speckle(x, w, h, 900, ['20,20,24', '150,156,168'], 0.12, 30); speckle(x, w, h, 60, ['140,72,34'], 0.3, 26, 8); }) });
    g.add(mesh(new THREE.LatheGeometry(V2([[0, -0.5], [0.22, -0.5], [0.36, -0.42], [0.47, -0.28], [0.54, -0.08], [0.56, 0.08], [0.53, 0.24], [0.46, 0.35], [0.44, 0.38], [0.5, 0.42], [0.5, 0.47], [0.46, 0.49], [0.4, 0.47], [0.38, 0.36], [0.36, 0.2], [0, 0.18]]), 44), iron));
    const band = mesh(new THREE.TorusGeometry(0.562, 0.014, 6, 48), iron, 0, 0.06, 0); band.rotation.x = Math.PI / 2; g.add(band);
    for (const q of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 20), iron, q * 0.55, 0.2, 0.1); r.rotation.y = Math.PI / 2 - q * 0.3; g.add(r); }
  },
  barrel(g) {
    const oak = new THREE.MeshStandardMaterial({ roughness: 0.82, map: canvas(1024, 256, (x, w, h) => { for (let i = 0; i < 20; i++) { x.fillStyle = ['#9a6a3c', '#8c5d33', '#a57445', '#845630'][(i * 7) % 4]; x.fillRect((i * w) / 20, 0, w / 20, h); for (let k = 0; k < 16; k++) { x.fillStyle = `rgba(50,26,10,${Math.random() * 0.2})`; x.fillRect((i * w) / 20 + (Math.random() * w) / 21, Math.random() * h, 1.5, 40 + Math.random() * 150); } x.fillStyle = 'rgba(28,14,6,.75)'; x.fillRect((i * w) / 20, 0, 3, h); } }) });
    g.add(mesh(new THREE.LatheGeometry(V2([[0, -0.5], [0.35, -0.5], [0.44, -0.34], [0.52, -0.14], [0.55, 0.02], [0.535, 0.2], [0.49, 0.36], [0.455, 0.47], [0.41, 0.47], [0.4, 0.3], [0, 0.22]]), 40), oak));
    const hoop = std('#5c6066', 0.5); for (const [y, r] of [[-0.36, 0.442], [-0.15, 0.523], [0.2, 0.541], [0.38, 0.49]]) { const m = mesh(new THREE.CylinderGeometry(r + (y < 0 ? 0.014 : -0.008), r + (y < 0 ? -0.012 : 0.012), 0.062, 40, 1, true), hoop, 0, y, 0); g.add(m); }
  },
  bin(g) {
    const zinc = new THREE.MeshStandardMaterial({ roughness: 0.48, map: canvas(512, 256, (x, w, h) => { x.fillStyle = '#a7aeb2'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '80,90,98'},${Math.random() * 0.14})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 22, 6 + Math.random() * 14, Math.random() * 3, 0, 7); x.fill(); } speckle(x, w, h, 40, ['128,70,34'], 0.3, 20, 9); }) });
    const p = [[0, -0.5], [0.34, -0.5], [0.36, -0.47]]; for (let i = 0; i <= 30; i++) { const t = i / 30, y = -0.45 + t * 0.86, r = 0.37 + 0.18 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) - Math.max(0, t - 0.75) * 0.16; p.push([r + (i % 4 < 2 ? 0.012 : -0.004), y]); }
    p.push([0.535, 0.42], [0.54, 0.46], [0.505, 0.48], [0.46, 0.45], [0.44, 0.3], [0, 0.2]);
    g.add(mesh(new THREE.LatheGeometry(V2(p), 44), zinc));
    for (const q of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 18, Math.PI), std('#7c8388', 0.5), q * 0.55, 0.16, 0.06); r.rotation.set(0, Math.PI / 2, Math.PI); g.add(r); }
  },
  copper(g) {
    const cu = new THREE.MeshStandardMaterial({ roughness: 0.32, map: canvas(512, 256, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#d08a52'); q.addColorStop(1, '#8f4c28'); x.fillStyle = q; x.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${i % 2 ? '255,214,170' : '80,32,14'},${Math.random() * 0.13})`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 5 + Math.random() * 6, 0, 7); x.fill(); } }) });
    g.add(mesh(new THREE.LatheGeometry(V2([[0, -0.5], [0.3, -0.5], [0.42, -0.43], [0.51, -0.24], [0.555, 0.0], [0.55, 0.14], [0.5, 0.3], [0.46, 0.4], [0.49, 0.44], [0.5, 0.47], [0.46, 0.49], [0.41, 0.46], [0.38, 0.3], [0, 0.2]]), 44), cu));
    const brass = std('#d6b057', 0.3); const b = mesh(new THREE.TorusGeometry(0.485, 0.02, 8, 48), brass, 0, 0.46, 0); b.rotation.x = Math.PI / 2; g.add(b);
    for (const q of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 20), brass, q * 0.55, 0.2, 0.08); r.rotation.y = Math.PI / 2; g.add(r); }
  },
};

// ---- shirts, painted on the torso. u=.5 is the front, v runs down from the neck. ----
const cloth = (draw) => canvas(1024, 512, draw);
const neck = (x, skin, rx, ry) => { x.fillStyle = skin; for (const u of [0.5]) { x.beginPath(); x.moveTo(u * 1024 - rx, 0); x.lineTo(u * 1024, ry); x.lineTo(u * 1024 + rx, 0); x.fill(); } };
const buttons = (x, c, r, ys) => { x.fillStyle = c; for (const y of ys) { x.beginPath(); x.arc(512, y, r, 0, 7); x.fill(); } };
const plaid = (x, w, h, base, bars) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (const [c, s, t, o] of bars) { x.fillStyle = c; for (let i = o; i < w; i += s) x.fillRect(i, 0, t, h); for (let i = o; i < h; i += s) x.fillRect(0, i, w, t); } };

export const SKINS = [
  {
    id: 'nigel', name: 'Nigel', from: 'Yorkshire', drink: 'tea', pot: 'cauldron', skin: '#d9a688', hair: '#a9a49b', face: 'moustache', hat: 'flatcap', sleeve: '#e9e6dc', fore: null,
    shirt: (x, w, h) => { // tweed waistcoat over a white shirt, brown tie
      x.fillStyle = '#6b5f49'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${['32,28,20', '170,150,110', '110,70,40'][i % 3]},${Math.random() * 0.3})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
      x.fillStyle = '#eeebe2'; for (const u of [0.25, 0.75]) { x.beginPath(); x.ellipse(u * w, 0, 78, 250, 0, 0, 7); x.fill(); } x.beginPath(); x.moveTo(402, 0); x.lineTo(512, 300); x.lineTo(622, 0); x.fill();
      x.fillStyle = '#7d2f28'; x.beginPath(); x.moveTo(488, 0); x.lineTo(536, 0); x.lineTo(530, 40); x.lineTo(545, 250); x.lineTo(512, 300); x.lineTo(479, 250); x.lineTo(494, 40); x.fill();
      x.strokeStyle = 'rgba(30,24,16,.7)'; x.lineWidth = 4; x.beginPath(); x.moveTo(512, 300); x.lineTo(512, h); x.stroke(); buttons(x, '#2c241a', 8, [335, 385, 435]);
    },
  },
  {
    id: 'earl', name: 'Earl', from: 'Tennessee', drink: 'coffee', pot: 'bin', skin: '#dba383', hair: '#9a4f24', face: 'beard', hat: 'trucker', sleeve: '#a5352b', fore: null,
    shirt: (x, w, h) => { // red flannel, open over a white tee
      plaid(x, w, h, '#a5352b', [['rgba(24,20,24,.5)', 86, 34, 0], ['rgba(24,20,24,.35)', 86, 8, 52], ['rgba(240,220,190,.35)', 86, 4, 68]]);
      x.fillStyle = '#e8e4d9'; x.beginPath(); x.moveTo(430, 0); x.lineTo(594, 0); x.lineTo(556, h); x.lineTo(468, h); x.fill(); neck(x, '#dba383', 46, 50);
      x.fillStyle = 'rgba(20,10,10,.35)'; x.fillRect(424, 0, 8, h); x.fillRect(592, 0, 8, h);
    },
  },
  {
    id: 'walt', name: 'Walt', from: 'West Texas', drink: 'coffee', pot: 'barrel', skin: '#c98f68', hair: '#5b4230', face: 'handlebar', hat: 'cowboy', sleeve: '#5d7d9e', fore: '#5d7d9e', scarf: '#b23a2c',
    shirt: (x, w, h) => { // denim with a yoke and pearl snaps
      x.fillStyle = '#5d7d9e'; x.fillRect(0, 0, w, h); for (let i = 0; i < 7000; i++) { x.fillStyle = `rgba(${i % 2 ? '230,240,250' : '20,36,60'},${Math.random() * 0.16})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 5); }
      x.strokeStyle = 'rgba(232,214,170,.8)'; x.lineWidth = 4; x.setLineDash([10, 7]); x.beginPath(); x.moveTo(256, 190); x.lineTo(390, 240); x.lineTo(512, 190); x.lineTo(634, 240); x.lineTo(768, 190); x.stroke(); x.setLineDash([]);
      x.fillStyle = 'rgba(16,30,52,.55)'; x.fillRect(486, 60, 3, h); x.fillRect(536, 60, 3, h); buttons(x, '#f1ece0', 9, [120, 200, 280, 360, 440]);
    },
  },
  {
    id: 'barnaby', name: 'Barnaby', from: 'London', drink: 'tea', pot: 'copper', skin: '#e0ae92', hair: '#6d4a30', face: 'clean', hat: 'bearskin', sleeve: '#b3261f', fore: '#b3261f', gloves: '#f2efe8',
    shirt: (x, w, h) => { // red tunic, white belt, brass buttons
      x.fillStyle = '#b3261f'; x.fillRect(0, 0, w, h); speckle(x, w, h, 900, ['60,0,0', '255,150,130'], 0.08, 20);
      x.fillStyle = '#1d2240'; x.fillRect(0, 0, w, 44); x.fillStyle = '#f0ece2'; x.fillRect(0, 44, w, 7); x.fillRect(507, 50, 5, h); x.fillRect(0, 380, w, 66);
      x.fillStyle = '#d9b14d'; x.fillRect(478, 372, 68, 82); buttons(x, '#e2bd5c', 13, [92, 160, 228, 296, 352]);
    },
  },
];

const fuzz = (geo, amt, seed = 1) => { const P = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = Math.sin(v.x * 71 + seed) * Math.sin(v.y * 63 + seed * 2) * Math.sin(v.z * 67); v.multiplyScalar(1 + n * amt); P.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; };
const HATS = {
  flatcap(h, S) {
    const tweed = new THREE.MeshStandardMaterial({ roughness: 1, map: canvas(256, 256, (x, w, hh) => { x.fillStyle = '#7a7160'; x.fillRect(0, 0, w, hh); for (let i = -hh; i < w; i += 16) { x.strokeStyle = 'rgba(38,32,24,.45)'; x.lineWidth = 5; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + hh, hh); x.stroke(); } for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${i % 2 ? '220,205,170' : '30,26,20'},${Math.random() * 0.3})`; x.fillRect(Math.random() * w, Math.random() * hh, 2, 2); } }) });
    const g = new THREE.SphereGeometry(0.232, 28, 14, 0, Math.PI * 2, 0, 1.75), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); P.setY(i, Math.max(y, -0.03) * (0.5 - z * 0.75)); P.setZ(i, z * 1.12 + 0.012); } g.computeVertexNormals();
    h.add(mesh(g, tweed, 0, 0.115, -0.005));
    const peak = mesh(new THREE.CylinderGeometry(0.2, 0.205, 0.018, 24, 1, false, -1.15, 2.3), tweed, 0, 0.1, 0.085); peak.rotation.x = 0.2; h.add(peak);
  },
  trucker(h) {
    const red = std('#b8322a', 0.8), white = std('#ece8de', 0.95), g = (a, b) => new THREE.SphereGeometry(0.216, 24, 14, a, b, 0, 1.62);
    const front = mesh(g(0.15, Math.PI - 0.3), red, 0, 0.085, 0.0), back = mesh(g(Math.PI - 0.16, Math.PI + 0.32), white, 0, 0.085, 0); front.scale.set(0.97, 1.02, 1.03); back.scale.set(0.96, 0.98, 1); front.rotation.y = back.rotation.y = Math.PI; front.rotation.y = 0; back.rotation.y = 0;
    h.add(front, back);
    const p = new THREE.CylinderGeometry(0.17, 0.17, 0.014, 28, 1, false, -Math.PI / 2, Math.PI), P = p.attributes.position; for (let i = 0; i < P.count; i++) { P.setZ(i, P.getZ(i) * 1.25); P.setY(i, P.getY(i) - P.getX(i) ** 2 * 1.9); } p.computeVertexNormals();
    const peak = mesh(p, red, 0, 0.115, 0.175); peak.rotation.x = 0.14; h.add(peak);
    const patch = mesh(new THREE.SphereGeometry(0.219, 16, 10, Math.PI / 2 - 0.42, 0.84, 0.72, 0.5), white, 0, 0.087, 0.002); patch.scale.set(0.97, 1.02, 1.035); h.add(patch);
    h.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), red, 0, 0.306, 0));
  },
  cowboy(h) {
    const felt = std('#b08a58', 0.95), dark = std('#4a2f1c', 0.8);
    const b = new THREE.RingGeometry(0.15, 0.4, 44, 5); b.rotateX(-Math.PI / 2); const P = b.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z); P.setY(i, Math.max(0, r - 0.17) * (Math.abs(x) / r) ** 2 * 0.75 - Math.max(0, r - 0.2) * (Math.abs(z) / r) ** 2 * 0.28); P.setX(i, x * 0.93); } b.computeVertexNormals();
    const brim = mesh(b, felt, 0, 0.115, 0); brim.material = felt.clone(); brim.material.side = THREE.DoubleSide; h.add(brim);
    const c = new THREE.CylinderGeometry(0.15, 0.203, 0.235, 32, 8), C = c.attributes.position; for (let i = 0; i < C.count; i++) { const x = C.getX(i), y = C.getY(i), z = C.getZ(i), t = (y + 0.1175) / 0.235; C.setY(i, y - (t > 0.95 ? Math.max(0, 1 - Math.abs(x) / 0.085) * 0.055 : 0) + t * z * 0.12); C.setX(i, x * (1 - t * 0.12 * (z > 0 ? 1 + z * 4 : 1))); } c.computeVertexNormals();
    h.add(mesh(c, felt, 0, 0.225, 0)); h.add(mesh(new THREE.CylinderGeometry(0.2, 0.207, 0.036, 32, 1, true), dark, 0, 0.138, 0));
  },
  bearskin(h) {
    const fur = std('#1c1a1d', 1), g = fuzz(new THREE.CapsuleGeometry(0.2, 0.24, 14, 40), 0.07, 3);
    const hat = mesh(g, fur, 0, 0.27, -0.01); hat.position.y = 0.235; hat.scale.set(1.04, 1, 1.12); h.add(hat);
    const strap = mesh(new THREE.TorusGeometry(0.187, 0.011, 6, 40), std('#d9b14d', 0.35), 0, 0.0, 0.035); strap.scale.set(0.99, 1.02, 1); strap.rotation.x = 0.42; h.add(strap);
  },
};

export class Man {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    const lean = (this.lean = new THREE.Group());
    this.root.add(lean);

    this.parts = [];
    this.scene = scene;
    this.arms = [];
    this.buildHammer(scene);
    this.face = 0.5; this.slots = [0.45, -0.1]; this.side = 1;
    this.breath = 0; this.effort = 0; this.blink = 2; this.swing = 0; this.swingV = 0;
    this.wear(SKINS[0]);
  }

  wear(S) {
    if (this.skin === S) return;
    this.skin = S;
    for (const a of this.arms) this.root.remove(a.up, a.lo, a.sh, a.hand);
    this.lean.clear();
    const pot = new THREE.Group(); POTS[S.pot](pot); fuse(pot); pot.rotation.y = 0.35; this.lean.add(pot);
    this.body = new THREE.Group(); this.lean.add(this.body);
    const torso = mesh(new THREE.LatheGeometry(V2([[0.31, 0.24], [0.335, 0.42], [0.34, 0.56], [0.335, 0.7], [0.335, 0.82], [0.3, 0.93], [0.21, 1.0], [0.11, 1.05]]), 36, Math.PI), new THREE.MeshStandardMaterial({ map: cloth(S.shirt), roughness: 0.95 }));
    torso.scale.z = 0.76; this.body.add(torso, mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 14), std(S.skin), 0, 1.07, 0.01));
    if (S.hat === 'flatcap') for (const q of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.11, 0.05, 0.02), std('#f4f1ea'), q * 0.055, 1.03, 0.13); c.rotation.set(-0.5, q * 0.35, -q * 0.55); this.body.add(c); }
    if (S.scarf) { const r = mesh(fuzz(new THREE.TorusGeometry(0.125, 0.045, 10, 28), 0.06), std(S.scarf, 0.95), 0, 1.035, 0.012); r.rotation.x = Math.PI / 2 - 0.12; const k = mesh(new THREE.ConeGeometry(0.1, 0.17, 4), std(S.scarf, 0.95), 0, 0.95, 0.165); k.rotation.set(Math.PI + 0.2, Math.PI / 4, 0); k.scale.z = 0.4; this.body.add(r, k); }
    fuse(this.body);
    this.buildHead(S);
    this.buildArms(S);
  }

  buildHead(S) {
    const h = (this.head = new THREE.Group());
    h.position.set(0, 1.29, 0.03);
    this.body.add(h);
    const tone = new THREE.Color(S.skin), skin = std(S.skin, 0.7), warm = std(tone.clone().lerp(new THREE.Color('#c0543c'), 0.28), 0.7), hair = std(S.hair, 1);
    const skull = mesh(new THREE.SphereGeometry(0.2, 26, 20), skin); skull.scale.set(0.9, 1.08, 0.98); h.add(skull);
    const jaw = mesh(new THREE.SphereGeometry(0.15, 20, 14), skin, 0, -0.1, 0.035); jaw.scale.set(0.97, 0.8, 0.95); h.add(jaw);
    const nose = mesh(new THREE.SphereGeometry(0.045, 14, 12), warm, 0, -0.01, 0.205); nose.scale.set(0.85, 1.2, 1.15); h.add(nose);
    h.add(mesh(new THREE.SphereGeometry(0.031, 10, 8), warm, -0.029, -0.03, 0.195), mesh(new THREE.SphereGeometry(0.031, 10, 8), warm, 0.029, -0.03, 0.195));
    if (S.face === 'beard') { const g = fuzz(new THREE.SphereGeometry(0.175, 30, 22), 0.09, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < 0) P.setY(i, y * 1.35); } g.computeVertexNormals(); const b = mesh(g, hair, 0, -0.115, 0.03); b.scale.set(1.02, 0.86, 0.96); h.add(b); }
    if (S.face === 'clean') { const m = mesh(new THREE.CapsuleGeometry(0.011, 0.05, 4, 8), warm, 0, -0.1, 0.178); m.rotation.z = Math.PI / 2; h.add(m); }
    this.brows = [];
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(0.05, 12, 10), warm, s * 0.182, -0.02, 0); ear.scale.set(0.45, 1.15, 0.8); h.add(ear);
      const side = mesh(new THREE.SphereGeometry(0.07, 10, 8), hair, s * 0.142, 0.03, -0.06); side.scale.set(0.6, 1.2, 1.35); h.add(side);
      if (S.face !== 'clean') {
        // the moustache: thick in the middle, thinning to the side
        const pts = S.face === 'handlebar' ? [[0.005, -0.075, 0.206], [0.06, -0.09, 0.198], [0.115, -0.1, 0.165], [0.158, -0.055, 0.135]] : [[0.005, -0.075, 0.206], [0.05, -0.078, 0.202], [0.095, -0.1, 0.172], [0.122, -0.135, 0.13]];
        const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0] * s, p[1], p[2]))), g = new THREE.TubeGeometry(c, 14, 0.031, 8), P = g.attributes.position, q = new THREE.Vector3();
        for (let i = 0; i < P.count; i++) { const t = Math.floor(i / 9) / 14, m = c.getPoint(t), k = 1 - 0.74 * t * t; q.fromBufferAttribute(P, i).sub(m).multiplyScalar(k).add(m); P.setXYZ(i, q.x, q.y, q.z); }
        g.computeVertexNormals(); h.add(mesh(g, hair));
      }
      const brow = mesh(new THREE.CapsuleGeometry(0.0155, 0.062, 4, 8), hair, s * 0.07, 0.062, 0.18); brow.rotation.set(0, s * 0.35, Math.PI / 2 - s * 0.16); brow.userData.s = s; h.add(brow); this.brows.push(brow);
    }
    const nape = mesh(new THREE.SphereGeometry(0.185, 18, 12), hair, 0, 0.0, -0.03); nape.scale.set(0.96, 0.95, 0.95); h.add(nape);
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Group(); e.position.set(s * 0.067, 0.02, 0.17);
      e.add(mesh(new THREE.SphereGeometry(0.034, 14, 12), std('#f6f2ea', 0.35)));
      const pupil = new THREE.Group(); pupil.add(mesh(new THREE.SphereGeometry(0.0165, 10, 8), std('#1a1512', 0.2), 0, 0, 0.024)); e.add(pupil);
      const lid = mesh(new THREE.SphereGeometry(0.037, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), warm); lid.rotation.x = -0.35; e.add(lid);
      h.add(e);
      return { pupil, lid };
    });
    HATS[S.hat](h, S);
    fuse(h, this.brows);
  }

  buildArms(S) {
    const skin = std(S.skin, 0.75), sleeve = S.id === 'earl' ? new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvas(256, 256, (x, w, h) => plaid(x, w, h, S.sleeve, [['rgba(24,20,24,.5)', 86, 34, 0], ['rgba(240,220,190,.35)', 86, 4, 68]])) }) : std(S.sleeve, 0.95), fore = S.fore ? sleeve : skin, glove = S.gloves ? std(S.gloves, 0.9) : skin;
    this.arms = [-1, 1].map((s) => {
      const up = mesh(new THREE.CapsuleGeometry(0.09, 0.33, 6, 14), sleeve), lo = mesh(new THREE.CapsuleGeometry(S.fore ? 0.074 : 0.065, 0.33, 6, 14), fore);
      const sh = mesh(new THREE.SphereGeometry(0.1, 16, 12), sleeve);
      const hand = new THREE.Group();
      const palm = mesh(new THREE.SphereGeometry(0.078, 14, 10), glove); palm.scale.set(1.05, 0.95, 0.95); hand.add(palm);
      for (let i = 0; i < 4; i++) { const f = mesh(new THREE.TorusGeometry(0.052, 0.0195, 6, 12, 4.4), glove, -0.054 + i * 0.036, 0, 0); f.rotation.set(0.4, Math.PI / 2, 0); hand.add(f); }
      fuse(hand);
      this.root.add(up, lo, sh, hand);
      return { s, up, lo, sh, hand };
    });
  }

  buildHammer(scene) {
    const h = (this.hammer = new THREE.Group());
    scene.add(h);
    const L = TUNE.maxReach + 0.22;
    const wood = canvas(64, 512, (x, w, hh) => { x.fillStyle = '#a5794a'; x.fillRect(0, 0, w, hh); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(66,38,16,${Math.random() * 0.2})`; x.fillRect(Math.random() * w, Math.random() * hh, 1 + Math.random() * 2, 40 + Math.random() * 190); } x.fillStyle = 'rgba(50,30,16,.35)'; x.fillRect(0, hh * 0.72, w, hh); });
    const handle = mesh(new THREE.CylinderGeometry(0.036, 0.043, L, 12), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.8 }), -L / 2 + 0.06, 0, 0.42);
    handle.rotation.z = -Math.PI / 2;
    h.add(handle);
    const iron = std('#6b727c', 0.45, { metalness: 0.25 });
    // same box as the collider, with the edges knocked off
    const s = new THREE.Shape(V2([[-0.1, -0.19], [-0.06, -0.25], [0.06, -0.25], [0.1, -0.19], [0.1, 0.19], [0.06, 0.25], [-0.06, 0.25], [-0.1, 0.19]]));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.03, bevelSegments: 2 }); g.translate(0, 0, 0.3);
    h.add(mesh(g, iron));
    const worn = std('#a9b0b8', 0.35, { metalness: 0.25 });
    for (const q of [-1, 1]) { const f = mesh(new THREE.BoxGeometry(0.15, 0.025, 0.21), worn, 0, q * 0.243, 0.41); h.add(f); }
    h.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 12), iron, -0.12, 0, 0.42)); h.children.at(-1).rotation.z = Math.PI / 2;
  }

  // jar and hammer positions already interpolated
  update({ jx, jy, hx, hy, ground, vx, vy, force, target }, dt, t) {
    const P = TUNE.pivot, k = 1 - Math.exp(-dt * 10);
    this.root.position.set(jx, jy, 0);
    this.lean.rotation.z += (ground * 0.8 - this.lean.rotation.z) * k;
    const dx = hx - (jx + P.x), dy = hy - (jy + P.y), a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), c = Math.cos(a), s = Math.sin(a);
    this.hammer.position.set(hx, hy, 0);
    this.hammer.rotation.z = a;

    this.effort += (THREE.MathUtils.clamp(force / TUNE.maxForce, 0, 1) - this.effort) * (1 - Math.exp(-dt * 6));
    this.breath += dt * (1.6 + this.effort * 3);
    const br = Math.sin(this.breath) * 0.008;
    // he turns toward the head of the hammer, never quite away from us
    const want = THREE.MathUtils.clamp(c * 0.95, -0.85, 0.85);
    this.face += (want - this.face) * (1 - Math.exp(-dt * 7));
    this.body.rotation.y = this.face * 0.5;
    this.body.rotation.z = -this.lean.rotation.z * 0.6 - c * 0.05;
    this.body.position.y = br - this.effort * 0.015;
    this.head.rotation.set(THREE.MathUtils.clamp(-s * 0.42, -0.42, 0.36), this.face * 0.62, -this.body.rotation.z * 0.6 + Math.sin(t * 0.7) * 0.02);
    for (const e of this.eyes) { e.pupil.rotation.set(-s * 0.4, c * 0.5 - this.face * 0.3, 0); }
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4;
    const lid = this.blink < 0 ? 0.95 : -0.35 + this.effort * 0.5;
    for (const e of this.eyes) e.lid.rotation.x += (lid - e.lid.rotation.x) * (1 - Math.exp(-dt * 40));
    for (const b of this.brows) { b.position.y = 0.064 - this.effort * 0.014; b.rotation.z = Math.PI / 2 + b.userData.s * (-0.16 + this.effort * 0.42); }
    // hands: the one on the hammer's side goes forward, with some reluctance to swap
    if (c * this.side < -0.25) this.side = -this.side;
    const far = Math.min(0.5, r - 0.12), near = -0.06;
    this.arms.forEach((arm, i) => {
      const slot = arm.s === this.side ? far : near;
      this.slots[i] += (slot - this.slots[i]) * (1 - Math.exp(-dt * 14));
      const hX = P.x + c * this.slots[i], hY = P.y + s * this.slots[i], hZ = 0.42;
      const yaw = this.face * 0.5, bz = this.lean.rotation.z + this.body.rotation.z;
      const sx = arm.s * 0.315 * Math.cos(yaw) - 0.9 * bz, sy = 0.9 + br - Math.abs(bz) * 0.05 + arm.s * 0.3 * bz, sz = -arm.s * 0.315 * Math.sin(yaw) + 0.02;
      this.limb(arm, sx, sy, sz, hX, hY, hZ);
      arm.hand.position.set(hX, hY, hZ); arm.hand.rotation.z = a;
    });
  }

  limb(arm, sx, sy, sz, hx, hy, hz) {
    const S = A.set(sx, sy, sz), H = B.set(hx, hy, hz), l = 0.44;
    const d = C.subVectors(H, S), len = Math.min(d.length(), l * 2 - 0.01);
    d.normalize();
    const pole = D.set(arm.s * 0.75, -0.8, -0.15); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const E = new THREE.Vector3().copy(S).addScaledVector(d, len / 2).addScaledVector(pole, Math.sqrt(Math.max(0, l * l - (len * len) / 4)));
    arm.sh.position.copy(S);
    bone(arm.up, S, E); bone(arm.lo, E, H);
  }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3();
function bone(m, a, b) {
  T.subVectors(b, a);
  const l = T.length();
  m.position.copy(a).addScaledVector(T, 0.5);
  m.quaternion.setFromUnitVectors(UP, T.normalize());
  m.scale.set(1, l / 0.46, 1);
}
