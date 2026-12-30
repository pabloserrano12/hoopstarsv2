/* Intro para quien entra por primera vez: cuatro pantallas cortas con jugadas animadas. Se puede saltar en cualquier momento. */
(function () {
  'use strict';
  const { app, $, esc, R } = Game, { W, H, FLOOR } = Sim, NOTE = 'Usa un apodo, no tu nombre real.';
  const touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), noName = () => /^Jugador\d*$/.test(app.name || 'Jugador');
  const cap = (k, t) => (touch ? '<b class="in-key">' + t + '</b>' : k.split(' ').map((x) => '<kbd class="in-key">' + x + '</kbd>').join(' '));
  const RULES = [[cap('← →', 'Mando'), 'Muévete por la pista'], [cap('↑', 'TIRO'), 'Mantén para tirar y suelta en lo verde'], [cap('X', 'ROBAR'), 'Quítale el balón al rival']];
  const SLIDES = [
    { title: 'Mete más que tu rival', text: () => 'Partidos de <b>un minuto</b>, de baloncesto o de fútbol. Contra la máquina, tus amigos o gente de internet.' },
    { title: 'Solo tres controles', text: () => '<ul class="in-rules">' + RULES.map((r, i) => '<li data-rule="' + i + '"><span>' + r[0] + '</span>' + r[1] + '</li>').join('') + '</ul>' },
    { title: 'Gana y viste a tu jugador', text: () => 'Cada partido te da <b>monedas</b>. En la <b>Tienda</b> las cambias por ropa, balones y mascotas.' },
    { title: '¿Listo?', text: () => (noName() ? '<label class="in-name">¿Cómo te llamas?<input id="introName" maxlength="14" placeholder="Tu apodo" autocomplete="off"></label><small>' + NOTE + '</small>' : 'Empieza con un partido fácil o deja que te lo enseñemos paso a paso.') },
  ];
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
  function football(x, u, t) {
    x.fillStyle = '#1c3f8f'; x.fillRect(0, 0, W, H); x.fillStyle = '#0c1a45'; x.fillRect(0, 230, W, 60); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#3fa356' : '#48b061'; x.fillRect(i * 80, 290, 80, 250); }
    x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 296); x.lineTo(W, 296); x.moveTo(700, 296); x.lineTo(700, 540); x.stroke();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.5)'; x.beginPath(); for (let i = 0; i <= 8; i++) { x.moveTo(850 + i * 13, 300); x.lineTo(850 + i * 13, 474); } for (let i = 0; i <= 10; i++) { x.moveTo(850, 300 + i * 17.4); x.lineTo(954, 300 + i * 17.4); } x.stroke();
    const kick = 1.5, px = u < kick ? 180 + u * 230 : 525, fly = Math.max(0, Math.min(1, (u - kick) / 0.55)), bx = u < kick ? px + 26 : 551 + fly * 340, by = FLOOR - 6 - Math.sin(fly * 2.1) * 105, me = Game.myInfo();
    const body = (a, vx, f, info, y) => { x.save(); x.translate(a, y); x.scale(1.25, 1.25); x.translate(0, -FLOOR); R.drawPlayer(x, { x: 0, y: FLOOR, vx, vy: 0, f, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0, sm: -1, gr: true }, info, t, { noTag: true, football: true }); x.restore(); };
    body(780, 0, -1, Object.assign({}, rival, { team: (app.team + 3) % Sim.TEAMS.length }), FLOOR); body(px, u < kick ? 230 : 0, 1, me, FLOOR + 8);
    x.save(); x.translate(bx, by); x.rotate(bx * 0.05); x.fillStyle = '#fff'; x.strokeStyle = '#16203a'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 13, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#16203a'; for (let i = 0; i < 5; i++) { const a = i * 1.257; x.beginPath(); x.arc(Math.cos(a) * 9, Math.sin(a) * 9, 3, 0, 7); x.fill(); } x.beginPath(); x.arc(0, 0, 4, 0, 7); x.fill(); x.restore();
    x.lineWidth = 9; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(850, 474); x.lineTo(850, 300); x.lineTo(954, 300); x.stroke();
    if (u > kick + 0.5) { x.textAlign = 'center'; x.font = 'italic 800 84px "Barlow Condensed", Arial'; x.lineWidth = 10; x.lineJoin = 'round'; x.strokeStyle = '#0a1c4e'; x.strokeText('¡GOL!', 480, 180); x.fillStyle = '#ffd34d'; x.fillText('¡GOL!', 480, 180); }
  }
  const LOOKS = [{}, { hat: 'cap', jersey: 'dots', shoes: 'orange', pet: 'dog' }, { hat: 'pirate', face: 'patch', back: 'cape', jersey: 'hoops', pet: 'duck' }, { hat: 'wizard', jersey: 'flames', shorts: 'flames', shoes: 'gold', pet: 'unicorn' }, { hat: 'headphones', jersey: 'pixel', shoes: 'rainbow', arm: 'sleeve', pet: 'robot' }];
  function shopScene(x, t0, t) {
    const n = Math.floor(t0 / 1.5) % LOOKS.length, u = (t0 / 1.5) % 1, me = Game.myInfo(), c = Object.assign({}, me.customization, LOOKS[n]); backdrop(x);
    x.save(); x.translate(480, FLOOR + 14); const k = 3.1 * (1 + Math.max(0, 0.12 - u) * 0.8); x.scale(k, k); x.translate(0, -FLOOR);
    R.drawPlayer(x, { x: 0, y: FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0, sm: -1, gr: true }, Object.assign({}, me, { customization: c }), t, { noTag: true }); x.restore();
    if (c.pet) Cosmetics.pet(x, c.pet, 700, FLOOR + 10, t, -1, 2.3);
    for (let i = 0; i < 9; i++) { const q = (t0 * 0.45 + i * 0.37) % 1, a = 70 + ((i * 97) % 260), y = -30 + q * (FLOOR + 20), w = Math.abs(Math.cos(t * 4 + i)) * 17 + 3; x.fillStyle = '#b87400'; x.beginPath(); x.ellipse(a, y, w + 2, 20, 0, 0, 7); x.fill(); x.fillStyle = '#ffd34d'; x.beginPath(); x.ellipse(a, y, w, 17, 0, 0, 7); x.fill(); }
  }
  function draw(ts) {
    if (at < 0) return; requestAnimationFrame(draw);
    const cv = $('#introCv'); if (!cv) return; const dt = Math.min(0.05, (ts - last) / 1000 || 0), t = ts / 1000, x = cv.getContext('2d'); last = ts;
    scene.time += dt; x.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); x.clearRect(0, 0, W, H); x.save();
    if (at === 0 || at === 3) {
      const u = scene.time % 9.5;
      if (u < 6 || at === 3) { if (!scene.s || scene.s.t > (at === 3 ? 40 : 6)) { scene.s = game(420, 560, 0); const ai = [Sim.newAI(3, { dunk: 0.7 }), Sim.newAI(1)]; scene.s.run = (s) => ai.forEach((a, i) => Sim.aiStep(s.g, i, a, Sim.DT)); } play(x, scene.s, dt, t); } else { scene.s = null; football(x, u - 6, t); }
    } else if (at === 1) {
      const P = PHASES[scene.n || 0]; if (!scene.s) { scene.s = P.make(); scene.s.run = P.run; scene.cam = 0; paintRule(scene.n || 0); }
      const b = scene.s.g.players[0].x, want = scene.n === 1 ? 710 : Math.max(320, Math.min(640, b)); scene.cam = scene.cam ? scene.cam + (want - scene.cam) * Math.min(1, dt * 4) : want;
      const z = 1.5; x.translate(W / 2, H); x.scale(z, z); x.translate(-scene.cam, -FLOOR - 32); play(x, scene.s, dt, t, true); if (scene.s.t > P.len) { scene.s = null; scene.n = ((scene.n || 0) + 1) % PHASES.length; }
    } else shopScene(x, scene.time, t);
    x.restore();
  }
  function paintRule(n) { document.querySelectorAll('.in-rules li').forEach((li) => li.classList.toggle('on', +li.dataset.rule === n)); }

  // ------------------------------------------------ pantallas
  function paint() {
    const S = SLIDES[at], end = at === SLIDES.length - 1, el = $('#intro'); scene = { time: 0 };
    el.innerHTML = '<div class="in-card' + (end ? ' end' : '') + '"><button type="button" class="in-skip" data-act="intro-skip">Saltar intro</button><canvas id="introCv" width="960" height="540" aria-hidden="true"></canvas><div class="in-body"><h2 id="introTitle">' + S.title + '</h2><div class="in-text">' + S.text() + '</div>' +
      (end ? '<div class="in-end"><button type="button" class="btn primary" data-act="intro-play">Jugar<small>Contra un rival fácil</small></button><button type="button" class="btn" data-act="intro-learn">Enséñame<small>2 minutos' + (app.progress.tuto ? '' : ' y ganas 200 monedas') + '</small></button></div>' : '') +
      '<div class="in-nav">' + (at ? '<button type="button" class="in-back" data-act="intro-back">← Atrás</button>' : '<span></span>') + '<div class="in-dots" aria-label="Paso ' + (at + 1) + ' de ' + SLIDES.length + '">' + SLIDES.map((_, i) => '<i class="' + (i === at ? 'on' : '') + '"></i>').join('') + '</div>' + (end ? '<span></span>' : '<button type="button" class="btn primary in-next" data-act="intro-next">Siguiente</button>') + '</div></div></div>';
    const f = el.querySelector('.in-next, .in-end .btn'); if (f) f.focus({ preventScroll: true });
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
    'intro-open': open, 'intro-skip': close, 'intro-next': () => { at++; paint(); }, 'intro-back': () => { at--; paint(); },
    'intro-play': () => { close(); Game.firstMatch(); }, 'intro-learn': () => { close(); Game.acts['tuto-start'](); },
  });
  document.addEventListener('keydown', (e) => {
    if (at < 0) return; const typing = e.target.id === 'introName';
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' && !typing && at < SLIDES.length - 1) Game.acts['intro-next'](); else if (e.key === 'ArrowLeft' && !typing && at) Game.acts['intro-back'](); else if (e.key === 'Enter' && typing) Game.acts['intro-play']();
    else if (e.key === 'Tab') { const l = [...$('#intro').querySelectorAll('button, input')], i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); return; } else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  // Solo la primera vez, y nunca delante de una invitación ni de una pista compartida.
  const q = new URLSearchParams(location.search), fresh = () => !app.progress.intro && !app.progress.tuto && !app.shop.stats.matches && !app.account && !app.accountToken;
  // La llama plus-ad.js: al entrar o, si sale el anuncio, justo cuando se cierra.
  const first = () => { if (fresh() && !app.back && !app.invited && (app.menuPage || 'play') === 'play' && (!q.has('e2e') || q.has('intro'))) open(); };
  window.Intro = { first, fresh, open, close, SLIDES };
})();
