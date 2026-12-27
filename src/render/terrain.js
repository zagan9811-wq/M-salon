// Turns the outlines of the map into cut stone. The outline itself is kept exact at the plane the man lives in;
// the relief only grows toward the camera, away from it.
import * as THREE from 'three';

const hash = (x, y, z = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1 - 4) * 0.3 + noise(x * 4.3 - 7, y * 4.3 + 3) * 0.15;

const col = (h) => new THREE.Color(h);
// stone by height: [height, side, top]
const STONE = [
  [-8, col('#6d6252'), col('#8b8058')],
  [3, col('#8d7a63'), col('#a5945f')],
  [16, col('#a07a5f'), col('#b99470')],
  [30, col('#a8705a'), col('#bf8d6c')],
  [42, col('#94776c'), col('#b09a88')],
  [52, col('#7c8593'), col('#eef4f8')],
  [66, col('#6f7a8c'), col('#f2f6fa')],
];
const KIND = {
  ice: [col('#8fc0da'), col('#f3f9fc')],
  asteroid: [col('#62606f'), col('#8d8a99')],
  palm: [col('#7a6450'), col('#a08a6c')],
};

function stoneAt(y, up, kind, out) {
  if (KIND[kind]) return out.copy(KIND[kind][0]).lerp(KIND[kind][1], up);
  let i = 0;
  while (i < STONE.length - 2 && y > STONE[i + 1][0]) i++;
  const [a, b] = [STONE[i], STONE[i + 1]], t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const s = tmpA.copy(a[1]).lerp(b[1], t), p = tmpB.copy(a[2]).lerp(b[2], t);
  return out.copy(s).lerp(p, up);
}
const tmpA = new THREE.Color(), tmpB = new THREE.Color(), tmpC = new THREE.Color();

function field(pts) {
  // signed distance (positive inside) and the nearest point on the outline
  const n = pts.length, ax = [], ay = [], dx = [], dy = [], il = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    ax.push(p[0]); ay.push(p[1]); dx.push(q[0] - p[0]); dy.push(q[1] - p[1]);
    il.push(1 / (dx[i] * dx[i] + dy[i] * dy[i] || 1));
  }
  return (x, y) => {
    let best = Infinity, bx = 0, by = 0, inside = false;
    for (let i = 0; i < n; i++) {
      const px = x - ax[i], py = y - ay[i];
      let t = (px * dx[i] + py * dy[i]) * il[i];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - t * dx[i], ey = py - t * dy[i], d = ex * ex + ey * ey;
      if (d < best) { best = d; bx = ax[i] + t * dx[i]; by = ay[i] + t * dy[i]; }
      const y0 = ay[i], y1 = y0 + dy[i];
      if (y0 > y !== y1 > y && x < (dx[i] * (y - y0)) / (y1 - y0) + ax[i]) inside = !inside;
    }
    const d = Math.sqrt(best);
    return [inside ? d : -d, bx, by];
  };
}

// Collects triangles, sorted into chunks so only what is near the camera gets drawn.
export class Stone {
  constructor(size = 14) { this.size = size; this.chunks = new Map(); }

  tri(a, b, c, kind, shade = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return;
    nx /= l; ny /= l; nz /= l;
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
    const key = Math.floor(cx / this.size) + ',' + Math.floor(cy / this.size);
    let k = this.chunks.get(key);
    if (!k) this.chunks.set(key, (k = { p: [], n: [], c: [] }));
    const up = THREE.MathUtils.smoothstep(ny + (noise(cx * 1.3, cy * 1.3) - 0.5) * 0.35, 0.45, 0.8);
    stoneAt(cy, up, kind, tmpC);
    const bands = kind === 'rock' ? (noise(cx * 0.12, cy * 1.1 + cx * 0.1) - 0.5) * 0.2 : 0;
    const v = 1 + (hash(cx * 97, cy * 89, cz * 83) - 0.5) * 0.13 + bands + shade * 0.05;
    for (const q of [a, b, c]) { k.p.push(q[0], q[1], q[2]); k.n.push(nx, ny, nz); k.c.push(tmpC.r * v, tmpC.g * v, tmpC.b * v); }
  }

  add(pts, { kind = 'rock', back = -1.3, front = 0.95, cell = 0.45, relief = 0.55, lip = 0.22, taper = 0.75, shade = 0 } = {}) {
    const f = field(pts);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, mx = 0, my = 0;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); mx += x / pts.length; my += y / pts.length; }
    // the sides, exact near the man's plane, narrowing toward the back on loose rocks
    const mid = taper < 1 ? back * 0.4 : back;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      const A = [p[0], p[1], lip], B = [q[0], q[1], lip], C = [q[0], q[1], mid], D = [p[0], p[1], mid];
      this.tri(A, C, B, kind, shade); this.tri(A, D, C, kind, shade);
      if (taper < 1) {
        const s = (v) => [mx + (v[0] - mx) * taper, my + (v[1] - my) * taper, back];
        const E = s(q), F = s(p);
        this.tri(D, E, C, kind, shade); this.tri(D, F, E, kind, shade);
      }
    }
    // a plain face just behind the relief, so no crack ever shows the sky
    const plug = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const [a, b, c] of plug) this.tri([...pts[a], lip - 0.01], [...pts[b], lip - 0.01], [...pts[c], lip - 0.01], kind, shade);
    // the face
    const nx = Math.max(2, Math.ceil((x1 - x0) / cell) + 1), ny = Math.max(2, Math.ceil((y1 - y0) / cell) + 1);
    const grid = new Array((nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const gx = x0 - cell / 2 + (i + (hash(i, j, 5) - 0.5) * 0.7) * cell, gy = y0 - cell / 2 + (j + (hash(i, j, 9) - 0.5) * 0.7) * cell;
        const [d, bx, by] = f(gx, gy);
        if (d > cell * 0.22) {
          const round = 1 - Math.exp(-d / (relief * 1.1));
          const bump = (fbm(gx * 0.55, gy * 0.55) - 0.5) * 2 * relief * Math.min(1, d / 0.8) + (hash(i, j, 3) - 0.5) * 0.22 * Math.min(1, relief * 2);
          grid[j * (nx + 1) + i] = [gx, gy, Math.max(lip, lip + (front - lip) * round + bump * round), 1];
        } else grid[j * (nx + 1) + i] = [bx, by, lip, d > -cell * 2 ? 0 : -1];
      }
    }
    const G = (i, j) => grid[j * (nx + 1) + i];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = G(i, j), b = G(i + 1, j), c = G(i + 1, j + 1), d = G(i, j + 1);
        const flip = hash(i, j, 1) > 0.5;
        for (const t of flip ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
          if (t[0][3] < 0 || t[1][3] < 0 || t[2][3] < 0) continue;
          if (t[0][3] + t[1][3] + t[2][3] === 0 && f((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3)[0] < 0.005) continue;
          this.tri(t[0], t[1], t[2], kind, shade);
        }
      }
    }
  }

  build(material) {
    const g = new THREE.Group();
    for (const k of this.chunks.values()) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(k.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(k.n, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(k.c, 3));
      const m = new THREE.Mesh(geo, material);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      g.add(m);
    }
    this.chunks.clear();
    return g;
  }
}

// Grain on top of the facets, cheap enough for a phone.
export function stoneMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = vAt + 40.;
      float g = n3(q * vec3(2.2, 4.6, 2.2)) * .55 + n3(q * 11.) * .3 + n3(q * 31.) * .15;
      diffuseColor.rgb *= .74 + g * .52;`);
  };
  return m;
}
