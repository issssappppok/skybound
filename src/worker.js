import { buildTile, packTile, buildTrees, buildCity, mapRows } from './terrain.js'; import { noise3D } from './noise3.js';
self.onmessage = e => { const m = e.data; let r, t = [];
  if (m.k === 'tile' && m.pack) { r = packTile(buildTile(m.x, m.z, m.size, m.N, m.R), m.x, m.z, m.size, m.N); t = [r.v.buffer, r.tex.buffer]; }
  else if (m.k === 'tile') { r = buildTile(m.x, m.z, m.size, m.N, m.R); t = [r.pos.buffer, r.nor.buffer, r.mor.buffer, r.A.buffer, r.B.buffer, r.rd.buffer, r.fu.buffer, r.tex.buffer]; if (r.ix) t.push(r.ix.buffer); }
  else if (m.k === 'trees') { r = buildTrees(m.x, m.z, m.size, m.dens); t = [r.buffer]; } else if (m.k === 'city') { r = buildCity(m.x, m.z, m.size); t = [r.buffer]; } else if (m.k === 'mini') { r = mapRows(m.j, m.n, m.N, m.span, m.x, m.z); t = [r.buffer]; } else if (m.k === 'noise') { r = noise3D(m.N); t = [r.buffer]; }
  self.postMessage({ id: m.id, r }, t); };
