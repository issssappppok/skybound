// Phones and tablets: thumb controls that change with the flight, tilt steering, vibration, full screen, keeping the screen awake.
import { h } from './dom.js'; import { clamp, KT, FT } from './fdm.js'; import { VIEWS } from './main.js';
const { min, max, abs, round, hypot, asin, atan2, sin, cos, PI } = Math; const num = n => round(n).toLocaleString('en-US'), dir = n => String(round(((n % 360) + 360) % 360) || 360).padStart(3, '0') + '°', put = (e, t) => { if (e && e.textContent !== t) e.textContent = t; }, cap = s => s[0].toUpperCase() + s.slice(1);
const PILOT = ['c172', 'a320', 'hornet']; // aircraft with an autopilot

export class Touch {
  constructor(app) { this.a = app; this.T = app.input.touch; this.el = this.sh = this.tilt = this.lock = null; this.live = []; this.btn = new Map(); this.taps(); }
  buzz(p) { if (this.a.touchUI && this.a.set.haptic !== false) try { navigator.vibrate?.(p); } catch { } }

  // Browsers send no click for a finger that comes down while another one is on the screen, and Chrome also swallows the first tap after a drag. Flying is exactly that: one thumb on the stick, the other one on the buttons. So the flight buttons answer to the finger itself, and every other button gets its click made up if none arrives
  taps() {
    const on = new Map(), now = () => performance.now(), sel = 'button,summary,input[type=checkbox]'; let made = null, mt = 0, real = null, rt = 0, roll = -1e9; const click = b => { made = b; mt = now(); b.click(); };
    const end = e => { const q = on.get(e.pointerId); if (!q) return; on.delete(e.pointerId); const b = q.b, t = now(); if (e.type !== 'pointerup' || !b?.isConnected || b.disabled || hypot(e.clientX - q.x, e.clientY - q.y) > 16) return; if (q.many || b.closest('.tc,.bar')) click(b); else if (!q.roll) setTimeout(() => { if (b.isConnected && !(real === b && rt >= t - 5)) click(b); }, 120); };
    addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; for (const q of on.values()) q.many = true; on.set(e.pointerId, { b: e.target.closest?.(sel), x: e.clientX, y: e.clientY, many: on.size > 0, roll: now() - roll < 250 }); }, true); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); addEventListener('scroll', () => { roll = now(); }, true); // a tap that stops a rolling list is not a click
    addEventListener('click', e => { if (!e.isTrusted) return; if (made && now() - mt < 600 && made.contains(e.target)) { made = null; e.preventDefault(); e.stopImmediatePropagation(); return; } real = e.target.closest?.(sel); rt = now(); }, true); // never twice
  }
  // one finger on one control from touch-down to lift, wherever it wanders in between
  finger(el, down, move, up) {
    let id = null, x0 = 0, y0 = 0, t0 = 0; const end = e => { if (e.pointerId !== id) return; id = null; up(e.type === 'pointerup' && e.timeStamp - t0 < 240 && hypot(e.clientX - x0, e.clientY - y0) < 10, e.clientX, e.clientY); };
    el.addEventListener('pointerdown', e => { if (id !== null || e.button > 0) return; e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch { } x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; down(x0, y0); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e.clientX, e.clientY, e.clientX - x0, e.clientY - y0); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, end);
  }
  // press and hold to repeat, faster after a second
  repeat(t, label, f) { let q = 0; const b = h('button', { 'aria-label': label }, t), run = (n, w) => { f(n); q = setTimeout(() => run(n + 1, n > 6 ? 60 : 130), w); }; this.finger(b, () => { this.buzz(8); run(0, 380); }, () => { }, () => clearTimeout(q)); return b; }

  // ---- the controls for the aircraft being flown ----
  mount(ov) {
    this.drop(); const a = this.a, s = a.sim, d = s.f.def, S = a.set, T = this.T; T.on = true; T.gain = S.tsens ?? 1; document.documentElement.style.setProperty('--ts', S.tsize ?? 1);
    // stick: appears under the thumb. Close to the edge of the screen the way to full deflection gets shorter, so it can always be reached
    const knob = h('i'), ring = h('div.st', {}, knob), zone = h('div.tz', { 'aria-label': 'Control stick' }, ring); let c = null;
    this.finger(zone, (x, y) => { const b = ring.getBoundingClientRect(), u = b.width / 150, r = 54 * u, m = 24 * u; c = { x, y, r, l: clamp(x - 8, m, r), d: clamp(innerHeight - y - 8, m, r) }; ring.classList.add('dn'); ring.style.transform = `translate(${x - b.left - b.width / 2}px,${y - b.top - b.height / 2}px)`; },
      (x, y, dx, dy) => { const r = clamp(dx / (dx < 0 ? c.l : c.r), -1, 1), p = clamp(dy / (dy > 0 ? c.d : c.r), -1, 1); T.r = r; T.p = S.invert ? -p : p; knob.style.transform = `translate(${r * c.r}px,${p * c.r}px)`; },
      (tap, x, y) => { T.r = T.p = 0; ring.classList.remove('dn'); ring.style.transform = knob.style.transform = ''; if (tap) a.tapAt(x, y); });
    // power lever, or the airbrake of the sailplane: slide it from anywhere, or tap where it should go
    const eng = d.engines.length > 0, lev = (eng || d.id === 'glider') && h('div.th', { 'aria-label': eng ? 'Power' : 'Airbrake' }, d.engines[0]?.ab && h('u'), this.grip = h('i'), h('span', {}, eng ? 'Power' : 'Airbrake'), this.lv = h('b')); let v0 = 0; this.get = () => eng ? s.f.ctl.thr[0] || 0 : 1 - s.f.ctl.spoiler;
    const set = v => { v = v < 0.02 ? 0 : v > 0.98 ? 1 : v; if ((v === 0 || v === 1) && v !== this.get()) this.buzz(14); if (eng) { s.setThr(v); if (S.assist === 0 && v > 0.3 && s.sys.sw.park && s.f.out.onGround && !s.cat && s.f.eng.some(e => e.on)) { s.act('park'); a.ui.toast('Parking brake released'); } } else s.f.ctl.spoiler = 1 - v; this.level(); };
    if (lev) this.finger(lev, () => { v0 = this.get(); }, (x, y, dx, dy) => set(v0 - dy / (lev.clientHeight - this.grip.offsetHeight)), (tap, x, y) => { if (tap) { const b = lev.getBoundingClientRect(), g = this.grip.offsetHeight; set(clamp((b.bottom - y - g / 2) / (b.height - g), 0, 1)); } });
    // rudder: Beginner steers with the stick alone, on the ground too
    const rk = h('i'), rud = S.assist > 0 && h('div.ru', { 'aria-label': 'Rudder' }, h('span', {}, 'Rudder'), rk); if (rud) this.finger(rud, (x, y) => { }, (x, y, dx) => { const w = rud.clientWidth / 2 - rk.offsetWidth / 2; T.y = clamp(dx / (w * 0.8), -1, 1); rk.style.transform = `translateX(${T.y * w}px)`; }, () => { T.y = 0; rk.style.transform = ''; });
    const key = (t, l, k) => h('button', { 'aria-label': l, onclick: () => { this.buzz(8); a.action(k); } }, t), trim = n => k => s.act(n, k ? 0.012 : 0.006);
    this.el = h('div.tc' + (S.lefty ? '.flip' : ''), {}, !this.tilt && zone, lev, h('div.tr', {}, this.tk = h('div.tk'), d.flaps && h('div.tf', {}, key('−', 'Flaps up one step', 'flapsUp'), this.fv = h('b'), key('+', 'Flaps down one step', 'flapsDn')), S.assist === 2 && !d.fbw && h('div.tf', {}, this.repeat('−', 'Trim nose down', trim('trimDn')), this.tv = h('b'), this.repeat('+', 'Trim nose up', trim('trimUp'))), rud)); ov.append(this.el); this.tick();
  }
  // everything back to neutral; a finger may still be down when the controls go away
  drop() { const T = this.T; T.on = false; T.r = T.p = T.y = T.br = 0; this.a.input.held.rev = 0; this.el = this.sh = this.fv = this.tv = this.lv = this.tk = null; this.live = []; this.btn.clear(); }
  level() { if (!this.lv) return; const f = this.a.sim.f, v = this.get(); this.grip.style.bottom = `calc(${v.toFixed(3)}*(100% - 44*var(--u)))`; put(this.lv, !f.eng.length ? (v > 0.98 ? 'In' : round((1 - v) * 100) + '%') : f.eng[0].ab > 0.05 ? 'Burner' : v < 0.01 ? 'Idle' : round(v * 100) + '%'); }

  // ---- only the buttons that make sense at this moment ----
  now() {
    const a = this.a, s = a.sim, f = s.f, d = f.def, o = f.out, y = s.sys, A = y.ap, C = s.env.carrier, G = o.onGround, run = f.eng.some(e => e.on), L = [], add = (k, t, v, x) => L.push({ k, t, v, ...x }), wait = s.cat?.ready || s.winch?.ready; if (f.crashed) return L;
    if (wait) { const low = s.cat?.ready && (f.ctl.thr[0] || 0) < 0.85; add('release', 'Launch', low ? 'Full power first' : 'Go', { go: !low }); } else if (s.winch?.on) add('release', 'Cable', 'Release');
    if (f.eng.length && G && !run) add('autostart', 'Engine', y.autoT ? 'Starting' : 'Start', { go: !y.autoT }); if (s.water > 0 && !G) add('release', 'Water', 'Drop', { go: 1 });
    if (G && !wait && !s.cat && !s.winch) { if (y.sw.park) add('park', 'Parking brake', 'Release', { go: run || !f.eng.length }); else add('brake', 'Brake', 'Hold', { hold: v => { this.T.br = v; } }); if (d.engines[0]?.rev && o.gs > 8 && !y.sw.park) add('rev', 'Reverse', 'Hold', { hold: v => { a.input.held.rev = v; } }); }
    if (!G) { if (d.retract) add('gear', 'Gear', f.act.gear > 0.98 ? 'Down' : f.act.gear < 0.02 ? 'Up' : 'Moving'); if (d.hookP && hypot(C.x - f.pos[0], C.z - f.pos[2]) < 14000) add('hook', 'Hook', f.ctl.hook ? 'Down' : 'Up'); if (d.id === 'a320' || d.id === 'hornet') add('spoiler', d.id === 'a320' ? 'Spoilers' : 'Air brake', f.ctl.spoiler > 0.5 ? 'Out' : 'In'); if (PILOT.includes(d.id)) add('ap', 'Autopilot', A.on ? 'On' : 'Off', { on: A.on }); if (A.on && d.id !== 'hornet' && y.dev.valid) add('apApp', 'Approach', A.app ? 'Armed' : 'Arm', { on: A.app }); } return L;
  }
  tick() {
    if (!this.el) return; const s = this.a.sim, f = s.f, F = f.def.flaps, L = this.now(), sig = L.map(q => q.k + q.t).join(); this.level();
    if (sig !== this.sig || !this.btn.size && L.length) { this.sig = sig; const old = this.btn, B = this.btn = new Map(); for (const q of L) { const k = q.k + q.t; B.set(k, old.get(k) || this.make(q)); } for (const [k, b] of old) if (!B.has(k)) b.off?.(); const want = [...B.values()].map(b => b.e); if (want.length !== this.tk.children.length || want.some((e, i) => this.tk.children[i] !== e)) this.tk.replaceChildren(...want); }
    for (const q of L) { const b = this.btn.get(q.k + q.t); put(b.v, q.v); b.e.classList.toggle('go', !!q.go); b.e.classList.toggle('on', !!q.on); }
    if (this.fv) { const i = F.stages.findIndex(q => abs(q - f.ctl.flap) < 0.02); put(this.fv, 'Flaps ' + (F.names[max(0, i)] || '')); } if (this.tv) put(this.tv, 'Trim ' + (f.ctl.trim > 0.005 ? '+' : '') + round(f.ctl.trim * 100)); for (const q of this.live) q();
  }
  make(q) { const v = h('b'), e = h('button', {}, h('span', {}, q.t), v); if (!q.hold) { e.addEventListener('click', () => { this.buzz(8); this.a.action(q.k); }); return { e, v }; } const off = () => { q.hold(0); e.classList.remove('dn'); }; this.finger(e, () => { q.hold(1); this.buzz(8); e.classList.add('dn'); }, () => { }, off); return { e, v, off }; }

  // ---- everything else, one tap away; the flight goes on meanwhile ----
  more() {
    if (this.sh) { this.sh.remove(); this.sh = null; this.live = []; return; } const a = this.a, s = a.sim, f = s.f, d = f.def, y = s.sys, A = y.ap, w = y.sw, E = f.eng.length, live = this.live = [], sec = (t, ...k) => k.flat().filter(Boolean).length ? [h('h3', {}, t), h('div.sg', {}, k)] : [];
    const tg = (t, k, on, close) => { const b = h('button', { onclick: () => { this.buzz(8); if (close) this.more(); typeof k === 'function' ? k() : a.action(k); if (!close) for (const q of live) q(); } }, t); if (on) live.push(() => { const v = String(!!on()); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }); return b; };
    const dial = (t, get, turn, fine, big) => { const v = h('b'); live.push(() => put(v, get())); return h('div.tf.dl', {}, this.repeat('−', t + ' down', n => turn(-(n > 12 ? big : fine))), h('div', {}, h('span', {}, t), v), this.repeat('+', t + ' up', n => turn(n > 12 ? big : fine))); };
    const time = tg('', () => a.cycleWarp()); live.push(() => put(time, `Time ${a.warp}×`));
    this.sh = h('aside.sh', { 'aria-label': 'More controls' }, h('div.hd', {}, h('b', {}, 'More'), h('button.x', { onclick: () => this.more() }, 'Close')), sec('View', VIEWS.slice(0, 6).map(v => tg(cap(v), () => a.setView(v), () => a.view === v, 1))),
      PILOT.includes(d.id) && [sec('Autopilot', tg('Autopilot', 'ap', () => A.on), tg('Heading', 'apHdg', () => A.lat === 'HDG'), tg('Navigation', 'apNav', () => A.lat === 'NAV'), tg('Altitude', 'apAlt', () => A.ver === 'ALT'), tg('Approach', 'apApp', () => A.app), tg('Auto-throttle', 'at', () => A.at)), dial('Heading', () => dir(A.hdg), n => { A.hdg = ((A.hdg + n) % 360 + 360) % 360; }, 1, 5), dial('Altitude', () => num(A.alt) + ' ft', n => { A.alt = clamp(A.alt + n, 0, 45000); }, 100, 500), dial('Speed', () => round(A.spd) + ' kt', n => { A.spd = clamp(A.spd + n, 40, 600); }, 1, 5)],
      sec('Aircraft', E > 0 && tg('Landing light', 'landLight', () => w.land), E > 0 && tg('Outside lights', 'lights', () => w.nav), E > 0 && tg('Panel lights', 'panelLight', () => w.panel), E > 0 && tg('De-ice', 'deice', () => w.deice), tg('Parking brake', 'park', () => w.park), d.hookP && tg('Hook', 'hook', () => f.ctl.hook), E > 0 && tg('Auto-start', 'autostart', () => y.autoT)),
      sec('Flight', tg('Map', 'map'), tg('Checklist', 'checklist', null, 1), tg('Look ahead', 'lookBack', null, 1), time, tg('Photo', 'photo'), tg('Restart', 'restart'), tg('Tilt to steer', () => this.steer(!this.tilt), () => this.tilt), this.canFull && tg('Full screen', () => this.full(!this.isFull), () => this.isFull))); for (const q of live) q(); a.ui.ov.append(this.sh);
  }

  // ---- tilt steering: hold the phone like a wheel. How it is held when this is switched on counts as level ----
  async steer(on) {
    const u = this.a.ui, T = this.T, again = () => { if (this.a.state === 'fly') this.a.ui.flying(); }; if (this.tilt) { removeEventListener('deviceorientation', this.tilt.f); this.tilt = null; T.r = T.p = 0; if (!on) { again(); return; } } if (!on) return;
    const D = window.DeviceOrientationEvent; if (!D) { u.toast('This device has no motion sensor', 'warn'); return; } if (D.requestPermission) try { if (await D.requestPermission() !== 'granted') throw 0; } catch { u.toast('The browser did not allow the motion sensor', 'warn'); return; }
    const t = this.tilt = { n: 0, e0: 0, r: 0, p: 0, sg: 1 }; t.f = e => {
      if (e.beta === null || e.gamma === null) return; const b = e.beta * PI / 180, g = e.gamma * PI / 180, A = (screen.orientation?.angle ?? window.orientation ?? 0) * PI / 180, x = -cos(b) * sin(g), y = sin(b), z = cos(b) * cos(g); // which way is up, seen by the device
      let sx = cos(A) * x - sin(A) * y, sy = sin(A) * x + cos(A) * y; if (t.A !== A) { t.A = A; t.n = 0; t.sg = sy < -0.25 ? -1 : 1; } sx *= t.sg; sy *= t.sg; const el = atan2(sy, z); if (t.n++ < 6) { t.e0 = t.n === 1 ? el : t.e0 + (el - t.e0) * 0.4; return; }
      let q = el - t.e0; q = q > PI ? q - 2 * PI : q < -PI ? q + 2 * PI : q; t.r += (clamp(asin(clamp(-sx, -1, 1)) / 0.5, -1, 1) - t.r) * 0.45; t.p += (clamp(q / 0.4, -1, 1) - t.p) * 0.45; if (T.on) { T.r = t.r; T.p = t.p; }
    }; addEventListener('deviceorientation', t.f); setTimeout(() => { if (this.tilt === t && !t.n) { this.steer(false); u.toast('This browser gives no motion data here', 'warn'); } }, 1500); again(); u.toast('Tilt to steer. This position is level');
  }
  // ---- the screen ----
  // window.skyboundApp is there in the Mac and Windows app only: its window goes full screen itself, which leaves Esc to the game
  get canFull() { return !!(window.skyboundApp || document.fullscreenEnabled || document.webkitFullscreenEnabled); } get isFull() { return window.skyboundApp ? skyboundApp.isFull() : !!(document.fullscreenElement || document.webkitFullscreenElement); }
  async full(on) { if (window.skyboundApp) { skyboundApp.full(on); return; } const e = document.documentElement, d = document; try { if (on && !this.isFull) { await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen()); if (this.a.touchDev) await screen.orientation?.lock?.('landscape'); else await navigator.keyboard?.lock?.(['Escape']); } else if (!on && this.isFull) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); } catch { } }
  async awake(on) { this.want = on; try { if (on && !this.lock && !document.hidden) { const l = await navigator.wakeLock?.request('screen'); if (!l) return; this.lock = l; l.addEventListener('release', () => { if (this.lock === l) this.lock = null; }); if (!this.want) l.release(); } else if (!on) await this.lock?.release(); } catch { } }
}
