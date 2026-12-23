// The world around the aircraft: ground, forests, sea, towns, falling rain and snow, and the shadow cascades that cover them.
import * as THREE from 'three'; import { clamp, height, rng, AIRPORTS } from './terrain.js'; import { LITE } from './mode.js'; import { Terrain } from './ground.js'; import { TerrainLite } from './groundlite.js'; import { Flora } from './flora.js'; import { Water } from './water.js'; import { City, CITY_GLSL, cityUniforms } from './city.js'; import { Grass } from './grass.js'; import { U, COMMON, GOUT } from './glsl.js'; export { Pool } from './pool.js';
const { hypot, max } = Math; export const newTerrain = (g, pool) => new (LITE ? TerrainLite : Terrain)(g, pool, { city: CITY_GLSL, uniforms: cityUniforms });
export class Scenery {
  constructor(g, pool, ter) { this.g = g; this.ter = ter; this.flo = new Flora(g, pool); this.flo.vis = (t, c) => ter.seen(t, c); this.sea = new Water(g, g.q); this.city = new City(g, pool); this.grass = new Grass(g); this.uWake = this.sea.uWake; this.uCalm = this.sea.uCalm; this.precip(); }
  setQ(q) { this.flo.clear(); if ((q.imp || 128) !== this.flo.uI.uIS.value) this.flo.bake(q.imp || 128); this.sea.setQ(q); this.grass.setQ(q); this.city.at = [1e9, 0, 1e9]; }
  precip() {
    const n = 15000, r = rng(2), S = new Float32Array(n * 6), E = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = r(), b = r(), c = r(); S.set([a, b, c, a, b, c], i * 6); E[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(S, 3)); g.setAttribute('aE', new THREE.BufferAttribute(E, 1)); this.pu = { uOff: { value: new THREE.Vector3() }, uStr: { value: new THREE.Vector3() }, uK: { value: 0 } };
    const vs = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aE;uniform vec3 uOff,uStr;uniform float uK;varying float vA;void main(){vec3 B=vec3(44.,30.,44.);vec3 p=mod(position*B+uOff,B)-B*.5;p+=uStr*aE;float L=length(p);vA=(1.-smoothstep(12.,22.,L))*smoothstep(1.6,4.,L)*step(fract(position.x*91.7+position.z*37.),uK)*clamp(5./L,.3,1.);
#ifndef FLAKE
vA*=(.35+.65*fract(position.y*53.1+position.x*17.))/(1.+length(uStr)*1.1);
#endif
vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;gl_PointSize=clamp(90./-mvPosition.z,1.5,14.);
#include <logdepthbuf_vertex>
}`, fs = `#include <common>
#include <logdepthbuf_pars_fragment>
${GOUT}varying float vA;uniform samplerCube tIrr;uniform vec4 uSpP;uniform float uFlash;void main(){pc_g=vec4(0.);if(vA<.01)discard;
#include <logdepthbuf_fragment>
float a=vA*.26;
#ifdef FLAKE
a=vA*.8*smoothstep(.5,.1,length(gl_PointCoord-.5));
#endif
gl_FragColor=vec4(texture(tIrr,vec3(0.,1.,0.)).rgb*.34+uFlash*.02+uSpP.w*.02,a);}`; const o = { uniforms: { ...U, ...this.pu }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false }; this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial(o)); this.snow = new THREE.Points(g, new THREE.ShaderMaterial({ ...o, defines: { FLAKE: 1 } })); for (const m of [this.rain, this.snow]) { m.frustumCulled = false; m.renderOrder = 20; this.g.scene.add(m); }
  }
  shade(c) { // world shadow cascades: ahead of the camera, on the ground
    const g = this.g, q = g.q, f = this._f || (this._f = new THREE.Vector3()); f.set(0, 0, -1).applyQuaternion(g.cam.quaternion); const l = hypot(f.x, f.z) || 1, ag = c[1] - max(0, height(c[0], c[2])); (LITE ? [[1, 70, 3], [2, 420, 12], [3, 0, 0]] : [[1, 70, 1], [2, 420, 2], [3, 2600, 4]]).forEach(([i, h, e]) => { if (ag > h * 2.2 || (q.shadow < 1500 && i > 2)) { g.shWant[i] = null; return; } const x = c[0] + f.x / l * h * 0.8, z = c[2] + f.z / l * h * 0.8; g.shWant[i] = { p: [x, max(0, height(x, z)), z], half: h, depth: h * 1.6 + 200, every: this.film ? 1 : e }; });
  }
  update(c, dt, t, wx, relV, night) {
    const q = this.g.q; if (this.ter.tiles.size) { if (!this.wait || this.ter.ready || this.ter.tick > 400) { this.flo.update(c, q); this.wait = false; } } this.city.update(c, q, t, night); this.sea.sea.visible = !LITE || this.ter.wet !== false || !this.ter.ready; this.shade(c); { const y = max(0, height(c[0], c[2])); let tall = 0.36; for (const a of AIRPORTS) { const d = hypot(c[0] - a.x, c[2] - a.z); if (d < 2600) tall = clamp((d - (a.type === 'hub' ? 2100 : 900)) / 900, 0, 1) * 0.19 + 0.17; } this.grass.update(c, y, tall); }
    const P = this.pu, below = clamp(1 - (c[1] - wx.base) / 200, 0, 1), sn = wx.snowing, amt = (wx.precip || 0) * below; this.rain.visible = amt > 0.02 && !sn; this.snow.visible = amt > 0.02 && !!sn; if (amt > 0.02) { const f = sn ? -1.6 : -8.5, w = U.uWind.value, vx = w.x - relV[0], vy = f - relV[1], vz = w.y - relV[2], o = P.uOff.value; o.x = (o.x + vx * dt) % 44; o.y = (o.y + vy * dt) % 30; o.z = (o.z + vz * dt) % 44; const k = 0.022; P.uStr.value.set(clamp(vx * k, -1.5, 1.5), clamp(vy * k, -1, 1), clamp(vz * k, -1.5, 1.5)); P.uK.value = amt; }
  }
}
