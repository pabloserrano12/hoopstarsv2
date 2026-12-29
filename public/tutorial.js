/* Tutorial jugable: ocho lecciones cortas sobre la pista, con un entrenador que reacciona a lo que haces. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game, REWARD = 200;
  const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const key = (k, t) => (touch ? '<b class="tb">' + t + '</b>' : '<kbd translate="no">' + Controls.first('ball', k) + '</kbd>');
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
  let run = null;
  const box = () => { let el = $('#coach'); if (!el) { el = document.createElement('div'); el.id = 'coach'; $('#stage').appendChild(el); } return el; };
  function paint(note) {
    const S = STEPS[run.i], el = box();
    el.className = run.ok ? 'ok' : '';
    el.innerHTML = '<div class="coach-dots">' + STEPS.map((_, i) => '<i class="' + (i < run.i || (i === run.i && run.ok) ? 'ok' : i === run.i ? 'on' : '') + '"></i>').join('') + '</div><h3>' + (run.ok ? '¡Bien!' : S.title) + '</h3><p>' + (note ? esc(note) : S.text()) + '</p>' + (S.goal > 1 ? '<span class="coach-n">' + run.st.n + ' / ' + S.goal + ' ' + S.unit + '</span>' : '') + '<button class="coach-skip" type="button" data-act="tuto-skip">' + (run.i < STEPS.length - 1 ? 'Saltar lección' : 'Terminar') + '</button>';
    document.querySelectorAll('#touch .hint').forEach((b) => b.classList.remove('hint'));
    const b = S.btn === 'pad' ? $('#touch .pad') : document.querySelector('#touch .basketball-only[data-k="' + S.btn + '"]'); if (b) b.classList.add('hint');
  }
  function begin(i) {
    const L = app.local; run.i = i; run.ok = 0;
    const st = run.st = { n: 0, hit() { if (run.ok) return; st.n++; R.sfx('coin'); if (st.n >= STEPS[run.i].goal) { run.ok = 1.1; R.sfx('level'); } paint(); }, say(m) { if (!run.ok) { paint(m); run.note = 2.4; } } };
    if (STEPS[i].init) STEPS[i].init(st, L.g); paint();
  }
  function step(L, dt, ev) {
    if (!run || run.L !== L) return;
    const S = STEPS[run.i];
    if (run.ok) { run.ok -= dt; if (run.ok <= 0) { run.ok = 0; if (run.i + 1 < STEPS.length) begin(run.i + 1); else end(true); } return; }
    if (run.note > 0) { run.note -= dt; if (run.note <= 0) paint(); }
    if (S.tick) S.tick(L.g, run.st, dt);
    if (S.ev) for (const e of ev) { S.ev(e, L.g, run.st); if (run.ok) break; }
  }
  function draw(ctx, t) {
    if (!run || run.ok) return; const S = STEPS[run.i]; if (!S.zone) return;
    const x = S.zone(run.st), k = (t * 1.4) % 1; ctx.save(); ctx.strokeStyle = '#ffd34d'; ctx.fillStyle = 'rgba(255,211,77,.28)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, Sim.FLOOR + 6, 40, 11, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(x, Sim.FLOOR + 6, 40 + k * 26, 11 + k * 7, 0, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffd34d'; const y = 330 + Math.sin(t * 5) * 8; ctx.beginPath(); ctx.moveTo(x, y + 26); ctx.lineTo(x - 17, y); ctx.lineTo(x - 7, y); ctx.lineTo(x - 7, y - 24); ctx.lineTo(x + 7, y - 24); ctx.lineTo(x + 7, y); ctx.lineTo(x + 17, y); ctx.fill(); ctx.restore();
  }
  function start() {
    Game.hidePanel();
    Game.startLocal({ kind: 'training', training: true, sport: 'basketball', size: 1, diff: 0, venue: 'street', noAi: true, opp: { name: 'Entrenador', char: 0, team: (app.team + 3) % Sim.TEAMS.length, customization: Sim.normalizeCustomization({ hair: '#8a8f98', face: 'beard' }) }, label: 'Tutorial', onStep: step, drawWorld: draw });
    app.local.g.phaseT = 0.4; run = { L: app.local, i: 0, st: {}, ok: 0, note: 0 }; begin(0);
  }
  function close() { run = null; const el = $('#coach'); if (el) el.remove(); document.querySelectorAll('#touch .hint').forEach((b) => b.classList.remove('hint')); }
  function end(done) {
    close(); const first = !app.progress.tuto; app.progress.tuto = 1; if (first && done) { app.shop.coins += REWARD; }
    Game.saveProfile(); app.paused = true; R.sfx('win');
    Game.showPanel('<div class="panel tuto-end"><span class="real-emoji tuto-medal">🏅</span><h2>¡Ya sabes jugar!</h2><p>' + (first && done ? 'Te llevas <b>' + REWARD + ' monedas</b> para estrenar algo en la tienda.' : 'Repite el tutorial cuando quieras desde Entrenar.') + '</p><button class="btn primary" data-act="tuto-play">Jugar mi primer partido</button><button class="btn" data-act="exit-local">Ir al menú</button></div>');
  }
  Object.assign(Game.acts, {
    'tuto-start': start, 'tuto-skip': () => { if (!run) return; if (run.i + 1 < STEPS.length) begin(run.i + 1); else end(true); },
    'tuto-play': () => { Game.hidePanel(); app.paused = false; Game.startLocal({ kind: 'quick', sport: 'basketball', diff: 1, size: 1, venue: 'random' }); },
    'tuto-no': () => { app.progress.tuto = 1; Game.saveProfile(); Game.renderMenu(); },
  });
  Game.onLeave.push(close);
  window.Tutorial = { STEPS, start, run: () => run };
})();
