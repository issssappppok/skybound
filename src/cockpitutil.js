import { clamp } from './terrain.js';
export const flapStep = (f, d) => { const S = f.def.flaps?.stages; if (!S) return; let i = S.findIndex(v => Math.abs(v - f.ctl.flap) < 0.02); if (i < 0) i = 0; f.ctl.flap = S[clamp(i + d, 0, S.length - 1)]; };
