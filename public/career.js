/* Modo Carrera: siete ciudades, dieciocho partidos, decisiones que cambian la historia y cuatro finales.
   Solo lógica y textos (sin DOM), para poder probarla en Node. El guion está en story.js y lo que se ve, en career-ui.js. */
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
  // Los quince de siempre (no cambian de número: el historial se guarda por posición) y quienes trae la historia.
  const RIVALS = DIVISIONS.flatMap((d) => d.rivals).concat([
    r('Iria', 'Crecisteis en la misma cancha', 'Conoce todos tus trucos. La mitad son suyos.', 2, 1, 3, 1.06, 300, 'beach', 0.98, { dash: 0.8, pF: 0.5 }, { skin: '#f1c27d', hair: '#c4401c', hairStyle: 'ponytail', face: 'freckles' }, ['Como en La Jaula. Sin árbitros.', '¡Me debes un helado!', 'Vale, vale. Hoy has jugado mejor.']),
    r('Titán Uno', 'El muro de Kross', 'Cobra por minuto. Y por empujón.', 5, 2, 4, 1.08, 400, 'arena', 1.16, { pB: 1 }, { skin: '#8d5524', hair: '#111111', hairStyle: 'shaved', face: 'shades' }, ['La salida está por ahí.', 'Fácil.', 'Esto no estaba en el contrato.']),
    r('Titán Dos', 'El otro muro de Kross', 'Hace lo mismo que Titán Uno, pero más tarde.', 5, 3, 4, 1.08, 400, 'arena', 1.12, { pB: 1 }, { skin: '#ffdbac', hair: '#d9a441', hairStyle: 'flat', face: 'shades' }, ['Lo que ha dicho.', 'Fácil.', 'Lo que ha dicho.']),
  ]);
  const IRIA = 15, T1 = 16, T2 = 17;
  // x, y: sitio en el mapa apaisado (en %); tx, ty: en el mapa vertical del móvil.
  const CITIES = [
    { id: 'barrio', name: 'La Jaula', text: 'Donde empieza todo', x: 11, y: 74, tx: 24, ty: 88, prize: 500, fights: [{ r: 0, pre: 'intro' }, { r: 2 }, { r: 4, pre: 'torre', post: 'kross' }] },
    { id: 'costa', name: 'Costa Clara', text: 'Sal, sol y viento', x: 26, y: 44, tx: 72, ty: 80, prize: 700, fights: [{ r: 1, pre: 'costa' }, { r: 3 }, { r: IRIA, pre: 'helado', post: 'secreto' }] },
    { id: 'neon', name: 'Ciudad Neón', text: 'Partidos en las azoteas', x: 42, y: 73, tx: 28, ty: 66, prize: 1000, fights: [{ r: 5, pre: 'neon' }, { r: 7 }, { r: 7, duo: [IRIA, 5, 7], pre: 'duo', post: 'contrato', name: 'Rayo Vera y La Pantera', coins: 450 }] },
    { id: 'hielo', name: 'Puerto Hielo', text: 'Nadie sonríe, nadie falla', x: 52, y: 32, tx: 74, ty: 55, prize: 1300, fights: [{ r: 6, pre: 'hielo' }, { r: 8, post: 'frio' }] },
    { id: 'capital', name: 'La capital', text: 'La final de la Liga Titán', x: 68, y: 62, tx: 28, ty: 43, prize: 2000, title: 'nacional', fights: [{ r: IRIA, pre: 'capital', alt: { flag: 'iria', is: 'a', r: T1, duo: [IRIA, T1, T2], name: 'Titán Uno y Titán Dos', coins: 600 } }, { r: 9, pre: 'sobre', post: 'rey' }] },
    { id: 'isla', name: 'Isla Brasa', text: 'No sale en los mapas', x: 85, y: 80, tx: 74, ty: 31, prize: 2000, fights: [{ r: 11, pre: 'isla' }, { r: 12, post: 'puerta' }] },
    { id: 'orbita', name: 'Estación Órbita', text: 'Arriba del todo', x: 88, y: 24, tx: 34, ty: 13, prize: 4000, title: 'galacticos', fights: [{ r: 10, pre: 'orbita' }, { r: 13 }, { r: 14, pre: 'nova', post: 'final' }] },
  ];
  const FIGHTS = CITIES.flatMap((c, i) => c.fights.map((f, k) => Object.assign({ city: i, k, last: k === c.fights.length - 1 }, f))), TOP = FIGHTS.length;
  // Lo que pasa si nadie ha elegido todavía (por ejemplo, al recuperar una carrera antigua).
  const CHOICES = { kross: 'b', iria: 'a', sobre: 'a', fin: '' };
  const ENDINGS = [
    { id: 'fin-jaula', name: 'La cancha es de todos', hint: 'Sigue con Mela y vuelve a casa.' },
    { id: 'fin-dueno', name: 'Tu nombre en la puerta', hint: 'Firma con Titán y vuelve a casa.' },
    { id: 'fin-equipo', name: 'Las estrellas juegan en equipo', hint: 'Apoya a Iria y quédate en las estrellas.' },
    { id: 'fin-estrella', name: 'Una luz en el cielo', hint: 'Dale la espalda a Iria y quédate en las estrellas.' },
  ];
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


  // ------------------------------------------------ lo que se guarda
  // v 2: carrera con historia. Lo de antes se guarda entero en `old`: se recupera con un código en la tienda.
  const o = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), ids = (l, ok, max) => (Array.isArray(l) ? l.filter((s, i) => typeof s === 'string' && /^[a-z-]{2,20}$/.test(s) && l.indexOf(s) === i && (!ok || ok(s))).slice(0, max) : []);
  const TITLES = ['barrio', 'nacional', 'galacticos'];
  function common(v) {
    return {
      points: int(v.points, 999), skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, int(o(v.skills)[k], SKILL_MAX)])), fans: int(v.fans), sponsor: SPONSORS.some((s) => s.id === v.sponsor) ? v.sponsor : '',
      titles: Object.fromEntries(TITLES.filter((d) => o(v.titles)[d]).map((d) => [d, int(o(v.titles)[d])])),
      record: Object.fromEntries(Object.entries(o(v.record)).filter(([k]) => RIVALS[k]).map(([k, x]) => [k, [int((x || [])[0]), int((x || [])[1])]])),
    };
  }
  function normalize(v) {
    let old = null;
    if (typeof v === 'number') v = { div: v >= 10 ? 2 : v >= 5 ? 1 : 0, titles: v >= 10 ? { nacional: 1 } : {}, season: 2 };
    v = o(v);
    if (v.v !== 2) {
      const c = common(v), best = int(Math.max(int(v.best), int(v.div)), 2);
      if (best || c.fans || c.points || Object.keys(c.titles).length || Object.keys(c.record).length || int(v.season) > 1) old = Object.assign(c, { best, used: 0 });
      v = {};
    } else if (v.old) { const w = o(v.old); old = Object.assign(common(w), { best: int(w.best, 2), used: w.used ? 1 : 0 }); }
    const flags = {}; for (const k of Object.keys(CHOICES)) if (o(v.flags)[k] === 'a' || o(v.flags)[k] === 'b') flags[k] = v.flags[k];
    return Object.assign({ v: 2, at: int(v.at, TOP), lap: int(v.lap, 99), flags, seen: ids(v.seen, null, 60), album: ids(v.album, null, 60), ends: ids(v.ends, (s) => ENDINGS.some((e) => e.id === s), 4), told: v.told ? 1 : 0 }, common(v), {
      news: Array.isArray(v.news) ? v.news.filter((x) => typeof x === 'string').slice(0, 6).map((x) => x.slice(0, 160)) : [], old,
    });
  }
  // ------------------------------------------------ la historia
  const flag = (c, k) => c.flags[k] || CHOICES[k];
  const fight = (c, i) => { const f = FIGHTS[i]; return f && f.alt && flag(c, f.alt.flag) === f.alt.is ? Object.assign({}, f, f.alt) : f; };
  const city = (c) => (c.at >= TOP ? CITIES.length - 1 : FIGHTS[c.at].city), start = (i) => FIGHTS.findIndex((f) => f.city === i);
  const cleared = (c, i) => c.at >= start(i) + CITIES[i].fights.length;
  const ending = (c) => (flag(c, 'fin') === 'a' ? (flag(c, 'kross') === 'a' ? 'fin-dueno' : 'fin-jaula') : flag(c, 'iria') === 'a' ? 'fin-equipo' : 'fin-estrella');
  // La escena que toca ahora: la de después del último partido ganado o la de antes del siguiente.
  function due(c, before) {
    const last = FIGHTS[c.at - 1], next = FIGHTS[c.at];
    if (last && last.post && !c.seen.includes(last.post)) return last.post;
    if (c.at >= TOP) return c.flags.fin && !c.seen.includes(ending(c)) ? ending(c) : '';
    return before && next.pre && !c.seen.includes(next.pre) ? next.pre : '';
  }
  // Marca una escena como vista. Devuelve el premio si es un final nuevo.
  function see(c, id) { for (const l of [c.seen, c.album]) if (!l.includes(id)) l.push(id); if (ENDINGS.some((e) => e.id === id) && !c.ends.includes(id)) { c.ends.push(id); return 1000; } return 0; }
  const choose = (c, k, v) => { if (k in CHOICES && (v === 'a' || v === 'b') && !c.flags[k]) { c.flags[k] = v; return true; } return false; };
  const over = (c) => c.at >= TOP && !!c.flags.fin;
  function again(c) { if (!over(c)) return false; c.at = 0; c.lap++; c.flags = {}; c.seen = []; return true; }
  // Recupera lo que se llevaba en la carrera antigua, una sola vez y sin quitar nada de la nueva.
  function restore(c) {
    const w = c.old; if (!w || w.used) return false; w.used = 1; c.points = int(c.points + w.points, 999); c.fans += w.fans; for (const k of Object.keys(SKILLS)) c.skills[k] = Math.max(c.skills[k], w.skills[k]);
    for (const k of Object.keys(w.titles)) c.titles[k] = (c.titles[k] || 0) + w.titles[k]; for (const k of Object.keys(w.record)) { const q = c.record[k] || (c.record[k] = [0, 0]); q[0] += w.record[k][0]; q[1] += w.record[k][1]; }
    const to = w.titles.galacticos ? TOP - 1 : [0, start(2), start(5)][w.best]; if (!c.lap && to > c.at) { FIGHTS.slice(0, to).forEach((f) => { for (const s of [f.pre, f.post]) if (s) see(c, s); }); c.at = to; }
    return true;
  }
  const titles = (c) => { const n = (x) => Object.values(x || {}).reduce((s, q) => s + q, 0); return n(c.titles) + (c.old && !c.old.used ? n(c.old.titles) : 0); };

  // ------------------------------------------------ partidos
  const objective = (c, i) => OBJECTIVES[Math.floor(hash((c.lap + 1) * 131 + i * 17 + 3) * OBJECTIVES.length)];
  // Cada historia que empiezas de nuevo, los rivales vuelven un poco mejores.
  const boostOf = (c, i) => { const f = fight(c, i), hard = f.r === 9 && flag(c, 'sobre') === 'b'; return RIVALS[f.r].boost * (1 + 0.03 * Math.min(c.lap, 6)) * (hard ? 1.05 : 1); };
  const skillStats = (c, base) => Object.fromEntries(Object.keys(SKILLS).map((k) => [k, (base[k] || 1) * (1 + SKILL_STEP * c.skills[k])]));
  const NEWS = {
    big: ['{yo} pasa por encima de {el} en una noche redonda ({m}).', 'La grada corea el nombre de {yo}: paliza a {el} ({m}).'],
    win: ['{yo} gana a {el} por {m} y sigue soñando.', '{yo} aguanta el pulso y se lleva el partido contra {el} ({m}).'],
    lose: ['{el} frena a {yo} ({m}). «Volveré más fuerte», promete.', 'Tropiezo de {yo} ante {el} ({m}).'],
  };
  const nameOf = (f) => f.name || RIVALS[f.r].name;
  // i: partido jugado; m: {win, sc:[mío, suyo], stats, name}. Devuelve lo ganado, o null si ese partido aún no toca.
  function play(c, i, m) {
    if (!(i >= 0 && i < TOP) || i > c.at) return null;
    const f = fight(c, i), fresh = i === c.at, place = CITIES[f.city], goal = objective(c, i), stats = Object.assign({ pts: 0, three: 0, dunk: 0, block: 0, steal: 0 }, m.stats), match = Object.assign({}, m, { stats });
    if (!f.duo) { const rec = c.record[f.r] || (c.record[f.r] = [0, 0]); rec[m.win ? 0 : 1]++; }
    const objectiveDone = goal.ok(match), sponsor = SPONSORS.find((s) => s.id === c.sponsor), titan = flag(c, 'kross') === 'a', double = f.r === 9 && flag(c, 'sobre') === 'b' && fresh ? 2 : 1;
    const base = (f.coins || RIVALS[f.r].coins) * double, out = { rival: nameOf(f), objective: goal.text, objectiveDone, coins: m.win ? Math.round(base * (fresh ? (c.lap ? 0.5 : 1) : 0.25)) : 0, sponsor: (sponsor ? sponsor.pay(match) : 0) + (titan ? 60 : 0), points: 1 + (m.win && fresh ? 1 : 0) + (objectiveDone && fresh ? 1 : 0) + (m.win && fresh && !titan ? 1 : 0), fans: 0, fresh, city: null, title: '' };
    out.fans = Math.round(((m.win ? 40 : 12) * (1 + f.city) + stats.pts * 2 + (stats.dunk + stats.block) * 8) * (titan ? 0.5 : 1));
    c.points = int(c.points + out.points, 999); c.fans += out.fans; out.coins += out.sponsor;
    const list = NEWS[!m.win ? 'lose' : m.sc[0] - m.sc[1] >= 8 ? 'big' : 'win'];
    c.news.unshift(list[(c.fans + i) % list.length].replace('{yo}', m.name || 'Tu jugador').replace('{el}', nameOf(f)).replace('{m}', m.sc[0] + '-' + m.sc[1]));
    if (m.win && fresh) {
      c.at++;
      if (f.last) { out.city = place; out.prize = Math.round(place.prize * (c.lap ? 0.5 : 1)); out.coins += out.prize; if (place.title) { c.titles[place.title] = (c.titles[place.title] || 0) + 1; out.title = place.title === 'nacional' ? 'career' : 'galactic'; } }
    }
    c.news = c.news.slice(0, 6);
    return out;
  }
  const trainCost = (level) => 1 + Math.floor(level / 3);
  function train(c, skill) {
    if (!SKILLS[skill] || c.skills[skill] >= SKILL_MAX || c.points < trainCost(c.skills[skill])) return false;
    c.points -= trainCost(c.skills[skill]); c.skills[skill]++;
    return true;
  }
  return { CITIES, FIGHTS, TOP, RIVALS, IRIA, ENDINGS, CHOICES, SKILLS, SKILL_MAX, SPONSORS, OBJECTIVES, normalize, flag, fight, city, start, cleared, ending, due, see, choose, over, again, restore, titles, nameOf, objective, boostOf, skillStats, play, trainCost, train };
});
