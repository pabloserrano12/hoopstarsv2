/* Intro para quien entra por primera vez: una sola pantalla con los tres controles en marcha, y a jugar.
   Durante ese primer partido salen además avisos cortos en el momento justo (Intro.coach). */
(function () {
  'use strict';
  const { app, $, esc, R } = Game, { W, H, FLOOR } = Sim, NOTE = 'Usa un apodo, no tu nombre real.';
  const touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), noName = () => /^Jugador\d*$/.test(app.name || 'Jugador');
  const cap = (k, t) => (touch ? '<b class="in-key">' + t + '</b>' : k.split(' ').map((x) => '<kbd class="in-key">' + x + '</kbd>').join(' '));
  const RULES = [[cap('← →', 'Mando'), 'Muévete por la pista'], [cap('↑', 'TIRO'), 'Mantén para tirar y suelta en lo verde'], [cap('X', 'ROBAR'), 'Quítale el balón al rival']];
  let at = -1, scene = null, last = 0, before = null;

  // ------------------------------------------------ escenas: partidos de verdad, con las entradas escritas
  const rival = { name: '', char: 1, team: 0, customization: Sim.normalizeCustomization({ skin: '#8d5524', hair: '#17121b', hairStyle: 'afro', jersey: 'striped' }) };
  function game(x0, x1, holder) {
    const info = Sim.separateTeams([Game.myInfo(), Object.assign({}, rival, { team: (app.team + 3) % Sim.TEAMS.length })]), g = Sim.createGame({ duration: 9999, players: info, countdown: 0.01 });
    while (g.phase !== 'play') Sim.step(g, 1 / 60);
    g.ev = []; Sim.giveBall(g, holder); g.players[0].x = x0; g.players[1].x = x1; return { g, info, t: 0, poses: [{}, {}] };
  }
  const input = (s, i, o) => Sim.setInput(s.g.players[i].inp, o || {});
  // Cada fase del segundo paso repite un control: moverse, tirar y robar.
  const PHASES = [
    { len: 3, make: () => game(330, 860, 0), run: (s) => { const r = Math.floor(s.t / 0.85) % 2 === 0; input(s, 0, { r, l: !r }); input(s, 1); } },
    { len: 3.4, make: () => game(640, 330, 0), run: (s) => { const p = s.g.players[0], sh = p.shoot; input(s, 1); input(s, 0, { u: s.t > 0.4 && s.t < 2 && !(sh && (sh.aim || 0) >= 0.655) && !s.shot }); if (sh) s.on = 1; else if (s.on) s.shot = 1; } },
    { len: 3, make: () => game(430, 640, 1), run: (s) => { const a = s.g.players[0], b = s.g.players[1], near = Math.abs(a.x - b.x) < 52; a.stats = Object.assign({}, a.stats, { steal: 1.7 }); input(s, 1); if (near) s.near = (s.near || 0) + Sim.DT; if (s.near > 0.3 && !a.ball && !s.got) Sim.giveBall(s.g, 0); if (a.ball && !s.got) { s.got = 1; s.flash = 1.3; s.word = '¡ROBO!'; } input(s, 0, { l: !!s.got, r: !near && !a.ball, x: near && !a.ball && Math.floor(s.t * 6) % 2 === 0 }); } },
  ];
  function backdrop(x) {
    const g = x.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#13245c'); g.addColorStop(1, '#2f59b4'); x.fillStyle = g; x.fillRect(-400, -300, W + 800, FLOOR + 300);
    x.fillStyle = '#0c1a45'; x.fillRect(-400, FLOOR - 92, W + 800, 72); x.fillStyle = 'rgba(255,255,255,.22)'; x.font = 'italic 800 44px "Barlow Condensed", Arial'; x.textAlign = 'center'; for (let i = -1; i < 5; i++) x.fillText('HOOPSTARS', i * 290 + 40, FLOOR - 41);
    x.fillStyle = '#d99b5a'; x.fillRect(-400, FLOOR - 20, W + 800, 400); x.fillStyle = 'rgba(120,60,20,.16)'; for (let i = -10; i < 32; i++) x.fillRect(i * 44, FLOOR - 20, 3, 400); x.fillStyle = '#fff'; x.fillRect(-400, FLOOR - 21, W + 800, 3);
  }
  function play(x, s, dt, t, meter) {
    s.acc = Math.min(0.1, (s.acc || 0) + dt);
    while (s.acc >= Sim.DT) { s.acc -= Sim.DT; s.t += Sim.DT; s.run(s); Sim.step(s.g, Sim.DT); for (const e of s.g.ev) if (e.e === 'score') { s.flash = 1.1; s.word = ''; } s.g.ev = []; }
    const n = Sim.snapshot(s.g); backdrop(x); R.drawHoopBack(x, 0); R.drawHoopBack(x, 1);
    n.p.forEach((p, i) => R.drawPlayer(x, p, s.info[i], t, { noTag: true, ball: n.b, pose: s.poses[i] }));
    R.drawBall(x, n.b, t); R.drawHoopFront(x, 0, 0); R.drawHoopFront(x, 1, 0); if (meter) R.drawShotMeter(x, n.p[0]);
    if (s.flash > 0) { s.flash -= dt; x.save(); x.globalAlpha = Math.min(1, s.flash * 3); x.textAlign = 'center'; x.font = 'italic 800 62px "Barlow Condensed", Arial'; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = '#0a1c4e'; const word = s.word || '¡CANASTA!', px = s.word ? n.p[0].x : n.b.x > W / 2 ? 760 : 200, py = s.word ? 330 : 230; x.strokeText(word, px, py); x.fillStyle = '#ffd34d'; x.fillText(word, px, py); x.restore(); }
    return n;
  }
  function draw(ts) {
    if (at < 0) return; requestAnimationFrame(draw);
    const cv = $('#introCv'); if (!cv) return; const dt = Math.min(0.05, (ts - last) / 1000 || 0), t = ts / 1000, x = cv.getContext('2d'); last = ts;
    scene.time += dt; x.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); x.clearRect(0, 0, W, H); x.save();
    { const P = PHASES[scene.n || 0]; if (!scene.s) { scene.s = P.make(); scene.s.run = P.run; scene.cam = 0; paintRule(scene.n || 0); }
      const b = scene.s.g.players[0].x, want = scene.n === 1 ? 710 : Math.max(320, Math.min(640, b)); scene.cam = scene.cam ? scene.cam + (want - scene.cam) * Math.min(1, dt * 4) : want;
      const z = 1.5; x.translate(W / 2, H); x.scale(z, z); x.translate(-scene.cam, -FLOOR - 32); play(x, scene.s, dt, t, true); if (scene.s.t > P.len) { scene.s = null; scene.n = ((scene.n || 0) + 1) % PHASES.length; } }
    x.restore();
  }
  function paintRule(n) { document.querySelectorAll('.in-rules li').forEach((li) => li.classList.toggle('on', +li.dataset.rule === n)); }

  // ------------------------------------------------ pantallas
  function paint() {
    const el = $('#intro'), back = !fresh(); scene = { time: 0 };
    el.innerHTML = '<div class="in-card"><button type="button" class="in-skip" data-act="intro-skip">' + (back ? 'Cerrar' : 'Ver el menú') + '</button><canvas id="introCv" width="960" height="540" aria-hidden="true"></canvas><div class="in-body"><h2 id="introTitle">Mete más que tu rival</h2>' +
      '<ul class="in-rules">' + RULES.map((r, i) => '<li data-rule="' + i + '"><span>' + r[0] + '</span>' + r[1] + '</li>').join('') + '</ul>' +
      (noName() ? '<label class="in-name"><input id="introName" maxlength="14" placeholder="Tu apodo (si quieres)" aria-label="Tu apodo" autocomplete="off"><small>' + NOTE + '</small></label>' : '') +
      '<div class="in-end"><button type="button" class="btn primary" data-act="intro-play">Jugar<small>Un minuto, contra un rival fácil</small></button><button type="button" class="btn" data-act="intro-learn">Enséñame<small>2 minutos' + (app.progress.tuto ? '' : ' y ganas 200 monedas') + '</small></button></div></div></div>';
    el.querySelector('.in-end .btn').focus({ preventScroll: true });
  }
  function open() {
    if (at >= 0) return; before = document.activeElement; let el = $('#intro'); if (!el) { el = document.createElement('div'); el.id = 'intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'introTitle'); document.body.appendChild(el); }
    app.introOpen = true; at = 0; paint(); requestAnimationFrame(draw);
  }
  function close() {
    if (at < 0) return; const inp = $('#introName'), name = inp && inp.value.trim().slice(0, 14); if (name) app.name = name;
    at = -1; scene = null; app.introOpen = false; app.progress.intro = 1; $('#intro').remove(); Game.saveProfile(); Game.renderMenu(); if (before && before.isConnected) before.focus({ preventScroll: true });
  }
  Object.assign(Game.acts, {
    'intro-open': open, 'intro-skip': () => { Game.did('skip'); close(); },
    'intro-play': () => { close(); Game.firstMatch(); }, 'intro-learn': () => { Game.did('learn'); close(); Game.acts['tuto-start'](); },
  });
  document.addEventListener('keydown', (e) => {
    if (at < 0) return; const typing = e.target.id === 'introName';
    if (e.key === 'Escape') close(); else if (e.key === 'Enter' && typing) Game.acts['intro-play']();
    else if (e.key === 'Tab') { const l = [...$('#intro').querySelectorAll('button, input')], i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); return; } else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  // Solo la primera vez, y nunca delante de una invitación ni de una pista compartida.
  const q = new URLSearchParams(location.search), fresh = () => !app.progress.intro && !app.progress.tuto && !app.shop.stats.matches && !app.account && !app.accountToken;
  // La llama plus-ad.js: al entrar o, si sale el anuncio, justo cuando se cierra.
  const first = () => { if (fresh() && !app.back && !app.invited && (app.menuPage || 'play') === 'play' && (!q.has('e2e') || q.has('intro'))) open(); };

  // ------------------------------------------------ avisos del primer partido
  // Uno cada vez y solo mientras hace falta: en cuanto lo haces, no vuelve a salir.
  const key = (k, word) => (touch ? '<b class="in-key">' + word + '</b>' : '<kbd class="in-key" translate="no">' + Controls.first('ball', k) + '</kbd>');
  function coach() {
    const did = { ball: 0, walk: 0, shots: 0, steal: 0, seen: 0 }; let last = 0, now = '';
    const show = (id, html, btn) => {
      if (now === id) return; now = id; let el = $('#firstTip'); if (!el) { el = document.createElement('div'); el.id = 'firstTip'; el.setAttribute('role', 'status'); $('#stage').appendChild(el); }
      el.classList.toggle('hidden', !id); if (id) el.innerHTML = html;
      for (const b of document.querySelectorAll('#touch .hint')) b.classList.remove('hint');
      const b = !id ? null : btn === 'pad' ? $('#touch .pad') : document.querySelector('#touch .basketball-only[data-k="' + btn + '"]'); if (b) b.classList.add('hint');
    };
    return (L, dt, ev) => {
      const g = L.g, me = g.players[0], held = g.ball.held;
      for (const e of ev) { if (e.e === 'shot' && e.p === 0) did.shots++; if (e.e === 'steal' && e.p === 0) did.steal = 1; }
      if (g.phase !== 'play') { show(''); last = me.x; return; }
      if (!did.ball) { did.ball = 1; if (g.ball.held !== 0) Sim.giveBall(g, 0); return; } // empieza atacando: es lo divertido y lo más fácil de entender
      did.walk += Math.abs(me.x - last); last = me.x;
      if (held === 0 && did.shots < 2) {
        if (me.shoot) show('drop', '¡Suelta cuando pise lo verde!', 'u');
        else if (me.x < 520) show('go', 'Tu canasta es la de la derecha: ve hacia allí', 'pad');
        else show('shoot', 'Mantén ' + key('u', 'TIRO') + ' y suelta en lo verde', 'u');
      } else if (held === 1 && !did.steal && did.seen < 9) { did.seen += dt; show('steal', 'Pégate a tu rival y pulsa ' + key('x', 'ROBAR'), 'x'); }
      else if (did.walk < 150) show('walk', 'Muévete con ' + (touch ? key('', 'el mando') : key('l') + ' ' + key('r')), 'pad');
      else show('');
    };
  }
  Game.onLeave.push(() => { const el = $('#firstTip'); if (el) el.remove(); document.querySelectorAll('#touch .hint').forEach((b) => b.classList.remove('hint')); });
  window.Intro = { first, fresh, open, close, coach };
})();
