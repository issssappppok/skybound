// Pilot career: licences, money, hangar, logbook. Stored locally; export and import as text.
import { AIRCRAFT } from './aircraft.js'; import { LESSONS, MISSIONS } from './missions.js'; const KEY = 'skybound.v1';
// Browsers that block storage still remember the name of the window until the tab is closed, so settings and a running flight survive a restart of the page.
const mem = (() => { try { return window.name.startsWith('skybound{') ? JSON.parse(window.name.slice(8)) : {}; } catch { return {}; } })(), note = () => { try { window.name = Object.keys(mem).length ? 'skybound' + JSON.stringify(mem) : ''; } catch { } };
export const store = {
  get(k, d) { k = KEY + '.' + k; for (const f of [() => localStorage.getItem(k), () => mem[k]]) try { const v = f(); if (v) return JSON.parse(v); } catch { } return d; },
  set(k, v) { k = KEY + '.' + k; const t = JSON.stringify(v); try { localStorage.setItem(k, t); if (k in mem) { delete mem[k]; note(); } return true; } catch { } mem[k] = t; note(); return false; },
  del(k) { k = KEY + '.' + k; try { localStorage.removeItem(k); } catch { } if (k in mem) { delete mem[k]; note(); } }
};
const fresh = () => ({ v: 1, name: 'Pilot', money: 1500, lic: 0, hours: 0, landings: 0, best: 0, owned: ['c172'], lessons: {}, missions: {}, log: [], day: 1 });
export class Career {
  constructor() { this.d = { ...fresh(), ...store.get('career', {}) }; } save() { this.ok = store.set('career', this.d); }
  add(n) { this.d.money = Math.max(0, Math.round(this.d.money + n)); this.save(); }
  buyAt(id, p) { if (this.d.owned.includes(id) || this.d.money < p || AIRCRAFT[id].licence > this.d.lic) return false; this.d.money -= p; this.d.owned.push(id); this.save(); return true; }
  mission(m) { const d = this.d, id = m.d.id, r = {}; const win = m.status === 'win'; if (m.d.contract) { r.pay = win ? Math.round(m.d.pay * (0.5 + m.score / 140)) : 0; if (win) d.day++; } else { const L = m.lesson ? d.lessons : d.missions, o = L[id] || { n: 0, best: 0, stars: 0 }; o.n++; const first = !o.stars; if (win) { r.pay = Math.round(m.d.pay * (first ? 1 : 0.25) * (0.5 + m.score / 170)); r.record = m.score > o.best; o.best = Math.max(o.best, m.score); o.stars = Math.max(o.stars, m.stars); } L[id] = o; } d.money += r.pay || 0; const was = d.lic, has = (...a) => a.every(k => d.lessons[k]?.stars); if (d.lic < 1 && has('L1', 'L2', 'L3', 'L4')) d.lic = 1; if (d.lic < 2 && d.lic >= 1 && has('L6')) d.lic = 2; if (d.lic === 2 && has('L7')) d.lic = 3; if (d.lic === 3 && has('L8')) d.lic = 4; if (d.lic > was) r.lic = d.lic; this.save(); return r; }
  flight(e) { const d = this.d; d.hours += e.h; d.landings += e.lands; if (e.score) d.best = Math.max(d.best, e.score); d.log.unshift(e); d.log.length = Math.min(d.log.length, 60); this.save(); }
  export() { return btoa(unescape(encodeURIComponent(JSON.stringify(this.d)))); }
  import(t) { try { let s = t.trim(); if (s[0] !== '{') s = decodeURIComponent(escape(atob(s))); const o = JSON.parse(s); if (o.v !== 1 || !Array.isArray(o.owned) || !isFinite(o.money)) return false; const f = fresh(); for (const k in f) if (typeof o[k] === typeof f[k]) f[k] = o[k]; f.owned = f.owned.filter(a => AIRCRAFT[a]); if (!f.owned.includes('c172')) f.owned.unshift('c172'); this.d = f; this.save(); return true; } catch { return false; } }
  reset() { this.d = fresh(); this.save(); }
}
