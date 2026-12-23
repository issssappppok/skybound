// Phone graphics are a build of their own of the same world: shorter shaders, simpler shapes, smaller textures, far fewer draw calls.
// The choice is made once, before anything is built. Settings can cross the line later; that restarts the page and brings the flight back.
const W = typeof window === 'undefined' ? null : window; const saved = () => { for (const f of [() => localStorage.getItem('skybound.v1.settings'), () => JSON.parse(W.name.slice(8))['skybound.v1.settings']]) try { const v = f(); if (v) return JSON.parse(v); } catch { } return {}; };
export const touchDev = !!W && matchMedia('(pointer: coarse)').matches;
export const LITE = !!W && (q => q === 'phone' || (!q || q === 'auto') && touchDev)(saved().quality);
