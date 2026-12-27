// Sky, haze, far land, clouds, stars. Everything here is driven by one number: how high the man is.
import * as THREE from 'three';
import { noise } from './terrain.js';

const COUNT = 150; // pines on the far shore
const c = (h) => new THREE.Color(h);
// height, zenith, horizon, sun colour, sun strength, ambient sky, ambient ground, ambient strength, stars, fog density
const MOOD = [
  [0, c('#6c9db8'), c('#f5cda6'), c('#ffd9ab'), 3.0, c('#cfe0ea'), c('#8a7256'), 1.5, 0, 0.0105],
  [18, c('#5f9cc4'), c('#f0d3b4'), c('#ffe2ba'), 3.1, c('#d3e2ec'), c('#94765c'), 1.5, 0, 0.009],
  [38, c('#3f86c0'), c('#d9dcd6'), c('#fff0d6'), 3.1, c('#d5e5f2'), c('#8b7a72'), 1.5, 0, 0.0085],
  [56, c('#3a78b4'), c('#c4d8e6'), c('#ffffff'), 2.9, c('#dcebf7'), c('#93a3b8'), 1.7, 0, 0.0095],
  [72, c('#2c4a80'), c('#c79aa0'), c('#ffc9a4'), 2.9, c('#a9b8dd'), c('#7c6f8d'), 1.35, 0.25, 0.006],
  [88, c('#0c1230'), c('#40406f'), c('#ffe7d2'), 3.0, c('#7d88b8'), c('#4b4a70'), 1.1, 0.9, 0.002],
  [104, c('#05060f'), c('#141a38'), c('#fff4e6'), 3.3, c('#6d78a4'), c('#33365a'), 1.0, 1, 0.0005],
];

export class Sky {
  constructor(scene) {
    this.scene = scene;
    scene.fog = new THREE.FogExp2(0xffffff, 0.01);
    this.sunDir = new THREE.Vector3(-0.52, 0.74, 0.62).normalize();
    this.dome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, fog: false,
      uniforms: { top: { value: c('#fff') }, low: { value: c('#fff') }, sun: { value: c('#fff') }, stars: { value: 0 }, inv: { value: new THREE.Matrix4() }, t: { value: 0 } },
      vertexShader: 'uniform mat4 inv; varying vec3 d; void main(){ vec4 a = inv * vec4(position.xy, 1., 1.); d = a.xyz / a.w; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `uniform vec3 top, low, sun; uniform float stars, t; varying vec3 d;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){ vec3 v = normalize(d); float e = v.y;
          vec3 k = mix(low, top, smoothstep(-.03, .27, e));
          float s = max(dot(v, normalize(vec3(-.42, .13, -1.))), 0.);
          k += sun * (pow(s, 26.) * .2 * (1. - stars) + pow(s, mix(420., 5000., stars)) * (.55 + stars * 3.));
          vec2 g = v.xy / -v.z * 70.; vec2 i = floor(g); float r = h(i);
          vec2 o = fract(g) - .5 - (vec2(h(i + 3.), h(i + 7.)) - .5) * .7;
          k += stars * step(.93, r) * smoothstep(.11, .0, length(o)) * (.65 + .35 * sin(t * 1.3 + r * 900.)) * vec3(.95, .97, 1.);
          gl_FragColor = vec4(k, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.dome.onBeforeRender = (_, __, cam) => {
      const m = this.dome.material.uniforms.inv.value;
      m.copy(cam.matrixWorld).setPosition(0, 0, 0).multiply(cam.projectionMatrixInverse);
    };
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.set(2048, 2048);
    Object.assign(s.camera, { left: -13, right: 13, top: 15, bottom: -13, near: 1, far: 70 });
    s.bias = -0.0006; s.normalBias = 0.035; s.intensity = 0.85;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.5);
    // a weak light from the camera's side so faces in shade keep their shape
    this.fill = new THREE.DirectionalLight(0xc8d6ff, 0.55);
    this.fill.position.set(0.7, 0.1, 1);
    scene.add(this.sun, this.sun.target, this.hemi, this.fill);
    this.land();
    this.clouds();
  }

