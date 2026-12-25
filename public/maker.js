/* Pistas creadas: qué se puede cambiar, cómo se limpian y las pistas de la casa. Solo lógica. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'), require('./world.js'));
  else root.Maker = factory(root.Sim, root.World);
})(this, function (Sim, World) {
  const DEF = { gravity: 1, ring: 1, sway: 0, slide: 0, wind: 0, ice: 0, dark: 0 };
  // Controles del editor. Los límites valen también en el servidor.
  const PARAMS = [
    { id: 'gravity', name: 'Gravedad', min: 0.45, max: 1.4, step: 0.05, show: (v) => (v < 0.7 ? 'Luna' : v < 0.95 ? 'Ligera' : v <= 1.05 ? 'Normal' : 'Pesada') },
    { id: 'ring', name: 'Tamaño del aro', min: 0.7, max: 1.8, step: 0.05, show: (v) => (v < 0.9 ? 'Pequeño' : v <= 1.1 ? 'Normal' : v < 1.45 ? 'Grande' : 'Gigante') },
    { id: 'sway', name: 'Aros que suben y bajan', min: 0, max: 70, step: 5, show: (v) => (v ? (v < 35 ? 'Un poco' : 'Mucho') : 'No') },
    { id: 'slide', name: 'Aros que se acercan', min: 0, max: 200, step: 10, show: (v) => (v ? (v < 100 ? 'Un poco' : 'Mucho') : 'No') },
    { id: 'wind', name: 'Viento', min: -350, max: 350, step: 50, show: (v) => (v ? (v < 0 ? '← ' : '') + (Math.abs(v) < 200 ? 'Brisa' : 'Vendaval') + (v > 0 ? ' →' : '') : 'No') },
  ];
  const SWITCHES = [{ id: 'ice', name: 'Todo el suelo es hielo' }, { id: 'dark', name: 'A oscuras' }];
  const BAD = /(put[ao]s?\b|mierda|cabr[oó]n|gilip|joder|co[nñ]o|poll[ao]s?\b|follar|zorra|maric|subnormal|retrasad|nazi|hitler|fuck|shit|bitch|nigg|cunt|dick\b|porn|sexo?\b|viola(r|dor)|suicid)/i;
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's');
  const rude = (s) => BAD.test(s) || BAD.test(plain(String(s)));
  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {}; const p = v.params && typeof v.params === 'object' ? v.params : {}, params = {};
    for (const d of PARAMS) { const n = Number(p[d.id]); params[d.id] = Number.isFinite(n) && p[d.id] != null ? Math.round(Math.max(d.min, Math.min(d.max, n)) * 100) / 100 : DEF[d.id]; }
    for (const d of SWITCHES) params[d.id] = p[d.id] ? 1 : 0;
    return { name: cleanName(v.name) || 'Mi pista', venue: Object.prototype.hasOwnProperty.call(Sim.VENUES, v.venue) ? v.venue : 'arena', params, items: World.cleanItems(v.items) };
  }
  // Reglas para sim.createGame a partir de una pista ya limpia.
  function rules(c) {
    const p = c.params, r = {}; if (p.gravity !== 1) { r.gravity = p.gravity; r.jump = Math.min(1.12, 0.55 + 0.47 * p.gravity); }
    if (p.ring !== 1) r.ring = p.ring; if (p.sway) r.sway = p.sway; if (p.slide) r.slide = p.slide; if (p.wind) r.wind = p.wind; if (p.ice) r.grip = 0.16; if (p.dark) r.dark = 1;
    return r;
  }
  const spec = (c) => { const r = rules(c); return { rules: r, world: { items: c.items, rules: r }, venue: c.venue }; };
  // Resumen con palabras de lo que tiene la pista.
  function tags(c) {
    const p = c.params, out = [], kinds = new Set(c.items.map((i) => i.k)); if (p.gravity < 0.95) out.push('Poca gravedad'); if (p.gravity > 1.05) out.push('Mucha gravedad'); if (p.sway || p.slide) out.push('Aros móviles'); if (p.wind) out.push('Viento'); if (p.ice) out.push('Hielo'); if (p.dark) out.push('A oscuras');
    for (const k of kinds) out.push(World.KINDS[k].name); return out.slice(0, 4);
  }
  const house = (id, name, venue, params, items) => Object.assign(normalize({ name, venue, params, items }), { id, by: 'HoopStars', house: true });
  const HOUSE = [
    house('CASA-1', 'Muelles locos', 'street', {}, [{ k: 'spring', x: 250 }, { k: 'spring', x: 480 }, { k: 'spring', x: 710 }, { k: 'orb', x: 480, y: 170 }]),
    house('CASA-2', 'Portal al triple', 'space', { gravity: 0.65 }, [{ k: 'portal', x: 170, y: 420, x2: 790, y2: 250 }, { k: 'platform', x: 480, y: 330, w: 170, mv: { dx: 160, dy: 0, sp: 0.8 } }]),
    house('CASA-3', 'Vendaval', 'beach', { wind: 250, sway: 25 }, [{ k: 'platform', x: 300, y: 370 }, { k: 'platform', x: 660, y: 370 }]),
    house('CASA-4', 'Pinball', 'rooftop', { ring: 1.4 }, [{ k: 'bumper', x: 330, y: 215 }, { k: 'bumper', x: 480, y: 150 }, { k: 'bumper', x: 630, y: 215 }, { k: 'spring', x: 480 }]),
    house('CASA-5', 'La fábrica', 'volcano', {}, [{ k: 'belt', x: 290, w: 240, dir: 1 }, { k: 'belt', x: 670, w: 240, dir: -1 }, { k: 'laser', x: 480 }, { k: 'orb', x: 480, y: 300 }]),
    house('CASA-6', 'Aros fugitivos', 'arena', { slide: 160, sway: 35, ring: 1.15 }, [{ k: 'ice', x: 480, w: 300 }]),
  ];
  const isCode = (v) => /^[A-HJ-NP-Z2-9]{6}$/.test(v || '');
  return { DEF, PARAMS, SWITCHES, HOUSE, normalize, rules, spec, tags, rude, cleanName, isCode };
});
