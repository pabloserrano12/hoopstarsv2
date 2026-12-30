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
    pound: { name: 'Botazo', icon: '🏀', d: 0.6, f: (u, p) => ({ b: u < 0.18 ? [20, 90 - u * 480] : [20, 8 + hump((u - 0.18) / 0.82) * (110 + 90 * p)], hands: u < 0.18 ? [[22, -60], [10, -60]] : UP }) },
    dash: { name: 'Esprint', icon: '💨', d: 0.5, go: 120, f: (u) => ({ r: 0.22 * hold(u), legs: [sin(u * 26) * 1.1, -sin(u * 26) * 1.1], b: [30, 14 + abs(cos(u * 14)) * 40] }) },
    back: { name: 'Paso atrás', icon: '↩️', d: 0.45, go: -90, f: (u) => ({ h: hump(u) * 22, r: -0.12 * hold(u), legs: [0.7, -0.3] }) },
    jump: { name: 'Saltazo', icon: '🦘', d: 0.7, f: (u, p) => ({ h: hump(u) * (55 + 50 * p), hands: UP, legs: [0.4, -0.7] }) },
    spin: { name: 'Trompo', icon: '🌀', d: 0.6, f: (u, p) => ({ sx: cos(TAU * (p + 1) * ease(u)), hands: WIDE }) },
    flip: { name: 'Mortal', icon: '🤸', d: 0.75, go: 60, f: (u, p) => ({ h: hump(u) * (90 + 25 * p), r: TAU * (p > 2 ? 2 : 1) * ease(u), hands: [[14, -60], [10, -56]], legs: [1.1, 0.7] }) },
    backflip: { name: 'Mortal atrás', icon: '🔄', d: 0.75, go: -50, f: (u, p) => ({ h: hump(u) * (90 + 25 * p), r: -TAU * (p > 2 ? 2 : 1) * ease(u), hands: UP, legs: [0.5, 0.2] }) },
    blink: { name: 'Teletransporte', icon: '✨', d: 0.55, go: 150, jump: true, f: (u) => ({ a: clamp(abs(u - 0.5) * 5 - 0.6, 0, 1), k: 1 + 0.25 * hump(u) }) },
    float: { name: 'Levitar', icon: '🧘', d: 0.9, f: (u, p) => ({ h: hold(u) * (40 + 28 * p) + sin(u * 12) * 4, legs: [1.15, 0.95], hands: WIDE, b: [0, 150 + hold(u) * (40 + 28 * p)] }) },
    moon: { name: 'Paso lunar', icon: '🌙', d: 0.8, go: -110, f: (u) => ({ r: 0.08, legs: [sin(u * 16) * 0.5, -sin(u * 16) * 0.5], hands: [[16, -52], [-18, -50]] }) },
    slide: { name: 'De rodillas', icon: '🛷', d: 0.65, go: 130, f: (u) => ({ r: -0.42 * hold(u), dy: 16 * hold(u), legs: [1.35, 1.1], hands: UP }) },
    dance: { name: 'Bailecito', icon: '🕺', d: 0.9, f: (u) => ({ dx: sin(u * TAU * 2) * 12, h: abs(sin(u * TAU * 2)) * 8, r: sin(u * TAU * 2) * 0.12, hands: sin(u * TAU * 2) > 0 ? [[24, -118], [-22, -46]] : [[20, -46], [-26, -118]], b: [0, 132 + abs(sin(u * TAU * 2)) * 10] }) },
    stomp: { name: 'Pisotón', icon: '💥', d: 0.6, hit: 0.72, f: (u, p) => ({ h: u < 0.72 ? hump(u / 0.72) * (40 + 24 * p) : 0, legs: u < 0.72 ? [1.2, -0.1] : [0.6, -0.6], hands: u < 0.72 ? UP : WIDE }) },
    toss: { name: 'Al cielo', icon: '☄️', d: 0.95, f: (u, p) => ({ b: [14, 110 + hump(u) * (150 + 60 * p)], hands: WIDE }) },
    orbit: { name: 'Balón satélite', icon: '🪐', d: 0.85, f: (u, p) => ({ b: [cos(TAU * (p + 1) * u) * 62, 62 + sin(TAU * (p + 1) * u) * 16], hands: WIDE }) },
    grow: { name: 'Gigante', icon: '🗿', d: 0.8, f: (u, p) => ({ k: 1 + hold(u) * (0.25 + 0.2 * p), hands: [[22, -84], [-22, -84]] }) },
    tiny: { name: 'Diminuto', icon: '🐜', d: 0.7, go: 90, f: (u, p) => ({ k: 1 - hold(u) * (0.35 + 0.1 * p), legs: [sin(u * 40), -sin(u * 40)] }) },
    rocket: { name: 'Cohete', icon: '🚀', d: 1, f: (u, p) => ({ h: (u < 0.45 ? ease(u / 0.45) : 1 - Math.pow((u - 0.45) / 0.55, 2)) * (170 + 60 * p), hands: UP, legs: [0.1, -0.1] }) },
    cross: { name: 'Regate loco', icon: '⚡', d: 0.75, go: 50, f: (u, p) => ({ dx: sin(u * TAU * (p + 1)) * 34, r: sin(u * TAU * (p + 1)) * 0.18, legs: [0.7, -0.7], b: [sin(u * TAU * (p + 1) + 1) * 34, 10 + abs(cos(u * TAU * (p + 1))) * 34] }) },
    head: { name: 'Toques de cabeza', icon: '🤹', d: 0.95, f: (u, p) => { const q = (u * (p + 1)) % 1; return { h: hump(q) * 6, b: [6, 104 + hump(q) * 62], hands: WIDE }; } },
    roll: { name: 'Croqueta', icon: '🛞', d: 0.7, go: 110, f: (u) => ({ r: TAU * ease(u), dy: 24 * hold(u), k: 1 - 0.18 * hold(u), legs: [1.3, 1], hands: [[14, -52], [10, -50]] }) },
    pose: { name: 'Posturita', icon: '💪', d: 0.6, f: (u) => ({ k: 1 + 0.08 * hump(u), hands: [[21, -86], [-21, -86]], b: [0, 126] }) },
  };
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
  };
  // Lo que se elige una vez para toda la habilidad.
  const FX = { none: 'Nada', fire: 'Fuego', bolt: 'Rayos', star: 'Estrellas', smoke: 'Humo', snow: 'Nieve', heart: 'Corazones', note: 'Notas', bubble: 'Burbujas', pixel: 'Píxeles', leaf: 'Hojas', coin: 'Monedas', ice: 'Cristales', petal: 'Pétalos' };
  const SKY = { court: 'La pista', dark: 'A oscuras', space: 'Espacio', storm: 'Tormenta', sunset: 'Atardecer', neon: 'Neón', comic: 'Cómic', sea: 'Bajo el mar', lava: 'Volcán', candy: 'Dulces', code: 'Código', aurora: 'Aurora' };
  const CAM = { near: 'Cerca', mid: 'Normal', far: 'Lejos', crazy: 'Loca', film: 'De cine' };
  const SND = { power: 'Potente', magic: 'Magia', arcade: 'Recreativa', storm: 'Truenos', street: 'Callejero', soft: 'Suave' };
  const FOE = { fall: 'Se cae', fly: 'Sale volando', freeze: 'Se congela', dizzy: 'Se marea', look: 'Se queda mirando' };
  const BALL = { mine: 'El mío', glow: 'De luz', fire: 'En llamas', big: 'Gigante', rainbow: 'Arcoíris', ghost: 'Fantasma' };
  const SETS = { aura: FX, boom: FX, sky: SKY, cam: CAM, snd: SND, foe: FOE, ball: BALL, end: ENDS };
  const DEF = { n: 'Mi habilidad', say: '', c1: '#ffb02e', c2: '#ff3b6b', aura: 'fire', boom: 'star', sky: 'dark', cam: 'mid', snd: 'power', foe: 'fall', ball: 'glow', end: 'dunk', glass: 1, steps: [{ k: 'pound', s: 1, p: 2, fx: 'star', w: '' }, { k: 'dash', s: 1, p: 2, fx: 'fire', w: '' }, { k: 'flip', s: 1, p: 1, fx: 'bolt', w: '¡BOOM!' }] };

  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), text = (v, n) => String(v == null ? '' : v).replace(/[<>\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n), hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d), pick = (v, set, d) => (own(set, v) ? v : d), lvl = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d);
  const lasts = (s) => MOVES[s.k].d * PACE[s.s], spent = (f) => f.steps.reduce((n, s) => n + lasts(s), 0), total = (f) => spent(f) + ENDS[f.end].d;
  function normalize(v) {
    if (!v || typeof v !== 'object') return null; const out = { n: text(v.n, 18) || DEF.n, say: text(v.say, 48), c1: hex(v.c1, DEF.c1), c2: hex(v.c2, DEF.c2), glass: v.glass ? 1 : 0, steps: [] };
    for (const k in SETS) out[k] = pick(v[k], SETS[k], DEF[k]); let t = 0;
    for (const s of Array.isArray(v.steps) ? v.steps.slice(0, MAX_STEPS) : []) { if (!s || !own(MOVES, s.k)) continue; const c = { k: s.k, s: lvl(s.s, 0, 2, 1), p: lvl(s.p, 1, 3, 2), fx: pick(s.fx, FX, 'none'), w: text(s.w, 12) }; if (t + lasts(c) > BUDGET + 0.001) break; t += lasts(c); out.steps.push(c); }
    return out;
  }

  // Las que tiene guardadas cada jugador: tres como mucho.
  const shelf = (v) => ({ list: (v && Array.isArray(v.list) ? v.list : []).slice(0, 3).map(normalize).filter(Boolean) });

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
    if (u >= e.at) { const v = (u - e.at) / (1 - e.at); o.ball = { x: hx + (cx - hx) * v, y: hy + (HY - 8 - hy) * v - hump(v) * (e.high || 34), free: 1 }; } else if (e.low) o.ball = { x: o.x + dir * 26, y: FLOOR - 14 - hump(u / e.at) * 40 }; else if (f.end === 'header') o.ball = { x: o.x + dir * 8, y: o.y - PH - 26 - hump(u / e.at) * 70 };
    return o;
  }
  // En qué instantes pasa algo que suena o tiembla.
  function marks(f) { const out = []; let t = 0; f.steps.forEach((s, i) => { out.push({ t, i, k: s.k }); if (MOVES[s.k].hit) out.push({ t: t + lasts(s) * MOVES[s.k].hit, i, k: 'hit' }); t += lasts(s); }); out.push({ t, i: f.steps.length, k: 'end' }); if (!ENDS[f.end].dunk) out.push({ t: t + ENDS[f.end].d * ENDS[f.end].at, i: f.steps.length, k: 'throw' }); return out; }
  function random(rnd) {
    rnd = rnd || Math.random; const any = (o) => { const k = Object.keys(o); return k[Math.floor(rnd() * k.length)]; }, col = () => '#' + [0, 1, 2].map(() => (70 + Math.floor(rnd() * 186)).toString(16).padStart(2, '0')).join(''), f = Object.assign({}, DEF, { c1: col(), c2: col(), glass: rnd() < 0.5 ? 1 : 0 });
    for (const k in SETS) f[k] = any(SETS[k]); const n = 3 + Math.floor(rnd() * 4); f.steps = Array.from({ length: n }, () => ({ k: any(MOVES), s: Math.floor(rnd() * 3), p: 1 + Math.floor(rnd() * 3), fx: any(FX), w: '' })); f.steps[n - 1].w = ['¡BOOM!', '¡TOMA!', '¡ZAS!', '¡OLÉ!', '¡PUM!'][Math.floor(rnd() * 5)]; return normalize(f);
  }
  return { BUDGET, MAX_STEPS, PACE, MOVES, ENDS, FX, SKY, CAM, SND, FOE, BALL, SETS, DEF, normalize, shelf, lasts, spent, total, at, marks, random };
});
