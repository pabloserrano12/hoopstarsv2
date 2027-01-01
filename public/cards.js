/* Cromos: las cuentas que comparten el navegador y el servidor. Cada persona tiene el suyo y se consigue ganándole. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cards = Object.assign(factory(), root.Cards);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)), KEYS = ['m', 'w', 't', 'd', 'b', 'lv'];
  // Los últimos partidos: hn de baloncesto (ht triples, hd mates, hb tapones) y gn de cualquier deporte (gw ganados).
  const LATE = 10, LAST = ['hn', 'ht', 'hd', 'hb', 'gn', 'gw'];
  // `form`: { h: [[triples, mates, tapones]…], g: '110…' }, lo más nuevo al final.
  const form = (v) => { v = v && typeof v === 'object' ? v : {}; return { h: (Array.isArray(v.h) ? v.h : []).filter(Array.isArray).slice(-LATE).map((q) => [0, 1, 2].map((i) => int(q[i], 99))), g: String(v.g || '').replace(/[^01]/g, '').slice(-LATE) }; };
  function played(v, hoop, won, s) { const o = form(v); if (hoop) o.h.push([int(s.threes, 99), int(s.dunks, 99), int(s.blocks, 99)]); o.g += won ? '1' : '0'; return form(o); }
  const late = (v) => { const o = form(v), sum = (i) => o.h.reduce((a, q) => a + q[i], 0); return { hn: o.h.length, ht: sum(0), hd: sum(1), hb: sum(2), gn: o.g.length, gw: o.g.replace(/0/g, '').length }; };
  const clean = (v) => { v = v && typeof v === 'object' ? v : {}; const o = {}; for (const k of KEYS) o[k] = int(v[k], k === 'lv' ? 999 : 1e7); o.w = Math.min(o.w, o.m); for (const k of LAST) o[k] = int(v[k], k === 'hn' || k === 'gn' || k === 'gw' ? LATE : 999); o.gw = Math.min(o.gw, o.gn); return o; };
  // Tres números fáciles de entender (de 40 a 99) y la media. Cuentan los últimos 10 partidos, para que siempre se pueda subir o bajar;
  // mientras no hay 10, lo que falta se rellena con la media de antes.
  const curve = (n, good) => Math.round(40 + 59 * (1 - Math.exp(-n / good)));
  function rate(v) {
    const s = clean(v), n = s.m + 5, mix = (sum, had, old) => (sum + (LATE - had) * old) / LATE, shot = curve(mix(s.ht, s.hn, (s.t + 2) / n), 1.9), dunk = curve(mix(s.hd, s.hn, (s.d + 0.9) / n), 0.838), wall = curve(mix(s.hb, s.hn, (s.b + 0.8) / n), 0.628), win = 40 + 59 * mix(s.gw, s.gn, (s.w + 2) / n), xp = curve(s.lv, 24);
    return { shot, dunk, wall, avg: Math.min(99, Math.round((shot + dunk + wall) / 3 * 0.5 + Math.max(shot, dunk, wall) * 0.15 + win * 0.2 + xp * 0.15)) };
  }
  const TIERS = [{ id: 'bronce', name: 'Bronce', min: 0 }, { id: 'plata', name: 'Plata', min: 60 }, { id: 'oro', name: 'Oro', min: 70 }, { id: 'estrella', name: 'Estrella', min: 82 }];
  const tierOf = (avg) => TIERS.reduce((a, t) => (avg >= t.min ? t : a), TIERS[0]);
  // Repetir victoria contra la misma persona mejora tu cromo: normal, brillante y leyenda.
  const LOSE = 5; // si alguien te gana estas veces seguidas, pierdes su cromo hasta que le ganes
  const FINISH = [{ n: 1, name: 'Normal' }, { n: 3, name: 'Brillante' }, { n: 8, name: 'Leyenda' }];
  const finishOf = (k) => FINISH.reduce((a, f, i) => (k >= f.n ? i : a), -1), nextOf = (k) => FINISH.find((f) => f.n > k) || null;
  return { KEYS, LATE, LOSE, form, played, late, clean, rate, TIERS, tierOf, FINISH, finishOf, nextOf, PRIZE: 60 };
});
