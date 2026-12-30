/* Hoop Pass, recompensas diarias y misiones: solo lógica (sin DOM), para poder probarla en Node.
   Los objetos de aquí son exclusivos: no están en la tienda, no se compran y el código de desbloqueo no los da. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pass = factory();
})(this, function () {
  // Las temporadas entran solas el día que toca. Para añadir otra: una entrada más aquí, con sus 30 premios y los cinco de los niveles altos (LONG),
  // sus dibujos en season-art.js y su mundo en worlds.js. No puede haber huecos entre fechas.
  // Cada una estrena un personaje (`hero`, su número en Sim.CHARS) en el nivel 10. Lo que viene es secreto:
  // al jugador solo se le enseñan las pistas (`hints`), de menos a más según se acerca el día.
  const SEASONS = [
    { id: 's1', n: 1, world: 'winter', name: 'Invierno', start: '2026-12-01', end: '2027-01-31', text: 'Sube la montaña hasta la aurora', zones: ['El valle', 'El bosque helado', 'La cima'], hero: 8, hints: [] },
    { id: 's2', n: 2, world: 'neon', name: 'Ciudad de neón', start: '2027-02-01', end: '2027-03-31', text: 'De noche, la ciudad es tu pista', zones: ['El callejón', 'La avenida', 'Las azoteas'], hero: 9, hints: ['Cuando se va el sol, alguien sube el volumen…', 'Dicen que nunca se le acaba la batería.'] },
    { id: 's3', n: 3, world: 'jungle', name: 'Selva perdida', start: '2027-04-01', end: '2027-05-31', text: 'Encuentra el templo escondido', zones: ['La espesura', 'La cascada', 'El templo'], hero: 10, hints: ['Hay un camino que no sale en ningún mapa…', 'Si no lo ves, es que él ya te ha visto a ti.'] },
    { id: 's4', n: 4, world: 'ocean', name: 'Fondo del mar', start: '2027-06-01', end: '2027-07-31', text: 'Baja hasta donde no llega la luz', zones: ['La orilla', 'El arrecife', 'El abismo'], hero: 11, hints: ['Coge aire. Mucho aire…', 'Sonríe mucho. Demasiado.'] },
    { id: 's5', n: 5, world: 'space', name: 'Última órbita', start: '2027-08-01', end: '2027-09-30', text: 'Aquí arriba nadie oye el pitido final', zones: ['El hangar', 'En órbita', 'El planeta rojo'], hero: 12, hints: ['Cinco, cuatro, tres…', 'Ha venido de muy lejos solo para jugar.'] },
    { id: 's6', n: 6, world: 'haunted', name: 'Mansión encantada', start: '2027-10-01', end: '2027-11-30', text: 'Entra si te atreves. Salir es otra cosa', zones: ['El cementerio', 'La mansión', 'La torre'], hero: 13, hints: ['No abras esa puerta…', 'Perdió la cabeza y se puso otra.'] },
  ];
  const LEVELS = 100, LEVEL_XP = 400;
  const SLOTS = { ball: 'Balones', trail: 'Estelas', celebration: 'Celebraciones', pet: 'Mascotas', hat: 'Accesorios', title: 'Títulos', frame: 'Marcos', characters: 'Personajes', ink: 'Colores del nombre', court: 'Pistas' };
  const item = (slot, id, name) => ({ slot, id, name, key: slot + ':' + id });
  const ITEMS = [
    item('ball', 'snow', 'Bola de nieve'), item('ball', 'lava', 'Balón de lava'), item('ball', 'galaxy', 'Balón galaxia'), item('ball', 'gold', 'Balón de oro'),
    item('trail', 'frost', 'Estela de escarcha'), item('trail', 'fire', 'Estela de fuego'), item('trail', 'rainbow', 'Estela arcoíris'),
    item('celebration', 'croquette', 'La croqueta'), item('celebration', 'angel', 'Ángel de nieve'), item('celebration', 'cash', 'Lluvia de billetes'),
    item('pet', 'penguin', 'Pingüino'), item('pet', 'reindeer', 'Reno'), item('pet', 'dragon', 'Dragón bebé'),
    item('hat', 'elf', 'Gorro de elfo'), item('hat', 'halo', 'Halo'), item('hat', 'crown', 'Corona'),
    item('title', 'triple', 'Rey del triple'), item('title', 'legend', 'Leyenda T1'),
    // Premios de logros, modo carrera y ranking semanal.
    item('title', 'unstoppable', 'Imparable'), item('title', 'sniper', 'Francotirador'), item('title', 'hammer', 'El Martillo'), item('title', 'wall', 'La Muralla'),
    item('title', 'fortress', 'Cerrojo'), item('title', 'career', 'Campeón'), item('title', 'weekly', 'Nº1 de la semana'), item('title', 'galactic', 'Galáctico'),
    item('frame', 'ice', 'Marco de hielo'), item('frame', 'gold', 'Marco dorado'),
    item('court', 'aurora', 'Pista aurora boreal'),
    // Solo salen en el cofre del día 7.
    item('ball', 'eight', 'Bola 8'), item('hat', 'antlers', 'Cuernos de reno'), item('title', 'early', 'Madrugador'),
    item('trail', 'hearts', 'Estela de corazones'), item('pet', 'snowman', 'Muñeco de nieve'),
    // Uno por cada jefe final.
    item('trail', 'springs', 'Estela de muelles'), item('ball', 'ice', 'Balón de hielo'), item('pet', 'octopus', 'Pulpito'), item('hat', 'robot', 'Casco robot'), item('hat', 'tophat', 'Chistera'),
    item('trail', 'shadow', 'Estela de sombra'), item('pet', 'golem', 'Mini golem'), item('pet', 'bee', 'Abejita'), item('ball', 'planet', 'Balón planeta'), item('hat', 'laurel', 'Corona suprema'), item('title', 'hunter', 'Cazajefes'),
    // Temporada 2: Ciudad de neón.
    item('ball', 'neon', 'Balón de neón'), item('ball', 'vinyl', 'Vinilo'), item('ball', 'arcade', 'Balón arcade'), item('ball', 'plasma', 'Bola de plasma'),
    item('trail', 'laser', 'Estela láser'), item('trail', 'equalizer', 'Ecualizador'), item('trail', 'glitch', 'Estela glitch'),
    item('celebration', 'spotlight', 'Bajo los focos'), item('celebration', 'hologram', 'Holograma'),
    item('pet', 'drone', 'Dron'), item('pet', 'raccoon', 'Mapache DJ'), item('pet', 'cyberdog', 'Ciberperro'),
    item('hat', 'visor', 'Visor láser'), item('hat', 'mohawk', 'Cresta de neón'), item('hat', 'led', 'Casco LED'),
    item('title', 'nightking', 'Rey de la noche'), item('title', 'legendtwo', 'Leyenda T2'), item('frame', 'laser', 'Marco láser'), item('ink', 'neon', 'Letrero de neón'), item('court', 'skyline', 'Pista en la azotea'),
    // Temporada 3: Selva perdida.
    item('ball', 'coconut', 'Coco'), item('ball', 'jaguar', 'Balón jaguar'), item('ball', 'amber', 'Balón de ámbar'), item('ball', 'idol', 'Ídolo de oro'),
    item('trail', 'leaves', 'Hojas al viento'), item('trail', 'paws', 'Huellas de jaguar'), item('trail', 'butterflies', 'Mariposas'),
    item('celebration', 'vine', 'De liana en liana'), item('celebration', 'roar', 'El rugido'),
    item('pet', 'toucan', 'Tucán'), item('pet', 'monkey', 'Monito'), item('pet', 'jaguar', 'Cachorro de jaguar'),
    item('hat', 'explorer', 'Salacot'), item('hat', 'bananas', 'Racimo de plátanos'), item('hat', 'totem', 'Máscara del templo'),
    item('title', 'jungleking', 'Rey de la selva'), item('title', 'legendthree', 'Leyenda T3'), item('frame', 'temple', 'Marco del templo'), item('ink', 'jungle', 'Verde selva'), item('court', 'jungle', 'Pista de la selva'),
    // Temporada 4: Fondo del mar.
    item('ball', 'beach', 'Balón de playa'), item('ball', 'shell', 'Concha'), item('ball', 'puffer', 'Pez globo'), item('ball', 'pearl', 'La gran perla'),
    item('trail', 'splash', 'Salpicaduras'), item('trail', 'starfish', 'Estrellas de mar'), item('trail', 'fishes', 'Banco de peces'),
    item('celebration', 'surf', 'Coger la ola'), item('celebration', 'geyser', 'Géiser'),
    item('pet', 'crab', 'Cangrejo'), item('pet', 'turtle', 'Tortuga'), item('pet', 'shark', 'Tiburoncito'),
    item('hat', 'snorkel', 'Gafas de buceo'), item('hat', 'sharkcap', 'Gorro de tiburón'), item('hat', 'neptune', 'Corona de Neptuno'),
    item('title', 'sealord', 'Señor de los mares'), item('title', 'legendfour', 'Leyenda T4'), item('frame', 'coral', 'Marco de coral'), item('ink', 'ocean', 'Azul océano'), item('court', 'abyss', 'Pista del abismo'),
    // Temporada 5: Última órbita.
    item('ball', 'meteor', 'Meteorito'), item('ball', 'goo', 'Moco alienígena'), item('ball', 'satellite', 'Satélite'), item('ball', 'blackhole', 'Agujero negro'),
    item('trail', 'thruster', 'Propulsión'), item('trail', 'stardust', 'Polvo estelar'), item('trail', 'wormhole', 'Agujeros de gusano'),
    item('celebration', 'zerog', 'Gravedad cero'), item('celebration', 'abduct', 'Abducción'),
    item('pet', 'rover', 'Róver'), item('pet', 'stardog', 'Perro astronauta'), item('pet', 'martian', 'Marcianito'),
    item('hat', 'antennae', 'Antenas'), item('hat', 'helmet', 'Casco espacial'), item('hat', 'orbit', 'Sistema solar'),
    item('title', 'stargazer', 'Viajero estelar'), item('title', 'legendfive', 'Leyenda T5'), item('frame', 'orbit', 'Marco en órbita'), item('ink', 'nebula', 'Nebulosa'), item('court', 'station', 'Pista orbital'),
    // Temporada 6: Mansión encantada.
    item('ball', 'web', 'Telaraña'), item('ball', 'potion', 'Poción'), item('ball', 'skull', 'Calavera'), item('ball', 'crystal', 'Bola de cristal'),
    item('trail', 'candy', 'Caramelos'), item('trail', 'bats', 'Murciélagos'), item('trail', 'souls', 'Almas en pena'),
    item('celebration', 'coffin', 'Salir del ataúd'), item('celebration', 'broom', 'Vuelo en escoba'),
    item('pet', 'bat', 'Murcielaguito'), item('pet', 'blackcat', 'Gato negro'), item('pet', 'mummy', 'Momia'),
    item('hat', 'bolts', 'Tornillos'), item('hat', 'witch', 'Sombrero de bruja'), item('hat', 'candles', 'Candelabro'),
    item('title', 'nightmarelord', 'Señor del miedo'), item('title', 'legendsix', 'Leyenda T6'), item('frame', 'web', 'Marco de telaraña'), item('ink', 'spectral', 'Espectral'), item('court', 'fullmoon', 'Pista de medianoche'),
    // El personaje de cada temporada.
    item('characters', 'char-8', 'Yeti'), item('characters', 'char-9', 'Voltio'), item('characters', 'char-10', 'Balam'), item('characters', 'char-11', 'Colmillo'), item('characters', 'char-12', 'Zyx'), item('characters', 'char-13', 'Calabazo'),
    // Niveles altos (40, 50, 60, 75 y 100) de cada temporada.
    item('title', 'icebreaker', 'Rompehielos'), item('ink', 'aurora', 'Aurora'), item('frame', 'summit', 'Marco de la cima'), item('title', 'northbeast', 'Bestia del norte'), item('ball', 'hundredone', 'Balón del 100: Invierno'),
    item('title', 'sleepless', 'Sin dormir'), item('ink', 'arcade', 'Luces de arcade'), item('frame', 'avenue', 'Marco de la avenida'), item('title', 'highvoltage', 'Alto voltaje'), item('ball', 'hundredtwo', 'Balón del 100: Neón'),
    item('title', 'wildsoul', 'Alma salvaje'), item('ink', 'sunset', 'Atardecer'), item('frame', 'vines', 'Marco de lianas'), item('title', 'templeguard', 'Guardián del templo'), item('ball', 'hundredthree', 'Balón del 100: Selva'),
    item('title', 'upstream', 'Contra corriente'), item('ink', 'lagoon', 'Laguna'), item('frame', 'waves', 'Marco de olas'), item('title', 'seamonster', 'Monstruo marino'), item('ball', 'hundredfour', 'Balón del 100: Mar'),
    item('title', 'weightless', 'Sin gravedad'), item('ink', 'supernova', 'Supernova'), item('frame', 'stars', 'Marco de estrellas'), item('title', 'outoforbit', 'Fuera de órbita'), item('ball', 'hundredfive', 'Balón del 100: Espacio'),
    item('title', 'fearless', 'Sin miedo'), item('ink', 'pumpkin', 'Calabaza'), item('frame', 'bones', 'Marco de huesos'), item('title', 'walkingfear', 'Pesadilla andante'), item('ball', 'hundredsix', 'Balón del 100: Terror'),
  ];
  const BY_KEY = Object.fromEntries(ITEMS.map((i) => [i.key, i]));
  const CHEST = ['ball:eight', 'hat:antlers', 'title:early', 'trail:hearts', 'pet:snowman'];
  const coins = (n) => ({ coins: n });
  // Nivel 1..30. Los intermedios dan monedas; el resto, algo exclusivo.
  SEASONS[0].track = [coins(100), 'ball:snow', coins(150), 'hat:elf', 'trail:frost', 'frame:ice', 'celebration:croquette', 'pet:penguin', 'title:triple', 'characters:char-8',
    coins(200), 'ball:lava', coins(250), 'hat:halo', 'trail:fire', coins(250), 'celebration:angel', coins(300), 'ball:galaxy', 'pet:reindeer',
    coins(300), 'frame:gold', 'trail:rainbow', 'hat:crown', 'celebration:cash', coins(500), 'ball:gold', 'title:legend', 'pet:dragon', 'court:aurora'];
  // El reparto es el mismo en las siguientes: algo pequeño al principio, lo mejor al final de cada tramo de diez niveles.
  const path = (hero, b, t, c, p, h, o) => [coins(100), 'ball:' + b[0], coins(150), 'hat:' + h[0], 'trail:' + t[0], coins(200), 'celebration:' + c[0], 'title:' + o[0], 'pet:' + p[0], 'characters:char-' + hero,
    'ball:' + b[1], coins(250), 'ink:' + o[2], 'trail:' + t[1], coins(250), 'hat:' + h[1], coins(300), 'frame:' + o[3], 'ball:' + b[2], 'pet:' + p[1],
    coins(300), 'trail:' + t[2], coins(350), 'hat:' + h[2], 'celebration:' + c[1], coins(500), 'ball:' + b[3], 'title:' + o[1], 'pet:' + p[2], 'court:' + o[4]];
  SEASONS[1].track = path(9, ['neon', 'vinyl', 'arcade', 'plasma'], ['laser', 'equalizer', 'glitch'], ['spotlight', 'hologram'], ['drone', 'raccoon', 'cyberdog'], ['visor', 'mohawk', 'led'], ['nightking', 'legendtwo', 'neon', 'laser', 'skyline']);
  SEASONS[2].track = path(10, ['coconut', 'jaguar', 'amber', 'idol'], ['leaves', 'paws', 'butterflies'], ['vine', 'roar'], ['toucan', 'monkey', 'jaguar'], ['explorer', 'bananas', 'totem'], ['jungleking', 'legendthree', 'jungle', 'temple', 'jungle']);
  SEASONS[3].track = path(11, ['beach', 'shell', 'puffer', 'pearl'], ['splash', 'starfish', 'fishes'], ['surf', 'geyser'], ['crab', 'turtle', 'shark'], ['snorkel', 'sharkcap', 'neptune'], ['sealord', 'legendfour', 'ocean', 'coral', 'abyss']);
  SEASONS[4].track = path(12, ['meteor', 'goo', 'satellite', 'blackhole'], ['thruster', 'stardust', 'wormhole'], ['zerog', 'abduct'], ['rover', 'stardog', 'martian'], ['antennae', 'helmet', 'orbit'], ['stargazer', 'legendfive', 'nebula', 'orbit', 'station']);
  SEASONS[5].track = path(13, ['web', 'potion', 'skull', 'crystal'], ['candy', 'bats', 'souls'], ['coffin', 'broom'], ['bat', 'blackcat', 'mummy'], ['bolts', 'witch', 'candles'], ['nightmarelord', 'legendsix', 'spectral', 'web', 'fullmoon']);
  // Del 31 al 100: monedas (más cuanto más arriba) y cinco objetos exclusivos.
  const LONG = [['icebreaker', 'aurora', 'summit', 'northbeast'], ['sleepless', 'arcade', 'avenue', 'highvoltage'], ['wildsoul', 'sunset', 'vines', 'templeguard'], ['upstream', 'lagoon', 'waves', 'seamonster'], ['weightless', 'supernova', 'stars', 'outoforbit'], ['fearless', 'pumpkin', 'bones', 'walkingfear']];
  SEASONS.forEach((s, i) => {
    const [t, ink, frame, t2] = LONG[i], top = { 40: 'title:' + t, 50: 'ink:' + ink, 60: 'frame:' + frame, 75: 'title:' + t2, 100: 'ball:hundred' + ['one', 'two', 'three', 'four', 'five', 'six'][i] };
    for (let n = 31; n <= LEVELS; n++) s.track.push(top[n] || coins(n % 10 ? 100 + Math.floor(n / 10) * 50 : 1000));
  });
  const BY_ID = Object.fromEntries(SEASONS.map((s) => [s.id, s]));
  // Temporada en la que sale cada objeto (los de jefes, logros y cofre no tienen).
  const seasonOf = (key) => SEASONS.find((s) => s.track.includes(key)) || null;
  // La que viene después de la de hoy, si ya está preparada.
  const nextSeason = (today) => SEASONS.find((s) => s.start > today && s !== seasonAt(today)) || null;
  // La que toca un día: antes de la primera, la primera; después de la última, la última (ya cerrada).
  const seasonAt = (today) => SEASONS.filter((s) => s.start <= today).pop() || SEASONS[0];
  const CALENDAR = [{ coins: 100 }, { xp: 150 }, { coins: 150 }, { xp: 200 }, { coins: 250 }, { xp: 300 }, { chest: true }];
  // Tres grupos: cada día sale una misión de cada uno (fácil, media y difícil).
  const m = (id, stat, goal, text) => ({ id, stat, goal, text });
  const TIERS = [
    [m('play', 'matches', 2, 'Juega 2 partidos'), m('baskets', 'baskets', 12, 'Mete 12 canastas'), m('football', 'football', 1, 'Juega un partido de fútbol'), m('points30', 'points', 30, 'Suma 30 puntos'),
      m('threes3', 'threes', 3, 'Mete 3 triples'), m('steals3', 'steals', 3, 'Roba 3 balones'), m('crazy1', 'crazy', 1, 'Juega un modo loco'), m('win1', 'wins', 1, 'Gana un partido')],
    [m('threes', 'threes', 6, 'Mete 6 triples'), m('blocks', 'blocks', 3, 'Pon 3 tapones'), m('goals', 'goals', 4, 'Marca 4 goles'), m('win', 'wins', 2, 'Gana 2 partidos'),
      m('dunks', 'dunks', 2, 'Haz 2 mates'), m('steals6', 'steals', 6, 'Roba 6 balones'), m('career1', 'career', 1, 'Juega una jornada de carrera'), m('online1', 'online', 1, 'Juega un partido online')],
    [m('win4', 'wins', 4, 'Gana 4 partidos'), m('points90', 'points', 90, 'Suma 90 puntos'), m('dunks5', 'dunks', 5, 'Haz 5 mates'), m('blocks6', 'blocks', 6, 'Pon 6 tapones'),
      m('threes12', 'threes', 12, 'Mete 12 triples'), m('crazy3', 'crazy', 3, 'Juega 3 modos locos'), m('goals8', 'goals', 8, 'Marca 8 goles'), m('play6', 'matches', 6, 'Juega 6 partidos')],
  ];
  const MISSIONS = TIERS.flat();
  const MISSION_XP = 150, BONUS = { coins: 150, xp: 200 };
  const STATS = ['baskets', 'threes', 'dunks', 'blocks', 'goals', 'points', 'steals'];
  const emptyStats = () => Object.fromEntries(STATS.map((k) => [k, 0]));

  const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const seasonOpen = (today) => today <= seasonAt(today).end;
  const daysLeft = (today) => Math.max(0, days(today, seasonAt(today).end) + 1);
  const daysTo = (today, s) => Math.max(0, days(today, s.start));

  // Baraja cada grupo y reparte una por día: no se repite ninguna hasta que han salido las ocho.
  const mix = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; n = Math.imul(n ^ (n >>> 13), 3266489917) >>> 0; return (n ^ (n >>> 16)) >>> 0; };
  function deck(tier, cycle) {
    const list = TIERS[tier].slice();
    for (let i = list.length - 1; i > 0; i--) { const j = mix(cycle * 97 + tier * 31 + i) % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  // Iguales para todo el mundo.
  function missionsFor(today) {
    const n = Math.floor(Date.parse(today) / 86400000) || 0, size = TIERS[0].length, out = [];
    for (let tier = 0; tier < TIERS.length; tier++) {
      const cycle = Math.floor(n / size), cards = deck(tier, cycle), before = deck(tier, cycle - 1);
      if (cards[0] === before[size - 1]) cards.push(cards.shift());
      out.push(cards[((n % size) + size) % size]);
    }
    return out;
  }

  const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {};
    const m = v.missions && typeof v.missions === 'object' ? v.missions : {};
    const progress = {};
    for (const def of MISSIONS) if (m.progress && m.progress[def.id]) progress[def.id] = int(m.progress[def.id]);
    const owned = Array.isArray(v.owned) ? v.owned.filter((k, i, a) => BY_KEY[k] && a.indexOf(k) === i) : [];
    // Lo que se hizo en cada temporada. Cambiar de una a otra es cosa de `roll`, no de leer el perfil.
    const run = (r) => ({ xp: int(r && r.xp), claimed: r && Array.isArray(r.claimed) ? r.claimed.filter((n, i, a) => Number.isInteger(n) && n >= 1 && n <= LEVELS && a.indexOf(n) === i) : [] });
    const season = BY_ID[v.season] ? v.season : SEASONS[0].id, now = run(BY_ID[v.season] ? v : null), past = {};
    for (const s of SEASONS) if (s.id !== season && v.past && v.past[s.id]) past[s.id] = run(v.past[s.id]);
    // Si un nivel ya recogido pasa a dar otro premio, se entrega: nadie se queda sin lo nuevo por haber ido rápido.
    for (const [id, r] of [[season, now], ...Object.entries(past)]) for (const n of r.claimed) { const k = BY_ID[id].track[n - 1]; if (typeof k === 'string' && !owned.includes(k)) owned.push(k); }
    return {
      season, xp: now.xp, owned, claimed: now.claimed, past,
      streak: int(v.streak), lastClaim: String(v.lastClaim || ''), firstWin: String(v.firstWin || ''),
      missions: Object.assign({ date: String(m.date || ''), progress }, m.bonus === true ? { bonus: true } : {}),
    };
  }

  const level = (pass) => Math.min(LEVELS, Math.floor(pass.xp / LEVEL_XP));
  const claimable = (pass) => { const out = []; for (let n = 1; n <= level(pass); n++) if (!pass.claimed.includes(n)) out.push(n); return out; };
  function addXp(pass, xp, today) { const on = seasonOpen(today) && pass.season === seasonAt(today).id; if (on) pass.xp += xp; return on ? xp : 0; }
  function give(pass, key) { if (!pass.owned.includes(key)) pass.owned.push(key); }

  function claimLevel(pass, n) {
    if (!claimable(pass).includes(n)) return null;
    pass.claimed.push(n);
    const reward = BY_ID[pass.season].track[n - 1];
    if (typeof reward === 'string') { give(pass, reward); return { item: BY_KEY[reward] }; }
    return { coins: reward.coins };
  }

  // Pasa a la temporada de hoy. Lo ganado y sin recoger no se pierde: los objetos se guardan y las monedas se devuelven para sumarlas.
  function roll(pass, today) {
    const next = seasonAt(today); if (pass.season === next.id) return null;
    const out = { from: pass.season, to: next.id, level: level(pass), coins: 0, items: [] };
    for (const n of claimable(pass)) { const r = claimLevel(pass, n); if (r.item) out.items.push(r.item); else out.coins += r.coins; }
    pass.past[pass.season] = { xp: pass.xp, claimed: pass.claimed };
    // Si el reloj del aparato iba mal y vuelve atrás, se recupera lo que había.
    const back = pass.past[next.id] || { xp: 0, claimed: [] }; delete pass.past[next.id];
    pass.season = next.id; pass.xp = back.xp; pass.claimed = back.claimed;
    return out;
  }

  const canClaimDaily = (pass, today) => today > pass.lastClaim;
  // La racha no se pierde al fallar un día: el calendario avanza solo cuando se reclama.
  function claimDaily(pass, today) {
    if (!canClaimDaily(pass, today)) return null;
    const reward = CALENDAR[pass.streak % CALENDAR.length];
    pass.streak += 1; pass.lastClaim = today;
    if (reward.xp) return { xp: addXp(pass, reward.xp, today) };
    if (reward.coins) return { coins: reward.coins };
    const next = CHEST.find((key) => !pass.owned.includes(key));
    if (!next) return { coins: 500 };
    give(pass, next);
    return { item: BY_KEY[next] };
  }

  function missionState(pass, today) {
    if (pass.missions.date !== today) pass.missions = { date: today, progress: {} };
    return missionsFor(today).map((def) => ({ id: def.id, text: def.text, goal: def.goal, stat: def.stat, value: Math.min(def.goal, pass.missions.progress[def.id] || 0) }));
  }

  // Suma la XP de un partido terminado y avanza las misiones.
  function applyMatch(pass, match, today) {
    const s = Object.assign(emptyStats(), match.stats);
    let xp = 100 + (match.win ? 50 : 0) + Math.min(150, s.baskets * 5 + s.threes * 5 + s.dunks * 10 + s.blocks * 10 + s.goals * 10);
    const firstWin = !!match.win && pass.firstWin !== today;
    if (firstWin) { pass.firstWin = today; xp *= 2; }
    const gains = Object.assign({ matches: 1, wins: match.win ? 1 : 0, football: match.sport === 'football' ? 1 : 0, crazy: match.crazy ? 1 : 0, career: match.career ? 1 : 0, online: match.online ? 1 : 0 }, s);
    const done = [];
    for (const m of missionState(pass, today)) {
      if (m.value >= m.goal || !gains[m.stat]) continue;
      pass.missions.progress[m.id] = m.value + gains[m.stat];
      if (pass.missions.progress[m.id] >= m.goal) done.push(m.text);
    }
    // Premio extra, una vez al día, por completar las tres.
    const bonus = !pass.missions.bonus && missionState(pass, today).every((m) => m.value >= m.goal) ? BONUS : null;
    if (bonus) pass.missions.bonus = true;
    return { xp: addXp(pass, xp + done.length * MISSION_XP + (bonus ? bonus.xp : 0), today), firstWin, done, bonus };
  }

  return { SEASONS, BY_ID, seasonOf, seasonAt, nextSeason, daysTo, roll, LEVELS, LEVEL_XP, SLOTS, ITEMS, BY_KEY, CHEST, CALENDAR, MISSIONS, MISSION_XP, BONUS, emptyStats, dayKey, seasonOpen, daysLeft, missionsFor, normalize, level, claimable, claimLevel, canClaimDaily, claimDaily, missionState, applyMatch };
});
