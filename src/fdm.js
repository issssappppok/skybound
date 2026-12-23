// SKYBOUND flight dynamics: 6-DOF rigid body, blade-element surfaces, blade-element propellers.
// Body frame: +x right, +y up, +z aft (nose is -z). World: +x east, +y up, +z south.
export const G0 = 9.80665, RHO0 = 1.225, P0 = 101325, T0 = 288.15, A0 = 340.294;
export const KT = 0.514444, FT = 0.3048, D2R = Math.PI / 180, R2D = 180 / Math.PI;
const { sin, cos, atan2, sqrt, abs, min, max, PI, exp, tanh, hypot } = Math;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function isa(h, dT = 0, out = {}) {
  let T, p;
  if (h < 11000) { T = T0 - 0.0065 * h; p = P0 * Math.pow(T / T0, 5.25588); }
  else { T = 216.65; p = 22632.1 * exp(-(h - 11000) / 6341.62); }
  T += dT; out.T = T; out.p = p; out.rho = p / (287.053 * T); out.a = sqrt(1.4 * 287.053 * T); return out;
}
export const casFrom = (p, M) => { const qc = p * (Math.pow(1 + 0.2 * M * M, 3.5) - 1); return A0 * sqrt(5 * (Math.pow(qc / P0 + 1, 2 / 7) - 1)); };
export const tasFromCas = (cas, h) => { const s = isa(h), qc = P0 * (Math.pow(1 + 0.2 * (cas / A0) ** 2, 3.5) - 1); return s.a * sqrt(5 * (Math.pow(qc / s.p + 1, 2 / 7) - 1)); };

export const qFromEuler = (hdg, pitch, roll) => { // radians; hdg clockwise from north
  const y = -hdg / 2, x = pitch / 2, z = -roll / 2, cy = cos(y), sy = sin(y), cx = cos(x), sx = sin(x), cz = cos(z), sz = sin(z);
  return [cy * sx * cz + sy * cx * sz, sy * cx * cz - cy * sx * sz, cy * cx * sz - sy * sx * cz, cy * cx * cz + sy * sx * sz];
};
export const qRot = (q, v, o = [0, 0, 0]) => { const [x, y, z, w] = q, a = v[0], b = v[1], c = v[2]; const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); o[0] = a + w * tx + y * tz - z * ty; o[1] = b + w * ty + z * tx - x * tz; o[2] = c + w * tz + x * ty - y * tx; return o; };
export const qInv = (q, v, o = [0, 0, 0]) => { const x = -q[0], y = -q[1], z = -q[2], w = q[3], a = v[0], b = v[1], c = v[2]; const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); o[0] = a + w * tx + y * tz - z * ty; o[1] = b + w * ty + z * tx - x * tz; o[2] = c + w * tz + x * ty - y * tx; return o; };
export const eulerFromQ = (q, o = {}) => { const f = qRot(q, [0, 0, -1]), r = qRot(q, [1, 0, 0]), u = qRot(q, [0, 1, 0]); o.pitch = Math.asin(clamp(f[1], -1, 1)); o.hdg = (atan2(f[0], -f[2]) + 2 * PI) % (2 * PI); o.roll = atan2(-r[1], u[1]); return o; };
const norm = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---- Geometry: lifting surface -> strips -------------------------------------------------
function strips(els, s) {
  // s:{grp,root:[x,y,z] (quarter chord), semi, cr, ct, sweep, dihedral, inc, twist, n, foil, AR, e, ail:[a,b], flap:[a,b], slat, spoiler:[a,b], elev, rud, vertical}
  const sides = s.vertical ? [0] : [1, -1], N = s.n || 5;
  for (const sd of sides) for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, c = lerp(s.cr, s.ct, t), Lm = (s.sweep || 0) * D2R, dh = (s.dihedral || 0) * D2R;
    const sp = s.vertical ? [0, cos(Lm), sin(Lm)] : [sd * cos(Lm) * cos(dh), sin(dh), sin(Lm)];
    const along = s.semi * t / cos(Lm);
    const p = [s.root[0] * (sd || 1) + sp[0] * along, s.root[1] + sp[1] * along, s.root[2] + sp[2] * along];
    const k = dot([0, 0, -1], sp); let f = norm([-k * sp[0], -k * sp[1], -1 - k * sp[2]]);
    let n = norm(sd < 0 ? cross(f, sp) : cross(sp, f));
    const inc = ((s.inc || 0) + (s.twist || 0) * t + (sd > 0 ? (s.rig || 0) : 0)) * D2R, ci = cos(inc), si = sin(inc);
    const f2 = [f[0] * ci + n[0] * si, f[1] * ci + n[1] * si, f[2] * ci + n[2] * si], n2 = [n[0] * ci - f[0] * si, n[1] * ci - f[1] * si, n[2] * ci - f[2] * si];
    const inR = r => r ? clamp((min((i + 1) / N, r[1]) - max(i / N, r[0])) * N, 0, 1) : 0;
    els.push({ grp: s.grp + (sd > 0 ? 'R' : sd < 0 ? 'L' : ''), kind: s.kind, side: sd, p, f: f2, n: n2, c, S: s.semi / N * c, foil: s.foil, AR: s.AR, e: s.e || 0.85,
      ail: inR(s.ail), flap: inR(s.flap), spo: inR(s.spoiler), elev: s.elev || 0, rud: s.rud ? inR(s.rudR || [0, 1]) * s.rud : 0, tail: s.kind !== 'wing', t, sep: 0, cl: 0, al: 0, wash: [] });
  }
}

const dot6 = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const solve = A => { const n = A.length; for (let i = 0; i < n; i++) { let p = i; for (let k = i; k < n; k++) if (abs(A[k][i]) > abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; if (abs(A[i][i]) < 1e-12) A[i][i] = 1e-12; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let l = i; l <= n; l++) A[k][l] -= f * A[i][l]; } } return A.map((r, i) => r[n] / r[i]); };

