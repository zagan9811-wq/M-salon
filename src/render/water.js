// The marsh. A real mirror of the scene, broken by small wind ripples and by rings from whatever falls in.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { WATER_Y } from '../sim/world.js';

export class Water {
  constructor(scene) {
    this.rings = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0));
    this.next = 0;
    this.mesh = new Reflector(new THREE.PlaneGeometry(260, 92), {
      textureWidth: 512, textureHeight: 512, clipBias: 0.02, multisample: 0,
      shader: {
        name: 'Marsh',
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 }, rings: { value: this.rings }, haze: { value: new THREE.Color() }, sun: { value: new THREE.Color() } },
        vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D tDiffuse; uniform float t; uniform vec4 rings[8]; uniform vec3 haze, sun; varying vec4 vUv; varying vec3 vW;
          float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          float hgt(vec2 p){
            float v = n(p * vec2(.55, 1.5) + vec2(t * .22, t * .3)) * .6 + n(p * vec2(1.7, 4.) - vec2(t * .35, t * .2)) * .3 + n(p * vec2(5., 10.) + t * .6) * .09;
            for (int i = 0; i < 8; i++) { float a = t - rings[i].z; if (a > 0. && a < 5.) { float d = distance(p, rings[i].xy); float w = a * 2.1; v += rings[i].w * sin((d - w) * 9.) * exp(-abs(d - w) * 1.6) * exp(-a * .9); } }
            return v; }
          void main(){
            vec2 p = vW.xz; float e = .06; float c = hgt(p);
            vec2 g = vec2(hgt(p + vec2(e, 0.)) - c, hgt(p + vec2(0., e)) - c) / e;
            vec3 V = normalize(cameraPosition - vW);
            vec3 N = normalize(vec3(-g.x * .1, 1., -g.y * .1));
            vec2 uv = vUv.xy / vUv.w + g * vec2(.011, .03);
            vec3 sky = texture2D(tDiffuse, uv).rgb;
            float f = .12 + .88 * pow(1. - max(dot(N, V), 0.), 2.6);
            vec3 deep = mix(vec3(.052, .072, .05), vec3(.13, .125, .07), smoothstep(-7., -4.2, vW.x) * smoothstep(5., 0., vW.z));
            vec3 k = mix(deep, sky, clamp(f * 1.15, 0., .93));
            vec3 H = normalize(V + normalize(vec3(-.42, .2, -1.)));
            k += sun * pow(max(dot(normalize(vec3(-g.x * .16, 1., -g.y * .16)), H), 0.), 340.) * .8;
            float far = smoothstep(22., 75., cameraPosition.z - vW.z);
            k = mix(k, haze, far * .75);
            gl_FragColor = vec4(k, mix(.8, 1., smoothstep(-1.5, -6., vW.z)));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      },
    });
    this.mesh.material.transparent = true;
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(0, WATER_Y, -14);
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  splash(x, power, t) {
    this.rings[this.next].set(x, 0.1, t, Math.min(0.5, power));
    this.next = (this.next + 1) % 8;
  }
  update(t, sky, camera) {
    const u = this.mesh.material.uniforms;
    u.t.value = t;
    u.haze.value.copy(sky.low);
    u.sun.value.copy(sky.sun.color);
    this.mesh.visible = camera.position.y - 0.32 * camera.position.z < 6; // nothing to mirror once it is out of sight
  }
}
