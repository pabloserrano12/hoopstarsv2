/* Circuitos hechos por los jugadores: limpieza, comprobaciones y generador. Solo lógica: la usan el navegador y el servidor. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./cars.js'), require('./maker.js')); else root.Circuit = factory(root.Cars, root.Maker); })(this, function (Cars, Maker) {
  'use strict';
  const THEMES = { city: 'Ciudad de neón', coast: 'Costa del Sol', alps: 'Bosque alpino' }, BOX = { x: 350, z0: -10, z1: 370 }, MIN = 5, MAX = 18, WIDE = [7.6, 8.6, 10.5], RAIN = { city: 0.55, coast: 0.25, alps: 0.35 }, BASE = { city: 0, coast: 4, alps: 6 };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), num = (v, d) => (Number.isFinite(+v) ? +v : d), { hypot, round, abs, sin, cos } = Math;
  const START = [[-170, 10], [0, 10], [170, 10], [270, 70], [250, 190], [120, 220], [40, 310], [-110, 300], [-160, 200], [-270, 170], [-280, 60]];
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {}; const pts = (Array.isArray(v.pts) ? v.pts : []).slice(0, MAX).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [round(clamp(p[0], -BOX.x, BOX.x)), round(clamp(p[1], BOX.z0, BOX.z1))]);
    return { name: Maker.cleanName(v.name) || 'Mi circuito', theme: Object.prototype.hasOwnProperty.call(THEMES, v.theme) ? v.theme : 'city', wide: clamp(round(num(v.wide, 1)), 0, 2), hills: clamp(round(num(v.hills, 0)), 0, 2), pts: pts.length >= MIN ? pts : START.map((p) => p.slice()) };
  }
  // Lo que entiende cars.js. La altura sale sola de la posición: colinas suaves que siempre casan al cerrar la vuelta.
  function def(c) {
    const h = [0, 5, 11][c.hills], y = (x, z) => BASE[c.theme] + h * (1 + 0.6 * sin(x / 118 + 0.6) + 0.4 * cos(z / 92));
    return { name: c.name, text: 'Circuito de un jugador', rain: RAIN[c.theme], theme: c.theme, pts: c.pts.map(([x, z]) => [x, z, h ? y(x, z) : BASE[c.theme], WIDE[c.wide]]) };
  }
  // Problemas del trazado: { bad: [índices de muestra], why }. Vacío si se puede correr.
  function check(c) {
    const T = Cars.build('check', def(c)), S = T.S, n = T.n, bad = new Set(), room = WIDE[c.wide] * 2 + 9, out = []; let tight = false, near = false;
    if (T.len < 500) out.push('Es muy corto: aleja los puntos.'); if (T.len > 3600) out.push('Es muy largo: acerca los puntos.');
    for (let i = 0; i < n; i++) if (abs(S[i].k) > 1 / (WIDE[c.wide] + 5)) { bad.add(i); tight = true; }
    for (let i = 0; i < n; i += 3) for (let j = i + 3; j < n; j += 3) { const along = Math.min(j - i, n - j + i) * T.step; if (along > room * 1.9 && hypot(S[i].x - S[j].x, S[i].z - S[j].z) < room) { bad.add(i); bad.add(j); near = true; } }
    if (tight) out.push('Hay una curva demasiado cerrada.'); if (near) out.push('Dos tramos se cruzan o van muy pegados.');
    return { ok: !out.length, why: out[0] || '', bad: [...bad], T };
  }
  // Un circuito al azar que siempre se puede correr.
  function random(rnd) {
    rnd = rnd || Math.random; const ids = Object.keys(THEMES);
    for (let k = 0; k < 60; k++) {
      const n = 8 + Math.floor(rnd() * 5), a0 = rnd() * 6.28, pts = []; for (let i = 0; i < n; i++) { const a = a0 + (i + (rnd() - 0.5) * 0.5) / n * 6.283, r = 0.5 + rnd() * 0.5; pts.push([cos(a) * r * 340, 180 + sin(a) * r * 182]); }
      const c = normalize({ name: 'Mi circuito', theme: ids[Math.floor(rnd() * 3)], wide: Math.floor(rnd() * 3), hills: Math.floor(rnd() * 3), pts }); if (check(c).ok) return c;
    }
    return normalize({});
  }
  // Registra el circuito para poder correr en él. Devuelve su nombre interno.
  const use = (c, id) => Cars.custom(id, def(normalize(c)));
  return { THEMES, BOX, MIN, MAX, WIDE, normalize, def, check, random, use, isCode: Maker.isCode };
});
