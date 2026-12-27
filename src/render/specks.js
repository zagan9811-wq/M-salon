// Dust off a blow, drops off the water, snow in the wind. One small pool of points.
import * as THREE from 'three';
const N = 260, SNOW = 150;
const TINT = { rock: '#c9ab8a', wood: '#c69a63', bark: '#b59a78', metal: '#ffd79a', ice: '#ffffff', asteroid: '#a9a6b8', cloth: '#d8d2c0', slide: '#e9c0a0', fruit: '#c0383a' };
export class Specks {
  constructor(scene) {
    this.p = Array.from({ length: N }, () => ({ life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, g: 0, s: 1, max: 1 }));
    this.snow = Array.from({ length: SNOW }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
    const g = (this.geo = new THREE.BufferGeometry()), T = N + SNOW;
    for (const [n, k] of [['position', 3], ['tint', 4], ['size', 1]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(T * k), k).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 } },
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float k; varying vec4 c; void main(){ c = tint; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = size * k / -m.z; }',
      fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c.rgb, c.a * smoothstep(.5, .12, d));\n#include <colorspace_fragment>\n}' });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
    this.i = 0; this.c = new THREE.Color();
  }
  put(o) { Object.assign(this.p[this.i], o); this.i = (this.i + 1) % N; }
  dust(x, y, mat, s) {
    this.c.set(TINT[mat] || TINT.rock); const spark = mat === 'metal', { r, g, b } = this.c;
    for (let i = 0; i < 4 + s * 12; i++) { const a = Math.random() * 6.3, v = (0.5 + Math.random() * 1.6) * (0.5 + s) * (spark ? 2.4 : 1), l = (spark ? 0.22 : 0.5) + Math.random() * 0.5; this.put({ x, y, z: 0.2 + Math.random() * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.7, vz: Math.random() * v * 0.6, g: spark ? 9 : i % 3 ? 1.2 : 9, s: spark ? 0.05 : i % 3 ? 0.14 + Math.random() * 0.2 : 0.06, life: l, max: l, r, g2: g, b, a: spark ? 1 : i % 3 ? 0.32 : 0.9 }); }
  }
  splash(x, y, p) { for (let i = 0; i < 14 + p * 60; i++) { const l = 0.5 + Math.random() * 0.8, a = (Math.random() - 0.5) * 1.7, v = (1.2 + Math.random() * 6.5) * (0.35 + p); this.put({ x: x + a * 0.3, y: y + 0.05, z: (Math.random() - 0.4) * 0.9, vx: Math.sin(a) * v * 0.7, vy: Math.cos(a) * v, vz: (Math.random() - 0.3) * v * 0.4, g: 11, s: 0.05 + Math.random() * 0.12, life: l, max: l, r: 0.8, g2: 0.86, b: 0.86, a: 0.8 }); } }
  update(dt, t, focus, h) {
    const P = this.geo.attributes.position.array, C = this.geo.attributes.tint.array, S = this.geo.attributes.size.array;
    this.p.forEach((q, i) => {
      if (q.life > 0) { q.life -= dt; q.vy -= q.g * dt; const f = q.g < 5 ? Math.exp(-dt * 2.6) : 1; q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
      const k = Math.max(0, q.life / q.max);
      P.set([q.x, q.y, q.z], i * 3); C.set([q.r || 1, q.g2 || 1, q.b || 1, (q.a || 0) * k], i * 4); S[i] = q.life > 0 ? q.s * (q.g < 5 ? 2 - k : 1) : 0;
    });
    const on = THREE.MathUtils.smoothstep(focus.y, 48, 54) * (1 - THREE.MathUtils.smoothstep(focus.y, 72, 84)), w = h * 1.9;
    this.snow.forEach((q, n) => {
      const i = N + n, wrap = (v, c, s) => c + ((((v - c) / s + 0.5) % 1 + 1) % 1 - 0.5) * s;
      P.set([wrap(q[0] * w - t * (1.3 + q[3]) + Math.sin(t * 0.8 + n) * 0.4, focus.x, w), wrap(q[1] * h * 1.3 - t * (0.9 + q[3] * 0.8), focus.y, h * 1.3), -5 + q[2] * 9], i * 3); C.set([1, 1, 1, 0.8 * on], i * 4); S[i] = on ? 0.05 + q[3] * 0.08 : 0;
    });
    this.mat.uniforms.k.value = this.k || 1000;
    for (const n of ['position', 'tint', 'size']) this.geo.attributes[n].needsUpdate = true;
  }
}
