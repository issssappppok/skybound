// Long work in slices. A job is a generator that may pause at every yield: the loading screen runs through all of them, a flight spends a few milliseconds a frame on them.
export const run = g => { for (; ;) { const r = g.next(); if (r.done) return r.value; } };
class Jobs {
  q = new Map(); cur = null;
  add(k, make, done, rank = 0) { const j = this.q.get(k); if (j) j.rank = rank; else this.q.set(k, { k, make, done, rank, it: null }); }
  get rank() { let r = Infinity; for (const j of this.q.values()) r = Math.min(r, j.rank); return r; }
  drop(f) { for (const k of this.q.keys()) if (f(k)) this.q.delete(k); }
  end(j, v) { this.q.delete(j.k); if (this.cur === j) this.cur = null; j.done?.(v); return v; }
  // finish one job at once, if there is such a job
  now(k) { const j = this.q.get(k); if (j) return this.end(j, run(j.it ||= j.make())); }
  // one step: what has begun goes first, then the lowest rank. false: nothing more to do in this frame (a job that has to wait yields true)
  one() { let j = this.cur; if (!j || !this.q.has(j.k)) { j = null; for (const x of this.q.values()) if (!j || x.rank < j.rank) j = x; if (!j) return false; this.cur = j; j.it ||= j.make(); } const r = j.it.next(); if (r.done) this.end(j, r.value); else if (r.value) { this.cur = null; return false; } return true; }
  step(ms) { if (!this.q.size) return; const t = performance.now(); while (this.one() && performance.now() - t < ms); }
}
export const JOBS = new Jobs();