export class FDM {
  constructor(def) {
    this.def = def; this.els = [];
    for (const s of def.surfaces) strips(this.els, s);
    this.pos = [0, 100, 0]; this.vel = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0];
    this.ctl = { elev: 0, ail: 0, rud: 0, thr: [], mix: 1, prop: 1, flap: 0, spoiler: 0, brakeL: 0, brakeR: 0, park: 0, gear: 1, trim: 0, trimRud: 0, trimAil: 0, hook: 0, rev: 0, steer: 0 };
    this.act = { elev: 0, ail: 0, rud: 0, flap: 0, spoiler: 0, gear: 1, hook: 0 };
    this.eng = def.engines.map((e, i) => { this.ctl.thr[i] = 0; return this.mkEngine(e, i); });
    this.tanks = def.tanks.map(t => ({ ...t, qty: t.cap * (def.fuel0 ?? 0.75) }));
    this.payload = def.payload || 0; this.payP = def.payloadPos || [0, 0, 0];
    this.gear = def.gear.map(g => ({ ...g, x: 0, vx: 0, N: 0, spin: 0, blown: false, broken: false, heat: 0, skid: 0, on: false, ang: 0 }));
    this.contacts = def.contacts.map(c => ({ ...c, on: false }));
    this.broken = new Set(); this.damage = 0; this.crashed = null; this.ice = 0; this.pitotIce = false; this.hydOK = true; this.elecOK = true;
    this.cg = [0, 0, 0]; this.m = def.mass; this.I = null; this.dw = 0; this.g = 1; this.events = []; this.t = 0; this.force = null; this.clw = 0; this.gust = [0, 0, 0];
    this.out = { alpha: 0, beta: 0, ias: 0, tas: 0, mach: 0, nz: 1, nx: 0, ny: 0, buffet: 0, vs: 0, agl: 100, stallM: 1, hdg: 0, pitch: 0, roll: 0, gs: 0, trk: 0, onGround: false, clw: 0 };
    this.F = [0, 0, 0]; this.M = [0, 0, 0]; this._a = {}; this._W = [0, 0, 0]; this._gnd = {}; this._e = {}; this.fbw = { gi: 0, bank: 0, thr: 0, floor: false, nzc: 1, on: true };
    for (const e of this.els) this.eng.forEach((en, j) => {
      if (en.d.type !== 'piston') return; const dx = e.p[0] - en.d.p[0], dy = e.p[1] - en.d.p[1], dz = e.p[2] - en.d.p[2]; if (dz < -0.2) return;
      const r = hypot(dx, dy), R = en.d.R; const hw = e.side ? this.def.surfaces.find(s => e.grp.startsWith(s.grp)).semi / 10 : 0.3;
      const k = clamp((R * 0.92 + hw - r) / (2 * hw), 0, 1); if (k <= 0) return;
      e.wash.push({ j, k, ax: 1 + dz / hypot(dz, R), tx: r > 0.01 ? dy / r : 0, ty: r > 0.01 ? -dx / r : 0, sw: min(1, r / (0.35 * R)) * (e.kind === 'wing' ? 0.7 : 0.55) });
    });
    this.massProps();
  }
  mkEngine(d, i) {
    if (d.type === 'piston') return { d, i, rpm: 0, om: 0, map: 29.9, on: false, mag: 3, starter: false, fuel: true, beta: d.beta0 || 0, vi: 0, sw: 0, T: 0, Q: 0, ff: 0, egt: 15, cht: 15, oilT: 15, oilP: 0, power: 0, fail: 0, broken: false, F: [0, 0, 0], M: [0, 0, 0], ang: 0 };
    return { d, i, n1: 0, n2: 0, ab: 0, on: false, starter: false, fuel: true, ign: true, T: 0, ff: 0, egt: 15, oilP: 0, oilT: 15, fail: 0, broken: false, rev: 0, ang: 0, rpm: 0 };
  }
  get fuelMass() { let s = 0; for (const t of this.tanks) s += t.qty; return s; }
  massProps() {
    const d = this.def; let m = d.mass, x = 0, y = 0, z = 0; const add = (q, p) => { m += q; x += q * p[0]; y += q * p[1]; z += q * p[2]; };
    for (const t of this.tanks) add(t.qty, t.p); add(this.payload, this.payP); if (this.ice > 0) add(this.ice * d.mass * 0.08, [0, 0.2, -0.1]);
    x /= m; y /= m; z /= m; const old = this.cg, nc = [x, y, z];
    if (this.I) { const dp = qRot(this.q, [x - old[0], y - old[1], z - old[2]]); this.pos[0] += dp[0]; this.pos[1] += dp[1]; this.pos[2] += dp[2]; }
    this.cg = nc; this.m = m;
    let [ix, iy, iz, iyz] = d.inertia, ixy = 0, ixz = 0; const pa = (q, p) => { const a = p[0] - x, b = p[1] - y, c = p[2] - z; ix += q * (b * b + c * c); iy += q * (a * a + c * c); iz += q * (a * a + b * b); ixy -= q * a * b; ixz -= q * a * c; iyz -= q * b * c; };
    pa(d.mass, [0, 0, 0]); for (const t of this.tanks) pa(t.qty, t.p); pa(this.payload, this.payP);
    if (this.broken.has('wingL')) { iz *= 0.65; } if (this.broken.has('wingR')) { iz *= 0.65; }
    this.I = [ix, iy, iz, ixy, ixz, iyz];
    const A = iy * iz - iyz * iyz, B = ixz * iyz - ixy * iz, C = ixy * iyz - ixz * iy, D = ix * A + ixy * B + ixz * C;
    this.Ii = [A / D, (ix * iz - ixz * ixz) / D, (ix * iy - ixy * ixy) / D, B / D, C / D, (ixy * ixz - ix * iyz) / D];
  }
  ev(type, data) { this.events.push({ type, t: this.t, ...data }); }
  add(fx, fy, fz, x, y, z) { const F = this.F, M = this.M; x -= this.cg[0]; y -= this.cg[1]; z -= this.cg[2]; F[0] += fx; F[1] += fy; F[2] += fz; M[0] += y * fz - z * fy; M[1] += z * fx - x * fz; M[2] += x * fy - y * fx; }

  // ---- strip aerodynamics (settle=true puts lagged states at equilibrium, used by trim) ----
  aero(dt, V, wx, wy, wz, at, M, h, settle) {
    const { def, act, els } = this, rho = at.rho, cg = this.cg; let clS = 0, S = 0, buf = 0, smin = 1, V2t = V[0] * V[0] + V[1] * V[1] + V[2] * V[2];
    const b = def.b, gx = 16 * max(h + (def.wingH || 0), 0.15) / b, phi = gx * gx / (1 + gx * gx);
    const mc = def.sweepCos || 1, Me = M * mc, slope = Me < 0.88 ? 1 / sqrt(1 - Me * Me * 0.85) : lerp(1.72, min(1.6, 0.85 / sqrt(max(Me * Me - 1, 0.12))), smooth(0.88, 1.15, Me)), acS = 0.2 * smooth(0.9, 1.15, M);
    const fl = act.flap, flL = Math.pow(fl, 0.75), flD = Math.pow(fl, 1.6), F = def.flaps || {}, iceA = this.ice * 5 * D2R;
    const lef = def.lef ? smooth(4, 20, this.out.alpha * R2D) * (1 - smooth(0.8, 1.0, M)) : 0;
    const aTot = abs(this.out.alpha), blank = 1 - (def.blank ?? 0.55) * smooth(0.42, 1.0, aTot);
    const dwt = def.dwK * phi * this.clw; this.dw = settle ? dwt : this.dw + (dwt - this.dw) * min(1, dt * max(5, sqrt(V2t)) / def.tailArm);
    for (let i = 0; i < els.length; i++) {
      const e = els[i]; if (this.broken.size && this.isBroken(e)) { e.cl = 0; continue; }
      const p = e.p, rx = p[0] - cg[0], ry = p[1] - cg[1], rz = p[2] - cg[2];
      let vx = V[0] + wy * rz - wz * ry, vy = V[1] + wz * rx - wx * rz, vz = V[2] + wx * ry - wy * rx;
      for (const w of e.wash) { const en = this.eng[w.j]; vz -= en.vi * w.ax * w.k; const s = en.sw * w.k * w.sw * en.d.dir; vx -= w.tx * s; vy -= w.ty * s; }
      if (e.kind === 'htail') vy += this.dw * sqrt(vz * vz + vy * vy) * (this.broken.has('wing') ? 0 : 1);
      const f = e.f, n = e.n, u = vx * f[0] + vy * f[1] + vz * f[2], w = vx * n[0] + vy * n[1] + vz * n[2], V2 = u * u + w * w; if (V2 < 0.01) { e.cl = 0; continue; }
      const Vl = sqrt(V2), al = atan2(-w, u), fo = e.foil;
      const ar = e.tail ? e.AR : e.AR / max(phi, 0.2), a = fo.a / (1 + fo.a / (PI * e.e * ar)) * slope;
      let dc = 0; // control deflection (rad, + trailing edge toward -n)
      if (e.ail) { let d = -e.side * act.ail; dc += e.ail * d * def.ailMax * D2R * (d > 0 ? def.ailDiff ?? 0.75 : 1); }
      if (e.elev) { dc -= e.elev * act.elev * def.elevMax * D2R; if (def.taileron) dc += -e.side * act.ail * def.taileron * D2R; }
      if (e.rud) dc += e.rud * act.rud * def.rudMax * D2R;
      const tau = e.elev === 1 && def.stabilator ? 1 : (def.tau || 0.5), eff = 1 - 0.55 * e.sep, dA = -tau * dc * eff;
      const a0 = fo.a0 * D2R - e.flap * flL * (F.a0 || 0) * D2R, as = (fo.as + (e.flap * flL * (F.as || 0)) + (e.tail ? 0 : lef * (def.lef || 0)) + (def.slats && !e.tail ? def.slats * min(1, fl * 3) : 0)) * D2R - iceA * (e.tail ? 0.3 : 1);
      const asm = as + dA * 0.35, wd = fo.w * D2R;
      const st = max(1 / (1 + exp(-(al - asm) / wd)), 1 / (1 + exp((al + fo.an * D2R - dA * 0.35) / wd)));
      const tauS = clamp(4 * e.c / Vl, 0.02, 0.35); e.sep = settle ? st : e.sep + (st - e.sep) * min(1, dt / tauS);
      const s = e.sep, sa = sin(al), ca = cos(al);
      const x = al - a0 - dA, clA = a * clamp(x, -0.6, 0.6), clS_ = 1.08 * 2 * sa * ca - 0.25 * dA * abs(ca);
      let cl = (1 - s) * clA + s * clS_; const spo = e.spo * act.spoiler; if (spo) cl -= spo * (0.55 * abs(cl) + 0.12) * Math.sign(cl || 1);
      let cd = fo.cd0 * (1 + this.ice * 2.5) + (1 - s) * (fo.k || 0.006) * cl * cl + s * 1.85 * sa * sa + (1 - s) * cl * cl / (PI * e.e * ar) + 0.35 * dc * dc * (e.elev && def.stabilator ? 0.2 : 1) * (1 - s) + e.flap * flD * (F.cd || 0) + spo * 0.09;
      let cm = (1 - s) * (fo.cm0 - e.flap * flL * (F.cm || 0) - (def.stabilator && e.elev ? 0 : dc * 0.35)) - s * (cl * ca + cd * sa) * abs(al) / PI * 0.5 - (e.tail ? 0 : acS * cl);
      let qS = 0.5 * rho * V2 * e.S; if (e.kind === 'fin') qS *= blank; if (e.kind === 'htail') qS *= lerp(1, blank, 0.6);
      const L = qS * cl / Vl, D = qS * cd / Vl; e.cl = cl; e.al = al;
      const fu = -L * w - D * u, fn = L * u - D * w, fx = f[0] * fu + n[0] * fn, fy = f[1] * fu + n[1] * fn, fz = f[2] * fu + n[2] * fn;
      this.add(fx, fy, fz, p[0], p[1], p[2]);
      const mm = qS * e.c * cm, sx = f[1] * n[2] - f[2] * n[1], sy = f[2] * n[0] - f[0] * n[2], sz = f[0] * n[1] - f[1] * n[0]; // f x n = right axis (nose-up +)
      this.M[0] += sx * mm; this.M[1] += sy * mm; this.M[2] += sz * mm;
      if (e.kind === 'wing') { clS += cl * e.S * (1 - s * 0.6); S += e.S; buf += s * e.S * min(1, V2 / 900); const mr = (as - al) / as; if (mr < smin) smin = mr; }
    }
    this.clw = S ? clS / S : 0; this.out.buffet = S ? buf / S : 0; this.out.stallM = smin; this.out.clw = this.clw;
    // fuselage: axial + crossflow drag at stations, slender-body (Munk) moments
    const B = def.body, sp = sqrt(V2t); let ca = B.cd * B.S; const gearD = def.gearDrag * act.gear * (this.gearLost ? 0.5 : 1);
    const Mdd = def.mdd || 0.78; let wv = 0; if (M > Mdd) { const x = (M - Mdd); wv = def.cdw * (M < 1.08 ? smooth(Mdd, 1.1, M) : 1 / Math.pow(1 + (M - 1.08), 0.8)); }
    const q = 0.5 * rho * sp; this.add(0, 0, -q * V[2] * (ca + gearD + wv * def.S + (this.act.hook * 0.05) + this.ice * 0.02 * def.S), 0, B.y || 0, 0);
    if (gearD && act.gear > 0.05) this.add(0, 0, -q * V[2] * gearD * 0, 0, 0, 0);
    for (const en of this.eng) if (en.d.type === 'piston' && en.vi > 0) { const vs = en.vi * 1.6, us = Math.max(-V[2], 0); this.add(0, 0, 0.5 * rho * ((us + vs) * (us + vs) - us * us) * B.cd * 0.75, 0, 0, 0); } // slipstream scrubbing drag
    for (const [z, As, At] of B.st) { const x = -wy * 0 + V[0] + wy * z, y = V[1] - wx * z, vv = sqrt(x * x + y * y + V[2] * V[2] * 0.06); this.add(-0.5 * rho * vv * x * As * 1.0, -0.5 * rho * vv * y * At * 1.0, 0, 0, 0, z); }
    const u = -V[2], k = rho * B.vol * 0.9; this.M[0] += -k * u * V[1]; this.M[1] += k * u * V[0];
  }
  isBroken(e) { const b = this.broken; return b.has(e.grp) || (e.grp === 'wingL' || e.grp === 'wingR' ? b.has(e.grp + (e.t > 0.6 ? 'tip' : 'x')) : false) || (e.grp.startsWith('low') && b.has('wing' + e.grp.slice(-1))) || (e.kind === 'htail' && b.has('tail')) || (e.kind === 'fin' && (b.has('fin') || b.has('tail'))); }

  prop(en, dt, V, wx, wy, wz, at, settle) {
    const d = en.d, R = d.R, p = d.p, rx = p[0] - this.cg[0], ry = p[1] - this.cg[1], rz = p[2] - this.cg[2], rho = at.rho, A = PI * R * R;
    const hx = V[0] + wy * rz - wz * ry, hy = V[1] + wz * rx - wx * rz, hz = V[2] + wx * ry - wy * rx, Va0 = -hz;
    const F = en.F, M = en.M; F[0] = F[1] = F[2] = M[0] = M[1] = M[2] = 0; let T = 0, Q = 0; const om = en.om, dir = d.dir, NA = 8, NR = 3, a = 5.6;
    if (en.broken || (om < 0.3 && Va0 < 3)) { en.vi *= 0.9; en.sw *= 0.9; en.T = en.Q = 0; return 0; }
    const blades = d.blades / NA, dr = R * 0.8 / NR, tipM = min(1, hypot(om * R, Va0) / at.a);
    for (let j = 0; j < NA; j++) {
      const ps = j * 2 * PI / NA + 0.2, sx = sin(ps), cy = cos(ps), tx = cy * dir, ty = -sx * dir;
      for (let i = 0; i < NR; i++) {
        const r = R * 0.2 + (i + 0.5) * dr, Va = Va0 + en.vi - wx * r * cy + wy * r * sx, Vt = om * r + hx * tx + hy * ty;
        const W2 = Va * Va + Vt * Vt, W = sqrt(W2) || 1, cp = Vt / W, sph = Va / W;
        const beta = d.cs ? en.beta + atan2(d.pitch, 2 * PI * r) - atan2(d.pitch, 2 * PI * 0.75 * R) : atan2(d.pitch, 2 * PI * r) + (d.bAdd || 0);
        const al = beta - atan2(Va, Vt), st = 1 / (1 + exp(-(abs(al) - 0.24) / 0.03));
        const cl = (1 - st) * a * al / (1 + 0.12) + st * 1.1 * sin(2 * al) , cd = 0.014 + 0.02 * al * al + st * 1.7 * sin(al) ** 2 + 0.25 * max(0, tipM * r / R - 0.82) ** 1.5;
        const tl = i === NR - 1 ? 0.82 : 1, q = 0.5 * rho * W2 * d.chord * (1 - 0.35 * r / R) * dr * blades * tl, ft = q * (cl * cp - cd * sph), fq = q * (cl * sph + cd * cp);
        T += ft; Q += fq * r; const fx = -tx * fq, fy = -ty * fq, fz = -ft, X = sx * r, Y = cy * r;
        F[0] += fx; F[1] += fy; F[2] += fz; M[0] += Y * fz; M[1] += -X * fz; M[2] += X * fy - Y * fx;
      }
    }
    const vt = T >= 0 ? -Va0 / 2 + sqrt(Va0 * Va0 / 4 + T / (2 * rho * A)) : -min(Va0 * 0.25, sqrt(-T / (2 * rho * A)) * 0.5), kk = settle ? 0.35 : min(1, dt * 14);
    en.vi += (max(vt, -max(Va0, 0) * 0.3) - en.vi) * kk; const swt = clamp(Q / (rho * A * max(Va0 + en.vi, 6) * 0.62 * R), -25, 25); en.sw += (swt - en.sw) * kk;
    en.T = T; en.Q = Q; return Q;
  }
  pistonTorque(en, thr, at) {
    const d = en.d, c = this.ctl, pr = at.p / 3386.39, n = en.om * 60 / (2 * PI) / d.rpmMax; en.rpm = en.om * 60 / (2 * PI);
    const thE = Math.pow(thr, 0.8), mr = lerp(d.idleMap || 0.33, 0.97, thE); en.map = en.on || n > 0.1 ? pr * lerp(1, mr, clamp(n * 4, 0, 1)) * (1 - 0.03 * n) : pr;
    const phi = c.mix * 1.28 * sqrt(RHO0 / at.rho), feed = en.fuel && en.hasFuel !== false && en.mag > 0 && en.fail < 1 && c.mix > 0.05;
    let fm = phi < 1.08 ? 1 - 2.6 * (1.08 - phi) ** 2 : 1 - 0.75 * (phi - 1.08) ** 2; if (phi < 0.55 || phi > 2.3) fm = 0; fm = max(0, fm) * (en.mag === 3 ? 1 : 0.955); en.phi = phi;
    const vol = 1 - 0.22 * (n - 0.8) ** 2 - 2.2 * max(0, n - 1) ** 1.5, Qr = d.power / (d.rpmMax * PI / 30);
    if (!en.on && feed && n > 0.055 && fm > 0.2) { en.on = true; this.ev('engStart', { i: en.i }); }
    if (en.on && (!feed || fm < 0.08 || n < 0.05)) { en.on = false; this.ev('engStop', { i: en.i }); }
    const Qi = en.on ? Qr * 1.17 * max(0, (en.map - 6.5) / 22.6) * vol * fm * (1 - en.fail * 0.6) * (1 - this.ice * 0.1) : 0;
    const Qf = Qr * (0.07 + 0.10 * n) * min(1, en.om * 0.5), Qs = en.starter && this.elecOK && n < 0.13 ? Qr * 0.55 : 0; en.power = Qi * en.om; en.fmix = fm;
    en.ff = en.on ? (0.0000000895 * d.power / 134000 * 134000 * (0.12 + 0.88 * max(0, (en.map - 6.5) / 22.6) * n) * clamp(phi, 0.5, 1.9) * 0.88) : 0; // kg/s
    return Qi - Qf + Qs;
  }
  stepEngine(en, dt, V, wx, wy, wz, at, M, settle) {
    const d = en.d, thr = clamp(this.ctl.thr[en.i] || 0, 0, 1);
    if (d.type === 'piston') {
      const J = d.inertia, Qe = this.pistonTorque(en, thr, at), Qp = this.prop(en, dt, V, wx, wy, wz, at, settle);
      if (!settle) {
        en.om = max(0, en.om + (Qe - Qp) / J * dt); if (en.seized) en.om *= 0.9; en.ang += en.om * dt;
        if (d.cs) { const tgt = lerp(d.rpmMin, d.rpmMax, this.ctl.prop) * PI / 30; en.beta = clamp(en.beta + clamp((en.om - tgt) * 0.05, -0.35, 0.35) * dt, d.bMin, d.bMax); }
        const load = en.on ? en.power / d.power : 0, tC = at.T - 273.15, lean = clamp(1.1 - abs(en.phi - 1.0) * 1.1, 0.4, 1.1);
        en.egt += ((en.on ? 560 + 260 * load * lean + 60 * lean : tC) - en.egt) * dt / 3; en.cht += ((en.on ? tC + 90 + 150 * load * (0.8 + 0.2 * lean) * (1.15 - min(0.3, V[2] * V[2] / 9000)) : tC) - en.cht) * dt / 90;
        en.oilT += ((en.on ? tC + 45 + 40 * load : tC) - en.oilT) * dt / 120; const op = en.on ? 30 + 55 * min(1, en.rpm / 1500) : en.om > 5 ? 15 : 0; en.oilP += ((en.fail === 0.5 ? 5 : op) - en.oilP) * dt / 1.2;
      }
      if (!en.broken) { this.add(en.F[0], en.F[1], en.F[2], d.p[0], d.p[1], d.p[2]); this.M[0] += en.M[0]; this.M[1] += en.M[1]; this.M[2] += en.M[2] ;
        const H = -J * en.om * d.dir; this.M[0] -= wy * H; this.M[1] += wx * H; }// gyroscopic: -w x (H z)
      return;
    }
    // --- turbofan ---
    const feed = en.fuel && en.hasFuel !== false && en.fail < 1, tC = at.T - 273.15; let ab = d.ab ? smooth(0.86, 0.9, thr) * clamp(0.35 + (thr - 0.88) / 0.12 * 0.65, 0, 1) : 0; const mil = d.ab ? min(1, thr / 0.85) : thr;
    let tgt; if (en.on) tgt = d.idle2 + (100 - d.idle2) * Math.pow(mil, 0.75); else { const wm = min(18, M * 30); tgt = en.starter ? 25 : wm; }
    if (settle && en.on) { en.n2 = tgt; } else { const r = en.on ? (en.n2 < d.idle2 ? 3.2 : lerp(d.spool * 0.3, d.spool, smooth(d.idle2, 90, en.n2))) : 4; en.n2 += clamp((tgt - en.n2) * 1.6, -r * 1.3, r) * dt; }
    if (!en.on && feed && en.ign && en.n2 > 18) { en.on = true; this.ev('engStart', { i: en.i }); } if (en.on && !feed) { en.on = false; this.ev('engStop', { i: en.i }); }
    const n2n = clamp((en.n2 - d.idle2) / (100 - d.idle2), 0, 1), n1t = en.on ? (en.n2 < d.idle2 ? d.idle1 * en.n2 / d.idle2 : d.idle1 + (100 - d.idle1) * Math.pow(n2n, 0.9)) : min(25, en.n2 * 0.8); en.n1 = settle ? n1t : en.n1 + (n1t - en.n1) * min(1, dt * 2.2);
    const sg = at.rho / RHO0, lap = d.bpr > 2 ? Math.pow(sg, 0.72) * (1 - 0.62 * M + 0.28 * M * M) : Math.pow(sg, 0.78) * (1 - 0.18 * M + 0.16 * M * M), lapA = Math.pow(sg, 0.72) * (1 + 0.28 * M * M - 0.05 * M * M * M);
    const k = Math.pow(en.n1 / 100, 2.4) * (1 - en.fail * 0.7); en.ab = settle ? ab : en.ab + ((en.on && en.n2 > 92 ? ab : 0) - en.ab) * min(1, dt * 3);
    let T = en.on || en.n1 > 5 ? d.thrust * lap * k * (en.on ? 1 : 0) : 0; T += en.ab * (d.ab || 0) * lapA; if (!en.on) T = -0.5 * at.rho * V[2] * V[2] * 0.12 * Math.sign(-V[2]);
    en.rev += ((this.ctl.rev && d.rev ? 1 : 0) - en.rev) * min(1, dt * 1.5); if (d.rev) T *= lerp(1, -0.42, en.rev);
    en.T = T; en.ff = en.on ? max(d.thrust * 0.0000008 + abs(d.thrust * lap * k) * d.sfc, 0) + en.ab * (d.ab || 0) * lapA * 5.2e-5 : 0;
    en.egt += ((en.on ? 380 + 420 * n2n + (en.n2 < d.idle2 ? 200 * (1 - en.n2 / d.idle2) : 0) + en.fail * 200 : tC) - en.egt) * min(1, dt / 1.5); en.oilP += ((en.n2 > 15 ? 20 + en.n2 * 0.5 : 0) - en.oilP) * dt; en.oilT += ((en.on ? 85 : tC) - en.oilT) * dt / 60; en.ang += en.n1 * dt * 1.2; en.rpm = en.n1;
    if (!en.broken) this.add(0, 0, -T, d.p[0], d.p[1], d.p[2]);
  }
  burn(dt) { // each engine draws from its selected tanks
    for (const en of this.eng) { const need = en.ff * dt; let src = this.tanks.filter(t => t.qty > 0 && !t.closed && (!t.eng || t.eng.includes(en.i) || this.xfeed)); en.hasFuel = src.length > 0 && en.pump !== false; if (need > 0 && src.length) for (const t of src) t.qty = max(0, t.qty - need / src.length); }
    for (const t of this.tanks) if (t.leak) t.qty = max(0, t.qty - t.leak * dt);
  }

  // ---- control laws and actuators -----------------------------------------------------------
  controls(dt) {
    const { ctl: c, act: a, def: d, out: o } = this; let el = clamp(c.elev, -1, 1), ai = clamp(c.ail, -1, 1), ru = clamp(c.rud, -1, 1); const hyd = d.hyd ? (this.hydOK ? 1 : 0.18) : 1;
    if (d.fbw && this.fbw.on && this.elecOK && !o.onGround && o.ias > 25) { [el, ai, ru] = this.flyByWire(dt, el, ai, ru); } else { this.fbw.gi = a.elev; this.fbw.bank = o.roll; this.fbw.floor = false; el += c.trim * d.trimPow; }
    const q = 0.5 * RHO0 * o.ias * o.ias, lim = d.hyd ? 1 : min(1, (d.qMan || 4500) / max(q, 1)); // pilot strength limits deflection on manual controls
    if (!d.hyd) { const le = min(1, max(lim * 1.7, abs(c.trim * d.trimPow))); el = clamp(el, -le, le); ai = clamp(ai, -lim, lim); ru = clamp(ru, -lim, lim); }
    const mv = (x, t, r) => x + clamp(t - x, -r * dt, r * dt), R = (d.actRate || 5) * hyd; if (!this.jam) this.jam = {};
    if (!this.jam.elev) a.elev = mv(a.elev, clamp(el, -1, 1), R); if (!this.jam.ail) a.ail = mv(a.ail, clamp(ai + c.trimAil * 0.2, -1, 1), R); if (!this.jam.rud) a.rud = mv(a.rud, clamp(ru + c.trimRud * 0.35, -1, 1), R);
    const pw = d.hyd ? this.hydOK : this.elecOK || d.manualFlap; if (pw && !this.jam.flap) a.flap = mv(a.flap, c.flap, (d.flapRate || 0.12)); a.spoiler = mv(a.spoiler, c.spoiler * (d.hyd ? hyd : 1), 1.5);
    if (d.retract) { const was = a.gear; if ((this.hydOK || c.gear > a.gear) && !this.jam.gear) a.gear = mv(a.gear, c.gear, this.hydOK ? 0.16 : 0.07); if (was !== a.gear && (a.gear === 1 || a.gear === 0)) this.ev(a.gear ? 'gearDown' : 'gearUp'); } else a.gear = 1;
    a.hook = mv(a.hook, c.hook, 0.7);
  }
  flyByWire(dt, el, ai, ru) {
    const d = this.def, f = d.fbw, o = this.out, L = this.fbw, w = this.w, q = max(0.5 * RHO0 * o.ias * o.ias, 400), al = o.alpha * R2D;
    const fl = this.act.flap, aMax = f.aMax + fl * (f.aFlap || 0), aProt = aMax - f.aBand, bnk = o.roll;
    // pitch: load-factor demand with alpha, attitude and overspeed protection
    const cphi = max(cos(bnk), 0.5), base = f.hold ? clamp(cos(o.pitch) / (abs(bnk) < 1.2 ? cphi : 1), 0.5, f.hold) : 1, gmax = fl > 0.05 ? min(f.gMax, 2.6) : f.gMax;
    let nz = el >= 0 ? base + el * (gmax - base) : base + el * (base - f.gMin);
    if (f.pitchMax) { const pd = o.pitch * R2D; if (pd > f.pitchMax - 5) nz = min(nz, 1 - (pd - f.pitchMax) * 0.12); if (pd < -15 + 5) nz = max(nz, 1 + (-15 - pd) * 0.06 + 0.1 * 0); }
    if (al > aProt) nz = min(nz, o.nz + (lerp(aProt, aMax, max(el, 0)) - al) * 0.12 - w[0] * 0.6); L.nzf = L.nzf === undefined ? nz : L.nzf + (nz - L.nzf) * min(1, dt * 4.5); if (!f.floor) nz = L.nzf; if (f.vmo && o.ias > f.vmo) nz = max(nz, 1 + (o.ias - f.vmo) * 0.02);
    L.nzc = nz; L.floor = f.floor && al > aMax - 1.5; const V = max(o.tas, 40), pc = (nz - cphi * 1) * G0 / V + (f.hold ? 0 : 0), kq = f.kq * f.q0 / q * 1, ki = f.ki * f.q0 / q;
    const pr = clamp((nz - 1) * G0 / V + (abs(bnk) < 1.3 ? (1 - cphi) * G0 / V : 0), -0.5, 0.6), err = pr - w[0], en = nz - o.nz; L.gi = clamp(L.gi + (en * ki * (f.kin ?? 0.6) + err * ki * 3) * dt, -1, 1);
    let e = L.gi + err * kq + en * f.kn * f.q0 / q; if (al > aMax) e -= (al - aMax) * 0.05;
    // roll: rate demand, bank hold / limits
    const rate = -w[2]; let rc = ai * f.roll * D2R * clamp(q / f.q0, 0.35, 1); if (f.bank) { const lim = f.bank * D2R, soft = 33 * D2R; if (abs(ai) < 0.03) { if (abs(bnk) > soft) rc = -(bnk - Math.sign(bnk) * soft) * 1.2; else { if (abs(rate) > 0.03 && L.wasAi) L.bank = bnk; else { L.wasAi = false; rc = clamp((L.bank - bnk) * 1.2, -0.12, 0.12); } } } else { L.bank = bnk; L.wasAi = true; if (bnk * ai > 0 && abs(bnk) > lim - 0.35) rc *= clamp((lim - abs(bnk)) / 0.35, -0.5, 1); } }
    const ra = (rc - rate) * f.kp * clamp(f.q0 / q, 0.15, 3); L.ri = clamp((L.ri || 0) + ra * dt * 0.8, -0.3, 0.3); const a = ra + L.ri;
    // yaw: damper + turn coordination
    const yr = -w[1], coord = abs(bnk) < 1.2 ? G0 * sin(bnk) / V : 0, r = ru + clamp((coord - yr) * f.ky, -0.6, 0.6) + clamp(o.beta * f.kb, -0.6, 0.6);
    return [clamp(e, -1, 1), clamp(a, -1, 1), clamp(r, -1, 1)];
  }

  wheels(dt, env, Rm) {
    const { cg, def } = this, w = this.w; let any = false, gd = this.act.gear; const brk = this.ctl.park ? 1 : 0;
    for (const g of this.gear) {
      g.on = false; if (g.broken || (def.retract && gd < 0.97)) { g.x = 0; g.N = 0; continue; }
      const rx = g.p[0] - cg[0], ry = g.p[1] - cg[1], rz = g.p[2] - cg[2], X = this.pos[0] + Rm[0] * rx + Rm[1] * ry + Rm[2] * rz, Y = this.pos[1] + Rm[3] * rx + Rm[4] * ry + Rm[5] * rz, Z = this.pos[2] + Rm[6] * rx + Rm[7] * ry + Rm[8] * rz;
      const gr = env.ground(X, Z, this._gnd, Y), pen = (gr.h - Y) * gr.ny; if (pen <= 0 || pen > 6) { g.x = 0; g.N = 0; g.spin *= 1 - dt * 0.4; g.skid = 0; continue; }
      const bvx = w[1] * rz - w[2] * ry, bvy = w[2] * rx - w[0] * rz, bvz = w[0] * ry - w[1] * rx;
      const vx = this.vel[0] + Rm[0] * bvx + Rm[1] * bvy + Rm[2] * bvz - (gr.vx || 0), vy = this.vel[1] + Rm[3] * bvx + Rm[4] * bvy + Rm[5] * bvz, vz = this.vel[2] + Rm[6] * bvx + Rm[7] * bvy + Rm[8] * bvz - (gr.vz || 0);
      const nx = gr.nx, ny = gr.ny, nz = gr.nz, vn = vx * nx + vy * ny + vz * nz, tr = g.travel; if (g.x === 0) { this.td = { vs: -vn, x: X, z: Z, t: this.t }; if (!this.out.onGround) this.ev('touch', { vs: -vn, wheel: g.name, x: X, z: Z }); }
      g.x = pen; let N = g.k * pen + (vn < 0 ? g.c : g.c * 0.55) * -vn; if (pen > tr) N += g.k * 7 * (pen - tr); N = max(0, N); g.N = N;
      if (N > g.max * (g.blown ? 0.7 : 1)) { g.broken = true; this.ev('gearBreak', { wheel: g.name }); this.damage += 0.3; continue; } if (N > g.max * 0.72 && !g.blown && !g.tough) { g.blown = true; this.ev('blowout', { wheel: g.name }); }
      any = g.on = true;
      // wheel axes on the ground plane
      let st = 0; if (g.steer) { const sp = hypot(vx, vz), cmd = this.ctl.steer || this.act.rud; st = cmd * g.steer * D2R * (g.tailw ? -1 : 1) / (1 + sp * (g.sk ?? 0.08)); if (g.caster && abs(cmd) < 0.05 && !g.tailw) st = 0; } g.ang = st;
      const sf = sin(st), cf = cos(st); let fx = Rm[0] * sf - Rm[2] * cf, fy = Rm[3] * sf - Rm[5] * cf, fz = Rm[6] * sf - Rm[8] * cf; const k = fx * nx + fy * ny + fz * nz; fx -= k * nx; fy -= k * ny; fz -= k * nz; const l = hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
      const sx = fy * nz - fz * ny, sy = fz * nx - fx * nz, sz = fx * ny - fy * nx, vf = vx * fx + vy * fy + vz * fz, vs = vx * sx + vy * sy + vz * sz;
      const mu = gr.mu ?? 0.8, b = g.brake ? max(brk, g.brake === 'L' ? this.ctl.brakeL : this.ctl.brakeR) * (def.hyd && !this.hydOK ? 0.5 : 1) * (1 - min(0.7, max(0, g.heat - 1))) : 0; let mb = b * g.mub * mu / 0.8; const roll = (gr.roll ?? 0.02) + (g.blown ? 0.18 : 0) + pen * 0.02 * (gr.soft || 0);
      const mm = mu * (g.blown ? 0.55 : 1); if (mb > mm) mb = mm; const abs_ = def.hyd; g.locked = b > 0.92 && !abs_ && hypot(vf) > 12;
      let Ff = -N * (roll + mb) * tanh(vf / 0.12), sl = vs / (abs(vf) + 1.2), Fs = -N * mm * tanh(sl * (g.corner || 7)) * (g.caster && !g.steer ? 0.05 : 1); const tot = hypot(Ff, Fs), cap = N * mm; if (tot > cap) { Ff *= cap / tot; Fs *= cap / tot; }
      g.skid = abs(sl) * min(1, abs(vf) / 10) + (g.locked ? 1 : 0); g.heat = max(0, g.heat + (mb * N * abs(vf) / (g.k * tr * 5e2) - g.heat * 0.01) * dt); if (g.locked) { g.wear = (g.wear || 0) + dt * abs(vf) / 60; if (g.wear > 2 && !g.blown) { g.blown = true; this.ev('blowout', { wheel: g.name }); } }
      const tv = vf / g.r; if (abs(tv - g.spin) > 20 && g.N > 100) this.ev('spinup', { v: abs(tv - g.spin) * g.r, x: X, y: gr.h, z: Z }); g.spin = tv;
      const Fx = nx * N + fx * Ff + sx * Fs, Fy = ny * N + fy * Ff + sy * Fs, Fz = nz * N + fz * Ff + sz * Fs;
      this.add(Rm[0] * Fx + Rm[3] * Fy + Rm[6] * Fz, Rm[1] * Fx + Rm[4] * Fy + Rm[7] * Fz, Rm[2] * Fx + Rm[5] * Fy + Rm[8] * Fz, g.p[0], g.p[1] + pen * 0.5, g.p[2]);
    }
    for (const c of this.contacts) { // airframe scrape / crash points
      c.on = false; if (c.grp && (this.broken.has(c.grp) || this.broken.has(c.grp + 'tip'))) continue; const rx = c.p[0] - cg[0], ry = c.p[1] - cg[1], rz = c.p[2] - cg[2], X = this.pos[0] + Rm[0] * rx + Rm[1] * ry + Rm[2] * rz, Y = this.pos[1] + Rm[3] * rx + Rm[4] * ry + Rm[5] * rz, Z = this.pos[2] + Rm[6] * rx + Rm[7] * ry + Rm[8] * rz;
      const gr = env.ground(X, Z, this._gnd, Y), ob = env.obstacle ? env.obstacle(X, Y, Z) : 0; if (ob) { this.crash('Hit ' + ob); return any; } const pen = gr.h - Y; if (pen <= 0 || pen > 8) continue; c.on = true;
      const bvx = w[1] * rz - w[2] * ry, bvy = w[2] * rx - w[0] * rz, bvz = w[0] * ry - w[1] * rx, vx = this.vel[0] + Rm[0] * bvx + Rm[1] * bvy + Rm[2] * bvz - (gr.vx || 0), vy = this.vel[1] + Rm[3] * bvx + Rm[4] * bvy + Rm[5] * bvz, vz = this.vel[2] + Rm[6] * bvx + Rm[7] * bvy + Rm[8] * bvz - (gr.vz || 0), vn = -(vx * gr.nx + vy * gr.ny + vz * gr.nz), sp = hypot(vx, vy, vz);
      if (gr.water && sp > 3) { this.crash('Ditched in water'); return any; } if (vn > (c.v || 5) && !c.done) { if (c.grp && vn < 14 && sp < 60) { this.breakPart(c.grp + (c.grp.startsWith('wing') ? 'tip' : '')); } else { this.crash('Hit terrain at ' + Math.round(sp / KT) + ' kt'); return any; } }
      if (c.prop) { for (const en of this.eng) if (en.d.type === 'piston' && !en.broken && en.om > 5) { en.broken = true; en.on = false; en.fail = 1; en.om = 0; this.ev('propStrike'); this.damage += 0.3; } }
      const N = max(0, this.m * G0 * 12 * pen + this.m * 5 * vn), hs = hypot(vx, vz) || 1, fr = 0.45 * N * tanh(hs), Fx = -vx / hs * fr, Fz = -vz / hs * fr; this.scrape = hs; this.add(Rm[0] * Fx + Rm[3] * N + Rm[6] * Fz, Rm[1] * Fx + Rm[4] * N + Rm[7] * Fz, Rm[2] * Fx + Rm[5] * N + Rm[8] * Fz, c.p[0], c.p[1], c.p[2]); any = true;
    }
    return any;
  }
  breakPart(k) { if (this.broken.has(k)) return; this.broken.add(k); this.damage += 0.35; this.ev('break', { part: k }); this.massProps(); }
  crash(why) { if (this.crashed) return; this.crashed = why; this.ev('crash', { why }); for (const e of this.eng) { e.on = false; e.fail = 1; } }

  matrix(o = this._R || (this._R = new Float64Array(9))) { const [x, y, z, w] = this.q; o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y - z * w); o[2] = 2 * (x * z + y * w); o[3] = 2 * (x * y + z * w); o[4] = 1 - 2 * (x * x + z * z); o[5] = 2 * (y * z - x * w); o[6] = 2 * (x * z - y * w); o[7] = 2 * (y * z + x * w); o[8] = 1 - 2 * (x * x + y * y); return o; }
  // total force/moment about CG in body axes (without gravity) at the current state
  loads(dt, env, settle) {
    const F = this.F, M = this.M, R = this.matrix(), o = this.out; F[0] = F[1] = F[2] = M[0] = M[1] = M[2] = 0; const at = isa(this.pos[1], env.dT || 0, this._a), W = env.wind ? env.wind(this.pos, this._W, this) : (this._W[0] = this._W[1] = this._W[2] = 0, this._W);
    const ax = this.vel[0] - W[0], ay = this.vel[1] - W[1], az = this.vel[2] - W[2], V = this._V || (this._V = [0, 0, 0]); V[0] = R[0] * ax + R[3] * ay + R[6] * az; V[1] = R[1] * ax + R[4] * ay + R[7] * az; V[2] = R[2] * ax + R[5] * ay + R[8] * az;
    const tas = hypot(V[0], V[1], V[2]); o.tas = tas; o.mach = tas / at.a; o.alpha = tas > 3 ? atan2(-V[1], -V[2]) : 0; o.beta = tas > 3 ? Math.asin(clamp(V[0] / tas, -1, 1)) : 0; const fwd = max(0, -V[2]) / max(tas, 0.1), cas = casFrom(at.p, o.mach); o.ias = cas * sqrt(max(fwd, 0)); o.cas = cas; o.oat = at.T - 273.15; o.rho = at.rho; o.p = at.p;
    const gr = env.ground(this.pos[0], this.pos[2], this._gnd, this.pos[1]); o.agl = this.pos[1] - gr.h; o.gelev = gr.h; const g = this.gust, wx = this.w[0] - g[0], wy = this.w[1] - g[1], wz = this.w[2] - g[2];
    this.aero(dt, V, wx, wy, wz, at, o.mach, o.agl, settle); for (const en of this.eng) this.stepEngine(en, dt, V, wx, wy, wz, at, o.mach, settle); return R;
  }
  step(dt, env) {
    this.t += dt; if (this.crashed) return; const o = this.out; this.controls(dt); const R = this.loads(dt, env, false), F = this.F, M = this.M, w = this.w; const airY = F[1], airZ = F[2], airX = F[0];
    const gnd = this.wheels(dt, env, R); if (this.crashed) return; if (this.force) this.force(this, R, dt);
    o.onGround = gnd; this.airT = gnd ? 0 : (this.airT || 0) + dt; const m = this.m; const nz = F[1] / (m * G0); o.nz += (nz - o.nz) * min(1, dt * 14); o.nzi = nz; o.nx += (-F[2] / (m * G0) - o.nx) * min(1, dt * 10); o.ny += (F[0] / (m * G0) - o.ny) * min(1, dt * 6);
    const ax = (R[0] * F[0] + R[1] * F[1] + R[2] * F[2]) / m, ay = (R[3] * F[0] + R[4] * F[1] + R[5] * F[2]) / m - G0, az = (R[6] * F[0] + R[7] * F[1] + R[8] * F[2]) / m;
    this.vel[0] += ax * dt; this.vel[1] += ay * dt; this.vel[2] += az * dt; this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt; this.pos[2] += this.vel[2] * dt;
    const I = this.I, J = this.Ii, hx = I[0] * w[0] + I[3] * w[1] + I[4] * w[2], hy = I[3] * w[0] + I[1] * w[1] + I[5] * w[2], hz = I[4] * w[0] + I[5] * w[1] + I[2] * w[2];
    const tx = M[0] - (w[1] * hz - w[2] * hy), ty = M[1] - (w[2] * hx - w[0] * hz), tz = M[2] - (w[0] * hy - w[1] * hx);
    w[0] += (J[0] * tx + J[3] * ty + J[4] * tz) * dt; w[1] += (J[3] * tx + J[1] * ty + J[5] * tz) * dt; w[2] += (J[4] * tx + J[5] * ty + J[2] * tz) * dt;
    const q = this.q, a = w[0] * dt / 2, b = w[1] * dt / 2, c = w[2] * dt / 2, x = q[0], y = q[1], z = q[2], s = q[3]; q[0] = x + s * a + y * c - z * b; q[1] = y + s * b + z * a - x * c; q[2] = z + s * c + x * b - y * a; q[3] = s - x * a - y * b - z * c; const l = 1 / hypot(q[0], q[1], q[2], q[3]); q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l;
    if (!isFinite(q[0] + this.pos[1] + w[0])) { this.crash('Structural failure'); this.q = [0, 0, 0, 1]; this.vel = [0, 0, 0]; this.w = [0, 0, 0]; this.pos = this.lastPos || [0, 100, 0]; return; } this.lastPos = this.pos;
    this.burn(dt); if (((this.t * 120) | 0) % 60 === 0) this.massProps(); this.structure(dt, airY / (m * G0)); this.readouts();
  }
  get feltG() { return this.out.nz; }
  readouts() { const o = this.out; eulerFromQ(this.q, o); o.vs = this.vel[1]; o.gs = hypot(this.vel[0], this.vel[2]); o.trk = o.gs > 1 ? (atan2(this.vel[0], -this.vel[2]) + 2 * PI) % (2 * PI) : o.hdg; }
  structure(dt, n) {
    const d = this.def, o = this.out, L = d.limits; this.gLoad = (this.gLoad ?? 1) + (n - (this.gLoad ?? 1)) * min(1, dt * 25); const g = this.gLoad; o.gmax = max(o.gmax ?? 1, g); o.gmin = min(o.gmin ?? 1, g);
    if (g > L.gp * 1.5 || g < L.gn * 1.5) { this.breakPart(abs(o.roll) % 1 > 0.5 || this.act.ail > 0 ? 'wingR' : 'wingL'); this.ev('overG', { g }); } else if (g > L.gp || g < L.gn) { this.stress = (this.stress || 0) + dt * 0.3; if (!this._og) { this._og = 1; this.ev('gLimit', { g }); } } else this._og = 0;
    const vr = max(o.cas / L.vne, L.mmo ? o.mach / L.mmo : 0); this.flutter = max(0, (vr - 1.06) * 8); if (vr > 1.06) { this.stress = (this.stress || 0) + dt * (vr - 1.06) * 4; this.gust[2] += (Math.random() - 0.5) * this.flutter * 0.4; } if ((this.stress || 0) > 1) { this.stress = 0; const k = vr > 1.06 ? (this.act.gear > 0.1 && d.retract ? 'gear' : this.broken.has('tail') ? 'wingL' : Math.random() < 0.5 ? 'wingLtip' : 'wingRtip') : 'wingLtip'; if (k !== 'gear') this.breakPart(k); }
    if (d.flaps && this.act.flap > 0.3 && o.cas > L.vfe * 1.18 && !this.jam.flap) { this.flapOver = (this.flapOver || 0) + dt; if (this.flapOver > 3) { this.jam.flap = true; this.ev('flapDamage'); } } if (d.retract && this.act.gear > 0.1 && o.cas > L.vle * 1.25) { this.gearOver = (this.gearOver || 0) + dt; if (this.gearOver > 5 && !this.gearLost) { this.gearLost = true; this.gear[0].broken = true; this.ev('gearBreak', { wheel: this.gear[0].name }); } }
  }
  startEngines(thr = 0.5) { this.eng.forEach((e, i) => { e.on = true; e.fail = 0; e.fuel = true; this.ctl.thr[i] = thr; if (e.d.type === 'piston') { e.om = lerp(800, e.d.rpmMax * 0.95, thr) * PI / 30; e.beta = lerp(e.d.bMin || 0, e.d.bMax || 0, 0.25); e.cht = 160; e.oilT = 75; e.oilP = 70; e.egt = 700; e.mag = 3; } else { e.n2 = lerp(e.d.idle2, 100, thr); e.n1 = lerp(e.d.idle1, 100, thr); e.egt = 500; e.oilP = 60; e.oilT = 85; } }); this.elecOK = true; }

  // Newton trim: solves alpha, beta, elevator, aileron, rudder and throttle (or gamma when gliding) for unaccelerated flight.
  trim({ tas, alt = this.pos[1], hdg = 0, gamma = 0, env, glide = false, thr = null, flap = 0, gear = null }) {
    this.pos[1] = alt; this.act.flap = this.ctl.flap = flap; if (gear !== null) this.act.gear = this.ctl.gear = this.def.retract ? gear : 1; this.w = [0, 0, 0]; this.massProps(); const noEng = glide || !this.eng.length, freeG = noEng || thr !== null; let x = [0.05, 0, 0, 0, 0, freeG ? (noEng ? -0.08 : 0.05) : 0.5]; const act = this.act; const wasF = this.fbw.on;
    if (glide) this.eng.forEach((e, i) => { e.on = false; this.ctl.thr[i] = 0; e.om *= 0; });
    const evalR = x => { const g = freeG ? x[5] : gamma; this.q = qFromEuler(hdg, x[0] + g, 0); const psi = hdg + x[1]; this.vel = [tas * cos(g) * sin(psi), tas * sin(g), -tas * cos(g) * cos(psi)]; act.elev = x[2]; act.ail = x[3]; act.rud = x[4]; if (!noEng) for (let i = 0; i < this.eng.length; i++) this.ctl.thr[i] = thr ?? clamp(x[5], 0, 1); const E = { ...env, wind: null };
      for (let k = 0; k < 14; k++) { this.loads(0, E, true); for (const en of this.eng) if (en.d.type === 'piston' && en.on) { const Qe = this.pistonTorque(en, this.ctl.thr[en.i], this._a); if (en.d.cs) { const tg = lerp(en.d.rpmMin, en.d.rpmMax, this.ctl.prop) * PI / 30; en.om = tg; en.beta = clamp(en.beta + clamp((Qe - en.Q) / (en.d.power / tg) * 0.05, -0.03, 0.03), en.d.bMin, en.d.bMax); } else en.om = max(20, en.om * (1 + clamp((Qe - en.Q) / (en.d.power / 280) * 0.35, -0.2, 0.2))); } }
      const R = this.matrix(), F = this.F, m = this.m; return [F[0] / m - R[3] * G0, F[1] / m - R[4] * G0, F[2] / m - R[5] * G0, this.M[0] / this.I[0] * 3, this.M[1] / this.I[1] * 3, this.M[2] / this.I[2] * 3]; };
    let r = evalR(x), err = hypot(...r), lam = 1e-3; for (let it = 0; it < 40 && err > 1e-3; it++) { // Levenberg-Marquardt
      const J = []; for (let j = 0; j < 6; j++) { const h = 1e-3, y = x.slice(); y[j] += h; const s = evalR(y); J.push(s.map((v, i) => (v - r[i]) / h)); } let ok = false;
      for (let tr = 0; tr < 6 && !ok; tr++) { const A = J.map((c, i) => [...J.map((e, j) => dot6(c, e) * (i === j ? 1 + lam : 1) + (i === j ? 1e-9 : 0)), -dot6(c, r)]); const dx = solve(A).map(v => clamp(v, -0.12, 0.12)), y = x.map((v, i) => v + dx[i]), s = evalR(y), e2 = hypot(...s); if (e2 < err) { x = y; r = s; err = e2; lam = max(lam * 0.2, 1e-7); ok = true; } else lam = lam * 8 + 1e-6; }
      if (!ok) break; }
    r = evalR(x); err = hypot(...r); const d = this.def; if (d.fbw) { this.fbw.gi = x[2]; this.fbw.bank = 0; } this.ctl.trim = d.fbw ? 0 : clamp(x[2] / d.trimPow, -1, 1); this.ctl.elev = 0; act.elev = x[2]; this.ctl.ail = 0; this.ctl.trimRud = d.fbw ? 0 : clamp(x[4] / 0.35, -1, 1); this.ctl.trimAil = d.fbw ? 0 : clamp(x[3] / 0.2, -1, 1); this.out.nz = 1; this.readouts();
    return { ok: err < 0.05 && x[5] <= 1.001 && (freeG || x[5] > -0.01), err, alpha: x[0], beta: x[1], elev: x[2], ail: x[3], rud: x[4], thr: freeG ? thr : x[5], gamma: freeG ? x[5] : gamma, vs: tas * sin(freeG ? x[5] : gamma) };
  }
}
