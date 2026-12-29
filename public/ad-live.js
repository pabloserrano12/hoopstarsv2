/* Los vídeos del anuncio. No son archivos: son partidos de verdad jugados por la máquina con el mismo motor del juego.
   Se juega por detrás hasta que sale una buena jugada (un gol, un mate, un remate), se guarda y se enseña a tamaño completo.
   Las carreras se corren en el momento, en 3D (Race.demo). */
(function () {
  'use strict';
  const { R } = Game, STEP = 1 / 60, TAIL = 1.15, SLOW = 0.42, AROUND = 0.2; // cámara lenta: 0,2 s antes y después del momento bueno
  const REST = AROUND * 2 * (1 / SLOW - 1), FLASH = 0.16;
  const engineOf = (sport) => (sport === 'football' ? FootballSim : sport === 'volley' ? VolleySim : Sim);
  let cast = null; // quién sale: (n) => fichas de los jugadores; lo pone el anuncio

  // Cada toma: deporte, cuánta gente, qué jugada se busca y cuánto dura en pantalla.
  const TAKES = {
    goal: { sport: 'football', n: 6, s: 4.2, hit: (e) => e.e === 'score' },
    army: { sport: 'football', n: 32, s: 2.4, from: 5 },
    rally: { sport: 'volley', n: 4, s: 3.2, hit: (e) => e.e === 'score' && e.hot && !e.special },
    spike: { sport: 'volley', n: 2, s: 3.6, hit: (e) => e.e === 'score' && e.special, full: true },
    dunk: { sport: 'basketball', n: 2, s: 2.6, venue: 'beach', hit: (e) => e.e === 'score' && e.dunk },
    heads: { sport: 'basketball', n: 4, s: 2.1, venue: 'rooftop', mode: 'bighead', hit: (e) => e.e === 'score' },
    moon: { sport: 'basketball', n: 2, s: 2.1, venue: 'space', mode: 'moon', hit: (e) => e.e === 'score' },
    boss: { sport: 'basketball', n: 2, s: 3, boss: 'golem', hit: (e) => e.e === 'strike' || e.e === 'hurt' },
  };
  const tapes = {};
  const calmBall = (s) => !s.sp && !s.cn; // sin planos especiales a mitad de la toma

  // En el fútbol solo van a por el balón los dos más cercanos de cada equipo: los demás guardan su sitio, abiertos por el campo.
  function formation(g, k) {
    const p = g.players[k], b = g.ball, mates = g.players.filter((q) => q.side === p.side); if (b.owner === k) return false; const d = (q) => Math.hypot(q.x - b.x, q.y - b.y); if (mates.filter((q) => d(q) < d(p)).length < 1) return false;
    const n = mates.length, m = mates.indexOf(p), rows = Math.max(1, Math.round(Math.sqrt(n * 0.8))), cols = Math.ceil(n / rows), c = Math.floor(m / rows), r = m % rows, dir = p.side ? -1 : 1, W = FootballSim.W, H = FootballSim.H;
    const tx = W / 2 + (b.x - W / 2) * 0.55 + dir * ((c + 0.5) / cols - 0.42) * W * 0.62, ty = H * (0.36 + 0.52 * (r + 0.5) / rows) + (b.y - H * 0.6) * 0.25 + (c % 2 ? 14 : -14); FootballSim.setInput(p.inp, { l: tx < p.x - 14, r: tx > p.x + 14, u: ty < p.y - 12, d: ty > p.y + 12 }); return true;
  }
  // Juega y graba. Es un generador para repartir el trabajo entre fotogramas y no parar el dibujo.
  function* shoot(name) {
    const T = TAKES[name], E = engineOf(T.sport), before = Math.max(0.6, T.s - TAIL - REST), room = Math.round((before + T.s) / STEP); let best = null;
    for (let go = 0; go < 6 && !best; go++) {
      let info = cast(T.n), world = null, rules, venue = T.venue || 'arena', boss = null;
      if (T.boss) { boss = Bosses.BY_ID ? Bosses.BY_ID[T.boss] : Bosses.LIST.find((b) => b.id === T.boss); const o = Bosses.setup(boss, info[0]); info = [info[0], o.foe]; rules = o.rules; world = World.create(o.world); venue = boss.venue; }
      const g = E.createGame({ duration: 9999, players: info, countdown: 0.02, mode: T.mode || '', rules, world, noCine: true }); if (boss) g.world.setBoss(g, boss);
      const ai = info.map((_, i) => E.newAI(i < info.length / 2 ? 3 : 2)); if (T.full) g.players[0].m = 100;
      const spread = T.sport === 'football' && formation; const film = []; let at = -1, t = 0;
      for (let i = 0; i < 60 * 70; i++) {
        ai.forEach((a, k) => { if (!spread || !spread(g, k)) E.aiStep(g, k, a, E.DT || STEP); }); E.step(g, E.DT || STEP); t += STEP; const ev = g.ev; g.ev = []; if (T.full && i % 240 === 0 && at < 0) g.players[0].m = 100;
        if (g.phase === 'countdown') continue; film.push({ s: E.snapshot(g), ev }); if (at < 0 && film.length > room) film.shift();
        if (at < 0 && t > (T.from || before + 0.3) && (T.hit ? ev.some(T.hit) && (T.sport !== 'basketball' || T.boss || film.every((f) => calmBall(f.s))) : true)) at = film.length - 1;
        if (at >= 0 && film.length - at > (T.s + 0.5) / STEP) { best = { name, T, info, venue, film, at }; break; }
        if (i % 12 === 11) yield;
      }
      if (!best && film.length > room - 1 && go === 5) best = { name, T, info, venue, film, at: Math.floor(film.length / 2) }; // sin suerte: un rato cualquiera del partido
    }
    tapes[name] = best;
  }

  // ---- cola de grabación
  let queue = [], job = null;
  function prepare(names, ms) {
    const end = performance.now() + ms; for (const n of names) if (!tapes[n] && !queue.includes(n) && !(job && job.name === n)) queue.push(n);
    while (performance.now() < end) { if (!job) { const name = queue.shift(); if (!name) return true; job = { name, run: shoot(name) }; } try { if (job.run.next().done) job = null; } catch (e) { console.error('Toma', job.name, e); tapes[job.name] = null; TAKES[job.name].bad = true; job = null; } }
    return false;
  }
  const rush = (name) => { queue = [name].concat(queue.filter((n) => n !== name)); if (job && job.name !== name) { queue.push(job.name); job = null; } }; // la que toca ahora, primero

  // ---- proyector
  const colorOf = (info, side) => R.teamColors(info[side * (info.length / 2)] || info[0]).c1;
  function sound(tp, e) {
    const sp = tp.T.sport; if (sp === 'basketball') { const who = (p) => tp.info[p], c = { color: (side) => colorOf(tp.info, side), animation: (p, kind, i) => (who(p) && who(p).animations ? Sim.packAnimation(who(p).animations.pack, kind, i, p) : null) }; R.onEvent(e, c); } else Game.playEvent(e, sp);
  }
  // `u`: segundos de toma ya vistos. Devuelve en qué fotograma de la película va, con la cámara lenta del momento bueno.
  function frameAt(tp, u) {
    if (!tp.T.hit) return tp.at + u / STEP; const lead = Math.min(tp.at * STEP, Math.max(0.6, tp.T.s - TAIL - REST)), a = lead - AROUND, slow = AROUND * 2 / SLOW;
    const game = u < a ? u : u < a + slow ? a + (u - a) * SLOW : a + AROUND * 2 + (u - a - slow); return tp.at + (game - lead) / STEP;
  }
  // Cámara de cerca en el baloncesto: entre el balón y quien hace la jugada.
  function close(tp, f) { const s = tp.film[f].s, b = s.b, z = tp.T.boss ? 1.25 : tp.T.mode === 'moon' ? 1.3 : 1.5; let near = s.p[0]; for (const p of s.p) if (Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(near.x - b.x, near.y - b.y)) near = p; return { cx: b.x * 0.6 + near.x * 0.4, cy: Math.max(250, Math.min(400, b.y * 0.35 + 250)), z }; }
  let on = { tp: null, k: 0 };
  function project(cv, tp, u, dt, quiet, still) {
    const x = cv.getContext('2d'), w = cv.width, h = cv.height, V = R.view, keep = Object.assign({}, V), was = R.quiet, f = Math.max(0, Math.min(tp.film.length - 1, Math.floor(still ? tp.at - 3 : frameAt(tp, u))));
    if (!quiet && (on.tp !== tp || f < on.k)) { on = { tp, k: f }; R.resetFx(); }
    Object.assign(V, { pad: 0, right: 0, demo: false, hd: 1 }, tp.cam || {}); R.quiet = quiet ? 2 : 1;
    try {
      if (tp.T.sport === 'volley') V.win = 500; // en vertical, más cerca y más abajo: aquí no hay botones que lo tapen
      R.setView(w, h, 1); if (tp.T.sport === 'volley' && V.portrait) V.yo += V.VH * 0.12; if (!quiet) { for (let i = on.k + 1; i <= f; i++) for (const e of tp.film[i].ev) sound(tp, e); on.k = f; R.fx.stop = 0; }
      const v = { s: tp.film[f].s, info: tp.info, you: -1, t: f * STEP, venue: tp.venue, clean: true, sport: tp.T.sport }; if (tp.T.sport === 'basketball' && w > h) { v.focus = close(tp, f); V.hd = v.focus.z; } x.save(); (tp.T.sport === 'basketball' ? R : engineOf(tp.T.sport)).drawScene(x, v, Math.max(0.001, dt)); x.restore();
    } finally { tp.cam = { fx: V.fx, win: V.win }; Object.assign(V, { hd: 1 }, keep); R.quiet = was; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; }
  }
  function waiting(cv, t) { // mientras no está lista la toma
    const x = cv.getContext('2d'), w = cv.width, h = cv.height, g = x.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#22458f'); g.addColorStop(1, '#0a1230'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ffd34d'; x.lineWidth = Math.max(4, w * 0.008); x.lineCap = 'round'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) * 0.07, t * 5, t * 5 + 4.2); x.stroke();
  }
  const cut = (cv, u) => { if (u > FLASH) return; const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1 - u / FLASH; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.globalAlpha = 1; };
  // Pinta la toma `name` en el segundo `u`. `still`: una sola imagen, para quien pide menos movimiento.
  function show(cv, name, u, dt, still) {
    const tp = tapes[name]; if (!tp) { if (!TAKES[name].bad) { rush(name); prepare([name], still ? 1500 : 12); } if (!tapes[name]) waiting(cv, u); return !!tapes[name] && show(cv, name, u, dt, still); }
    project(cv, tp, u, dt, false, still); if (!still) cut(cv, u); return true;
  }

  // ---- cuatro pantallas a la vez, una por deporte: se marcan y se desmarcan como en los ajustes del grupo
  const WALL = [['basketball', 'dunk'], ['football', 'goal'], ['volley', 'rally'], ['race', null]], small = []; let turn = 0;
  function wall(cv, t, dt, still) {
    const x = cv.getContext('2d'), W = cv.width, H = cv.height, g = Math.max(4, Math.round(W * 0.008)), w = Math.floor((W - g * 3) / 2), h = Math.floor((H - g * 3) / 2), n = turn++ % 2; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0a1230'; x.fillRect(0, 0, W, H);
    WALL.forEach(([id, take], i) => {
      let c = small[i]; if (!c) c = small[i] = document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; c.old = false; }
      if (!c.old || i % 2 === n) { // cada pantalla, en un fotograma sí y otro no
        if (take) { if (still && !tapes[take]) { rush(take); prepare([take], 1500); } const tp = tapes[take]; if (tp) { project(c, tp, still ? 0 : t % tp.T.s, dt * 2, true, still); c.old = true; } else waiting(c, t); } else if (Race.demo(c, 'grid', t + 2, dt * 2)) c.old = true; else waiting(c, t);
      }
      // En el segundo 1,5 se quitan las carreras, en el 2,1 el fútbol, y luego vuelven los dos.
      const off = !still && ((id === 'race' && t > 1.4 && t < 3.3) || (id === 'football' && t > 2 && t < 3)), a = g + (i % 2) * (w + g), b = g + (i >> 1) * (h + g), k = Math.min(w / 290, h / 190), L = Sports.LIST[id];
      x.drawImage(c, a, b); if (off) { x.fillStyle = 'rgba(8,12,34,.78)'; x.fillRect(a, b, w, h); }
      x.save(); x.translate(a + 10 * k, b + h - 46 * k); x.scale(k, k); x.font = 'italic 800 24px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; const tw = x.measureText(L.name).width; x.fillStyle = off ? '#39425e' : '#1b78f0'; x.beginPath(); x.roundRect(0, 0, tw + 58, 36, 9); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(7, 7, 22, 22, 5); x.fill();
      if (!off) { x.strokeStyle = '#1b78f0'; x.lineWidth = 4.4; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(12, 18); x.lineTo(17, 23.5); x.lineTo(25, 12.5); x.stroke(); } x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(L.name, 40, 27); x.restore();
    });
  }
  const forget = () => { queue = []; job = null; on = { tp: null, k: 0 }; small.length = 0; for (const k in tapes) delete tapes[k]; R.resetFx(); if (window.Race && Race.demo) Race.demo(null); };
  window.AdLive = { TAKES, prepare, show, wall, forget, setCast: (f) => { cast = f; }, ready: (n) => !!tapes[n] };
})();
