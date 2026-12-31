/* Pistas creadas: qué se puede cambiar, cómo se limpian y las pistas de la casa. Solo lógica. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'), require('./world.js'));
  else root.Maker = factory(root.Sim, root.World);
})(this, function (Sim, World) {
  const DEF = { gravity: 1, ring: 1, sway: 0, slide: 0, wind: 0, speed: 1, jump: 1, head: 1, charge: 0, ice: 0, dark: 0, bounce: 0 };
  // Controles del editor. Los límites valen también en el servidor.
  const PARAMS = [
    { id: 'gravity', name: 'Gravedad', min: 0.45, max: 1.4, step: 0.05, show: (v) => (v < 0.7 ? 'Luna' : v < 0.95 ? 'Ligera' : v <= 1.05 ? 'Normal' : 'Pesada') },
    { id: 'ring', name: 'Tamaño del aro', min: 0.7, max: 1.8, step: 0.05, show: (v) => (v < 0.9 ? 'Pequeño' : v <= 1.1 ? 'Normal' : v < 1.45 ? 'Grande' : 'Gigante') },
    { id: 'sway', name: 'Aros que suben y bajan', min: 0, max: 70, step: 5, show: (v) => (v ? (v < 35 ? 'Un poco' : 'Mucho') : 'No') },
    { id: 'slide', name: 'Aros que se acercan', min: 0, max: 200, step: 10, show: (v) => (v ? (v < 100 ? 'Un poco' : 'Mucho') : 'No') },
    { id: 'wind', name: 'Viento', min: -350, max: 350, step: 50, show: (v) => (v ? (v < 0 ? '← ' : '') + (Math.abs(v) < 200 ? 'Brisa' : 'Vendaval') + (v > 0 ? ' →' : '') : 'No') },
    { id: 'speed', name: 'Velocidad', min: 0.7, max: 1.6, step: 0.05, show: (v) => (v < 0.95 ? 'Lenta' : v <= 1.05 ? 'Normal' : v < 1.35 ? 'Rápida' : 'Loca') },
    { id: 'jump', name: 'Salto', min: 0.85, max: 1.25, step: 0.05, show: (v) => (v < 0.97 ? 'Bajo' : v <= 1.03 ? 'Normal' : v < 1.17 ? 'Alto' : 'Altísimo') },
    { id: 'head', name: 'Tamaño de la cabeza', min: 1, max: 2.2, step: 0.1, show: (v) => (v < 1.05 ? 'Normal' : v < 1.6 ? 'Cabezones' : 'Cabezotas') },
    { id: 'charge', name: 'La SUPER se carga sola', min: 0, max: 16, step: 2, show: (v) => (v ? (v < 9 ? 'Poco a poco' : 'Muy deprisa') : 'No') },
  ];
  const SWITCHES = [{ id: 'ice', name: 'Todo el suelo es hielo' }, { id: 'dark', name: 'A oscuras' }, { id: 'bounce', name: 'Balón de goma' }];
  // Solo cambia cómo se ve: suelo, luz y tiempo.
  const LOOKS = {
    floor: { name: 'Color del suelo', set: { none: 'El de siempre', red: 'Rojo', orange: 'Naranja', green: 'Verde', teal: 'Turquesa', blue: 'Azul', purple: 'Morado', pink: 'Rosa', black: 'Negro', white: 'Blanco', gold: 'Dorado', rainbow: 'Arcoíris' } },
    tint: { name: 'Luz', set: { none: 'Normal', sunset: 'Atardecer', night: 'Noche', neon: 'Neón', old: 'Foto antigua', toxic: 'Tóxica', disco: 'Discoteca' } },
    fall: { name: 'Tiempo', set: { none: 'Despejado', rain: 'Lluvia', snow: 'Nieve', leaf: 'Hojas', petal: 'Pétalos', confetti: 'Confeti', bubble: 'Burbujas', firefly: 'Luciérnagas', fog: 'Niebla', ash: 'Ceniza' } },
  };
  const BAD = /(put[ao]s?\b|mierda|cabr[oó]n|gilip|joder|co[nñ]o|poll[ao]s?\b|follar|zorra|maric|subnormal|retrasad|nazi|hitler|fuck|shit|bitch|nigg|cunt|dick\b|porn|sexo?\b|viola(r|dor)|suicid)/i;
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's');
  const rude = (s) => BAD.test(s) || BAD.test(plain(String(s)));
  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {}; const p = v.params && typeof v.params === 'object' ? v.params : {}, params = {};
    for (const d of PARAMS) { const n = Number(p[d.id]); params[d.id] = Number.isFinite(n) && p[d.id] != null ? Math.round(Math.max(d.min, Math.min(d.max, n)) * 100) / 100 : DEF[d.id]; }
    for (const d of SWITCHES) params[d.id] = p[d.id] ? 1 : 0;
    const L = v.look && typeof v.look === 'object' ? v.look : {}, look = {}; for (const k in LOOKS) look[k] = Object.prototype.hasOwnProperty.call(LOOKS[k].set, L[k]) ? L[k] : 'none';
    return { look, name: cleanName(v.name) || 'Mi pista', venue: Object.prototype.hasOwnProperty.call(Sim.VENUES, v.venue) ? v.venue : 'arena', params, items: World.cleanItems(v.items) };
  }
  // Reglas para sim.createGame a partir de una pista ya limpia.
  function rules(c) {
    const p = c.params, r = {}; if (p.gravity !== 1) { r.gravity = p.gravity; r.jump = Math.min(1.12, 0.55 + 0.47 * p.gravity); }
    if (p.ring !== 1) r.ring = p.ring; if (p.sway) r.sway = p.sway; if (p.slide) r.slide = p.slide; if (p.wind) r.wind = p.wind; if (p.ice) r.grip = 0.16; if (p.dark) r.dark = 1;
    if (p.speed !== 1) r.speed = p.speed; if (p.jump !== 1) r.jump = Math.round((r.jump || 1) * p.jump * 100) / 100; if (p.head !== 1) { r.head = p.head; r.reach = 1 + (p.head - 1) * 0.27; } if (p.charge) r.charge = p.charge; if (p.bounce) r.bounce = 1;
    for (const k in LOOKS) if (c.look && c.look[k] !== 'none') r[k] = c.look[k];
    return r;
  }
  const spec = (c) => { const r = rules(c); return { rules: r, world: { items: c.items, rules: r }, venue: c.venue }; };
  // Resumen con palabras de lo que tiene la pista.
  function tags(c) {
    const p = c.params, out = [], kinds = new Set(c.items.map((i) => i.k)); if (p.gravity < 0.95) out.push('Poca gravedad'); if (p.gravity > 1.05) out.push('Mucha gravedad'); if (p.sway || p.slide) out.push('Aros móviles'); if (p.wind) out.push('Viento'); if (p.ice) out.push('Hielo'); if (p.dark) out.push('A oscuras'); if (p.speed > 1.05) out.push('Más velocidad'); if (p.head > 1.05) out.push('Cabezones'); if (p.bounce) out.push('Balón de goma'); if (p.charge) out.push('SUPER rápida');
    for (const k of kinds) out.push(World.KINDS[k].name); return out.slice(0, 4);
  }
  const house = (id, name, venue, params, items, look) => Object.assign(normalize({ name, venue, params, items, look }), { id, by: 'HoopStars', house: true });
  const HOUSE = [
    house('CASA-1', 'Muelles locos', 'street', {}, [{ k: 'spring', x: 250 }, { k: 'spring', x: 480 }, { k: 'spring', x: 710 }, { k: 'orb', x: 480, y: 170 }]),
    house('CASA-2', 'Portal al triple', 'space', { gravity: 0.65 }, [{ k: 'portal', x: 170, y: 420, x2: 790, y2: 250 }, { k: 'platform', x: 480, y: 330, w: 170, mv: { dx: 160, dy: 0, sp: 0.8 } }]),
    house('CASA-3', 'Vendaval', 'beach', { wind: 250, sway: 25 }, [{ k: 'platform', x: 300, y: 370 }, { k: 'platform', x: 660, y: 370 }]),
    house('CASA-4', 'Pinball', 'rooftop', { ring: 1.4 }, [{ k: 'bumper', x: 330, y: 215 }, { k: 'bumper', x: 480, y: 150 }, { k: 'bumper', x: 630, y: 215 }, { k: 'spring', x: 480 }]),
    house('CASA-5', 'La fábrica', 'volcano', {}, [{ k: 'belt', x: 290, w: 240, dir: 1 }, { k: 'belt', x: 670, w: 240, dir: -1 }, { k: 'laser', x: 480 }, { k: 'orb', x: 480, y: 300 }]),
    house('CASA-6', 'Aros fugitivos', 'arena', { slide: 160, sway: 35, ring: 1.15 }, [{ k: 'ice', x: 480, w: 300 }]),
    house('CASA-7', 'Entre las nubes', 'space', { gravity: 0.8 }, [{ k: 'cloud', x: 270, y: 360 }, { k: 'cloud', x: 690, y: 360 }, { k: 'cloud', x: 480, y: 280, mv: { dx: 120, dy: 0, sp: 0.7 } }, { k: 'fan', x: 480 }, { k: 'bolt', x: 480, y: 220 }], { tint: 'sunset', fall: 'bubble', floor: 'teal' }),
    house('CASA-8', 'Fiebre del oro', 'street', { ring: 1.15 }, [{ k: 'gold', x: 340, y: 170, mv: { dx: 0, dy: 50, sp: 1 } }, { k: 'gold', x: 620, y: 170, mv: { dx: 0, dy: 50, sp: 1 } }, { k: 'magnet', x: 480, y: 330 }], { floor: 'gold', fall: 'confetti' }),
    house('CASA-9', 'Mazmorra', 'volcano', {}, [{ k: 'hammer', x: 480, y: 250 }, { k: 'flame', x: 260 }, { k: 'flame', x: 700 }, { k: 'flake', x: 480, y: 410 }], { fall: 'ash', floor: 'black' }),
    house('CASA-10', 'Circuito turbo', 'rooftop', { speed: 1.25, charge: 6 }, [{ k: 'turbo', x: 300, w: 180 }, { k: 'turbo', x: 660, w: 180 }, { k: 'gate', x: 480, y: 220, w: 120 }], { tint: 'neon', floor: 'purple', fall: 'rain' }),
  ];
  const isCode = (v) => /^[A-HJ-NP-Z2-9]{6}$/.test(v || '');
  return { LOOKS, DEF, PARAMS, SWITCHES, HOUSE, normalize, rules, spec, tags, rude, cleanName, isCode };
});
