// A flight in progress, written down now and then. It puts you back at the same spot in the sky after a closed tab, a lost graphics context or a change of graphics.
import { RWYS, AIRPORTS } from './terrain.js'; import { FT } from './fdm.js'; import { AIRCRAFT } from './aircraft.js'; import { store } from './career.js';
const VER = typeof __BUILD__ === 'undefined' ? 'dev' : __BUILD__, SKIP = new Set(['def', 'els', 'd', 'f', 'env', 'sys', 'sim', 'traffic', 'ai', 'L', 'rec', 'in', 'wm', 'gcache', 'contacts', 'events', 'autoT']);
// plain data only: functions, shared definitions and scratch values (names with _) stay out; runways and airports go in as their number
function dump(v) {
  if (v === null || typeof v !== 'object') return typeof v === 'function' || typeof v === 'number' && !isFinite(v) ? undefined : v; if (v instanceof Set) return { $s: [...v] };
  const r = RWYS.indexOf(v); if (r >= 0) return { $r: r }; const a = AIRPORTS.indexOf(v); if (a >= 0) return { $a: a }; if (Array.isArray(v) || ArrayBuffer.isView(v)) return Array.from(v, q => dump(q) ?? null);
  const o = {}; for (const k of Object.keys(v)) { if (k[0] === '_' || typeof v[k] === 'object' && SKIP.has(k)) continue; const q = dump(v[k]); if (q !== undefined) o[k] = q; } return o;
}
const mark = v => v && typeof v === 'object' && (v.$s || v.$r !== undefined || v.$a !== undefined);
const live = v => v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(live) : v.$s ? new Set(v.$s) : v.$r !== undefined ? RWYS[v.$r] : v.$a !== undefined ? AIRPORTS[v.$a] : Object.fromEntries(Object.entries(v).map(([k, q]) => [k, live(q)]));
// writes into the objects that are already there, because closures hold on to them
function fill(t, s) { for (const k of Object.keys(s)) { const v = s[k], c = t[k]; if (v && typeof v === 'object' && !mark(v) && c && typeof c === 'object' && Array.isArray(v) === Array.isArray(c)) { if (Array.isArray(c)) c.length = v.length; fill(c, v); } else t[k] = live(v); } }

export function snapshot(a, auto = 0) {
  const s = a.sim, j = a.job, m = a.mission; if (!j || s.f.crashed || m && m.status !== 'run' || a.ended) return null; const k = j.k, near = s.nearest();
  return { v: VER, at: Date.now(), auto, job: k.lesson ? { lesson: k.def.id } : k.contract ? { contract: k.def } : k.def ? { mission: k.def.id } : { o: j.o }, name: [m ? m.d.name : AIRCRAFT[s.id].name, s.f.out.onGround ? 'on the ground at ' + near.name : `near ${near.name}, ${(Math.round(s.f.pos[1] / FT / 100) * 100).toLocaleString('en-US')} ft`], view: a.view, fails: a.fails,
    sim: dump(s), f: dump(s.f), sys: dump(s.sys), start: s.sys.autoT ? [s.sys.autoT.i, s.sys.autoT.t] : null, env: { ...dump(s.env), hour: s.env.hour + (s.env.t - s.rec.t0) / 3600 }, atc: { clr: a.atc.clr, vec: dump(a.atc.vec), wait: dump(a.atc.wait) }, m: m ? dump(m) : null };
}
// the flight has just been set up again from its beginning; this puts everything where it was
export function restore(a, q) {
  const s = a.sim; fill(s, q.sim); fill(s.f, q.f); fill(s.env, q.env); if (q.start) { s.sys.autostart(); [s.sys.autoT.i, s.sys.autoT.t] = q.start; } fill(s.sys, q.sys); if (a.mission && q.m) fill(a.mission, q.m); for (const k in q.atc) a.atc[k] = live(q.atc[k]);
  s.rec.reset(s); s.rec.add(s); a.fails = q.fails; a.prev.p = [...s.f.pos]; a.prev.q = [...s.f.q];
}
export const saved = () => { const q = store.get('flight', null); return q && q.v === VER && Date.now() - q.at < 12096e5 ? q : null; };
export const keep = (a, auto) => { const q = snapshot(a, auto); if (q) store.set('flight', q); return !!q; }; export const forget = () => store.del('flight');
