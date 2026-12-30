/* Supervivencia: lo bueno que es cada rival. Cada uno falla y tarda en reaccionar la mitad que el anterior, y corre, salta y tira más, sin tope. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else root.SurvivalLevel = api; })(this, function () {
  'use strict';
  const mix = (a, b, u) => a + (b - a) * u;
  // Los especiales (5, 10, 15…) juegan como si estuvieran dos puestos más adelante.
  const special = (n) => n % 5 === 0, rank = (n) => n + (special(n) ? 2 : 0);
  function hard(n) {
    const r = rank(n), miss = Math.pow(0.5, r - 1), good = 1 - miss, up = r - 1, far = Math.min(110, up * 11); // miss: 1, 1/2, 1/4, 1/8… `far`: cada vez tira desde más lejos
    return {
      diff: 3, rank: r, miss,
      // Físico: crece siempre. El salto y el tapón, menos, para que el dibujo no se rompa.
      stats: { speed: 1 + Math.min(0.9, up * 0.06), jump: 1 + Math.min(0.12, up * 0.012), shoot: 1 + Math.min(0.8, up * 0.05), steal: 1 + Math.min(1.5, up * 0.13), block: 1 + Math.min(0.6, up * 0.04) },
      // Baloncesto: desde el segundo son más altos, te esperan más cerca al sacar y llegan a taponar hasta el tiro perfecto.
      size: r < 2 ? 1 : Math.min(1.75, 1.3 + (r - 2) * 0.05), wall: r < 2 ? 0.35 : 1 - miss * 0.3, press: r < 2 ? 140 : Math.max(62, 84 - (r - 2) * 6),
      charge: up * 1.3, // súper que se carga sola, por segundo
      style: { sharp: mix(0.35, 1, good), react: Math.max(0.017, 0.14 * miss), acc: 1 - 0.5 * miss, pS: 1.5, pB: mix(0.8, 1, good), pF: mix(0.3, 0.12, good), dash: mix(0.4, 0.95, good), dunk: mix(0.2, 0.1, good), watch: r < 2 ? 0.35 : 1 - miss * 0.2, bite: Math.max(0.3, 0.9 - up * 0.08), range: [mix(240, 303, good) + far, mix(420, 335, good) + far * 1.4] },
    };
  }
  // Lo aplica al partido: habilidades de la máquina y la carga de su súper.
  function apply(g, i, h) { const s = g.players[i].stats = Object.assign({}, g.players[i].stats); for (const k in h.stats) if (typeof s[k] === 'number') s[k] *= h.stats[k]; if ('shoot' in g.players[i]) { g.players[i].size = h.size; g.players[i].wall = h.wall; g.press = h.press; } }
  function tick(g, i, h, dt) { const p = g.players[i], k = 'meter' in p ? 'meter' : 'm'; if (g.phase === 'play' && !g.serve && p[k] < 100) p[k] = Math.min(100, p[k] + h.charge * dt); }
  return { hard, special, rank, apply, tick };
});
