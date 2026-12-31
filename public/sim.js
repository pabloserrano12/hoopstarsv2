/* HoopStars V2 - shared server and browser simulation */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./forge.js'));
  else root.Sim = factory(root.Forge);
})(typeof self !== 'undefined' ? self : this, function (Forge) {
  'use strict';

  const W = 960, H = 540, FLOOR = 470, G = 1800, BR = 11, PH = 90;
  const HOOP_Y = 260, THREE = 300, DT = 1 / 60;
  const SHOT_V = 620, JUMP_V = 640;
  const INTRO_ENTRY_SECONDS = 2.4, INTRO_PLAYER_SECONDS = 1.5, FINAL_SECONDS = 3; // la final de un torneo abre con su propio cartel
  // Presentación: entran por la puerta y la cámara recorre a cada uno de las zapatillas a la cabeza.
  const introSeconds = (count) => INTRO_ENTRY_SECONDS + count * INTRO_PLAYER_SECONDS;
  const ANIMATION_PACKS = [
    { id: 'neon', name: 'Neon District', icon: '🌃', accent: '#36c9ff', price: 0, requirement: 'Incluido', rarity: 'FREE', desc: 'Centro urbano neón', effects: { two: ['arcade', 'prism', 'comet'], three: ['lightning', 'prism', 'fireworks'], dunk: ['shockwave', 'comic', 'lightning'], block: ['lightning', 'arcade', 'shockwave'] } },
    { id: 'ruby', name: 'Ruby Showtime', icon: '💎', accent: '#ff5268', price: 450, requirement: '5 victorias', rarity: 'EPIC', desc: 'Escenario rojo y destellos', effects: { two: ['inferno', 'meteor', 'confetti'], three: ['fireworks', 'comet', 'bang'], dunk: ['shockwave', 'comic', 'meteor'], block: ['inferno', 'shockwave', 'comic'] } },
    { id: 'violet', name: 'Void Galaxy', icon: '🪐', accent: '#b67cff', price: 650, requirement: '10 triples', rarity: 'LEGENDARIO', desc: 'Espacio profundo y galaxias', effects: { two: ['starburst', 'prism', 'rainbow'], three: ['comet', 'fireworks', 'prism'], dunk: ['meteor', 'starburst', 'shockwave'], block: ['lightning', 'prism', 'comic'] } },
    { id: 'volt', name: 'Volt Arena', icon: '⚡', accent: '#b8ee4b', price: 800, requirement: '8 mates', rarity: 'LEGENDARIO', desc: 'Rayo verde y marcadores retro', effects: { two: ['arcade', 'confetti', 'lightning'], three: ['lightning', 'fireworks', 'rainbow'], dunk: ['comic', 'shockwave', 'fireworks'], block: ['comic', 'lightning', 'shockwave'] } },
    { id: 'gold', name: 'Golden Hour', icon: '🏆', accent: '#ffd34d', price: 1200, requirement: '20 victorias', rarity: 'MYTHIC', desc: 'Oro, cámaras y éxitos', effects: { two: ['starburst', 'confetti', 'coinrain'], three: ['fireworks', 'comet', 'golden'], dunk: ['meteor', 'shockwave', 'coinrain'], block: ['comic', 'shockwave', 'golden'] } },
    { id: 'ice', name: 'Icebreak League', icon: '❄️', accent: '#78ecff', price: 950, requirement: '25 bloques', rarity: 'ÉPICO', desc: 'Hielo, niebla y auroras', effects: { two: ['prism', 'rainbow', 'arctic'], three: ['comet', 'lightning', 'arctic'], dunk: ['meteor', 'starburst', 'arctic'], block: ['lightning', 'prism', 'arctic'] } },
  ];
  // Animaciones del aro (canastas de 2 y 3): cada pack equipado = un estilo visual distinto. Los ids se conservan por compatibilidad con los datos guardados.
  const HOOP_STYLES = {
    neon: { icon: '⚡', hoopStyle: 'electric', name: 'Brillo eléctrico', desc: 'Pequeños rayos recorren el aro al entrar el balón.' },
    ruby: { icon: '🔆', hoopStyle: 'flash', name: 'Destello de color', desc: 'Un destello cálido ilumina el aro un instante.' },
    violet: { icon: '🌀', hoopStyle: 'ripple', name: 'Ondulación luminosa', desc: 'Ondas de luz se expanden desde el aro.' },
    volt: { icon: '💠', hoopStyle: 'pulse', name: 'Pulso de energía', desc: 'El aro vibra y un haz de energía cae por la red.' },
    gold: { icon: '🌟', hoopStyle: 'halo', name: 'Halo luminoso', desc: 'Un halo dorado suave rodea el aro con chispas.' },
    ice: { icon: '⭕', hoopStyle: 'ring', name: 'Resplandor circular', desc: 'Un anillo de luz crece alrededor del aro.' },
  };
  for (const pk of ANIMATION_PACKS) Object.assign(pk, HOOP_STYLES[pk.id] || { hoopStyle: 'flash' });
  const COMMENTARY_CALLS = {
    two: ['BUCKET!', 'TOO EASY!', 'BUTTER!', 'MID-RANGE MAGIC!', 'CASH!', "HE'S COOKING!", 'WHAT A FINISH!', 'TOUCH OF GOLD!', 'SILKY SMOOTH!', 'COUNT IT!', 'KOBEEEE!!'],
    three: ['FROM DOWNTOWN!', 'BANG!', 'NOTHING BUT NET!', 'LOGO THREE!', 'DEEP!', 'SPLASH!', 'ARE YOU KIDDING ME?!', 'AUTOMATIC!', 'ICE IN HIS VEINS!', 'GOOD NIGHT!', 'CURRYYYY!!'],
    dunk: ['POSTERIZED!!', 'HE JUST FLEW!', 'BOOMSHAKALAKA!', 'GET OUTTA HERE!', 'RIM WRECKER!', 'TOO HIGH!', 'GIVE THIS MAN A MAP!', 'DISRESPECTFUL!', 'HE BROKE THE RIM!', 'WELCOME TO THE HIGHLIGHT REEL!', 'LEBROOOOOOON!!!!'],
    block: ['REJECTED!', 'GET THAT OUTTA HERE!', 'NOT IN MY HOUSE!', 'DENIED!', 'GIMME THAT SHIT!'],
  };
  const SPECIAL_SKILLS = [
    { id: 'oop', name: 'alley-oop', accent: '#ffb02e', price: 0, requirement: 'Incluida', desc: 'ALLEY-OOP' },
    { id: 'stick', name: 'stick', accent: '#7cff86', price: 0, requirement: 'Incluida', desc: 'PALITO' },
    { id: 'bird', name: 'bird', accent: '#78ecff', price: 0, requirement: 'Incluida', desc: 'ANDRÉS' },
    { id: 'catapult-bomb', name: 'catapult', accent: '#ff8a32', price: 0, requirement: 'Incluida', desc: 'JOSE' },
    { id: 'guillermo', name: '180º jump', accent: '#c7d0d8', price: 0, requirement: 'Incluida', desc: 'GUILLERMO' },
    { id: 'gonzalo', name: 'stepback', accent: '#ffcf70', price: 0, requirement: 'Incluida', desc: 'GONZALO' },
    { id: 'serrano', name: 'fadeaway', accent: '#c69cff', price: 0, requirement: 'Incluida', desc: 'SERRANO' },
    { id: 'mikel', name: 'jiraffe', accent: '#79e6c1', price: 0, requirement: 'Incluida', desc: 'MIKEL' },
    { id: 'herrer', name: 'kyrie irving', accent: '#ff83aa', price: 0, requirement: 'Incluida', desc: 'HERRER' },
    { id: 'alex', name: 'round and round', accent: '#9aaeff', price: 0, requirement: 'Incluida', desc: 'ALEX' },
    { id: 'nico', name: 'elbow push', accent: '#ff9b54', price: 0, requirement: 'Incluida', desc: 'NICO' },
    { id: 'antman', name: 'antman', accent: '#b8ee4b', price: 0, requirement: 'Incluida', desc: 'GONZALÍN' },
    { id: 'soccer', name: 'soccer', accent: '#62e8a4', price: 0, requirement: 'Incluida', desc: 'HUGI' },
  ];
  const SHOP_CATALOG = {
    uniforms: [
      { id: 'classic', name: 'Clásica', price: 0, requirement: 'Incluido', category: 'uniforms', icon: '👕', accent: '#ffffff' },
      { id: 'striped', name: 'Rayas calle', price: 220, requirement: '10 puntos', category: 'uniforms', icon: '🏀', accent: '#ffb52e' },
      { id: 'split', name: 'Mitad y mitad', price: 480, requirement: '5 victorias', category: 'uniforms', icon: '◐', accent: '#5dd6ff' },
      { id: 'galaxy', name: 'Galaxy Jersey', price: 760, requirement: '10 mates', category: 'uniforms', icon: '🌌', accent: '#b67cff' },
      { id: 'chrome', name: 'Chrome Elite', price: 1100, requirement: '20 victorias', category: 'uniforms', icon: '◆', accent: '#dfeaff' },
      { id: 'sash', name: 'Banda diagonal', price: 300, requirement: '6 victorias', category: 'uniforms', icon: '⚡', accent: '#ffd34d' },
      { id: 'hoops', name: 'Aros horizontales', price: 420, requirement: '9 victorias', category: 'uniforms', icon: '🏀', accent: '#ffffff' },
    ],
    colors: [
      { id: 'team', name: 'Color del equipo', price: 0, requirement: 'Incluido', category: 'colors', icon: '🎨', accent: '#ffffff' },
      { id: 'cyan', name: 'Cian eléctrico', price: 180, requirement: '3 victorias', category: 'colors', icon: '🔵', accent: '#36c9ff' },
      { id: 'pink', name: 'Fucsia explosivo', price: 260, requirement: '5 triples', category: 'colors', icon: '🩷', accent: '#ff4f8b' },
      { id: 'lime', name: 'Volt verde', price: 340, requirement: '8 bloqueos', category: 'colors', icon: '🟢', accent: '#b8ee4b' },
      { id: 'gold', name: 'Oro campeón', price: 700, requirement: '15 victorias', category: 'colors', icon: '🟡', accent: '#ffd34d' },
      { id: 'violet', name: 'Violeta ultra', price: 420, requirement: '10 victorias', category: 'colors', icon: '🟣', accent: '#9a5cff' },
      { id: 'crimson', name: 'Carmesí', price: 460, requirement: '11 victorias', category: 'colors', icon: '🔴', accent: '#e0243d' },
      { id: 'mint', name: 'Menta glacial', price: 520, requirement: '13 victorias', category: 'colors', icon: '❄️', accent: '#35e0a8' },
    ],
    shoes: [
      { id: 'court', name: 'Zapatillas básicas', price: 0, requirement: 'Incluido', category: 'shoes', icon: '👟', accent: '#f4f4f4' },
      { id: 'sky', name: 'Sky Dunks', price: 300, requirement: '5 mates', category: 'shoes', icon: '👟', accent: '#36c9ff' },
      { id: 'fire', name: 'Firecourt', price: 520, requirement: '8 victorias', category: 'shoes', icon: '🔥', accent: '#ff6a38' },
      { id: 'void', name: 'Void Leapers', price: 850, requirement: '12 mates', category: 'shoes', icon: '🪐', accent: '#b67cff' },
      { id: 'mint', name: 'Mint Runners', price: 380, requirement: '6 mates', category: 'shoes', icon: '❄️', accent: '#35e0a8' },
      { id: 'gold', name: 'Gold Rush', price: 640, requirement: '10 triples', category: 'shoes', icon: '👑', accent: '#ffc83d' },
      { id: 'neon', name: 'Neon Volt', price: 720, requirement: '15 mates', category: 'shoes', icon: '⚡', accent: '#c6ff3d' },
    ],
    hair: [
      { id: 'fade', name: 'Fade limpio', price: 0, requirement: 'Incluido', category: 'hair', icon: '💈', accent: '#2b1b0e' },
      { id: 'afro', name: 'Afro estrella', price: 260, requirement: '3 victorias', category: 'hair', icon: '☁️', accent: '#17121b' },
      { id: 'mohawk', name: 'Mohawk eléctrico', price: 380, requirement: '5 victorias', category: 'hair', icon: '⚡', accent: '#ffd34d' },
      { id: 'curls', name: 'Rizos fuego', price: 520, requirement: '8 victorias', category: 'hair', icon: '🔥', accent: '#b8422d' },
      { id: 'braids', name: 'Trenzas pro', price: 700, requirement: '12 victorias', category: 'hair', icon: '〰️', accent: '#17121b' },
      { id: 'buzz', name: 'Rapado militar', price: 120, requirement: '1 victoria', category: 'hair', icon: '💈', accent: '#241812' },
      { id: 'bun', name: 'Moño alto', price: 340, requirement: '4 victorias', category: 'hair', icon: '🌀', accent: '#3a2414' },
      { id: 'long', name: 'Melena larga', price: 440, requirement: '7 victorias', category: 'hair', icon: '☁️', accent: '#5a3a1a' },
      { id: 'spikes', name: 'Pinchos', price: 600, requirement: '10 victorias', category: 'hair', icon: '⚡', accent: '#36c9ff' },
    ],
    faces: [
      { id: 'clean', name: 'Cara limpia', price: 0, requirement: 'Incluido', category: 'faces', icon: '🙂', accent: '#f1c27d' },
      { id: 'shades', name: 'Gafas espejo', price: 320, requirement: '5 triples', category: 'faces', icon: '🕶️', accent: '#36c9ff' },
      { id: 'paint', name: 'Pintura de guerra', price: 460, requirement: '8 victorias', category: 'faces', icon: '🎨', accent: '#ff5268' },
      { id: 'beard', name: 'Barba de leyenda', price: 580, requirement: '10 victorias', category: 'faces', icon: '🧔', accent: '#5a3a1a' },
      { id: 'bandana', name: 'Bandana callejera', price: 760, requirement: '15 victorias', category: 'faces', icon: '🧢', accent: '#b67cff' },
      { id: 'freckles', name: 'Pecas', price: 140, requirement: '2 victorias', category: 'faces', icon: '🙂', accent: '#b8734a' },
      { id: 'eyeblack', name: 'Franja negra', price: 280, requirement: '4 victorias', category: 'faces', icon: '🛡️', accent: '#111111' },
      { id: 'scar', name: 'Cicatriz de guerra', price: 520, requirement: '9 victorias', category: 'faces', icon: '⚡', accent: '#d9786a' },
    ],
    skin: [
      { id: 'skin-light', name: 'Marfil', price: 0, requirement: 'Incluido', category: 'skin', icon: '🤍', accent: '#f1c27d', value: '#f1c27d' },
      { id: 'skin-sand', name: 'Arena', price: 180, requirement: '2 victorias', category: 'skin', icon: '🟤', accent: '#e0ac69', value: '#e0ac69' },
      { id: 'skin-copper', name: 'Cobre', price: 280, requirement: '4 victorias', category: 'skin', icon: '🟠', accent: '#c68642', value: '#c68642' },
      { id: 'skin-umber', name: 'Ébano cálido', price: 380, requirement: '6 victorias', category: 'skin', icon: '🟫', accent: '#8d5524', value: '#8d5524' },
      { id: 'skin-deep', name: 'Caoba', price: 520, requirement: '10 victorias', category: 'skin', icon: '🟤', accent: '#6f3b26', value: '#6f3b26' },
      { id: 'skin-rose', name: 'Porcelana', price: 120, requirement: '1 victoria', category: 'skin', icon: '🤍', accent: '#f6d5b8', value: '#f6d5b8' },
      { id: 'skin-tan', name: 'Bronceado', price: 220, requirement: '3 victorias', category: 'skin', icon: '🟠', accent: '#d19a66', value: '#d19a66' },
      { id: 'skin-ebony', name: 'Ébano profundo', price: 640, requirement: '14 victorias', category: 'skin', icon: '🟤', accent: '#4a2a1c', value: '#4a2a1c' },
    ],
    crowd: [
      { id: 'colors', name: 'Grada de colores', price: 0, requirement: 'Incluido', category: 'crowd', icon: '🙌', accent: '#ffd34d' },
      { id: 'ultras', name: 'Ultras con banderas', price: 900, requirement: '25 victorias', category: 'crowd', icon: '🚩', accent: '#ff5268' },
      { id: 'mascots', name: 'Mascotas de grada', price: 1600, requirement: '50 victorias', category: 'crowd', icon: '🐯', accent: '#b8ee4b' },
      { id: 'packed', name: 'Grada a reventar', price: 2400, requirement: '75 victorias', category: 'crowd', icon: '📣', accent: '#ff9d42' },
      { id: 'superfans', name: 'Arena legendaria', price: 3600, requirement: '100 victorias', category: 'crowd', icon: '🏟️', accent: '#ffd34d' },
    ],
    shorts: [
      { id: 'classic', name: 'Short clásico', price: 0, requirement: 'Incluido', category: 'shorts', icon: '🩳', accent: '#ffffff' },
      { id: 'striped', name: 'Short a rayas', price: 240, requirement: '5 victorias', category: 'shorts', icon: '〰️', accent: '#ffb52e' },
      { id: 'chrome', name: 'Short cromado', price: 560, requirement: '12 victorias', category: 'shorts', icon: '✨', accent: '#dfeaff' },
      { id: 'sidebar', name: 'Short franja lateral', price: 320, requirement: '7 victorias', category: 'shorts', icon: '⚡', accent: '#ffffff' },
      { id: 'twotone', name: 'Short bicolor', price: 420, requirement: '9 victorias', category: 'shorts', icon: '🎨', accent: '#ffd34d' },
    ],
    builds: [
      { id: 'my-build', name: 'Mi build', price: 5000, requirement: '60 victorias · última mejora', category: 'builds', icon: '🧬', accent: '#ff8a1a' },
    ],
    specials: SPECIAL_SKILLS.map((skill) => Object.assign({ category: 'specials' }, skill)),
    calls: Object.entries(COMMENTARY_CALLS).flatMap(([kind, lines]) => lines.map((name, callIndex) => {
      const target = callIndex * 2;
      const requirement = callIndex === 0 ? 'Incluido' :
        kind === 'two' ? target + ' victorias' :
          kind === 'three' ? target + ' triples' :
            kind === 'dunk' ? target + ' mates' : target + ' tapones';
      return {
        id: kind + '-' + callIndex, name, category: 'calls', callKind: kind, callIndex,
        price: callIndex === 0 ? 0 : 100 + callIndex * 45, requirement,
        accent: kind === 'two' ? '#ffd34d' : kind === 'three' ? '#36c9ff' : kind === 'dunk' ? '#ff5268' : '#b8ee4b',
      };
    })),
  };
  const ANIMATION_OPTIONS = {
    general: ['classic', 'arcade', 'flow'],
    run: ['stride', 'bounce', 'glide'],
    dribble: ['steady', 'crossover', 'low'],
    jump: ['tuck', 'scissor', 'float'],
    shoot: ['set', 'onehand', 'fade'],
    dunk: ['onehand', 'twohand', 'windmill'],
    pack: ANIMATION_PACKS.map((pack) => pack.id),
  };
  const DEFAULT_ANIMATIONS = {
    general: 'classic', run: 'stride', dribble: 'steady', jump: 'tuck', shoot: 'set', dunk: 'onehand',
    pack: 'neon',
  };
  const normalizeAnimations = (value) => {
    const result = {};
    for (const key of Object.keys(ANIMATION_OPTIONS)) {
      const selected = value && value[key];
      if (key === 'pack') {
        const aliases = { inferno: 'ruby', cosmic: 'violet', party: 'volt' };
        const packId = aliases[selected] || selected;
        result[key] = ANIMATION_OPTIONS[key].includes(packId) ? packId : DEFAULT_ANIMATIONS[key];
      } else {
        result[key] = ANIMATION_OPTIONS[key].includes(selected) ? selected : DEFAULT_ANIMATIONS[key];
      }
    }
    return result;
  };
  function animationPack(packId) {
    return ANIMATION_PACKS.find((item) => item.id === packId) || ANIMATION_PACKS[0];
  }
  function shuffledCycle(options, seedText, index) {
    const turn = Math.max(0, Number.isInteger(index) ? index : 0), cycle = Math.floor(turn / options.length);
    let seed = 2166136261;
    for (const char of (seedText + ':' + cycle)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
    const shuffled = options.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled[turn % options.length];
  }
  function packAnimation(packId, kind, index, player) {
    const pack = animationPack(packId);
    const styles = pack.effects[kind];
    if (!styles || !styles.length) return 'lightning';
    return shuffledCycle(styles, pack.id + ':' + kind + ':' + player, index);
  }
  function packMoment(packId, kind, index, player) {
    if (kind !== 'two' && kind !== 'three' && kind !== 'dunk') return 0;
    const options = Array.from({ length: 10 }, (_, i) => i);
    const pack = animationPack(packId);
    return shuffledCycle(options, pack.id + ':moment:' + kind + ':' + player, index);
  }
  const BUILD_STATS = ['speed', 'jump', 'shoot', 'steal', 'block'];
  const BUILD_POINTS = 25, BUILD_MIN = 1, BUILD_MAX = 9;
  const DEFAULT_BUILD = { speed: 5, jump: 5, shoot: 5, steal: 5, block: 5 };
  function normalizeBuild(value) {
    if (!value || typeof value !== 'object') return Object.assign({}, DEFAULT_BUILD);
    const build = {};
    let total = 0;
    for (const key of BUILD_STATS) {
      const points = value[key];
      if (!Number.isInteger(points) || points < BUILD_MIN || points > BUILD_MAX) return Object.assign({}, DEFAULT_BUILD);
      build[key] = points; total += points;
    }
    return total <= BUILD_POINTS ? build : Object.assign({}, DEFAULT_BUILD);
  }
  function buildStats(value) {
    const build = normalizeBuild(value), stats = {};
    for (const key of BUILD_STATS) stats[key] = 0.75 + build[key] * 0.05;
    return stats;
  }
  const DEFAULT_CUSTOMIZATION = {
    skin: '#f1c27d', hair: '#2b1b0e', jersey: 'classic', shorts: 'classic',
    shoes: 'court', accent: '#ffffff', special: 'oop', calls: { two: [0], three: [0], dunk: [0], block: [0] },
    hairStyle: 'fade', face: 'clean', crowd: 'colors',
    identity: { name: '', number: null, c1: null, c2: null },
    stands: { density: 'mid', shirts: 'team', flag: null, banners: [], lights: 'none', cheer: 'normal' },
    fxColor: null,
  };
  const HEX = /^#[0-9a-f]{6}$/i;
  const cleanText = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  function normalizeIdentity(v) {
    v = v && typeof v === 'object' ? v : {};
    const num = Number.isInteger(v.number) && v.number >= 0 && v.number <= 99 ? v.number : null;
    return { name: cleanText(v.name, 14), number: num, c1: HEX.test(v.c1) ? v.c1.toLowerCase() : null, c2: HEX.test(v.c2) ? v.c2.toLowerCase() : null };
  }
  const BANNER_SHAPES = ['rect', 'round', 'pennant', 'arrow', 'shield'], BANNER_SIZES = ['s', 'm', 'l'], MAX_BANNERS = 5;
  function normalizeBanners(v) {
    let list = Array.isArray(v.banners) ? v.banners : [];
    if (!list.length && typeof v.banner === 'string' && v.banner.trim()) list = [{ text: v.banner }]; // migración del cartel único antiguo
    return list.slice(0, MAX_BANNERS).filter((b) => b && typeof b === 'object').map((b) => ({
      text: cleanText(b.text, 18).toUpperCase(),
      shape: BANNER_SHAPES.includes(b.shape) ? b.shape : 'rect',
      size: BANNER_SIZES.includes(b.size) ? b.size : 'm',
      color: HEX.test(b.color) ? b.color.toLowerCase() : '#ffd34d',
    }));
  }
  function normalizeStands(v) {
    v = v && typeof v === 'object' ? v : {};
    return {
      density: ['low', 'mid', 'high'].includes(v.density) ? v.density : 'mid',
      shirts: HEX.test(v.shirts) ? v.shirts.toLowerCase() : 'team',
      flag: HEX.test(v.flag) ? v.flag.toLowerCase() : null,
      banners: normalizeBanners(v),
      lights: HEX.test(v.lights) ? v.lights.toLowerCase() : 'none',
      cheer: ['calm', 'normal', 'wild'].includes(v.cheer) ? v.cheer : 'normal',
    };
  }
  // Equipo efectivo de un jugador: su identidad propia manda; el índice antiguo solo rellena huecos (migración).
  function resolveTeam(info) {
    const base = TEAMS[((info.team | 0) % TEAMS.length + TEAMS.length) % TEAMS.length];
    const id = info.customization && info.customization.identity;
    if (!id) return base;
    return Object.assign({}, base, { name: id.name || base.name, c1: id.c1 || base.c1, c2: id.c2 || base.c2 });
  }
  const jerseyNumber = (info) => {
    const id = info.customization && info.customization.identity;
    return id && Number.isInteger(id.number) ? id.number : ((info.char | 0) + 1);
  };
  const lumDist = (a, b) => {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const x = p(a), y = p(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  };
  // Evita que ambos lados salgan con el mismo color principal.
  function separateTeams(infos) {
    const out = infos.map((i) => Object.assign({}, i, { customization: normalizeCustomization(i.customization) }));
    const side = (i, k) => (i.side != null ? i.side : (out.length === 4 ? Math.floor(k / 2) : k));
    const a = out.find((i, k) => side(i, k) === 0), b = out.find((i, k) => side(i, k) === 1);
    if (!a || !b) return out;
    const ta = resolveTeam(a);
    let tb = resolveTeam(b);
    if (lumDist(ta.c1, tb.c1) < 90) {
      let c1 = tb.c2, c2 = tb.c1;
      if (lumDist(ta.c1, c1) < 90) { c1 = '#' + [1, 3, 5].map((i) => (255 - parseInt(tb.c1.slice(i, i + 2), 16)).toString(16).padStart(2, '0')).join(''); }
      out.forEach((i, k) => { if (side(i, k) === 1) i.customization.identity = Object.assign({}, i.customization.identity, { name: tb.name, c1, c2 }); });
    }
    return out;
  }
  // El coche: carrocería, pintura, acabado, llantas... Los colores y formas viven en la tienda; aquí solo se guarda el nombre.
  const CAR_BASE = { carBody: 'gt', carPaint: 'red', carTrim: 'white', carFinish: 'gloss', carWheels: 'five', carRim: 'silver', carDecal: '', carWing: '', carGlow: '', carBoom: '' };
  const PASS_KEYS = ['ball', 'trail', 'celebration', 'pet', 'hat', 'title', 'frame', 'socks', 'arm', 'back', 'ink'];
  function normalizeCustomization(value) {
    value = value && typeof value === 'object' ? value : {};
    return {
      streak: Math.max(0, Math.min(9999, Math.floor(Number(value.streak) || 0))), // victorias seguidas: se ve debajo del título
      skin: /^#[0-9a-f]{6}$/i.test(value.skin) ? value.skin : DEFAULT_CUSTOMIZATION.skin,
      hair: /^#[0-9a-f]{6}$/i.test(value.hair) ? value.hair : DEFAULT_CUSTOMIZATION.hair,
      jersey: String(value.jersey || 'classic').slice(0, 24),
      shorts: String(value.shorts || 'classic').slice(0, 24),
      shoes: String(value.shoes || 'court').slice(0, 24),
      accent: /^#[0-9a-f]{6}$/i.test(value.accent) ? value.accent : DEFAULT_CUSTOMIZATION.accent,
      forge: Forge.normalize(value.forge), // su habilidad personalizada, si ha creado alguna
      special: value.special === 'none' || (value.special === 'custom' && Forge.normalize(value.forge)) || SPECIAL_SKILLS.some((skill) => skill.id === value.special) ? value.special : DEFAULT_CUSTOMIZATION.special,
      calls: Object.fromEntries(Object.entries(COMMENTARY_CALLS).map(([kind, lines]) => {
        const selected = value.calls && value.calls[kind];
        // Admite perfiles antiguos (un único índice) y los nuevos con varias frases activadas.
        const indices = Array.isArray(selected) ? selected : Number.isInteger(selected) ? [selected] : [0];
        return [kind, [...new Set(indices.filter((index) => Number.isInteger(index) && index >= 0 && index < lines.length))]];
      })),
      hairStyle: ['fade', 'afro', 'mohawk', 'curls', 'braids', 'buzz', 'bun', 'long', 'spikes', 'ponytail', 'pigtails', 'bob', 'side', 'bowl', 'mullet', 'dreads', 'tupe', 'flat', 'shaved'].includes(value.hairStyle) ? value.hairStyle : DEFAULT_CUSTOMIZATION.hairStyle,
      face: ['clean', 'shades', 'paint', 'beard', 'bandana', 'freckles', 'eyeblack', 'scar', 'glasses', 'blush', 'mustache', 'goatee', 'bandaid', 'star', 'mask', 'patch', 'monocle', 'laser'].includes(value.face) ? value.face : DEFAULT_CUSTOMIZATION.face,
      crowd: ['colors', 'ultras', 'mascots', 'packed', 'superfans'].includes(value.crowd) ? value.crowd : DEFAULT_CUSTOMIZATION.crowd,
      identity: normalizeIdentity(value.identity),
      stands: normalizeStands(value.stands),
      fxColor: HEX.test(value.fxColor) ? value.fxColor.toLowerCase() : null,
      // Objetos que se pueden llevar o no ('' = ninguno).
      ...Object.fromEntries(PASS_KEYS.map((key) => [key, /^[a-z]{1,16}$/.test(value[key]) ? value[key] : ''])),
      dance: /^[a-z]{1,16}$/.test(value.dance) ? value.dance : '',
      ...Object.fromEntries(Object.keys(CAR_BASE).map((key) => [key, /^[a-z]{1,16}$/.test(value[key]) ? value[key] : CAR_BASE[key]])),
    };
  }

  // Jugadores guardados: 5 ranuras con la apariencia, identidad y habilidades (no la grada ni las frases).
  const SAVED_SLOTS = 5;
  const PLAYER_LOOK_KEYS = ['skin', 'hair', 'jersey', 'shorts', 'shoes', 'accent', 'special', 'forge', 'hairStyle', 'face', 'identity', 'fxColor', 'ball', 'trail', 'dance', 'celebration', 'pet', 'hat', 'title', 'frame', 'socks', 'arm', 'back', 'ink'];
  function normalizePlayer(value) {
    if (!value || typeof value !== 'object') return null;
    const custom = normalizeCustomization(value.customization);
    return {
      name: String(value.name || '').replace(/[<>]/g, '').slice(0, 14) || 'Jugador',
      char: ((value.char | 0) % CHARS.length + CHARS.length) % CHARS.length,
      team: ((value.team | 0) % TEAMS.length + TEAMS.length) % TEAMS.length,
      buildMode: value.buildMode === 'custom' ? 'custom' : 'preset',
      build: normalizeBuild(value.build),
      animations: normalizeAnimations(value.animations),
      customization: Object.fromEntries(PLAYER_LOOK_KEYS.map((key) => [key, custom[key]])),
    };
  }
  const normalizeSavedPlayers = (value) => Array.from({ length: SAVED_SLOTS }, (_, i) => normalizePlayer(Array.isArray(value) ? value[i] : null));

  const CHARS = [
    { name: 'Rex',    skin: '#f1c27d', hair: '#2b1b0e', speed: 1.00, jump: 1.00, shoot: 1.00, steal: 1.00, block: 1.00, desc: 'Equilibrado' },
    { name: 'Blaze',  skin: '#c68642', hair: '#111111', speed: 1.12, jump: 0.98, shoot: 0.92, steal: 1.05, block: 0.95, desc: 'Rápido' },
    { name: 'Tank',   skin: '#8d5524', hair: '#111111', speed: 0.90, jump: 0.97, shoot: 0.97, steal: 1.00, block: 1.15, desc: 'Bloqueador' },
    { name: 'Sniper', skin: '#ffdbac', hair: '#d9a441', speed: 0.95, jump: 1.00, shoot: 1.12, steal: 0.90, block: 0.95, desc: 'Tirador' },
    { name: 'Ghost',  skin: '#e0ac69', hair: '#5a3a1a', speed: 1.03, jump: 1.00, shoot: 0.95, steal: 1.20, block: 1.00, desc: 'Ladrón' },
    { name: 'Hops',   skin: '#a0522d', hair: '#111111', speed: 1.00, jump: 1.10, shoot: 0.97, steal: 0.95, block: 1.10, desc: 'Saltarín' },
    { name: 'Nova',   skin: '#f5cba7', hair: '#a33a2a', speed: 1.06, jump: 1.03, shoot: 1.05, steal: 0.92, block: 0.92, desc: 'Anotador' },
    { name: 'Dash',   skin: '#6f4e37', hair: '#111111', speed: 1.15, jump: 0.95, shoot: 0.90, steal: 1.10, block: 0.95, desc: 'Velocista' },
    // De temporada: solo salen en el Hoop Pass. `form` es su dibujo (hero-art.js). No son mejores, solo distintos.
    { name: 'Yeti',     form: 'yeti',    skin: '#e9f3ff', hair: '#ffffff', speed: 0.93, jump: 0.98, shoot: 1.00, steal: 0.95, block: 1.18, desc: 'Muralla de nieve' },
    { name: 'Voltio',   form: 'volt',    skin: '#8b93d6', hair: '#111111', speed: 1.10, jump: 1.00, shoot: 1.06, steal: 1.00, block: 0.90, desc: 'Pura chispa' },
    { name: 'Balam',    form: 'jaguar',  skin: '#f4a92c', hair: '#4a2408', speed: 1.08, jump: 1.08, shoot: 0.92, steal: 1.08, block: 0.92, desc: 'Cazador' },
    { name: 'Colmillo', form: 'shark',   skin: '#6aa3cf', hair: '#4a7ba6', speed: 1.00, jump: 0.95, shoot: 0.92, steal: 1.10, block: 1.10, desc: 'Depredador' },
    { name: 'Zyx',      form: 'alien',   skin: '#7be05a', hair: '#58b83f', speed: 0.97, jump: 1.12, shoot: 1.06, steal: 0.97, block: 0.95, desc: 'Ingrávido' },
    { name: 'Calabazo', form: 'pumpkin', skin: '#6b4a8f', hair: '#3f7d32', speed: 1.00, jump: 0.95, shoot: 1.10, steal: 1.08, block: 0.93, desc: 'Pillo' },
  ];
  // Los de siempre van primero: son los que se venden y los que puede llevar la máquina.
  const BASE_CHARS = CHARS.filter((c) => !c.form).length;
  SHOP_CATALOG.characters = CHARS.slice(0, BASE_CHARS).map((char, index) => ({
    id: 'char-' + index, name: char.name, price: index === 0 ? 0 : 320 + index * 180,
    requirement: index === 0 ? 'Incluido' : (index < 4 ? '3 victorias' : '12 victorias'),
    category: 'characters', icon: index === 0 ? '🏀' : '⭐', accent: char.skin,
  }));
  const TEAMS = [
    { name: 'Tigres',    c1: '#e8552b', c2: '#ffffff' },
    { name: 'Tiburones', c1: '#1f77d0', c2: '#e8f1ff' },
    { name: 'Halcones',  c1: '#2e9e5b', c2: '#ffe14d' },
    { name: 'Reyes',     c1: '#7b3fc4', c2: '#ffd34d' },
    { name: 'Lobos',     c1: '#3d4452', c2: '#ff6b6b' },
    { name: 'Toros',     c1: '#c4223a', c2: '#111111' },
    { name: 'Rayos',     c1: '#f2c200', c2: '#1a1a1a' },
    { name: 'Orcas',     c1: '#111111', c2: '#35d0ff' },
  ];

  // Canasta que ataca cada jugador: el 0 ataca la derecha, el 1 la izquierda
  const HOOPS = [
    { cx: W - 76, ex: W - 50, ix: W - 102, dir: -1, bx0: W - 45, bx1: W - 36 },
    { cx: 76, ex: 50, ix: 102, dir: 1, bx0: 36, bx1: 45 },
  ];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ----------------------------------------------------------- modos locos
  // Cada modo solo cambia unos parámetros del partido; las reglas y el marcador son los de siempre.
  const MODES = {
    giant: { name: 'Canasta gigante', icon: '🏟️', text: 'Un aro enorme: casi todo entra.', ring: 1.9 },
    moon: { name: 'Gravedad lunar', icon: '🌙', text: 'Saltos eternos y tiros flotando.', gravity: 0.45, jump: 0.82 },
    ice: { name: 'Pista de hielo', icon: '🧊', text: 'Frenar es imposible: resbalas todo el rato.', grip: 0.17 },
    moving: { name: 'Canasta en movimiento', icon: '🎢', text: 'Los aros suben y bajan sin parar.', sway: 52 },
    turbo: { name: 'Turbo', icon: '⚡', text: 'Todos corren el doble y la SUPER se carga sola.', speed: 1.5, charge: 9 },
    bouncy: { name: 'Balón loco', icon: '🤪', text: 'El balón rebota como una pelota de goma.', bounce: 1 },
    bighead: { name: 'Cabezones', icon: '🗿', text: 'Cabezas gigantes que también taponan.', head: 2.1, reach: 1.3 },
    dark: { name: 'Apagón', icon: '🔦', text: 'Se va la luz: solo se ve cerca del balón y de los jugadores.', dark: 1 },
    icefoot: { name: 'Fútbol sobre hielo', icon: '⛸️', text: 'Fútbol en una pista de patinaje.', sport: 'football', grip: 0.45 },
    // Los que siguen (`day`) solo salen como modo de hoy de su deporte, no en la lista de modos locos.
    biggoal: { name: 'Porterías gigantes', icon: '🥅', text: 'El portero no llega a todo: chuta desde donde quieras.', sport: 'football', goal: 1.55, day: 1 },
    nokeeper: { name: 'Sin porteros', icon: '🚪', text: 'Porterías pequeñas y vacías: puntería.', sport: 'football', goal: 0.6, keeper: 0, day: 1 },
    pinball: { name: 'Balón de goma', icon: '🪀', text: 'El balón rebota en las paredes y no se frena.', sport: 'football', bounce: 1, day: 1 },
    fastfoot: { name: 'Fútbol turbo', icon: '⚡', text: 'Todos corren mucho más.', sport: 'football', speed: 1.4, charge: 4, day: 1 },
    superfoot: { name: 'Lluvia de súpers', icon: '🌟', text: 'La SUPER se carga en unos segundos.', sport: 'football', charge: 16, day: 1 },
    moonball: { name: 'Sin peso', icon: '🌙', text: 'Coches y balón caen como en la Luna.', sport: 'turbo', gravity: 0.45, day: 1 },
    fulltank: { name: 'Depósito infinito', icon: '⛽', text: 'El turbo no se gasta nunca.', sport: 'turbo', turbo: 1, day: 1 },
    rubberball: { name: 'Balón saltarín', icon: '🪀', text: 'El balón rebota como loco en las paredes.', sport: 'turbo', bounce: 0.27, day: 1 },
    balloon: { name: 'Balón globo', icon: '🎈', text: 'El balón flota y casi no cae.', sport: 'turbo', float: 0.4, day: 1 },
    hotrods: { name: 'Coches rapidísimos', icon: '💨', text: 'Todos los coches corren mucho más.', sport: 'turbo', speed: 1.35, day: 1 },
    floaty: { name: 'Balón flotante', icon: '🎈', text: 'El balón cae muy despacio.', sport: 'volley', gravity: 0.55, day: 1 },
    highnet: { name: 'Red gigante', icon: '🧱', text: 'La red está mucho más alta.', sport: 'volley', net: 40, day: 1 },
    lownet: { name: 'Red baja', icon: '📏', text: 'Con la red tan baja, todo son remates.', sport: 'volley', net: -38, day: 1 },
    bigball: { name: 'Balón gigante', icon: '🏐', text: 'Un balón enorme. Ojo con la red.', sport: 'volley', ball: 1.9, day: 1 },
    fastvolley: { name: 'Voleibol turbo', icon: '⚡', text: 'Todos corren más y la SUPER se carga sola.', sport: 'volley', speed: 1.4, charge: 7, day: 1 },
    highjump: { name: 'Supersaltos', icon: '🦘', text: 'Saltas altísimo: remata desde las nubes.', sport: 'volley', jump: 1.25, day: 1 },
    nitro: { name: 'Nitro infinito', icon: '🚀', text: 'El nitro no se gasta nunca.', sport: 'race', nitro: 1, day: 1 },
    icerace: { name: 'Asfalto helado', icon: '🧊', text: 'La pista resbala: frena mucho antes.', sport: 'race', grip: 0.62, day: 1 },
    fastrace: { name: 'Motores trucados', icon: '🔥', text: 'Los coches corren mucho más.', sport: 'race', speed: 1.22, grip: 1.25, day: 1 },
    bumpers: { name: 'Coches de choque', icon: '💥', text: 'Los golpes entre coches son el triple de fuertes.', sport: 'race', bump: 3, day: 1 },
    drifters: { name: 'Reyes del derrape', icon: '🌀', text: 'El nitro solo se llena derrapando, pero muy deprisa.', sport: 'race', drift: 1, day: 1 },
  };
  // El modo de hoy: uno por deporte, el mismo para todo el mundo. El día cambia a medianoche en España.
  const dayModes = (sport) => Object.keys(MODES).filter((id) => (MODES[id].sport || 'basketball') === sport);
  const gameDay = (at) => new Date(at == null ? Date.now() : at).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
  function modeOfDay(sport, day) { const l = dayModes(sport), n = Math.round(Date.parse((day || gameDay()) + 'T12:00:00Z') / 864e5); return l.length ? l[n * (l.length % 5 ? 5 : 3) % l.length] : ''; } // a saltos: no se repite hasta pasar por todos
  // 'random' elige uno distinto en cada partido. Devuelve '' si no hay modo.
  function resolveMode(id) {
    if (id === 'random') { const all = Object.keys(MODES).filter((k) => !MODES[k].day); return all[Math.floor(rnd() * all.length)]; }
    return Object.prototype.hasOwnProperty.call(MODES, id) ? id : '';
  }
  const VENUES = { arena: 'Pabellón', beach: 'Playa', rooftop: 'Azotea de noche', street: 'Barrio', space: 'Espacio', volcano: 'Volcán' };
  function resolveVenue(id) {
    if (id === 'random') { const all = Object.keys(VENUES); return all[Math.floor(rnd() * all.length)]; }
    return Object.prototype.hasOwnProperty.call(VENUES, id) ? id : 'arena';
  }
  // Aros de un partido: el modo puede hacerlos más anchos o moverlos en vertical según el tiempo.
  // `mode` puede ser el nombre de un modo o un objeto con los parámetros (jefes y pistas creadas).
  function hoopsOf(mode, t) {
    const m = (mode && typeof mode === 'object' ? mode : MODES[mode]) || {}, y = HOOP_Y + (m.sway ? Math.sin((t || 0) * 1.25) * m.sway : 0);
    if (!m.ring && !m.sway && !m.slide) return { hoops: HOOPS, y: HOOP_Y };
    const width = 52 * (m.ring || 1), off = m.slide ? (0.5 - 0.5 * Math.cos((t || 0) * 0.9)) * m.slide : 0;
    return { y, hoops: HOOPS.map((h) => { const o = h.dir * off, ex = h.ex + o; return { cx: ex + h.dir * width / 2, ex, ix: ex + h.dir * width, dir: h.dir, bx0: h.bx0 + o, bx1: h.bx1 + o }; }) };
  }
  // Parámetros del partido que se está simulando: cada función pública los fija al entrar.
  let HX = HOOPS, HY = HOOP_Y, GG = G, MOD = {}, BOARD_TOP = 90;
  function use(g) {
    MOD = g.rules || MODES[g.mode] || {}; GG = G * (MOD.gravity || 1); BOARD_TOP = MOD.ring ? 140 : 90;
    const h = hoopsOf(g.rules || g.mode, g.t); HX = h.hoops; HY = h.y;
  }
  // La zona de acierto se estrecha progresivamente al alejarse del aro.
  const shotGreenSize = (dist) => {
    const base = clamp(0.22 - dist * 0.00025, 0.08, 0.22);
    // En el otro mediocampo, la zona perfecta se reduce para exigir más precisión.
    return clamp(base * (dist > W * 0.42 ? 0.82 : 1), 0.065, 0.22);
  };
  const antmanScale = (progress) => 1 - 0.58 * (1 - Math.min(1, Math.abs(progress - 0.5) * 2));
  const rnd = Math.random;

  function mkPlayer(i, cfg, side) {
    cfg = cfg || {};
    const char = (cfg.char | 0) % CHARS.length;
    const customBuild = !!cfg.customBuild, build = normalizeBuild(cfg.build);
    const customization = normalizeCustomization(cfg.customization);
    return {
      i, side, human: !!cfg.human, char, team: (cfg.team | 0) % TEAMS.length, name: cfg.name || 'J' + (i + 1),
      animations: normalizeAnimations(cfg.animations), customBuild, build,
      skill: customization.special, forge: customization.forge, special: null,
      stats: customBuild ? buildStats(build) : CHARS[char],
      x: i === 0 ? 330 : 630, y: FLOOR, vx: 0, vy: 0, face: i === 0 ? 1 : -1, ground: true,
      size: cfg.size || 1, ball: false, shoot: null, fakeT: 0, dashT: 0, dashDir: 1, dashCd: 0,
      dunkT: 0, dunkResolved: false,
      stealT: 0, swatT: 0, stealCd: 0, stunT: 0, knockdownT: 0, stanceT: 0, stanceCd: 0,
      bufU: 0, bufD: 0, bufX: 0, bufZ: 0, bufV: 0, meter: 0, score: 0, hot: 0, oop: null, oopCd: 0, crossT: 0, crossSide: 1,
      inp: { l: false, r: false, u: false, d: false, x: false, z: false, pass: false, pu: false, pd: false, px: false, pz: false, ppass: false, dash: 0 },
    };
  }

  function mkBall() {
    return { x: W / 2, y: 250, py: 250, vx: 0, vy: 0, held: -1, flight: false, live: false, shotBy: -1,
      shotThree: false, sup: false, gravityScale: 1, specialKind: '', specialPhase: '', specialT: 0,
      noPickT: 0, noPickPlayer: -2 };
  }

  function createGame(opts) {
    opts = opts || {};
    const pl = opts.players || [{}, {}];
    if (!Array.isArray(pl) || (pl.length !== 2 && pl.length !== 4)) throw new RangeError('A game needs two or four players.');
    const dur = opts.duration || 60;
    const g = {
      t: 0, time: dur, dur, phase: 'countdown', phaseT: opts.countdown != null ? opts.countdown : 3,
      intro: opts.intro === true, ot: false, buzz: false, buzzT: 0, winner: -1, overT: 0, last: -1,
      training: !!opts.training, tip: true, mode: MODES[opts.mode] ? opts.mode : '', rules: opts.rules ? Object.assign({}, opts.rules) : null, world: opts.world || null, noCine: !!opts.noCine,
      scores: [0, 0], persona: pl.map(() => PERSONAS[Math.floor(rnd() * PERSONAS.length)]), used: {}, maxDef: [0, 0],
      cine: null, beat: null, cw: null, cap: null,
      special: null, specialSeq: 0,
      fxCounters: {}, poss: null, shotClock: opts.shotClock !== false && !opts.training && !opts.world, swatN: Math.floor(rnd() * 3),
      back: [-1, -1], turns: [[0, 1], [0, 1]],
      players: pl.map((cfg, i) => mkPlayer(i, cfg, pl.length === 4 ? (i < 2 ? 0 : 1) : i)), ball: mkBall(), ev: [],
    };
    use(g);
    takeTurns(g, -1); placeStart(g);
    if (g.training) { g.tip = false; giveBall(g, 0); }
    return g;
  }

  // En 2v2, si los dos de un equipo son personas se turnan: una vez saca y empieza detrás uno, y la siguiente el otro. Quien
  // defiende lleva su propia cuenta: si no, metiendo una canasta cada equipo le tocaría siempre al mismo.
  function takeTurns(g, attack) {
    for (const side of [0, 1]) {
      const pair = g.players.filter((p) => p.side === side); if (pair.length !== 2 || !pair.every((p) => p.human)) continue;
      g.back[side] = pair[g.turns[side][attack === side ? 1 : 0]++ % 2].i;
    }
  }

  function placeStart(g) {
    g.players.forEach((p, i) => {
      const firstOnSide = g.players.findIndex((other) => other.side === p.side);
      const slot = g.back[p.side] < 0 ? (i === firstOnSide ? 0 : 1) : (i === g.back[p.side] ? 0 : 1);
      p.x = p.side === 0 ? (slot === 0 ? 330 : 420) : (slot === 0 ? 630 : 540);
      p.y = FLOOR; p.vx = 0; p.vy = 0; p.face = p.side === 0 ? 1 : -1; p.ground = true;
      p.shoot = null; p.dunkT = 0; p.dunkResolved = false;
      p.special = null; p.oop = null; p.crossT = 0;
      p.fakeT = p.dashT = p.stealT = p.swatT = p.stunT = p.knockdownT = p.stanceT = 0; p.ball = false;
      p.bufU = p.bufD = p.bufX = p.bufZ = p.bufV = 0;
    });
    const b = g.ball;
    b.held = -1; b.x = W / 2; b.y = 250; b.py = 250; b.vx = 0; b.vy = 0; b.flight = false; b.live = false;
    b.shotBy = -1; b.sup = false; b.noPickT = 0; b.swat = null; g.poss = null;
    b.gravityScale = 1; b.specialKind = ''; b.specialPhase = ''; b.specialT = 0;
    g.special = null;
  }

  function giveBall(g, i) {
    const b = g.ball;
    g.players.forEach((p) => { p.ball = false; p.oop = null; });
    const p = g.players[i];
    p.ball = true; p.shoot = null; p.dunkT = 0; p.dunkResolved = false; p.fakeT = 0;
    b.held = i; b.swat = null; b.z = 1; b.flight = false; b.live = false; b.shotBy = -1; b.sup = false; b.vx = 0; b.vy = 0;
    b.gravityScale = 1; b.specialKind = ''; b.specialPhase = '';
  }

  function setInput(inp, s) {
    const keys = ['l', 'r', 'u', 'd', 'x', 'z', 'pass'];
    for (const k of keys) {
      const v = !!s[k];
      if (v && !inp[k]) inp['p' + k] = true;
      inp[k] = v;
    }
    if (s.dash === -1 || s.dash === 1) inp.dash = s.dash;
    if (s.u) inp.hold = 0; else if (s.hold > 0) inp.hold = s.hold;
  }

  function startPlay(g) {
    g.phase = 'play';
    g.intro = false;
    if (g.tip) {
      const b = g.ball;
      b.vy = -430; b.vx = (rnd() - 0.5) * 60;
      g.ev.push({ e: 'tip' });
      g.tip = false;
    }
  }

  function restart(g, side) {
    takeTurns(g, side); placeStart(g); const conceder = g.back[side] < 0 ? firstPlayerOnSide(g, side).i : g.back[side];
    g.tip = false;
    if (g.press && conceder === 0) { g.players[1].x = g.players[0].x + g.press; g.players[1].stealCd = 0.6; } // presión: te espera encima al sacar, pero te deja un momento antes de robar
    giveBall(g, conceder);
    g.phase = 'countdown';
    g.phaseT = 0.5;
  }

  function finishRegulation(g) {
    if (g.world && g.world.timeUp(g)) return;
    const a = g.scores[0], b = g.scores[1];
    if (a === b) {
      g.ot = true; g.buzz = false; g.time = 0; g.tip = true;
      takeTurns(g, -1); placeStart(g);
      g.phase = 'countdown'; g.phaseT = 2.5;
      g.ev.push({ e: 'ot' });
    } else {
      g.phase = 'over'; g.winner = a > b ? 0 : 1; g.overT = 0;
      g.ev.push({ e: 'end' });
    }
  }

  // Posesión: cada ataque tiene 12 segundos para tirar. Si se agotan con el balón en la mano, pita y saca el rival.
  // El reloj vuelve a 12 al cambiar de manos o tras un tiro, y no corre con el balón en el aire o en la grada.
  const POSS = 12;
  function possession(g, dt) {
    if (!g.shotClock || g.buzz) return;
    const b = g.ball;
    if (b.swat) return;
    if (b.held < 0) { if (b.live && g.poss) g.poss.shot = true; if (g.poss && !g.poss.shot) g.poss.t = Math.max(0.01, g.poss.t - dt); return; }
    const p = g.players[b.held], c = g.poss;
    if (!c || c.side !== p.side || c.shot) { g.poss = { side: p.side, t: POSS, shot: false }; return; }
    if (p.shoot || p.dunkT > 0 || p.special || p.oop) return; // ya está tirando: vale
    const was = Math.ceil(c.t); c.t -= dt; const now = Math.ceil(c.t);
    if (now < was && now > 0 && now <= 3) g.ev.push({ e: 'poss_low', n: now, p: p.i });
    if (c.t > 0) return;
    g.ev.push({ e: 'poss', p: p.i, x: p.x, y: p.y - PH }); g.lost = p.side; g.poss = null; g.phase = 'scored'; g.phaseT = 0.9; p.vx = 0;
  }

  // Uno de cada tres tapones es un manotazo que manda el balón a la grada. Alguien del público lo coge y lo devuelve.
  const SWAT = [0.62, 1.1, 1.85];
  function swat(g, by, dir) {
    if (g.world || g.training || g.buzz || g.ot || ++g.swatN % 3) return 0;
    const b = g.ball, to = clamp(b.x + dir * (200 + rnd() * 120), 110, W - 110);
    b.swat = { t: 0, x: b.x, y: b.y, to, up: 118 + rnd() * 26, back: clamp((to + W / 2) / 2, 260, W - 260), n: 0 }; b.vx = b.vy = 0; by.swatT = 0.45; by.face = dir; return 1;
  }
  function flySwat(g, dt) {
    const b = g.ball, s = b.swat; s.t += dt;
    if (s.t < SWAT[0]) { const u = s.t / SWAT[0], e = 1 - (1 - u) * (1 - u); b.x = s.x + (s.to - s.x) * e; b.y = s.y + (s.up - s.y) * e - Math.sin(u * Math.PI) * 46; b.z = 1 - 0.42 * e; }
    else if (s.t < SWAT[1]) { if (!s.n) { s.n = 1; g.ev.push({ e: 'swat_catch', x: s.to, y: s.up }); } b.x = s.to; b.y = s.up; b.z = 0.58; }
    else if (s.t < SWAT[2]) { if (s.n === 1) { s.n = 2; g.ev.push({ e: 'swat_back', x: s.to, y: s.up }); } const u = (s.t - SWAT[1]) / (SWAT[2] - SWAT[1]); b.x = s.to + (s.back - s.to) * u; b.y = s.up + (300 - s.up) * u * u - Math.sin(u * Math.PI) * 60; b.z = 0.58 + 0.42 * u; }
    else { b.vx = (s.back - s.to) * 0.35; b.vy = 230; b.x = s.back; b.y = 300; b.swat = null; b.z = 1; b.noPickT = 0; if (g.poss) g.poss.t = Math.max(g.poss.t, 6); }
    b.py = b.y;
  }

  function afterScore(g) {
    if (g.lost != null) { const side = g.lost; g.lost = null; restart(g, 1 - side); return; }
    if (g.world && g.world.after(g)) return;
    if (g.ot) {
      g.phase = 'over'; g.winner = g.last; g.overT = 0;
      g.ev.push({ e: 'end' });
      return;
    }
    if (g.buzz) { finishRegulation(g); return; }
    restart(g, 1 - g.last);
  }

  function firstPlayerOnSide(g, side) {
    return g.players.find((p) => p.side === side);
  }

  function beginSpecialRecovery(g, p) {
    if (p && p.special && p.special.phase !== 'recover') {
      p.special.phase = 'recover';
      p.special.t = 0;
    }
    if (g.special && (!p || g.special.player === p.i) && g.special.phase !== 'recover') {
      g.special.phase = 'recover';
      g.special.t = 0;
    }
  }

  function scored(g, i, dunk) {
    const b = g.ball;
    const p = g.players[i];
    const defender = g.players
      .filter((other) => other.side !== p.side)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const pts = (!dunk && b.shotThree ? 3 : 2) + (!dunk && b.gold ? 1 : 0); b.gold = 0; // el anillo de oro de las pistas creadas suma uno
    const kind = dunk ? 'dunk' : b.shotThree ? 'three' : 'two';
    p.score += pts;
    g.scores[p.side] += pts;
    // Tres canastas seguidas sin que meta el rival: en llamas hasta que meta alguien del otro equipo.
    for (const o of g.players) if (o.side !== p.side) o.hot = 0;
    p.hot++; p.oop = null; if (p.hot === HOT) g.ev.push({ e: 'hot', p: i, x: p.x, y: p.y - PH });
    if (g.world) { g.world.scored(g); if (g.world.boss && p.side === 0) g.world.boss.hurt = 0.7; }
    p.meter = Math.min(100, p.meter + 20);
    g.last = p.side;
    g.phase = 'scored'; g.phaseT = 0.45;
    b.live = false; b.flight = true; b.vx *= 0.25; b.vy = Math.max(b.vy * 0.6, 150);
    const special = g.special && g.special.player === i ? g.special.kind : '';
    if (special) beginSpecialRecovery(g, p);
    b.gravityScale = 1; b.specialKind = ''; b.specialPhase = '';
    g.ev.push({
      e: 'score', p: p.side, scorer: i, defender: defender ? defender.i : -1,
      pts, three: !dunk && b.shotThree ? 1 : 0, dunk: dunk ? 1 : 0, pow: dunk ? Math.round((special ? 1 : p.dunkPow || 0.6) * 100) / 100 : undefined,
      fxIndex: nextFxIndex(g, i, kind), x: HX[p.side].cx, y: HY,
      special,
      scorerX: p.x, scorerY: p.y - PH, targetX: defender ? defender.x : HX[p.side].cx, targetY: defender ? defender.y - PH : HY,
    });
  }

  function nextFxIndex(g, player, kind) {
    const key = player + ':' + kind, index = g.fxCounters[key] || 0;
    g.fxCounters[key] = index + 1;
    return index;
  }

  const HOT = 3;
  const hoopFor = (p) => HX[p.side];
  // Dónde tienen que estar los pies para que la mano (23 px por delante y 127 por encima, a tamaño normal) quede en el aro.
  function dunkSpot(p) {
    const hoop = hoopFor(p);
    return { x: clamp(hoop.cx + hoop.dir * 23 * p.size, 26, W - 26), y: Math.min(FLOOR - 14, HY + 127 * p.size) };
  }
  // Lleva al jugador en parábola hasta ese punto; `left` son los segundos que faltan. Al llegar queda clavado.
  function flyToRim(p, left, dt) {
    const to = dunkSpot(p);
    if (left <= dt * 0.75) { p.vx = 0; p.vy = 0; p.x = to.x; p.y = to.y; } else {
      const n = left / dt, v = (to.y - p.y) / left - GG * left / 2;
      p.vx = (to.x - p.x) / left; p.x += (to.x - p.x) / n; p.y = Math.min(FLOOR, p.y + v * dt + GG * dt * dt / 2); p.vy = v + GG * dt;
    }
    p.ground = false; p.face = -hoopFor(p).dir;
  }
  const otherPlayers = (g, p) => g.players.filter((other) => other.side !== p.side);

  function startDunk(p) {
    const hoop = hoopFor(p);
    if (!p.ball || !(p.ground || p.airT > 0) || p.shoot || Math.abs(hoop.cx - p.x) > 165) return false;
    p.dunkT = 0.42; p.dunkResolved = false; p.hang = false;
    p.dunkPow = clamp(0.2 + Math.abs(p.vx) / 560 * 0.45 + Math.abs(hoop.cx - p.x) / 165 * 0.2 + (p.stats.jump - 0.8) * 0.4, 0.2, 1); // cuanto más lanzado llega, más fuerte es
    p.ground = false; p.fakeT = 0; p.dashT = 0; p.face = -hoop.dir;
    return true;
  }

  function resolveDunk(g, p, defenders) {
    if (p.dunkResolved || !p.ball) return;
    p.dunkResolved = true;
    const hoop = hoopFor(p), b = g.ball;
    const atRim = Math.abs(hoop.cx - p.x) < 108;
    if (!atRim) { g.ev.push({ e: 'dunk_miss', p: p.i }); return; }
    const blocker = defenders.find((o) => Math.abs(o.x - p.x) < 72 && (o.y < FLOOR - 22 || o.stanceT > 0) && o.stunT <= 0);
    if (blocker && rnd() < 0.55) {
      p.ball = false; p.stunT = 0.4;
      b.held = -1; b.x = p.x + p.face * 12; b.y = p.y - PH - 4; b.py = b.y;
      b.vx = -p.face * 180; b.vy = -260; b.flight = false; b.live = false; b.shotBy = -1; b.sup = false;
      b.noPickT = 0.32; b.noPickPlayer = p.i;
      blocker.meter = Math.min(100, blocker.meter + 25); const far = swat(g, blocker, -p.face);
      g.ev.push({ e: 'dunk_block', swat: far, p: p.i, blocker: blocker.i, fxIndex: nextFxIndex(g, blocker.i, 'block'), x: blocker.x, y: blocker.y - PH });
      return;
    }
    p.ball = false; b.held = -1; b.x = hoop.cx; b.y = HY; b.py = HY; p.hang = true; p.dunkT = 0.26;   // se queda un instante colgado del aro
    b.vx = 0; b.vy = 180; b.flight = false; b.live = false; b.shotBy = p.i; b.shotThree = false; b.sup = false;
    const victim = p.special && g.players[p.special.defender]; if (victim) victim.special = null;
    g.ev.push({ e: 'dunk', p: p.i, x: hoop.cx, y: HY });
    scored(g, p.i, true);
  }

  /* ---- Justicia con mala conexión: quien juega lejos del servidor ve a los demás donde estaban hace un instante.
     El servidor apunta por dónde ha pasado cada uno (remember) y, al robar o taponar, mira también dónde los veía él.
     `p.back` son los pasos de retraso de cada jugador, como mucho BACK. Sin retraso no cambia nada. */
  const BACK = 15;
  function remember(g) {
    const l = g.past || (g.past = []); l.push(g.players.map((p) => ({ x: p.x, y: p.y }))); if (l.length > BACK + 1) l.shift();
  }
  function seen(g, p, o) { const l = g.past, h = p.back > 0 && l && l[l.length - 1 - p.back]; return h ? h[o.i] : o; }

  // ------------------------------------------------------------ jugadores
  function doSteal(g, p, o) {
    p.stealCd = 0.85; p.stealT = 0.25;
    const near = (q, dir) => { const dx = (q.x - p.x) * dir; return dx > -14 && dx < 66 * (p.size > 1 ? 1.15 : 1) && Math.abs(q.y - p.y) < 55; }, was = seen(g, p, o);
    const reach = near(o, p.face) || (was !== o && near(was, was.x >= p.x ? 1 : -1));
    if (reach && o.ball && !o.shoot && o.stunT <= 0) {
      const chance = clamp(0.5 * p.stats.steal, 0.2, 0.85);
      if (rnd() < chance) {
        giveBall(g, p.i);
        o.stunT = 0.45;
        p.meter = Math.min(100, p.meter + 22);
        g.ev.push({ e: 'steal', p: p.i, x: p.x, y: p.y - 60 });
        return;
      }
    }
    p.stunT = Math.max(p.stunT, p.wall ? 0.12 * (1 - p.wall) : 0.3); // los altos se recuperan antes de fallar un robo
  }

  function startShot(p) {
    p.shoot = { t: 0, sup: false, fromX: p.x, rel: false };
    p.vy = -SHOT_V * p.stats.jump * (MOD.jump || 1);
    p.vx *= 0.4; p.ground = false; p.fakeT = 0; p.dashT = 0;
    p.face = -hoopFor(p).dir;
  }

  const CROSS = 0.62; // lo que dura el cambio entre las piernas
  const SPECIAL_SAY = 2.6; // segundos que se toma el jugador para decir su frase antes de ejecutar la habilidad
  function activateSpecial(g, p) {
    if (g.special || p.special || p.skill === 'none' || !p.ball || !p.ground || p.shoot || p.meter < 100) return false;
    const kind = p.skill;
    const phase = kind === 'custom' ? 'forge' : kind === 'oop' ? 'oop-smash' : kind === 'bird' ? 'inhale' : kind === 'gonzalo' ? 'stepback' : kind === 'alex' ? 'spin' : kind === 'mikel' ? 'stretch' : kind === 'herrer' ? 'feint' : kind === 'guillermo' ? 'retreat' : kind === 'serrano' ? 'serrano-hop' : kind === 'nico' ? 'elbow-setup' : kind === 'antman' ? 'antman-setup' : kind === 'soccer' ? 'soccer-lift' : 'transform';
    const defender = otherPlayers(g, p).reduce((nearest, other) =>
      Math.abs(other.x - p.x) < Math.abs(nearest.x - p.x) ? other : nearest);
    p.special = { kind, phase, t: 0, startX: p.x, defender: defender ? defender.i : -1 };
    if (defender && (kind === 'nico' || kind === 'antman')) {
      const hoop = hoopFor(p);
      defender.x = W / 2; defender.y = FLOOR; defender.vx = 0; defender.vy = 0; defender.ground = true;
      defender.special = { kind: kind + '-victim', phase: 'hold', t: 0 };
      p.x = kind === 'nico' ? W / 2 + hoop.dir * 48 : W / 2 + hoop.dir * 200;
      p.y = FLOOR; p.vx = 0; p.vy = 0; p.ground = true;
    }
    g.special = { kind, player: p.i, side: p.side, defender: defender ? defender.i : -1, phase: p.special.phase, t: 0, id: ++g.specialSeq, sayT: SPECIAL_SAY };
    p.meter = 0; p.vx = 0; p.dashT = 0; p.fakeT = 0; p.bufU = p.bufD = p.bufX = p.bufZ = 0;
    p.face = -hoopFor(p).dir;
    if (kind === 'serrano') { p.vy = -JUMP_V * 0.48; p.ground = false; }
    if (kind === 'soccer') { p.vy = 0; p.ground = true; }
    g.ev.push({ e: 'special_start', p: p.i, kind, n: kind === 'custom' ? p.forge.n : undefined, say: kind === 'custom' ? p.forge.say : undefined, c: kind === 'custom' ? p.forge.c1 : undefined, id: g.special.id, x: p.x, y: p.y - PH });
    return true;
  }

  function launchSpecialShot(g, p) {
    const kind = p.special.kind;
    if (kind === 'alex') {
      const victim = g.players[p.special.defender];
      if (victim) {
        victim.special = { kind: 'alex-victim', phase: 'airborne', t: 0 };
        victim.vx = hoopFor(p).dir * 115;
        victim.vy = -720;
        victim.ground = false;
      }
    }
    p.special.phase = 'launch'; p.special.t = 0;
    g.special.phase = 'launch'; g.special.t = 0;
    p.shoot = { t: 0, sup: true, fromX: p.x, rel: false, special: kind };
    p.vx = 0; p.fakeT = 0; p.dashT = 0; p.face = -hoopFor(p).dir;
    if (kind === 'stick') { p.vy = -JUMP_V * 1.12; p.ground = false; }
  }

  function completeSpecialLayup(g, p) {
    const hoop = hoopFor(p), b = g.ball;
    p.x = clamp(hoop.cx + hoop.dir * 58, 34, W - 34); p.y = FLOOR - 48; p.vx = 0; p.vy = 0; p.ground = false; p.face = -hoop.dir; p.ball = false;
    p.special.phase = 'flight'; p.special.t = 0; g.special.phase = 'flight'; g.special.t = 0;
    b.held = -1; b.x = hoop.cx; b.y = HY - 10; b.py = b.y; b.vx = 0; b.vy = 120; b.flight = false; b.live = false; b.shotBy = p.i; b.shotThree = false; b.sup = true; b.gravityScale = 1; b.specialKind = ''; b.specialPhase = '';
    const victim = g.players[p.special.defender]; if (victim) victim.special = null;
    g.ev.push({ e: 'shot', p: p.i, three: 0, sup: 1, special: 'antman' }); scored(g, p.i, false);
  }

  function completeSpecialDunk(g, p) {
    const hoop = hoopFor(p), b = g.ball;
    const spot = dunkSpot(p); p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0; p.ground = false; p.dunkT = 0.3; p.dunkResolved = true; p.hang = true;
    p.face = -hoop.dir; p.ball = false; p.special.phase = 'flight'; p.special.t = 0.78;
    g.special.phase = 'flight'; g.special.t = 0;
    b.held = -1; b.x = hoop.cx; b.y = HY; b.py = HY;
    b.vx = 0; b.vy = 180; b.flight = false; b.live = false;
    b.shotBy = p.i; b.shotThree = false; b.sup = true; b.gravityScale = 1;
    b.specialKind = ''; b.specialPhase = '';
    g.ev.push({ e: 'dunk', p: p.i, x: hoop.cx, y: HY });
    scored(g, p.i, true);
  }

  // ---- El superpoder alley-oop: el balón sale disparado al cielo (botándolo contra el suelo, sin ayuda de nadie),
  // el jugador corre, despega, lo caza en lo más alto y lo hunde rompiendo el tablero.
  const OOP = { 'oop-smash': 0.5, 'oop-run': 0.8, 'oop-fly': 0.95, 'oop-slam': 0.17 }, OOP_NEXT = { 'oop-smash': 'oop-run', 'oop-run': 'oop-fly', 'oop-fly': 'oop-slam' };
  function oopApex(p) { const hoop = hoopFor(p), to = dunkSpot(p); return { x: clamp(hoop.cx + hoop.dir * 74, 26, W - 26), y: to.y - 78 }; }
  function oopTurn(g, p, phase) { p.special.phase = phase; p.special.t = 0; p.special.fromX = p.x; g.special.phase = phase; g.special.t = 0; }
  function advanceOopSuper(g, p, action) {
    const hoop = hoopFor(p), u = Math.min(1, action.t / OOP[action.phase]), b = g.ball, top = oopApex(p); p.face = -hoop.dir; action.vx = 0;
    if (action.phase === 'oop-smash') {
      if (action.fromX == null) action.fromX = p.x; p.y = FLOOR - Math.sin(Math.min(1, u / 0.72) * Math.PI) * 46;
      if (u >= 0.72 && p.ball) { p.ball = false; b.held = -1; b.flight = true; b.live = true; b.shotBy = p.i; b.sup = true; g.ev.push({ e: 'oop_throw', p: p.i, sup: 1, x: b.x, y: b.y }); }
    } else if (action.phase === 'oop-run') {
      const to = clamp(hoop.cx + hoop.dir * 250, 26, W - 26), e = u * u * (3 - 2 * u), x = action.fromX + (to - action.fromX) * e; action.vx = (x - p.x) * 60; p.x = x; p.y = FLOOR;
      if (u >= 1) g.ev.push({ e: 'oop_jump', p: p.i, x: p.x, y: FLOOR });
    } else if (action.phase === 'oop-fly') {
      const e = Math.sin(Math.min(1, u / 0.8) * Math.PI / 2); p.x = action.fromX + (top.x - action.fromX) * e; p.y = FLOOR + (top.y - FLOOR) * e; p.ground = false;
      if (u >= 0.7 && !p.ball) { p.ball = true; b.held = p.i; b.flight = false; g.ev.push({ e: 'oop_catch', p: p.i, sup: 1, x: b.x, y: b.y }); }
    } else {
      const to = dunkSpot(p), e = u * u; p.x = top.x + (to.x - top.x) * e; p.y = top.y + (to.y - top.y) * e; p.ground = false; p.dunkT = 0.3; p.dunkResolved = true;
      if (u >= 1) {
        const near = g.players[action.defender]; if (near && Math.abs(near.x - p.x) < 240) { near.knockdownT = Math.max(near.knockdownT, 1.5); near.stunT = Math.max(near.stunT, 1.5); }
        g.ev.push({ e: 'board_break', p: p.i, side: p.side, id: g.special.id, x: hoop.cx, y: HY, oop: 1 }); completeSpecialDunk(g, p); return;
      }
    }
    p.vx = 0; p.vy = 0; if (u >= 1) oopTurn(g, p, OOP_NEXT[action.phase]);
  }
  // Dónde está el balón mientras va por el aire en ese superpoder.
  function oopSuperBall(g, p) {
    const s = p.special, top = oopApex(p), x0 = (s.fromX == null ? p.x : s.fromX) - hoopFor(p).dir * 26, y0 = FLOOR - 4, sky = -140;
    if (s.phase === 'oop-smash') { const u = clamp((s.t / OOP['oop-smash'] - 0.72) / 0.28, 0, 1), hx = p.x + p.face * 18, hy = p.y - PH - 14; if (!s.x0) { s.x0 = x0; s.y0 = y0; } return { x: hx + (x0 - hx) * u, y: hy + (y0 - hy) * u }; }
    if (s.x0 == null) { s.x0 = x0; s.y0 = y0; }
    if (s.phase === 'oop-run') { const u = s.t / OOP['oop-run'], e = 1 - (1 - u) * (1 - u); return { x: s.x0 + (top.x - s.x0) * u * 0.7, y: s.y0 + (sky - s.y0) * e }; }
    const u = clamp(s.t / (OOP['oop-fly'] * 0.7), 0, 1), cx = top.x - hoopFor(p).dir * 24 * p.size, cy = top.y - 128 * p.size, mx = s.x0 + (top.x - s.x0) * 0.7;
    return { x: mx + (cx - mx) * u, y: sky + (cy - sky) * u * u };
  }

  // ---- Auto alley-oop (tecla C atacando): se la tira contra el tablero, sale corriendo y la machaca.
  // Tiene riesgo: de lejos se escapa, y un defensor que salte a tiempo la caza en el aire o tapona el mate.
  const OOP_CD = 5;
  function startOop(g, p) {
    const hoop = hoopFor(p), b = g.ball, dist = Math.abs(hoop.cx - p.x), T = 0.42 + dist / 1500, back = 0.4;
    p.oopCd = OOP_CD; p.fakeT = 0; p.dashT = 0; p.crossT = 0; p.face = -hoop.dir;
    p.oop = { t: 0, x0: p.x, wind: 0.16, hit: 0.16 + T, end: 0.16 + T + back, good: rnd() >= clamp((dist - 270) / 420, 0, 0.75), thrown: false, board: false };
  }
  function oopLoose(g, p, vx, vy) { const b = g.ball; p.oop = null; b.held = -1; b.flight = false; b.live = false; b.shotBy = -1; b.vx = vx; b.vy = vy; b.noPickT = 0.18; b.noPickPlayer = p.i; }
  function advanceOop(g, p, defenders, dt) {
    const o = p.oop, hoop = hoopFor(p), b = g.ball, spot = dunkSpot(p); o.t += dt; p.vx = 0; p.vy = 0; p.face = -hoop.dir;
    const fly = 0.42, off = o.end - fly, to = { x: clamp(hoop.cx + hoop.dir * 66, 26, W - 26), y: spot.y - 16 }, start = clamp(hoop.cx + hoop.dir * Math.min(170, Math.abs(hoop.cx - o.x0)), 26, W - 26);
    if (!o.thrown) { if (o.t >= o.wind) { o.thrown = true; p.ball = false; b.held = -1; b.flight = true; b.live = true; b.shotBy = p.i; b.shotThree = false; b.sup = false; o.bx = p.x + p.face * 18; o.by = p.y - PH - 14; g.ev.push({ e: 'oop_throw', p: p.i, x: o.bx, y: o.by }); } } else {
      const face = hoop.dir < 0 ? hoop.bx0 - BR : hoop.bx1 + BR, hy = HY - 62, cx = to.x - hoop.dir * 24 * p.size, cy = to.y - 126 * p.size;
      let x, y; if (o.t < o.hit) { const u = (o.t - o.wind) / (o.hit - o.wind); x = o.bx + (face - o.bx) * u; y = o.by + (hy - o.by) * u - Math.sin(u * Math.PI) * 46; } else { const u = clamp((o.t - o.hit) / (o.end - o.hit), 0, 1); x = face + (cx - face) * u; y = hy + (cy - hy) * u - Math.sin(u * Math.PI) * 38; }
      b.x = x; b.y = y; b.py = y; b.vx = 0; b.vy = 0;
      if (o.t >= o.hit && !o.board) { o.board = true; g.ev.push({ e: 'board', x: b.x, y: b.y }); if (!o.good) { oopLoose(g, p, hoop.dir * (230 + rnd() * 170), -120 - rnd() * 120); return; } }
      const thief = o.board && defenders.find((d) => d.stunT <= 0 && d.y < FLOOR - 26 && Math.abs(d.x - b.x) < 46 && Math.abs(d.y - PH - 14 - b.y) < 46);
      if (thief) { g.ev.push({ e: 'block', p: thief.i, fxIndex: nextFxIndex(g, thief.i, 'block'), x: thief.x, y: thief.y - 90 }); thief.meter = Math.min(100, thief.meter + 25); oopLoose(g, p, hoop.dir * 260, -160); return; }
    }
    if (o.t < off) { const u = clamp((o.t - o.wind) / (off - o.wind), 0, 1), x = o.x0 + (start - o.x0) * u; p.vx = (x - p.x) / dt; p.x = x; p.y = FLOOR; p.ground = true; } else { const u = clamp((o.t - off) / fly, 0, 1), e = Math.sin(u * Math.PI / 2); p.x = start + (to.x - start) * u; p.y = FLOOR + (to.y - FLOOR) * e; p.ground = false; }
    if (o.t >= o.end) { p.oop = null; p.ball = true; b.held = p.i; b.flight = false; b.live = false; p.ground = false; p.vx = 0; p.dunkT = 0.34; p.dunkResolved = false; p.hang = false; g.ev.push({ e: 'oop_catch', p: p.i, x: b.x, y: b.y }); }
  }

  // ---- La habilidad personalizada: forge.js dice dónde están el jugador y el balón en cada instante; aquí solo se le hace caso.
  const forgeAt = (p, t) => { const hoop = hoopFor(p); return Forge.at(p.forge, t, p.special.startX, -hoop.dir, hoop.cx, dunkSpot(p)); };
  function advanceForge(g, p, action) {
    const f = p.forge, end = Forge.total(f), q = forgeAt(p, action.t), hoop = hoopFor(p), b = g.ball; action.marks = action.marks || Forge.marks(f);
    while (action.marks.length && action.marks[0].t <= action.t) { const m = action.marks.shift(); g.ev.push({ e: 'forge', p: p.i, snd: f.snd, k: m.k, i: m.i, x: q.x, y: q.y }); }
    p.x = q.x; p.y = q.y; p.vx = 0; p.vy = 0; p.ground = q.y >= FLOOR - 1; p.face = -hoop.dir; g.special.t = action.t; if (action.t < end) return;
    const near = g.players[action.defender]; if (near && f.foe !== 'look' && Math.abs(near.x - p.x) < 240) { near.stunT = Math.max(near.stunT, 1.2); if (f.foe === 'fall' || f.foe === 'fly') near.knockdownT = Math.max(near.knockdownT, 1.2); }
    if (f.glass) g.ev.push({ e: 'board_break', p: p.i, side: p.side, id: g.special.id, x: hoop.cx, y: HY });
    if (Forge.ENDS[f.end].dunk) { completeSpecialDunk(g, p); return; }
    const from = p.x; p.ball = false; p.ground = p.y >= FLOOR - 1; b.held = -1; b.x = hoop.cx; b.y = b.py = HY - 8; b.vx = 0; b.vy = 180; b.flight = false; b.live = false; b.shotBy = p.i; b.sup = true; b.gravityScale = 1; b.specialKind = b.specialPhase = '';
    b.shotThree = Math.abs(hoop.cx - from) > THREE; scored(g, p.i, false);
  }

  function leapToRim(g, p) { p.special.phase = 'leap'; p.special.t = 0; g.special.phase = 'leap'; g.special.t = 0; p.dunkT = 0.3; p.dunkResolved = true; p.hang = false; }

  function advanceSpecialPlayer(g, p, dt) {
    const action = p.special;
    if (!action) return;
    action.t += dt;
    const kind = action.kind;
    if (action.phase === 'forge') return advanceForge(g, p, action);
    if (OOP[action.phase]) return advanceOopSuper(g, p, action);
    if (action.phase === 'elbow-setup' && action.t >= 0.18) {
      action.phase = 'elbow-push'; action.t = 0; g.special.phase = action.phase; g.special.t = 0;
    } else if (action.phase === 'elbow-push') {
      const defender = g.players[action.defender], hoop = hoopFor(p);
      const progress = Math.min(1, action.t / 1.18), eased = progress * progress * (3 - 2 * progress);
      const target = hoop.cx + hoop.dir * 88;
      if (defender) { defender.x = W / 2 + (target - W / 2) * eased; defender.y = FLOOR - Math.sin(progress * Math.PI) * 5; defender.vx = 0; defender.vy = 0; }
      p.x = (defender ? defender.x : W / 2) + hoop.dir * 48; p.y = FLOOR - Math.sin(progress * Math.PI) * 12;
      if (progress >= 1) leapToRim(g, p);
    } else if (action.phase === 'antman-setup' && action.t >= 0.12) {
      action.phase = 'antman-run'; action.t = 0; g.special.phase = action.phase; g.special.t = 0;
    } else if (action.phase === 'antman-run') {
      const hoop = hoopFor(p), progress = Math.min(1, action.t / 0.9);
      const eased = progress * progress * (3 - 2 * progress);
      const start = W / 2 + hoop.dir * 200, target = W / 2 - hoop.dir * 200;
      p.x = start + (target - start) * eased;
      if (progress >= 1) { action.phase = 'antman-finish'; action.t = 0; action.startX = p.x; g.special.phase = action.phase; g.special.t = 0; }
    } else if (action.phase === 'antman-finish') {
      const hoop = hoopFor(p), progress = Math.min(1, action.t / 0.78), target = hoop.cx + hoop.dir * 58;
      p.x = action.startX + (target - action.startX) * progress; p.y = FLOOR - Math.sin(progress * Math.PI) * 25;
      if (progress >= 1) completeSpecialLayup(g, p);
    } else if (action.phase === 'soccer-lift' && action.t >= 0.72) {
      launchSpecialShot(g, p);
    } else if (action.phase === 'serrano-hop') {
      const progress = Math.min(1, action.t / 0.24);
      const eased = progress * progress * (3 - 2 * progress);
      p.x = clamp(action.startX + hoopFor(p).dir * 19 * eased, 26, W - 26);
      if (progress >= 1) {
        action.phase = 'serrano-fade'; action.t = 0;
        g.special.phase = 'serrano-fade'; g.special.t = 0;
      }
    } else if (action.phase === 'serrano-fade' && action.t >= 0.24) {
      launchSpecialShot(g, p);
    } else if (action.phase === 'transform') {
      const duration = kind === 'stick' ? 0.2 : kind === 'guillermo' ? 0.82 : 0.48;
      if (action.t >= duration) launchSpecialShot(g, p);
    } else if (action.phase === 'inhale' && action.t >= 0.62) {
      action.phase = 'exhale'; action.t = 0;
      g.special.phase = 'exhale'; g.special.t = 0;
    } else if (action.phase === 'exhale' && action.t >= 0.62) {
      launchSpecialShot(g, p);
    } else if (action.phase === 'retreat') {
      const progress = Math.min(1, action.t / 0.52);
      p.x = clamp(action.startX + hoopFor(p).dir * 62 * progress, 26, W - 26);
      if (progress >= 1) {
        action.phase = 'jump'; action.t = 0;
        p.vy = -JUMP_V * 1.52; p.ground = false;
        g.special.phase = 'jump'; g.special.t = 0;
      }
    } else if (action.phase === 'jump' && action.t >= (kind === 'guillermo' ? 0.32 : kind === 'gonzalo' ? 0.42 : 0.48)) {
      action.phase = 'turn'; action.t = 0;
      g.special.phase = 'turn'; g.special.t = 0;
    } else if (action.phase === 'turn' && action.t >= (kind === 'guillermo' ? 0.08 : kind === 'gonzalo' ? 0.08 : 0.28)) {
      launchSpecialShot(g, p);
    } else if (action.phase === 'stepback') {
      const progress = Math.min(1, action.t / 0.48);
      p.x = clamp(action.startX + hoopFor(p).dir * 132 * progress, 26, W - 26);
      if (progress >= 1) {
        action.phase = 'jump'; action.t = 0;
        p.vy = -JUMP_V * 1.72; p.ground = false;
        g.special.phase = 'jump'; g.special.t = 0;
      }
    } else if (action.phase === 'spin') {
      const hoop = hoopFor(p);
      // The loop is confined to the player's attacking half: midcourt line to baseline.
      const midcourt = W / 2;
      const baseline = hoop.dir < 0 ? W - 26 : 26;
      const minX = Math.min(midcourt, baseline);
      const maxX = Math.max(midcourt, baseline);
      const center = (minX + maxX) / 2;
      const radius = (maxX - minX) / 2;
      const approach = Math.min(1, action.t / 0.42);
      const eased = approach * approach * (3 - 2 * approach);
      const spinTime = Math.max(0, action.t - 0.42);
      // Completa las 2,5 vueltas llegando al extremo de la órbita que coincide con medio campo.
      const endAngle = hoop.dir < 0 ? Math.PI : 0;
      const angle = endAngle - Math.PI * 5 + spinTime / 1.82 * Math.PI * 5;
      const circleX = center + Math.cos(angle) * radius;
      const previousX = p.x;
      p.x = clamp(action.startX + (circleX - action.startX) * eased, 26, W - 26);
      const movement = p.x - previousX;
      if (Math.abs(movement) > 0.35) action.facing = Math.sign(movement);
      p.face = action.facing || -hoop.dir;
      p.special.facing = p.face;
      if (action.t >= 2.24) {
        p.x = midcourt;
        p.face = -hoop.dir;
        action.facing = p.face;
        action.phase = 'vortex'; action.t = 0;
        g.special.phase = 'vortex'; g.special.t = 0;
      }
    } else if (action.phase === 'vortex' && action.t >= 0.58) {
      launchSpecialShot(g, p);
    } else if (action.phase === 'stretch' && action.t >= 0.46) {
      action.phase = 'swing'; action.t = 0;
      g.special.phase = 'swing'; g.special.t = 0;
    } else if (action.phase === 'swing' && action.t >= 0.32) {
      completeSpecialDunk(g, p);
    } else if (action.phase === 'feint') {
      const defender = g.players[action.defender];
      if (action.t < 0.92) {
        const progress = Math.min(1, action.t / 0.72);
        if (defender && action.t >= 0.48) {
          defender.knockdownT = Math.max(defender.knockdownT, 2.5);
          defender.stunT = Math.max(defender.stunT, 2.5);
        }
        if (defender) {
          const side = hoopFor(p).dir;
          p.x = action.startX + (defender.x - action.startX) * progress + side * Math.sin(progress * Math.PI * 3) * 18;
        }
      } else {
        action.phase = 'drive'; action.t = 0;
        action.startX = p.x;
        g.special.phase = 'drive'; g.special.t = 0;
      }
    } else if (action.phase === 'drive') {
      const progress = Math.min(1, action.t / 0.72);
      const hoop = hoopFor(p), target = hoop.cx + hoop.dir * 62;
      p.x = action.startX + (target - action.startX) * progress;
      p.y = FLOOR - Math.sin(progress * Math.PI) * 34;
      if (progress >= 1) leapToRim(g, p);
    } else if (action.phase === 'leap') {
      flyToRim(p, 0.26 - action.t, dt); p.dunkT = Math.max(p.dunkT, 0.1);
      if (action.t >= 0.26 - dt * 0.75) completeSpecialDunk(g, p);
    } else if (action.phase === 'airborne' && kind === 'alex-victim') {
      if (action.t >= 1.25) { action.phase = 'recover'; action.t = 0; }
    } else if (action.phase === 'recover' && kind === 'alex-victim' && action.t >= 0.7) {
      p.special = null;
    } else if (action.phase === 'flight' && action.t >= 0.58) {
      action.phase = 'recover'; action.t = 0;
    } else if (action.phase === 'recover' && action.t >= 0.9) {
      p.special = null;
    }
  }

  function advanceGameSpecial(g, dt) {
    const special = g.special;
    if (!special) return;
    special.t += dt;
    if (special.phase === 'impact' && special.t >= 0.34) {
      special.phase = 'flight'; special.t = 0;
    } else if (special.phase === 'recover' && special.t >= (special.kind === 'alex' ? 2.0 : 0.9)) {
      g.special = null;
    }
  }

  // ¿Se soltó pronto o tarde? La marca pasa por lo verde al subir (0,13 s) y otra vez al bajar (1,08 s): cuenta la pasada más cercana.
  const timing = (sh) => { const a = Math.asin(1 / 3) / 2.6, b = Math.PI / 2.6 - a; return !sh.forceMiss && (sh.t < a || (sh.t > (a + b) / 2 && sh.t < b)) ? 'soon' : 'late'; };
  // ¿Llega la mano del defensor `o` al tiro que sale de `at`?
  function reaches(o, at) {
    const bonus = o.stanceT > 0 ? 1.25 : 1;
    const reach = (at.sup ? 42 : 62) * (0.9 + 0.1 * o.stats.block) * bonus * (MOD.reach || 1) * (o.wall ? 1.1 * o.size : o.size > 1 ? 1.1 : 1);
    const handY = o.y - PH - 22 * o.stats.block - (o.stanceT > 0 ? 18 : 0) - (o.wall ? PH * (o.size - 1) : 0);
    const front = (o.x - at.x) * at.face > (o.wall ? -60 : -14); // con esos brazos llegan también desde atrás
    return o.stunT <= 0 && o.y < FLOOR - 16 && Math.abs(o.x - at.rx) < reach && front && handY <= at.ry + at.tall + 16;
  }
  // Tapón: el balón sale rebotado desde donde está.
  function blocked(g, p, o) {
    const b = g.ball;
    p.shoot = null; p.ball = false; b.held = -1;
    b.vx = -p.face * (240 + rnd() * 120); b.vy = -120 - rnd() * 100;
    b.flight = false; b.live = false; b.shotBy = -1; b.sup = false;
    b.gravityScale = 1; b.specialKind = ''; b.specialPhase = '';
    b.noPickT = 0.3; b.noPickPlayer = -2;
    p.stunT = 0.35;
    o.meter = Math.min(100, o.meter + 25); const far = swat(g, o, -p.face);
    g.ev.push({ e: 'block', swat: far, p: o.i, fxIndex: nextFxIndex(g, o.i, 'block'), x: o.x, y: o.y - 90 });
  }
  function lateBlocks(g) {
    const l = g.late, b = g.ball; if (!l || !l.length) return; if (!b.flight || !b.live || b.held >= 0) { g.late = null; return; }
    for (const q of l) if (--q.n === 0 && reaches(q.o, q.from)) { g.late = null; blocked(g, g.players[b.shotBy], q.o); return; }
  }
  function release(g, p, defenders) {
    const sh = p.shoot, b = g.ball, hoop = hoopFor(p), special = sh.special || '';
    sh.rel = true;
    const rx = p.x + p.face * (special === 'soccer' ? 48 : 12), tall = PH * (p.size - 1) * 0.6, ry = p.y - PH - tall - (special === 'soccer' ? 46 : 8) + (special === 'serrano' ? 18 : 0);
    const dist = Math.abs(hoop.cx - sh.fromX);
    const greenSize = shotGreenSize(dist);
    const aim = clamp(Number.isFinite(sh.aim) ? sh.aim : 0.5, 0, 1);
    const aimCenter = 2 / 3;
    const aimOffset = Math.abs(aim - aimCenter);
    const perfectAim = aimOffset <= greenSize / 2;
    // Dos franjas contiguas al verde, del mismo tamaño: pueden entrar o fallar.
    const softAim = !perfectAim && aimOffset <= greenSize * 1.5;

    // Los tiros perfectos y las habilidades especiales no se pueden taponar.
    const guaranteedSpecial = !!special;
    const airborne = defenders.some((o) => o.y < FLOOR - 16);
    // Los rivales altos de Supervivencia (`wall`: de 0 a 1) sí llegan a veces al tiro perfecto si están encima.
    for (const o of (guaranteedSpecial ? [] : perfectAim ? defenders.filter((d) => d.wall && rnd() < d.wall) : defenders)) {
      if (reaches(o, { x: p.x, face: p.face, rx, ry, tall, sup: sh.sup })) { b.x = rx; b.y = ry; b.py = ry; blocked(g, p, o); return; }
    }
    // Quien juega con retraso aún no ha visto salir este tiro: el tapón se decide cuando su salto llegue aquí.
    g.late = guaranteedSpecial || perfectAim ? null : defenders.filter((o) => o.back > 0).map((o) => ({ o, n: o.back, from: { x: p.x, face: p.face, rx, ry, tall, sup: sh.sup } }));

    // La precisión depende de dónde se suelte la barra. Dentro del verde es canasta,
    // y fuera la probabilidad cae progresivamente cuanto más lejos quede la línea.
    let prob;
    if (sh.sup || perfectAim) prob = 1;
    else {
      prob = 0.95 - dist * 0.0008;
      if (dist >= THREE) prob -= 0.1;
      prob *= p.stats.shoot;
      for (const o of defenders) {
        const ddist = Math.abs(o.x - p.x);
        const front = (o.x - p.x) * p.face > -14;
        const range = o.stanceT > 0 ? 140 : 105;
        if (ddist < range && front) {
          prob -= (o.stanceT > 0 ? 0.34 : 0.26) * (1 - ddist / range) + (airborne ? 0.12 : 0);
        }
      }
      const outsideGreen = Math.max(0, 1 - greenSize - aim);
      const timingQuality = clamp(1 - outsideGreen * 1.8, 0.12, 0.95);
      prob = clamp(prob * timingQuality, 0.04, 0.95);
    }
    // Verde: canasta limpia garantizada. Franjas contiguas: probabilidad.
    // Gris: fallo garantizado, incluso con tiro superior.
    const made = !!special || perfectAim || (softAim && !p.exact && rnd() < (sh.sup ? 0.72 : 0.48));

    let tx, ty, T, gravityScale = 1;
    if (special === 'catapult-bomb') {
      // Aim into the backboard, not exactly tangent to its outer edge.
      // This guarantees a real collision before the rebound is redirected toward the rim.
      tx = (hoop.bx0 + hoop.bx1) / 2;
      ty = 220;
      T = clamp(Math.abs(tx - rx) / 1250, 0.14, 0.65);
      b.specialPhase = 'to-board';
    } else {
      tx = hoop.cx + (special === 'alex' ? 0 : (special ? 0 : (rnd() - 0.5) * 8));
      if (!made) tx = hoop.cx + (rnd() < 0.5 ? -1 : 1) * (MOD.ring ? 26 * MOD.ring * (0.6 + rnd()) : 28 + rnd() * 14);
      if (!made && p.exact) tx = hoop.cx + hoop.dir * (30 + rnd() * 9); // corto, contra la parte de delante del aro: así no entra de rebote
      ty = HY;
      if (special === 'stick') {
        T = Math.max(0.55, dist / 820);
        gravityScale = 1.2;
      } else if (special === 'bird') T = Math.max(1.15, dist / 520);
      else if (special === 'alex') { T = 0.82; gravityScale = 1.15; }
      else T = 0.72 + dist / 2300 + (dist < 150 ? 0.1 : 0);
      // Con menos gravedad el tiro dibuja la misma parábola, solo que más despacio.
      if (MOD.gravity && special !== 'alex') T /= Math.sqrt(MOD.gravity);
      // Aro móvil: se apunta a donde estará cuando llegue el balón.
      if (MOD.sway) ty = hoopsOf(g.rules || g.mode, g.t + T).y;
      if (MOD.slide) tx += hoopsOf(g.rules || g.mode, g.t + T).hoops[p.side].cx - hoop.cx;
    }
    const wind = special ? 0 : MOD.wind || 0; b.wind = wind; // el tiro perfecto ya cuenta con el viento
    const dx = tx - rx - 0.5 * wind * T * T, dy = ty - ry;
    b.held = -1; p.ball = false;
    b.x = rx; b.y = ry; b.py = ry;
    b.vx = dx / T;
    b.vy = (dy - 0.5 * GG * gravityScale * T * T) / T;
    b.flight = true; b.live = true; b.shotBy = p.i; b.shotThree = special === 'alex' || dist >= THREE; b.sup = sh.sup;
    b.gravityScale = gravityScale; b.specialKind = special; b.specialPhase = special === 'catapult-bomb' ? 'to-board' : special === 'alex' ? 'vortex-pull' : ''; b.specialT = 0;
    b.noPickT = 0.45; b.noPickPlayer = p.i;
    if (special) {
      p.special.phase = 'flight'; p.special.t = 0;
      g.special.phase = 'flight'; g.special.t = 0;
    }
    g.ev.push({ e: 'shot', p: p.i, three: b.shotThree ? 1 : 0, sup: sh.sup ? 1 : 0, special, tm: special || sh.sup ? '' : perfectAim ? 'ok' : timing(sh), x: p.x, y: p.y });
  }

  function updatePlayer(g, p, defenders, dt, canAct) {
    const inp = p.inp, S = p.stats, hoop = hoopFor(p);
    const pu = inp.pu, pd = inp.pd, px = inp.px, pz = inp.pz, pv = inp.ppass;
    inp.pu = inp.pd = inp.px = inp.pz = inp.ppass = false; p.oopCd = Math.max(0, p.oopCd - dt); p.crossT = Math.max(0, p.crossT - dt); p.bufV = Math.max(0, p.bufV - dt);
    const dashReq = inp.dash; inp.dash = 0;

    p.dashCd = Math.max(0, p.dashCd - dt); p.stealCd = Math.max(0, p.stealCd - dt);
    p.stanceCd = Math.max(0, p.stanceCd - dt); p.fakeT = Math.max(0, p.fakeT - dt);
    p.stealT = Math.max(0, p.stealT - dt); p.swatT = Math.max(0, p.swatT - dt); p.stunT = Math.max(0, p.stunT - dt);
    p.knockdownT = Math.max(0, p.knockdownT - dt);
    p.stanceT = Math.max(0, p.stanceT - dt);
    if (p.dunkT > 0) p.dunkT = Math.max(0, p.dunkT - dt);
    p.bufU = Math.max(0, p.bufU - dt); p.bufD = Math.max(0, p.bufD - dt);
    p.bufX = Math.max(0, p.bufX - dt); p.bufZ = Math.max(0, p.bufZ - dt);

    if (canAct) {
      if (pu) p.bufU = 0.13;
      if (pd) p.bufD = 0.1;
      if (px) p.bufX = 0.1;
      if (pz) p.bufZ = 0.13;
      if (pv) p.bufV = 0.13;
    } else { p.bufU = p.bufD = p.bufX = p.bufZ = p.bufV = 0; }
    if (p.oop && (p.stunT > 0 || p.special || g.special)) { if (p.oop.thrown) oopLoose(g, p, 0, -60); p.oop = null; }

    const cinematicDefender = g.special && g.players[g.special.player] && g.players[g.special.player].side !== p.side;
    const can = canAct && !cinematicDefender && p.stunT <= 0;
    if (p.oop) { p.bufU = p.bufD = p.bufX = p.bufZ = p.bufV = 0; }
    if (can && !p.special && !p.oop) {
      if (dashReq && p.dashCd <= 0 && p.ground && !p.shoot) {
        p.dashT = 0.2; p.dashDir = p.invert ? -dashReq : dashReq; p.dashCd = 1.1; p.face = p.dashDir;
        g.ev.push({ e: 'dash', p: p.i });
      }
      if (p.dunkT > 0) {
        p.bufU = 0;
      } else if (p.bufZ > 0 && p.ball && p.ground && !p.shoot && p.meter >= 100) {
        activateSpecial(g, p);
      } else if (p.bufU > 0 && (p.ground || (p.airT > 0 && p.ball)) && !p.shoot) {
        if (p.ball) {
          if (p.dud || !startDunk(p)) startShot(p); // `dud`: a la copia le toca fallar, así que no machaca
        }
        else { p.vy = -JUMP_V * S.jump * (MOD.jump || 1); p.ground = false; g.ev.push({ e: 'jump', p: p.i }); }
        p.bufU = 0;
      }
      if (p.bufV > 0 && p.ball && p.ground && !p.shoot && p.dunkT <= 0 && !p.special && p.oopCd <= 0 && p.fakeT <= 0) { p.bufV = 0; startOop(g, p); }
      if (p.bufX > 0 && p.ball && p.ground && !p.shoot && p.dunkT <= 0 && !p.special && !p.oop && p.fakeT <= 0 && p.crossT < 0.12) { // cambio entre las piernas: solo es para lucirse
        p.crossT = CROSS; p.crossSide = -p.crossSide; g.ev.push({ e: 'cross', p: p.i });
      }
      if (p.bufD > 0) {
        if (p.ball && p.ground && !p.shoot && p.fakeT <= 0) {
          p.fakeT = 0.38; p.vx *= 0.3; g.ev.push({ e: 'fake', p: p.i });
        } else if (!p.ball && p.stanceCd <= 0 && !p.shoot) {
          p.stanceT = 0.5; p.stanceCd = 1.0;
        }
        p.bufD = 0;
      }
      if (p.bufX > 0) {
        if (!p.ball && p.stealCd <= 0 && !p.shoot && defenders.length) {
          const target = defenders.reduce((nearest, other) => Math.abs(other.x - p.x) < Math.abs(nearest.x - p.x) ? other : nearest);
          doSteal(g, p, target);
        }
        p.bufX = 0;
      }
    }
    if (p.special) {
      p.bufU = p.bufD = p.bufX = p.bufZ = 0;
      advanceSpecialPlayer(g, p, dt);
    }
    if (p.oop) advanceOop(g, p, defenders, dt);
    if (!p.ball || p.shoot || p.special || p.oop || p.dunkT > 0 || !p.ground) p.crossT = 0;
    const busy = !!p.oop;
    const specialLocked = p.special && p.special.phase !== 'flight' && p.special.phase !== 'recover';
    const dirIn = can && !specialLocked && !busy ? ((inp.r ? 1 : 0) - (inp.l ? 1 : 0)) * (p.invert ? -1 : 1) : 0;
    if (cinematicDefender && !(p.special && p.special.kind === 'alex-victim')) p.vx = 0;

    // movimiento
    const spMul = (p.ball ? 0.93 : 1) * (p.fakeT > 0 ? 0.3 : 1) * (p.stealT > 0 ? 0.5 : 1) * (p.stanceT > 0 ? 0.65 : 1);
    const sp = 235 * S.speed * spMul * (MOD.speed || 1) * (p.slow || 1);
    if (busy) { /* el salto del alley-oop lo lleva advanceOop */ } else if (specialLocked) {
      p.vx = p.special && p.special.kind === 'guillermo' && p.special.phase === 'retreat' ? hoop.dir * 120 : 0;
    } else if (p.dunkT > 0 && (p.hang || !p.dunkResolved)) {
      p.vx = 0;   // el vuelo del mate lo lleva flyToRim
    } else if (p.dashT > 0) {
      p.dashT -= dt;
      p.vx = p.dashDir * 560 * Math.max(0.9, S.speed);
    } else {
      const air = !p.ground;
      const tgt = dirIn * sp * (air ? (p.shoot ? 0.3 : 0.8) : 1);
      const acc = (air ? 1200 : 3400 * (MOD.grip || 1) * (p.slip || 1)) * dt;
      p.vx += clamp(tgt - p.vx, -acc, acc);
    }
    if (p.special && p.special.kind === 'guillermo') {
      p.face = ['retreat', 'jump'].includes(p.special.phase) ? hoop.dir : -hoop.dir;
    } else if (p.special && p.special.kind === 'alex' && p.special.phase === 'spin') {
      p.face = p.special.facing || -hoop.dir;
    } else if (p.shoot || p.dunkT > 0 || p.special) p.face = -hoop.dir;
    else if (dirIn !== 0 && p.dashT <= 0) p.face = dirIn;
    else if (can && p.dashT <= 0) {
      const nearest = defenders.reduce((a, b) => Math.abs(a.x - p.x) < Math.abs(b.x - p.x) ? a : b);
      p.face = p.ball ? -hoop.dir : (nearest.x >= p.x ? 1 : -1);
    }

    if (busy || (p.special && OOP[p.special.phase])) { if (p.special) p.vx = p.special.vx || 0; } else if (p.dunkT > 0 && !specialLocked && (p.hang || (p.ball && !p.dunkResolved))) flyToRim(p, p.hang ? 0 : p.dunkT - 0.2, dt);
    else {
      p.vy += GG * dt;
      p.y += p.vy * dt;
      p.x += p.vx * dt + (MOD.wind || 0) * (p.ground ? 0.12 : 0.3) * dt;
      if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; p.ground = true; } else p.ground = false;
      p.x = clamp(p.x, 26, W - 26);
    }

    if (p.dunkT > 0 && !p.dunkResolved && p.dunkT <= 0.2) resolveDunk(g, p, defenders);
    if (p.shoot) {
      p.shoot.t += dt;
      if (!p.shoot.rel) {
        const specialRelease = { stick: 0.16, bird: 0.18, 'catapult-bomb': 0.14, guillermo: 0.18, gonzalo: 0.16, serrano: 0.16, alex: 0.18, soccer: 0.22 };
        if (p.shoot.special ? p.shoot.t >= specialRelease[p.shoot.special] : p.ground) {
          // Si aterriza sin haber soltado el botón, fuerza un tiro tardío desde la zona gris.
          if (!p.shoot.special && p.ground) {
            p.shoot.aim = 0;
            p.shoot.forceMiss = true;
          }
          release(g, p, defenders);
        } else if (!p.shoot.special && !inp.u && p.shoot.t >= 0.06) {
          // Lo que mantuvo pulsado en su aparato: si la red ha estirado o encogido el tiro, vale lo que vio en su barra.
          if (inp.hold > 0) p.shoot.aim = 0.5 + 0.5 * Math.sin(clamp(inp.hold, p.shoot.t - 0.12, p.shoot.t + 0.12) * 2.6);
          release(g, p, defenders);
        }
        else if (!p.shoot.special) p.shoot.aim = 0.5 + 0.5 * Math.sin(p.shoot.t * 2.6);
      } else if (p.ground) p.shoot = null;
      if (p.shoot && !p.shoot.rel && !p.shoot.special && p.shoot.t > 1.35) release(g, p, defenders);
    }
  }

  function separate(a, b) {
    // Sin choque duro: los jugadores se pueden cruzar. Solo un empujón suave
    // para que los dos sprites no queden exactamente apilados.
    const dx = b.x - a.x, min = 10;
    if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 80) {
      const s = dx > 0 ? 1 : dx < 0 ? -1 : (a.x < W / 2 ? -1 : 1);
      a.x = clamp(a.x - s * 0.6, 26, W - 26);
      b.x = clamp(b.x + s * 0.6, 26, W - 26);
    }
  }

  // ---------------------------------------------------------------- balón
  function ballRect(b, x0, y0, x1, y1, rest) {
    const cx = clamp(b.x, x0, x1), cy = clamp(b.y, y0, y1);
    const dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= BR * BR) return 0;
    let d = Math.sqrt(d2), nx, ny;
    if (d < 0.001) { nx = b.x < (x0 + x1) / 2 ? -1 : 1; ny = 0; d = 0; } else { nx = dx / d; ny = dy / d; }
    b.x += nx * (BR - d); b.y += ny * (BR - d);
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny; return -vn; }
    return 0.0001;
  }

  function ballCirc(b, cx, cy, r, rest) {
    const dx = b.x - cx, dy = b.y - cy, m = BR + r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= m * m) return 0;
    const d = Math.sqrt(d2) || 0.001;
    const nx = dx / d, ny = dy / d;
    b.x = cx + nx * m; b.y = cy + ny * m;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny; return -vn; }
    return 0.0001;
  }

  // Altura (relativa al suelo del jugador) de la pelota durante la patada especial de Hugi:
  // sube suavemente; el pie del dibujo apunta a este mismo punto.
  function soccerBallRel(raw) {
    const e = raw * raw * (3 - 2 * raw);
    return -(58 + e * 40);
  }
  function updateBall(g, dt) {
    const b = g.ball;
    if (g.phase === 'countdown' && g.tip) return;
    const lob = g.players.find((p) => (p.oop && p.oop.thrown) || (p.special && OOP[p.special.phase] && !p.ball));
    if (lob) { if (lob.special) { const q = oopSuperBall(g, lob); b.x = q.x; b.y = b.py = q.y; b.vx = b.vy = 0; } return; }
    const smith = g.players.find((p) => p.special && p.special.phase === 'forge'); if (smith) { const q = forgeAt(smith, smith.special.t).ball; if (q) { b.x = q.x; b.y = b.py = q.y; b.vx = b.vy = 0; return; } }
    if (b.held >= 0) {
      const p = g.players[b.held];
      let hy;
      if (p.special && p.special.kind === 'soccer' && ['soccer-lift', 'soccer-kick', 'launch'].includes(p.special.phase)) {
        hy = p.y + soccerBallRel(p.special.phase === 'launch' ? 1 : Math.min(1, p.special.t / 0.72));
      } else if (p.shoot) hy = p.y - PH - 6 - PH * (p.size - 1) * 0.6;
      else if (p.dunkT > 0 || (p.special && OOP[p.special.phase] && p.special.phase !== 'oop-smash')) hy = p.y - PH - 24;
      else if (p.fakeT > 0) hy = p.y - PH + 8;
      else hy = p.y - 26 - Math.abs(Math.sin(g.t * 9)) * 20;
      b.x = p.x + (p.special && p.special.kind === 'soccer' && ['soccer-lift', 'soccer-kick', 'launch'].includes(p.special.phase) ? p.face * 48 : p.face * 16); b.y = hy; b.py = hy; b.vx = 0; b.vy = 0;
      return;
    }
    if (b.swat) { flySwat(g, dt); return; }
    if (b.noPickT > 0) b.noPickT -= dt;
    const N = 3, h = dt / N, fy = FLOOR + 8 - BR;
    for (let s = 0; s < N; s++) {
      b.py = b.y;
      if (b.specialKind === 'alex' && b.flight && b.shotBy >= 0) {
        const hoop = hoopFor(g.players[b.shotBy]);
        b.specialT += h;
        if (b.specialT >= 0.82) {
          b.x = hoop.cx; b.y = HY;
          scored(g, b.shotBy);
          return;
        }
        const vortexX = W / 2 - hoop.dir * 220;
        const influence = Math.exp(-Math.pow((b.x - vortexX) / 112, 2));
        b.vx += -hoop.dir * 180 * influence * h;
        b.vy -= 35 * influence * h;
      }
      if (b.flight) b.vx += (b.wind || 0) * h; else if (MOD.wind) b.vx += MOD.wind * 0.5 * h;
      b.vy += GG * b.gravityScale * h; b.x += b.vx * h; b.y += b.vy * h;
      if (g.world && g.phase !== 'scored' && !b.specialKind) g.world.ball(g, b);
      if (b.y > fy) {
        b.y = fy;
        if (b.vy > 160) g.ev.push({ e: 'bounce', v: Math.min(1, b.vy / 900), x: b.x });
        b.vy = -b.vy * (MOD.bounce ? 0.9 : 0.72);
        if (Math.abs(b.vy) < 120) b.vy = 0;
        b.vx *= 0.94;
        b.flight = false; b.live = false; b.sup = false;
        b.gravityScale = 1; b.specialKind = ''; b.specialPhase = '';
      }
      if (b.y >= fy - 0.5) b.vx *= (1 - 1.2 * h);
      if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * (MOD.bounce ? 0.95 : 0.6); }
      if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx) * (MOD.bounce ? 0.95 : 0.6); }
      if (g.phase !== 'scored' && b.specialKind !== 'alex') for (let k = 0; k < 2; k++) {
        const hp = HX[k];
        const incoming = b.vx * -hp.dir > 0;
        let hit = ballRect(b, hp.bx0, HY - BOARD_TOP, hp.bx1, HY + 40, MOD.bounce ? 0.95 : 0.6);
        if (b.specialKind === 'catapult-bomb' && b.specialPhase === 'to-board' &&
            g.special && g.special.side === k && incoming && hit > 0) {
          const reboundTime = 0.36;
          b.specialPhase = 'to-hoop';
          b.vx = (hp.cx - b.x) / reboundTime;
          b.vy = (HY - b.y - 0.5 * GG * reboundTime * reboundTime) / reboundTime;
          b.gravityScale = 1; b.flight = true; b.live = true;
          g.special.phase = 'impact'; g.special.t = 0;
          g.ev.push({ e: 'board_break', p: b.shotBy, side: k, id: g.special.id, x: b.x, y: b.y });
          continue;
        }
        if (hit > 150) g.ev.push({ e: 'board', x: b.x, y: b.y });
        if (hit) b.flight = false;
        hit = ballCirc(b, hp.ex, HY, 4, MOD.bounce ? 0.95 : 0.55);
        const hit2 = ballCirc(b, hp.ix, HY, 4, MOD.bounce ? 0.95 : 0.55);
        if (hit > 150 || hit2 > 150) g.ev.push({ e: 'rim', x: b.x, y: b.y });
        if (hit || hit2) b.flight = false;
      }
      if (g.phase === 'play') {
        for (let k = 0; k < 2; k++) {
          const hp = HX[k];
          const lo = Math.min(hp.ex, hp.ix) + 4, hi = Math.max(hp.ex, hp.ix) - 4;
          if (b.py < HY && b.y >= HY && b.vy > 0 && b.x > lo && b.x < hi) {
            if (b.shotBy >= 0 && g.players[b.shotBy].side === k) { scored(g, b.shotBy); break; }
          }
        }
      }
    }
  }

  function tryPickup(g) {
    const b = g.ball;
    if (b.held >= 0 || b.flight || b.swat) return;
    let best = null, bd = 1e9;
    for (const p of g.players) {
      if (p.stunT > 0) continue;
      if (b.noPickT > 0 && (b.noPickPlayer === -2 || b.noPickPlayer === p.i)) continue;
      const dx = Math.abs(b.x - p.x);
      if (dx < BR + 26 && b.y > p.y - PH - 22 && b.y < p.y + 16 && dx < bd) { bd = dx; best = p; }
    }
    if (best) { giveBall(g, best.i); g.ev.push({ e: 'pick', p: best.i }); }
  }

  // ----------------------------------------------------------------- paso
  function stepCore(g, dt) {
    g.t += dt;
    use(g);
    advanceGameSpecial(g, dt);
    const ph = g.phase;
    if (ph === 'countdown') {
      g.phaseT -= dt;
      if (g.phaseT <= 0) startPlay(g);
    } else if (ph === 'play') {
      if (!g.training && !g.ot && !g.buzz && !g.ball.swat) {
        g.time -= dt;
        if (g.time <= 0) { g.time = 0; g.buzz = true; g.buzzT = 0; g.ev.push({ e: 'buzz' }); }
      }
      if (g.training) {
        for (const p of g.players) p.meter = 100;
      } else if (MOD.charge) for (const p of g.players) p.meter = Math.min(100, p.meter + MOD.charge * dt);
      if (g.ot && !g.ball.swat) {
        // tope de prórroga: si nadie anota en 45 s, gana el que tenga el balón (o al azar)
        g.otT = (g.otT || 0) + dt;
        if (g.otT > 45) {
          g.phase = 'over'; g.overT = 0; g.ev.push({ e: 'end' });
          g.winner = g.ball.held >= 0 ? g.players[g.ball.held].side : (rnd() < 0.5 ? 0 : 1);
          g.scores[g.winner] += 1;
        }
      }
    } else if (ph === 'scored') {
      // La canasta detiene la jugada, pero el balón sigue su física hasta tocar el suelo.
      g.phaseT -= dt;
      updateBall(g, dt);
      if (g.phaseT <= 0) afterScore(g);
      return;
    } else if (ph === 'over') g.overT += dt;

    const canAct = g.phase === 'play';
    for (const p of g.players) updatePlayer(g, p, otherPlayers(g, p), dt, canAct);
    for (let i = 0; i < g.players.length; i++) {
      for (let j = i + 1; j < g.players.length; j++) separate(g.players[i], g.players[j]);
    }
    if (g.world) g.world.step(g, dt);
    updateBall(g, dt);
    if (g.special && g.special.phase === 'flight' &&
        (g.ball.held >= 0 || (!g.ball.flight && !g.ball.live))) {
      beginSpecialRecovery(g, g.players[g.special.player]);
    }
    if (g.phase === 'play') {
      tryPickup(g); possession(g, dt);
      if (g.buzz && g.phase === 'play') {
        g.buzzT += dt;
        const shooting = g.players.some((p) => p.oop || (p.special && OOP[p.special.phase]) || (p.shoot && !p.shoot.rel) || (p.dunkT > 0 && !p.dunkResolved));
        if ((!g.ball.live && !shooting) || g.buzzT > 4) finishRegulation(g);
      }
    }
  }


  // ================================================================ CINEMÁTICAS
  // Todo se decide a partir del estado real de la simulación: ninguna jugada se inventa.
  // Mientras hay una cinemática o un "beat" el reloj del partido NO avanza.
  const PERSONAS = ['confident', 'sarcastic', 'competitive', 'respectful', 'cocky', 'calm', 'frustrated', 'playful'];
  const LINES = {
    taunt: {
      confident: ["Relax. I've got this.", 'This one is already mine.', 'Watch how it is done.'],
      sarcastic: ['Next time, bring someone better.', "Don't worry, second place is nice too.", 'Cute effort. Really.'],
      cocky: ['Hope you are taking notes.', 'I could do this blindfolded.', 'Is that all you have got?'],
      playful: ['Want me to slow down for you?', 'The rim says hi.', 'Say cheese, the scoreboard looks great.'],
      calm: ['Take a breath. It is almost over.', 'Nothing personal.', 'Just another night.'],
      competitive: ['Good game. But I am not done.', 'Still hungry. One more.', 'You push me, I get better.'],
      respectful: ['Good fight. Let me finish this clean.', 'Respect. But I am taking this.', 'You played hard. So do I.'],
      frustrated: ['Finally. About time this went my way.', 'Do not make me do it twice.', 'Enough. Watch this.'],
    },
    open: {
      confident: ['I was born for this moment.', 'Clock is ticking. I am not worried.'],
      sarcastic: ['You look nervous. Something wrong?', 'Go ahead, try to stop me.'],
      cocky: ["You really think you've got this?", 'Last chance to look away.'],
      playful: ['Ready to lose in style?', 'Smile. This is going on the highlights.'],
      calm: ['Quiet. Just breathe.', 'Stay in front of me.'],
      competitive: ['Whoever wants it more wins.', 'No gifts. Earn it.'],
      respectful: ['Best game I have had in a while.', 'Whatever happens, good game.'],
      frustrated: ['Not letting this slip again.', 'I am done losing close ones.'],
    },
    reply: {
      confident: ['I know I do.', 'I am not going anywhere.'],
      sarcastic: ['Wow, so dramatic.', 'Take your time. I will wait.'],
      cocky: ['You will miss. They always do.', 'Not on my watch.'],
      playful: ['Oh, you want to dance?', 'Bold of you to shoot.'],
      calm: ['Then show me.', 'Let us see it.'],
      competitive: ['Bring it.', 'Let us settle this.'],
      respectful: ['Same here. Make it count.', 'Good game. Now let us finish it.'],
      frustrated: ['Shut up and shoot.', 'Not tonight.'],
    },
    close: ['Here we go.', 'Watch this.', 'Let us go.', 'This is it.'],
    ot: {
      open: ['Overtime. First bucket wins.', 'Sudden death. No second chances.', 'One shot. That is all it takes.'],
      reply: ['Then let us end it.', 'I am ready. Are you?', 'Come and get it.'],
    },
    react: {
      confident: ['Not today.'], sarcastic: ['Nice try.'], cocky: ['Get that outta here.'], playful: ['Oops, wrong house!'],
      calm: ['Expected.'], competitive: ['My ball now.'], respectful: ['Good effort.'], frustrated: ['Finally!'],
    },
    win: {
      dominant: ['Easy. Send me a real challenge next time.', 'Class is in session. Class dismissed.', 'That was not even my best.'],
      close: ['That was so close. That was incredible!', 'My heart is still pounding!', 'One bucket. That is all it took!'],
      comeback: ['Never count me out.', 'Phew. I thought that was gone.', 'Down, but never out.'],
      respect: ['Great game. You made me work for it.', 'That was a real battle. Thank you.'],
      ot: ['Overtime! What a war!', 'That is why we play this game.'],
    },
    lose: {
      dominant: ['Rematch. Right now.', 'I will be back.', 'Lucky night, that is all.'],
      close: ['So close. So close.', 'One shot away.', 'Next one is mine.'],
      comeback: ['How did we lose that?', 'We had it.', 'That one hurts.'],
      respect: ['Good game. You earned it.', 'Respect. See you next time.'],
      ot: ['Overtime. Heartbreaking.', 'Give me one more shot.'],
    },
  };
  function pickLine(g, arr) {
    const fresh = arr.filter((x) => !g.used[x]);
    const pool = fresh.length ? fresh : arr;
    const line = pool[Math.floor(rnd() * pool.length)];
    g.used[line] = 1;
    return line;
  }
  const clearEdges = (p) => { for (const k of ['pl', 'pr', 'pu', 'pd', 'px', 'pz', 'ppass']) p.inp[k] = false; p.inp.dash = 0; };
  function layoutLines(lines, start) {
    let at = start;
    for (const l of lines) { l.at = at; l.d = Math.max(1.6, l.txt.length * 0.06 + 0.9); at += l.d + 0.2; }
    return at;
  }
  function startCine(g, kind, h, o) {
    const P = (i) => g.persona[i];
    let lines;
    if (kind === 'dominance') lines = [{ p: h.i, txt: pickLine(g, LINES.taunt[P(h.i)]) }];
    else if (kind === 'overtime') lines = [{ p: h.i, txt: pickLine(g, LINES.ot.open) }, { p: o.i, txt: pickLine(g, LINES.ot.reply) }];
    else {
      lines = [{ p: h.i, txt: pickLine(g, LINES.open[P(h.i)]) }, { p: o.i, txt: pickLine(g, LINES.reply[P(o.i)]) }];
      if (rnd() < 0.5) lines.push({ p: h.i, txt: pickLine(g, LINES.close) });
    }
    const end = layoutLines(lines, 1.1);
    g.cine = { k: kind, t: 0, d: end + 0.9, l: lines, a: h.i, b: o.i };
    g.ev.push({ e: 'cine', k: kind });
  }
  function endPreCine(g) {
    const c = g.cine;
    g.cine = null;
    for (const p of g.players) clearEdges(p);
    g.cw = { k: c.k, a: c.a, t: 0, missed: false };
  }
  function setCap(g, txt, p, q) { g.cap = { x: txt, p, t: 0, d: 2.4, q: q || '' }; }
  function maybeStartCine(g) {
    if (g.noCine || g.cine || g.cw || g.training || g.phase !== 'play') return;
    const b = g.ball;
    if (b.held < 0 || b.flight || g.special) return;
    const h = g.players[b.held];
    if (!h.ground || h.shoot || h.dunkT > 0 || h.stunT > 0 || h.special) return;
    const foes = g.players.filter((p) => p.side !== h.side);
    const o = foes.reduce((n, p) => !n || Math.abs(p.x - h.x) < Math.abs(n.x - h.x) ? p : n, null);
    if (!o) return;
    const lead = g.scores[h.side] - g.scores[1 - h.side];
    if (g.ot) {
      if (!g.cineOT && (g.otT || 0) > 0.4) { g.cineOT = true; startCine(g, 'overtime', h, o); }
      return;
    }
    if (g.cineReg || g.buzz) return;
    if (g.time <= 14 && g.time > 5 && lead >= 8) { g.cineReg = true; startCine(g, 'dominance', h, o); }
    else if (g.time <= 8 && g.time > 2.5 && Math.abs(g.scores[0] - g.scores[1]) <= 3) { g.cineReg = true; startCine(g, 'clutch', h, o); }
  }
  function onCineEvent(g, e) {
    const w = g.cw;
    if (!w) return;
    if (e.e === 'shot') {
      if (!g.beat) g.beat = { tag: 'shot', p: e.p, t: 0, dur: 3.2, slow: 0.35 };
      w.shot = true;
    } else if (e.e === 'block' || e.e === 'dunk_block') {
      const who = e.e === 'block' ? e.p : e.blocker;
      g.beat = e.swat ? { tag: 'block', p: who, t: 0, dur: 0.9, slow: 0.3 } : { tag: 'block', p: who, t: 0, dur: 1.7, slow: 0.25 };
      setCap(g, 'REJECTED!', who, pickLine(g, LINES.react[g.persona[who]]));
      w.shot = false;
    } else if (e.e === 'steal') {
      g.beat = { tag: 'steal', p: e.p, t: 0, dur: 1.5, slow: 0.3 };
      setCap(g, 'STOLEN!', e.p, pickLine(g, LINES.react[g.persona[e.p]]));
    } else if (e.e === 'pick' && w.missed) {
      g.beat = { tag: 'rebound', p: e.p, t: 0, dur: 1.4, slow: 0.35 };
      setCap(g, 'REBOUND!', e.p, '');
      w.missed = false;
    } else if (e.e === 'score') {
      g.beat = null;
      g.phaseT = Math.max(g.phaseT, 0.8);
      const ending = g.buzz || g.ot;
      setCap(g, ending ? 'GAME WINNER!' : (w.k === 'dominance' ? 'ICE COLD' : 'CLUTCH BASKET!'), e.scorer, '');
      g.cw = null;
    }
  }
  function updateBeat(g, rdt) {
    const b = g.beat;
    if (!b) return 1;
    b.t += rdt;
    if (b.t >= b.dur) { g.beat = null; return 1; }
    if (b.tag === 'shot' && !g.ball.flight && g.ball.held < 0 && g.phase === 'play') {
      const who = b.p;
      g.beat = { tag: 'miss', p: who, t: 0, dur: 1.1, slow: 0.4 };
      setCap(g, 'NO GOOD!', who, '');
      if (g.cw) g.cw.missed = true;
      return g.beat.slow;
    }
    return b.slow;
  }
  function startVictory(g) {
    const a = g.scores[0], b = g.scores[1];
    const win = g.winner, lose = 1 - win;
    const pw = g.players.find((p) => p.side === win), pl = g.players.find((p) => p.side === lose);
    const margin = Math.abs(a - b);
    let style;
    if (g.ot) style = 'ot';
    else if (g.maxDef[win] >= 6 && margin <= 4) style = 'comeback';
    else if (margin >= 8) style = 'dominant';
    else if (margin <= 3) style = 'close';
    else style = 'respect';
    if (style !== 'dominant' && g.persona[pw.i] === 'respectful' && g.persona[pl.i] === 'respectful') style = 'respect';
    const lines = [{ p: pw.i, txt: pickLine(g, LINES.win[style]) }, { p: pl.i, txt: pickLine(g, LINES.lose[style]) }];
    lines[0].at = 1.0; lines[0].d = Math.max(1.6, lines[0].txt.length * 0.06 + 0.9);
    lines[1].at = lines[0].at + lines[0].d + 0.2; lines[1].d = Math.max(1.6, lines[1].txt.length * 0.06 + 0.9);
    g.cine = { k: 'victory', t: 0, d: lines[1].at + lines[1].d + 1.4, l: lines, a: pw.i, b: pl.i, st: style, card: lines[1].at + 0.3 };
    g.ev.push({ e: 'cine', k: 'victory', st: style });
  }
  function victoryPose(g) {
    const c = g.cine, pw = g.players[c.a], pl = g.players[c.b];
    if (c.st !== 'respect') pw.stanceT = Math.max(pw.stanceT, 1);
    pl.stunT = Math.max(pl.stunT, 1);
    pw.face = pl.x >= pw.x ? 1 : -1; pl.face = -pw.face;
    if (c.st !== 'respect' && c.st !== 'comeback' && pw.ground && (g.cine.t % 1.2) < 0.03) pw.vy = -430;
  }

  // Pausa breve para la frase del poder: el juego y el reloj esperan; luego la cámara se aleja y se ejecuta la habilidad.
  function holdSpecialSpeech(g, rdt) {
    if (!g.special || !(g.special.sayT > 0)) return false;
    g.special.sayT = Math.max(0, g.special.sayT - rdt);
    g.t += rdt;
    for (const p of g.players) clearEdges(p);
    return true;
  }
  function skipIntro(g) {
    if (g.phase === 'countdown' && g.intro) g.phaseT = Math.min(g.phaseT, 0.3);
  }
  function step(g, rdt) {
    use(g);
    if (holdSpecialSpeech(g, rdt)) return;
    if (g.training) return stepCore(g, rdt);
    if (g.cine && g.cine.k !== 'victory') {
      g.t += rdt; g.cine.t += rdt;
      for (const p of g.players) clearEdges(p);
      if (g.cine.t >= g.cine.d) endPreCine(g);
      return;
    }
    if (g.cap) { g.cap.t += rdt; if (g.cap.t >= g.cap.d) g.cap = null; }
    if (g.cw) { g.cw.t += rdt; if (g.cw.t > 18 || g.phase === 'over') g.cw = null; }
    const slow = updateBeat(g, rdt);
    const time0 = g.time, n0 = g.ev.length;
    stepCore(g, rdt * slow); lateBlocks(g);
    if (g.beat) g.time = time0;
    for (let i = n0; i < g.ev.length; i++) onCineEvent(g, g.ev[i]);
    for (const side of [0, 1]) g.maxDef[side] = Math.max(g.maxDef[side], g.scores[1 - side] - g.scores[side]);
    if (g.phase === 'over') {
      if (!g.cine) startVictory(g);
      g.cine.t += rdt;
      victoryPose(g);
    } else maybeStartCine(g);
  }

  function snapshot(g) {
    use(g);
    const r1 = (v) => Math.round(v * 10) / 10;
    const s = {
      t: Math.round(g.time * 10) / 10, ph: g.phase, pt: Math.round(g.phaseT * 100) / 100,
      ot: g.ot ? 1 : 0, w: g.winner, tr: g.training ? 1 : 0, tp: g.tip ? 1 : 0, intro: g.intro ? 1 : 0,
      sc: g.scores.slice(), md: g.mode, rl: g.rules ? Object.assign({}, g.rules) : null, wd: g.world ? g.world.view() : null, hy: r1(HY), gt: Math.round(g.t * 100) / 100,
      sp: g.special ? { sy: r1(g.special.sayT || 0), k: g.special.kind, p: g.special.player, d: g.special.defender, side: g.special.side, ph: g.special.phase, t: r1(g.special.t), id: g.special.id } : null,
      p: g.players.map((p) => ({
        x: r1(p.x), y: r1(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), f: p.face, b: p.ball ? 1 : 0, gr: p.ground ? 1 : 0, iv: p.invert ? 1 : 0, sf: p.safeT > 0 ? 1 : 0,
        sh: p.shoot ? (p.shoot.sup ? 2 : 1) : 0, st: p.shoot ? Math.round(p.shoot.t * 100) / 100 : 0,
        sm: p.shoot && !p.shoot.rel ? clamp(Number.isFinite(p.shoot.aim) ? p.shoot.aim : 0.5, 0, 1) : -1,
        sg: p.shoot ? shotGreenSize(Math.abs(hoopFor(p).cx - p.shoot.fromX)) : 0, du: p.dunkT > 0 ? 1 : 0,
        fk: p.fakeT > 0 ? 1 : 0, dh: p.dashT > 0 ? 1 : 0, sl: p.stealT > 0 ? 1 : 0,
        sn: p.stunT > 0 ? 1 : 0, kd: p.knockdownT > 0 ? 1 : 0, sa: p.stanceT > 0 ? 1 : 0, sw: p.swatT > 0 ? Math.round((1 - p.swatT / 0.45) * 100) / 100 || 0.01 : undefined, ho: p.hot >= HOT ? 1 : 0, ao: p.oop ? Math.round(p.oop.t / p.oop.end * 100) / 100 || 0.01 : 0, cr: p.crossT > 0 ? Math.round((1 - p.crossT / CROSS) * 100) / 100 || 0.01 : 0, cs: p.crossSide, gd: !p.ball && p.ground && !p.shoot && (p.stanceT > 0 || p.inp.d) ? 1 : 0, m: Math.round(p.meter),
        ss: p.special ? { k: p.special.kind, ph: p.special.phase, t: p.special.phase === 'forge' ? Math.round(p.special.t * 100) / 100 : r1(p.special.t), x0: p.special.phase === 'forge' ? r1(p.special.startX) : undefined, u: OOP[p.special.phase] ? Math.min(1, Math.round(p.special.t / OOP[p.special.phase] * 100) / 100) : 0, scale: p.special.kind === 'antman' && p.special.phase === 'antman-run' ? antmanScale(Math.min(1, p.special.t / 0.9)) : 1 } : null,
      })),
      b: { x: r1(g.ball.x), y: r1(g.ball.y), h: g.ball.held, fl: g.ball.flight ? 1 : 0, sp: g.ball.sup ? 1 : 0,
        vx: Math.round(g.ball.vx), vy: Math.round(g.ball.vy), sk: g.ball.specialKind, sf: g.ball.specialPhase, z: g.ball.swat ? Math.round(g.ball.z * 100) / 100 : undefined, sw: g.ball.swat ? g.ball.swat.n + 1 : undefined },
      pc: g.poss && !g.poss.shot && g.phase === 'play' ? Math.ceil(g.poss.t) : 0, ps: g.poss ? g.poss.side : 0,
      cn: g.cine ? { k: g.cine.k, t: r1(g.cine.t), d: r1(g.cine.d), a: g.cine.a, b: g.cine.b, st: g.cine.st || '', card: g.cine.card || 0, l: g.cine.l.map((x) => [x.p, x.txt, r1(x.at), r1(x.d)]) } : null,
      bt: g.beat ? { tag: g.beat.tag, p: g.beat.p, t: r1(g.beat.t), d: g.beat.dur } : null,
      cp: g.cap ? { x: g.cap.x, p: g.cap.p, t: r1(g.cap.t), d: g.cap.d, q: g.cap.q } : null,
      ev: g.ev,
    };
    g.ev = [];
    return s;
  }

  // -------------------------------------------------- estadísticas de partido
  // Se cuentan a partir de los eventos, así valen igual en local y en el servidor, en todos los deportes de pelota.
  const STAT_KEYS = ['pts', 'two', 'three', 'dunk', 'att', 'made', 'block', 'steal', 'reb', 'goal', 'shot', 'save', 'pass', 'point', 'ace', 'spike', 'dig', 'wall', 'touch'];
  const newTally = (count) => ({ loose: false, p: Array.from({ length: count }, () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0]))) });
  function tally(T, e, info) {
    const add = (i, key, n) => { if (T.p[i]) T.p[i][key] += n == null ? 1 : n; };
    const football = e.sport === 'football' || e.sport === 'turbo';
    switch (e.e) {
      case 'score':
        if (e.goal) { if (!e.own) add(e.scorer, 'goal'); break; }
        if (e.volley) { if (!e.own) { add(e.scorer, 'point'); if (e.ace) add(e.scorer, 'ace'); } break; } // `own`: fallo del rival, no es de nadie
        add(e.scorer, 'pts', e.pts); add(e.scorer, e.dunk ? 'dunk' : e.three ? 'three' : 'two'); add(e.scorer, 'made'); T.loose = false; break;
      case 'shot': if (football) add(e.p, 'shot'); else { add(e.p, 'att'); T.loose = true; } break;
      case 'dunk': add(e.p, 'att'); break;
      case 'dunk_miss': add(e.p, 'att'); T.loose = true; break;
      case 'dunk_block': add(e.p, 'att'); add(e.blocker, 'block'); T.loose = true; break;
      case 'block': add(e.p, 'block'); T.loose = true; break;
      case 'steal': add(e.p, 'steal'); T.loose = false; break;
      case 'pick': if (T.loose) add(e.p, 'reb'); T.loose = false; break;
      case 'pass': add(e.p, 'pass'); break;
      case 'spike': add(e.p, 'spike'); break;
      case 'bump': add(e.p, 'dig'); break;
      case 'ctouch': add(e.p, 'touch'); break;
      case 'csave': add(e.p, 'save'); break;
      case 'vblock': add(e.p, 'wall'); break;
      case 'goal_save': { const i = (info || []).findIndex((p, n) => (p.side == null ? (T.p.length === 4 ? n >> 1 : n) : p.side) === e.side); if (i >= 0) add(i, 'save'); break; }
      default: break;
    }
  }

  // ------------------------------------------------------------------- IA
  const LEVELS = {
    0: { react: 9, range: [300, 300], pS: 0, pB: 0, pF: 0 },
    1: { react: 0.2, range: [190, 330], pS: 0.5, pB: 0.3, pF: 0.05 },
    2: { react: 0.11, range: [220, 400], pS: 1.0, pB: 0.6, pF: 0.15 },
    3: { react: 0.06, range: [250, 430], pS: 1.8, pB: 0.9, pF: 0.3 },
    // Solo en el modo carrera.
    4: { react: 0.045, range: [260, 440], pS: 2.4, pB: 0.95, pF: 0.4 },
    5: { react: 0.03, range: [280, 450], pS: 3.0, pB: 1.0, pF: 0.45 },
  };

  // `style` retoca el nivel para que un rival juegue a su manera (tirador, ladrón, matador...).
  function newAI(level, style) {
    const lv = LEVELS[level] != null ? level : 2;
    return { lvl: lv, P: Object.assign({ dash: 0.3, dunk: 0.18 }, LEVELS[lv], style), timer: 0, range: null, plan: null, owe: 0 };
  }

  function aiStep(g, i, ai, dt) {
    const p = g.players[i], P = ai.P;
    if (!p) return;
    use(g);
    if (g.phase !== 'play' || ai.lvl === 0) { setInput(p.inp, {}); return; }
    const holder = g.ball.held >= 0 ? g.players[g.ball.held] : null;
    const o = holder && holder.side !== p.side
      ? holder
      : g.players.filter((other) => other.side !== p.side).reduce((nearest, other) =>
        Math.abs(other.x - p.x) < Math.abs(nearest.x - p.x) ? other : nearest);
    // Puntería calcada (`exact`): antes de cada tiro ya sabe si entrará, así su porcentaje es `acc` tire desde donde tire.
    // Lo que le taponan no cuenta como tiro: guarda el mismo plan para el siguiente. Un mate taponado sí es un fallo, y lo compensa.
    if (P.exact) {
      p.exact = true; const b = g.ball;
      if (ai.dunk && p.dunkT <= 0) { ai.dunk = false; if (b.shotBy === i || p.score > ai.had) ai.plan = null; else if (!p.ball) { ai.plan = null; ai.owe++; } }
      if (p.dunkT > 0 && !p.special && !ai.dunk) { ai.dunk = true; ai.had = p.score; }
      if (ai.up && !(p.shoot && !p.shoot.rel)) { ai.up = false; if (b.shotBy === i && !p.ball) ai.plan = null; }
      if (p.shoot && !p.shoot.rel && !p.shoot.special) ai.up = true;
      if (p.ball && ai.plan == null) { ai.plan = rnd() < P.acc; if (!ai.plan && ai.owe > 0) { ai.owe--; ai.plan = true; } ai.range = null; }
      p.dud = ai.plan === false;
    }
    // Puntería: con `acc` la CPU mantiene el tiro hasta soltarlo donde quería.
    if (P.acc !== undefined && p.shoot && !p.shoot.rel && !p.shoot.special) {
      if (ai.aim == null) ai.aim = (P.exact ? ai.plan : rnd() < P.acc) ? 0.655 : 0.8 + rnd() * 0.19;
      setInput(p.inp, { u: !((p.shoot.aim || 0) >= ai.aim) && p.shoot.t < 0.6 });
      return;
    }
    ai.aim = null;
    // Pendiente de tu tiro: `watch` es la probabilidad de saltar en el mismo instante en que tiras.
    if (P.watch && ai.timer < 0.3 && holder && holder.side !== p.side && holder.shoot && !holder.shoot.rel && ai.eye !== holder.shoot) {
      ai.eye = holder.shoot; if (p.ground && Math.abs(holder.x - p.x) < 135 && rnd() < P.watch) { ai.timer = 0.1; setInput(p.inp, {}); setInput(p.inp, { u: true, d: true }); return; }
    }
    ai.timer -= dt;
    if (ai.timer > 0) return;
    ai.timer = P.react * (0.7 + rnd() * 0.6);
    const my = HX[p.side], their = HX[o.side];
    const s = {};
    const go = (tx) => { const d = tx - p.x; if (Math.abs(d) < 12) return; if (d > 0) s.r = true; else s.l = true; };

    if (p.ball && g.poss && g.poss.t < 2.4 && p.ground && !p.special) { // se acaba la posesión: tira ya
      ai.range = null; if (p.meter >= 100 && p.skill !== 'none') s.z = true; else s.u = true;
    } else if (p.ball) {
      if (!ai.range) ai.range = rnd() < P.dunk ? 110 : P.range[0] + rnd() * (P.range[1] - P.range[0]);
      if (P.exact && !ai.plan) ai.range = Math.max(ai.range, 165); // un mate no se falla solo: si toca fallar, tira
      const tx = my.cx + my.dir * ai.range, dx = tx - p.x;
      if (Math.abs(dx) > 25) {
        go(tx);
        if (ai.lvl >= 2 && Math.abs(o.x - p.x) < 170 && rnd() < 0.05) s.x = true; // un cambio de mano al encarar
        if (Math.abs(dx) > 260 && p.dashCd <= 0 && rnd() < P.dash) s.dash = dx > 0 ? 1 : -1;
      } else {
        const near = Math.abs(o.x - p.x) < 95 && (o.x - p.x) * (-my.dir) > 0;
        if (p.meter >= 100 && rnd() < 0.7) s.z = true;
        else if (ai.lvl >= 3 && !P.exact && ai.range > 170 && ai.range < 400 && !near && p.oopCd <= 0 && rnd() < 0.05) s.pass = true;
        else if (near && o.y < FLOOR - 30 && rnd() < 0.5) s.d = true;
        else if (near && rnd() < P.pF) s.d = true;
        else if (!near || rnd() < 0.5) { s.u = true; ai.range = null; }
      }
    } else if (holder && holder.side === p.side) {
      ai.range = null;
      const tx = my.cx + my.dir * 115;
      go(tx);
      if (Math.abs(tx - p.x) > 250 && p.dashCd <= 0 && rnd() < 0.2) s.dash = tx > p.x ? 1 : -1;
    } else if (holder) {
      ai.range = null;
      const front = their.cx > holder.x ? 1 : -1;
      go(o.x + front * 55);
      const d = Math.abs(holder.x - p.x);
      // Picar en el amago: salta y tarda en recuperarse. Es la forma de quitarse de encima a un buen defensor.
      if (P.bite && holder.fakeT > 0 && ai.fake !== holder) { ai.fake = holder; if (d < 130 && p.ground && rnd() < P.bite) { setInput(p.inp, { u: true }); ai.timer = 0.85; return; } } else if (!(holder.fakeT > 0)) ai.fake = null;
      if (d < 75 && p.stealCd <= 0 && rnd() < P.pS * 0.35) s.x = true;
      if (P.watch && d > 125 && p.dashCd <= 0 && p.ground && rnd() < P.watch * 0.6) s.dash = holder.x > p.x ? 1 : -1; // no te deja alejarte para tirar
      if (holder.shoot && !holder.shoot.rel && holder.shoot.t < 0.2 && d < 120 && p.ground && rnd() < P.pB) { s.u = true; s.d = true; }
    } else {
      const b = g.ball;
      go(b.x);
      if (b.y < FLOOR - 150 && Math.abs(b.x - p.x) < 40 && p.ground && rnd() < 0.2) s.u = true;
      if (Math.abs(b.x - p.x) > 300 && p.dashCd <= 0 && rnd() < 0.25) s.dash = b.x > p.x ? 1 : -1;
    }
    setInput(p.inp, s);
  }

  return {
    W, H, FLOOR, PH, G, BR, HOOP_Y, THREE, DT, CHARS, BASE_CHARS, TEAMS, HOOPS, INTRO_ENTRY_SECONDS, INTRO_PLAYER_SECONDS, FINAL_SECONDS, introSeconds,
    MODES, dayModes, gameDay, modeOfDay, resolveMode, hoopsOf, VENUES, resolveVenue, newTally, tally, skipIntro,
    ANIMATION_PACKS, HOOP_STYLES, SPECIAL_SAY, soccerBallRel, COMMENTARY_CALLS, SHOP_CATALOG, ANIMATION_OPTIONS, DEFAULT_ANIMATIONS, normalizeAnimations, animationPack, packAnimation, packMoment,
    BUILD_STATS, BUILD_POINTS, BUILD_MIN, BUILD_MAX, DEFAULT_BUILD, normalizeBuild, buildStats,
    DEFAULT_CUSTOMIZATION, normalizeCustomization, normalizeIdentity, normalizeStands, resolveTeam, jerseyNumber, separateTeams,
    SAVED_SLOTS, PASS_KEYS, normalizePlayer, normalizeSavedPlayers,
    createGame, giveBall, step, remember, seen, BACK, snapshot, PERSONAS, LINES, setInput, newAI, aiStep,
  };
});
