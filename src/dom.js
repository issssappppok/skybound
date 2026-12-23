// One line of HTML in, one element out: h('button.go', { onclick }, 'Fly').
export const h = (t, a = {}, ...k) => {
  const [tag, ...c] = t.split('.'), e = document.createElement(tag || 'div'); if (c.length) e.className = c.join(' ');
  for (const n in a) { const v = a[n]; if (v === null || v === undefined || v === false) continue; if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else if (n === 'html') e.innerHTML = v; else if (n === 'value' || n === 'checked' || n === 'disabled') e[n] = v; else e.setAttribute(n, v === true ? '' : v); }
  for (const q of k.flat(9)) if (q !== null && q !== undefined && q !== false) e.append(q.nodeType ? q : document.createTextNode(q)); return e;
};
