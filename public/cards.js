/* Cromos: las cuentas que comparten el navegador y el servidor. Cada persona tiene el suyo y se consigue ganándole. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cards = Object.assign(factory(), root.Cards);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)), KEYS = ['m', 'w', 't', 'd', 'b', 'lv'];
  // Los últimos partidos: hn de baloncesto (ht triples, hd mates, hb tapones) y gn también de baloncesto (gw ganados).
  const LATE = 10, LAST = ['hn', 'ht', 'hd', 'hb', 'gn', 'gw'];
  // `form`: { h: [[triples, mates, tapones]…], g: '110…' }, lo más nuevo al final.
  const form = (v) => { v = v && typeof v === 'object' ? v : {}; return { h: (Array.isArray(v.h) ? v.h : []).filter(Array.isArray).slice(-LATE).map((q) => [0, 1, 2].map((i) => int(q[i], 99))), g: String(v.g || '').replace(/[^01]/g, '').slice(-LATE) }; };
  function played(v, hoop, won, s) { const o = form(v); if (!hoop) return o; o.h.push([int(s.threes, 99), int(s.dunks, 99), int(s.blocks, 99)]); o.g += won ? '1' : '0'; return form(o); }
  const late = (v) => { const o = form(v), sum = (i) => o.h.reduce((a, q) => a + q[i], 0); return { hn: o.h.length, ht: sum(0), hd: sum(1), hb: sum(2), gn: o.g.length, gw: o.g.replace(/0/g, '').length }; };
  const clean = (v) => { v = v && typeof v === 'object' ? v : {}; const o = {}; for (const k of KEYS) o[k] = int(v[k], k === 'lv' ? 999 : 1e7); o.w = Math.min(o.w, o.m); for (const k of LAST) o[k] = int(v[k], k === 'hn' || k === 'gn' || k === 'gw' ? LATE : 999); o.gw = Math.min(o.gw, o.gn); return o; };
  // Tres números fáciles de entender (de 40 a 99) y la media. Cuentan los últimos 10 partidos, para que siempre se pueda subir o bajar;
  // mientras no hay 10, lo que falta se rellena con la media de antes.
  const curve = (n, good) => Math.round(40 + 59 * (1 - Math.exp(-n / good)));
  const GOOD = { shot: 1.9, dunk: 0.838, wall: 0.628 }; // cuanto más bajo, menos hay que hacer por partido para subir
  // Lo que cuenta de cada cosa, ya por partido. `win` va de 0 a 1.
  function pace(v) { const s = clean(v), n = s.m + 5, mix = (sum, had, old) => (sum + (LATE - had) * old) / LATE; return { shot: mix(s.ht, s.hn, (s.t + 2) / n), dunk: mix(s.hd, s.hn, (s.d + 0.9) / n), wall: mix(s.hb, s.hn, (s.b + 0.8) / n), win: mix(s.gw, s.gn, (s.w + 2) / n), lv: s.lv }; }
  function rate(v) {
    const p = pace(v), shot = curve(p.shot, GOOD.shot), dunk = curve(p.dunk, GOOD.dunk), wall = curve(p.wall, GOOD.wall), win = 40 + 59 * p.win, xp = curve(p.lv, 24);
    return { shot, dunk, wall, avg: Math.min(99, Math.round((shot + dunk + wall) / 3 * 0.5 + Math.max(shot, dunk, wall) * 0.15 + win * 0.2 + xp * 0.15)) };
  }
  // Por qué tienes esa nota: lo que haces por partido, la siguiente meta y cuánto hay que hacer para llegar.
  function explain(v) {
    const p = pace(v), r = rate(v), rows = ['shot', 'dunk', 'wall'].map((k) => { const goal = r[k] >= 99 ? 0 : r[k] >= 90 ? 99 : Math.floor(r[k] / 10) * 10 + 10; let need = Math.ceil(p[k] * 10) / 10; while (goal && curve(need, GOOD[k]) < goal) need = Math.round(need * 10 + 1) / 10; return { k, score: r[k], now: Math.round(p[k] * 10) / 10, goal, need }; });
    const next = TIERS.find((t) => t.min > r.avg) || null; return { avg: r.avg, rows, win: Math.round(p.win * 100), lv: p.lv, next: next && { name: next.name, left: next.min - r.avg } };
  }
  const TIERS = [{ id: 'bronce', name: 'Bronce', min: 0 }, { id: 'plata', name: 'Plata', min: 60 }, { id: 'oro', name: 'Oro', min: 70 }, { id: 'estrella', name: 'Estrella', min: 82 }];
  const tierOf = (avg) => TIERS.reduce((a, t) => (avg >= t.min ? t : a), TIERS[0]);
  // Repetir victoria contra la misma persona mejora tu cromo: normal, brillante y leyenda.
  const LOSE = 5; // si alguien te gana estas veces seguidas, pierdes su cromo hasta que le ganes
  const FINISH = [{ n: 1, name: 'Normal' }, { n: 3, name: 'Brillante' }, { n: 8, name: 'Leyenda' }];
  const finishOf = (k) => FINISH.reduce((a, f, i) => (k >= f.n ? i : a), -1), nextOf = (k) => FINISH.find((f) => f.n > k) || null;
  return { KEYS, LATE, LOSE, form, played, late, explain, clean, rate, TIERS, tierOf, FINISH, finishOf, nextOf, PRIZE: 60 };
});
