/* Modo carrera: divisiones, jornadas, clasificación, entrenamiento y patrocinadores.
   Solo lógica y textos (sin DOM), para poder probarla en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Career = factory();
})(this, function () {
  // `style` cambia cómo juega la CPU, `size` su tamaño y `look` su aspecto. boost multiplica sus atributos.
  const r = (name, tagline, bio, team, char, diff, boost, coins, venue, size, style, look, says) => ({ name, tagline, bio, team, char, diff, boost, coins, venue, size, style, look, says });
  const FAR = { range: [330, 450], dunk: 0 }, INSIDE = { range: [90, 150], dunk: 0.8 };
  const DIVISIONS = [
    { id: 'barrio', name: 'Liga de Barrio', icon: '🏘️', prize: 600, rivals: [
      r('Novato Nico', 'Es su primer día', 'Acaba de aprender a botar. Pone mucha ilusión.', 1, 0, 1, 0.92, 80, 'street', 0.94, { range: [150, 260] }, { skin: '#f1c27d', hair: '#c9781e', hairStyle: 'curls', face: 'freckles' }, ['¡Hoy sí que gano, ya verás!', '¡He ganado! ¡Mamá, he ganado!', 'Bueno… ¿me enseñas a tirar?']),
      r('Lola Bote', 'La reina del regate', 'Amaga tanto que a veces se engaña a sí misma.', 2, 1, 1, 1, 100, 'beach', 0.98, { pF: 0.6, dash: 0.7 }, { skin: '#c68642', hair: '#2b1b0e', hairStyle: 'long', face: 'bandana' }, ['¿Dónde está el balón? ¡Ya no está!', 'Te he dejado mirando el paisaje.', 'Vale, esa finta tuya me la apunto.']),
      r('El Vecino', 'Siempre está en la cancha', 'Lleva zapatillas de hace veinte años y no falla una.', 3, 2, 2, 0.95, 120, 'street', 1.02, { react: 0.16 }, { skin: '#e0ac69', hair: '#8a8f98', hairStyle: 'buzz', face: 'beard' }, ['En mis tiempos esto se jugaba andando.', 'Y mañana tengo que madrugar, ¿eh?', 'Me duele la rodilla, que conste.']),
      r('Triples Tomás', 'Solo tira de lejos', 'Dice que los tiros de dos son de cobardes.', 4, 3, 2, 1, 150, 'rooftop', 1, FAR, { skin: '#ffdbac', hair: '#d9a441', hairStyle: 'spikes', face: 'shades' }, ['Desde aquí. O desde más lejos.', 'Tres más tres más tres…', 'El viento. Ha sido el viento.']),
      r('LA TORRE', 'Jefe del barrio', 'Mide más que la canasta. Si tiras cerca, tapón.', 5, 2, 3, 1.03, 400, 'street', 1.24, Object.assign({ pB: 1 }, INSIDE), { skin: '#8d5524', hair: '#111111', hairStyle: 'fade', face: 'scar' }, ['Este barrio tiene dueño.', 'Vuelve cuando crezcas.', 'Hmpf. El barrio es tuyo.']),
    ] },
    { id: 'nacional', name: 'Liga Nacional', icon: '🏟️', prize: 1500, rivals: [
      r('Rayo Vera', 'La más rápida del país', 'Cuando la ves, ya ha pasado.', 6, 1, 3, 1.02, 250, 'arena', 0.96, { dash: 1, range: [120, 260], dunk: 0.4 }, { skin: '#6f4e37', hair: '#f2c200', hairStyle: 'braids', face: 'eyeblack' }, ['Parpadea y te lo pierdes.', 'Ni me has visto pasar.', '¿Cómo has llegado antes que yo?']),
      r('Don Tapón', 'Nadie tira en su casa', 'Colecciona balones rechazados.', 7, 2, 3, 1.06, 300, 'arena', 1.14, { pB: 1, pS: 1 }, { skin: '#a0522d', hair: '#111111', hairStyle: 'buzz', face: 'beard' }, ['No. No. Y no.', 'A la grada, con cariño.', 'Se me ha colado una. Bueno, varias.']),
      r('La Pantera', 'Roba y desaparece', 'Le basta un despiste para dejarte sin balón.', 2, 4, 4, 1.05, 350, 'rooftop', 1, { pS: 3.4, dash: 0.8 }, { skin: '#c68642', hair: '#111111', hairStyle: 'afro', face: 'paint' }, ['Vigila tus bolsillos.', 'Gracias por el balón.', 'Has tenido ojos en la nuca.']),
      r('Capitán Hielo', 'Sangre fría', 'Nunca sonríe. Tampoco falla.', 4, 3, 4, 1.09, 400, 'arena', 1.04, FAR, { skin: '#ffdbac', hair: '#dff4ff', hairStyle: 'spikes', face: 'clean' }, ['Frío.', 'Previsible.', 'Interesante.']),
      r('EL REY', 'La corona es suya', 'Lleva diez años sin perder una final.', 0, 5, 5, 1.12, 800, 'arena', 1.12, { dunk: 0.5 }, { skin: '#8d5524', hair: '#d9a441', hairStyle: 'mohawk', face: 'scar', hat: 'crown', jersey: 'chrome' }, ['Arrodíllate. Bueno, ata tus zapatillas.', 'Larga vida al Rey.', 'La corona… te queda bien.']),
    ] },
    { id: 'galacticos', name: 'Galácticos', icon: '🪐', prize: 4000, rivals: [
      r('Zorp-9', 'Viene de muy lejos', 'Aprendió baloncesto viendo la tele por satélite.', 7, 4, 4, 1.1, 500, 'space', 0.92, { pS: 2.6, dash: 1 }, { skin: '#7be06a', hair: '#35d0ff', hairStyle: 'mohawk', face: 'shades' }, ['BZZT. Humano localizado.', 'Vuestro deporte es fácil.', 'Error 404: victoria no encontrada.']),
      r('Doña Lava', 'Quema la pista', 'Entrena dentro de un volcán. En serio.', 5, 6, 4, 1.13, 550, 'volcano', 1.05, INSIDE, { skin: '#a0522d', hair: '#ff5a1f', hairStyle: 'long', face: 'paint' }, ['¿Tienes calor? Pues espera.', 'Te has quemado.', 'Se me ha apagado la llama.']),
      r('El Coloso', 'Tapa la luna', 'La canasta le llega por el hombro.', 4, 2, 5, 1.12, 650, 'volcano', 1.36, Object.assign({ pB: 1 }, INSIDE), { skin: '#6f4e37', hair: '#3a3a3a', hairStyle: 'fade', face: 'beard' }, ['TÚ. PEQUEÑO.', 'COLOSO GANA.', 'COLOSO… IMPRESIONADO.']),
      r('Cometa Kai', 'Una estela y tres puntos', 'Tira desde su campo y ni mira.', 6, 7, 5, 1.16, 750, 'space', 0.98, { range: [380, 520], dash: 1, dunk: 0 }, { skin: '#f5cba7', hair: '#c9a2ff', hairStyle: 'spikes', face: 'shades', trail: 'rainbow' }, ['Pide un deseo.', 'Eso ha sido una lluvia de estrellas.', 'He perdido la órbita.']),
      r('NOVA PRIMA', 'La mejor de la galaxia', 'Nadie sabe de dónde salió. Nadie le ha ganado.', 3, 6, 5, 1.22, 2000, 'space', 1.1, { pS: 3.4, pB: 1, dunk: 0.35 }, { skin: '#cfd8ff', hair: '#ffffff', hairStyle: 'bun', face: 'eyeblack', hat: 'halo', jersey: 'galaxy' }, ['He visto mil mundos. Ninguno me ganó.', 'La galaxia sigue en orden.', 'Mil y un mundos, entonces.']),
    ] },
  ];
  const RIVALS = DIVISIONS.flatMap((d) => d.rivals);
  const SKILLS = {
    speed: { name: 'Velocidad', icon: '👟', text: 'Corres más' },
    jump: { name: 'Salto', icon: '🦘', text: 'Saltas más alto' },
    shoot: { name: 'Tiro', icon: '🎯', text: 'Metes más tiros' },
    steal: { name: 'Robo', icon: '🧤', text: 'Quitas más balones' },
    block: { name: 'Tapón', icon: '✋', text: 'Taponas mejor' },
  };
  const SKILL_MAX = 10, SKILL_STEP = 0.012;
  const SPONSORS = [
    { id: 'zumo', name: 'Zumos Pepe', icon: '🧃', text: '40 monedas por partido, ganes o pierdas', pay: () => 40 },
    { id: 'zapas', name: 'Zapas Turbo', icon: '👟', text: '110 monedas por cada victoria', pay: (m) => (m.win ? 110 : 0) },
    { id: 'focos', name: 'Focos TV', icon: '📺', text: '25 monedas por cada triple, mate o tapón', pay: (m) => 25 * (m.stats.three + m.stats.dunk + m.stats.block) },
  ];
  // Un objetivo por jornada: da un punto de entrenamiento extra.
  const OBJECTIVES = [
    { id: 'three3', text: 'Mete 3 triples', ok: (m) => m.stats.three >= 3 },
    { id: 'dunk1', text: 'Haz un mate', ok: (m) => m.stats.dunk >= 1 },
    { id: 'block2', text: 'Pon 2 tapones', ok: (m) => m.stats.block >= 2 },
    { id: 'steal2', text: 'Roba 2 balones', ok: (m) => m.stats.steal >= 2 },
    { id: 'pts20', text: 'Mete 20 puntos', ok: (m) => m.stats.pts >= 20 },
    { id: 'margin6', text: 'Gana por 6 o más', ok: (m) => m.win && m.sc[0] - m.sc[1] >= 6 },
  ];
  const int = (v, max) => Math.min(max == null ? 1e9 : max, Math.max(0, Math.floor(Number(v) || 0)));
  const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; n = Math.imul(n ^ (n >>> 13), 3266489917) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const DAYS = 5;

  // Estado guardado. Un número es el formato antiguo: cuántos rivales de la escalera se habían ganado.
  function normalize(v) {
    if (typeof v === 'number') v = { div: v >= 10 ? 2 : v >= 5 ? 1 : 0, best: v >= 10 ? 2 : v >= 5 ? 1 : 0, titles: v >= 10 ? { nacional: 1 } : {} };
    v = v && typeof v === 'object' ? v : {};
    const o = (x) => (x && typeof x === 'object' ? x : {});
    const div = int(v.div, DIVISIONS.length - 1), results = Array.isArray(v.results) ? v.results.slice(0, DAYS).map((d) => (Array.isArray(d) ? d.slice(0, 3).map((g) => [int(g[0], 5), int(g[1], 5), int(g[2], 999), int(g[3], 999)]) : [])) : [];
    return {
      div, season: Math.max(1, int(v.season)), results, best: Math.max(div, int(v.best, DIVISIONS.length - 1)),
      points: int(v.points, 999), skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, int(o(v.skills)[k], SKILL_MAX)])),
      fans: int(v.fans), sponsor: SPONSORS.some((s) => s.id === v.sponsor) ? v.sponsor : '',
      titles: Object.fromEntries(DIVISIONS.filter((d) => o(v.titles)[d.id]).map((d) => [d.id, int(o(v.titles)[d.id])])),
      record: Object.fromEntries(Object.entries(o(v.record)).filter(([k]) => RIVALS[k]).map(([k, x]) => [k, [int(o(x)[0]), int(o(x)[1])]])),
      news: Array.isArray(v.news) ? v.news.filter((x) => typeof x === 'string').slice(0, 6).map((x) => x.slice(0, 160)) : [],
      done: v.done && typeof v.done === 'object' ? { pos: int(v.done.pos, 6), up: !!v.done.up } : null,
    };
  }
  const division = (c) => DIVISIONS[c.div];
  const day = (c) => c.results.length;
  const rivalIndex = (c, d) => c.div * DAYS + d;
  const objective = (c) => OBJECTIVES[Math.floor(hash(c.season * 131 + c.div * 17 + day(c) * 7 + 3) * OBJECTIVES.length)];
  // Los rivales mejoran un poco cada temporada que sigues en la cima.
  const boostOf = (c, d) => division(c).rivals[d].boost * (1 + 0.02 * Math.max(0, (c.titles[division(c).id] || 0)));
  const skillStats = (c, base) => Object.fromEntries(Object.keys(SKILLS).map((k) => [k, (base[k] || 1) * (1 + SKILL_STEP * c.skills[k])]));

  // Los otros cuatro rivales también juegan su jornada; gana más quien es mejor.
  function others(c, d) {
    const rivals = division(c).rivals, out = [];
    for (const k of [1, 2]) {
      const a = (d + k) % DAYS, b = (d - k + DAYS) % DAYS, seed = c.season * 1009 + c.div * 97 + d * 13 + k;
      const edge = 0.5 + (rivals[a].boost + rivals[a].diff * 0.06 - rivals[b].boost - rivals[b].diff * 0.06) * 1.4;
      const hi = 16 + Math.floor(hash(seed + 1) * 14), lo = Math.max(6, hi - 1 - Math.floor(hash(seed + 2) * 9)), aw = hash(seed + 3) < edge;
      out.push([a + 1, b + 1, aw ? hi : lo, aw ? lo : hi]);
    }
    return out;
  }
  // Clasificación: id 0 eres tú, 1..5 los rivales de la división.
  function table(c) {
    const rows = Array.from({ length: DAYS + 1 }, (_, id) => ({ id, name: id ? division(c).rivals[id - 1].name : '', pj: 0, g: 0, p: 0, dif: 0, pts: 0 }));
    for (const d of c.results) for (const [a, b, sa, sb] of d) {
      rows[a].pj++; rows[b].pj++; rows[a].dif += sa - sb; rows[b].dif += sb - sa;
      const w = sa > sb ? rows[a] : rows[b], l = sa > sb ? rows[b] : rows[a]; w.g++; w.pts += 3; l.p++;
    }
    return rows.sort((x, y) => y.pts - x.pts || y.dif - x.dif || x.id - y.id);
  }
  const NEWS = {
    big: ['{yo} pasa por encima de {el} en una noche redonda ({m}).', 'La grada corea el nombre de {yo}: paliza a {el} ({m}).'],
    win: ['{yo} gana a {el} por {m} y sigue soñando.', '{yo} aguanta el pulso y se lleva el partido contra {el} ({m}).'],
    lose: ['{el} frena a {yo} ({m}). «Volveré más fuerte», promete.', 'Tropiezo de {yo} ante {el} ({m}).'],
  };
  // m: {win, sc:[mío, suyo], stats, name}. Devuelve lo ganado, o null si la temporada ya había acabado.
  function play(c, m) {
    if (day(c) >= DAYS) return null;
    const d = day(c), rival = division(c).rivals[d], idx = rivalIndex(c, d), goal = objective(c);
    const stats = Object.assign({ pts: 0, three: 0, dunk: 0, block: 0, steal: 0 }, m.stats), match = Object.assign({}, m, { stats });
    const rec = c.record[idx] || (c.record[idx] = [0, 0]); rec[m.win ? 0 : 1]++;
    const objectiveDone = goal.ok(match), sponsor = SPONSORS.find((s) => s.id === c.sponsor);
    const out = { rival, objective: goal.text, objectiveDone, coins: m.win ? rival.coins : 0, sponsor: sponsor ? sponsor.pay(match) : 0, points: 1 + (m.win ? 1 : 0) + (objectiveDone ? 1 : 0), fans: 0, end: null };
    out.fans = Math.round((m.win ? 40 : 12) * (1 + c.div * 2.5) + stats.pts * 2 + (stats.dunk + stats.block) * 8);
    c.results.push([[0, d + 1, m.sc[0], m.sc[1]], ...others(c, d)]);
    c.points += out.points; c.fans += out.fans; out.coins += out.sponsor;
    const list = NEWS[!m.win ? 'lose' : m.sc[0] - m.sc[1] >= 8 ? 'big' : 'win'];
    c.news.unshift(list[(c.fans + d) % list.length].replace('{yo}', m.name || 'Tu jugador').replace('{el}', rival.name).replace('{m}', m.sc[0] + '-' + m.sc[1]));
    if (day(c) >= DAYS) {
      const pos = table(c).findIndex((x) => x.id === 0) + 1, dv = division(c), up = pos <= 2 && c.div < DIVISIONS.length - 1;
      c.done = { pos, up };
      out.end = { pos, up, champion: pos === 1, division: dv, prize: pos === 1 ? dv.prize : pos === 2 ? Math.round(dv.prize / 3) : 0, title: '' };
      if (pos === 1) {
        if (dv.id === 'nacional') out.end.title = 'career'; else if (dv.id === 'galacticos') out.end.title = 'galactic';
        c.titles[dv.id] = (c.titles[dv.id] || 0) + 1;
        c.news.unshift('🏆 ¡' + (m.name || 'Tu jugador') + ' es campeón de la ' + dv.name + '!');
      } else if (up) c.news.unshift('⬆️ ' + (m.name || 'Tu jugador') + ' asciende de división como subcampeón.');
      out.coins += out.end.prize;
    }
    c.news = c.news.slice(0, 6);
    return out;
  }
  function nextSeason(c) {
    if (!c.done) return false;
    if (c.done.up) c.div++;
    c.best = Math.max(c.best, c.div); c.season++; c.results = []; c.done = null; c.sponsor = '';
    return true;
  }
  const trainCost = (level) => 1 + Math.floor(level / 3);
  function train(c, skill) {
    if (!SKILLS[skill] || c.skills[skill] >= SKILL_MAX || c.points < trainCost(c.skills[skill])) return false;
    c.points -= trainCost(c.skills[skill]); c.skills[skill]++;
    return true;
  }
  return { DIVISIONS, RIVALS, SKILLS, SKILL_MAX, SPONSORS, OBJECTIVES, DAYS, normalize, division, day, rivalIndex, objective, boostOf, skillStats, table, play, nextSeason, trainCost, train };
});
