/* Movimiento seguido. Los partidos avanzan a pasos fijos de 1/60 s, pero la pantalla no va siempre a ese compás (120 o 144 Hz, o un fotograma
   que llega tarde): sin esto, unos fotogramas moverían a los jugadores y otros no, y eso se ve como un temblor aunque sobren fotogramas.
   - mark/blend: se enseña el punto intermedio entre el paso anterior y el actual.
   - pace: en pantallas rápidas, si el equipo no llega a todos los refrescos, se dibuja uno de cada dos (o tres) con ritmo constante. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Smooth = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TAU = Math.PI * 2, FAR = 60, turn = (d) => d - Math.round(d / TAU) * TAU;
  // Dónde estaba todo antes de dar el paso.
  const spot = (o) => [o.x, o.y, o.a, o.r];
  const mark = (g) => ({ p: g.players.map(spot), b: spot(g.ball), k: g.keepers ? g.keepers.map(spot) : null });
  // `u`: 0 el paso anterior, 1 el actual. Los saltos grandes (sacar de centro, aparecer en otro sitio) no se suavizan.
  function pull(o, was, u, spin) {
    if (!o || !was) return; const dx = o.x - was[0], dy = o.y - was[1]; if (!(Math.abs(dx) < FAR && Math.abs(dy) < FAR)) return;
    o.x -= dx * (1 - u); o.y -= dy * (1 - u); if (spin && Number.isFinite(o[spin]) && Number.isFinite(was[spin === 'a' ? 2 : 3])) o[spin] -= turn(o[spin] - was[spin === 'a' ? 2 : 3]) * (1 - u);
  }
  function blend(s, was, u, turbo) {
    if (!was || !(u < 1) || was.p.length !== s.p.length) return s; u = Math.max(0, u);
    s.p.forEach((p, i) => pull(p, was.p[i], u, turbo ? 'a' : '')); pull(s.b, was.b, u, turbo ? 'r' : ''); if (was.k && s.keepers) s.keepers = s.keepers.map((k, i) => { const q = Object.assign({}, k); pull(q, was.k[i], u); return q; });
    return s;
  }
  // Coches: se colocan en el punto intermedio solo para dibujarlos y luego se dejan como estaban.
  const KEYS = ['x', 'y', 'z', 'h'], markCars = (cars) => cars.map((c) => KEYS.map((k) => c[k]));
  function cars(list, was, u, which) {
    if (!was || !(u < 1)) return () => {}; u = Math.max(0, u); const real = [];
    list.forEach((c, i) => { const w = was[i]; if (!w || (which != null && which !== i) || Math.hypot(c.x - w[0], c.z - w[2]) > 8) return; real.push([c, KEYS.map((k) => c[k])]); KEYS.forEach((k, j) => { const d = c[k] - w[j]; if (Number.isFinite(d)) c[k] -= (k === 'h' ? turn(d) : d) * (1 - u); }); });
    return () => { for (const [c, v] of real) KEYS.forEach((k, j) => { c[k] = v[j]; }); };
  }

  // Ritmo. `skip(ms)` se llama en cada refresco de la pantalla y dice si este se deja pasar sin dibujar.
  function pace() {
    let last = 0, drawn = 0, nth = 1, beat = 0, gaps = [], n = 0, late = 0, again = 0, wait = 180000; const o = { skip, get nth() { return nth; }, get hz() { return base ? 1000 / base : 0; } }; let base = 0;
    function skip(ms) {
      if (!api.steady) return false; // para medir sin límite
      const d = ms - last; last = ms; if (d > 0 && d < 250) { gaps.push(d); if (gaps.length > 90) { gaps.sort((a, b) => a - b); base = gaps[9]; gaps = []; } }
      if (nth > 1 && again && ms > again) { nth = 1; again = 0; n = late = 0; } // por si solo fue un mal rato
      if (nth > 1 && ++beat % nth) return true;
      if (base && base < 11.5) { const g = ms - drawn; if (g < 250) { n++; if (g > base * (nth + 0.6)) late++; } if (n >= 90) { if (late > 11 && 1000 / (base * (nth + 1)) > 57) { nth++; again = ms + wait; wait = Math.min(wait * 3, 3600000); } n = late = 0; } }
      drawn = ms; return false;
    }
    return o;
  }
  const api = { mark, blend, markCars, cars, pace, steady: true }; return api;
});
