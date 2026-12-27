// The man, his jar and his hammer. The jar's outline follows its collider; everything above it is a puppet.
import * as THREE from 'three';
import { TUNE } from '../sim/world.js';

const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const canvas = (w, h, draw) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const V2 = (a) => a.map((p) => new THREE.Vector2(p[0], p[1]));

const SKIN = '#b98057';

function jarTexture() {
  return canvas(1024, 512, (x, w, h) => {
    x.fillStyle = '#b77a52'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${i % 2 ? '70,38,20' : '238,196,150'},${Math.random() * 0.09})`; x.fillRect(Math.random() * w, Math.random() * h, 8 + Math.random() * 90, 1 + Math.random() * 2.5); }
    // the damp foot these jars always have
    const g = x.createLinearGradient(0, h, 0, h * 0.35); g.addColorStop(0, 'rgba(66,38,24,.62)'); g.addColorStop(1, 'rgba(66,38,24,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // combed lines pressed in before firing
    x.strokeStyle = 'rgba(74,40,22,.62)'; x.lineWidth = 4;
    for (const y of [0.24, 0.27, 0.47]) { x.beginPath(); for (let i = 0; i <= w; i += 8) x.lineTo(i, h * y + Math.sin(i * 0.05) * 1.5); x.stroke(); }
    x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= w; i += 4) x.lineTo(i, h * 0.37 + Math.sin((i / w) * Math.PI * 2 * 14) * 15); x.stroke();
    x.strokeStyle = 'rgba(48,24,14,.55)'; x.lineWidth = 2.5; x.beginPath(); [[610, 60], [622, 120], [606, 165], [634, 215], [628, 270]].forEach((p) => x.lineTo(...p)); x.stroke();
  });
}
function shirtTexture() {
  return canvas(512, 256, (x, w, h) => {
    x.fillStyle = '#ece8dc'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 5) { x.fillStyle = i % 10 ? 'rgba(120,115,100,.10)' : 'rgba(255,255,255,.22)'; x.fillRect(i, 0, 2, h); }
    x.fillStyle = 'rgba(140,120,80,.16)'; x.beginPath(); x.ellipse(256, 190, 60, 40, 0, 0, 7); x.fill();
    // skin where the shirt is cut: front neck, back neck, both arms. u=.5 is the front.
    x.fillStyle = SKIN;
    const hole = (u, rx, ry) => { x.beginPath(); x.ellipse(u * w, 0, rx, ry, 0, 0, 7); x.fill(); };
    hole(0.5, 46, 112); hole(0, 44, 62); hole(1, 44, 62); hole(0.25, 34, 118); hole(0.75, 34, 118);
    x.fillStyle = 'rgba(40,24,16,.35)'; for (let i = 0; i < 160; i++) { const a = Math.random() * 6.3, r = Math.random() ** 0.6; x.fillRect(256 + Math.cos(a) * r * 26, 62 + Math.sin(a) * r * 34, 1.5, 4); }
  });
}
const checkTexture = () => canvas(256, 256, (x, w, h) => {
  x.fillStyle = '#efece3'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#1d1c1f'; x.lineWidth = 5;
  for (let i = -w; i < w * 2; i += 21) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i, 0); x.lineTo(i - h, h); x.stroke(); }
});

export class Man {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    const lean = (this.lean = new THREE.Group());
    this.root.add(lean);

    const jar = mesh(new THREE.LatheGeometry(V2([[0, -0.5], [0.25, -0.5], [0.3, -0.47], [0.42, -0.34], [0.51, -0.18], [0.56, 0], [0.555, 0.12], [0.51, 0.24], [0.45, 0.33], [0.425, 0.38], [0.47, 0.42], [0.475, 0.46], [0.44, 0.48], [0.39, 0.46], [0.37, 0.38], [0.36, 0.22], [0, 0.2]]), 40), new THREE.MeshStandardMaterial({ map: jarTexture(), roughness: 0.92 }));
    jar.rotation.y = 1.1;
    lean.add(jar);

    this.body = new THREE.Group();
    lean.add(this.body);
    const torso = mesh(new THREE.LatheGeometry(V2([[0.31, 0.24], [0.335, 0.42], [0.34, 0.56], [0.33, 0.7], [0.33, 0.82], [0.3, 0.93], [0.21, 1.0], [0.11, 1.05]]), 36, Math.PI), new THREE.MeshStandardMaterial({ map: shirtTexture(), roughness: 0.95 }));
    torso.scale.z = 0.76;
    this.body.add(torso);
    this.body.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 14), std(SKIN), 0, 1.07, 0.01));

    this.buildHead();
    this.buildArms();
    this.buildHammer(scene);
    this.face = 0.5; this.slots = [0.45, -0.1]; this.side = 1; this.look = new THREE.Vector2();
    this.breath = 0; this.effort = 0; this.blink = 2;
  }

  buildHead() {
    const h = (this.head = new THREE.Group());
    h.position.set(0, 1.29, 0.03);
    this.body.add(h);
    const skin = std(SKIN, 0.7), black = std('#17130f', 0.75), warm = std('#a8694a', 0.7);
    const skull = mesh(new THREE.SphereGeometry(0.2, 26, 20), skin); skull.scale.set(0.9, 1.08, 0.98); h.add(skull);
    const jaw = mesh(new THREE.SphereGeometry(0.15, 20, 14), std('#a06f50', 0.85), 0, -0.1, 0.035); jaw.scale.set(0.97, 0.8, 0.95); h.add(jaw);
    const nose = mesh(new THREE.SphereGeometry(0.047, 14, 12), warm, 0, -0.01, 0.205); nose.scale.set(0.85, 1.2, 1.15); h.add(nose);
    h.add(mesh(new THREE.SphereGeometry(0.033, 10, 8), warm, -0.03, -0.03, 0.195), mesh(new THREE.SphereGeometry(0.033, 10, 8), warm, 0.03, -0.03, 0.195));
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(0.05, 12, 10), warm, s * 0.182, -0.02, 0); ear.scale.set(0.45, 1.15, 0.8); h.add(ear);
      // the moustache: thick in the middle, dropping and thinning to the side
      const c = new THREE.CatmullRomCurve3([[0.005, -0.075, 0.205], [0.05, -0.078, 0.2], [0.095, -0.1, 0.17], [0.122, -0.135, 0.13]].map((p) => new THREE.Vector3(p[0] * s, p[1], p[2])));
      const g = new THREE.TubeGeometry(c, 14, 0.031, 8);
      const P = g.attributes.position, q = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) { const t = Math.floor(i / 9) / 14, m = c.getPoint(t), k = 1 - 0.72 * t * t; q.fromBufferAttribute(P, i).sub(m).multiplyScalar(k).add(m); P.setXYZ(i, q.x, q.y, q.z); }
      g.computeVertexNormals();
      h.add(mesh(g, black));
      const brow = mesh(new THREE.CapsuleGeometry(0.0165, 0.066, 4, 8), black, s * 0.07, 0.062, 0.18); brow.rotation.set(0, s * 0.35, Math.PI / 2 - s * 0.16); h.add(brow);
      (this.brows ||= []).push(brow); brow.userData.s = s;
    }
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Group(); e.position.set(s * 0.067, 0.026, 0.17);
      e.add(mesh(new THREE.SphereGeometry(0.034, 14, 12), std('#f4efe6', 0.35)));
      const pupil = new THREE.Group(); pupil.add(mesh(new THREE.SphereGeometry(0.0165, 10, 8), std('#1a100a', 0.2), 0, 0, 0.024)); e.add(pupil);
      const lid = mesh(new THREE.SphereGeometry(0.037, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#a4714e', 0.8)); lid.rotation.x = -0.35; e.add(lid);
      h.add(e);
      return { pupil, lid };
    });
    // the yashmagh, wound round
    const cloth = new THREE.MeshStandardMaterial({ map: checkTexture(), roughness: 0.95 });
    cloth.map.wrapS = cloth.map.wrapT = THREE.RepeatWrapping;
    const cap = mesh(new THREE.SphereGeometry(0.207, 24, 12, 0, Math.PI * 2, 0, 1.2), cloth, 0, 0.066, -0.008); cap.scale.set(0.97, 0.95, 1); h.add(cap);
    const wrap = (r, y, tx, tz, t) => { const g = new THREE.TorusGeometry(r, t, 10, 40), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 0.8); const m = mesh(g, cloth, 0, y, -0.01); m.rotation.set(Math.PI / 2 + tx, tz, 0); m.scale.set(0.94, 1, 1.25); h.add(m); };
    wrap(0.17, 0.142, -0.1, 0.09, 0.046); wrap(0.158, 0.184, -0.2, -0.14, 0.044); wrap(0.118, 0.228, -0.1, 0.12, 0.04);
    this.tail = new THREE.Group(); this.tail.position.set(-0.12, 0.1, -0.14);
    const tg = new THREE.PlaneGeometry(0.17, 0.42, 3, 6); tg.translate(0, -0.21, 0);
    const tail = mesh(tg, cloth.clone()); tail.material.side = THREE.DoubleSide; this.tail.add(tail); h.add(this.tail);
    this.swing = 0; this.swingV = 0;
  }

  buildArms() {
    const skin = std(SKIN, 0.75);
    this.arms = [-1, 1].map((s) => {
      const up = mesh(new THREE.CapsuleGeometry(0.086, 0.33, 6, 14), skin), lo = mesh(new THREE.CapsuleGeometry(0.066, 0.33, 6, 14), skin);
      const sh = mesh(new THREE.SphereGeometry(0.094, 16, 12), skin);
      const hand = new THREE.Group();
      const palm = mesh(new THREE.SphereGeometry(0.078, 14, 10), skin); palm.scale.set(1.05, 0.95, 0.95); hand.add(palm);
      for (let i = 0; i < 4; i++) { const f = mesh(new THREE.TorusGeometry(0.052, 0.0195, 6, 12, 4.4), skin, -0.054 + i * 0.036, 0, 0); f.rotation.set(0.4, Math.PI / 2, 0); hand.add(f); }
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
    // the loose end of the headcloth lags behind him
    const pull = -vx * 0.09 - this.swing;
    this.swingV += (pull * 60 - this.swingV * 7) * Math.min(dt, 0.03); this.swing += this.swingV * Math.min(dt, 0.03);
    this.tail.rotation.set(THREE.MathUtils.clamp(-0.25 + vy * 0.09, -1.7, 0.3), 0, THREE.MathUtils.clamp(this.swing, -1.2, 1.2));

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
