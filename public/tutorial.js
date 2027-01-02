/* Tutorial jugable: ocho lecciones cortas sobre la pista, con un entrenador que reacciona a lo que haces.
   Y el recorrido de quien entra por primera vez (TOUR): algo de cada deporte, en un minuto. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game, REWARD = 200;
  const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const key = (k, t, set) => (touch ? '<b class="tb">' + t + '</b>' : '<kbd translate="no">' + Controls.first(set || 'ball', k) + '</kbd>');
  const hoop = Sim.HOOPS[0];
  // Lo que hace el rival: quieto, con el balón o tirando para que lo tapones.
  const mine = (g) => { if (g.phase === 'play' && g.ball.held === 1) { Sim.giveBall(g, 0); g.players[1].x = 860; } };
  const parked = (g, x) => { const r = g.players[1]; r.x += Math.max(-4, Math.min(4, x - r.x)); r.vx = 0; Sim.setInput(r.inp, {}); };
  const STEPS = [
    { title: 'Muévete', goal: 2, unit: 'zonas', btn: 'pad', text: () => 'Usa ' + (touch ? key('', 'el mando de la izquierda') : key('l') + ' ' + key('r')) + ' y pisa las zonas marcadas.',
      init: (st) => { st.zone = 560; }, tick: (g, st) => { mine(g); parked(g, 900); if (Math.abs(g.players[0].x - st.zone) < 34) { st.hit(); st.zone = 180; } }, zone: (st) => st.zone },
    { title: 'Corre', goal: 2, unit: 'carreras', btn: 'pad', text: () => (touch ? 'Dale dos toques rápidos al mando' : 'Pulsa dos veces seguidas ' + key('r') + ' o ' + key('l')) + ' para salir disparado.', tick: (g) => { mine(g); parked(g, 900); }, ev: (e, g, st) => { if (e.e === 'dash' && e.p === 0) st.hit(); } },
    { title: 'Tira a canasta', goal: 2, unit: 'canastas', btn: 'u', text: () => 'Mantén ' + key('u', 'TIRO') + ' y <em>suéltalo cuando la marca pise lo verde</em>. En el verde entra siempre.',
      init: (st, g) => { g.players[0].x = 620; }, tick: (g) => { mine(g); parked(g, 200); }, ev: (e, g, st) => { if (e.e === 'score' && e.p === 0 && !e.dunk) st.hit(); else if (e.e === 'score' && e.dunk) st.say('Eso ha sido un mate. Prueba a tirar desde más lejos.'); else if (e.e === 'shot' && e.p === 0) st.shots = (st.shots || 0) + 1; } },
    { title: 'Haz un mate', goal: 1, unit: 'mate', btn: 'u', text: () => 'Acércate al aro de la derecha y pulsa ' + key('u', 'MATE') + ' cuando estés pegado.', init: (st, g) => { g.players[0].x = 520; }, tick: (g) => { mine(g); parked(g, 200); }, zone: () => hoop.cx - 90,
      ev: (e, g, st) => { if (e.e === 'score' && e.dunk && e.p === 0) st.hit(); else if (e.e === 'shot' && e.p === 0) st.say('Aún estabas lejos: métete en la zona marcada.'); } },
    { title: 'Engaña', goal: 1, unit: 'amago', btn: 'd', text: () => 'Con el balón, pulsa ' + key('d', 'AMAGO') + '. El rival salta… y tú tiras solo.', tick: (g) => { mine(g); parked(g, g.players[0].x + 80); }, ev: (e, g, st) => { if (e.e === 'fake' && e.p === 0) { g.players[1].vy = -560; g.players[1].ground = false; st.hit(); } } },
    { title: 'Roba el balón', goal: 1, unit: 'robo', btn: 'x', text: () => 'Ponte cara a cara y pulsa ' + key('x', 'ROBAR') + '. Si fallas, te quedas parado un momento.', init: (st, g) => { Sim.giveBall(g, 1); },
      tick: (g) => { if (g.phase === 'play' && g.ball.held !== 1) Sim.giveBall(g, 1); parked(g, 520); g.players[0].stats = Object.assign({}, g.players[0].stats, { steal: 1.7 }); }, ev: (e, g, st) => { if (e.e === 'steal' && e.p === 0) st.hit(); } },
    { title: 'Pon un tapón', goal: 1, unit: 'tapón', btn: 'u', text: () => 'El rival va a tirar. Pégate a él y pulsa ' + key('u', 'SALTAR') + ' <em>cuando salte</em>.',
      init: (st, g) => { st.wait = 1.8; Sim.giveBall(g, 1); }, tick: (g, st, dt) => {
        const r = g.players[1], p = g.players[0]; if (g.phase !== 'play') return;
        if (g.ball.held !== 1 && !r.shoot && (g.ball.held === 0 || !g.ball.flight)) { Sim.giveBall(g, 1); st.wait = 1.5; }
        if (r.ground && !r.shoot) { r.x += Math.max(-4, Math.min(4, 420 - r.x)); r.vx = 0; }
        if (r.ball && Math.abs(p.x - r.x) < 110) st.wait -= dt;
        // Suelta tarde y fuera del verde, para que se pueda taponar.
        const go = r.shoot ? (r.shoot.aim || 0) < 0.93 : st.wait <= 0; Sim.setInput(r.inp, { u: go }); if (r.shoot && r.shoot.rel) st.wait = 1.5;
        p.stats = Object.assign({}, p.stats, { block: 1.5 });
      }, ev: (e, g, st) => { if (e.e === 'block' && e.p === 0) st.hit(); else if (e.e === 'shot' && e.p === 1) { st.tries = (st.tries || 0) + 1; if (st.tries >= 5) { st.say('Es difícil. Ya le cogerás el punto.'); st.hit(); } else st.say(['Casi. Espera a que despegue.', 'Más cerca de él.', 'Salta justo después que el rival.'][st.tries % 3]); } } },
    { title: 'Tu superpoder', goal: 1, unit: 'poder', btn: 'z', text: () => 'Con la barra SUPER llena y el balón, pulsa ' + key('z', 'SUPER') + '. ¡Disfruta!', init: (st, g) => { Sim.giveBall(g, 0); g.players[0].x = 480; }, tick: (g) => { if (!g.special) mine(g); if (!g.special) parked(g, 640); }, ev: (e, g, st) => { if (e.e === 'special_start' && e.p === 0) st.done = 1; if (e.e === 'score' && st.done) st.hit(); } },
  ];
  // ---- El primer tutorial: sale solo al entrar. Una canasta, un robo y una prueba corta de cada uno de los otros cuatro deportes, con Boti.
  const foot = (g, free) => { const p = g.players[0], b = g.ball; g.players[1].x = 150; g.players[1].y = 120; if (g.phase === 'play' && (b.owner === 1 || free > 3)) { b.owner = 0; b.vx = b.vy = 0; b.x = p.x + 20; b.y = p.y + 10; } };
  const toss = (g) => { const p = g.players[0]; g.serve = null; p.x = Math.max(300, Math.min(400, p.x)); g.touch = { side: 0, n: 0 }; Object.assign(g.ball, { x: p.x + 14, y: 250, vx: 0, vy: -470, last: -1, hot: 0, sp: 0, free: 0.2, sv: 0, wall: 0 }); };
  const TOUR = [
    { sport: 'basketball', title: 'Mete una canasta', goal: 1, btn: 'u', text: () => 'Mantén ' + key('u', 'TIRO') + ' y <em>suéltalo cuando la marca pise lo verde</em>.', init: (st, g) => { g.players[0].x = 640; Sim.giveBall(g, 0); }, tick: (g) => { mine(g); parked(g, 200); },
      ev: (e, g, st) => { if (e.e === 'score' && e.p === 0) st.hit(); else if (e.e === 'shot' && e.p === 0 && (st.shots = (st.shots || 0) + 1) > 1) st.say('Tu canasta es la de la derecha. Suelta justo en lo verde.'); } },
    { sport: 'basketball', title: 'Roba el balón', goal: 1, btn: 'x', text: () => 'Pégate a tu rival y pulsa ' + key('x', 'ROBAR') + '.', init: (st, g) => { Sim.giveBall(g, 1); }, tick: STEPS[5].tick, ev: STEPS[5].ev },
    { sport: 'football', title: 'Mete un gol', goal: 1, btn: 'c', text: () => 'Corre hacia la portería de la derecha y pulsa ' + key('c', 'CHUTAR') + '.', setup: (g) => { g.keepers = []; }, init: (st, g) => { g.ball.owner = 0; g.players[0].x = 470; },
      tick: (g, st, dt) => { st.free = g.ball.owner < 0 && g.phase === 'play' ? (st.free || 0) + dt : 0; foot(g, st.free); }, ev: (e, g, st) => { if (e.e === 'score' && e.side === 0) st.hit(); } },
    { sport: 'volley', title: 'Remata', goal: 1, btn: 'c', text: () => 'Ponte debajo del balón y, cuando esté alto, pulsa ' + key('c', 'REMATAR') + '.', setup: (g) => { g.wall = null; }, init: (st, g) => { toss(g); },
      tick: (g) => { g.players[1].x = VolleySim.RIGHT - 16; if (g.phase === 'play' && g.serve) toss(g); if (g.touch.side === 0 && g.touch.n > 1) g.touch.n = 1; }, ev: (e, g, st) => { if (e.e === 'spike' && e.p === 0) st.hit(); else if (e.e === 'over' && e.p === 0) st.say('¡Casi! Pulsa cuando el balón esté más alto.'); } },
    { sport: 'turbo', title: 'Gol con el coche', goal: 1, btn: 'pad', text: () => 'Empuja el balón hasta la portería de la derecha. Con ' + key('z', 'TURBO') + ' vas más rápido.', init: (st) => { st.put = 1; },
      tick: (g, st, dt) => { const p = g.players[0], r = g.players[1], b = g.ball; st.t = (st.t || 0) + dt; p.m = 100; if (g.hold > 0 || st.t > 14) { st.put = 1; g.hold = 0; } if (st.put && g.phase === 'play') { st.put = 0; st.t = 0; Object.assign(p, { x: 560, y: 680, vx: 0, vy: 0, a: 0, f: 1 }); p.y = 700 - TurboSim.REST; Object.assign(b, { x: 860, y: 660, vx: 0, vy: 0, last: -1 }); } r.x = 150; r.vx = r.vy = 0; },
      ev: (e, g, st) => { if (e.e === 'score' && e.side === 0) st.hit(); } },
    { sport: 'race', title: 'Pisa a fondo', goal: 1, btn: 'nitro', text: () => (touch ? 'El coche acelera solo. Gira con las flechas y pulsa ' : 'Acelera con ' + key('gas', '', 'race') + ', gira con ' + key('left', '', 'race') + ' ' + key('right', '', 'race') + ' y pulsa ') + key('nitro', 'NITRO', 'race') + '.',
      init: (st, g) => { st.from = g.cars[0].prog; st.n2 = 0; }, tick: (g, st, dt) => { const c = g.cars[0]; if (c.nitro < 0.5) c.nitro = 1; if (c.boost) st.n2 += dt; if (st.n2 > 0.8 && c.prog - st.from > 90) st.hit(); } },
  ];
  const STUCK = 20; // segundos antes de ofrecer pasar a lo siguiente
  let run = null, moving = false;
  const box = () => { let el = $('#coach'); if (!el) { el = document.createElement('div'); el.id = 'coach'; } const home = $(app.screen === 'race' ? '#race' : '#stage'); if (el.parentNode !== home) home.appendChild(el); return el; };
  function paint(note) {
    const L = run.list, S = L[run.i], el = box(), tour = L === TOUR;
    el.className = (run.ok ? 'ok' : '') + (tour ? ' tour' : '');
    el.innerHTML = (tour ? Guide.face(!!run.ok) : '') + '<div class="coach-dots">' + L.map((_, i) => '<i class="' + (i < run.i || (i === run.i && run.ok) ? 'ok' : i === run.i ? 'on' : '') + '"></i>').join('') + '</div><h3>' + (run.ok ? '¡Bien!' : S.title) + '</h3><p>' + (tour && run.ok ? CHEER[run.i] : (tour && !run.i && !note ? '¡Hola! Soy Boti. ' : '') + (note ? esc(note) : S.text())) + '</p>' + (S.goal > 1 ? '<span class="coach-n">' + run.st.n + ' / ' + S.goal + ' ' + S.unit + '</span>' : '') + (tour ? '<div class="coach-row">' + (run.t > STUCK && !run.ok ? '<button type="button" data-act="tuto-skip">Pasar a lo siguiente</button>' : '') + '<button type="button" data-act="tour-skip">Saltar tutorial ✕</button></div>' : '<button class="coach-skip" type="button" data-act="tuto-skip">' + (run.i < L.length - 1 ? 'Saltar lección' : 'Terminar') + '</button>');
    document.querySelectorAll('#touch .hint, #rcTouch .hint').forEach((b) => b.classList.remove('hint')); if (run.ok) return;
    const b = S.sport === 'race' ? $('#rcTouch [data-rk="' + S.btn + '"]') : S.btn === 'pad' ? $('#touch .pad') : document.querySelector('#touch .' + (S.sport || 'basketball') + '-only[data-k="' + S.btn + '"]'); if (b) b.classList.add('hint');
  }
  function begin(i) {
    const list = run.list, S = list[i], g = S.sport === 'race' ? Race.state.g : app.local.g; run.i = i; run.ok = 0; run.t = 0;
    const st = run.st = { n: 0, hit() { if (run.ok) return; st.n++; R.sfx('coin'); if (st.n >= S.goal) { run.ok = list === TOUR ? 1.7 : 1.1; R.sfx('level'); } paint(); }, say(m) { if (!run.ok) { paint(m); run.note = 2.4; } } };
    if (S.init) S.init(st, g); paint();
  }
  function step(L, dt, ev) {
    if (!run || (run.L !== L && !L.race)) return;
    const S = run.list[run.i], t = run.t;
    if (run.ok) { run.ok -= dt; if (run.ok <= 0) { run.ok = 0; next(); } return; }
    run.t += dt; if (t <= STUCK && run.t > STUCK && !(run.note > 0)) paint();
    if (run.note > 0) { run.note -= dt; if (run.note <= 0) paint(); }
    if (S.tick) S.tick(L.g, run.st, dt);
    if (S.ev) for (const e of ev) { S.ev(e, L.g, run.st); if (run.ok) break; }
  }
  // Lo siguiente: otra lección en la misma pista o, si cambia el deporte, otra pista.
  function next() {
    const i = run.i + 1, S = run.list[i]; if (!S) return end(true); if (!S.sport || S.sport === run.list[i - 1].sport) return begin(i); go(i);
  }
  function go(i) {
    const S = run.list[i], mine = run; if (S.sport === 'turbo') Race.load().catch(() => {}); // que las carreras estén listas al llegar
    if (S.sport === 'race') {
      run.L = null; app.paused = true; Race.load().then(() => { if (run !== mine) return; if (!Race.can()) return end(true); moving = true; run.L = 'race'; const was = app.sport; Race.local({ map: 'city', free: true, sky: 'dry', tour: true, onStep: race }); app.sport = was; moving = false; begin(i); }).catch((e) => { console.error(e); moving = false; if (run === mine) end(true); });
      return;
    }
    moving = true; Game.startLocal({ kind: 'training', training: true, tour: true, countdown: 0.05, sport: S.sport, size: 1, diff: 0, venue: 'street', noAi: true, setup: S.setup, opp: coachInfo(), label: 'Tutorial', onStep: step, drawWorld: draw }); moving = false;
    run.L = app.local; if (i) R.sfx('whoosh'); app.local.g.phase = 'play'; app.local.g.phaseT = 0; begin(i);
  }
  const race = (S, dt) => { if (run && run.L === 'race' && S.g.phase === 'go') step({ g: S.g, race: 1 }, dt, []); };
  const CHEER = ['¡Canasta! Eres un crack.', '¡Robado! Ahora, fútbol.', '¡Golazo! Toca voleibol.', '¡Menudo remate! Ahora, fútbol con coches.', '¡Gol! Solo quedan las carreras.', '¡Qué velocidad!'];
  function draw(ctx, t) {
    if (!run || run.ok) return; const S = run.list[run.i]; if (!S.zone) return;
    const x = S.zone(run.st), k = (t * 1.4) % 1; ctx.save(); ctx.strokeStyle = '#ffd34d'; ctx.fillStyle = 'rgba(255,211,77,.28)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, Sim.FLOOR + 6, 40, 11, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(x, Sim.FLOOR + 6, 40 + k * 26, 11 + k * 7, 0, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffd34d'; const y = 330 + Math.sin(t * 5) * 8; ctx.beginPath(); ctx.moveTo(x, y + 26); ctx.lineTo(x - 17, y); ctx.lineTo(x - 7, y); ctx.lineTo(x - 7, y - 24); ctx.lineTo(x + 7, y - 24); ctx.lineTo(x + 7, y); ctx.lineTo(x + 17, y); ctx.fill(); ctx.restore();
  }
  const coachInfo = () => ({ name: 'Entrenador', char: 0, team: (app.team + 3) % Sim.TEAMS.length, customization: Sim.normalizeCustomization({ hair: '#8a8f98', face: 'beard' }) });
  function tour() { Game.hidePanel(); run = { list: TOUR, L: null, t: 0, i: 0, st: {}, ok: 0, note: 0 }; go(0); }
  function start() {
    Game.hidePanel();
    Game.startLocal({ kind: 'training', training: true, sport: 'basketball', size: 1, diff: 0, venue: 'street', noAi: true, opp: coachInfo(), label: 'Tutorial', onStep: step, drawWorld: draw });
    app.local.g.phaseT = 0.4; run = { list: STEPS, L: app.local, t: 0, i: 0, st: {}, ok: 0, note: 0 }; begin(0);
  }
  function close() { if (moving) return; if (run && run.list === TOUR && !app.progress.intro) { app.progress.intro = 1; Game.saveProfile(); } run = null; const el = $('#coach'); if (el) el.remove(); document.querySelectorAll('#touch .hint, #rcTouch .hint').forEach((b) => b.classList.remove('hint')); }
  function end(done) {
    const tour = run.list === TOUR; close(); const first = !app.progress.tuto; app.progress.tuto = 1; if (first && done) { app.shop.coins += REWARD; }
    Game.saveProfile(); app.paused = true; R.sfx('win');
    if (tour) { Game.did('learn'); app.ended = true; Game.showPanel('<div class="panel tuto-end">' + Guide.face(true) + '<h2>¡Ya sabes jugar a todo!</h2><p>' + (first ? 'Te llevas <b>' + REWARD + ' monedas</b>.' : '') + '</p>' + Game.askName('¿Cómo te llamas?') + '<button class="btn primary" data-act="tour-play">Jugar mi primer partido</button><button class="btn" data-act="tour-friends">Jugar con amigos</button><button class="btn" data-act="exit-local">Ir al menú</button></div>'); return; }
    Game.showPanel('<div class="panel tuto-end"><span class="real-emoji tuto-medal">🏅</span><h2>¡Ya sabes jugar!</h2><p>' + (first && done ? 'Te llevas <b>' + REWARD + ' monedas</b> para estrenar algo en la tienda.' : 'Repite el tutorial cuando quieras desde Entrenar.') + '</p><button class="btn primary" data-act="tuto-play">Jugar mi primer partido</button><button class="btn" data-act="exit-local">Ir al menú</button></div>');
  }
  Object.assign(Game.acts, {
    'tuto-start': start, 'tuto-skip': () => { if (run && run.L && !run.ok) next(); },
    'tour-start': tour, 'tour-skip': () => { Game.did('skip'); Game.exitToMenu(); }, 'tour-play': () => Game.firstMatch(), 'tour-friends': () => { Game.exitToMenu(); Game.setMenuPage('friends'); },
    'tuto-play': () => { Game.hidePanel(); app.paused = false; Game.startLocal({ kind: 'quick', sport: 'basketball', diff: 1, size: 1, venue: 'random' }); },
    'tuto-no': () => { app.progress.tuto = 1; Game.saveProfile(); Game.renderMenu(); },
  });
  Game.onLeave.push(close);
  window.Tutorial = { STEPS, TOUR, start, tour, run: () => run, touring: () => !!run && run.list === TOUR };
})();
