// Everything that is not stone: the furniture, the slide, the mast, the bucket, reeds, the boat, and the mug.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './terrain.js';
import { WATER_Y } from '../sim/world.js';

// no environment map here, so real metalness would only read as black
const shared = new Map();
const std = (color, roughness = 0.85, extra = {}) => {
  const k = JSON.stringify([color, roughness, extra]);
  if (!shared.has(k)) shared.set(k, new THREE.MeshStandardMaterial({ color, roughness, ...extra, metalness: (extra.metalness || 0) * 0.3 }));
  return shared.get(k);
};
// Everything that never moves is baked together by material and height, so a phone draws dozens of things, not hundreds.
function bake(scene, things, moving) {
  const bins = new Map();
  for (const t of things) {
    if (moving.has(t) || t.isLight) continue;
    t.updateMatrixWorld(true);
    const list = []; t.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !Array.isArray(m.material)) list.push(m); });
    for (const m of list) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      g.clearGroups();
      const k = m.material.uuid + m.castShadow + Math.floor(m.matrixWorld.elements[13] / 13);
      if (!bins.has(k)) bins.set(k, { mat: m.material, cast: m.castShadow, geos: [] });
      bins.get(k).geos.push(g); m.removeFromParent();
    }
  }
  for (const { mat, cast, geos } of bins.values()) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); }
}
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const paint = (w, h, draw) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const shapeOf = (pts) => new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
const slab = (pts, z0, z1, bevel = 0.02) => { const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: z1 - z0 - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 }); g.translate(0, 0, z0 + bevel); return g; };
const rod = (a, b, r, n = 6) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), g = new THREE.CylinderGeometry(r, r, v.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; };
const woodMap = (base) => paint(256, 256, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${i % 3 ? '48,26,10' : '255,225,170'},${Math.random() * 0.12})`; x.fillRect(Math.random() * w - 40, Math.random() * h, 60 + Math.random() * 190, 1 + Math.random() * 2); } });
const FLOOR = 17.03;

export function buildProps(scene, level) {
  const things = [], add = (...m) => { scene.add(...m); things.push(...m); };
  const rope = std('#a98d5c', 1), live = {};
  const oak = new THREE.MeshStandardMaterial({ map: woodMap('#94683d'), roughness: 0.8 });
  const wallnut = new THREE.MeshStandardMaterial({ map: woodMap('#6b4329'), roughness: 0.6 });

  for (const s of level.solids) {
    const [x0, y0] = s.pts[0];
    if (s.kind === 'sofa') {
      const cloth = new THREE.MeshStandardMaterial({ roughness: 0.95, map: paint(256, 256, (x, w, h) => { x.fillStyle = '#4f7470'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#c89a4e' : '#3d5d5a'; x.fillRect(i * 32 + 12, 0, 6, h); } for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }) });
      const box = (w, h, d, x, y, z, m = cloth, r = 0.09) => add(mesh(new RoundedBoxGeometry(w, h, d, 4, r), m, x0 + x, y0 + y, z));
      box(2.45, 0.42, 1.7, 1.24, 0.24, -0.1); box(0.38, 0.86, 1.72, 0.19, 0.43, -0.1); box(0.46, 1.42, 1.72, 2.3, 0.7, -0.1);
      box(1.64, 0.2, 0.8, 1.17, 0.53, 0.3); box(1.64, 0.2, 0.8, 1.17, 0.53, -0.52);
      const cush = mesh(new RoundedBoxGeometry(0.16, 0.5, 0.52, 4, 0.08), std('#b8583d', 0.95), x0 + 1.9, y0 + 0.86, -0.55); cush.rotation.z = -0.22; add(cush);
    } else if (s.kind === 'fridge') {
      const w = s.pts[1][0] - x0, h = s.pts[2][1] - y0, m = std('#dfe3dc', 0.35, { metalness: 0.1 });
      add(mesh(new RoundedBoxGeometry(w, h * 0.66, 1.3, 4, 0.07), m, x0 + w / 2, y0 + h * 0.33, 0), mesh(new RoundedBoxGeometry(w, h * 0.335, 1.3, 4, 0.07), m, x0 + w / 2, y0 + h * 0.8325, 0));
      const chrome = std('#9aa0a4', 0.25, { metalness: 0.9 });
      add(mesh(new RoundedBoxGeometry(0.05, 0.5, 0.06, 2, 0.02), chrome, x0 + 0.14, y0 + h * 0.5, 0.69), mesh(new RoundedBoxGeometry(0.05, 0.3, 0.06, 2, 0.02), chrome, x0 + 0.14, y0 + h * 0.78, 0.69));
      const rust = std('#8a4d2b', 1); for (const [a, b, r] of [[1.2, 0.12, 0.12], [1.1, 0.24, 0.05], [0.3, 0.09, 0.07]]) { const d = mesh(new THREE.CircleGeometry(r, 9), rust, x0 + a, y0 + b, 0.655); d.castShadow = false; add(d); }
    } else if (s.kind === 'cupboard') {
      const w = s.pts[1][0] - x0, h = s.pts[2][1] - y0;
      add(mesh(new RoundedBoxGeometry(w, h, 1.4, 2, 0.03), wallnut, x0 + w / 2, y0 + h / 2, -0.05));
      for (const i of [0, 1]) { for (const [b, t] of [[0.1, 0.34], [0.38, 0.94]]) add(mesh(new RoundedBoxGeometry(w / 2 - 0.16, h * (t - b), 0.06, 2, 0.02), oak, x0 + w * (0.25 + i * 0.5), y0 + (h * (t + b)) / 2, 0.66)); add(mesh(new THREE.SphereGeometry(0.045, 10, 8), std('#c9a250', 0.3, { metalness: 0.8 }), x0 + w / 2 + (i ? 0.16 : -0.16), y0 + h * 0.6, 0.73)); }
    } else if (s.kind === 'plank') {
      add(mesh(slab(s.pts, -0.65, 0.6, 0.015), oak));
      for (const e of [0, 1]) for (const z of [-0.5, 0.5]) { const p = s.pts[e], x = p[0] + (e ? -0.25 : 0.25); add(mesh(rod([x, p[1], z], [x, s.ropes, z * 0.6], 0.025), rope)); }
    } else if (s.kind === 'roof') {
      const [a, b] = s.pts, len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.PlaneGeometry(len, 1.6, 90, 1); g.rotateX(-Math.PI / 2);
      const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, Math.sin(P.getX(i) * 26) * 0.035); g.computeVertexNormals();
      const m = mesh(g, std('#8b7f78', 0.5, { metalness: 0.55, side: THREE.DoubleSide }), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.165, -0.05); m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); add(m);
      add(mesh(slab(s.pts.map((p, i) => [p[0], p[1] - (i > 1 ? 0.04 : 0)]), 0.5, 0.62, 0.01), std('#7c4a33', 0.8)), mesh(slab(s.pts.map((p, i) => [p[0], p[1] - (i > 1 ? 0.04 : 0)]), -0.75, -0.62, 0.01), std('#7c4a33', 0.8)));
      for (const e of [0, 1]) for (const z of [-0.68, 0.56]) { const p = s.pts[e], x = p[0] + (e ? -0.2 : 0.35); add(mesh(rod([x, p[1], z], [x + (e ? 0 : 0.7), s.ropes, z * 0.5], 0.022), rope)); }
    } else if (s.kind === 'slide') {
      const red = std('#c4432f', 0.28), rail = std('#e2b13c', 0.4);
      add(mesh(slab(s.pts, -0.62, 0.62, 0.02), red));
      const top = s.pts.slice(6).reverse();
      for (const z of [-0.66, 0.66]) { const c = new THREE.CatmullRomCurve3(top.map((p) => new THREE.Vector3(p[0], p[1] + (z < 0 ? 0.2 : -0.12), z)), false, 'catmullrom', 0.2); add(mesh(new THREE.TubeGeometry(c, 70, 0.07, 8), rail)); }
    } else if (s.kind === 'arm') {
      const steel = std('#8d9299', 0.5, { metalness: 0.6 });
      add(mesh(slab(s.pts, -0.5, 0.5, 0.015), steel));
      const a = s.pts[0], b = s.pts[1], inner = Math.abs(a[0] - level.mast.x) < Math.abs(b[0] - level.mast.x) ? a : b, outer = inner === a ? b : a;
      for (const z of [-0.42]) add(mesh(rod([outer[0] * 0.75 + inner[0] * 0.25, a[1], z], [level.mast.x, a[1] - 0.85, z - 0.35], 0.035), steel));
    } else if (s.kind === 'dish') {
      const w = std('#cfd2cf', 0.5, { metalness: 0.2 });
      add(mesh(slab(s.pts, -0.8, 0.55, 0.02), w));
      const bowl = mesh(new THREE.SphereGeometry(1.5, 28, 12, 0, Math.PI * 2, 0, 0.95), std('#c2c5c4', 0.55, { side: THREE.DoubleSide, metalness: 0.2 }), level.mast.x - 1.6, 80.9, -2.3); bowl.rotation.set(-0.9, 0, 0.75); bowl.scale.y = 0.8; add(bowl);
    }
  }

  // ---- the house: things standing at the back, out of reach ----
  {
    const rug = mesh(new THREE.BoxGeometry(2.6, 0.03, 1.7), new THREE.MeshStandardMaterial({ roughness: 1, map: paint(512, 256, (x, w, h) => {
      x.fillStyle = '#7a2a26'; x.fillRect(0, 0, w, h); for (const [c, st, t, o] of [['rgba(28,52,44,.75)', 128, 46, 20], ['rgba(28,52,44,.5)', 128, 10, 84], ['rgba(226,190,110,.8)', 128, 5, 104]]) { x.fillStyle = c; for (let i = o; i < w; i += st) x.fillRect(i, 0, t, h); for (let i = o; i < h; i += st) x.fillRect(0, i, w, t); }
      x.fillStyle = '#d8cba6'; for (let i = 0; i < h; i += 10) { x.fillRect(0, i, 10, 6); x.fillRect(w - 10, i, 10, 6); }
    }) }), 22.1, FLOOR + 0.0, -0.1); add(rug);
    const tv = new THREE.Group(); tv.position.set(26.2, FLOOR, -2.3);
    tv.add(mesh(new RoundedBoxGeometry(1.5, 0.7, 0.7, 2, 0.03), oak, 0, 0.35, 0), mesh(new RoundedBoxGeometry(1.15, 0.85, 0.8, 3, 0.07), std('#3a3531', 0.6), 0, 1.14, 0), mesh(new RoundedBoxGeometry(0.78, 0.62, 0.05, 3, 0.1), std('#26332f', 0.15, { metalness: 0.2 }), -0.12, 1.14, 0.4));
    tv.add(mesh(rod([0, 1.55, 0], [-0.4, 2.2, 0], 0.012), std('#aaa', 0.3)), mesh(rod([0, 1.55, 0], [0.45, 2.15, 0], 0.012), std('#aaa', 0.3))); add(tv);
    const table = new THREE.Group(); table.position.set(32.9, FLOOR, -1.5);
    table.add(mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.06, 24), oak, 0, 0.8, 0)); for (const a of [0.6, 2.2, 3.8, 5.4]) table.add(mesh(rod([Math.cos(a) * 0.55, 0.8, Math.sin(a) * 0.55], [Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65], 0.035), oak));
    table.add(mesh(new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.22, 0.12], [0.17, 0.25], [0.08, 0.3], [0.09, 0.33], [0, 0.36]].map((p) => new THREE.Vector2(...p)), 20), std('#5b83a6', 0.35, { metalness: 0.4 }), 0.1, 0.83, 0)); add(table);
    // one bulb on a wire, still on
    live.bulb = new THREE.PointLight('#ffb566', 14, 11, 1.7); live.bulb.position.set(28.6, 23.4, -0.9);
    const g = new THREE.Group(); g.position.set(28.6, 30.4, -1.2); g.add(mesh(rod([0, 0, 0], [0, -6.8, 0], 0.012), std('#222', 1)), mesh(new THREE.SphereGeometry(0.11, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffe2ad' }), 0, -6.95, 0)); g.children[1].castShadow = false; add(g, live.bulb);
  }

  // ---- the lantern in the chimney ----
  {
    const g = new THREE.Group(); g.position.set(17.55, 11.95, 1.0);
    const brass = std('#a27b3a', 0.35, { metalness: 0.8 });
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.07, 12), brass, 0, -0.22, 0), mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.13, 12), brass, 0, 0.23, 0), mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 12), new THREE.MeshBasicMaterial({ color: '#ffd38a' })), mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 16), brass, 0, 0.36, 0));
    g.children[2].castShadow = false;
    live.lantern = new THREE.PointLight('#ff9d4a', 16, 8, 1.6); live.lantern.position.set(18.9, 12.2, 1.6); add(g, live.lantern);
  }

  // ---- the swinging bucket ----
  live.buckets = level.swings.map((s) => {
    const g = new THREE.Group();
    const wood = oak.clone();
    g.add(mesh(new THREE.CylinderGeometry(0.78, 0.62, 0.92, 18), wood, 0, -0.04, 0));
    for (const y of [-0.3, 0.2]) { const b = mesh(new THREE.CylinderGeometry(0.715 + y * 0.17, 0.7 + y * 0.17, 0.09, 24, 1, true), std('#4a4a4d', 0.5, { metalness: 0.7 }), 0, y, 0); b.scale.setScalar(1.035); g.add(b); }
    for (const x of [-0.72, 0.72]) g.add(mesh(rod([x, 0.4, -0.12], [0, 2.3, -0.12], 0.028), rope));
    g.add(mesh(rod([0, 2.3, -0.12], [0, s.rope, -0.12], 0.04), rope));
    const wheel = mesh(new THREE.TorusGeometry(0.26, 0.07, 8, 24), std('#53402c', 0.8), s.x, s.y, -0.12); add(g, wheel);
    return g;
  });

  // ---- apples ----
  const skin = std('#b8322a', 0.38);
  live.fruit = level.fruit.map((f) => { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(f.r, 16, 12), skin), mesh(new THREE.CylinderGeometry(f.r * 0.07, f.r * 0.09, f.r * 0.6, 6), std('#4b3422', 0.9), 0, f.r * 1.1, 0)); add(g); return g; });
  // the tree they come from, rooted over the wall
  {
    const bark = std('#6a5546', 1), geos = [], leaves = [];
    const grow = (p, a, l, r, d) => { const q = [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, p[2] - 0.12 * d]; geos.push(rod(p, q, r, 6)); if (d > 2) leaves.push(q); if (d < 5) for (const k of [-1, 1]) grow(q, a + k * (0.35 + noise(q[0] * 3, q[1] * 3 + k) * 0.4), l * 0.78, r * 0.66, d + 1); };
    grow([26.8, 38.7, -2.2], 1.75, 1.25, 0.15, 0); add(mesh(mergeGeometries(geos), bark));
    const lg = new THREE.SphereGeometry(0.4, 6, 5), lm = new THREE.InstancedMesh(lg, new THREE.MeshLambertMaterial({ color: '#55693a', flatShading: true }), leaves.length), o = new THREE.Object3D();
    leaves.forEach((q, i) => { o.position.set(q[0], q[1], q[2] + (noise(i, 3) - 0.5) * 1.3); o.scale.set(0.8 + noise(i, 1) * 0.8, 0.55 + noise(i, 2) * 0.5, 0.9); o.rotation.set(i, i * 2, 0); o.updateMatrix(); lm.setMatrixAt(i, o.matrix); }); lm.castShadow = lm.receiveShadow = true; lm.computeBoundingSphere(); add(lm);
    const fr = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 10, 8), skin, 14); for (let i = 0; i < 14; i++) { const q = leaves[(i * 5) % leaves.length]; o.position.set(q[0] + 0.1, q[1] - 0.35, q[2] + 0.35); o.scale.setScalar(1); o.updateMatrix(); fr.setMatrixAt(i, o.matrix); } fr.computeBoundingSphere(); add(fr);
  }

  // ---- signs ----
  const sign = (x, y, z, text, w = 1.9) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = 0.03;
    const map = paint(1024, 420, (c, W, H) => { c.fillStyle = '#d9c39a'; c.fillRect(0, 0, W, H); for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(80,50,20,${Math.random() * 0.1})`; c.fillRect(0, Math.random() * H, W, 1 + Math.random() * 3); } c.fillStyle = '#3a2417'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 104px "Zilla Slab"'; text.forEach((l, i) => c.fillText(l, W / 2, H / 2 + (i - (text.length - 1) / 2) * 126)); });
    g.add(mesh(new THREE.BoxGeometry(0.1, 1.5, 0.08), oak, 0, 0.6, -0.06), mesh(new RoundedBoxGeometry(w, w * 0.41, 0.07, 2, 0.02), [oak, oak, oak, oak, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), oak], 0, 1.35, 0)); add(g);
  };
  sign(17.0, 46.95, -0.9, ['This slide goes', 'to the start. Really.']);
  sign(3.1, 0, -1.6, ['Hot drinks', 'at the top']);

  // ---- the mast: two legs, bracing, a red lamp ----
  {
    const { x, from, to } = level.mast, red = [], white = [], w = 0.55, z = -1.05;
    for (let y = from - 0.6, i = 0; y < to; y += 1.15, i++) {
      const t = i % 6 < 3 ? red : white, y1 = Math.min(to, y + 1.15);
      for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) t.push(rod([x + s * w, y, z + q], [x + s * w, y1, z + q], 0.055));
      t.push(rod([x - w, y, z + 0.4], [x + w, y1, z + 0.4], 0.028, 5), rod([x + w, y, z - 0.4], [x - w, y1, z - 0.4], 0.028, 5), rod([x - w, y, z + 0.4], [x + w, y, z + 0.4], 0.035, 5));
    }
    add(mesh(mergeGeometries(red), std('#a8432f', 0.7)), mesh(mergeGeometries(white), std('#d8d2c6', 0.7)));
    live.lamp = mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff4a35' }), x, to + 0.2, z); live.lamp.castShadow = false; add(live.lamp);
  }

  // ---- the edge of the lake: reeds and a boat gone under ----
  {
    const blade = new THREE.PlaneGeometry(0.075, 1, 1, 5); blade.translate(0, 0.5, 0);
    const P = blade.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) * (1 - y * 0.85) + y * y * 0.13); } blade.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    live.wind = { value: 0 };
    mat.onBeforeCompile = (s) => { s.uniforms.wind = live.wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 o = instanceMatrix[3].xyz; transformed.x += (sin(wind * 1.5 + o.x * .6 + o.z) + .5 * sin(wind * 2.7 + o.x * 2.)) * .06 * position.y * position.y;\n#endif'); };
    const spots = [];
    const clump = (cx, cz, n, spread, h) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * spread; spots.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r * 0.6, h * (0.6 + Math.random() * 0.6)]); } };
    clump(-7.5, -3.2, 90, 1.5, 3); clump(-12, -4.5, 120, 2.2, 3.4); clump(-5.4, 3.1, 34, 0.7, 1.3); clump(-17.5, -2.8, 110, 2, 3.2); clump(-21, 2.6, 60, 1.6, 2); clump(-26, -8, 160, 4, 3.8); clump(3, -7.6, 90, 2.6, 2.6); clump(11, -8.4, 90, 3, 2.7); clump(-11.5, 3.6, 30, 0.8, 1.2); clump(6.5, 2.7, 22, 0.8, 0.9); clump(14, 3, 26, 1.1, 1);
    const im = new THREE.InstancedMesh(blade, mat, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach(([x, z, h], i) => { o.position.set(x, WATER_Y - 0.25, z); o.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * 6, (Math.random() - 0.5) * 0.3); o.scale.set(1, h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(i % 5 ? '#77803f' : '#b49a58').offsetHSL(0, 0, (Math.random() - 0.5) * 0.09)); });
    im.frustumCulled = false; im.castShadow = true; add(im); live.reeds = im;

    const hull = new THREE.PlaneGeometry(6, 1, 40, 12), H = hull.attributes.position;
    for (let i = 0; i < H.count; i++) { const u = H.getX(i) / 3, v = H.getY(i) * 2, w = 0.62 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4))); H.setXYZ(i, u * 3, Math.abs(v) ** 2.4 * 0.5 * (1 - Math.abs(u) ** 3) + Math.pow(Math.abs(u), 4) * 1.15, v * w); }
    hull.computeVertexNormals();
    const boat = mesh(hull, new THREE.MeshStandardMaterial({ map: woodMap('#4d3a2b'), roughness: 0.9, side: THREE.DoubleSide }), -10.6, -0.62, -2); boat.rotation.set(0.28, 0.28, 0.13); add(boat);
  }

  // ---- a phone box by the lake, a mailbox in the yard: both somebody's idea of useful ----
  {
    const g = new THREE.Group(); g.position.set(-2.7, 0, -2.9); g.rotation.y = 0.32; g.rotation.z = 0.025;
    const red = std('#b3221d', 0.45), glass = std('#c9d6d2', 0.15, { emissive: '#ffdf9e', emissiveIntensity: 0.12 }), cream = std('#f3ecd8', 0.6);
    g.add(mesh(new RoundedBoxGeometry(1.12, 0.16, 1.12, 2, 0.02), red, 0, 0.06, 0), mesh(new THREE.BoxGeometry(0.86, 2.1, 0.86), glass, 0, 1.2, 0), mesh(new RoundedBoxGeometry(1.08, 0.36, 1.08, 2, 0.03), red, 0, 2.42, 0), mesh(new THREE.SphereGeometry(0.76, 24, 8, 0, Math.PI * 2, 0, 0.78), red, 0, 2.06, 0));
    const word = paint(512, 110, (c, w, h) => { c.fillStyle = '#f3ecd8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1b1b'; c.font = '600 78px "Zilla Slab"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TELEPHONE', w / 2, h / 2 + 6); });
    for (let k = 0; k < 4; k++) { const f = new THREE.Group(); f.rotation.y = (k * Math.PI) / 2; f.add(mesh(new THREE.PlaneGeometry(0.84, 0.18), new THREE.MeshStandardMaterial({ map: word, roughness: 0.6 }), 0, 2.42, 0.545)); for (const x of [-0.46, 0.46]) f.add(mesh(new THREE.BoxGeometry(0.13, 2.2, 0.13), red, x, 1.2, 0.46)); for (const x of [-0.2, 0.2]) f.add(mesh(new THREE.BoxGeometry(0.035, 1.75, 0.03), red, x, 1.38, 0.45)); for (let i = 0; i < 8; i++) f.add(mesh(new THREE.BoxGeometry(0.84, i ? 0.035 : 0.4, 0.03), red, 0, i ? 0.5 + i * 0.245 : 0.33, 0.45)); g.add(f); }
    add(g);
    const m = new THREE.Group(); m.position.set(30.1, 38.85, -1.6); m.rotation.y = -0.35; const blue = std('#5d7f96', 0.4);
    m.add(mesh(new THREE.BoxGeometry(0.12, 1.15, 0.12), oak, 0, 0.55, 0), mesh(new THREE.BoxGeometry(0.42, 0.24, 0.78), blue, 0, 1.24, 0)); const top = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.78, 20, 1, false, 0, Math.PI), blue, 0, 1.36, 0); top.rotation.set(Math.PI / 2, -Math.PI / 2, 0, 'YXZ'); top.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'XYZ'); m.add(top);
    m.add(mesh(new THREE.BoxGeometry(0.02, 0.3, 0.05), std('#c23a2b', 0.5), 0.225, 1.5, 0.1), mesh(new THREE.BoxGeometry(0.02, 0.1, 0.16), std('#c23a2b', 0.5), 0.225, 1.62, 0.16)); add(m);
  }

  // ---- the last rock: a plastic chair and a hot drink ----
  {
    const { x, y } = level.tea, g = new THREE.Group(); g.position.set(x, y, -0.35);
    const tray = mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.03, 28), std('#c7a45a', 0.3, { metalness: 0.8 }), 0, 0.5, 0);
    g.add(tray, mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.48, 8), oak, 0, 0.25, 0), mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 14), oak, 0, 0.02, 0));
    const mug = mesh(new THREE.LatheGeometry([[0, 0], [0.105, 0], [0.115, 0.02], [0.115, 0.24], [0.102, 0.245], [0.098, 0.03], [0, 0.03]].map((p) => new THREE.Vector2(...p)), 28), std('#f3efe6', 0.35), 0, 0.515, 0);
    const band = mesh(new THREE.CylinderGeometry(0.117, 0.117, 0.05, 28, 1, true), std('#2f5d8a', 0.4), 0, 0.65, 0), ear = mesh(new THREE.TorusGeometry(0.068, 0.019, 8, 18), std('#f3efe6', 0.35), 0.13, 0.64, 0);
    const drink = mesh(new THREE.CircleGeometry(0.1, 24), std('#5a2c12', 0.2, { emissive: '#3a1605', emissiveIntensity: 0.5 }), 0, 0.735, 0); drink.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 2; i++) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.022, 18), std('#c08a4c', 0.95), -0.2 + i * 0.03, 0.527 + i * 0.022, 0.12));
    g.add(mug, band, ear, drink); g.scale.setScalar(1.25); add(g); live.tea = g;
    const c = new THREE.Group(); c.position.set(x + 2.15, y - 0.02, -0.75); c.rotation.y = -0.6; const pl = std('#f1f1ec', 0.5);
    c.add(mesh(new RoundedBoxGeometry(0.75, 0.05, 0.7, 3, 0.02), pl, 0, 0.62, 0)); for (const a of [-1, 1]) { for (const b of [-1, 1]) c.add(mesh(rod([a * 0.32, 0.62, b * 0.28], [a * 0.38, 0, b * 0.34], 0.03), pl)); c.add(mesh(rod([a * 0.36, 0.62, -0.3], [a * 0.36, 1.3, -0.42], 0.03), pl), mesh(rod([a * 0.38, 0.92, 0.26], [a * 0.38, 0.92, -0.36], 0.03), pl), mesh(rod([a * 0.38, 0.62, 0.26], [a * 0.38, 0.92, 0.26], 0.025), pl)); }
    for (let i = 0; i < 6; i++) c.add(mesh(rod([-0.27 + i * 0.108, 0.62, -0.3], [-0.27 + i * 0.108, 1.3, -0.42], 0.022), pl)); c.add(mesh(rod([-0.38, 1.3, -0.42], [0.38, 1.3, -0.42], 0.045), pl)); add(c);
  }
  bake(scene, things, new Set([...live.buckets, ...live.fruit, live.lamp, live.reeds]));
  return live;
}

export function icicles(scene, level) {
  const g = [], c = (x, y, z, l) => { const k = new THREE.ConeGeometry(0.07 + l * 0.05, l, 5); k.rotateX(Math.PI); k.translate(x, y - l / 2 + 0.06, z); g.push(k); };
  for (const s of level.solids) {
    if (s.kind !== 'ice') continue;
    s.pts.forEach((p, i) => { const q = s.pts[(i + 1) % s.pts.length]; if (q[0] <= p[0]) return; const n = Math.ceil((q[0] - p[0]) * 3.2); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; c(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0.75 * (noise(k * 3 + i, 2) - 0.2), 0.12 + noise(k * 2.3 + i, p[0]) ** 3 * 0.9); } });
  }
  const m = new THREE.Mesh(mergeGeometries(g), new THREE.MeshStandardMaterial({ color: '#cfeaf6', roughness: 0.15, transparent: true, opacity: 0.8 }));
  scene.add(m);
}
