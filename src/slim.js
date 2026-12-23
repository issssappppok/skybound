// Phones: weld vertices, thin out shapes and draw all plain parts that move together as one mesh with one shared material.
import * as THREE from 'three'; import { LITE } from './mode.js'; import { Heap, weld } from './mesh.js'; import { run } from './jobs.js'; export { weld };
const { round, sqrt, min, max } = Math;
// colour (square root) with roughness and a metal bit in the last byte
export const pack = (r, g, b, ro, me) => (min(255, round(sqrt(max(r, 0)) * 255)) | min(255, round(sqrt(max(g, 0)) * 255)) << 8 | min(255, round(sqrt(max(b, 0)) * 255)) << 16 | (min(127, round(ro * 127)) * 2 + (me > 0.5 ? 1 : 0)) << 24) >>> 0;
const mk = cab => { const m = new THREE.MeshStandardMaterial(); m.defines = { ...m.defines, PRM: 1, ...(cab ? { CABIN: 1 } : {}) }; m.userData.key = 'prm' + cab; m.userData.prm = 1; return m; };
export const PRM = [mk(0), mk(1), mk(0), mk(0)]; // plain, cabin, many copies, many copies with their own paint
export const slim = (g, cell, M = PRM[0]) => new Bag().add(g, M).geo(cell);
export const plain = M => M.isMeshStandardMaterial && !M.userData.prm && !M.map && !M.normalMap && !M.transparent && !M.alphaTest && !M.userData.k && !M.userData.glass && !M.emissiveMap && !(M.emissive && M.emissive.getHex()) && !Object.hasOwn(M, 'onBeforeCompile');
// collects plain meshes with their colours, in the frame given by a matrix
export class Bag extends Heap {
  add(g, M, mat) { const b = this.put(g, mat, M.side), c = g.attributes.position.count, C = this.C, aC = g.attributes.aC, col = M.vertexColors && g.attributes.color, cc = M.color, ro = M.clearcoat > 0.5 ? 0.07 : M.roughness;
    if (aC) { const a = aC.array; for (let i = 0, o = 0; i < c; i++, o += 4) C[b + i] = a[o] | a[o + 1] << 8 | a[o + 2] << 16 | a[o + 3] << 24; } else if (col) for (let i = 0; i < c; i++) C[b + i] = pack(cc.r * col.getX(i), cc.g * col.getY(i), cc.b * col.getZ(i), ro, M.metalness); else C.fill(pack(cc.r, cc.g, cc.b, ro, M.metalness), b, b + c); if (M.side === 2) C.copyWithin(b + c, b, b + c); return this; }
}
// every three.js object that some list or record of the model points at: those may be moved by themselves
export function refs(o, S = new Set(), d = 0) { if (!o || typeof o !== 'object' || d > 4 || o.isTexture || o.isMaterial || o.isBufferGeometry || ArrayBuffer.isView(o)) return S; if (o.isObject3D) { S.add(o); return S; } for (const v of Array.isArray(o) ? o : o instanceof Map || o instanceof Set ? [...o.values()] : Object.values(o)) refs(v, S, d + 1); return S; }
export const compact = (...a) => run(compacting(...a));
export function* compacting(root, keep, cell, pc = cell) { // pc: cell for parts of the cabin
  if (!LITE) return root; const all = []; root.traverse(o => all.push(o));
  for (const o of all) { const G = new Map(); for (const m of [...o.children]) { if (!m.isMesh || m.isInstancedMesh || keep.has(m) || m.children.length || !plain(m.material)) continue; const u = m.userData, c = m.material.defines?.CABIN ? 1 : 0, k = [c, u.part || '', m.visible ? 1 : 0, u.noSh || 0, u.keep || 0].join('|'); if (!G.has(k)) G.set(k, { c, l: [] }); G.get(k).l.push(m); }
    for (const { c, l } of G.values()) { yield; const b = new Bag(); for (const m of l) { m.updateMatrix(); b.add(m.geometry, m.material, m.matrix); } const e = new THREE.Mesh(b.geo(c ? pc : cell), PRM[c]); e.userData = { ...l[0].userData }; e.visible = l[0].visible; e.frustumCulled = l[0].frustumCulled; for (const m of l) { o.remove(m); m.geometry.dispose(); } if (e.geometry.index.count) o.add(e); } }
  root.traverse(o => { if (o !== root && !keep.has(o) && !o.isPoints) { o.updateMatrix(); o.matrixAutoUpdate = false; } }); return root;
}
