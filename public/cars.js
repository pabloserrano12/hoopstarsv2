/* Carreras de coches: circuitos, física, bots y reglas. Solo lógica (sin DOM): la usan el navegador y el servidor.
   Todos los coches corren igual; lo que se compra en la tienda solo cambia el aspecto. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Cars = factory(); })(this, function () {
  'use strict';
  const DT = 1 / 60, STEP = 2, MAX = 32, SHOULDER = 3.4, { sin, cos, sqrt, abs, min, max, floor, ceil, exp, hypot, atan2, PI } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrapA = (a) => a - floor((a + PI) / (2 * PI)) * 2 * PI;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ------------------------------------------------------------------ circuitos: puntos [x, z, altura, medio ancho]
  const MAPS = {
    city: { name: 'Ciudad de neón', text: 'De noche, entre rascacielos', rain: 0.55, pts: [[-150, 0, 0, 9], [-40, 0, 0, 9], [80, 0, 0, 9], [190, 6, 0, 8.5], [262, 46, 0, 8], [276, 122, 1.5, 8], [226, 172, 3.5, 8], [146, 176, 5, 8], [96, 222, 5, 8], [112, 300, 3.5, 8], [68, 356, 1.5, 8], [-14, 352, 0, 8], [-62, 296, 0, 8], [-58, 206, 0, 8], [-112, 146, 0, 8], [-196, 166, 0, 8], [-268, 132, 0, 8.5], [-276, 54, 0, 8.5], [-226, 8, 0, 9]] },
    coast: { name: 'Costa del Sol', text: 'Atardecer junto al mar', rain: 0.25, pts: [[-190, -40, 4, 9], [-80, -30, 4, 9], [30, -42, 4, 9], [140, -20, 5, 8.5], [226, 34, 8, 8.5], [300, 24, 11, 8], [356, 74, 13, 8], [330, 150, 13, 8], [246, 170, 11, 8], [186, 124, 9, 8], [116, 118, 8, 8], [84, 180, 9, 8], [20, 236, 11, 8], [-70, 226, 10, 8], [-112, 156, 7, 8], [-186, 142, 5, 8], [-262, 190, 4, 8], [-346, 160, 3, 8.5], [-356, 66, 3, 9], [-288, -20, 4, 9]] },
    alps: { name: 'Bosque alpino', text: 'Niebla, pinos y curvas', rain: 0.35, pts: [[-120, 0, 6, 8.5], [0, 8, 6, 8.5], [110, -6, 7, 8.5], [196, 22, 10, 8], [214, 100, 14, 7.6], [148, 140, 17, 7.6], [66, 112, 19, 7.6], [10, 158, 21, 7.6], [52, 232, 22, 7.6], [140, 246, 21, 7.6], [206, 300, 18, 7.6], [170, 376, 15, 7.6], [70, 384, 13, 7.6], [-28, 330, 12, 7.6], [-110, 352, 12, 7.6], [-198, 312, 11, 7.6], [-206, 226, 9, 7.6], [-138, 176, 8, 7.6], [-152, 106, 7, 7.6], [-226, 66, 6, 8], [-206, 6, 6, 8.5]] },
  };
  const MAP_IDS = Object.keys(MAPS), made = {};
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  // Los circuitos de los jugadores se registran aparte: no salen en MAP_IDS y solo se guardan los últimos.
  const guests = [];
  function custom(id, def) { if (MAP_IDS.includes(id) || !/^[A-Z0-9]{4,12}$/.test(id)) return MAP_IDS.includes(id) ? id : 'city'; if (!guests.includes(id)) guests.push(id); MAPS[id] = def; delete made[id]; while (guests.length > 40) { const old = guests.shift(); delete MAPS[old]; delete made[old]; } return id; }
  function track(id) { return made[id] || (made[id] = build(id, MAPS[id] || MAPS.city)); }
  // Objetos de los circuitos creados: medio ancho y medio largo en metros. Los que no están aquí solo adornan.
  const GEAR = { boost: [2.2, 3.4], nitro: [1.6, 1.6], ramp: [2.6, 3], oil: [1.9, 1.9], mud: [2.6, 5], ice: [3, 8], bumps: [50, 3.4], cones: [1.8, 0.7], tyre: [1.25, 1.25] }, RAMP = 1.15, AVOID = { oil: 1, mud: 1, cones: 1, tyre: 1 }, SEEK = { boost: 1, nitro: 1 };
  function build(id, def) {
    const P = def.pts, m = P.length, fine = [];
    for (let i = 0; i < m; i++) for (let k = 0; k < 60; k++) { const t = k / 60, q = [0, 1, 2, 3].map((j) => cr(P[(i + m - 1) % m][j], P[i][j], P[(i + 1) % m][j], P[(i + 2) % m][j], t)); fine.push(q); }
    const acc = [0]; for (let i = 0; i < fine.length; i++) { const a = fine[i], b = fine[(i + 1) % fine.length]; acc.push(acc[i] + hypot(b[0] - a[0], b[1] - a[1])); }
    const total = acc[fine.length], n = Math.round(total / STEP), step = total / n, S = [];
    for (let i = 0, j = 0; i < n; i++) { const at = i * step; while (acc[j + 1] < at) j++; const a = fine[j], b = fine[(j + 1) % fine.length], t = (at - acc[j]) / (acc[j + 1] - acc[j]); S.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, w: a[3] + (b[3] - a[3]) * t }); }
    for (let i = 0; i < n; i++) { const a = S[(i + n - 1) % n], b = S[(i + 1) % n], s = S[i], l = hypot(b.x - a.x, b.z - a.z); s.tx = (b.x - a.x) / l; s.tz = (b.z - a.z) / l; s.h = atan2(s.tx, s.tz); s.g = (b.y - a.y) / (2 * step); }
    for (let i = 0; i < n; i++) { let k = 0; for (let j = -2; j < 2; j++) k += wrapA(S[(i + j + 1 + n) % n].h - S[(i + j + n) % n].h); S[i].k = k / (4 * step); }
    // Trazada buena: una goma elástica dentro de la pista. De ella salen también las velocidades de los bots.
    const o = new Float64Array(n), gap = 4; const px = (i) => S[i].x - S[i].tz * o[i], pz = (i) => S[i].z + S[i].tx * o[i];
    for (let it = 0; it < 420; it++) for (let i = 0; i < n; i++) { const a = (i + n - gap) % n, b = (i + gap) % n, mx = (px(a) + px(b)) / 2, mz = (pz(a) + pz(b)) / 2, s = S[i]; o[i] += (clamp((mx - s.x) * -s.tz + (mz - s.z) * s.tx, -(s.w - 2.3), s.w - 2.3) - o[i]) * 0.6; }
    const lk = new Float64Array(n), hd = (i) => atan2(px((i + 3) % n) - px(i), pz((i + 3) % n) - pz(i));
    for (let i = 0; i < n; i++) lk[i] = abs(wrapA(hd(i) - hd((i + n - 3) % n))) / (3 * step);
    for (let i = 0; i < n; i++) { S[i].o = o[i]; S[i].lk = max(lk[i], lk[(i + 1) % n], lk[(i + n - 1) % n]); }
    const T = { id, name: def.name, n, step, len: total, S, items: [] };
    for (const [k, u, d] of def.items || []) { const g = GEAR[k], s = u * total, p = at(T, s), w = g ? max(0, p.w - g[0]) : p.w, D = d * w; T.items.push({ k, s, d: D, hw: g ? g[0] : 0, hl: g ? g[1] : 0, x: p.x - p.tz * D, z: p.z + p.tx * D, i: p.i, g: d < 0 ? -1 : 1 }); }
    T.gear = T.items.filter((q) => GEAR[q.k] && q.k !== 'ramp'); T.ramps = T.items.filter((q) => q.k === 'ramp'); return T;
  }

  // Dónde está un punto respecto a la pista, buscando cerca del último sitio conocido.
  function locate(T, x, z, near, span) {
    const { S, n } = T; let best = 1e18, bi = 0, a = 0, b = n; if (near != null) { a = near - (span || 10); b = near + (span || 10) + 1; }
    for (let j = a; j < b; j++) { const i = ((j % n) + n) % n, s = S[i], d = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z); if (d < best) { best = d; bi = i; } }
    const s = S[bi], dx = x - s.x, dz = z - s.z, f = clamp((dx * s.tx + dz * s.tz) / T.step, -1, 1); return { i: bi, s: (bi + f) * T.step, d: dx * -s.tz + dz * s.tx, y: s.y + s.g * f * T.step };
  }
  const at = (T, s) => { const u = ((s / T.step) % T.n + T.n) % T.n, i = floor(u), f = u - i, a = T.S[i], b = T.S[(i + 1) % T.n], m = (k) => a[k] + (b[k] - a[k]) * f; return { i, x: m('x'), z: m('z'), y: m('y'), w: m('w'), tx: m('tx'), tz: m('tz'), h: atan2(m('tx'), m('tz')) }; };

  // ------------------------------------------------------------------ coche
  const PLAIN = {}, mod = (c) => c.mod || PLAIN; // modo de hoy: { nitro, grip, speed, bump, drift }
  const VMAX = 58, VNITRO = 74, GRIP = 31, HALF = 1.0, LONG = 2.25;
  function newCar(T, slot) { // parrilla de dos en dos, detrás de la meta
    const s = -9 - slot * 5.2, p = at(T, s), d = (slot % 2 ? 1 : -1) * p.w * 0.42;
    return { x: p.x - p.tz * d, z: p.z + p.tx * d, y: p.y, h: p.h, vx: 0, vz: 0, st: 0, i: p.i, d, prog: s, lap: 0, nitro: 0.35, boost: 0, drift: 0, slip: 0, stuck: 0, ghost: 0, wrong: 0, off: 0, hit: 0, hop: 0, vh: 0, zip: 0, slick: 0, pin: -1, pad: '', t: 0, fin: 0, best: 0, lapAt: 0, inp: { st: 0, gas: 0, brake: 0, drift: 0, nitro: 0 } };
  }
  const speed = (c) => c.vx * sin(c.h) + c.vz * cos(c.h);
  function respawn(T, c) { const p = at(T, c.prog); c.x = p.x; c.z = p.z; c.y = p.y; c.h = p.h; c.i = p.i; c.d = 0; c.vx = sin(p.h) * 12; c.vz = cos(p.h) * 12; c.stuck = c.wrong = 0; c.ghost = 2.5; c.st = 0; }
  const ahead = (T, a, b) => { const d = a - b; return d - Math.round(d / T.len) * T.len; };
  // Altura del coche: sube por la rampa, vuela y cae. También sirve para los coches de los demás en línea.
  function rise(T, c, dt, f) {
    let on = 0; for (const q of T.ramps) { const ds = ahead(T, c.prog, q.s), h = RAMP * (ds + q.hl) / (2 * q.hl); if (f > 2 && abs(ds) <= q.hl && abs(c.d - q.d) < q.hw && (c.hop || 0) < h + 0.5) { c.hop = h; c.vh = 0; c.ramp = on = 1; } }
    if (!on) { if (c.ramp) { c.ramp = 0; c.vh = clamp(f * 0.15, 0, 7); c.pad = 'jump'; } if (c.hop > 0 || c.vh > 0) { c.vh -= 20 * dt; c.hop += c.vh * dt; if (c.hop <= 0) { c.hop = c.vh = 0; c.pad = 'land'; } } }
    c.y += c.hop || 0;
  }
  // Lo que pisa: devuelve cuánto le frena.
  function tread(T, c, dt, f) {
    c.zip = max(0, (c.zip || 0) - dt); c.slick = max(0, (c.slick || 0) - dt); if (!T.gear.length) return 1; let slow = 1, pin = -1;
    for (let i = 0; i < T.gear.length; i++) {
      const q = T.gear[i], ds = ahead(T, c.prog, q.s); if (abs(ds) > q.hl + 2.6 || abs(c.d - q.d) > q.hw + 2.6) continue;
      if (q.k === 'tyre') { if (c.hop > 1 || c.ghost > 0) continue; for (const e of [1, -1]) { const dx = c.x + sin(c.h) * e * 1.2 - q.x, dz = c.z + cos(c.h) * e * 1.2 - q.z, d = hypot(dx, dz) || 0.01, over = 2.25 - d; if (over <= 0) continue; const nx = dx / d, nz = dz / d, vn = -(c.vx * nx + c.vz * nz); c.x += nx * over; c.z += nz * over; if (vn > 0) { c.vx += nx * vn * 1.4; c.vz += nz * vn * 1.4; if (vn > 4) { c.hit = 1; c.bang = min(1, vn / 22); } } } continue; }
      if (c.hop > 0.2 || abs(ds) > q.hl + 1 || abs(c.d - q.d) > q.hw + 0.5) continue; const fresh = c.pin !== i; pin = i;
      if (q.k === 'boost') c.zip = 0.7; else if (q.k === 'nitro') { if (fresh) c.nitro = min(1, c.nitro + 0.45); } else if (q.k === 'oil') c.slick = 0.75; else if (q.k === 'ice') c.slick = 0.2; else if (q.k === 'mud') slow = 0.5; else if (q.k === 'bumps') { if (f > 30) slow = 0.55; } else if (q.k === 'cones' && fresh) { c.vx *= 0.8; c.vz *= 0.8; }
      if (fresh && (q.k !== 'bumps' || f > 30)) c.pad = q.k;
    }
    c.pin = pin; return slow;
  }
  function drive(T, c, dt, wet) {
    const I = c.inp, M = mod(c), slow = tread(T, c, dt, speed(c)), air = c.hop > 0.2 && !c.ramp ? 1 : 0, f0 = speed(c), on = air || abs(c.d) <= T.S[c.i].w + 0.6; c.off = on ? 0 : 1;
    c.st += (clamp(I.st, -1, 1) - c.st) * min(1, dt * (abs(I.st) < 0.05 ? 11 : 7));
    c.boost = I.nitro && c.nitro > 0.01 && I.gas ? 1 : 0; c.nitro = clamp(c.nitro + (c.boost ? -0.36 : (M.drift ? 0 : 0.028) + (c.slip ? 0.13 : 0)) * dt, 0, 1); if (M.nitro) c.nitro = 1;
    const top = (c.zip ? VNITRO : (c.boost ? VNITRO : VMAX) * (c.pow || 1)) * (M.speed || 1) * (on ? 1 : 0.5) * slow, hold = air ? 0.25 : c.slick ? 0.4 : 1, sl = I.drift && f0 > 13 ? 1 : 0; c.drift += (sl - c.drift) * min(1, dt * 9);
    const grip = GRIP * (wet ? 0.86 : 1) * (on ? 1 : 0.75) * (c.hold || 1) * (M.grip || 1) * hold;
    c.h = wrapA(c.h - c.st * min(abs(f0) / 7.5, grip / max(abs(f0), 6)) * (1 + 0.42 * c.drift) * (f0 < -0.5 ? -1 : 1) * dt);
    let fx = sin(c.h), fz = cos(c.h), f = c.vx * fx + c.vz * fz, r = c.vx * -fz + c.vz * fx; const r0 = r;
    r *= exp(-dt * (9.5 - 7.1 * c.drift) * (wet ? 0.72 : 1) * hold); f += (abs(r0) - abs(r)) * (0.62 - 0.2 * c.drift) * (f > 0 ? 1 : 0);
    if (c.drift > 0.5 && abs(r) > 3.5 && on) c.nitro = min(1, c.nitro + dt * (M.drift ? 0.75 : 0.2));
    if (c.zip && f < top) f = min(top, f + 45 * dt);
    if (air) ; else if (I.gas) f += (c.boost ? 30 : 17) * (M.speed || 1) * I.gas * (f < top ? 1 - Math.pow(max(0, f) / top, 2.2) : 0) * dt;
    if (air) ; else if (I.brake) f = f > 0.6 ? max(0, f - 34 * dt) : max(-9, f - 9 * dt); else if (!I.gas) f -= f * 0.35 * dt;
    if (f > top) f -= (f - top) * min(1, dt * (on && slow === 1 ? 1.4 : 3)); f -= f * 0.02 * dt; if (c.drift > 0.5) f -= f * 0.11 * dt;
    c.vx = fx * f - fz * r; c.vz = fz * f + fx * r; c.x += c.vx * dt; c.z += c.vz * dt; c.lat = r;
    settle(T, c, dt); rise(T, c, dt, f); c.hit = max(0, c.hit - dt * 3); c.ghost = max(0, c.ghost - dt);
    // Atascado o en dirección contraria: vuelve solo a la pista.
    c.stuck = I.gas && abs(speed(c)) < 3 ? c.stuck + dt : 0; const way = c.vx * T.S[c.i].tx + c.vz * T.S[c.i].tz; c.wrong = way < -4 ? c.wrong + dt : 0; if (c.stuck > 2.2 || c.wrong > 4) respawn(T, c);
  }
  // Recalcula el sitio en la pista, choca con la valla y cuenta el avance.
  function settle(T, c) {
    let p = locate(T, c.x, c.z, c.i); const s = T.S[p.i], lim = s.w + SHOULDER - HALF;
    if (abs(p.d) > lim) { const g = p.d > 0 ? 1 : -1, nx = -s.tz * g, nz = s.tx * g, over = abs(p.d) - lim, vn = c.vx * nx + c.vz * nz; c.x -= nx * over; c.z -= nz * over; if (vn > 0) { c.vx -= nx * vn * 1.25; c.vz -= nz * vn * 1.25; const k = 1 - min(0.35, vn * 0.018); c.vx *= k; c.vz *= k; if (vn > 5) { c.hit = 1; c.bang = min(1, vn / 22); } const al = wrapA((c.vx * s.tx + c.vz * s.tz >= 0 ? s.h : s.h + PI) - c.h); if (abs(al) < 1.2) c.h = wrapA(c.h + al * 0.12); } p = locate(T, c.x, c.z, p.i); }
    let ds = p.s - c.prog % T.len; ds -= Math.round(ds / T.len) * T.len; c.prog += ds; c.i = p.i; c.d = p.d; c.y = p.y;
  }
  // Choque entre dos coches (dos círculos por coche). `both` = se mueven los dos.
  function bump(a, b, both) {
    if (a.ghost > 0 || b.ghost > 0) return 0; const dx0 = b.x - a.x, dz0 = b.z - a.z; if (dx0 * dx0 + dz0 * dz0 > 30) return 0; let hit = 0;
    for (const i of [1, -1]) for (const j of [1, -1]) {
      const ax = a.x + sin(a.h) * i * 1.2, az = a.z + cos(a.h) * i * 1.2, bx = b.x + sin(b.h) * j * 1.2, bz = b.z + cos(b.h) * j * 1.2, dx = bx - ax, dz = bz - az, d = hypot(dx, dz) || 0.01, over = 2.15 - d; if (over <= 0) continue;
      const nx = dx / d, nz = dz / d, k = both ? 0.5 : 1; a.x -= nx * over * k; a.z -= nz * over * k; if (both) { b.x += nx * over * 0.5; b.z += nz * over * 0.5; }
      const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn > 0) { const q = vn * (both ? 0.55 : 0.6) * (mod(a).bump || 1); a.vx -= nx * q; a.vz -= nz * q; if (both) { b.vx += nx * q; b.vz += nz * q; } hit = max(hit, vn); }
    }
    return hit;
  }

  // ------------------------------------------------------------------ bots
  const SKILL = [0, 0.78, 0.87, 0.94, 0.99];
  const newBot = (level, rnd) => ({ k: (SKILL[level] || SKILL[2]) * (0.97 + rnd() * 0.06), side: (rnd() - 0.5) * 2.4, wob: rnd() * 9, nit: 0.45 + rnd() * 0.5, brave: 0.9 + rnd() * 0.2 });
  function think(T, c, b, cars, dt, wet, lead) {
    const v = max(0, speed(c)), S = T.S, n = T.n, I = c.inp, look = floor((6 + v * 0.34) / T.step), g = S[(c.i + look) % n]; b.wob += dt;
    let goal = g.o * 0.92 + b.side + sin(b.wob * 0.7) * 0.4;
    for (const o of cars) { if (o === c) continue; let ds = o.prog - c.prog; ds -= Math.round(ds / T.len) * T.len; if (ds > 0 && ds < 6 + v * 0.35 && abs(o.d - c.d) < 2.6 && speed(o) < v + 2) goal = o.d + (o.d > 0 ? -3.2 : 3.2); else if (abs(ds) < 5 && abs(o.d - c.d) < 3.4) goal += o.d > c.d ? -1.2 : 1.2; }
    goal = clamp(goal, -(g.w - 1.7), g.w - 1.7);
    if (T.gear.length) { // esquiva lo que estorba y busca lo que ayuda
      const bad = []; for (const q of T.gear) { const ds = ahead(T, q.s, c.prog); if (ds < -q.hl - 2 || ds > 10 + v * 0.95) continue; if (AVOID[q.k]) bad.push(q); else if (SEEK[q.k] && abs(q.d - goal) < 4 && lead !== undefined) goal = q.d; }
      if (bad.length) { const lim = g.w - 1.3, ok = (x) => abs(x) <= lim && bad.every((q) => abs(x - q.d) >= q.hw + 1.45), l = [goal]; for (const q of bad) l.push(q.d - q.hw - 1.5, q.d + q.hw + 1.5); const free = l.filter(ok).sort((a, z) => abs(a - goal) - abs(z - goal)); if (free.length) goal = free[0]; }
    }
    const tx = g.x - g.tz * goal, tz = g.z + g.tx * goal, err = wrapA(c.h - atan2(tx - c.x, tz - c.z)); I.st = clamp(err * 3.4, -1, 1);
    // Velocidad que permiten las curvas de delante, frenando a tiempo. Si va muy por delante del jugador, afloja un poco.
    const gap = lead == null ? 0 : clamp((lead - c.prog) / 120, -1, 1), A = GRIP * (mod(c).grip || 1) * (wet ? 0.86 : 1) * 0.93 * b.k * b.k; let lim = 99;
    for (let j = 1; j < 70; j++) { const q = S[(c.i + j) % n], vc = sqrt(A / max(q.lk, 0.0015)); lim = min(lim, sqrt(vc * vc + 2 * 25 * b.brave * j * T.step)); }
    if (mod(c).drift) c.nitro = min(1, c.nitro + dt * 0.06); c.pow = min(1.05, (0.86 + 0.14 * b.k) * (1 + gap * 0.05)); I.gas = v < lim ? 1 : 0; I.brake = v > lim + 2.5 ? 1 : 0; I.drift = 0; I.nitro = I.gas && lim > (mod(c).nitro ? 50 : 70) && (c.boost ? c.nitro > 0.05 : c.nitro > b.nit) && c.t > 3 ? 1 : 0;
  }

  // ------------------------------------------------------------------ carrera completa (contra bots, en el navegador)
  const COUNT = 3.6;
  // ---- eliminación: cada vez que se completa una vuelta caen los últimos, hasta que queda uno. Devuelve cuántos caen en cada vuelta.
  function knock(n) { n = max(2, n | 0); const laps = clamp(n - 1, 2, 5); if (n === 2) return [0, 1]; const out = Array(laps).fill(1), rest = n - 2; for (let i = 0; i < laps - 1; i++) out[i] = floor(rest / (laps - 1)) + (i < rest % (laps - 1) ? 1 : 0); return out; }
  // Qué toca ahora: en qué vuelta se elimina, cuántos caen y cuántos siguen.
  function koNext(g) { if (!g.ko) return null; const on = g.cars.filter((c) => !c.gone).length; let left = g.n0; for (let k = 0; k < g.ko.length; k++) { left -= g.ko[k]; if (left < on) return { lap: k + 1, falls: on - left, left, on }; } return null; }
  function judge(g) { // devuelve a quién se acaba de eliminar
    const k = koNext(g); if (!k) return []; const on = g.cars.map((c, i) => i).filter((i) => !g.cars[i].gone); if (on.filter((i) => g.cars[i].lap >= k.lap).length < k.left) return [];
    const out = on.sort((a, b) => (g.cars[a].fin || 1e9) - (g.cars[b].fin || 1e9) || g.cars[b].prog - g.cars[a].prog).slice(k.left).reverse(); for (const i of out) { const c = g.cars[i]; c.gone = 1; c.fin = 0; c.out = g.outs = (g.outs || 0) + 1; } return out;
  }
  function create(o) {
    const T = track(o.map), rnd = rng(o.seed || 1), n = clamp(o.cars | 0, 1, MAX), ko = o.ko && n > 1 ? knock(n) : null, g = { T, map: T.id, ko, n0: n, laps: ko ? ko.length : o.laps || 3, wet: !!o.rain, cars: [], bots: [], t: 0, phase: 'count', pt: (o.intro || 0) + COUNT, free: !!o.free, ev: [], over: 0, you: o.you || 0, mod: o.mod || null };
    for (let i = 0; i < n; i++) { g.cars.push(Object.assign(newCar(T, o.grid ? o.grid[i] : i), { mod: o.mod || null })); g.bots.push(o.level && o.level[i] ? newBot(o.level[i], rnd) : null); } return g;
  }
  const lapOf = (g, c) => clamp(floor(c.prog / g.T.len) + 1, 1, g.free ? 999 : g.laps);
  const order = (g) => g.cars.map((c, i) => i).sort((a, b) => { const A = g.cars[a], B = g.cars[b]; if (A.fin && B.fin) return A.fin - B.fin; if (A.fin || B.fin) return A.fin ? -1 : 1; if (A.out || B.out) return !A.out ? (A.gone ? 1 : -1) : !B.out ? (B.gone ? -1 : 1) : B.out - A.out; return (A.gone ? 1 : 0) - (B.gone ? 1 : 0) || B.prog - A.prog; });
  function slips(g) { for (const c of g.cars) { c.slip = 0; if (c.gone) continue; const v = speed(c); if (v > 25) for (const o of g.cars) { const ds = o.prog - c.prog; if (o !== c && !o.gone && ds > 4 && ds < 26 && abs(o.d - c.d) < 1.9) { c.slip = 1; break; } } } }
  function passLine(g, c, dt) { // cruza la meta: vuelta o final
    const L = g.T.len, k = floor(c.prog / L); if (k <= c.lap - 0 || c.prog < 0) { if (c.lap === 0 && c.prog >= 0 && !c.go) { c.go = 1; c.lapAt = g.t; } return null; }
    const v = max(5, abs(speed(c))), when = g.t - min(dt * 2, (c.prog - k * L) / v), time = when - c.lapAt, first = !c.best || time < c.best; c.lap = k; c.lapAt = when; c.last = time; if (first) c.best = time; if (!g.free && k >= g.laps) c.fin = when; return { time, first };
  }
  function step(g, dt) {
    if (g.phase === 'count') { g.pt -= dt; if (g.pt <= 0) { g.phase = 'go'; g.ev.push({ e: 'go' }); } return; }
    g.t += dt; const me = g.cars[g.you], cars = g.cars; slips(g);
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]; if (c.gone) continue; c.t = g.t; if (g.bots[i]) think(g.T, c, g.bots[i], cars, dt, g.wet, i !== g.you && me ? me.prog : null);
      if (c.fin && !g.bots[i]) { c.inp.gas = 0; c.inp.nitro = 0; } if (c.fin && g.bots[i]) { c.inp.nitro = 0; c.pow = 0.7; } drive(g.T, c, dt, g.wet); if (c.bang) { g.ev.push({ e: 'hit', i, v: c.bang }); c.bang = 0; } if (c.pad) { g.ev.push({ e: 'pad', i, k: c.pad }); c.pad = ''; }
    }
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { if (cars[i].gone || cars[j].gone) continue; const v = bump(cars[i], cars[j], true); if (v > 4) g.ev.push({ e: 'hit', i, j, v: min(1, v / 20) }); }
    for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (c.gone) continue; const was = c.fin, L = passLine(g, c, dt); if (L) g.ev.push({ e: c.fin && !was ? 'fin' : 'lap', i, time: L.time, best: L.first, lap: c.lap }); }
    if (g.ko) { const l = judge(g); if (l.length) g.ev.push({ e: 'out', l }); }
  }
  // Cuando el jugador termina, el resto acaba su carrera sin que haya que mirarla.
  function finish(g) { for (let k = 0; k < 60 * 60 && g.cars.some((c) => !c.fin && !c.gone); k++) { g.ev = []; step(g, DT); } g.ev = []; return order(g); }

  // Vuelta grabada: [x, z, rumbo] en centésimas cada décima de segundo. Es válida si da la vuelta entera por la pista sin ir más rápido de lo posible.
  const TICK = 0.1;
  function checkLap(map, t, p) {
    if (!MAPS[map] || !Number.isFinite(t) || t < 15 || t > 600 || !Array.isArray(p) || p.length % 3 || abs(p.length / 3 * TICK - t) > 0.3 || !p.every(Number.isFinite)) return false;
    const T = track(map), far = VNITRO * TICK * 1.15 + 1.5; let q = locate(T, p[0] / 100, p[1] / 100), sum = q.s > T.len / 2 ? q.s - T.len : q.s; if (abs(sum) > 14) return false;
    for (let i = 0; i < p.length; i += 3) { const n = locate(T, p[i] / 100, p[i + 1] / 100, q.i, 12); let ds = n.s - q.s; ds -= Math.round(ds / T.len) * T.len; if (abs(ds) > far || abs(n.d) > T.S[n.i].w + SHOULDER + 2 || hypot(n.d - q.d, ds) > far + 20) return false; sum += ds; q = n; }
    return abs(sum - T.len) < 14;
  }

  // ------------------------------------------------------------------ carrera online: cada uno mueve su coche y el servidor vigila que sea posible
  // A quien se le corta la conexión, su coche sigue solo por el centro y sin correr mucho hasta que vuelva.
  function glide(g, c, dt) {
    if (!c || c.gone || c.fin) return; const T = g.T, L = T.len, spot = (s) => { const u = (((s % L) + L) % L) / L * T.n, i = floor(u) % T.n, a = T.S[i], b = T.S[(i + 1) % T.n], f = u - floor(u); return { i, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: a.h }; };
    const was = spot(c.prog), k = Math.exp(-dt * 0.8), ox = (c.x - was.x) * k, oz = (c.z - was.z) * k; c.v = max(0, c.v || 0); c.v += clamp(26 - c.v, -20 * dt, 12 * dt); c.prog += c.v * dt; const p = spot(c.prog); c.x = p.x + ox; c.z = p.z + oz; c.h = p.h; c.i = p.i; c.d = 0; c.st = 0; c.f = 0; c.vx = sin(c.h) * c.v; c.vz = cos(c.h) * c.v; c.heard = g.t; passLine(g, c, dt); if (c.fin && !g.first) g.first = g.t;
  }
  const Host = {
    DT, setInput() {}, skipIntro(g) { g.pt = min(g.pt, COUNT); },
    createGame(o) { const T = track(o.map), n = o.players.length, ko = o.ko ? knock(n) : null; return { T, map: T.id, ko, n0: n, laps: ko ? ko.length : o.laps || 3, wet: !!o.rain, top: VNITRO * 1.15 * ((o.mod && o.mod.speed) || 1), cars: o.players.map((_, i) => Object.assign(newCar(T, i), { heard: 0, f: 0 })), players: o.players.map((p, i) => ({ inp: {}, side: i })), n, t: 0, pt: 2.6 + COUNT, phase: 'countdown', scores: [0, 0], ev: [], overT: 0, winner: 0, first: 0 }; },
    // [x, z, rumbo, velocidad, volante, señales]
    report(g, i, m) {
      const c = g.cars[i], a = m.c; if (g.phase === 'countdown' || !c || c.gone || !Array.isArray(a) || a.length < 6 || !a.every(Number.isFinite)) return;
      const dt = max(0, g.t - c.heard), far = hypot(a[0] - c.x, a[1] - c.z); if (far > g.top * min(dt + 0.35, 3) + 4) return; // no se puede haber movido tanto
      const p = locate(g.T, a[0], a[1], c.i, min(120, 14 + ceil(far / STEP))); if (abs(p.d) > g.T.S[p.i].w + SHOULDER + 2) return;
      c.x = a[0]; c.z = a[1]; c.h = wrapA(a[2]); c.v = clamp(a[3], -20, 110); c.vx = sin(c.h) * c.v; c.vz = cos(c.h) * c.v; c.st = clamp(a[4], -1, 1); c.f = a[5] & 15; c.heard = g.t;
      let ds = p.s - ((c.prog % g.T.len) + g.T.len) % g.T.len; ds -= Math.round(ds / g.T.len) * g.T.len; c.prog += ds; c.i = p.i; c.d = p.d; if (!c.fin) passLine(g, c, 1 / 15); if (c.fin && !g.first) g.first = g.t;
    },
    leave(g, i) { const c = g.cars[i]; if (g.ko && !c.gone) c.out = g.outs = (g.outs || 0) + 1; c.gone = 1; },
    step(g, dt) {
      if (g.phase === 'countdown') { g.pt -= dt; if (g.pt <= 0) g.phase = 'play'; return; }
      if (g.phase === 'over') { g.overT += dt; return; }
      g.t += dt; if (g.auto) for (const i of g.auto) glide(g, g.cars[i], dt); if (g.ko) judge(g); const on = g.cars.filter((c) => !c.gone && !c.fin); if (!on.length || (g.first && g.t - g.first > 30) || g.cars.filter((c) => !c.gone || c.fin).length < 2) { g.phase = 'over'; g.order = order(g); g.winner = g.order[0]; }
    },
    snapshot(g) { const r = (v) => Math.round(v * 100) / 100; return { ph: g.phase, pt: r(g.pt), tm: r(g.t), left: g.first ? max(0, ceil(30 - (g.t - g.first))) : 0, c: g.cars.map((c) => [r(c.x), r(c.z), r(c.h), r(c.v || 0), r(c.st), c.f, r(c.prog), r(c.fin), c.gone ? 1 + (c.out || 0) : 0]) }; },
    order,
  };

  // ------------------------------------------------------------------ torneos con carreras: qué se juega en cada ronda y cuántos pasan
  const passes = (n, cut) => clamp(+cut > 0 && +cut < n ? +cut : ceil(n / 2), 2, max(2, n - 1));
  // `sport`: 'race' o la lista de deportes elegidos, en el orden en que se van a jugar.
  function plan(n, sport, cut) {
    if (!Array.isArray(sport)) { const out = []; if (cut === 'ko') return [{ s: 'race', n, q: 1, ko: 1 }]; if (String(cut) === '0') return [{ s: 'race', n, q: 1 }]; for (let left = n; ;) { const q = passes(left, cut); if (left <= 4 || left <= +cut) { out.push({ s: 'race', n: left, q: 1 }); return out; } out.push({ s: 'race', n: left, q }); left = q; } }
    // Se van turnando. Una carrera de dos no tiene gracia: con dos, siempre un duelo.
    const duels = sport.filter((s) => s !== 'race'), cars = duels.length < sport.length;
    const build = (race) => { const out = []; let k = 0; for (let left = n; left > 1;) { if (race && left > 2) { const q = passes(left, cut); out.push({ s: 'race', n: left, q }); left = q; race = false; } else { out.push({ s: duels[k % duels.length], n: left, q: ceil(left / 2) }); left = ceil(left / 2); k++; race = cars && k % duels.length === 0; } } return out; };
    const worth = (p) => new Set(p.map((r) => r.s)).size * 10 - p.filter((r, i) => i && r.s === p[i - 1].s).length + (p.some((r) => r.s === 'race') ? 5 : 0), a = build(cars), b = build(false); return worth(b) > worth(a) ? b : a;
  }
  const clock = (t) => { if (!t) return '—'; const m = floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2).replace('.', ','); };

  return { GEAR, RAMP, rise, ahead, DT, MAPS, MAP_IDS, MAX, SHOULDER, VMAX, VNITRO, HALF, LONG, COUNT, track, build, custom, locate, at, newCar, drive, settle, bump, speed, respawn, newBot, think, create, step, finish, order, lapOf, passLine, slips, knock, koNext, judge, checkLap, Host, plan, clock, rng, clamp, wrapA };
});
