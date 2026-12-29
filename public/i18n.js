/* Idiomas. El juego está escrito en español; en inglés, todo lo que llega a la pantalla (página y lienzos) pasa por el diccionario de en.js.
   Lo que vaya dentro de un elemento con translate="no" se deja tal cual (chat, nombres). */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else { root.I18n = api; api.start(); } })(this, function () {
  'use strict';
  const NUM = '(\\d[\\d.,]*\\d|\\d)', letters = /\p{L}/u, ord = (v) => { const n = parseInt(v, 10); if (!Number.isFinite(n)) return v; const t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'); };
  const EDGE = /^([^\p{L}\p{N}{}#¡¿«(+]*)([\s\S]*?)([\s:·→]*)$/u, lone = (s) => s.toUpperCase() === s && s.toLowerCase() !== s;
  // words: { español: inglés }. Devuelve la función que traduce un texto.
  function translator(words, miss) {
    const exact = new Map(), low = new Map(), forms = [], cache = new Map(), known = new Set(Object.values(words)), bits = new Map();
    const learn = (k, v) => {
      if (!exact.has(k)) exact.set(k, v); if (!low.has(k.toLowerCase())) low.set(k.toLowerCase(), v);
      if (/\{\}|#/.test(k) && (k.match(/\p{L}/gu) || []).length > 1) { const src = '^' + k.split(/(\{\}|#)/).map((p) => (p === '{}' ? '([\\s\\S]*?)' : p === '#' ? NUM : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('') + '$'; forms.push({ n: k.replace(/\{\}|#/g, '').length, re: new RegExp(src, 'u'), any: new RegExp(src, 'iu'), v }); }
    };
    for (const k in words) learn(k, words[k]);
    for (const k in words) { const a = EDGE.exec(k), b = EDGE.exec(words[k]); if (a && b && a[2] !== k && a[2].length > 1 && a[1].trim() === b[1].trim() && !exact.has(a[2])) learn(a[2], b[2]); } // sin el dibujo de delante, que a veces va aparte
    for (const k in words) if (k.includes('{}')) { const a = k.split('{}'), b = words[k].split(/\{\}|\{o\}/); if (a.length === b.length) a.forEach((x, i) => { const p = x.trim(); if (p.length > 2 && letters.test(p) && !/#/.test(p) && !exact.has(p) && b[i].trim()) bits.set(p, b[i].trim()); }); } // trozos entre teclas o iconos
    forms.sort((a, b) => b.n - a.n);
    const fill = (v, got) => { let i = 0; return v.replace(/\{\}|\{o\}|#/g, (m) => { const g = got[i++]; return g == null ? '' : m === '{o}' ? ord(g) : m === '#' ? num(g) : t(g); }); };
    const num = (g) => (/^\d+,\d{1,2}$/.test(g) ? g.replace(',', '.') : g);
    function look(s) {
      if (/^[+−-]?\d+(:\d\d)?,\d{1,2}$/.test(s)) return s.replace(',', '.'); const o = /^(\d+)\.?[ºª]$/.exec(s); if (o) return ord(o[1]); if (!letters.test(s)) return s;
      const hash = s.replace(/\d+/g, '#'), nums = s.match(/\d+/g) || []; let v = exact.get(s); if (v == null) v = exact.get(hash); if (v != null) return fill(v, nums);
      v = low.get(hash.toLowerCase()); if (v != null) { const out = fill(v, nums); return lone(s) ? out.toUpperCase() : lone(out) ? out.toLowerCase() : out; } return null;
    }
    function deep(s) {
      let r = look(s); if (r != null) return r; const quo = /^«([^«»]+)»$/.exec(s); if (quo) return '“' + t(quo[1]) + '”'; const e = EDGE.exec(s); if (e && e[2] !== s && e[2]) { r = look(e[2]); if (r != null) return e[1] + r + e[3]; }
      for (const k of ['re', 'any']) for (const f of forms) { const m = f[k].exec(s); if (m) { const out = fill(f.v, m.slice(1)); return lone(s) ? out.toUpperCase() : out; } }
      if (bits.has(s)) return bits.get(s);
      if (e && e[2] !== s && e[2]) { const inner = deep(e[2]); if (inner !== e[2]) return e[1] + inner + e[3]; }
      for (const cut of [' · ', '\n', ': ', '. ', ', ']) if (s.includes(cut)) { const a = s.split(cut), b = a.map(t); if (b.some((x, i) => x !== a[i])) return b.join(cut); }
      return s;
    }
    function t(text) {
      if (typeof text !== 'string' || text.length > 600) return text; const s = text.trim(); if (!s) return text; let r = cache.get(s);
      if (r == null) { const flat = s.replace(/\s+/g, ' '); r = deep(flat); if (r === flat) { r = s; if (miss && letters.test(s) && !known.has(s)) miss(s); } if (cache.size > 6000) cache.clear(); cache.set(s, r); }
      return r === s ? text : text.replace(s, () => r);
    }
    return t;
  }

  const api = { lang: 'es', t: (s) => s, translator, ord, start };
  function pick() { try { const v = localStorage.getItem('hoopstars.lang'); if (v === 'es' || v === 'en') return v; } catch (e) { /* sin guardar */ } return (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'es']).some((l) => /^(es|ca|gl|eu|ast|oc)\b/i.test(l)) ? 'es' : 'en'; }
  function start() {
    api.lang = pick(); api.set = (v) => { try { localStorage.setItem('hoopstars.lang', v); } catch (e) { /* sin guardar */ } location.reload(); };
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('langSel'); if (el) { el.value = api.lang; el.addEventListener('change', () => api.set(el.value)); } });
    if (api.lang !== 'en') return;
    const html = document.documentElement, src = document.querySelector('meta[name="en-src"]').content, link = document.querySelector('link[rel="manifest"]'); html.lang = 'en'; if (link) link.href = 'manifest-en.webmanifest';
    api.ready = () => {
      if (!window.EN) return; const lost = new Set(); api.lost = lost; const t = api.t = translator(window.EN, (s) => { if (lost.size < 3000) lost.add(s); }), ATTR = ['title', 'aria-label', 'placeholder', 'alt', 'label'], mine = new WeakMap();
      const keep = (el) => !!(el && el.closest && el.closest('[translate="no"],script,style,textarea'));
      const text = (n) => { const v = n.data; if (mine.get(n) === v || !v.trim() || keep(n.parentElement)) return; const r = t(v); mine.set(n, r); if (r !== v) n.data = r; };
      const attrs = (el) => { for (const a of ATTR) { const v = el.getAttribute(a); if (v && !keep(el)) { const r = t(v); if (r !== v) el.setAttribute(a, r); } } };
      const tree = (n) => { if (n.nodeType === 3) return text(n); if (n.nodeType !== 1) return; attrs(n); const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); for (let x = w.nextNode(); x; x = w.nextNode()) if (x.nodeType === 3) text(x); else attrs(x); };
      tree(html); new MutationObserver((list) => { for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(tree); else if (m.type === 'characterData') text(m.target); else attrs(m.target); }).observe(html, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
      for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C) for (const f of ['fillText', 'strokeText', 'measureText']) { const was = C.prototype[f]; C.prototype[f] = function (s, ...rest) { return was.call(this, typeof s === 'string' ? t(s) : s, ...rest); }; }
      for (const f of ['confirm', 'alert', 'prompt']) { const was = window[f]; window[f] = (s, ...rest) => was.call(window, t(s), ...rest); }
      for (const [o, f] of [[Number.prototype, 'toLocaleString'], [Date.prototype, 'toLocaleString'], [Date.prototype, 'toLocaleDateString'], [Date.prototype, 'toLocaleTimeString']]) { const was = o[f]; o[f] = function (l, opt) { return was.call(this, /^es/.test(l || '') ? 'en-GB' : l, opt); }; }
    };
    document.write('<script src="' + src + '"><\/script><script>I18n.ready()<\/script>'); // antes de pintar nada, para que no se vea en español
  }
  return api;
});
