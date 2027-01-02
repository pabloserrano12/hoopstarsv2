/* Carreras de coches: la pantalla de carrera (local, entrenamiento, online y como espectador), el sonido del motor,
   la elección de circuito y la vista del coche en la tienda. La física está en cars.js y el dibujo en race-gl.js. */
(function () {
  'use strict';
  const { app, $, esc, toast, send, R } = Game, { sin, cos, min, max, abs, floor, round, hypot, exp, PI } = Math, { clamp, wrapA } = Cars, root = $('#race');
  const isTouch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, NAMES = ['Max', 'Luna', 'Rayo', 'Kira', 'Dani', 'Zeta', 'Toni', 'Nova', 'Biel', 'Ari', 'Leo', 'Mia', 'Iker', 'Vera', 'Hugo', 'Alma'];
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('hoopstars.' + k) || 'null'); localStorage.setItem('hoopstars.' + k, JSON.stringify(v)); } catch (_) { /* sin guardar */ } return null; };
  const cfg = Object.assign({ map: 'random', rivals: 5, diff: 2, laps: 3, sky: 'random', ghost: 1 }, store('race') || {}), KMH = 4.4;

  // ------------------------------------------------ motor gráfico: uno solo, compartido con la tienda
  const glCv = document.createElement('canvas'); glCv.id = 'raceGl'; let G = null, ok = null, top = isTouch ? 1 : 2, was = store('raceauto') || {}, auto = Number.isInteger(was.q) ? clamp(was.q, -1, top) : window.Light && Light.weak() ? -1 : top, res = was.q === auto && was.r >= 0.6 && was.r <= 1 ? was.r : 1, good = 0;
  // El motor y los circuitos se descargan la primera vez que hacen falta, no al abrir el juego.
  let coming = null;
  const fetchJs = (src) => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.appendChild(s); });
  function load() {
    if (!coming) { coming = document.querySelector('meta[name="race-src"]').content.split(' ').reduce((p, src) => p.then(() => fetchJs(src)), Promise.resolve()); coming.then(() => document.dispatchEvent(new Event('race-ready')), () => { setTimeout(() => { coming = null; }, 3000); }); }
    return coming;
  }
  const can = () => (ok == null ? (window.RaceGL ? (ok = RaceGL.supported()) : true) : ok);
  const level = () => { const q = store('raceq'); return Number.isInteger(q) && q >= 0 ? q : auto; };
  function engine(soon) { if (G) return soon || checked() ? G : null; if (!window.RaceGL) { load(); return null; } if (!can()) return null; try { G = RaceGL.create(glCv); if (!soon) G.check(); } catch (e) { console.error(e); G = null; } if (!G) { ok = false; return null; } G.quality(level()); return G; }
  const checked = () => { try { G.check(); return true; } catch (e) { console.error(e); G = null; ok = false; return false; } };
  // Coche en el garaje: `cv` es un lienzo normal al que se copia. Mientras llega el motor se ve el coche de perfil (y devuelve false).
  let shot = '', poll = 0, hot = false;
  // La primera vez la gráfica tarda en prepararse: se le deja hacerlo sin parar la pantalla y se avisa al acabar.
  function calmly() { const g = engine(true); if (!g || g.ready()) return engine(); if (!poll) { const t0 = performance.now(); poll = setInterval(() => { if (G && !G.ready() && performance.now() - t0 < 15000) return; clearInterval(poll); poll = 0; if (G) document.dispatchEvent(new Event('race-ready')); }, 120); } return null; }
  // `easy`: si el motor aún no ha dibujado nada, se queda el coche plano. Arrancarlo para una tarjeta congela la pantalla varios segundos.
  function studio(cv, look, yaw, thumb, easy) {
    const g = easy && !hot ? null : calmly(), x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); if (!g || S) { const k = cv.width / 300; x.save(); x.translate(cv.width / 2, cv.height / 2); x.scale(k, k); side(x, look, 0); x.restore(); return false; }
    if (shot !== 'studio') { g.quality(auto < 0 ? 0 : isTouch ? 1 : 2); g.world('studio', false); shot = 'studio'; } g.size(cv.width, cv.height); const far = thumb ? 7.4 : 8.1, me = { x: 0, y: 0, z: 0, h: yaw, look, steer: 0.25 };
    g.render({ cam: { p: [0, thumb ? 2.3 : 2.4, far], t: [0, thumb ? 0.55 : 0.75, 0], fov: thumb ? 0.62 : 0.8 * Math.max(1, cv.height / cv.width / 1.39) }, cars: [me], me, t: performance.now() / 1000, dt: 0, plane: 0 }); x.drawImage(glCv, 0, 0, cv.width, cv.height); hot = true; return true;
  }

  // El coche de perfil, para la portada y las tarjetas: centro en (0,0), 240 de ancho, ruedas apoyadas en y = 51.
  const SIDE = { gt: [-70, -46, 28, 56], rally: [-96, -52, 26, 50], muscle: [-62, -42, 26, 44], retro: [-66, -50, 22, 48], hyper: [-60, -36, 34, 72] };
  function side(x, L, turn, bare) { // `bare`: solo el coche, sin sombra ni luz en el suelo
    if (!window.RaceGL && !coming && app.sport === 'race') load(); // ya ha elegido coches: que esté listo al pulsar JUGAR
    const [a, top, b, nose] = SIDE[L.body] || SIDE.gt, oval = (y, w, h, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(0, y, w, h, 0, 0, PI * 2); x.fill(); }; if (!bare) oval(50, 122, 8, 'rgba(4,8,30,.5)'); if (L.glow) { x.globalAlpha = 0.65; oval(47, 112, 10, L.glow); x.globalAlpha = 1; }
    const roof = () => { x.beginPath(); x.moveTo(a - 26, -9); x.quadraticCurveTo(a + 4, top, a + 42, top); x.quadraticCurveTo(b, top + 1, nose, -9); x.closePath(); }, body = () => { x.beginPath(); x.moveTo(-117, 32); x.quadraticCurveTo(-122, 2, -106, -9); x.lineTo(nose, -11); x.quadraticCurveTo(108, -6, 118, 18); x.lineTo(115, 34); x.closePath(); };
    if (L.wing !== 'none') { x.fillStyle = L.paint2; const h = { lip: 7, wing: 24, fin: 20, double: 32 }[L.wing] || 16; if (L.wing === 'fin') { x.beginPath(); x.moveTo(-60, -8); x.lineTo(-104, -9 - h); x.lineTo(-114, -9 - h); x.lineTo(-106, -8); x.fill(); } else { x.fillRect(-103, -8 - h, 5, h + 4); x.fillRect(-120, -12 - h, 34, 6); if (L.wing === 'double') x.fillRect(-116, -26, 28, 5); } }
    x.fillStyle = L.paint; roof(); x.fill(); body(); x.fill(); x.save(); body(); x.clip(); x.fillStyle = L.paint2; if (L.decal === 'none') ; else if (L.decal === 'line' || L.decal === 'stripes') x.fillRect(-122, 16, 244, L.decal === 'line' ? 10 : 5); else if (L.decal === 'split') x.fillRect(-122, 10, 244, 30); else if (L.decal === 'check') for (let i = 0; i < 12; i++) x.fillRect(-122 + i * 20, 8 + (i % 2) * 9, 11, 9); else if (L.decal === 'flame') { x.beginPath(); x.moveTo(120, -12); for (const [p, q] of [[20, -2], [58, 4], [-4, 10], [50, 16], [14, 24], [120, 34]]) x.lineTo(p, q); x.fill(); } else for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-90 + i * 48, -12); x.lineTo(-74 + i * 48, -12); x.lineTo(-96 + i * 48, 36); x.lineTo(-108 + i * 48, 36); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(-122, -9, 244, 5); x.fillStyle = 'rgba(0,0,20,.25)'; x.fillRect(-122, 27, 244, 10); x.restore();
    x.fillStyle = '#121a38'; x.save(); x.translate((a + b) / 2, -10); x.scale(0.84, 0.8); x.translate(-(a + b) / 2, 10); roof(); x.fill(); x.fillStyle = 'rgba(160,210,255,.4)'; x.beginPath(); x.moveTo(b - 24, top); x.lineTo(b - 8, top); x.lineTo(b - 28, -9); x.lineTo(b - 46, -9); x.fill(); x.restore(); x.fillStyle = L.paint; x.fillRect((a + b) / 2 - 1, top + 2, 6, -top - 8); x.fillStyle = '#ffeaa6'; x.beginPath(); x.ellipse(107, 6, 9, 5, 0.3, 0, PI * 2); x.fill(); x.fillStyle = '#ff2f45'; x.fillRect(-118, 2, 7, 11);
    for (const w of [-70, 72]) { x.save(); x.translate(w, 29); x.fillStyle = '#11131b'; x.beginPath(); x.arc(0, 0, 22, 0, 7); x.fill(); x.fillStyle = '#2a2e3b'; x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fill(); x.rotate(turn); x.fillStyle = L.rimColor; const n = { five: 5, star: 6, mesh: 10, disc: 0, turbine: 9 }[L.rims]; if (!n) { x.beginPath(); x.arc(0, 0, 13, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-9, -1.5, 18, 3); } else for (let i = 0; i < n; i++) { x.rotate(PI * 2 / n); x.fillRect(n > 6 ? -1.2 : -2.4, 0, n > 6 ? 2.4 : 4.8, 14.5); } x.beginPath(); x.arc(0, 0, 3.6, 0, 7); x.fill(); x.restore(); }
  }

  // ------------------------------------------------ estado de la carrera
  let S = null, map2d = null; const keys = {}, touch = {}, keys2 = [{}, {}]; let hud = {}, mate = null;
  const put = (id, v) => { if (hud[id] !== v) { hud[id] = v; $('#' + id).textContent = v; } }, show = (id, on) => $('#' + id).classList.toggle('hidden', !on);
  const pickMap = (m) => (Cars.MAPS[m] ? m : Cars.MAP_IDS[floor(Math.random() * Cars.MAP_IDS.length)]), pickRain = (sky, m) => sky === 'rain' || (sky !== 'dry' && Math.random() < Cars.MAPS[m].rain);
  function open(s, lost) {
    if (lost || !can()) { toast(lost ? 'No se ha podido descargar la carrera. Mira tu conexión y prueba otra vez.' : 'Este navegador no puede mostrar las carreras en 3D. Prueba con otro o actualízalo.'); if (s.online) send({ t: s.you < 0 ? 'unspectate' : 'leave_match' }); if (app.screen !== 'menu') Game.exitToMenu(); else { app.mode = null; app.match = null; } return; }
    stop(); S = s; hud = {}; S.acc = 0; S.camYaw = null; S.last = []; S.msgT = 0; S.shake = 0; S.cam = store('racecam') | 0; for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; for (const K of keys2) for (const k in K) K[k] = false;
    app.paused = false; app.ended = false; app.local = null; Game.showScreen('race'); root.classList.toggle('spec', s.you < 0); root.classList.toggle('free', !!s.free); $('#raceView').prepend(glCv); twoOpen();
    show('rcLoad', true); show('rcTouch', isTouch && s.you >= 0 && !s.two); show('rcMsg', false); $('#rcLights').className = ''; $('#rcName').textContent = Cars.MAPS[s.g.map].name; $('#rcSky').textContent = s.g.mod ? s.g.mod.name + ': ' + s.g.mod.text : s.g.wet ? 'Con lluvia: frena un poco antes' : Cars.MAPS[s.g.map].text;
    show('rcHelp', !s.free && !s.two && s.you >= 0 && (store('raceseen') | 0) < 3); if (s.you >= 0) store('raceseen', (store('raceseen') | 0) + 1); drawMap();
    // La carga va por partes, dejando respirar a la pantalla entre una y otra.
    const mine = S, rest = () => new Promise((go) => requestAnimationFrame(() => setTimeout(go, 20)));
    load().then(rest).then(async () => {
      if (S !== mine) return; if (!engine(true)) { ok = false; return open(s); }
      const g = G; for (const t = performance.now(); !g.ready() && performance.now() - t < 6000;) await rest(); if (S !== mine) return; if (!checked()) return open(s);
      g.quality(level()); await rest(); if (S !== mine) return; g.world(s.g.map, s.g.wet); shot = s.g.map;
      for (const l of new Set(s.look)) { await rest(); if (S !== mine) return; g.warm(l); }
      S.ready = true; resize(); show('rcLoad', false);
    }).catch((e) => { console.error(e); if (S === mine) open(s, true); });
  }
  function stop() { SoundFX.stopEngine(); if (S && S.two) Duo.pads(false); S = null; }
  Game.onLeave.push(stop);

  // ---- carrera en este dispositivo: contra bots, ronda de torneo o entrenamiento
  function local(o) {
    if (o.circuit) Circuit.use(o.circuit, o.map);
    const mapId = pickMap(o.map), ids = o.ids || null, free = !!o.free, n = free ? 1 : ids ? ids.length : o.two ? clamp(2 + (o.two.more ? o.rivals || 5 : 0), 2, 8) : clamp((o.rivals || 5) + 1, 2, 8), names = [], look = [], diff = o.diff || 2, list = ids ? [0, ...ids.filter((i) => i !== 0)] : null, pool = NAMES.slice().sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) { const name = !i ? app.name || 'Tú' : o.two && i === 1 ? o.two.name : list ? o.names[list[i]] : pool[i] + ' (CPU)'; names.push(name); look.push(Shop.carLook(i ? Shop.botCar(name + (list ? '' : i)) : app.customization)); }
    const grid = [...names.keys()]; if (list) grid.sort(() => Math.random() - 0.5); else if (o.two) grid.reverse(); else grid.unshift(grid.pop()); // solo: sales el último, para adelantar
    const g = Cars.create({ mod: Sim.MODES[o.mode], map: mapId, cars: n, ko: o.ko, laps: o.laps || 3, rain: pickRain(o.sky, mapId), seed: (Math.random() * 1e9) | 0, you: 0, free, grid, intro: free || o.brisk ? 0 : 2.6, level: names.map((_, i) => (!i || (o.two && i === 1) ? 0 : diff === 1 ? 1 : diff === 3 ? 3 + (i % 2) : 1 + (i % 3))) }); if (free) g.pt = 1.2;
    Game.hidePanel(); app.mode = 'local'; app.match = null; app.you = 0; app.sport = ids ? app.sport : 'race'; if (!o.tour) send({ t: 'played', k: free ? 'training' : ids ? 'tourney' : o.two ? 'duo' : 'cpu', g: 'race', x: o.mode || '' });
    open({ g, names, look, circuit: o.circuit, you: 0, two: o.two ? [{ car: 0 }, { car: 1 }] : null, free, ghost: free ? (o.pal && o.pal.map === mapId ? ghostOf(mapId, o.pal) : loadGhost(mapId)) : null, pal: free && o.pal && o.pal.map === mapId ? o.pal : null, list, opts: Object.assign({}, o, { map: o.map }), key: 'race:' + Date.now(), pass: o.pass || 0, final: !!o.final });
  }
  // ---- fantasma: la mejor vuelta de cada circuito queda grabada y corre a tu lado cuando entrenas
  const TICK = 0.1;
  const guest = (id) => !Cars.MAP_IDS.includes(id); // circuito de un jugador
  const loadGhost = (id) => ghostOf(id, cfg.ghost ? store('ghost-' + id) : null);
  function ghostOf(id, o) {
    if (!o || !Array.isArray(o.p) || o.p.length < 60) return null;
    const T = Cars.track(id), prog = []; let q = null, sum = 0; for (let i = 0; i < o.p.length; i += 3) { const n = Cars.locate(T, o.p[i] / 100, o.p[i + 1] / 100, q ? q.i : null, 14); let ds = q ? n.s - q.s : n.s > T.len / 2 ? n.s - T.len : n.s; ds -= round(ds / T.len) * T.len; sum += ds; prog.push(sum); q = n; }
    return { t: o.t, p: o.p, prog, k: 0, spin: 0, look: S0Look(o.look) };
  }
  const S0Look = (l) => Object.assign(Shop.carLook(app.customization), l || {}, { glow: '' });
  function record() { // después de cada paso de la física
    const g = S.g, c = g.cars[0]; if (!c.go) return; if (S.recAt !== c.lapAt) { S.recAt = c.lapAt; S.trace = []; S.recN = 0; if (S.ghost) S.ghost.k = 0; }
    if (S.recN++ % 6 === 0 && S.trace.length < 18000) S.trace.push(round(c.x * 100), round(c.z * 100), round(c.h * 100));
  }
  function bestLap(time) { // récord nuevo: se guarda la vuelta y se manda a la clasificación
    const map = S.g.map, p = S.trace; if (!p || (guest(map) && !Circuit.isCode(map)) || abs(p.length / 3 * TICK - time) > 0.3) return; store('ghost-' + map, { t: time, p, look: S.look[0] }); if (!S.pal) S.ghost = loadGhost(map); if (guest(map)) return;
    const mine = S; Game.api('account/lap', { map, t: time, p, name: app.name }).then((r) => { if (S === mine && r.pos) say('Puesto ' + r.pos + ' de ' + r.total, 'good', 2.4); }).catch(() => { /* sin conexión: el récord queda en este dispositivo */ });
  }
  function phantom(c, dt) { // dónde iba el fantasma en este momento de la vuelta, y a cuánto lo tienes
    const G2 = S.ghost, g = S.g; if (!G2 || !c.go) return null; const lap = g.t - c.lapAt, u = lap / TICK, i = floor(u), n = G2.p.length / 3; const into = c.prog - c.lap * g.T.len; while (G2.k < n - 1 && G2.prog[G2.k + 1] <= into) G2.k++; const a0 = G2.prog[G2.k], a1 = G2.prog[min(n - 1, G2.k + 1)]; S.gap = lap - (G2.k + (a1 > a0 ? clamp((into - a0) / (a1 - a0), 0, 1) : 0)) * TICK;
    if (i >= n - 1) return null; const f = u - i, P = G2.p, k = i * 3, h0 = P[k + 2] / 100, x = (P[k] + (P[k + 3] - P[k]) * f) / 100, z = (P[k + 1] + (P[k + 4] - P[k + 1]) * f) / 100, q = Cars.locate(g.T, x, z), s = g.T.S[q.i], v = hypot(P[k + 3] - P[k], P[k + 4] - P[k + 1]) / 100 / TICK, h = h0 + wrapA(P[k + 5] / 100 - h0) * f;
    if (hypot(x - c.x, z - c.z) < 3.4) return null; // encima de ti taparía la vista
    G2.spin = (G2.spin + v * dt / 0.35) % (PI * 2); return { x, y: q.y, z, h, pitch: s.g * cos(h - s.h), roll: 0, spin: G2.spin, steer: 0, brake: 0, look: G2.look, phantom: true };
  }
  // ---- carrera online: mi coche lo muevo yo; los demás llegan del servidor
  function online(m) {
    if (m.circuit) Circuit.use(m.circuit, m.map);
    const g = Cars.create({ mod: Sim.MODES[m.mode], map: m.map, cars: m.players.length, ko: m.ko, laps: m.laps, rain: m.rain, you: m.you }); g.you = m.you; g.pt = 2.6 + Cars.COUNT; app.mode = 'online'; app.match = m; app.you = m.you; app.snap = null;
    open({ g, names: m.players.map((p) => p.name), look: m.players.map((p) => Shop.carLook(p.customization)), you: m.you, circuit: m.circuit, online: true, again: m.again, pass: m.pass, buf: m.players.map(() => []), sent: 0, follow: 0, key: 'online:' + m.mid, mid: m.mid });
  }
  function snap(m) {
    if (!S || !S.online || m.mid !== S.mid) return; const s = m.s, g = S.g, now = performance.now() / 1000, fell = []; S.left = s.left; if (s.ph === 'countdown') { if (g.phase === 'count' && abs(g.pt - s.pt) > 0.15) g.pt = s.pt; } else if (g.phase === 'count') { g.pt = 0; begin(); } if (s.ph === 'play' && abs(g.t - s.tm) > 0.35) g.t = s.tm;
    s.c.forEach((a, i) => {
      const c = g.cars[i]; if (!c) return; if (a[8] > 1 && !c.out) { c.out = a[8] - 1; c.gone = 1; if (i === S.you) { c.fin = 0; c.vx = c.vz = 0; } fell.push(i); } if (i === S.you) { if (S.again && s.ph === 'play') { S.again = 0; c.x = a[0]; c.z = a[1]; c.h = a[2]; c.vx = sin(a[2]) * a[3]; c.vz = cos(a[2]) * a[3]; c.prog = a[6]; c.lap = max(0, floor(a[6] / g.T.len)); c.go = c.prog >= 0 ? 1 : 0; const p = Cars.locate(g.T, c.x, c.z); c.i = p.i; c.d = p.d; c.y = p.y; } if (a[7] && !c.fin) done(c, a[7]); return; }
      const b = S.buf[i]; b.push([now, a[0], a[1], a[2], a[3], a[4], a[5]]); if (b.length > 12) b.shift(); c.prog = a[6]; if (a[7] && !c.fin) { c.fin = a[7]; } c.gone = a[8] ? 1 : 0;
    });
    if (fell.length && g.ko) g.ev.push({ e: 'out', l: fell });
  }
  const done = (c, t) => { c.fin = t; S.g.bots[S.you] = Cars.newBot(2, Math.random); };
  const begin = () => { S.g.phase = 'go'; S.g.ev.push({ e: 'go' }); };
  function stepOnline(dt) {
    const g = S.g; if (g.phase === 'count') { g.pt -= dt; if (g.pt <= -1.5) begin(); return; } g.t += dt; const c = g.cars[S.you]; if (!c || c.gone) return; c.t = g.t; Cars.slips(g); if (g.bots[S.you]) { Cars.think(g.T, c, g.bots[S.you], g.cars, dt, g.wet, null); c.pow = 0.7; c.inp.nitro = 0; }
    Cars.drive(g.T, c, dt, g.wet); if (c.bang) { g.ev.push({ e: 'hit', i: S.you, v: c.bang }); c.bang = 0; } if (c.pad) { g.ev.push({ e: 'pad', i: S.you, k: c.pad }); c.pad = ''; } g.cars.forEach((o, i) => { if (i === S.you || o.gone || !S.buf[i].length) return; const v = Cars.bump(c, o, false); if (v > 4) g.ev.push({ e: 'hit', i: S.you, j: i, v: min(1, v / 20) }); });
    const L = c.fin ? null : Cars.passLine(g, c, dt); if (L) { g.ev.push({ e: c.fin ? 'fin' : 'lap', i: S.you, time: L.time, best: L.first, lap: c.lap }); if (c.fin) done(c, c.fin); }
  }
  // Los demás se pintan con un pequeño retraso, entre las dos últimas posiciones recibidas.
  function others(now, dt) {
    const g = S.g, at = now - 0.14; g.cars.forEach((c, i) => {
      if (i === S.you) return; const b = S.buf[i]; if (!b.length) return; let k = b.length - 1; while (k > 0 && b[k][0] > at) k--; const a = b[k], n = b[k + 1]; let x, z, h, v;
      if (n) { const u = clamp((at - a[0]) / (n[0] - a[0]), 0, 1); x = a[1] + (n[1] - a[1]) * u; z = a[2] + (n[2] - a[2]) * u; h = a[3] + wrapA(n[3] - a[3]) * u; v = a[4] + (n[4] - a[4]) * u; } else { const e = clamp(at - a[0], 0, 0.35); x = a[1] + sin(a[3]) * a[4] * e; z = a[2] + cos(a[3]) * a[4] * e; h = a[3]; v = a[4]; }
      const s = 1 - exp(-dt * 24), jump = hypot(x - c.x, z - c.z) > 14; c.x = jump ? x : c.x + (x - c.x) * s; c.z = jump ? z : c.z + (z - c.z) * s; c.h = wrapA(jump ? h : c.h + wrapA(h - c.h) * s); c.vx = sin(c.h) * v; c.vz = cos(c.h) * v; c.st = a[5]; c.inp.brake = a[6] & 1; c.boost = a[6] & 2 ? 1 : 0; c.drift = a[6] & 4 ? 1 : 0; c.lat = c.drift ? 6 : 0; const p = Cars.locate(g.T, c.x, c.z, jump ? null : c.i, 16); c.i = p.i; c.d = p.d; c.y = p.y; if (g.T.ramps.length && dt > 0) { const was = c.prog; c.prog = p.s; Cars.rise(g.T, c, min(0.05, dt), v); c.prog = was; c.pad = ''; }
    });
  }

  // ------------------------------------------------ avisos y sucesos
  function say(text, cls, secs) { const el = $('#rcMsg'); el.textContent = text; el.className = cls || ''; void el.offsetWidth; el.classList.add('go'); S.msgT = secs || 1.8; }
  // ---- pantalla partida: cada uno con su cámara, su marcador y sus avisos
  function twoOpen() {
    root.classList.toggle('two', !!S.two); show('rcTwo', !!S.two); let c = $('#rcDuo'); if (!S.two) { if (c) c.remove(); glCv.style.visibility = ''; return; }
    if (!c) { c = document.createElement('canvas'); c.id = 'rcDuo'; glCv.after(c); } glCv.style.visibility = 'hidden'; S.cam = 0; S.finished = 0;
    $('#rcTwo').innerHTML = S.two.map((w) => '<div><b class="rt-pos"></b><span class="rt-who" translate="no">' + esc(S.names[w.car]) + '</span><span class="rt-lap"></span><b class="rt-msg"></b><div class="rt-speed"><b></b><u><i></i></u></div></div>').join('');
    S.two.forEach((w, i) => { const el = $('#rcTwo').children[i]; Object.assign(w, { el, was: {}, msgT: 0, camYaw: null, camV: 0, push: 0, shake: 0 }); }); Duo.pads(true, root, 'race', () => {});
  }
  function sayTwo(i, text, secs) { const w = S.two[i]; w.el.querySelector('.rt-msg').textContent = text; w.msgT = secs; }
  function twoText(w, sel, v) { if (w.was[sel] !== v) { w.was[sel] = v; w.el.querySelector(sel).textContent = v; } }
  function twoInput() {
    S.two.forEach((w, i) => {
      const c = S.g.cars[w.car]; if (S.g.bots[w.car]) return; const K = keys2[i], T = Duo.touch[i], on = !app.ended, I = c.inp, has = (k) => on && (K[k] || T[k]);
      I.st = (has('r') ? 1 : 0) - (has('l') ? 1 : 0); I.brake = has('d') ? 1 : 0; I.gas = on && (K.u || (isTouch && !I.brake)) ? 1 : 0; I.drift = has('x') ? 1 : 0; I.nitro = has('c') || has('z') ? 1 : 0; if (I.nitro && !I.brake) I.gas = 1;
    });
  }
  function twoEvent(e) {
    const i = S.two.findIndex((w) => w.car === e.i), g = S.g; if (i < 0) return;
    if (e.e === 'hit') S.two[i].shake = max(S.two[i].shake || 0, e.v);
    else if (e.e === 'lap') { R.sfx('score'); sayTwo(i, e.lap === g.laps - 1 ? 'ÚLTIMA VUELTA' : 'Vuelta ' + e.lap + ' · ' + Cars.clock(e.time), 2.2); }
    else if (e.e === 'fin') { const pos = Cars.order(g).indexOf(e.i) + 1; g.bots[e.i] = Cars.newBot(2, Math.random); sayTwo(i, pos === 1 ? '¡VICTORIA!' : '¡META! ' + pos + '.º', 99); R.sfx(S.finished ? 'level' : 'win', 0.9); if (++S.finished === 2) S.endIn = 2.4; }
  }
  // Objetos de los circuitos creados.
  function padFx(e) {
    const c = S.g.cars[e.i], mine = e.i === S.you || (S.two && S.two.some((w) => w.car === e.i)), me = S.g.cars[S.focus] || c, d = hypot(c.x - me.x, c.z - me.z); if (d > 45) return; const v = mine ? 1 : 0.35, n = calm ? 4 : 12, r = () => Math.random() - 0.5;
    const F = { boost: ['super_release', 'fire', [1.2, 5, 14]], nitro: ['coin', 'fire', [2, 12, 4]], jump: ['jump', '', 0], land: ['slam', 'smoke', [0.8, 0.8, 0.8]], oil: ['boing', 'smoke', [0.12, 0.1, 0.14]], mud: ['smack', 'smoke', [0.35, 0.2, 0.1]], ice: ['slipstream', 'spray', 0], bumps: ['slam', '', 0], cones: ['smack', 'fire', [9, 2.6, 0.4]] }[e.k]; if (!F) return;
    R.sfx(F[0], v); if (F[1]) for (let k = 0; k < n; k++) G.puff(F[1], c.x + r() * 2, c.y + 0.3, c.z + r() * 2, c.vx * 0.5 + r() * 6, 1 + Math.random() * 3, c.vz * 0.5 + r() * 6, 0.3, 0.6, F[2] || undefined);
    if (mine) { if (['land', 'bumps', 'cones'].includes(e.k)) S.shake = max(S.shake, 0.35); if (e.k === 'boost' && S.you === e.i) say('¡TURBO!', 'good', 0.7); }
  }
  // Eliminación: quién acaba de caer. Si eres tú, ves el resto de la carrera desde el coche que va primero.
  function fallen(l) {
    const g = S.g, k = Cars.koNext(g); if (l.includes(S.you)) { S.follow = 0; say('ELIMINADO · ' + (Cars.order(g).indexOf(S.you) + 1) + '.º', 'big', 3); R.sfx('buzz'); if (!S.online) S.endIn = 3; return; }
    if (S.you >= 0 && !g.cars[S.you].gone && !k) return; R.sfx('whoosh'); say(k && k.on === 2 ? 'DUELO FINAL' : l.length > 2 ? 'Fuera ' + l.length + ' coches' : 'Fuera: ' + l.map((i) => S.names[i].replace(' (CPU)', '')).join(' y '), k && k.on === 2 ? 'big' : '', 2.2);
  }
  function events(evs) {
    const g = S.g; for (const e of evs) {
      if (e.e === 'pad') { padFx(e); continue; } if (e.e === 'out') { fallen(e.l); continue; }
      if (S.two && e.e !== 'go') { twoEvent(e); if (e.e !== 'hit') continue; }
      if (e.e === 'go') { R.sfx('go'); $('#rcLights').className = 'go'; show('rcHelp', false); say('¡YA!', 'big', 1); }
      else if (e.e === 'hit') { const c = g.cars[e.i], d = S.two ? min(...S.two.map((w) => hypot(c.x - g.cars[w.car].x, c.z - g.cars[w.car].z))) : S.you >= 0 ? hypot(c.x - g.cars[S.you].x, c.z - g.cars[S.you].z) : 99, mine = e.i === S.you || e.j === S.you; if (mine) { S.shake = max(S.shake, e.v); if (navigator.vibrate && isTouch) try { navigator.vibrate(round(20 + e.v * 40)); } catch (_) { /* da igual */ } } if (d < 25) { R.sfx('crash', 0.3 + e.v * 0.7); for (let k = 0; k < 7; k++) G.puff('spark', c.x + (Math.random() - 0.5) * 2, c.y + 0.5, c.z + (Math.random() - 0.5) * 2, c.vx * 0.5 + (Math.random() - 0.5) * 9, 2 + Math.random() * 4, c.vz * 0.5 + (Math.random() - 0.5) * 9, 0.07, 0.5); } }
      else if (e.e === 'lap' && e.i === S.you) { R.sfx('score'); if (S.free) { if (S.opts.onLap && S.opts.onLap(e.time)) continue; const rec = store('racerec') || {}, k = g.map, old = rec[k], pal = S.pal, dif = pal && e.time > 5 ? e.time - pal.t : 0, vs = pal && e.time > 5 ? (dif < 0 ? '¡Has ganado a ' + pal.n + '! ' : pal.n + ' te gana por ' + abs(dif).toFixed(2).replace('.', ',') + ' s · ') : ''; if (e.time > 5 && (!old || e.time < old)) { rec[k] = e.time; store('racerec', rec); say((vs || '¡Récord! ') + Cars.clock(e.time), 'good', 3); bestLap(e.time); } else say(vs + Cars.clock(e.time), dif < 0 ? 'good' : '', vs ? 3 : 2.4); } else if (e.lap === g.laps - 1) say('ÚLTIMA VUELTA', 'good', 2.2); else say((e.best ? 'Tu mejor vuelta · ' : 'Vuelta ' + e.lap + ' · ') + Cars.clock(e.time), '', 2.2); }
      else if (e.e === 'fin' && e.i === S.you) { const pos = Cars.order(g).indexOf(S.you) + 1; if (!S.online) g.bots[S.you] = Cars.newBot(2, Math.random); say(pos === 1 ? '¡VICTORIA!' : '¡META! ' + pos + '.º', 'big', 3); R.sfx(pos === 1 ? 'win' : 'level', 0.9); S.endIn = 2.6; }
    }
  }
  // ---- final
  const medal = (i) => '<i class="p' + (i + 1) + '">' + (i + 1) + '.º</i>';
  function table(order, times) {
    const lead = times[order[0]][0]; return '<ol class="rc-table">' + order.map((i, k) => { const t = times[i], cut = S.pass && !S.final && k === S.pass - 1 && order.length > S.pass; return '<li class="' + (i === S.you ? 'me' : '') + (cut ? ' cut' : '') + '"><b>' + medal(k) + '</b><span>' + esc(S.names[i]) + '</span><em>' + (t[2] === 2 && !t[0] ? 'Eliminado' : t[2] && !t[0] ? 'Se fue' : !t[0] ? 'No llegó' : k ? '+' + (t[0] - lead).toFixed(2).replace('.', ',') : Cars.clock(t[0])) + '</em><small>' + (t[1] ? 'Mejor vuelta ' + Cars.clock(t[1]) : '') + '</small></li>'; }).join('') + '</ol>';
  }
  function resultsTwo(order, times) {
    const first = S.two.map((w) => w.car).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0]; app.ended = true; $('#rcMsg').classList.remove('go');
    Game.showPanel('<div class="panel rc-end"><h2>¡Gana ' + esc(S.names[first]) + '!</h2><p>' + esc(Cars.MAPS[S.g.map].name) + '</p>' + table(order, times) + '<div class="end-actions"><button class="btn primary" data-act="race-again">Revancha</button><button class="btn" data-act="duo-open">Cambiar de juego</button><button class="btn ghost" data-act="race-exit">Salir</button></div><p class="hint">Los partidos entre vosotros dos son por diversión: no dan monedas.</p></div>');
  }
  function results(order, times, actions) {
    const pos = order.indexOf(S.you) + 1, spec = S.you < 0, coins = spec ? 0 : Game.rewardMatch(pos === 1, S.key, pos <= 3), pass = S.pass && !spec && (pos <= S.pass ? 'Pasas de ronda' : 'No te clasificas'); app.ended = true; $('#rcMsg').classList.remove('go');
    Game.showPanel('<div class="panel rc-end"><h2>' + (spec ? 'Gana ' + esc(S.names[order[0]]) : pos === 1 ? '¡Has ganado!' : 'Has quedado ' + pos + '.º') + '</h2><p>' + esc(Cars.MAPS[S.g.map].name) + (S.g.wet ? ' con lluvia' : '') + (S.g.mod ? ' · ' + S.g.mod.name : '') + (pass && !S.final ? ' · <b>' + pass + '</b>' : '') + (coins ? ' · +' + coins + ' 🪙 y +' + app.lastXp + ' XP' : '') + '</p>' + (coins && !S.online && !S.list ? Game.askName() : '') + table(order, times) + '<div class="end-actions">' + actions + '</div></div>');
  }
  function endLocal() {
    const order = Cars.finish(S.g), times = S.g.cars.map((c) => [c.fin, c.best, c.out ? 2 : 0]); S.over = true;
    if (S.two) return resultsTwo(order, times);
    if (S.list) { S.rank = order.map((i) => S.list[i]); results(order, times, '<button class="btn primary" data-act="race-cup">Ver el torneo →</button>'); }
    else results(order, times, '<button class="btn primary" data-act="race-again">Otra carrera</button><button class="btn" data-act="' + (S.opts.back || 'race-setup') + '">' + (S.opts.back ? 'Más circuitos' : 'Cambiar circuito') + '</button><button class="btn ghost" data-act="race-exit">Salir</button>');
  }
  function end(m) {
    if (!S || !S.online || m.mid !== S.mid) return; const spec = S.you < 0; m.times.forEach((t, i) => { if (S.g.cars[i]) { S.g.cars[i].fin = t[0]; S.g.cars[i].gone = t[2] ? 1 : 0; } }); S.over = true; if (S.pass === 1) S.final = true;
    results(m.order, m.times, m.kind !== 'quick' || spec ? '<button class="btn primary" data-act="back-party">Volver al grupo</button>' : '<button id="rmBtn" class="btn primary" data-act="rematch">Revancha</button><button class="btn" data-act="leave-match">Salir</button>' + (m.players.length === 2 ? Game.swapHTML('race') : '') + '<p id="rmInfo" class="hint"></p>');
  }

  // ------------------------------------------------ fotograma
  function resize() { if (S && G && S.ready) { G.res = level() === auto ? res : 1; const w = root.clientWidth, h = root.clientHeight; G.resize(S.two ? w / 2 : w, h, window.devicePixelRatio || 1); if (S.two) { $('#rcDuo').width = glCv.width * 2; $('#rcDuo').height = glCv.height; } const o = $('#rcTop'), d = min(2, window.devicePixelRatio || 1); o.width = w * d; o.height = h * d; } }
  window.addEventListener('resize', resize);
  function input() {
    const c = S.g.cars[S.you]; if (!c || S.g.bots[S.you]) return; const I = c.inp, on = !app.ended; I.st = on ? ((keys.right || touch.right ? 1 : 0) - (keys.left || touch.left ? 1 : 0)) : 0; I.brake = on && (keys.brake || touch.brake) ? 1 : 0; I.gas = on && (keys.gas || (isTouch && !I.brake)) ? 1 : 0; I.drift = on && (keys.drift || touch.drift) ? 1 : 0; I.nitro = on && (keys.nitro || touch.nitro) ? 1 : 0; if (I.nitro && !I.brake) I.gas = 1;
  }
  function frame(dt, t) {
    if (!S || !S.ready || G.lost) return; const g = S.g, now = t; if (S.msgT > 0 && (S.msgT -= dt) <= 0) $('#rcMsg').classList.remove('go');
    if (!app.paused || S.online) {
      if (S.two) twoInput(); else if (S.you >= 0) input(); S.acc = min(0.1, S.acc + dt); while (S.acc > 1e-6) { S.acc -= Cars.DT; S.was = Smooth.markCars(g.cars); if (S.online) stepOnline(Cars.DT); else if (!S.over) Cars.step(g, Cars.DT); if (g.ev.length) { const l = g.ev; g.ev = []; events(l); } if (S.free) record(); }
      if (S.online) { others(now, dt); if (S.you >= 0 && !g.cars[S.you].gone && g.phase === 'go' && now - S.sent > 0.066) { S.sent = now; const c = g.cars[S.you], r = (v) => round(v * 100) / 100; send({ t: 'car', c: [r(c.x), r(c.z), r(c.h), r(Cars.speed(c)), r(c.st), (c.inp.brake ? 1 : 0) + (c.boost ? 2 : 0) + (c.drift > 0.5 ? 4 : 0)] }); } }
      if (S.endIn > 0 && (S.endIn -= dt) <= 0 && !S.online) endLocal();
      if (S.opts && S.opts.onStep) S.opts.onStep(S, dt);
    }
    if (!S.two && S.you >= 0 && !app.paused && !app.ended && !(S.opts && S.opts.onStep)) { const I = g.cars[S.you].inp; Tips.tick('race', { ph: g.phase, t: g.t }, S.you, { gas: I.gas, st: I.st, brake: I.brake, drift: I.drift, nitro: I.nitro || g.cars[S.you].boost > 0 }, dt); }
    ClipsUI.tapRace(S, dt); const back = Smooth.cars(g.cars, S.was, 1 + S.acc / Cars.DT, S.online ? S.you : null); draw(dt, t); back(); adapt(dt);
  }
  // Ajusta sola la nitidez y, si no basta, los efectos, según los fotogramas por segundo. Lo que funcione se recuerda.
  function adapt(dt) {
    if (R.opts.eco || level() !== auto || store('raceq') >= 0 && store('raceq') != null) return; if (document.hidden || app.paused || dt > 1.5) { S.fpsT = S.fpsN = 0; return; } S.fpsT = (S.fpsT || 0) + dt; S.fpsN = (S.fpsN || 0) + 1; if (S.fpsT < 1.2) return;
    const fps = S.fpsN / S.fpsT, q = auto, r = res; S.fpsT = S.fpsN = 0; S.seen = (S.seen || 0) + 1; if (S.seen < 2) return; if (fps < 16 && auto > -1) { auto = auto > 0 && fps > 8 ? 0 : -1; res = 1; good = 0; S.capped = 1; store('raceauto', { q: auto, r: res }); G.quality(auto); resize(); return; } // aquí no hay que ir poco a poco
    if (fps < 53) { good = 0; if (auto === 2 && fps < 40) { auto = 1; res = 0.9; } else if (res > 0.72) res = max(0.7, res * (fps < 40 ? 0.8 : 0.9)); else if (auto > 0 && fps < 45) { auto--; res = 1; } else if (auto === 0 && fps < 38) { auto = -1; res = 1; } else if (auto < 0 && res > 0.62) res = max(0.6, res * 0.9); if (q !== auto || r !== res) S.capped = (S.capped || 0) + 1; }
    else if (fps > 57 && !S.capped && ++good > 4) { good = 0; if (res < 1) res = min(1, res + 0.08); else if (auto < top) { auto++; res = 0.8; } }
    if (q !== auto || r !== res) { store('raceauto', { q: auto, r: res }); G.quality(auto); resize(); }
  }
  function effects(c, i, look, dt) {
    const v = hypot(c.vx, c.vz), fx = sin(c.h), fz = cos(c.h), rx = -fz, rz = fx, slide = c.drift > 0.5 && abs(c.lat || 0) > 2.5 && v > 12, rnd = () => Math.random() - 0.5, me = S.g.cars[S.focus], near = S.two ? S.two.some((w) => hypot(c.x - S.g.cars[w.car].x, c.z - S.g.cars[w.car].z) < 45) : me ? hypot(c.x - me.x, c.z - me.z) < 55 : true; if (!near || app.paused) { S.last[i] = null; return; }
    const w = [-1, 1].map((s) => [c.x - fx * 1.35 + rx * s * 0.8, c.z - fz * 1.35 + rz * s * 0.8]), old = S.last[i], hard = c.inp.brake && v > 16;
    if ((slide || hard) && !S.g.wet) { if (old && hypot(w[0][0] - old[0][0], w[0][1] - old[0][1]) < 4) w.forEach((p, k) => G.skid(old[k][0], old[k][1], p[0], p[1], c.y, 0.13, slide ? 0.42 : 0.2)); if (slide && Math.random() < dt * 60) { const p = w[Math.random() < 0.5 ? 0 : 1]; G.puff('smoke', p[0], c.y + 0.25, p[1], c.vx * 0.25 + rnd(), 0.9, c.vz * 0.25 + rnd(), 0.42, 0.9); } }
    S.last[i] = w; if (S.g.wet && v > 14 && Math.random() < dt * v * 1.1) { const p = w[Math.random() < 0.5 ? 0 : 1]; G.puff('spray', p[0], c.y + 0.2, p[1], c.vx * 0.45 + rnd() * 2, 1.6 + Math.random(), c.vz * 0.45 + rnd() * 2, 0.4, 0.55); } if (c.off && v > 12 && !S.g.wet && Math.random() < dt * 40) { const p = w[Math.random() < 0.5 ? 0 : 1]; G.puff('smoke', p[0], c.y + 0.2, p[1], c.vx * 0.3 + rnd(), 1, c.vz * 0.3 + rnd(), 0.4, 0.7, [1, 0.8, 0.55]); }
    if (c.boost) for (const s of [-1, 1]) if (Math.random() < dt * 90) G.puff('fire', c.x - fx * 2.4 + rx * s * 0.42, c.y + 0.3, c.z - fz * 2.4 + rz * s * 0.42, c.vx * 0.82, 0.1, c.vz * 0.82, 0.2 + Math.random() * 0.12, 0.16, [1.5, 5, 16]);
  }
  // `C` guarda el movimiento de la cámara, `c` es el coche que se sigue y `again` avisa de que es la segunda vista del mismo fotograma.
  function shoot(C, c, car, list, dt, t, back, again) {
    const g = S.g, v = Cars.speed(c);
    // Cámara: detrás del coche y mirando hacia donde va, no hacia donde apunta.
    const way = abs(v) > 6 ? Math.atan2(c.vx, c.vz) : c.h, aim = c.h + wrapA(way - c.h) * 0.45; if (C.camYaw == null) C.camYaw = aim; C.camYaw += wrapA(aim - C.camYaw) * (1 - exp(-dt * (back ? 30 : 7))); C.camV = (C.camV || 0) + (v - (C.camV || 0)) * min(1, dt * 3); C.push = (C.push || 0) + ((c.boost ? 1 : 0) - (C.push || 0)) * min(1, dt * 4); C.shake = max(0, C.shake - dt * 2.4);
    const mode = S.cam % 3, yaw = C.camYaw + (back ? PI : 0), dist = (mode === 1 ? 9.4 : 6.1) + C.camV * 0.022 + C.push * 0.7, high = mode === 1 ? 3.6 : 2.15, j = calm ? 0 : C.shake * 0.22, q = () => (Math.random() - 0.5) * j; let p, look, fov = 1.0 + clamp(C.camV / 74, 0, 1) * 0.16 + C.push * 0.1;
    if (mode === 2 && S.you >= 0 && !S.two) { const fx = sin(c.h), fz = cos(c.h); p = [c.x + fx * 1.2, c.y + 1.02, c.z + fz * 1.2]; look = [c.x + sin(yaw) * 20, c.y + 0.6 + g.T.S[c.i].g * 20, c.z + cos(yaw) * 20]; fov += 0.12; } else { p = [c.x - sin(yaw) * dist + q(), c.y + high + q(), c.z - cos(yaw) * dist + q()]; p[1] = max(p[1], Cars.locate(g.T, p[0], p[2], c.i, 12).y + 1.3); look = [c.x + sin(yaw) * 5, c.y + 1.0, c.z + cos(yaw) * 5]; }
    if (g.phase === 'count' && g.pt > Cars.COUNT - 0.4 && !S.free) { const u = clamp((g.pt - Cars.COUNT + 0.4) / 3, 0, 1), e = u * u * (3 - 2 * u), a = c.h + PI * (0.05 + e * 1.0), d = 6 + e * 7; const w = [c.x - sin(a) * d, c.y + 2.1 + e * 1.4, c.z - cos(a) * d], k = min(1, u * 5); p = p.map((x, i) => x + (w[i] - x) * k); look = look.map((x, i) => x + ([c.x, c.y + 0.8, c.z][i] - x) * k); }
    const fast = calm ? 0 : clamp((C.camV - 38) / 36, 0, 1) * 0.55 + C.push * 0.6; G.render({ cam: { p, t: look, fov, roll: calm ? 0 : -c.st * clamp(C.camV / 60, 0, 1) * 0.022, vel: [c.vx, 0, c.vz] }, cars: list, me: car, t, dt: app.paused || again ? 0 : dt, speed: fast, plane: c.y, lens: mode === 1 ? 0 : 1 });
  }
  function drawTwo(order, list, dt, t) {
    const x = $('#rcDuo').getContext('2d'), w = glCv.width, g = S.g, now = Math.max(...S.two.map((o) => abs(Cars.speed(g.cars[o.car]))));
    S.two.forEach((o, i) => {
      const c = g.cars[o.car]; shoot(o, c, list.find((q) => q.id === o.car), list, dt, t, keys2[i].pass, i > 0); x.drawImage(glCv, 0, 0, w, glCv.height, i * w, 0, w, glCv.height);
      twoText(o, '.rt-pos', order.indexOf(o.car) + 1 + '.º'); twoText(o, '.rt-lap', 'Vuelta ' + Cars.lapOf(g, c) + ' de ' + g.laps); twoText(o, '.rt-speed b', String(round(abs(Cars.speed(c)) * KMH))); const nit = round(c.nitro * 100); if (o.nit !== nit) { o.nit = nit; o.el.querySelector('.rt-speed i').style.transform = 'scaleX(' + nit / 100 + ')'; }
      if (o.msgT > 0 && (o.msgT -= dt) <= 0) o.el.querySelector('.rt-msg').textContent = ''; const bad = c.wrong > 0.7; if (o.bad !== bad) { o.bad = bad; if (bad || o.msgT <= 0) sayTwo(i, bad ? 'DIRECCIÓN CONTRARIA' : '', bad ? 99 : 0.1); if (!bad) o.msgT = 0.1; }
    });
    lamps(); const o = $('#rcTop'); o.getContext('2d').clearRect(0, 0, o.width, o.height); SoundFX.updateEngine(now / Cars.VNITRO, 0, S.two.some((q) => g.cars[q.car].boost), { gas: 1, wet: g.wet, level: app.paused || S.over ? 0 : 0.5 });
  }
  function draw(dt, t) {
    const g = S.g, order = Cars.order(g); S.focus = S.you >= 0 && !g.cars[S.you].gone ? S.you : order[clamp(S.follow, 0, order.length - 1)]; const c = g.cars[S.focus], v = Cars.speed(c), list = [];
    g.cars.forEach((o, i) => { if (o.gone && !o.fin) return; const s = g.T.S[o.i], ov = Cars.speed(o); o.spin = ((o.spin || 0) + ov * dt / 0.35) % (PI * 2); o.lean = (o.lean || 0) + (clamp(o.st * ov * 0.0011, -0.055, 0.055) - (o.lean || 0)) * min(1, dt * 7); effects(o, i, S.look[i], dt); list.push({ id: i, x: o.x, y: o.y, z: o.z, h: o.h, pitch: s.g * cos(o.h - s.h) + (o.inp.brake && ov > 5 ? -0.018 : o.boost ? 0.02 : 0), roll: -(o.lean || 0), spin: o.spin, steer: o.st, brake: o.inp.brake, look: S.look[i] }); if (i === S.focus) S.meCar = list[list.length - 1]; });
    if (S.ghost) { const ph = phantom(c, app.paused ? 0 : dt); S.phan = ph; if (ph) list.push(ph); }
    if (S.two) return drawTwo(order, list, dt, t);
    shoot(S, c, S.meCar, list, dt, t, keys.back);
    paintTop(order, c); texts(order, c, v); const skid = c.drift > 0.5 && abs(c.lat || 0) > 2.5 ? clamp(abs(c.lat) / 9, 0, 1) : c.inp.brake && v > 18 ? 0.3 : 0; SoundFX.updateEngine(abs(v) / Cars.VNITRO, c.off ? 0 : skid * (g.wet ? 0.4 : 1), c.boost, { gas: c.inp.gas || S.you < 0, wet: g.wet, level: app.paused || S.over ? 0 : 0.5 });
  }
  function lamps() {
    const g = S.g; if (g.phase === 'count') { const k = Math.ceil(g.pt - 0.6), l = k <= 3 && k >= 1 ? 4 - k : 0; if (hud.light !== l) { hud.light = l; $('#rcLights').className = l ? 'l' + l : ''; if (l) R.sfx('beep'); } } else if (g.t > 1.4 && hud.light !== 9) { hud.light = 9; $('#rcLights').className = ''; }
  }
  function texts(order, c, v) {
    const g = S.g, pos = order.indexOf(S.focus) + 1, n = g.cars.length; put('rcPos', S.free ? '' : pos + '.º'); const ko = S.free ? null : Cars.koNext(g), last = !!ko && pos > ko.left; put('rcOf', S.free ? '' : 'de ' + (ko ? ko.on : n)); if (hud.ko !== last) { hud.ko = last; $('#rcLeft').classList.toggle('danger', last); $('#rcBest').classList.toggle('danger', last); } put('rcLap', S.free ? 'Vuelta ' + Cars.lapOf(g, c) : 'Vuelta ' + Cars.lapOf(g, c) + ' de ' + g.laps); put('rcTime', Cars.clock(max(0.001, S.free ? (c.go ? g.t - c.lapAt : 0) : c.fin || g.t)).replace('—', '0:00,00'));
    put('rcBest', S.pal ? S.pal.n + ' ' + Cars.clock(S.pal.t) + (S.ghost && c.go && g.t - c.lapAt > 1 ? ' · ' + (S.gap < 0 ? '−' : '+') + abs(S.gap).toFixed(1).replace('.', ',') : '') : S.free ? (store('racerec') || {})[g.map] ? 'Récord ' + Cars.clock((store('racerec') || {})[g.map]) + (S.ghost && c.go && g.t - c.lapAt > 1 ? ' · ' + (S.gap < 0 ? '−' : '+') + abs(S.gap).toFixed(1).replace('.', ',') : '') : 'Haz tu primera vuelta' : ko ? (ko.on === 2 ? 'Duelo final' : last ? '¡Ahora mismo caes!' : ko.falls === 1 ? 'En esta vuelta cae el último' : 'En esta vuelta caen ' + ko.falls) : S.left ? 'Termina en ' + S.left + ' s' : c.best ? 'Mejor ' + Cars.clock(c.best) : ''); put('rcSpeed', String(round(abs(v) * KMH))); const nit = round(c.nitro * 100); if (hud.nit !== nit) { hud.nit = nit; $('#rcNitro').style.transform = 'scaleX(' + nit / 100 + ')'; } const cls = (c.boost ? 'on ' : '') + (c.slip ? 'slip ' : '') + (nit > 98 ? 'full' : ''); if (hud.cls !== cls) { hud.cls = cls; $('#rcGauge').className = 'rc-hud ' + cls; }
    lamps();
    const bad = c.wrong > 0.7; if (hud.bad !== bad) { hud.bad = bad; show('rcWrong', bad); if (bad) R.sfx('wrong_way'); } if (hud.slip !== c.slip) { hud.slip = c.slip; if (c.slip) R.sfx('slipstream'); } if (S.free) return; // clasificación
    const at = order.indexOf(S.focus), from = clamp(at - 2, 0, max(0, order.length - 5)), key = order.slice(from, from + 5).join() + from; if (hud.list !== key) { hud.list = key; $('#rcList').innerHTML = order.slice(from, from + 5).map((i, k) => '<li class="' + (i === S.focus ? 'me' : '') + '"><b>' + (from + k + 1) + '</b>' + esc(S.names[i].replace(' (CPU)', '')) + '</li>').join(''); }
  }
  function drawMap() { const T = S.g.T, xs = T.S.map((s) => s.x), zs = T.S.map((s) => s.z), x0 = min(...xs), x1 = max(...xs), z0 = min(...zs), z1 = max(...zs); map2d = { x0, z1, k: 1 / max(x1 - x0, z1 - z0), w: x1 - x0, h: z1 - z0, pts: T.S.filter((_, i) => i % 4 === 0) }; }
  const wide = {}; // ancho de cada nombre, medido una vez
  function paintTop(order, me) { // nombres sobre los coches y plano del circuito
    const cv = $('#rcTop'), x = cv.getContext('2d'), d = min(2, window.devicePixelRatio || 1), W = cv.width / d, H = cv.height / d, g = S.g; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
    const used = []; if (!S.over) for (const i of order) { const c = g.cars[i]; if (i === S.focus || c.gone) continue; const far = hypot(c.x - me.x, c.z - me.z); if (far > 70) continue; const p = G.project(c.x, c.y + 1.9, c.z); if (!p || p.x < 0.02 || p.x > 0.98 || p.y < 0.03 || p.y > 0.9) continue; const s = clamp(150 / p.w, 10, 15), name = S.names[i].replace(' (CPU)', ''); x.globalAlpha = clamp((70 - far) / 25, 0, 1) * 0.95; x.font = '800 ' + s + 'px "Barlow Condensed", Barlow, Arial, sans-serif'; const w = (wide[name] || (wide[name] = x.measureText(name).width / s)) * s + 12; if (used.some((u) => abs(u[0] - p.x * W) < (u[1] + w) / 2 && abs(u[2] - p.y * H) < s * 1.5)) continue; used.push([p.x * W, w, p.y * H]); x.fillStyle = 'rgba(6,12,34,.66)'; x.beginPath(); x.roundRect(p.x * W - w / 2, p.y * H - s * 0.75, w, s * 1.5, s * 0.5); x.fill(); x.fillStyle = '#fff'; x.fillText(name, p.x * W, p.y * H + 0.5); }
    x.globalAlpha = 1; const M = map2d, B = min(150, W * 0.24, H * 0.36), left = W - B - 18, top = 62, X = (px) => left + B * (M.x0 + max(M.w, M.h) / 2 + (M.w - max(M.w, M.h)) / 2 + (max(M.w, M.h)) / 2 - px) * M.k, Y = (pz) => top + (M.z1 - pz) * M.k * B; x.lineJoin = 'round'; for (const [w, col] of [[7, 'rgba(6,12,34,.6)'], [3.5, '#ffffff']]) { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); M.pts.forEach((s, k) => (k ? x.lineTo(X(s.x), Y(s.z)) : x.moveTo(X(s.x), Y(s.z)))); x.closePath(); x.stroke(); }
    if (S.ghost && S.phan) { x.beginPath(); x.arc(X(S.phan.x), Y(S.phan.z), 4, 0, 7); x.fillStyle = '#7fe6ff'; x.fill(); }
    for (const i of order.slice().reverse()) { const c = g.cars[i]; if (c.gone) continue; const mine = i === S.focus; x.beginPath(); x.arc(X(c.x), Y(c.z), mine ? 5.5 : 3.8, 0, 7); x.fillStyle = mine ? '#ffd21f' : i === order[0] ? '#ff3d6e' : '#36c9ff'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#0a1230'; x.stroke(); }
  }

  // ------------------------------------------------ controles
  const busy = () => !$('#modal').classList.contains('hidden');
  window.addEventListener('keydown', (e) => {
    if (app.screen !== 'race' || !S) return; if (e.code === 'Escape' || (e.code === 'KeyP' && !Controls.action('race', 'KeyP'))) { e.preventDefault(); if (S.over) return; if (busy()) Game.acts['race-resume'](); else pause(); return; } if (busy()) return;
    if (S.two) { const w = Controls.action('p1', e.code) ? 0 : Controls.action('p2', e.code) ? 1 : -1; if (w >= 0) { e.preventDefault(); keys2[w][Controls.action('p' + (w + 1), e.code)] = true; } if (e.code === 'Space') { e.preventDefault(); if (S.g.phase === 'count') skip(); } return; }
    const k = Controls.action('race', e.code); if (k && k !== 'clip') { e.preventDefault(); if (e.repeat) return; keys[k] = true; }
    if (e.code === 'Space' && S.g.phase === 'count') skip(); if (k === 'cam') camera(); if (k === 'reset') reset(); if (S.you < 0 && (k === 'left' || k === 'right')) S.follow = clamp(S.follow + (k === 'left' ? -1 : 1), 0, S.g.cars.length - 1);
  });
  window.addEventListener('keyup', (e) => { for (const w of [0, 1]) { const q = Controls.action('p' + (w + 1), e.code); if (q) keys2[w][q] = false; } const k = Controls.action('race', e.code); if (k) keys[k] = false; });
  window.addEventListener('blur', () => { for (const K of keys2) for (const k in K) K[k] = false; for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S && !S.online && !S.over && !app.paused && S.ready) pause(); });
  const skip = () => { if (!S.online && S.g.phase === 'count' && S.g.pt > Cars.COUNT) S.g.pt = Cars.COUNT; }, camera = () => { S.cam = (S.cam + 1) % 3; store('racecam', S.cam); }, reset = () => { const c = S.g.cars[S.you]; if (c && S.g.phase === 'go' && !c.fin && c.ghost <= 0) Cars.respawn(S.g.T, c); };
  root.addEventListener('pointerdown', (e) => { if (!S) return; const b = e.target.closest('[data-rk]'); if (b) { e.preventDefault(); touch[b.dataset.rk] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) { /* da igual */ } return; } if (!e.target.closest('button')) { skip(); if (S.you < 0) S.follow = (S.follow + 1) % S.g.cars.length; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(n, (e) => { const b = e.target.closest && e.target.closest('[data-rk]'); if (b) { touch[b.dataset.rk] = false; b.classList.remove('on'); } });
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const K = (a) => '<kbd translate="no">' + Controls.first('race', a) + '</kbd>';
  const help = () => (isTouch ? '<p>El coche acelera solo. Gira con ◀ ▶.</p><p><b>DERRAPE</b> en las curvas llena el nitro. <b>NITRO</b> te da un empujón.</p>' : '<p>' + K('gas') + ' acelerar · ' + K('brake') + ' frenar · ' + K('left') + ' ' + K('right') + ' girar</p><p>' + K('drift') + ' derrapar (llena el nitro) · ' + K('nitro') + ' nitro</p><p>' + K('cam') + ' cámara · ' + K('back') + ' mirar atrás · ' + K('reset') + ' volver a la pista</p><p>' + K('clip') + ' guardar un clip</p>');
  const paintHelp = () => { $('#rcHelp').innerHTML = help(); }; paintHelp(); Controls.onChange(paintHelp);
  function pause() {
    if (!S || S.over || !S.ready) return; if (!S.online) app.paused = true; const spec = S.you < 0;
    Game.showPanel('<div class="panel"><h2>' + (S.online ? 'Carrera en marcha' : 'Pausa') + '</h2><div class="rc-help">' + (S.two ? '<p>' + esc(S.names[0]) + ': ' + Controls.kbd('p1', 'u', 'd', 'l', 'r') + ' · ' + Controls.kbd('p1', 'x') + ' derrapar · ' + Controls.kbd('p1', 'c') + ' nitro</p><p>' + esc(S.names[1]) + ': ' + Controls.kbd('p2', 'u', 'd', 'l', 'r') + ' · ' + Controls.kbd('p2', 'x') + ' derrapar · ' + Controls.kbd('p2', 'c') + ' nitro</p>' : spec ? '<p>Cambia de coche con ← → o tocando la pantalla.</p>' : help()) + '</div><button class="btn primary" data-act="race-resume">Seguir</button>' + (S.online ? '' : '<button class="btn" data-act="race-again">Empezar de nuevo</button>') + '<button class="btn" data-act="race-cam">Cambiar cámara</button><button class="btn danger" data-act="' + (spec ? 'unspec' : S.online ? 'leave-match' : S.list ? 'race-giveup' : 'race-exit') + '">' + (spec ? 'Dejar de mirar' : 'Abandonar') + '</button></div>');
  }

  // ------------------------------------------------ elegir circuito
  const seg = (k, now, opts) => '<div class="seg">' + opts.map(([v, l]) => '<button type="button" class="' + (now === v ? 'on' : '') + '" data-rc="' + k + '" data-val="' + v + '" aria-pressed="' + (now === v) + '">' + l + '</button>').join('') + '</div>';
  // Amigos con una vuelta grabada en el circuito elegido.
  const palsOf = (map) => { const d = times && times.maps[map]; return d && d.mates ? d.mates.rows.filter((r) => r.g && r.u) : []; };
  function palRow() {
    if (!app.account) return '<p class="hint">Entra con tu cuenta y añade amigos para correr contra ellos.</p>'; if (!Cars.MAPS[cfg.map]) return '<p class="hint">Elige un circuito y verás qué amigos lo han corrido.</p>'; if (!times) return '<p class="hint">Buscando a tus amigos…</p>';
    const l = palsOf(cfg.map); if (!l.length) return '<p class="hint">Ningún amigo ha corrido aquí todavía. Pídele que entrene en este circuito.</p>'; if (!l.some((r) => r.u === cfg.pal)) cfg.pal = l[0].u;
    return '<div class="seg">' + l.slice(0, 12).map((r) => '<button type="button" class="' + (r.u === cfg.pal ? 'on' : '') + '" data-rc="pal" data-val="' + esc(r.u) + '" aria-pressed="' + (r.u === cfg.pal) + '"><b translate="no">' + esc(r.n) + '</b> ' + Cars.clock(r.t) + '</button>').join('') + '</div>';
  }
  let timesAt = 0;
  async function getTimes() {
    const r = await Game.api('account/laps', {}); times = r; timesAt = Date.now(); if (!app.account) return r;
    // Las vueltas de antes de que se guardara el recorrido: se manda ahora, si sigue en este dispositivo.
    for (const map of Cars.MAP_IDS) { const own = r.maps[map].all.me, o = store('ghost-' + map); if (own && !own.g && o && Array.isArray(o.p) && abs(round(o.t * 1000) / 1000 - own.t) < 0.0005) Game.api('account/lap', { map, t: o.t, p: o.p, name: app.name }).catch(() => {}); } return r;
  }
  async function dareGhost(user, map) { // carrera contra la mejor vuelta de un amigo
    try { const g = await Game.api('account/ghost', { user, map }); cfg.free = true; cfg.map = map; cfg.ghost = 2; cfg.pal = user; store('race', cfg); Game.hidePanel(); local({ free: true, map, sky: cfg.sky, pal: g }); } catch (e) { toast(e.message); }
  }
  function setup(free, other) {
    if (cfg.ghost === 2 && app.account && (free || (free == null && cfg.free)) && Date.now() - timesAt > 60000) { timesAt = Date.now(); getTimes().catch(() => { times = times || { maps: {} }; }).then(() => { if ($('#modal .rc-pals')) setup(); }); }
    if (free != null) mate = other || null;
    load().catch(() => {}); // al pulsar «¡A correr!» se volverá a intentar
    if (free != null) cfg.free = !!free; const f = cfg.free, maps = [['random', 'Sorpresa', 'Uno al azar'], ...Cars.MAP_IDS.map((id) => [id, Cars.MAPS[id].name, Cars.MAPS[id].text])];
    Game.showPanel('<div class="panel rc-setup"><h2>' + (mate ? 'Pantalla partida' : f ? 'Entrenar' : 'Contra la máquina') + '</h2><div class="rc-maps">' + maps.map(([id, n, s]) => '<button type="button" class="m-' + id + (cfg.map === id ? ' on' : '') + '" data-rc="map" data-val="' + id + '" aria-pressed="' + (cfg.map === id) + '">' + outline(id) + '<b>' + n + '</b><small>' + s + '</small></button>').join('') + '</div>' +
      (f ? '<div class="rc-row"><span>Fantasma</span>' + seg('ghost', cfg.ghost, [[1, 'Mi mejor vuelta'], [2, 'Un amigo'], [0, 'Ninguno']]) + '</div>' + (cfg.ghost === 2 ? '<div class="rc-row rc-pals"><span></span>' + palRow() + '</div>' : '') : (mate && !mate.more ? '' : '<div class="rc-row"><span>Rivales</span>' + seg('rivals', cfg.rivals, (mate ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 7]).map((n) => [n, n])) + '</div><div class="rc-row"><span>Dificultad</span>' + seg('diff', cfg.diff, [[1, 'Fácil'], [2, 'Normal'], [3, 'Difícil']]) + '</div>') + '<div class="rc-row"><span>Vueltas</span>' + seg('laps', cfg.laps, [[1, '1'], [2, '2'], [3, '3'], [5, '5']]) + '</div>') + '<div class="rc-row"><span>Tiempo</span>' + seg('sky', cfg.sky, [['random', 'Al azar'], ['dry', 'Seco'], ['rain', 'Lluvia']]) + '</div>' +
      '<div class="end-actions"><button class="btn primary" data-act="race-go">' + (f ? 'A la pista' : '¡A correr!') + '</button>' + (mate ? '' : '<button class="btn" data-act="race-times">🏆 Mejores tiempos</button>') + '<button class="btn ghost" data-act="race-close">Cerrar</button></div></div>'); if (window.Icons) Icons.sweep($('#modal'));
  }
  // ------------------------------------------------ mejores tiempos: todos o solo tus amigos
  let times = null, tm = { map: 'city', who: 'all' };
  function board() {
    const seen = $('#modal .rc-times'), d = times && times.maps[tm.map], v = d && (tm.who === 'all' ? d.all : d.mates), row = (r) => '<li class="' + (r.me ? 'me' : '') + '"><b><i class="p' + r.pos + '">' + r.pos + '.º</i></b><span translate="no">' + esc(r.n) + '</span><em>' + Cars.clock(r.t) + '</em>' + (r.u && r.g ? '<button type="button" class="rc-dare" data-act="race-dare" data-user="' + esc(r.u) + '" data-map="' + tm.map + '" aria-label="Correr contra ' + esc(r.n) + '">A correr</button>' : '') + '</li>';
    const list = !times ? '<p class="hint">Cargando…</p>' : times.error ? '<p class="hint">' + esc(times.error) + '</p>' : tm.who === 'mates' && !v ? '<p class="hint">Inicia sesión y añade amigos para ver aquí sus tiempos.</p>' : !v.rows.length ? '<p class="hint">Nadie ha marcado un tiempo todavía. ¡Sé el primero!</p>' : '<ol class="rc-table">' + v.rows.map(row).join('') + (v.me && v.me.pos > v.rows.length ? row(v.me) : '') + '</ol>';
    const html = '<h2>Mejores tiempos</h2><div class="rc-row"><span>Circuito</span>' + tab('map', tm.map, Cars.MAP_IDS.map((id) => [id, Cars.MAPS[id].name])) + '</div><div class="rc-row"><span>Mostrar</span>' + tab('who', tm.who, [['all', 'Todos'], ['mates', 'Mis amigos']]) + '</div>' + list + '<p class="hint">Cuenta tu mejor vuelta entrenando en cada circuito.</p><div class="end-actions"><button class="btn primary" data-act="race-train">Entrenar aquí</button><button class="btn ghost" data-act="race-close">Cerrar</button></div>';
    if (seen) seen.innerHTML = html; else Game.showPanel('<div class="panel rc-setup rc-times">' + html + '</div>'); if (window.Icons) Icons.sweep($('#modal'));
  }
  const tab = (k, now, opts) => seg(k, now, opts).replace(/data-rc=/g, 'data-rt=');
  $('#modal').addEventListener('click', (e) => { const b = e.target.closest('[data-rt]'); if (!b) return; tm[b.dataset.rt] = b.dataset.val; board(); const again = $('#modal [data-rt="' + b.dataset.rt + '"][data-val="' + b.dataset.val + '"]'); if (again) again.focus(); });
  function openTimes() { times = null; if (Cars.MAPS[cfg.map]) tm.map = cfg.map; $('#modal').innerHTML = ''; board(); getTimes().then(() => {}, (e) => { times = { maps: {}, error: e.message }; }).then(() => { if ($('#modal .rc-times')) board(); }); }
  function outline(id) { if (id === 'random') return '<svg viewBox="0 0 100 70" aria-hidden="true"><text x="50" y="52" text-anchor="middle" font-size="48" font-weight="800" fill="#fff">?</text></svg>'; const T = Cars.track(id), xs = T.S.map((s) => s.x), zs = T.S.map((s) => s.z), x1 = max(...xs), z1 = max(...zs), w = x1 - min(...xs), h = z1 - min(...zs), k = min(84 / w, 56 / h); return '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M' + T.S.filter((_, i) => i % 9 === 0).map((s) => (50 + (x1 - w / 2 - s.x) * k).toFixed(1) + ' ' + (35 + (z1 - h / 2 - s.z) * k).toFixed(1)).join('L') + 'Z" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>'; }
  $('#modal').addEventListener('click', (e) => { const b = e.target.closest('[data-rc]'); if (!b) return; const v = b.dataset.val; cfg[b.dataset.rc] = b.dataset.rc !== 'pal' && /^\d+$/.test(v) ? +v : v; store('race', cfg); const k = b.dataset.rc; setup(); const again = $('#modal [data-rc="' + k + '"][data-val="' + v + '"]'); if (again) again.focus(); });
  Object.assign(Game.acts, {
    'race-dare'(el) { if (el.disabled) return; el.disabled = true; dareGhost(el.dataset.user, el.dataset.map).then(() => { el.disabled = false; }); },
    'race-go'() { if (cfg.free && cfg.ghost === 2 && app.account && Cars.MAPS[cfg.map] && palsOf(cfg.map).some((r) => r.u === cfg.pal)) return dareGhost(cfg.pal, cfg.map); local(cfg.free ? { free: true, map: cfg.map, sky: cfg.sky } : { map: cfg.map, rivals: cfg.rivals, diff: cfg.diff, laps: cfg.laps, sky: cfg.sky, two: mate }); Game.hidePanel(); }, 'race-close'() { if (S) Game.exitToMenu(); else Game.hidePanel(); }, 'race-setup'() { setup(false); }, 'race-times'() { openTimes(); }, 'race-train'() { cfg.free = true; cfg.map = tm.map; store('race', cfg); setup(true); },
    'race-resume'() { Game.hidePanel(); app.paused = false; }, 'race-again'() { const o = S && S.opts; Game.hidePanel(); if (o) local(o); }, 'race-exit'() { Game.exitToMenu(); }, 'race-pause'() { pause(); }, 'race-cam'() { if (S) camera(); Game.acts['race-resume'](); },
    'race-cup'() { const r = S.rank; Game.ltAfterRace(r); }, 'race-giveup'() { const l = S.list.slice(1).sort(() => Math.random() - 0.5).concat(0); app.paused = false; Game.ltAfterRace(l); },
  });
  const sel = $('#raceQ'); if (sel) { const q = store('raceq'); sel.value = Number.isInteger(q) ? String(q) : '-1'; sel.addEventListener('change', () => { store('raceq', +sel.value); if (G) { G.quality(level()); shot = ''; } }); }

  // ------------------------------------------------ carrera en marcha para el anuncio
  // `shot`: 'grid' la salida, 'chase' detrás de un coche con nitro, 'air' desde arriba y 'rain' con lluvia. Devuelve false si el 3D aún no está o no se puede.
  let D = null;
  function demo(cv, plan, u, dt) {
    if (!cv) { D = null; return false; } if (S || !can()) return false; const g3 = engine(); if (!g3 || G.lost) return false; const rain = plan === 'rain';
    if (!D) {
      const n = isTouch ? 8 : 14, names = NAMES.slice(0, n), look = names.map((q, i) => Shop.carLook(i ? Shop.botCar(q + i) : app.customization)), g = Cars.create({ map: 'coast', cars: n, laps: 99, rain: false, seed: 7, you: 0, grid: [...names.keys()].reverse(), level: names.map((_, i) => (i ? 2 + (i % 3) : 4)) });
      while (g.phase === 'count') Cars.step(g, Cars.DT); for (let i = 0; i < 40; i++) Cars.step(g, Cars.DT); g.ev = []; D = { g, look, last: [], acc: 0, focus: 0, camYaw: null };
    }
    const key = 'demo' + (rain ? 1 : 0); if (shot !== key) { g3.quality(auto < 0 ? -1 : isTouch ? 0 : 1); g3.world('coast', rain); shot = key; }
    const g = D.g, list = []; g.wet = rain; D.acc = min(0.1, D.acc + dt); while (D.acc >= Cars.DT) { D.acc -= Cars.DT; Cars.step(g, Cars.DT); g.ev = []; } dt = max(0.001, dt);
    S = D; try { g.cars.forEach((o, i) => { const s = g.T.S[o.i], ov = Cars.speed(o); o.spin = ((o.spin || 0) + ov * dt / 0.35) % (PI * 2); o.lean = (o.lean || 0) + (clamp(o.st * ov * 0.0011, -0.055, 0.055) - (o.lean || 0)) * min(1, dt * 7); if (plan === 'chase' && i === D.focus && o.nitro < 0.3) o.nitro = 1; effects(o, i, D.look[i], dt); list.push({ x: o.x, y: o.y, z: o.z, h: o.h, pitch: s.g * cos(o.h - s.h), roll: -o.lean, spin: o.spin, steer: o.st, brake: o.inp.brake, look: D.look[i] }); }); } finally { S = null; }
    const c = g.cars[D.focus], v = Cars.speed(c), way = abs(v) > 6 ? Math.atan2(c.vx, c.vz) : c.h; if (D.camYaw == null) D.camYaw = way; D.camYaw += wrapA(way - D.camYaw) * (1 - exp(-dt * 6)); const tall = cv.height > cv.width, side = plan === 'grid' ? PI - 0.5 + u * 0.16 : plan === 'air' ? 0.5 + u * 0.1 : plan === 'rain' ? 0.12 : 0, far = plan === 'grid' ? 8.5 : plan === 'air' ? 19 : 6.6, high = plan === 'grid' ? 2.3 : plan === 'air' ? 10 : 2.1, yaw = D.camYaw + side;
    const p = [c.x - sin(yaw) * far, c.y + high, c.z - cos(yaw) * far]; p[1] = max(p[1], Cars.locate(g.T, p[0], p[2], c.i, 14).y + 0.9); const ahead = plan === 'chase' || plan === 'rain' ? 5 : 0, k = min(1, Math.sqrt((isTouch ? 420000 : 900000) / (cv.width * cv.height)));
    const seen = list.filter((q) => hypot(q.x - p[0], q.z - p[2]) > 5.5); // que ningún coche tape la cámara
    g3.size(round(cv.width * k), round(cv.height * k)); g3.render({ cam: { p, t: [c.x + sin(D.camYaw) * ahead, c.y + 1, c.z + cos(D.camYaw) * ahead], fov: (plan === 'chase' ? 1.15 : 0.95) * (tall ? 1.18 : 1), vel: [c.vx, 0, c.vz] }, cars: seen, me: list[D.focus], t: performance.now() / 1000, dt, speed: plan === 'chase' ? 0.5 : 0.15, plane: c.y, lens: 0 });
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(glCv, 0, 0, cv.width, cv.height); return true;
  }
  // ------------------------------------------------ un clip de una carrera
  // `a` y `b` son los dos fotogramas guardados entre los que toca pintar y `u` cuánto falta para el segundo. Devuelve false si el 3D no está listo.
  let V = null;
  function film(cv, c, a, b, u, span, dt, close) {
    if (!cv) { V = null; return false; } if (S || !can()) return false; const g3 = engine(); if (!g3 || G.lost) return false; if (c.film.circuit && !Cars.MAPS[c.film.map]) Circuit.use(c.film.circuit, c.film.map); const map = Cars.MAPS[c.film.map] ? c.film.map : 'city', wet = !!c.film.wet, key = 'clip' + map + (wet ? 1 : 0);
    if (!V || V.c !== c) V = { c, last: [], camYaw: null, focus: clamp(c.film.you, 0, a.c.length - 1), g: { T: Cars.track(map), wet, cars: a.c.map(() => ({ inp: {} })) } };
    if (shot !== key) { g3.quality(auto < 0 ? -1 : isTouch ? 0 : 1); g3.world(map, wet); shot = key; } const g = V.g, list = [], k = max(0.016, span), jump = g.cars[V.focus].x != null && hypot(g.cars[V.focus].x - a.c[V.focus][0], g.cars[V.focus].z - a.c[V.focus][1]) > 12; if (jump) { V.camYaw = null; V.last = []; }
    S = V; try {
      a.c.forEach((q, i) => {
        const w = b.c[i], o = g.cars[i], far = hypot(w[0] - q[0], w[1] - q[1]) > 12, m = far ? 0 : u; o.x = q[0] + (w[0] - q[0]) * m; o.z = q[1] + (w[1] - q[1]) * m; o.h = q[2] + wrapA(w[2] - q[2]) * m; o.vx = far ? 0 : (w[0] - q[0]) / k; o.vz = far ? 0 : (w[1] - q[1]) / k; o.st = q[4] + (w[4] - q[4]) * m; o.inp.brake = q[5] & 1; o.boost = !!(q[5] & 2); o.drift = q[5] & 4 ? 1 : 0; o.lat = o.vx * cos(o.h) - o.vz * sin(o.h);
        const at = Cars.locate(g.T, o.x, o.z, o.i, o.i == null ? undefined : 14), s = g.T.S[at.i], ov = Cars.speed(o); o.i = at.i; o.y = at.y; o.spin = ((o.spin || 0) + ov * dt / 0.35) % (PI * 2); o.lean = (o.lean || 0) + (clamp(o.st * ov * 0.0011, -0.055, 0.055) - (o.lean || 0)) * min(1, dt * 7);
        if (dt > 0.002) effects(o, i, c.film.info[i].look, dt); const car = { x: o.x, y: o.y, z: o.z, h: o.h, pitch: s.g * cos(o.h - s.h) + (o.inp.brake && ov > 5 ? -0.018 : o.boost ? 0.02 : 0), roll: -o.lean, spin: o.spin, steer: o.st, brake: o.inp.brake, look: c.film.info[i].look }; if (i === V.focus) V.me = car; if (!(q[5] & 8)) list.push(car);
      });
    } finally { S = null; }
    const o = g.cars[V.focus], v = Cars.speed(o), way = abs(v) > 6 ? Math.atan2(o.vx, o.vz) : o.h; if (V.camYaw == null) V.camYaw = way; V.camYaw += wrapA(way - V.camYaw) * (1 - exp(-dt * 6)); const yaw = V.camYaw + (close ? 0.62 : 0), far = close ? 5.2 : 6.8, ahead = close ? 1 : 5;
    const p = [o.x - sin(yaw) * far, o.y + (close ? 1.35 : 2.2), o.z - cos(yaw) * far]; p[1] = max(p[1], Cars.locate(g.T, p[0], p[2], o.i, 14).y + 0.7); const sharp = min(1, Math.sqrt((isTouch ? 420000 : 900000) / (cv.width * cv.height)));
    g3.size(round(cv.width * sharp), round(cv.height * sharp)); g3.render({ cam: { p, t: [o.x + sin(V.camYaw) * ahead, o.y + 1, o.z + cos(V.camYaw) * ahead], fov: close ? 0.95 : 1.12, vel: [o.vx, 0, o.vz] }, cars: list.filter((q) => q === V.me || hypot(q.x - p[0], q.z - p[2]) > 4), me: V.me, t: performance.now() / 1000, dt: max(0.001, dt), speed: o.boost ? 0.5 : 0.15, plane: o.y, lens: 0 });
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(glCv, 0, 0, cv.width, cv.height); return true;
  }
  window.Race = { two: () => !!(S && S.two), getTimes, palsOf, load, outline, demo, film, local, online, snap, end, stop, frame, setup, studio, side, can, song: () => ({ song: 'race', heat: S && S.you >= 0 && S.g.laps > 1 && S.g.cars[S.you].lap === S.g.laps - 1 ? 1 : 0, duck: false, level: S && (app.paused || S.over) ? 0.35 : 0.55 }), get state() { return S; }, get engine() { return G; } };
})();
