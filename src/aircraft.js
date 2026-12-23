// Six aircraft. Masses kg, metres, watts, newtons. z aft-positive, origin near nominal CG.
const NACA = { a: 5.95, cd0: 0.0085, cm0: -0.045, k: 0.005 };
const flat = { a: 5.7, a0: 0, as: 15, an: 15, w: 1.6, cd0: 0.009, cm0: 0 };
const W = (k, o) => ({ ...NACA, ...k, ...o });
export const AIRCRAFT = {
  c172: {
    id: 'c172', name: 'C172 Skyhawk', cls: 'Trainer', blurb: 'Honest, stable, forgiving. The one everybody learns in.', price: 0, licence: 0,
    mass: 767, inertia: [1500, 2350, 1150, 45], b: 11, S: 16.2, wingH: 0.7, tailArm: 4.6, dwK: 0.085, tau: 0.52, payload: 215, payloadPos: [0, -0.1, 0.05], fuel0: 0.85,
    surfaces: [
      { kind: 'wing', grp: 'wing', root: [0, 0.75, -0.06], semi: 5.5, cr: 1.66, ct: 1.2, dihedral: 1.7, inc: 1.6, twist: -3, n: 6, AR: 7.4, e: 0.78, foil: W({ a0: -2.3, as: 16.2, an: 14, w: 1.0, cd0: 0.0095 }), ail: [0.55, 0.97], flap: [0.08, 0.53], rig: 0.12 },
      { kind: 'htail', grp: 'tail', root: [0, 0.15, 4.55], semi: 1.72, cr: 1.15, ct: 0.75, inc: -2.2, n: 3, AR: 4, foil: flat, elev: 1 },
      { kind: 'fin', grp: 'fin', vertical: 1, root: [0, 0.25, 4.6], semi: 1.45, cr: 1.45, ct: 0.7, sweep: 30, n: 3, AR: 1.9, foil: flat, rud: 1 }],
    ailMax: 16, ailDiff: 0.72, elevMax: 26, rudMax: 18, trimPow: 0.55, qMan: 1500,
    flaps: { a0: 10.5, as: -0.8, cd: 0.075, cm: 0.12, stages: [0, 0.33, 0.67, 1], names: ['UP', '10°', '20°', '30°'] }, flapRate: 0.13,
    body: { S: 1, cd: 0.235, vol: 4.2, y: -0.1, st: [[-1.4, 1.2, 1.0], [0.4, 2.0, 1.8], [3.2, 1.1, 0.8]] }, gearDrag: 0.095, mdd: 0.7, cdw: 0.06,
    engines: [{ type: 'piston', p: [0, 0.05, -2.15], R: 0.965, blades: 2, chord: 0.155, pitch: 1.72, bAdd: 0.035, dir: 1, power: 134200, rpmMax: 2700, inertia: 1.7 }],
    tanks: [{ name: 'L', p: [-2.2, 0.75, 0.1], cap: 76 }, { name: 'R', p: [2.2, 0.75, 0.1], cap: 76 }],
    gear: [{ name: 'nose', p: [0, -1.32, -1.35], r: 0.19, travel: 0.2, k: 26000, c: 2600, max: 32000, steer: 28, mub: 0 }, { name: 'left', p: [-1.27, -1.34, 0.42], r: 0.21, travel: 0.22, k: 42000, c: 4200, max: 48000, brake: 'L', mub: 0.5 }, { name: 'right', p: [1.27, -1.34, 0.42], r: 0.21, travel: 0.22, k: 42000, c: 4200, max: 48000, brake: 'R', mub: 0.5 }],
    contacts: [{ p: [-5.5, 0.9, 0], grp: 'wingL', v: 3 }, { p: [5.5, 0.9, 0], grp: 'wingR', v: 3 }, { p: [0, -0.85, -2.1], prop: 1 }, { p: [0, -0.35, 4.9], v: 4 }, { p: [0, -0.75, 0.3] }, { p: [0, 1.0, 0], v: 3 }, { p: [0, 1.6, 5], v: 3 }],
    limits: { gp: 3.8, gn: -1.52, vne: 84, vno: 66.4, vfe: 43.7, vle: 200, vs: 27.3, vs0: 24.7 }, speeds: { vr: 55, vx: 62, vy: 74, app: 65, cruise: 110, glide: 68 },
    eye: [-0.29, 0.47, -0.08], test: { vs: 53, vs0: 48, ld: 9, climb: 730, climbV: 76, to: 270, cruise: 124 }
  },
  pitts: {
    id: 'pitts', name: 'S-2 Biplane', cls: 'Aerobatic', blurb: 'Rolls like a dart, glides like a brick, never self-centres.', price: 95000, licence: 1,
    mass: 540, inertia: [880, 1130, 480, 18], b: 6.1, S: 11.6, wingH: 0.15, tailArm: 3.1, dwK: 0.10, tau: 0.6, payload: 100, payloadPos: [0, 0.05, 0.6], fuel0: 0.8, blank: 0.4,
    surfaces: [
      { kind: 'wing', grp: 'wing', root: [0, 0.75, -0.28], semi: 3.05, cr: 1.02, ct: 1.02, sweep: 6.5, inc: 1.5, n: 5, AR: 4.3, e: 0.78, foil: W({ a0: -0.4, as: 16.8, an: 16.5, w: 0.7, cd0: 0.012, cm0: -0.004 }), ail: [0.45, 1] },
      { kind: 'wing', grp: 'low', root: [0, -0.45, 0.1], semi: 2.9, cr: 1.0, ct: 1.0, dihedral: 3, inc: 1.4, n: 5, AR: 4.3, e: 0.78, foil: W({ a0: -0.4, as: 17.3, an: 16.5, w: 0.7, cd0: 0.012, cm0: -0.004 }), ail: [0.4, 1] },
      { kind: 'htail', grp: 'tail', root: [0, 0.1, 3.1], semi: 1.2, cr: 1.0, ct: 0.65, inc: -0.5, n: 3, AR: 3, foil: flat, elev: 1 },
      { kind: 'fin', grp: 'fin', vertical: 1, root: [0, -0.05, 3.15], semi: 1.3, cr: 1.2, ct: 0.7, sweep: 20, n: 3, AR: 1.6, foil: flat, rud: 1 }],
    ailMax: 17, ailDiff: 0.95, elevMax: 27, rudMax: 28, trimPow: 0.35, qMan: 9000,
    body: { S: 1, cd: 0.165, vol: 2.3, st: [[-1, 0.8, 0.6], [0.6, 1.4, 1.0], [2.3, 1.1, 0.5]] }, gearDrag: 0.05, mdd: 0.7, cdw: 0.08,
    engines: [{ type: 'piston', p: [0, 0.05, -1.75], R: 0.99, blades: 3, chord: 0.15, pitch: 1.6, dir: 1, cs: 1, bMin: 0.2, bMax: 0.65, rpmMin: 1800, power: 194000, rpmMax: 2700, inertia: 2.1 }],
    tanks: [{ name: 'MAIN', p: [0, -0.1, -0.35], cap: 80 }],
    gear: [{ name: 'left', p: [-0.95, -1.22, -0.48], r: 0.2, travel: 0.16, k: 42000, c: 3300, max: 45000, brake: 'L', mub: 0.45 }, { name: 'right', p: [0.95, -1.22, -0.48], r: 0.2, travel: 0.16, k: 42000, c: 3300, max: 45000, brake: 'R', mub: 0.45 }, { name: 'tail', p: [0, -0.52, 3.35], r: 0.08, travel: 0.1, k: 16000, c: 900, max: 14000, steer: 25, tailw: 1, mub: 0, corner: 5 }],
    contacts: [{ p: [-3, -0.35, 0.2], grp: 'wingL', v: 3 }, { p: [3, -0.35, 0.2], grp: 'wingR', v: 3 }, { p: [0, -0.9, -1.75], prop: 1 }, { p: [0, -0.6, 0.3] }, { p: [0, 1, 0], v: 3 }, { p: [0, 1.15, 3.4], v: 3 }],
    limits: { gp: 6, gn: -4, vne: 94.6, vno: 80, vfe: 200, vle: 300, vs: 27.3 }, speeds: { vr: 60, vx: 75, vy: 87, app: 87, cruise: 140, glide: 85 }, flaps: null,
    eye: [0, 0.52, 0.95], test: { vs: 53, ld: 6.2, climb: 2700, climbV: 87, to: 140, cruise: 165 }
  },
  a320: {
    id: 'a320', name: 'A32X Airliner', cls: 'Airliner', blurb: 'Twin turbofans and full fly-by-wire envelope protection.', price: 9000000, licence: 3,
    mass: 45500, inertia: [2700000, 3700000, 1150000, 60000], b: 34.1, S: 122.6, wingH: -1, tailArm: 17, dwK: 0.075, tau: 0.55, payload: 12000, payloadPos: [0, -0.2, 0.1], fuel0: 0.42, sweepCos: 0.9,
    surfaces: [
      { kind: 'wing', grp: 'wing', root: [0, -1.1, -2.75], semi: 17.05, cr: 5.6, ct: 1.6, sweep: 25, dihedral: 5, inc: 3.5, twist: -3, n: 7, AR: 9.5, e: 0.85, foil: W({ a: 6.1, a0: -3.6, as: 19.5, an: 12, w: 1.0, cd0: 0.0058, cm0: -0.05, k: 0.002 }), ail: [0.76, 0.98], flap: [0.1, 0.76], spoiler: [0.2, 0.78] },
      { kind: 'htail', grp: 'tail', root: [0, 0.8, 14.8], semi: 6.2, cr: 3.7, ct: 1.6, sweep: 28, dihedral: 6, inc: -2, n: 3, AR: 5, foil: { ...flat, cd0: 0.006 }, elev: 1 },
      { kind: 'fin', grp: 'fin', vertical: 1, root: [0, 1.8, 13.4], semi: 5.9, cr: 5.6, ct: 2, sweep: 34, n: 3, AR: 1.8, foil: { ...flat, cd0: 0.006 }, rud: 1 }],
    ailMax: 25, ailDiff: 1, elevMax: 36, rudMax: 25, trimPow: 0.8, hyd: 1, actRate: 2.2,
    fbw: { aMax: 13.5, aFlap: 1, aBand: 3.5, gMax: 2.5, gMin: -1, hold: 1.25, pitchMax: 30, vmo: 180, q0: 6000, kq: 3.2, ki: 1.0, kn: 0.1, roll: 15, kp: 2.4, bank: 67, ky: 1.2, kb: 1.0, floor: 1 },
    flaps: { a0: 24, as: -2, cd: 0.085, cm: 0.16, stages: [0, 0.25, 0.5, 0.75, 1], names: ['0', '1', '2', '3', 'FULL'] }, slats: 8, flapRate: 0.05,
    body: { S: 1, cd: 1.95, vol: 330, st: [[-11, 28, 28], [0, 40, 40], [10, 26, 26]] }, gearDrag: 2.3, mdd: 0.79, cdw: 0.055,
    engines: [{ type: 'jet', p: [-5.75, -1.9, -3.2], thrust: 111000, bpr: 6, idle2: 59, idle1: 20, spool: 14, sfc: 1.05e-5, rev: 1 }, { type: 'jet', p: [5.75, -1.9, -3.2], thrust: 111000, bpr: 6, idle2: 59, idle1: 20, spool: 14, sfc: 1.05e-5, rev: 1 }],
    tanks: [{ name: 'L', p: [-5, -1, -0.5], cap: 7200, eng: [0] }, { name: 'CTR', p: [0, -1.2, -1.2], cap: 4200 }, { name: 'R', p: [5, -1, -0.5], cap: 7200, eng: [1] }],
    gear: [{ name: 'nose', p: [0, -3.75, -11.2], r: 0.38, travel: 0.4, k: 420000, c: 48000, max: 900000, steer: 65, sk: 0.13, mub: 0 }, { name: 'left', p: [-3.8, -3.95, 1.5], r: 0.58, travel: 0.46, k: 1500000, c: 170000, max: 2300000, brake: 'L', mub: 0.42 }, { name: 'right', p: [3.8, -3.95, 1.5], r: 0.58, travel: 0.46, k: 1500000, c: 170000, max: 2300000, brake: 'R', mub: 0.42 }], retract: 1,
    contacts: [{ p: [-17, 0.4, 5], grp: 'wingL', v: 3 }, { p: [17, 0.4, 5], grp: 'wingR', v: 3 }, { p: [-5.75, -3.1, -3], v: 4 }, { p: [5.75, -3.1, -3], v: 4 }, { p: [0, -2.1, -15] }, { p: [0, -2.1, 1] }, { p: [0, -1.1, 13], v: 5 }, { p: [0, 2, 0] }],
    limits: { gp: 2.5, gn: -1, vne: 180, mmo: 0.84, vno: 172, vfe: 91, vle: 144, vs: 74, vs0: 56 }, speeds: { vr: 140, vx: 150, vy: 210, app: 137, cruise: 280, glide: 210 }, autobrake: 1,
    lamp: [0, -2.6, -12.7], eye: [-0.52, 0.62, -14.7], test: { vs: 145, vs0: 109, ld: 17.5, climb: 4600, climbV: 230, to: 850, cruise: 340 }
  },
  hornet: {
    id: 'hornet', name: 'F-18X Naval Fighter', cls: 'Fighter', blurb: 'Afterburners, a hook and a very small runway that moves.', price: 38000000, licence: 4,
    mass: 11300, inertia: [165000, 185000, 24000, 2500], b: 11.4, S: 37.2, wingH: 0.15, tailArm: 5.2, dwK: 0.10, tau: 0.55, payload: 500, payloadPos: [0, 0, 0], fuel0: 0.7, sweepCos: 0.94, blank: 0.2, lef: 12,
    surfaces: [
      { kind: 'wing', grp: 'wing', root: [0, 0.15, -0.95], semi: 5.7, cr: 4.6, ct: 1.75, sweep: 20, dihedral: -3, inc: 0, n: 5, AR: 3.5, e: 0.8, foil: W({ a: 6, a0: -0.6, as: 20, an: 18, w: 2.6, cd0: 0.0055, cm0: -0.005, k: 0.004 }), ail: [0.6, 1], flap: [0.15, 1] },
      { kind: 'htail', grp: 'tail', root: [0.8, 0, 5.3], semi: 2.7, cr: 2.5, ct: 1.2, sweep: 40, dihedral: -2, inc: 0, n: 2, AR: 3, foil: { ...flat, a: 5.5, as: 22, an: 22, w: 2.5, cd0: 0.006 }, elev: 1 },
      { kind: 'fin', grp: 'fin', vertical: 1, root: [0, 0.6, 3.8], semi: 2.7, cr: 5.2, ct: 2.4, sweep: 38, n: 3, AR: 2.2, foil: { ...flat, a: 5.6, as: 22, an: 22, w: 2.5, cd0: 0.006 }, rud: 0.6 }],
    ailMax: 25, ailDiff: 1, elevMax: 22, rudMax: 30, trimPow: 0.6, hyd: 1, actRate: 4.5, stabilator: 1, taileron: 8,
    fbw: { aMax: 28, aFlap: -8, aBand: 6, gMax: 8.2, gMin: -3, hold: 0, q0: 12000, kq: 1.1, ki: 1.4, kin: 0.12, kn: 0.02, roll: 210, kp: 0.42, ky: 0.8, kb: 1.6 },
    flaps: { a0: 7.5, as: -1, cd: 0.055, cm: 0.05, stages: [0, 0.5, 1], names: ['AUTO', 'HALF', 'FULL'] }, flapRate: 0.2,
    body: { S: 1, cd: 0.85, vol: 24, st: [[-5, 5, 6], [0, 8, 10], [4, 6, 8]] }, gearDrag: 0.8, mdd: 0.88, cdw: 0.030,
    engines: [{ type: 'jet', p: [-0.6, 0, 6], thrust: 49000, ab: 30000, bpr: 0.3, idle2: 62, idle1: 28, spool: 26, sfc: 2.3e-5 }, { type: 'jet', p: [0.6, 0, 6], thrust: 49000, ab: 30000, bpr: 0.3, idle2: 62, idle1: 28, spool: 26, sfc: 2.3e-5 }],
    tanks: [{ name: 'FWD', p: [0, 0.3, -1.9], cap: 1900 }, { name: 'AFT', p: [0, 0.3, 1.7], cap: 2500 }],
    gear: [{ name: 'nose', p: [0, -2.05, -4.6], r: 0.28, travel: 0.42, k: 210000, c: 20000, max: 500000, steer: 60, sk: 0.12, mub: 0, tough: 1 }, { name: 'left', p: [-1.55, -2.1, 0.85], r: 0.38, travel: 0.55, k: 330000, c: 44000, max: 1100000, brake: 'L', mub: 0.45, tough: 1 }, { name: 'right', p: [1.55, -2.1, 0.85], r: 0.38, travel: 0.55, k: 330000, c: 44000, max: 1100000, brake: 'R', mub: 0.45, tough: 1 }], retract: 1, hookP: [0, -1.95, 6.2],
    contacts: [{ p: [-5.7, 0, 1], grp: 'wingL', v: 3 }, { p: [5.7, 0, 1], grp: 'wingR', v: 3 }, { p: [0, -0.8, -8] }, { p: [0, -0.9, 0] }, { p: [0, -0.7, 6.4], v: 6 }, { p: [0, 1.4, -4] }],
    limits: { gp: 7.5, gn: -3, vne: 385, mmo: 1.85, vno: 370, vfe: 129, vle: 129, vs: 60 }, speeds: { vr: 135, vx: 200, vy: 350, app: 138, cruise: 380, glide: 210 },
    eye: [0, 0.95, -4.9], test: { vs: 108, vs0: 104, ld: 10.5, climb: 36000, climbV: 420, to: 400, cruise: 660 }
  },
  cub: {
    id: 'cub', name: 'Bush Cub', cls: 'Bush plane', blurb: 'Tundra tyres, big flaps, lands on anything vaguely flat.', price: 42000, licence: 1,
    mass: 560, inertia: [1050, 1550, 820, 30], b: 10.75, S: 16.6, wingH: 0.65, tailArm: 4.5, dwK: 0.085, tau: 0.55, payload: 130, payloadPos: [0, -0.05, 0.4], fuel0: 0.8,
    surfaces: [
      { kind: 'wing', grp: 'wing', root: [0, 0.7, -0.12], semi: 5.375, cr: 1.6, ct: 1.55, dihedral: 1.2, inc: 1.8, twist: -2.5, n: 6, AR: 6.9, e: 0.78, foil: W({ a0: -3.4, as: 17.8, an: 14, w: 1.3, cd0: 0.0105, cm0: -0.05 }), ail: [0.55, 1], flap: [0.08, 0.54], rig: 0.12 },
      { kind: 'htail', grp: 'tail', root: [0, 0.1, 4.45], semi: 1.6, cr: 1.1, ct: 0.7, inc: -2.4, n: 3, AR: 3.6, foil: flat, elev: 1 },
      { kind: 'fin', grp: 'fin', vertical: 1, root: [0, 0.2, 4.6], semi: 1.35, cr: 1.2, ct: 0.6, sweep: 25, n: 3, AR: 1.7, foil: flat, rud: 1 }],
    ailMax: 17, ailDiff: 0.85, elevMax: 28, rudMax: 26, trimPow: 0.6, qMan: 1100, manualFlap: 1,
    flaps: { a0: 12.5, as: -0.8, cd: 0.10, cm: 0.12, stages: [0, 0.4, 0.75, 1], names: ['UP', '1', '2', '3'] }, flapRate: 0.6,
    body: { S: 1, cd: 0.3, vol: 3.2, y: -0.1, st: [[-1.2, 1.1, 0.8], [0.6, 1.8, 1.4], [3, 1.1, 0.7]] }, gearDrag: 0.19, mdd: 0.7, cdw: 0.08,
    engines: [{ type: 'piston', p: [0, 0, -2.05], R: 1.04, blades: 2, chord: 0.15, pitch: 1.42, bAdd: 0.035, dir: 1, power: 134200, rpmMax: 2700, inertia: 1.8 }],
    tanks: [{ name: 'L', p: [-1.6, 0.7, 0], cap: 49 }, { name: 'R', p: [1.6, 0.7, 0], cap: 49 }],
    gear: [{ name: 'left', p: [-1.0, -1.62, -0.62], r: 0.4, travel: 0.34, k: 21000, c: 2600, max: 52000, brake: 'L', mub: 0.42, tough: 1, corner: 5 }, { name: 'right', p: [1.0, -1.62, -0.62], r: 0.4, travel: 0.34, k: 21000, c: 2600, max: 52000, brake: 'R', mub: 0.42, tough: 1, corner: 5 }, { name: 'tail', p: [0, -0.5, 4.75], r: 0.12, travel: 0.13, k: 12000, c: 900, max: 14000, steer: 28, tailw: 1, mub: 0, corner: 5 }],
    contacts: [{ p: [-5.4, 0.8, 0], grp: 'wingL', v: 3 }, { p: [5.4, 0.8, 0], grp: 'wingR', v: 3 }, { p: [0, -0.98, -2], prop: 1 }, { p: [0, -0.75, 0.3] }, { p: [0, 1, 0], v: 3 }, { p: [0, 1.5, 4.9], v: 3 }],
    limits: { gp: 3.8, gn: -1.52, vne: 68.4, vno: 54, vfe: 38, vle: 200, vs: 20.6, vs0: 18 }, speeds: { vr: 38, vx: 45, vy: 62, app: 48, cruise: 88, glide: 60 },
    eye: [0, 0.45, 0.0], test: { vs: 41, vs0: 36, ld: 8.2, climb: 1400, climbV: 62, to: 80, cruise: 105 }
  },
  glider: {
    id: 'glider', name: 'LS-15 Sailplane', cls: 'Glider', blurb: 'No engine. Forty-two metres forward for every one down.', price: 60000, licence: 1,
    mass: 265, inertia: [560, 1480, 960, 12], b: 15, S: 10.5, wingH: 0.3, tailArm: 4.1, dwK: 0.03, tau: 0.5, payload: 105, payloadPos: [0, 0, -0.25], fuel0: 0,
    surfaces: [
      { kind: 'wing', grp: 'wing', root: [0, 0.3, -0.07], semi: 7.5, cr: 0.95, ct: 0.45, dihedral: 3, inc: 2.6, twist: -1.5, n: 7, AR: 21.4, e: 0.95, foil: W({ a: 6.1, a0: -4.4, as: 12.6, an: 9, w: 0.7, cd0: 0.0051, cm0: -0.06, k: 0.0018 }), ail: [0.55, 0.98], spoiler: [0.25, 0.45], rig: 0.05 },
      { kind: 'htail', grp: 'tail', root: [0, 1.05, 4.1], semi: 1.25, cr: 0.52, ct: 0.32, inc: -1.6, n: 2, AR: 6, foil: { ...flat, cd0: 0.0055, as: 12, an: 12 }, elev: 1 },
      { kind: 'fin', grp: 'fin', vertical: 1, root: [0, 0.05, 3.95], semi: 1.2, cr: 0.95, ct: 0.62, sweep: 10, n: 3, AR: 1.9, foil: { ...flat, cd0: 0.006 }, rud: 1 }],
    ailMax: 20, ailDiff: 0.55, elevMax: 22, rudMax: 30, trimPow: 0.45, qMan: 5000,
    body: { S: 1, cd: 0.015, vol: 1.1, st: [[-1.4, 0.7, 0.6], [0.8, 0.7, 0.4], [2.8, 0.35, 0.2]] }, gearDrag: 0.012, mdd: 0.7, cdw: 0.06, flaps: null, spoilers: 1,
    engines: [], tanks: [],
    gear: [{ name: 'main', p: [0, -0.78, -0.42], r: 0.19, travel: 0.14, k: 34000, c: 2600, max: 32000, brake: 'L', mub: 0.35 }, { name: 'tail', p: [0, -0.38, 3.9], r: 0.09, travel: 0.08, k: 12000, c: 700, max: 12000, steer: 20, tailw: 1, mub: 0 }, { name: 'tipL', p: [-7.4, 0.02, 0.15], r: 0.05, travel: 0.25, k: 900, c: 120, max: 14000, mub: 0, corner: 0.6 }, { name: 'tipR', p: [7.4, 0.02, 0.15], r: 0.05, travel: 0.25, k: 900, c: 120, max: 14000, mub: 0, corner: 0.6 }],
    contacts: [{ p: [-7.5, 0.35, 0.1], grp: 'wingL', v: 4 }, { p: [7.5, 0.35, 0.1], grp: 'wingR', v: 4 }, { p: [0, -0.45, -1.9] }, { p: [0, -0.3, 0.8] }, { p: [0, 0.75, -0.8], v: 3 }, { p: [0, 1.4, 4], v: 3 }],
    limits: { gp: 5.3, gn: -2.65, vne: 75, vno: 55, vfe: 200, vle: 200, vs: 19 }, speeds: { vr: 45, vx: 50, vy: 52, app: 55, cruise: 65, glide: 57 },
    eye: [0, 0.36, -0.85], test: { vs: 37.5, ld: 42 }
  }
};
export const ORDER = ['c172', 'pitts', 'a320', 'hornet', 'cub', 'glider'];