  land() {
    this.far = [];
    // three ridges and, nearest, a line of pines across the lake
    const ridge = (z, base, amp, freq, seed, hex, pines) => {
      const sh = new THREE.Shape(), W = 260;
      sh.moveTo(-W, -40);
      for (let x = -W; x <= W; x += 2.2) sh.lineTo(x, base + (noise(x * freq + seed, seed) + noise(x * freq * 3 + seed, 4) * 0.35) * amp);
      sh.lineTo(W, -40);
      const g = [new THREE.ShapeGeometry(sh)];
      const m = new THREE.Mesh(g[0], new THREE.MeshBasicMaterial({ color: hex, fog: false }));
      m.position.z = z;
      m.userData = { hex: c(hex), haze: pines ? 0.45 : THREE.MathUtils.clamp(-z / 190, 0.5, 0.86) };
      this.scene.add(m);
      this.far.push(m);
      if (pines) {
        // a pine: uneven skirts of branches on a short trunk
        const pine = new THREE.Shape(), R = [], L = [];
        for (let k = 0; k < 7; k++) { const y = 3.6 - k * 1.25, w = 0.42 + k * 0.3; R.push([w * (k % 2 ? 1.12 : 0.95), y - 1.15], [w * 0.5, y - 0.95]); L.push([-w * (k % 2 ? 0.93 : 1.1), y - 1.2], [-w * 0.5, y - 0.95]); }
        pine.moveTo(0, 4.2); R.forEach((q) => pine.lineTo(...q)); pine.lineTo(0.16, -5.4); pine.lineTo(0.16, -7); pine.lineTo(-0.16, -7); pine.lineTo(-0.16, -5.4); L.reverse().forEach((q) => pine.lineTo(...q));
        const inst = new THREE.InstancedMesh(new THREE.ShapeGeometry(pine), m.material, COUNT), o = new THREE.Object3D();
        for (let k = 0; k < COUNT; k++) {
          const x = -150 + k * 2.05 + noise(k, 3) * 7, s2 = 0.5 + noise(k * 1.7, 8) * 0.95;
          o.position.set(x, base + 6 * s2 + noise(k, 5) * 1.2, z + noise(k, 1) * 3 + 0.3); o.scale.setScalar(s2); o.rotation.z = (noise(k, 11) - 0.5) * 0.06; o.updateMatrix(); inst.setMatrixAt(k, o.matrix);
        }
        inst.frustumCulled = false;
        this.scene.add(inst);
      }
    };
    ridge(-150, 6, 46, 0.018, 3, '#6f7fa0');
    ridge(-115, 2, 27, 0.024, 17, '#6d7690');
    ridge(-85, -1, 13, 0.035, 29, '#6c6c74');
    ridge(-55, -1.2, 2.2, 0.1, 41, '#3f5148', true);
  }

  clouds() {
    const s = 128, cv = Object.assign(document.createElement('canvas'), { width: s, height: s }), x = cv.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 26) * 34, px = 64 + Math.cos(a) * r * 1.25, py = 70 + Math.sin(a) * r * 0.55, q = 26 - i * 0.45;
      const g = x.createRadialGradient(px, py, 0, px, py, q);
      g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }
    const map = new THREE.CanvasTexture(cv);
    this.puffs = [];
    for (let i = 0; i < 34; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: 0.8 }));
      const y = i < 24 ? 26 + noise(i * 3.1, 2) * 34 : 70 + noise(i * 2.3, 5) * 12, z = -14 - noise(i, 7) * 42, w = 14 + noise(i, 9) * 24;
      m.position.set(-55 + noise(i * 5.3, 1) * 150, y, z);
      m.scale.set(w, w * 0.6, 1);
      m.userData = { v: 0.12 + noise(i, 4) * 0.25, o: 0.5 + noise(i, 6) * 0.4 };
      this.scene.add(m);
      this.puffs.push(m);
    }
  }

  update(y, t, dt, focus) {
    let i = 0;
    while (i < MOOD.length - 2 && y > MOOD[i + 1][0]) i++;
    const a = MOOD[i], b = MOOD[i + 1], k = THREE.MathUtils.smoothstep(y, a[0], b[0]);
    const mix = (n) => a[n] + (b[n] - a[n]) * k, u = this.dome.material.uniforms;
    u.top.value.copy(a[1]).lerp(b[1], k);
    u.low.value.copy(a[2]).lerp(b[2], k);
    u.sun.value.copy(a[3]).lerp(b[3], k);
    u.stars.value = mix(8);
    u.t.value = t;
    this.low = u.low.value; this.top = u.top.value;
    this.scene.fog.color.copy(u.low.value).lerp(u.top.value, 0.25);
    this.scene.fog.density = mix(9);
    this.sun.color.copy(u.sun.value); this.sun.intensity = mix(4);
    this.hemi.color.copy(a[5]).lerp(b[5], k); this.hemi.groundColor.copy(a[6]).lerp(b[6], k); this.hemi.intensity = mix(7);
    // move the shadow box in whole texels so edges do not crawl
    const s = 26 / 2048 * 8, fx = Math.round(focus.x / s) * s, fy = Math.round(focus.y / s) * s;
    this.sun.target.position.set(fx, fy, 0);
    this.sun.position.set(fx, fy, 0).addScaledVector(this.sunDir, 34);
    for (const m of this.far) m.material.color.copy(m.userData.hex).lerp(u.low.value, m.userData.haze);
    for (const m of this.puffs) {
      m.position.x += m.userData.v * dt;
      if (m.position.x > 100) m.position.x = -60;
      m.material.color.copy(u.low.value).lerp(WHITE, 0.55 * (1 - mix(8)));
      m.material.opacity = m.userData.o * (1 - mix(8) * 0.75);
    }
  }
}
const WHITE = new THREE.Color(1, 1, 1);
