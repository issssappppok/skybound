// Geometry work on plain typed arrays: joining vertices that share a place, facing, one vertex per corner, merging. Runs while the game is being played, so it has to be quick.
import * as THREE from 'three'; const { floor, round, sqrt, min, max, imul } = Math;
// small hash tables without objects: an entry is an index + 1, zero is free
export const table = n => { let s = 64; while (s < n * 2) s *= 2; return new Int32Array(s); }; const mix = (a, b, c) => { const h = imul(a, 73856093) ^ imul(b, 19349663) ^ imul(c, 83492791); return h ^ h >>> 15; };
const unit = a => !a.normalized ? 1 : a.array instanceof Int8Array ? 1 / 127 : a.array instanceof Uint8Array ? 1 / 255 : a.array instanceof Int16Array ? 1 / 32767 : 1 / 65535;
export const grow = (a, n) => { if (n <= a.length) return a; const b = new a.constructor(max(n, a.length * 2)); b.set(a); return b; };
// P, N: 3 numbers per vertex; C: one packed colour per vertex; I: corners. Vertices in one cell share a place; facing and colour stay apart
export function weld(P, N, C, I, cell, nv = P.length / 3, ni = I ? I.length : nv) {
  const k = 1 / cell, H = table(nv), V = table(nv), hm = H.length - 1, ax = new Int32Array(nv), ay = new Int32Array(nv), az = new Int32Array(nv), px = new Float64Array(nv * 3), pc = new Int32Array(nv), pi = new Int32Array(nv), vi = new Int32Array(nv), va = new Int32Array(nv), vq = new Uint8Array(nv), vc = new Uint32Array(nv), vn = new Float64Array(nv * 3); let na = 0, nb = 0;
  for (let i = 0, j = 0; i < nv; i++, j += 3) {
    const x = P[j], y = P[j + 1], z = P[j + 2], X = floor(x * k), Y = floor(y * k), Z = floor(z * k); let h = mix(X, Y, Z) & hm, a; for (; (a = H[h] - 1) >= 0; h = h + 1 & hm) if (ax[a] === X && ay[a] === Y && az[a] === Z) break; if (a < 0) { a = na++; H[h] = na; ax[a] = X; ay[a] = Y; az[a] = Z; } px[a * 3] += x; px[a * 3 + 1] += y; px[a * 3 + 2] += z; pc[a]++; pi[i] = a;
    const n0 = N[j], n1 = N[j + 1], n2 = N[j + 2], c = C[i], q = (round(n0 * 1.3) + 2) * 25 + (round(n1 * 1.3) + 2) * 5 + round(n2 * 1.3) + 2; h = mix(a, c, q) & hm; let b; for (; (b = V[h] - 1) >= 0; h = h + 1 & hm) if (va[b] === a && vq[b] === q && vc[b] === c) break; if (b < 0) { b = nb++; V[h] = nb; va[b] = a; vq[b] = q; vc[b] = c; } vn[b * 3] += n0; vn[b * 3 + 1] += n1; vn[b * 3 + 2] += n2; vi[i] = b;
  }
  const ix = faces(pi, vi, I, ni), u = new Int32Array(nb).fill(-1); let w = 0; for (let i = 0; i < ix.length; i++) { const q = ix[i]; if (u[q] < 0) u[q] = w++; ix[i] = u[q]; } // unused vertices go
  const op = new Float32Array(w * 3), on = new Int8Array(w * 4), oc = new Uint32Array(w); for (let i = 0; i < nb; i++) { const t = u[i]; if (t < 0) continue; const a = va[i] * 3, n = pc[va[i]], x = vn[i * 3], y = vn[i * 3 + 1], z = vn[i * 3 + 2], l = 127 / (sqrt(x * x + y * y + z * z) || 1); op[t * 3] = px[a] / n; op[t * 3 + 1] = px[a + 1] / n; op[t * 3 + 2] = px[a + 2] / n; on[t * 4] = round(x * l); on[t * 4 + 1] = round(y * l); on[t * 4 + 2] = round(z * l); oc[t] = vc[i]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(op, 3)); g.setAttribute('normal', new THREE.BufferAttribute(on, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(oc.buffer), 4, true)); g.setIndex(new THREE.BufferAttribute(w < 65536 ? new Uint16Array(ix) : ix, 1)); return g;
}
// triangles between shared places (pi), written as corners (vi): collapsed and repeated ones go
function faces(pi, vi, I, ni) {
  const T = table(ni / 3), tm = T.length - 1, t = new Int32Array(ni), o = new Uint32Array(ni); let n = 0;
  next: for (let i = 0; i + 2 < ni; i += 3) {
    const a = I ? I[i] : i, b = I ? I[i + 1] : i + 1, d = I ? I[i + 2] : i + 2; let x = pi[a], y = pi[b], z = pi[d]; if (x === y || y === z || x === z) continue; if (y < x && y < z) { const q = x; x = y; y = z; z = q; } else if (z < x && z < y) { const q = z; z = y; y = x; x = q; }
    let h = mix(x, y, z) & tm, e; for (; (e = (T[h] - 1) * 3) >= 0; h = h + 1 & tm) if (t[e] === x && t[e + 1] === y && t[e + 2] === z) continue next; T[h] = n / 3 + 1; t[n] = x; t[n + 1] = y; t[n + 2] = z; o[n++] = vi[a]; o[n++] = vi[b]; o[n++] = vi[d];
  } return o.slice(0, n);
}
// vertex clustering: vertices of one small cell share a position; facing, texture patch and colour stay separate
export function decim(g, c) {
  const at = g.attributes, P = at.position.array, N = at.normal.array, sn = at.normal.itemSize, kn = unit(at.normal), T = at.uv?.array, C = at.color?.array, I = g.index?.array, nv = at.position.count, ni = I ? I.length : nv, H = table(nv), V = table(nv), hm = H.length - 1, cl = x => x < 0 ? 0 : x > 7 ? 7 : x, k = 1 / c;
  const ax = new Int32Array(nv), ay = new Int32Array(nv), az = new Int32Array(nv), ap = new Float64Array(nv * 3), pc = new Int32Array(nv), pi = new Int32Array(nv), vi = new Int32Array(nv), va = new Int32Array(nv), vk = new Int32Array(nv), av = new Float64Array(nv * 9); let na = 0, nb = 0;
  for (let i = 0; i < nv; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], X = floor(x * k), Y = floor(y * k), Z = floor(z * k); let h = mix(X, Y, Z) & hm, a; for (; (a = H[h] - 1) >= 0; h = h + 1 & hm) if (ax[a] === X && ay[a] === Y && az[a] === Z) break; if (a < 0) { a = na++; H[h] = na; ax[a] = X; ay[a] = Y; az[a] = Z; } ap[a * 3] += x; ap[a * 3 + 1] += y; ap[a * 3 + 2] += z; pc[a]++; pi[i] = a;
    const n0 = N[i * sn] * kn, n1 = N[i * sn + 1] * kn, n2 = N[i * sn + 2] * kn, q = (round(n0 * 1.3) + 2) * 25 + (round(n1 * 1.3) + 2) * 5 + round(n2 * 1.3) + 2, t = T ? cl(floor(T[i * 2] * 4 + 1e-4)) * 8 + cl(floor(T[i * 2 + 1] * 4 + 1e-4)) : 0, f = C ? round(cl(C[i * 3] * 7)) * 64 + round(cl(C[i * 3 + 1] * 7)) * 8 + round(cl(C[i * 3 + 2] * 7)) : 0, w = (q * 64 + t) * 512 + f; h = mix(a, w, 7) & hm; let b; for (; (b = V[h] - 1) >= 0; h = h + 1 & hm) if (va[b] === a && vk[b] === w) break; if (b < 0) { b = nb++; V[h] = nb; va[b] = a; vk[b] = w; } const o = b * 9; av[o] += n0; av[o + 1] += n1; av[o + 2] += n2; if (T) { av[o + 3] += T[i * 2]; av[o + 4] += T[i * 2 + 1]; } if (C) { av[o + 5] += C[i * 3]; av[o + 6] += C[i * 3 + 1]; av[o + 7] += C[i * 3 + 2]; } av[o + 8]++; vi[i] = b; }
  const ix = faces(pi, vi, I, ni), op = new Float32Array(nb * 3), on = new Float32Array(nb * 3), ot = new Float32Array(nb * 2), oc = C && new Float32Array(nb * 3); for (let i = 0; i < nb; i++) { const o = i * 9, a = va[i] * 3, w = pc[va[i]], n = av[o + 8], l = sqrt(av[o] ** 2 + av[o + 1] ** 2 + av[o + 2] ** 2) || 1; for (let j = 0; j < 3; j++) { op[i * 3 + j] = ap[a + j] / w; on[i * 3 + j] = av[o + j] / l; if (C) oc[i * 3 + j] = av[o + 5 + j] / n; } ot[i * 2] = av[o + 3] / n; ot[i * 2 + 1] = av[o + 4] / n; }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(op, 3)); g2.setAttribute('normal', new THREE.BufferAttribute(on, 3)); g2.setAttribute('uv', new THREE.BufferAttribute(ot, 2)); if (C) g2.setAttribute('color', new THREE.BufferAttribute(oc, 3)); g2.setIndex(new THREE.BufferAttribute(nb < 65536 ? new Uint16Array(ix) : ix, 1)); return g2;
}
// corners at one place (to half a millimetre) share their facing where the faces meet at a shallow angle
export function soften(p, n, lim) {
  const c = p.length / 3, H = table(c), m = H.length - 1, hd = new Int32Array(c), nx = new Int32Array(c).fill(-1), tl = new Int32Array(c), kx = new Int32Array(c), ky = new Int32Array(c), kz = new Int32Array(c), o = new Float32Array(n.length);
  for (let i = 0, j = 0; i < c; i++, j += 3) { const x = round(p[j] * 2000), y = round(p[j + 1] * 2000), z = round(p[j + 2] * 2000); let h = mix(x, y, z) & m, a; for (; (a = H[h] - 1) >= 0; h = h + 1 & m) if (kx[a] === x && ky[a] === y && kz[a] === z) break; if (a < 0) { a = i; H[h] = i + 1; kx[i] = x; ky[i] = y; kz[i] = z; } else nx[tl[a]] = i; tl[a] = i; hd[i] = a; }
  for (let i = 0; i < c; i++) { const e = i * 3, a = n[e], b = n[e + 1], d = n[e + 2]; let x = 0, y = 0, z = 0; for (let j = hd[i]; j >= 0; j = nx[j]) { const q = j * 3; if (a * n[q] + b * n[q + 1] + d * n[q + 2] > lim) { x += n[q]; y += n[q + 1]; z += n[q + 2]; } } const l = sqrt(x * x + y * y + z * z) || 1; o[e] = x / l; o[e + 1] = y / l; o[e + 2] = z / l; } n.set(o);
}
// triangles with corners of their own, flat facing softened across shallow edges
export function facets(P, Q, I, lim) {
  const n = I.length, p = new Float32Array(n * 3), t = new Float32Array(n * 2), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = I[i]; p[i * 3] = P[a * 3]; p[i * 3 + 1] = P[a * 3 + 1]; p[i * 3 + 2] = P[a * 3 + 2]; t[i * 2] = Q[a * 2]; t[i * 2 + 1] = Q[a * 2 + 1]; }
  for (let i = 0; i < n * 3; i += 9) { const bx = p[i + 3], by = p[i + 4], bz = p[i + 5], ux = p[i + 6] - bx, uy = p[i + 7] - by, uz = p[i + 8] - bz, vx = p[i] - bx, vy = p[i + 1] - by, vz = p[i + 2] - bz; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; for (let k = 0; k < 9; k += 3) { N[i + k] = x; N[i + k + 1] = y; N[i + k + 2] = z; } } soften(p, N, lim);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// one mesh out of many, with an index; pieces may have one or not
