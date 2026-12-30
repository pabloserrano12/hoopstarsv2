/* Cromos: las cuentas que comparten el navegador y el servidor. Cada persona tiene el suyo y se consigue ganándole. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cards = Object.assign(factory(), root.Cards);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)), KEYS = ['m', 'w', 't', 'd', 'b', 'lv'];
  const clean = (v) => { v = v && typeof v === 'object' ? v : {}; const o = {}; for (const k of KEYS) o[k] = int(v[k], k === 'lv' ? 999 : 1e7); o.w = Math.min(o.w, o.m); return o; };
  // Tres números fáciles de entender (de 40 a 99) y la media. Van por partido, para que jugar mucho no lo sea todo; con pocos partidos se queda cerca de la mitad.
  const curve = (n, good) => Math.round(40 + 59 * (1 - Math.exp(-n / good)));
  function rate(v) {
    const s = clean(v), n = s.m + 5, shot = curve((s.t + 2) / n, 1.9), dunk = curve((s.d + 1.5) / n, 1.4), wall = curve((s.b + 1.5) / n, 1.2), win = 40 + 59 * (s.w + 2) / (s.m + 5), xp = curve(s.lv, 24);
    return { shot, dunk, wall, avg: Math.min(99, Math.round((shot + dunk + wall) / 3 * 0.5 + Math.max(shot, dunk, wall) * 0.15 + win * 0.2 + xp * 0.15)) };
  }
  const TIERS = [{ id: 'bronce', name: 'Bronce', min: 0 }, { id: 'plata', name: 'Plata', min: 60 }, { id: 'oro', name: 'Oro', min: 70 }, { id: 'estrella', name: 'Estrella', min: 82 }];
  const tierOf = (avg) => TIERS.reduce((a, t) => (avg >= t.min ? t : a), TIERS[0]);
  // Repetir victoria contra la misma persona mejora tu cromo: normal, brillante y leyenda.
  const FINISH = [{ n: 1, name: 'Normal' }, { n: 3, name: 'Brillante' }, { n: 8, name: 'Leyenda' }];
  const finishOf = (k) => FINISH.reduce((a, f, i) => (k >= f.n ? i : a), -1), nextOf = (k) => FINISH.find((f) => f.n > k) || null;
  return { KEYS, clean, rate, TIERS, tierOf, FINISH, finishOf, nextOf, PRIZE: 60 };
});
