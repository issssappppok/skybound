// Keeps the flight smooth. The resolution goes down while that really helps; if the smallest picture is still slow, a lighter quality level is asked for.
// A 30-a-second battery saver, a 50 Hz screen or a busy processor gain nothing from a smaller picture: a short side-by-side test finds that out and the full picture stays.
const { min, max, abs } = Math; export const FLOOR = 0.5;
export class Governor {
  constructor() { this.reset(); }
  reset() { this.test = false; this.sharp = this.slow = this.up = this.was = this.hold = this.back = this.rest = this.nap = 0; }
  ready(n, span) { return n >= (this.test ? 16 : 45) || (n >= 12 && span > 1.2); } // enough frames for the next decision? n frames took span seconds
  // m: middle frame time of those frames in seconds, js: how much of it the page itself worked, dyn: resolution now
  tick(m, js, dyn) {
    const o = { dyn, step: false }; if (this.rest > 0) this.rest--; if (this.hold > 0) this.hold--;
    if (this.test) { this.test = false; if (m < this.mf * 1.08) this.sharp = max(m, this.mf); else { o.dyn = FLOOR; this.rest = this.nap = min(600, max(20, this.nap) * 3); } return o; }
    if (this.sharp) { if (m > 1 / 58 && m < this.sharp * 1.15) return this.heavy(o, m, abs(m * 30 - 1) < 0.06 && js < 0.5 * m); this.sharp = 0; this.rest = 8; }
    if (m <= 1 / 52) { this.was = this.slow = 0; if (m < 1 / 58 && dyn < 1 && !this.hold && ++this.up > 4) { this.up = 0; this.was = dyn; o.dyn = min(1, dyn * 1.07); } return o; }
    this.up = 0; if (this.was) { o.dyn = this.was; this.was = 0; this.hold = this.back = min(320, max(20, this.back) * 2); return o; } // the last raise was too much: go back and stay there for a while
    if (dyn > FLOOR + 0.001) { o.dyn = max(FLOOR, dyn * (m > 1 / 15 ? 0.6 : m > 1 / 35 ? 0.8 : 0.9)); return o; }
    if (!this.rest) { this.mf = m; this.test = true; o.dyn = 1; return o; }
    return this.heavy(o, m, false);
  }
  heavy(o, m, capped) { if (m > 1 / 32 && !capped) { if (++this.slow >= 3) { this.slow = 0; o.step = true; } } else this.slow = 0; return o; }
}