export function join(l) {
  let v = 0, n = 0; for (const g of l) { v += g.attributes.position.count; n += g.index ? g.index.count : g.attributes.position.count; } const p = new Float32Array(v * 3), N = new Float32Array(v * 3), t = new Float32Array(v * 2), ix = v < 65536 ? new Uint16Array(n) : new Uint32Array(n); let b = 0, o = 0;
  for (const g of l) { const a = g.attributes, c = a.position.count, I = g.index?.array; p.set(a.position.array, b * 3); N.set(a.normal.array, b * 3); if (a.uv) t.set(a.uv.array, b * 2); if (I) for (let i = 0; i < I.length; i++) ix[o++] = I[i] + b; else for (let i = 0; i < c; i++) ix[o++] = b + i; b += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
// collects shapes: vertices, facing and packed colour in the frame given by a matrix
export class Heap {
  constructor() { this.P = new Float64Array(768); this.N = new Float64Array(768); this.C = new Uint32Array(256); this.I = new Uint32Array(768); this.v = this.i = 0; } get n() { return this.i / 3; }
  room(v, i) { v += this.v; i += this.i; this.P = grow(this.P, v * 3); this.N = grow(this.N, v * 3); this.C = grow(this.C, v); this.I = grow(this.I, i); }
  // side: 1 = seen from inside, 2 = from both; returns the first new vertex. The caller fills the colours
  put(g, mat, side = 0) {
    if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, q = g.attributes.normal, c = p.count, A = p.array, B = q.array, sa = p.itemSize, sb = q.itemSize, kb = unit(q), I = g.index?.array, m = I ? I.length : c, two = side === 2 ? 2 : 1, b = this.v; this.room(c * two, m * two); const { P, N, I: J } = this, e = mat?.elements, flip = (mat ? mat.determinant() < 0 : false) !== (side === 1); let nm = null; if (mat) nm = new THREE.Matrix3().getNormalMatrix(mat).elements; const s = side === 1 ? -1 : 1;
    for (let i = 0, o = b * 3; i < c; i++, o += 3) { const x = A[i * sa], y = A[i * sa + 1], z = A[i * sa + 2], u = B[i * sb] * kb, v = B[i * sb + 1] * kb, w = B[i * sb + 2] * kb; if (e) { P[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const X = nm[0] * u + nm[3] * v + nm[6] * w, Y = nm[1] * u + nm[4] * v + nm[7] * w, Z = nm[2] * u + nm[5] * v + nm[8] * w, l = s / (sqrt(X * X + Y * Y + Z * Z) || 1); N[o] = X * l; N[o + 1] = Y * l; N[o + 2] = Z * l; } else { P[o] = x; P[o + 1] = y; P[o + 2] = z; N[o] = u * s; N[o + 1] = v * s; N[o + 2] = w * s; } }
    let o = this.i; for (let i = 0; i + 2 < m; i += 3) { const x = b + (I ? I[i] : i), y = b + (I ? I[i + 1] : i + 1), z = b + (I ? I[i + 2] : i + 2); J[o++] = x; J[o++] = flip ? z : y; J[o++] = flip ? y : z; }
    if (two === 2) { const k = c * 3; for (let i = b * 3, w = i + k; i < w; i++) { P[i + k] = P[i]; N[i + k] = -N[i]; } for (let i = this.i, w = o; i < w; i += 3) { J[o++] = J[i] + c; J[o++] = J[i + 2] + c; J[o++] = J[i + 1] + c; } } this.i = o; this.v += c * two; return b;
  }
  geo(cell) { return weld(this.P, this.N, this.C, this.I, cell, this.v, this.i); }
}
