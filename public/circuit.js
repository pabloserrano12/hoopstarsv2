/* Circuitos hechos por los jugadores: limpieza, comprobaciones y generador. Solo lógica: la usan el navegador y el servidor. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./cars.js'), require('./maker.js')); else root.Circuit = factory(root.Cars, root.Maker); })(this, function (Cars, Maker) {
  'use strict';
  const THEMES = { city: 'Ciudad de neón', coast: 'Costa del Sol', alps: 'Bosque alpino', desert: 'Desierto', snow: 'Montaña nevada', volcano: 'Volcán', candy: 'País de caramelo' }, BOX = { x: 350, z0: -10, z1: 370 }, MIN = 5, MAX = 26, WIDE = [7.6, 8.6, 10.5, 12.5], RAIN = { city: 0.55, coast: 0.25, alps: 0.35, desert: 0.05, snow: 0.1, volcano: 0.15, candy: 0.2 }, BASE = { city: 0, coast: 4, alps: 6, desert: 5, snow: 6, volcano: 6, candy: 4 };
  const GROUPS = { fun: 'Para correr', bad: 'Obstáculos', deco: 'Para decorar' }, MAX_ITEMS = 30;
  const ITEMS = {
    boost: { g: 'fun', name: 'Acelerador', text: 'Al pisarlo sales disparado.' }, nitro: { g: 'fun', name: 'Bidón de nitro', text: 'Rellena casi media barra de nitro.' }, ramp: { g: 'fun', name: 'Rampa', text: 'Cuanto más rápido llegues, más lejos vuelas. Mejor en una recta.' },
    oil: { g: 'bad', name: 'Aceite', text: 'Resbalas un momento.' }, mud: { g: 'bad', name: 'Barro', text: 'Frena mucho mientras lo pisas.' }, ice: { g: 'bad', name: 'Placa de hielo', text: 'Cuesta girar hasta que sales.' }, bumps: { g: 'bad', name: 'Badenes', text: 'Ocupan toda la carretera. Si vas rápido, te frenan.' }, cones: { g: 'bad', name: 'Conos', text: 'Pierdes velocidad si te los llevas por delante.' }, tyre: { g: 'bad', name: 'Neumáticos', text: 'No se pueden atravesar.' },
    arch: { g: 'deco', name: 'Arco de luces', text: 'Cruza por encima de la carretera.' }, tunnel: { g: 'deco', name: 'Túnel', text: 'Treinta metros a cubierto.' }, stand: { g: 'deco', side: 1, name: 'Grada', text: 'Público a un lado de la carretera.' }, balloon: { g: 'deco', side: 1, name: 'Globo', text: 'Un globo aerostático gigante.' }, trophy: { g: 'deco', side: 1, name: 'Trofeo gigante', text: 'Una copa de oro enorme.' }, torch: { g: 'deco', side: 1, name: 'Antorchas', text: 'Fuego a un lado. Se ve genial de noche.' }, screen: { g: 'deco', side: 1, name: 'Pantalla', text: 'Una pantalla gigante que brilla.' },
  };
  // Aspecto: el primero de cada lista es el de siempre.
  const LOOKS = {
    time: { name: 'Hora', set: { auto: 'La del escenario', day: 'De día', sunset: 'Atardecer', night: 'De noche' } },
    sky: { name: 'Tiempo', set: { auto: 'A veces llueve', dry: 'Siempre seco', rain: 'Siempre lluvia', fog: 'Niebla' } },
    kerb: { name: 'Bordes', set: { red: 'Rojo y blanco', blue: 'Azul y blanco', green: 'Verde y blanco', yellow: 'Amarillo y negro', pink: 'Rosa y celeste', black: 'Negro y blanco', gold: 'Dorado' } },
    fence: { name: 'Vallas', set: { auto: 'Las del escenario', rail: 'De metal', led: 'Muro con neón' } },
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), num = (v, d) => (Number.isFinite(+v) ? +v : d), { hypot, round, abs, sin, cos } = Math;
  const START = [[-170, 10], [0, 10], [170, 10], [270, 70], [250, 190], [120, 220], [40, 310], [-110, 300], [-160, 200], [-270, 170], [-280, 60]];
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {}; const pts = (Array.isArray(v.pts) ? v.pts : []).slice(0, MAX).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [round(clamp(p[0], -BOX.x, BOX.x)), round(clamp(p[1], BOX.z0, BOX.z1))]);
    const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), look = {}, L = v.look && typeof v.look === 'object' ? v.look : {}; for (const k in LOOKS) look[k] = own(LOOKS[k].set, L[k]) ? L[k] : Object.keys(LOOKS[k].set)[0];
    const items = (Array.isArray(v.items) ? v.items : []).filter((q) => Array.isArray(q) && own(ITEMS, q[0]) && Number.isFinite(q[1]) && Number.isFinite(q[2])).slice(0, MAX_ITEMS).map((q) => [q[0], round(clamp(q[1], 0.03, 0.97) * 1000) / 1000, ITEMS[q[0]].side ? (q[2] < 0 ? -1 : 1) : round(clamp(q[2], -1, 1) * 100) / 100]);
    return { look, items, name: Maker.cleanName(v.name) || 'Mi circuito', theme: Object.prototype.hasOwnProperty.call(THEMES, v.theme) ? v.theme : 'city', wide: clamp(round(num(v.wide, 1)), 0, 3), hills: clamp(round(num(v.hills, 0)), 0, 3), pts: pts.length >= MIN ? pts : START.map((p) => p.slice()) };
  }
  // Lo que entiende cars.js. La altura sale sola de la posición: colinas suaves que siempre casan al cerrar la vuelta.
  function def(c) {
    const h = [0, 5, 11, 17][c.hills], y = (x, z) => BASE[c.theme] + h * (1 + 0.6 * sin(x / 118 + 0.6) + 0.4 * cos(z / 92));
    return { name: c.name, text: 'Circuito de un jugador', rain: { auto: RAIN[c.theme], rain: 1 }[c.look.sky] || 0, items: c.items, time: c.look.time, fog: c.look.sky === 'fog' ? 1 : 0, kerb: c.look.kerb, fence: c.look.fence, theme: c.theme, pts: c.pts.map(([x, z]) => [x, z, h ? y(x, z) : BASE[c.theme], WIDE[c.wide]]) };
  }
  // Problemas del trazado: { bad: [índices de muestra], why }. Vacío si se puede correr.
  function check(c) {
    const T = Cars.build('check', def(c)), S = T.S, n = T.n, bad = new Set(), room = WIDE[c.wide] * 2 + 9, out = []; let tight = false, near = false;
    if (T.len < 500) out.push('Es muy corto: aleja los puntos.'); if (T.len > 3600) out.push('Es muy largo: acerca los puntos.');
    for (let i = 0; i < n; i++) if (abs(S[i].k) > 1 / (WIDE[c.wide] + 5)) { bad.add(i); tight = true; }
    for (let i = 0; i < n; i += 3) for (let j = i + 3; j < n; j += 3) { const along = Math.min(j - i, n - j + i) * T.step; if (along > room * 1.9 && hypot(S[i].x - S[j].x, S[i].z - S[j].z) < room) { bad.add(i); bad.add(j); near = true; } }
    if (tight) out.push('Hay una curva demasiado cerrada.'); if (near) out.push('Dos tramos se cruzan o van muy pegados.');
    // Entre neumáticos tiene que caber un coche.
    const W = T.gear.filter((q) => q.k === 'tyre'); for (const q of W) { const l = W.filter((o) => abs(Cars.ahead(T, o.s, q.s)) < 7).map((o) => o.d).sort((a, b) => a - b), w = S[q.i].w; let gap = 0, last = -w; for (const d of l) { gap = Math.max(gap, d - q.hw - last); last = d + q.hw; } if (Math.max(gap, w - last) < 4.2) { bad.add(q.i); if (!out.length) out.push('Los neumáticos no dejan pasar.'); } }
    return { ok: !out.length, why: out[0] || '', bad: [...bad], T };
  }
  const extras = (rnd) => { const l = Object.keys(ITEMS), out = [], n = 6 + Math.floor(rnd() * 8); for (let i = 0; i < n; i++) out.push([l[Math.floor(rnd() * l.length)], 0.05 + (i + rnd() * 0.6) / n * 0.9, rnd() * 2 - 1]); return out; };
  // Un circuito al azar que siempre se puede correr.
  function random(rnd) {
    rnd = rnd || Math.random; const ids = Object.keys(THEMES);
    for (let k = 0; k < 60; k++) {
      const n = 8 + Math.floor(rnd() * 5), a0 = rnd() * 6.28, pts = []; for (let i = 0; i < n; i++) { const a = a0 + (i + (rnd() - 0.5) * 0.5) / n * 6.283, r = 0.5 + rnd() * 0.5; pts.push([cos(a) * r * 340, 180 + sin(a) * r * 182]); }
      const c = normalize({ name: 'Mi circuito', theme: ids[Math.floor(rnd() * ids.length)], wide: Math.floor(rnd() * 4), hills: Math.floor(rnd() * 4), pts, items: extras(rnd), look: Object.fromEntries(Object.entries(LOOKS).map(([k, d]) => { const l = Object.keys(d.set); return [k, l[rnd() < 0.5 ? 0 : Math.floor(rnd() * l.length)]]; })) }); if (check(c).ok) return c;
    }
    return normalize({});
  }
  // Registra el circuito para poder correr en él. Devuelve su nombre interno.
  const use = (c, id) => Cars.custom(id, def(normalize(c)));
  return { ITEMS, GROUPS, LOOKS, MAX_ITEMS, THEMES, BOX, MIN, MAX, WIDE, normalize, def, check, random, use, isCode: Maker.isCode };
});
