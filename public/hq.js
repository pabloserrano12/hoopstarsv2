/* Sede del clan: las salas, lo que cuestan y lo que dan. Lo usan el navegador y el servidor. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HQ = Object.assign(factory(), root.HQ);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COST = [20, 60, 140, 260, 420], TOP = COST.length;
  // `gives(nivel)`: lo que da esa sala con ese nivel, dicho en una frase.
  const ROOMS = [
    { id: 'gym', name: 'Gimnasio', about: 'Entrenáis mejor: más XP del Hoop Pass en todos los partidos.', gives: (l) => '+' + l * 5 + ' % de XP' },
    { id: 'bank', name: 'Oficina', about: 'Los patrocinadores pagan: más monedas al acabar cada partido.', gives: (l) => '+' + l * 5 + ' % de monedas' },
    { id: 'store', name: 'Almacén', about: 'Cada día hay una caja con monedas para cada persona del clan.', gives: (l) => l * 40 + ' monedas al día' },
    { id: 'hall', name: 'Vestuario', about: 'Más taquillas: cabe más gente en el clan.', gives: (l) => 'Hasta ' + (20 + l * 2) + ' personas' },
    { id: 'war', name: 'Sala de guerra', about: 'Mejor botín: monedas extra para cada uno al ganar una guerra.', gives: (l) => '+' + l * 100 + ' monedas por guerra ganada' },
    { id: 'forge', name: 'Taller', about: 'Nuevos marcos para el escudo del clan. Se eligen en «Cambiar».', gives: (l) => ['Sin marcos', 'Marco de plata', 'Marco de oro', 'Marco con laurel', 'Marco de fuego', 'Marco galáctico'][l] },
  ];
  const BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  const SAY = ['¡Vamos, equipo!', '¡Buen partido!', '¿Jugamos en grupo?', '¡A por la guerra!', 'Estoy conectado', '¡Gracias por los ladrillos!', 'Mañana jugamos', '¡Bienvenida, gente nueva!', '¡Hemos ganado!', 'Necesitamos puntos', '¡Qué mate!', 'Hoy no puedo'];
  const DONATE = { coins: 200, bricks: 5, day: 3 };
  const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
  const levels = (v) => { const o = {}; for (const r of ROOMS) o[r.id] = int(v && v[r.id], TOP); return o; };
  const total = (lv) => ROOMS.reduce((s, r) => s + lv[r.id], 0), rank = (lv) => Math.min(6, Math.floor(total(lv) / 5));
  const RANKS = ['Solar vacío', 'Caseta', 'Local del barrio', 'Club', 'Sede', 'Gran sede', 'Palacio'];
  const need = (people) => 30 + 15 * Math.max(1, people);
  const perks = (lv) => ({ xp: lv.gym * 0.05, coins: lv.bank * 0.05, supply: lv.store * 40, cap: 20 + lv.hall * 2, war: lv.war * 100 });
  return { COST, TOP, ROOMS, BY_ID, SAY, DONATE, levels, total, rank, RANKS, need, perks };
});
