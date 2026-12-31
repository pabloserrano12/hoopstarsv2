/* Habilidad personalizada: cada jugador monta su superpoder con piezas.
   Hay una línea de tiempo de 5 segundos: se encadenan movimientos (cada uno con su duración, fuerza, efecto y palabra) y se remata con un final.
   Aquí solo hay cuentas: dónde está el jugador y dónde el balón en cada instante. Lo usan la simulación, el dibujo y el editor.
   Todas valen lo mismo que las demás habilidades: cambia lo que se ve, no la ventaja. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Forge = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const { sin, cos, PI, min, max, abs } = Math, TAU = PI * 2, W = 960, FLOOR = 470, HY = 260, PH = 90;
  const clamp = (v, a, b) => min(b, max(a, v)), ease = (u) => u * u * (3 - 2 * u), hump = (u) => sin(PI * u), hold = (u) => min(1, min(u, 1 - u) * 4);
  const BUDGET = 5, MAX_STEPS = 8, PACE = [0.7, 1, 1.4];

  // Cada movimiento: d (lo que dura), go (cuánto avanza hacia el aro) y f(u, fuerza) -> gesto.
  // h: altura · dx: desvío · r: giro · sx: perfil (gira sobre sí mismo) · k: tamaño · a: opacidad · b: balón [delante, altura] · hands/legs: postura
  const UP = [[18, -122], [6, -120]], WIDE = [[34, -92], [-30, -92]], RUN = [0.8, -0.8];
  const MOVES = {
    pound: { g: 'ball', name: 'Botazo', icon: '🏀', d: 0.6, f: (u, p) => ({ b: u < 0.18 ? [20, 90 - u * 480] : [20, 8 + hump((u - 0.18) / 0.82) * (110 + 90 * p)], hands: u < 0.18 ? [[22, -60], [10, -60]] : UP }) },
    dash: { g: 'run', name: 'Esprint', icon: '💨', d: 0.5, go: 120, f: (u) => ({ r: 0.22 * hold(u), legs: [sin(u * 26) * 1.1, -sin(u * 26) * 1.1], b: [30, 14 + abs(cos(u * 14)) * 40] }) },
    back: { g: 'run', name: 'Paso atrás', icon: '↩️', d: 0.45, go: -90, f: (u) => ({ h: hump(u) * 22, r: -0.12 * hold(u), legs: [0.7, -0.3] }) },
    jump: { g: 'jump', name: 'Saltazo', icon: '🦘', d: 0.7, f: (u, p) => ({ h: hump(u) * (55 + 50 * p), hands: UP, legs: [0.4, -0.7] }) },
    spin: { g: 'turn', name: 'Trompo', icon: '🌀', d: 0.6, f: (u, p) => ({ sx: cos(TAU * (p + 1) * ease(u)), hands: WIDE }) },
    flip: { g: 'jump', name: 'Mortal', icon: '🤸', d: 0.75, go: 60, f: (u, p) => ({ h: hump(u) * (90 + 25 * p), r: TAU * (p > 2 ? 2 : 1) * ease(u), hands: [[14, -60], [10, -56]], legs: [1.1, 0.7] }) },
    backflip: { g: 'jump', name: 'Mortal atrás', icon: '🔄', d: 0.75, go: -50, f: (u, p) => ({ h: hump(u) * (90 + 25 * p), r: -TAU * (p > 2 ? 2 : 1) * ease(u), hands: UP, legs: [0.5, 0.2] }) },
    blink: { g: 'run', name: 'Teletransporte', icon: '✨', d: 0.55, go: 150, jump: true, f: (u) => ({ a: clamp(abs(u - 0.5) * 5 - 0.6, 0, 1), k: 1 + 0.25 * hump(u) }) },
    float: { g: 'odd', name: 'Levitar', icon: '🧘', d: 0.9, f: (u, p) => ({ h: hold(u) * (40 + 28 * p) + sin(u * 12) * 4, legs: [1.15, 0.95], hands: WIDE, b: [0, 150 + hold(u) * (40 + 28 * p)] }) },
    moon: { g: 'run', name: 'Paso lunar', icon: '🌙', d: 0.8, go: -110, f: (u) => ({ r: 0.08, legs: [sin(u * 16) * 0.5, -sin(u * 16) * 0.5], hands: [[16, -52], [-18, -50]] }) },
    slide: { g: 'turn', name: 'De rodillas', icon: '🛷', d: 0.65, go: 130, f: (u) => ({ r: -0.42 * hold(u), dy: 16 * hold(u), legs: [1.35, 1.1], hands: UP }) },
    dance: { g: 'turn', name: 'Bailecito', icon: '🕺', d: 0.9, f: (u) => ({ dx: sin(u * TAU * 2) * 12, h: abs(sin(u * TAU * 2)) * 8, r: sin(u * TAU * 2) * 0.12, hands: sin(u * TAU * 2) > 0 ? [[24, -118], [-22, -46]] : [[20, -46], [-26, -118]], b: [0, 132 + abs(sin(u * TAU * 2)) * 10] }) },
    stomp: { g: 'jump', name: 'Pisotón', icon: '💥', d: 0.6, hit: 0.72, f: (u, p) => ({ h: u < 0.72 ? hump(u / 0.72) * (40 + 24 * p) : 0, legs: u < 0.72 ? [1.2, -0.1] : [0.6, -0.6], hands: u < 0.72 ? UP : WIDE }) },
    toss: { g: 'ball', name: 'Al cielo', icon: '☄️', d: 0.95, f: (u, p) => ({ b: [14, 110 + hump(u) * (150 + 60 * p)], hands: WIDE }) },
    orbit: { g: 'ball', name: 'Balón satélite', icon: '🪐', d: 0.85, f: (u, p) => ({ b: [cos(TAU * (p + 1) * u) * 62, 62 + sin(TAU * (p + 1) * u) * 16], hands: WIDE }) },
    grow: { g: 'odd', name: 'Gigante', icon: '🗿', d: 0.8, f: (u, p) => ({ k: 1 + hold(u) * (0.25 + 0.2 * p), hands: [[22, -84], [-22, -84]] }) },
    tiny: { g: 'run', name: 'Diminuto', icon: '🐜', d: 0.7, go: 90, f: (u, p) => ({ k: 1 - hold(u) * (0.35 + 0.1 * p), legs: [sin(u * 40), -sin(u * 40)] }) },
    rocket: { g: 'jump', name: 'Cohete', icon: '🚀', d: 1, f: (u, p) => ({ h: (u < 0.45 ? ease(u / 0.45) : 1 - Math.pow((u - 0.45) / 0.55, 2)) * (170 + 60 * p), hands: UP, legs: [0.1, -0.1] }) },
    cross: { g: 'turn', name: 'Regate loco', icon: '⚡', d: 0.75, go: 50, f: (u, p) => ({ dx: sin(u * TAU * (p + 1)) * 34, r: sin(u * TAU * (p + 1)) * 0.18, legs: [0.7, -0.7], b: [sin(u * TAU * (p + 1) + 1) * 34, 10 + abs(cos(u * TAU * (p + 1))) * 34] }) },
    head: { g: 'ball', name: 'Toques de cabeza', icon: '🤹', d: 0.95, f: (u, p) => { const q = (u * (p + 1)) % 1; return { h: hump(q) * 6, b: [6, 104 + hump(q) * 62], hands: WIDE }; } },
    roll: { g: 'turn', name: 'Croqueta', icon: '🛞', d: 0.7, go: 110, f: (u) => ({ r: TAU * ease(u), dy: 24 * hold(u), k: 1 - 0.18 * hold(u), legs: [1.3, 1], hands: [[14, -52], [10, -50]] }) },
    pose: { g: 'turn', name: 'Posturita', icon: '💪', d: 0.6, f: (u) => ({ k: 1 + 0.08 * hump(u), hands: [[21, -86], [-21, -86]], b: [0, 126] }) },
    wheel: { g: 'turn', name: 'Rueda lateral', icon: '☸️', d: 0.7, go: 110, f: (u) => ({ r: TAU * ease(u), h: hump(u) * 16, hands: [[20, -122], [-20, -122]], legs: [0.9, -0.9] }) },
    handstand: { g: 'turn', name: 'Hacer el pino', icon: '🙃', d: 0.9, f: (u) => ({ r: PI * hold(u), h: 6 * hold(u), hands: [[14, -122], [-14, -122]], legs: [sin(u * 20) * 0.35, -sin(u * 20) * 0.35], b: [0, 118 + abs(sin(u * 20)) * 12] }) },
    robot: { g: 'turn', name: 'Robot', icon: '🤖', d: 0.9, f: (u) => { const q = Math.floor(u * 6) % 4; return { r: [0.1, -0.1, 0.1, 0][q], hands: [[[30, -92], [-24, -50]], [[24, -50], [-30, -92]], [[30, -92], [-30, -92]], [[22, -118], [-22, -46]]][q], b: [0, 130] }; } },
    bow: { g: 'turn', name: 'Reverencia', icon: '🎩', d: 0.7, f: (u) => ({ r: 0.75 * hold(u), dy: 6 * hold(u), hands: [[26, -60], [-24, -70]], b: [40, 14] }) },
    pogo: { g: 'jump', name: 'Canguro', icon: '🐇', d: 0.9, go: 110, f: (u, p) => { const q = (u * 3) % 1; return { h: hump(q) * (28 + 16 * p), hands: UP, legs: [0.5 - q * 0.4, 0.3 - q * 0.4] }; } },
    drill: { g: 'jump', name: 'Taladro', icon: '🪛', d: 0.95, hit: 0.85, f: (u, p) => ({ h: u < 0.85 ? hump(min(1, u / 0.85)) * (90 + 30 * p) : 0, r: u < 0.85 ? PI * min(1, u * 4) : PI * (1 - (u - 0.85) / 0.15), sx: cos(u * TAU * (3 + p)), hands: UP, legs: [0.1, -0.1] }) },
    heli: { g: 'jump', name: 'Helicóptero', icon: '🚁', d: 1, go: 90, f: (u, p) => ({ h: hold(u) * (60 + 34 * p), sx: cos(u * TAU * (3 + p)), hands: [[36, -100], [-36, -100]], b: [0, 150 + hold(u) * (60 + 34 * p)] }) },
    split: { g: 'jump', name: 'Espagat volador', icon: '🩰', d: 0.75, f: (u, p) => ({ h: hump(u) * (70 + 34 * p), legs: [1.45 * hold(u), -1.45 * hold(u)], hands: [[20, -118], [-20, -118]], b: [0, 142 + hump(u) * (90 + 34 * p)] }) },
    wallrun: { g: 'run', name: 'Correr por la pared', icon: '🧗', d: 0.95, go: 160, f: (u, p) => ({ h: hump(u) * (90 + 30 * p), r: -0.75 * hold(u), legs: [sin(u * 34) * 1.1, -sin(u * 34) * 1.1], hands: [[24, -80], [-18, -60]] }) },
    swim: { g: 'run', name: 'Nadar en el aire', icon: '🏊', d: 1, go: 140, f: (u, p) => ({ h: hold(u) * (50 + 20 * p) + sin(u * 14) * 7, r: 1.2 * hold(u), hands: [[14 + cos(u * 18) * 20, -100 + sin(u * 18) * 26], [14 - cos(u * 18) * 20, -100 - sin(u * 18) * 26]], legs: [sin(u * 30) * 0.4, -sin(u * 30) * 0.4], b: [52, 62 + hold(u) * (50 + 20 * p)] }) },
    ghost: { g: 'run', name: 'Hacerse invisible', icon: '👻', d: 0.8, go: 130, f: (u) => ({ a: 1 - 0.88 * hold(u), h: hold(u) * 20 + sin(u * 12) * 5, legs: [0.3, 0.1], hands: [[28, -84], [16, -80]] }) },
    zig: { g: 'run', name: 'Zigzag', icon: '〽️', d: 0.7, go: 140, f: (u, p) => ({ h: abs(sin(u * PI * (p + 1))) * 46, r: cos(u * PI * (p + 1)) * 0.25, legs: [0.8, -0.8] }) },
    yoyo: { g: 'ball', name: 'Yoyó', icon: '🪀', d: 0.8, f: (u, p) => ({ b: [26, 14 + abs(cos(u * PI * (p + 1))) * 70], hands: [[24, -82], [-14, -52]] }) },
    boomer: { g: 'ball', name: 'Bumerán', icon: '🪃', d: 1, f: (u, p) => ({ b: [24 + hump(u) * (130 + 50 * p), 66 + sin(u * TAU) * 44], hands: u < 0.2 || u > 0.85 ? [[32, -76], [20, -72]] : WIDE }) },
    waist: { g: 'ball', name: 'Balón a la cintura', icon: '🔁', d: 0.75, f: (u, p) => ({ b: [cos(TAU * (p + 1) * u) * 30, 40 + sin(TAU * (p + 1) * u) * 6], hands: [[cos(TAU * (p + 1) * u) * 24, -44], [-cos(TAU * (p + 1) * u) * 24, -44]], legs: [0.35, -0.35] }) },
    kickups: { g: 'ball', name: 'Toques con el pie', icon: '🦶', d: 0.95, f: (u, p) => { const q = (u * (p + 1)) % 1; return { b: [24, 22 + hump(q) * 92], legs: [q < 0.2 || q > 0.8 ? 0.75 : 0.1, -0.1], hands: WIDE }; } },
  };
  const GROUPS = { run: 'Carreras', jump: 'Saltos', turn: 'Giros y poses', ball: 'Con el balón', odd: 'Rarezas' };
  // Finales. `dunk`: la mete él mismo; si no, el balón vuela solo hasta el aro.
  const ENDS = {
    dunk: { name: 'Mate', icon: '🔨', d: 0.85, dunk: 1, f: (u) => ({ e: u * (2 - u), up: 26 * hump(u), hands: UP, legs: [0.7, -0.6] }) },
    wind: { name: 'Mate con vuelta', icon: '🌪️', d: 1, dunk: 1, f: (u) => ({ e: u * (2 - u), up: 40 * hump(u), r: TAU * ease(min(1, u / 0.8)), hands: UP, legs: [0.8, -0.4] }) },
    glide: { name: 'Mate volando', icon: '🦅', d: 1.25, dunk: 1, f: (u) => ({ e: ease(u), up: 62 * hump(u), r: 0.12 * hold(u), hands: [[34, -112], [-30, -88]], legs: [0.95, -0.85] }) },
    meteor: { name: 'Meteorito', icon: '☄️', d: 1.15, dunk: 1, f: (u) => ({ e: u < 0.6 ? ease(u / 0.6) * 0.9 : 0.9 + 0.1 * (u - 0.6) / 0.4, up: u < 0.6 ? 330 * ease(u / 0.6) : 330 * (1 - Math.pow((u - 0.6) / 0.4, 2)), r: u < 0.6 ? 0 : 0.35, hands: UP, legs: [0.3, -0.3] }) },
    lay: { name: 'Bandeja', icon: '🤲', d: 0.9, near: 58, at: 0.62, f: (u) => ({ hands: [[26, -122], [4, -60]], legs: [0.9, -0.3], lift: hump(min(1, u * 1.05)) * 84 }) },
    shot: { name: 'Tiro', icon: '🎯', d: 1.2, at: 0.3, high: 90, f: (u) => ({ hands: [[14, -126], [4, -122]], lift: hump(min(1, u / 0.65)) * 62 }) },
    moonshot: { name: 'Tiro a la luna', icon: '🌕', d: 1.55, at: 0.24, high: 300, f: (u) => ({ hands: [[14, -126], [4, -122]], lift: hump(min(1, u / 0.5)) * 72 }) },
    hook: { name: 'Gancho', icon: '🪝', d: 1.15, at: 0.34, high: 120, f: (u) => ({ hands: [[u < 0.34 ? -20 + u * 100 : 14, -124], [30, -60]], r: -0.18, lift: hump(min(1, u / 0.7)) * 56 }) },
    kick: { name: 'Patadón', icon: '🦵', d: 1.15, at: 0.26, high: 130, low: 1, f: (u) => ({ hands: WIDE, legs: u < 0.26 ? [-1, 0.2] : [1.5, -0.2], r: -0.15 }) },
    header: { name: 'Cabezazo', icon: '🧠', d: 1.15, at: 0.34, high: 100, f: (u) => ({ hands: WIDE, r: u < 0.34 ? -0.25 : 0.3 * hold(min(1, u)), lift: hump(min(1, u / 0.7)) * 70 }) },
    tomahawk: { name: 'Mate de martillo', icon: '🪓', d: 0.95, dunk: 1, f: (u) => ({ e: u * (2 - u), up: 34 * hump(u), r: u < 0.7 ? -0.35 * min(1, u * 3) : -0.35 + (u - 0.7) * 1.4, hands: u < 0.7 ? [[-26, -112], [16, -84]] : UP, legs: [-0.7, -0.9] }) },
    drop: { name: 'Mate desde el cielo', icon: '🪂', d: 1.3, dunk: 1, f: (u) => ({ e: u < 0.35 ? 1.6 * ease(u / 0.35) : 1.6 - 0.6 * (u - 0.35) / 0.65, up: 130 * hump(u), r: sin(u * 12) * 0.12 * (1 - u), hands: UP, legs: [0.3, -0.2] }) },
    bounce: { name: 'Tiro con bote', icon: '🏓', d: 1.25, at: 0.24, way: (v, hy, to) => (v < 0.4 ? hy + (FLOOR - 14 - hy) * Math.pow(v / 0.4, 1.5) : FLOOR - 14 + (to - FLOOR + 14) * (v - 0.4) / 0.6 - hump((v - 0.4) / 0.6) * 150), f: (u) => ({ hands: [[28, u < 0.24 ? -110 + u * 200 : -62], [18, -62]], legs: [0.5, -0.4], lift: 0 }) },
    wave: { name: 'Tiro serpiente', icon: '🐍', d: 1.45, at: 0.24, way: (v, hy, to) => hy + (to - hy) * v - hump(v) * 120 - sin(v * PI * 5) * 34 * hump(v), f: (u) => ({ hands: [[16, -124], [4, -120]], lift: hump(min(1, u / 0.6)) * 56 }) },
    back: { name: 'Sin mirar', icon: '😎', d: 1.25, at: 0.3, high: 170, f: (u) => ({ hands: [[u < 0.3 ? 20 - u * 120 : -18, -120], [-22, -50]], r: -0.12, lift: hump(min(1, u / 0.7)) * 30 }) },
    seat: { name: 'Tiro sentado', icon: '🪑', d: 1.35, at: 0.34, high: 190, f: (u) => ({ hands: [[14, -118], [2, -114]], legs: [1.5, 1.35], lift: 22 * hold(u) }) },
  };
  // Lo que se elige una vez para toda la habilidad.
  const FX = { none: 'Nada', fire: 'Fuego', bolt: 'Rayos', star: 'Estrellas', smoke: 'Humo', snow: 'Nieve', heart: 'Corazones', note: 'Notas', bubble: 'Burbujas', pixel: 'Píxeles', leaf: 'Hojas', coin: 'Monedas', ice: 'Cristales', petal: 'Pétalos', confetti: 'Confeti', drop: 'Gotas', moon: 'Lunas', crown: 'Coronas', ghosty: 'Fantasmitas', smile: 'Caritas', ring: 'Anillos', feather: 'Plumas' };
  const SKY = { court: 'La pista', dark: 'A oscuras', space: 'Espacio', storm: 'Tormenta', sunset: 'Atardecer', neon: 'Neón', comic: 'Cómic', sea: 'Bajo el mar', lava: 'Volcán', candy: 'Dulces', code: 'Código', aurora: 'Aurora', desert: 'Desierto', jungle: 'Selva', snowy: 'Nevada', city: 'Ciudad de noche', disco: 'Discoteca', clouds: 'Entre nubes', retro: 'Videojuego antiguo', gold: 'Todo de oro', castle: 'Castillo encantado' };
  const CAM = { near: 'Cerca', mid: 'Normal', far: 'Lejos', crazy: 'Loca', film: 'De cine', low: 'A ras de suelo', pulse: 'Con latido', tilt: 'Inclinada' };
  const SND = { power: 'Potente', magic: 'Magia', arcade: 'Recreativa', storm: 'Truenos', street: 'Callejero', soft: 'Suave', robot: 'Robótico', cartoon: 'Dibujos animados', epic: 'Épico', party: 'Fiesta' };
  const FOE = { fall: 'Se cae', fly: 'Sale volando', freeze: 'Se congela', dizzy: 'Se marea', look: 'Se queda mirando', shrink: 'Encoge', float: 'Flota', stone: 'Se vuelve piedra', flat: 'Se queda plano', spin: 'Da vueltas' };
  const BALL = { mine: 'El mío', glow: 'De luz', fire: 'En llamas', big: 'Gigante', rainbow: 'Arcoíris', ghost: 'Fantasma', ice: 'De hielo', gold: 'De oro', bolt: 'Eléctrico', tiny: 'Diminuto', disco: 'De discoteca' };
  const TRAIL = { ribbon: 'Cinta', none: 'Ninguna', echo: 'Sombras', rainbow: 'Arcoíris', spark: 'Chispas', line: 'Líneas de velocidad' }, FONT = { bold: 'Fuerte', neon: 'Neón', comic: 'Cómic', gold: 'Oro', pixel: 'Píxel' };
  const SETS = { aura: FX, boom: FX, sky: SKY, cam: CAM, snd: SND, foe: FOE, ball: BALL, trail: TRAIL, font: FONT, end: ENDS };
  const DEF = { n: 'Mi habilidad', say: '', c1: '#ffb02e', c2: '#ff3b6b', aura: 'fire', boom: 'star', sky: 'dark', cam: 'mid', snd: 'power', foe: 'fall', ball: 'glow', trail: 'ribbon', font: 'bold', end: 'dunk', glass: 1, steps: [{ k: 'pound', s: 1, p: 2, fx: 'star', w: '' }, { k: 'dash', s: 1, p: 2, fx: 'fire', w: '' }, { k: 'flip', s: 1, p: 1, fx: 'bolt', w: '¡BOOM!' }] };

  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), text = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n), hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d), pick = (v, set, d) => (own(set, v) ? v : d), lvl = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d);
  const lasts = (s) => MOVES[s.k].d * PACE[s.s], spent = (f) => f.steps.reduce((n, s) => n + lasts(s), 0), total = (f) => spent(f) + ENDS[f.end].d;
  function normalize(v) {
    if (!v || typeof v !== 'object') return null; const out = { n: text(v.n, 18) || DEF.n, say: text(v.say, 48), c1: hex(v.c1, DEF.c1), c2: hex(v.c2, DEF.c2), glass: v.glass ? 1 : 0, steps: [] };
    for (const k in SETS) out[k] = pick(v[k], SETS[k], DEF[k]); let t = 0;
    for (const s of Array.isArray(v.steps) ? v.steps.slice(0, MAX_STEPS) : []) { if (!s || !own(MOVES, s.k)) continue; const c = { k: s.k, s: lvl(s.s, 0, 2, 1), p: lvl(s.p, 1, 3, 2), fx: pick(s.fx, FX, 'none'), w: text(s.w, 12) }; if (t + lasts(c) > BUDGET + 0.001) break; t += lasts(c); out.steps.push(c); }
    return out;
  }

  // Las que tiene guardadas cada jugador.
  const MAX_SKILLS = 6, shelf = (v) => ({ list: (v && Array.isArray(v.list) ? v.list : []).slice(0, MAX_SKILLS).map(normalize).filter(Boolean) });

  // Todo lo que hay que saber en el segundo T. x0: dónde empezó · dir: hacia dónde está el aro (+1 derecha) · cx: centro del aro · spot: dónde se cuelga
  function at(f, T, x0, dir, cx, spot) {
    let t = max(0, T), x = x0, i = 0; const lim = (v) => (dir > 0 ? clamp(v, 60, cx - 120) : clamp(v, cx + 120, W - 60));
    for (; i < f.steps.length; i++) {
      const s = f.steps[i], m = MOVES[s.k], d = lasts(s), to = lim(x + dir * (m.go || 0) * (0.7 + s.p * 0.3)); if (t >= d) { t -= d; x = to; continue; }
      const u = t / d, q = m.f(u, s.p), px = x + (to - x) * (m.jump ? (u > 0.5 ? 1 : 0) : ease(u)) + dir * (q.dx || 0), y = FLOOR - (q.h || 0) + (q.dy || 0); return { x: px, y, r: q.r || 0, sx: q.sx == null ? 1 : q.sx, k: q.k || 1, a: q.a == null ? 1 : q.a, ball: q.b ? { x: px + dir * q.b[0], y: FLOOR - q.b[1] - 14 } : null, hands: q.hands || null, legs: q.legs || null, i, u, d, s, end: false };
    }
    const e = ENDS[f.end], u = clamp(t / e.d, 0, 1), q = e.f(u), o = { r: q.r || 0, sx: 1, k: 1, a: 1, hands: q.hands, legs: q.legs || null, i, u, d: e.d, s: null, end: true, ball: null };
    if (e.dunk) { o.x = x + (spot.x - x) * q.e; o.y = FLOOR + (spot.y - FLOOR) * q.e - q.up; return o; }
    const to = e.near ? cx - dir * e.near : x; o.x = e.near ? x + (to - x) * ease(min(1, u / e.at)) : x; o.y = FLOOR - (q.lift || 0);
    const ux = e.near ? to : x, hx = ux + dir * (e.low ? 30 : 16), hy = FLOOR - (e.low ? 16 : e.f(e.at).lift + PH + 34);
    if (u >= e.at) { const v = (u - e.at) / (1 - e.at); o.ball = { x: hx + (cx - hx) * v, y: e.way ? e.way(v, hy, HY - 8) : hy + (HY - 8 - hy) * v - hump(v) * (e.high || 34), free: 1 }; } else if (e.low) o.ball = { x: o.x + dir * 26, y: FLOOR - 14 - hump(u / e.at) * 40 }; else if (f.end === 'header') o.ball = { x: o.x + dir * 8, y: o.y - PH - 26 - hump(u / e.at) * 70 };
    return o;
  }
  // En qué instantes pasa algo que suena o tiembla.
  function marks(f) { const out = []; let t = 0; f.steps.forEach((s, i) => { out.push({ t, i, k: s.k }); if (MOVES[s.k].hit) out.push({ t: t + lasts(s) * MOVES[s.k].hit, i, k: 'hit' }); t += lasts(s); }); out.push({ t, i: f.steps.length, k: 'end' }); if (!ENDS[f.end].dunk) out.push({ t: t + ENDS[f.end].d * ENDS[f.end].at, i: f.steps.length, k: 'throw' }); return out; }
  function random(rnd) {
    rnd = rnd || Math.random; const any = (o) => { const k = Object.keys(o); return k[Math.floor(rnd() * k.length)]; }, col = () => '#' + [0, 1, 2].map(() => (70 + Math.floor(rnd() * 186)).toString(16).padStart(2, '0')).join(''), f = Object.assign({}, DEF, { c1: col(), c2: col(), glass: rnd() < 0.5 ? 1 : 0 });
    for (const k in SETS) f[k] = any(SETS[k]); const n = 3 + Math.floor(rnd() * 4); f.steps = Array.from({ length: n }, () => ({ k: any(MOVES), s: Math.floor(rnd() * 3), p: 1 + Math.floor(rnd() * 3), fx: any(FX), w: '' })); f.steps[n - 1].w = ['¡BOOM!', '¡TOMA!', '¡ZAS!', '¡OLÉ!', '¡PUM!'][Math.floor(rnd() * 5)]; return normalize(f);
  }
  // Ideas ya montadas, para no empezar de cero.
  const idea = (n, say, c1, c2, look, steps) => normalize(Object.assign({}, DEF, { n, say, c1, c2, steps: steps.map((s) => ({ k: s[0], s: s[1], p: s[2], fx: s[3], w: s[4] || '' })) }, look));
  const IDEAS = [
    idea('Dragón', '¡Vais a arder!', '#ff7a1a', '#ffd34d', { aura: 'fire', boom: 'fire', sky: 'lava', ball: 'fire', end: 'meteor', snd: 'epic', foe: 'fly', trail: 'ribbon' }, [['dash', 0, 3, 'fire'], ['spin', 1, 2, 'fire', '¡RAAAH!'], ['rocket', 1, 3, 'fire']]),
    idea('Hora punk', '¡Que suba la música!', '#ff3dce', '#36e7ff', { aura: 'note', boom: 'confetti', sky: 'disco', ball: 'disco', end: 'wind', snd: 'party', foe: 'dizzy', trail: 'rainbow', font: 'neon', glass: 0 }, [['robot', 1, 2, 'note'], ['dance', 1, 2, 'smile', '¡DALE!'], ['split', 1, 2, 'confetti']]),
    idea('Ninja', 'Ni me veréis.', '#8a5bff', '#1f2a5c', { aura: 'smoke', boom: 'moon', sky: 'castle', ball: 'ghost', end: 'back', snd: 'magic', foe: 'look', trail: 'echo', cam: 'film', glass: 0 }, [['ghost', 1, 2, 'smoke'], ['wallrun', 1, 2, 'none'], ['blink', 1, 2, 'smoke', '¡ZAS!'], ['flip', 1, 1, 'moon']]),
    idea('Era de hielo', '¡Todos quietos!', '#7fe0ff', '#ffffff', { aura: 'snow', boom: 'ice', sky: 'snowy', ball: 'ice', end: 'glide', snd: 'soft', foe: 'freeze', trail: 'line' }, [['slide', 1, 2, 'snow'], ['float', 1, 2, 'ice', '¡BRRR!'], ['drill', 1, 2, 'ice']]),
    idea('Rey del circo', '¡Pasen y vean!', '#ffcf2e', '#e0243d', { aura: 'confetti', boom: 'smile', sky: 'comic', ball: 'rainbow', end: 'header', snd: 'cartoon', foe: 'spin', font: 'comic', glass: 0 }, [['handstand', 1, 2, 'smile'], ['kickups', 1, 2, 'star'], ['wheel', 1, 2, 'confetti', '¡TACHÁN!'], ['bow', 1, 2, 'none']]),
    idea('Nivel final', 'INSERT COIN', '#4be07a', '#ffd34d', { aura: 'pixel', boom: 'coin', sky: 'retro', ball: 'big', end: 'bounce', snd: 'arcade', foe: 'flat', font: 'pixel', trail: 'spark', glass: 0 }, [['pogo', 1, 2, 'coin'], ['grow', 1, 3, 'pixel', 'NIVEL 99'], ['zig', 1, 2, 'pixel']]),
  ];
  return { GROUPS, TRAIL, FONT, MAX_SKILLS, IDEAS, BUDGET, MAX_STEPS, PACE, MOVES, ENDS, FX, SKY, CAM, SND, FOE, BALL, SETS, DEF, normalize, shelf, lasts, spent, total, at, marks, random };
});
