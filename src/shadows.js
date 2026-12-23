// Sun shadows: one 2x2 atlas. Tile 0 follows the aircraft, tiles 1-3 cover the world around the camera at growing scale.
import * as THREE from 'three';
import { U, GLX } from './glsl.js'; import { LITE } from './mode.js';
const { max, min, floor, round, abs, hypot } = Math, V3 = THREE.Vector3, M4 = THREE.Matrix4;
export const DEPTH_V = `varying vec2 vU;void main(){vU=uv;vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
gl_Position=projectionMatrix*modelViewMatrix*p;}`;
const DM = () => new THREE.ShaderMaterial({ vertexShader: DEPTH_V, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: THREE.DoubleSide });
export const cutDepth = (map, ch = 'a', at = 0.5) => new THREE.ShaderMaterial({ vertexShader: DEPTH_V, uniforms: { map: { value: map } }, fragmentShader: `varying vec2 vU;uniform sampler2D map;void main(){if(texture2D(map,vU).${ch}<${at})discard;gl_FragColor=vec4(1.);}`, side: THREE.DoubleSide });
export class Shadows {
  constructor(g) { this.g = g; this.list = new Set(); this.dm = DM(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.c = [0, 1, 2, 3].map(() => ({ o: [0, 0, 0], vp: new M4(), half: 0, on: false, age: 1e9, L: new V3() })); this.bias = new M4(); this.stamp = 0; }
  setQuality(q) { const S = q.shadow; if (S === this.S) return; this.S = S; this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; this.c.forEach(c => { c.age = 1e9; }); if (!S) return; const rt = this.rt = new THREE.WebGLRenderTarget(S, S, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }); const d = rt.depthTexture = new THREE.DepthTexture(S, S, THREE.UnsignedIntType); d.compareFunction = GLX.rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; rt.scissorTest = true; U.tShA.value = d; this.first = true; }
  // tiles: bit mask of the atlas tiles this mesh is drawn into; mat: optional depth-only material
  add(o, tiles = 14, mat) { o.traverse(m => { if (!m.isMesh || m.userData.noSh) return; if (LITE && !m.isInstancedMesh && !m.geometry.isInstancedBufferGeometry) { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere.radius < 0.16) return; } m.userData.sh = tiles; m.userData.dm = mat || m.userData.dm; this.list.add(m); }); return o; }
  remove(o) { o.traverse(m => this.list.delete(m)); }
  // hand every depth-only shader in use to the driver, so that no shadow has to wait for one later
  warm(out) { const seen = new Set(), r = this.g.r; for (const o of this.list) { const m = o.userData.dm || this.dm, k = m.uuid + !!o.isInstancedMesh + !!o.instanceColor, own = o.material; if (seen.has(k)) continue; seen.add(k); o.material = m; r.compile(o, this.cam, this.g.scene); o.material = own; out.push(m); } }
  dirty(mask = 14) { for (let i = 1; i < 4; i++) if (mask & (1 << i)) this.c[i].age = 1e9; }
  // want: per tile {p:[world], half, depth, every}
  render(want, camW) {
    const g = this.g, r = g.r; if (!this.S) { U.uShOn.value = 0; return; } U.uShOn.value = 1; const L = g.lightDir, B = U.uSB.value; const up = abs(L.y) > 0.98 ? new V3(0, 0, 1) : new V3(0, 1, 0), X = new V3().crossVectors(up, L).normalize(), Y = new V3().crossVectors(L, X); const T = this.S / 2; let any = false; const ac = r.autoClear; if (this.first) { this.first = false; this.rt.viewport.set(0, 0, this.S, this.S); this.rt.scissor.set(0, 0, this.S, this.S); r.setRenderTarget(this.rt); r.clear(true, true, false); }
    for (let i = 0; i < 4; i++) {
      const w = want[i], c = this.c[i]; if (!w) { c.on = false; B[i].w = 0; c.age = 1e9; continue; } const px = 2 * w.half / T, P = w.p, d = c.on && c.half === w.half ? hypot(P[0] - c.want[0], P[1] - c.want[1], P[2] - c.want[2]) : 1e9; c.age++; if (LITE && !i && c.on && c.age < 2 && d < 1e8) c.o = [...P];
      if (i === 0 && !(LITE && c.age < 2 && d < 1e8) || i && c.age >= (w.every || 1) || i && d > w.half * 0.06 || i && L.distanceToSquared(c.L) > (i > 1 ? 4e-6 : 1e-7)) {
        const dot = V => V.x * P[0] + V.y * P[1] + V.z * P[2], sx = round(dot(X) / px) * px - dot(X), sy = round(dot(Y) / px) * px - dot(Y); c.want = [...P]; c.o = i ? [P[0] + X.x * sx + Y.x * sy, P[1] + X.y * sx + Y.y * sy, P[2] + X.z * sx + Y.z * sy] : [...P]; c.half = w.half; c.on = true; c.age = 0; c.L.copy(L); any = true;
        const m = this.cam, D = w.depth || w.half * 2; m.left = m.bottom = -w.half; m.right = m.top = w.half; m.near = 0; m.far = D * 2; m.up.copy(up); m.position.set(c.o[0] - camW[0], c.o[1] - camW[1], c.o[2] - camW[2]).addScaledVector(L, D); m.lookAt(c.o[0] - camW[0], c.o[1] - camW[1], c.o[2] - camW[2]); m._reversedDepth = GLX.rev; m.updateProjectionMatrix(); m.updateMatrixWorld(); c.vp.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse).multiply(new M4().makeTranslation(c.o[0] - camW[0], c.o[1] - camW[1], c.o[2] - camW[2])); m.layers.set(20 + i);
        const s = []; for (const o of this.list) if (o.userData.sh & (1 << i)) { s.push(o, o.material, o.visible); o.material = o.userData.dm || this.dm; o.layers.enable(20 + i); if (o.userData.shOnly) o.visible = true; }
        const x = (i & 1) * T, y = (i >> 1) * T; this.rt.viewport.set(x, y, T, T); this.rt.scissor.set(x, y, T, T); r.autoClear = false; r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(g.scene, m); for (let k = 0; k < s.length; k += 3) { s[k].material = s[k + 1]; s[k].visible = s[k + 2]; }
      }
      const A = GLX.rev ? this.bias.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1) : this.bias.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); U.uSM.value[i].copy(A).multiply(c.vp).multiply(new M4().makeTranslation(camW[0] - c.o[0], camW[1] - c.o[1], camW[2] - c.o[2])); B[i].set(px, 1.15 / T, 0.5 / w.half, 1);
    }
    r.autoClear = ac;
  }
}
