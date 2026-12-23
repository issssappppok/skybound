// the frame-rate governor against made-up machines: node tests/gov.test.mjs
import { Governor, FLOOR } from '../src/gov.js'; const { max, min, ceil } = Math; const Q = { high: 1, medium: 0.55, low: 0.22 }, NX = { high: 'medium', medium: 'low' }; let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; let bad = 0;
// gpu: ms for a full-size picture on high, fixed: ms that do not depend on size, cpu: ms of page work on high, vs: screen interval in ms, scene(t): how heavy the view is
function run({ gpu, fixed = 2, cpu = 5, vs = 1000 / 60, free = false, scene = () => 1, q = 'medium', auto = true, secs = 240 }) {
  const v = new Governor(); let dyn = 1, t = 0, F = [], W = 0, S = 0, settled = 0, steps = 0; const H = []; while (t < secs * 1000) { const k = Q[q] / Q.high, sc = scene(t / 1000), g = (fixed * k + gpu * k * dyn * dyn) * sc * (0.97 + 0.06 * rnd()), c = cpu * (0.5 + 0.5 * k) * sc * (0.95 + 0.1 * rnd()), need = max(g, c), ms = free ? max(need, vs) : ceil(need / vs - 0.02) * vs; t += ms; settled += ms; F.push(ms / 1000); S += ms / 1000; W += c / 1000; H.push([t, dyn, q, ms]); if (v.ready(F.length, S)) { const n = F.length, m = F.sort((a, b) => a - b)[n >> 1], js = W / n; F = []; W = S = 0; if (settled < 3000) continue; const r = v.tick(m, js, dyn); dyn = r.dyn; if (r.step && auto && NX[q]) { q = NX[q]; dyn = 1; v.reset(); settled = 0; steps++; } } }
  const L = H.filter(h => h[0] > (secs - 60) * 1000), avg = L.reduce((a, h) => a + h[1] * h[3], 0) / L.reduce((a, h) => a + h[3], 0), fps = 1000 * L.length / L.reduce((a, h) => a + h[3], 0); let ch = 0; for (let i = 1; i < L.length; i++) if (L[i][1] !== L[i - 1][1]) ch++; const first = H.find(h => h[2] !== H[0][2])?.[0]; return { q, dyn: avg, fps, ch, steps, first: first ? first / 1000 : 0 };
}
const T = (name, o, ok, want) => { const r = run(o), p = ok(r); if (!p) bad++; console.log(p ? 'ok  ' : 'BAD ', name.padEnd(46), `${r.q.padEnd(6)} size ${r.dyn.toFixed(2)}  ${r.fps.toFixed(0).padStart(3)} fps  changes in the last minute ${r.ch}${r.first ? `  first step after ${r.first.toFixed(0)} s` : ''}`, p ? '' : 'wanted: ' + want); };
T('strong card', { gpu: 8, q: 'high' }, r => r.q === 'high' && r.dyn > 0.99 && r.fps > 58, 'high, full size');
T('middling card, a bit too slow at full size', { gpu: 40, q: 'medium' }, r => r.q === 'medium' && r.fps > 55 && r.dyn > 0.7 && r.ch < 8, 'medium, 60 fps, calm');
T('the same on a screen without fixed steps', { gpu: 40, q: 'medium', free: true, vs: 7 }, r => r.q === 'medium' && r.fps > 52 && r.dyn > 0.7 && r.ch < 14, 'medium, calm');
T('weak laptop chip', { gpu: 260, fixed: 20, cpu: 14 }, r => r.q === 'low' && r.fps > 27, 'low');
T('very weak chip', { gpu: 900, fixed: 60, cpu: 25 }, r => r.q === 'low' && r.dyn < 0.6, 'low at the smallest size');
T('high picked by hand, weak card', { gpu: 150, fixed: 10, q: 'high', auto: false }, r => r.q === 'high' && r.dyn < 0.6, 'stays on high, small');
T('battery saver at 30, strong card', { gpu: 12, vs: 1000 / 30 }, r => r.q === 'medium' && r.dyn > 0.97 && r.ch < 3, 'medium at full size');
T('50 Hz screen', { gpu: 14, vs: 20 }, r => r.q === 'medium' && r.dyn > 0.97 && r.ch < 3, 'medium at full size');
T('40 Hz handheld', { gpu: 14, vs: 25 }, r => r.q === 'medium' && r.dyn > 0.97 && r.ch < 3, 'medium at full size');
T('slow processor, good card', { gpu: 10, cpu: 70, q: 'high' }, r => r.q === 'low' && r.dyn > 0.97, 'low, but at full size');
T('120 Hz screen', { gpu: 9, vs: 1000 / 120, q: 'high' }, r => r.q === 'high' && r.dyn > 0.97, 'high at full size');
T('heavy city for a minute, then open country', { gpu: 28, scene: t => t > 40 && t < 100 ? 3 : 1 }, r => r.q === 'medium' && r.fps > 55 && r.dyn > 0.9, 'back to full size');
T('view swings between light and heavy', { gpu: 30, scene: t => 1 + 0.9 * (Math.sin(t / 7) > 0) }, r => r.q === 'medium' && r.fps > 50, 'medium, mostly 60 fps');
console.log(bad ? bad + ' BAD' : 'all good'); process.exit(bad ? 1 : 0);
