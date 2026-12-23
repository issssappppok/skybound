// Surfaces that turn up only later in a session: other cockpits, painted and bare aircraft, mission markers. One tiny object for each kind, so that the graphics driver can prepare them while the menu is open and no flight has to wait.
import * as THREE from 'three'; import { std, gloss, cabin, skinMat, glassMat, propeller } from './kit.js'; import { grain } from './cabin.js'; import { LITE } from './mode.js';
export function samples(fx) {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), w = 0xffffff, two = { side: THREE.DoubleSide }; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const P = o => new THREE.MeshPhysicalMaterial({ map: t, ...o }), glow = o => std(w, 0.6, 0, { emissiveMap: t, emissive: w, ...o }), M = [cabin(std(w)), cabin(glow({ map: t })), cabin(glow({})), glassMat(), glassMat({ mask: t }), std(w), std(w, 0.5, 0, { vertexColors: true }), glow({ map: t }), gloss(w), new THREE.MeshBasicMaterial({ map: t, transparent: true })];
  for (const clear of [1, 0]) { M.push(P({ clearcoat: clear, alphaTest: 0.5, alphaToCoverage: true, ...two })); for (const cut of [true, false]) for (const k of LITE ? [t, null] : [t]) M.push(skinMat(t, k, { cut, clear })); }
  M.push(P({ clearcoat: 1 }), skinMat(t, t, { cab: true, clear: 0, emissiveMap: t, emissive: w })); const g = new THREE.PlaneGeometry(1, 1), one = m => new THREE.Mesh(g, m), L = [...M.map(one), one(propeller(1, 2).disc.material), ...fx.samples()]; if (LITE) return L;
  // computers also draw parked aircraft as copies of the detailed ones
  M.push(std(w, 0.5, 0, { side: THREE.BackSide })); L.push(one(grain(w, 0.8, two)), one(M.at(-1))); for (const m of M) if (!m.defines?.CABIN && !m.isMeshBasicMaterial) L.push(new THREE.InstancedMesh(g, m, 1)); return L;
}
