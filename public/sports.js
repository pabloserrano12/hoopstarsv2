/* Los deportes del juego, en un solo sitio: nombres, iconos y qué se juega en cada ronda de un torneo con varios.
   Lo usan el navegador y el servidor. Para añadir uno nuevo basta con ponerlo en LIST. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sports = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LIST = {
    basketball: { icon: '🏀', name: 'Baloncesto', low: 'baloncesto' },
    football: { icon: '⚽', name: 'Fútbol', low: 'fútbol' },
    volley: { icon: '🏐', name: 'Voleibol', low: 'voleibol' },
    turbo: { icon: '🚙', name: 'Turbogol', low: 'turbogol' },
    race: { icon: '🏎️', name: 'Carreras', low: 'carreras' },
  };
  const IDS = Object.keys(LIST), of = (id) => (IDS.includes(id) ? id : 'basketball'), any = (list) => list[Math.floor(Math.random() * list.length)];
  // Varios deportes en un torneo: como poco dos distintos. Devuelve null si la lista no vale.
  function mix(list) { const out = Array.isArray(list) ? [...new Set(list)].filter((s) => IDS.includes(s)) : []; return out.length > 1 ? out : null; }
  // Los mixtos de antes (una pareja fija) siguen funcionando.
  const OLD = { mixed: ['football', 'basketball'], mixed_bc: ['race', 'basketball'], mixed_fc: ['race', 'football'] };
  const names = (list) => { const n = list.map((s) => LIST[s].low); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1]; };
  return { LIST, IDS, of, any, mix, OLD, names };
});
