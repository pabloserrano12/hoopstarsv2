/* Jefes finales: quiénes son, sus fases, su dificultad y sus premios. Solo datos y lógica. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.Bosses = factory(root.Sim);
})(this, function (Sim) {
  const ph = (every, attacks, more) => Object.assign({ every, attacks }, more);
  const st = (react, range, dunk, pS, acc, more) => Object.assign({ react, range, dunk, pS, pB: 0.5, pF: 0.1, dash: 0.3, acc }, more);
  const TIME = 120;
  // hp: puntos que hay que meterle · hearts: puntos que aguantas tú · boost: fuerza física
  const LIST = [
    { id: 'muelle', name: 'Don Muelle', tag: 'El juguete que nunca se cansa', venue: 'street', color: '#ff7a3d', hp: 12, hearts: 16, size: 1.45, boost: 0.88, item: 'trail:springs', tip: 'Salta por encima de las ondas. Los muelles también te sirven a ti.',
      items: [{ k: 'spring', x: 330 }, { k: 'spring', x: 630 }], ai: st(0.2, [140, 260], 0.1, 0.5, 0.2), phases: [ph(7.5, ['stomp']), ph(6.5, ['stomp', 'coils']), ph(5, ['stomp', 'coils'])] },
    { id: 'ventisca', name: 'Capitana Ventisca', tag: 'Congela hasta el marcador', venue: 'arena', color: '#5fd0ff', hp: 13, hearts: 16, size: 1.4, boost: 0.9, item: 'ball:ice', tip: 'En el hielo se frena antes de llegar. Muévete siempre después de que lance.',
      ai: st(0.17, [200, 340], 0, 0.6, 0.22), phases: [ph(7, ['snow']), ph(6, ['snow', 'freeze', 'icicles']), ph(5, ['icicles', 'gale', 'snow'])] },
    { id: 'krako', name: 'Krako', tag: 'Ocho brazos y ninguno quieto', venue: 'beach', color: '#b057e0', hp: 14, hearts: 16, size: 1.55, boost: 0.92, item: 'pet:octopus', tip: 'Cuando el suelo burbujee, apártate o salta. Protege el balón: roba mucho.',
      ai: st(0.15, [130, 280], 0.15, 1.6, 0.22), phases: [ph(6.5, ['tentacle']), ph(6, ['tentacle', 'ink']), ph(4.8, ['tentacle', 'ink'])] },
    { id: 'robot', name: 'RX-9000', tag: 'Error 404: piedad no encontrada', venue: 'rooftop', color: '#8fa7c4', hp: 15, hearts: 16, size: 1.55, boost: 0.95, item: 'hat:robot', tip: 'La línea roja avisa del láser. Con los drones, salta.',
      ai: st(0.12, [220, 380], 0.05, 0.8, 0.3), phases: [ph(6.5, ['laser']), ph(5.8, ['laser', 'drones']), ph(4.6, ['laser', 'sweep', 'drones'])] },
    { id: 'mago', name: 'Mago Mirlo', tag: 'Ahora lo ves, ahora pierdes', venue: 'arena', color: '#7a4be0', hp: 16, hearts: 14, size: 1.4, boost: 0.97, item: 'hat:tophat', tip: 'Si todo va al revés, para un segundo y piensa. Dura muy poco.',
      items: [{ k: 'portal', x: 200, y: 400, x2: 760, y2: 400 }], ai: st(0.11, [180, 360], 0.1, 0.9, 0.32, { pF: 0.5 }), phases: [ph(6.5, ['cards']), ph(5.8, ['cards', 'invert', 'vanish']), ph(4.6, ['cards', 'invert', 'hoops', 'vanish'])] },
    { id: 'sombra', name: 'Tu Sombra', tag: 'Conoce todos tus trucos', venue: 'rooftop', color: '#3b3f66', hp: 16, hearts: 14, size: 1.25, boost: 1, mirror: true, item: 'trail:shadow', tip: 'Juega como tú. Haz justo lo que nunca haces.',
      rules: { dark: 1 }, ai: st(0.09, [200, 360], 0.15, 1.2, 0.36), phases: [ph(6.5, ['slash']), ph(5.6, ['slash', 'vanish']), ph(4.6, ['slash', 'vanish', 'laser'])] },
    { id: 'golem', name: 'Golem Magma', tag: 'Se toma las derrotas a pecho', venue: 'volcano', color: '#ff5a1f', hp: 18, hearts: 14, size: 1.75, boost: 0.98, item: 'pet:golem', tip: 'Cuando el suelo es lava, sube a una plataforma o salta en el último momento.',
      items: [{ k: 'platform', x: 270, y: 370, w: 140 }, { k: 'platform', x: 690, y: 370, w: 140 }], ai: st(0.1, [120, 240], 0.4, 0.9, 0.36), phases: [ph(6.2, ['lava']), ph(5.4, ['lava', 'meteors']), ph(4.6, ['lava', 'meteors', 'floor'])] },
    { id: 'abeja', name: 'Reina Abeja', tag: 'Todo el enjambre juega con ella', venue: 'beach', color: '#f6b51e', hp: 18, hearts: 14, size: 1.45, boost: 0.98, item: 'pet:bee', tip: 'Las abejas vuelan bajo: salta. La miel te frena, rodéala.',
      ai: st(0.1, [200, 330], 0.05, 1, 0.33, { dash: 0.7 }), phases: [ph(6, ['bees']), ph(5.2, ['bees', 'honey']), ph(4.2, ['bees', 'honey'])] },
    { id: 'rex', name: 'Astro-Rex', tag: 'Se extinguió. No le gustó.', venue: 'space', color: '#42c98a', hp: 20, hearts: 14, size: 1.7, boost: 1.02, item: 'ball:planet', tip: 'Con poca gravedad todo flota. Aléjate del agujero negro corriendo.',
      rules: { gravity: 0.6, jump: 0.86 }, ai: st(0.08, [150, 320], 0.3, 1.2, 0.44), phases: [ph(5.8, ['meteors']), ph(5.2, ['meteors', 'hole']), ph(4.4, ['meteors', 'hole', 'stomp'])] },
    { id: 'supremo', name: 'Árbitro Supremo', tag: 'Las normas soy yo', venue: 'arena', color: '#ffd34d', hp: 24, hearts: 14, size: 1.6, boost: 1.05, item: 'hat:laurel', tip: 'Usa todo lo que has aprendido. Guarda la SUPER para la última fase.',
      ai: st(0.07, [200, 380], 0.2, 1.3, 0.45, { pB: 0.7 }), phases: [ph(5.4, ['foul', 'cards']), ph(4.8, ['foul', 'laser', 'invert', 'stomp']), ph(4.2, ['foul', 'sweep', 'meteors', 'hoops', 'tentacle'])] },
  ];
  const DRESS = { muelle: ['#e6edf7', '#ff7a3d', '#ffd34d'], ventisca: ['#d8f1ff', '#2f7fc0', '#aeeaff'], krako: ['#a953dd', '#5b1f86', '#ffc2ef'], robot: ['#a9bdd6', '#5c708f', '#ff3b3b'], mago: ['#f3d3b4', '#2a1658', '#d8315b'], sombra: ['#15132b', '#15132b', '#6f55e8'], golem: ['#5a4646', '#3a2c2c', '#ff8a1a'], abeja: ['#f6b51e', '#1b1b1b', '#fff0a8'], rex: ['#42c98a', '#2a8f60', '#ffd34d'], supremo: ['#f0c8a0', '#14161f', '#ffd34d'] };
  for (const b of LIST) [b.skin, b.c1, b.accent] = DRESS[b.id];
  const BY_ID = Object.fromEntries(LIST.map((b) => [b.id, b]));
  const coinsOf = (i) => 200 + i * 60, AGAIN = 40;
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {}; const out = {};
    for (const b of LIST) { const s = Math.floor(Number(v[b.id]) || 0); if (s >= 1) out[b.id] = Math.min(3, s); }
    return out;
  }
  const unlocked = (save, i) => i === 0 || !!save[LIST[i - 1].id];
  const total = (save) => LIST.reduce((a, b) => a + (save[b.id] || 0), 0);
  const stars = (boss, taken, left) => 1 + (taken <= boss.hearts / 2 ? 1 : 0) + (left >= 60 ? 1 : 0);
  // Opciones para sim.createGame.
  function setup(boss, me, difficulty) {
    const look = boss.mirror ? Object.assign({}, me, { name: boss.name, team: 4, customization: Sim.normalizeCustomization(Object.assign({}, me.customization, { skin: boss.skin, hair: boss.skin, accent: boss.accent, identity: { c1: boss.c1, c2: boss.accent } })) }) : { name: boss.name, char: 0, team: 4, customization: Sim.normalizeCustomization({ hairStyle: 'shaved', skin: boss.skin, accent: boss.accent, identity: { c1: boss.c1, c2: boss.accent, number: 99 } }) };
    return { foe: Object.assign(look, { boss: boss.id, size: boss.size, tagline: boss.tag }), rules: Object.assign({}, boss.rules), world: { items: boss.items, rules: boss.rules }, ai: boss.ai, boost: boss.boost, time: TIME, difficulty };
  }
  return { LIST, BY_ID, TIME, normalize, unlocked, total, stars, coinsOf, AGAIN, setup };
});
