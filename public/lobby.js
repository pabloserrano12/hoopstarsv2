/* La página principal: tu jugador en 3D en el centro (hero3d.js) y todo lo demás alrededor.
   Lobby.render() pone los datos al día, Lobby.draw(t, dt) pinta cada fotograma y Lobby.play() empieza el modo elegido. */
(function () {
  'use strict';
  const { app, $, esc } = Game, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Colores de cada temporada: pista, aro de luz y contraluz del personaje.
  const LOOK = { winter: ['#2f6be0', '#8fe9ff', [0.45, 0.85, 1.5]], neon: ['#6a22b8', '#25f4ff', [1.4, 0.35, 1.3]], jungle: ['#2c8a4c', '#ffd34d', [0.9, 1.1, 0.4]], ocean: ['#1277b8', '#7ff0e0', [0.3, 1.1, 1.2]], space: ['#3b47b8', '#ffb45a', [1.2, 0.75, 0.45]], haunted: ['#6b35a8', '#ff9f3d', [1.3, 0.65, 0.3]] };
  const day = () => Pass.dayKey(new Date()), season = () => Pass.seasonAt(day()), few = (n, s) => n + ' ' + s + (n === 1 ? '' : 's');

  // ------------------------------------------------ evento del día: un modo loco distinto cada día, el mismo para todos
  const EVENTS = Object.keys(Sim.MODES);
  const eventOf = (d) => { const n = Math.round(Date.parse(d + 'T12:00:00Z') / 864e5); return EVENTS[(n * 5 % EVENTS.length + EVENTS.length) % EVENTS.length]; }; // de cinco en cinco: no se repite hasta pasar por todos

  // ------------------------------------------------ modo de juego elegido
  const MODES = {
    online: { name: 'Partido online', sub: () => 'Contra otra persona conectada', scene: 'online' },
    cpu: { name: 'Contra la máquina', sub: () => 'Un partido rápido, sin esperar', scene: 'local', go: () => Game.startLocal({ kind: 'quick', diff: 2, size: 1, sport: app.sport === 'football' ? 'football' : 'basketball', venue: 'random' }) },
    event: { name: 'Evento de hoy', sub: () => Sim.MODES[eventOf(day())].name, scene: 'free', go: () => playEvent() },
    free: { name: 'Pista libre', sub: () => 'Practica sin rival y sin reloj', scene: 'tutorial', go: () => Game.startLocal({ kind: 'training', training: true, sport: app.sport === 'football' ? 'football' : 'basketball' }) },
  };
  const KEY = 'hoopMode', stored = () => { try { return localStorage.getItem(KEY); } catch (_) { return ''; } };
  let mode = MODES[stored()] ? stored() : 'online';
  const playEvent = () => Game.startLocal({ kind: 'quick', diff: 2, size: 1, mode: eventOf(day()), venue: 'random' });
  function play() { const m = MODES[mode]; if (!m.go) return false; m.go(); return true; }
  Game.acts['lobby-event'] = () => { const m = Sim.MODES[eventOf(day())]; Game.showPanel('<div class="panel lb-event"><span class="lb-event-ico">' + m.icon + '</span><small>EVENTO DE HOY</small><h2>' + esc(m.name) + '</h2><p>' + esc(m.text) + '</p><p class="acc-note">Mañana habrá otro distinto.</p><button class="btn primary" data-act="lobby-event-go">JUGAR</button><button class="btn" data-act="close-modal">Volver</button></div>'); };
  Game.acts['lobby-event-go'] = playEvent;
  Game.acts['lobby-modes'] = () => Game.showPanel('<div class="panel lb-modes"><h2>¿A qué jugamos?</h2><div class="lb-modes-list">' + Object.entries(MODES).map(([id, m]) => '<button type="button" class="' + (id === mode ? 'on' : '') + '" data-act="lobby-mode" data-id="' + id + '" aria-pressed="' + (id === mode) + '"><b>' + m.name + '</b><small>' + esc(m.sub()) + '</small></button>').join('') +
    '</div><div class="end-actions"><button class="btn" data-act="lobby-local">Partido a medida</button><button class="btn" data-act="lobby-all">Ver todos los modos</button><button class="btn ghost" data-act="close-modal">Cerrar</button></div></div>');
  Game.acts['lobby-mode'] = (el) => { mode = MODES[el.dataset.id] ? el.dataset.id : 'online'; try { localStorage.setItem(KEY, mode); } catch (_) { /* sin guardar */ } Game.hidePanel(); render(); };
  Game.acts['lobby-all'] = () => { Game.hidePanel(); Game.setMenuPage('modes'); };
  Game.acts['lobby-local'] = () => { Game.hidePanel(); Game.setMenuSubpage('local'); };
  Game.acts['lobby-look'] = () => { Game.setMenuPage('player'); Game.shop.go('look'); };
  // Ficha del jugador: todo lo que antes estaba suelto en la portada.
  Game.acts['lobby-me'] = () => {
    const s = app.shop.stats || {}, cell = (n, l) => '<div><b>' + (n || 0) + '</b><span>' + l + '</span></div>', lv = Pass.level(app.pass);
    Game.showPanel('<div class="panel lb-card"><h2>' + esc(app.name || 'Jugador') + '</h2><p>' + esc(Shop.titleName(app.customization.title) || 'Sin título') + ' · Nivel ' + lv + '</p><div class="lb-stats">' + cell(s.matches, 'Partidos') + cell(s.wins, 'Victorias') + cell(s.threes, 'Triples') + cell(s.dunks, 'Mates') + cell(s.blocks, 'Tapones') + cell(app.shop.coins, 'Monedas') + '</div>' +
      '<div class="end-actions"><button class="btn primary" data-act="lobby-look">Cambiar aspecto</button><button class="btn" data-act="home-title">Nombre y título</button><button class="btn ghost" data-act="close-modal">Cerrar</button></div></div>');
  };
  for (const a of ['lobby-look', 'home-title']) { const f = Game.acts[a]; Game.acts[a] = (el) => { Game.hidePanel(); f(el); }; }

  // ------------------------------------------------ datos
  const put = (id, text) => { const el = $('#' + id); if (el && el.textContent !== text) el.textContent = text; };
  function render() {
    const root = $('#homeCard'); if (!root || !root.classList.contains('lobby')) return;
    const fresh = Game.isNew(), s = season(), d = day(), lv = Pass.level(app.pass), top = lv >= Pass.LEVELS, xp = top ? Pass.LEVEL_XP : app.pass.xp % Pass.LEVEL_XP, open = Pass.seasonOpen(d), left = Pass.daysLeft(d), ev = Sim.MODES[eventOf(d)];
    root.classList.toggle('novice', fresh);
    put('lbLevel', String(lv)); put('lbXp', top ? 'Nivel máximo' : xp + ' / ' + Pass.LEVEL_XP + ' XP'); put('lbCoins', String(app.shop.coins)); put('lbPassLevel', top ? '¡Pase completo!' : 'Nivel ' + lv + ' → ' + (lv + 1));
    for (const el of root.querySelectorAll('.lb-xp u')) el.style.width = xp / Pass.LEVEL_XP * 100 + '%';
    put('lbSeason', s.name); put('lbDays', open ? (left === 1 ? 'Último día' : 'Quedan ' + few(left, 'día')) : 'Temporada terminada');
    put('lbEvent', ev.name); put('lbMode', MODES[mode].name);
    if (!fresh) put('playSub', MODES[mode].sub());
    const gifts = Pass.claimable(app.pass).length + (Pass.canClaimDaily(app.pass, d) ? 1 : 0), dot = $('#lbGifts'); dot.classList.toggle('hidden', fresh || !gifts); dot.textContent = gifts; dot.setAttribute('aria-label', few(gifts, 'premio') + ' por recoger');
    const done = Pass.missionState(app.pass, d).filter((m) => m.value >= m.goal).length, all = Pass.missionState(app.pass, d).length; put('lbGoals', done + ' de ' + all + ' hechos');
    const bar = $('#accountBar'), mine = $('#lbAccount'); if (bar && mine.dataset.from !== bar.innerHTML) { mine.dataset.from = bar.innerHTML; mine.innerHTML = bar.innerHTML; }
    root.style.setProperty('--glow', LOOK[s.world][1]); root.style.setProperty('--stage', LOOK[s.world][0]);
    sky.key = ''; tagKey = '';
  }

  // ------------------------------------------------ el personaje
  let cv = $('#lbHero'), hero = null, tried = false, flat = null, touch = null, spin = 0, idle = 0, next = 9, fps = [0, 0], tagKey = '';
  const HOME = 0.34, TAU = Math.PI * 2, GESTURES = ['spin', 'dribble', 'wave', 'party'];
  let turn = 0, seen = 0; const frame = { yaw: HOME, tall: 156, mid: 52, wide: 100 };
  function start() {
    tried = true;
    try { hero = window.Hero3D && Hero3D.create(cv, frame); } catch (e) { console.warn('3D:', e.message); hero = null; }
    if (hero) { const c = LOOK[season().world]; hero.rim = c[2]; return; }
    const n = cv.cloneNode(false); cv.replaceWith(n); cv = n; listen(); cv.classList.add('flat'); flat = { yaw: HOME }; // sin 3D: el dibujo de siempre, que también gira
  }
  const gesture = () => { if (hero) hero.act(GESTURES[turn++ % GESTURES.length]); idle = 0; };
  function listen() {
    cv.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY, moved: 0, at: performance.now() }; spin = 0; idle = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* da igual */ } });
    cv.addEventListener('pointermove', (e) => {
      const o = hero || flat; if (!o) return;
      if (!touch) { if (hero && e.pointerType === 'mouse') { const r = cv.getBoundingClientRect(); hero.aim = [Math.max(-0.55, Math.min(0.55, (e.clientX - r.left - r.width / 2) / r.width * 1.7)), Math.max(-0.4, Math.min(0.4, (r.top + r.height * 0.32 - e.clientY) / r.height * 1.2))]; } return; }
      const dx = e.clientX - touch.x, dy = e.clientY - touch.y, now = performance.now(), k = 0.0105; o.yaw += dx * k; if (hero) hero.pitch = Math.max(-0.03, Math.min(0.5, hero.pitch + dy * 0.004));
      spin = spin * 0.4 + dx * k / Math.max(0.008, (now - touch.at) / 1000) * 0.6; touch.moved += Math.abs(dx) + Math.abs(dy); touch.x = e.clientX; touch.y = e.clientY; touch.at = now; idle = 0;
      if (touch.moved > 30) $('#homeCard').classList.add('turned');
    });
    const end = (e) => { if (!touch) return; if (e.type === 'pointerup' && touch.moved < 7) gesture(); if (performance.now() - touch.at > 90) spin = 0; touch = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', () => { if (hero && !touch) hero.aim = [0, 0]; });
    cv.addEventListener('keydown', (e) => { const o = hero || flat; if (!o) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { o.yaw += e.key === 'ArrowLeft' ? -0.35 : 0.35; idle = 0; e.preventDefault(); } else if (e.key === 'Enter' || e.key === ' ') { gesture(); e.preventDefault(); } });
  }
  listen();

  // ------------------------------------------------ fondo: el mundo de la temporada
  const sky = { key: '', at: 0 };
  function paintSky(t) {
    const c = $('#lbSky'), w = c.clientWidth, h = c.clientHeight, key = w + 'x' + h; if (w < 60 || h < 60 || (sky.key === key && (calm || t - sky.at < 0.066))) return; sky.key = key; sky.at = t;
    const k = Math.min(1, 900 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d'), z = H / 400, s = season(); x.setTransform(z, 0, 0, z, 0, 0); Worlds.paint(x, W / z, 400, s.world, Pass.level(app.pass) / Pass.LEVELS, calm ? 1 : t);
    const m = $('#lbWorld'); if (m && !m.dataset.ok && m.clientWidth > 20 && m.clientHeight > 20) { m.width = m.clientWidth * 2; m.height = m.clientHeight * 2; const y = m.getContext('2d'), q = m.height / 200; y.setTransform(q, 0, 0, q, 0, 0); Worlds.paint(y, m.width / q, 200, s.world, 0.1, 1); m.dataset.ok = 1; }
  }
  // Placa con el nombre tal y como se ve en los partidos (color, marco y título).
  function paintTag() {
    const c = $('#lbTag'), l = app.customization, key = [app.name, l.title, l.frame, l.ink, c.clientWidth, document.fonts && document.fonts.status].join('|'); if (key === tagKey || !c.clientWidth) return; tagKey = key;
    c.width = c.clientWidth * 2; c.height = c.clientHeight * 2; const x = c.getContext('2d'); x.scale(2, 2); Cosmetics.nameTag(x, app.name || 'Jugador', c.clientWidth / 2, c.clientHeight - 14, Object.assign({}, l, { title: '' }), 1.7);
  }

  function draw(t, dt) {
    if (!$('#homeCard').classList.contains('lobby') || document.hidden) return;
    paintSky(t); paintTag(); if (!tried) start();
    const look = Game.myInfo(), o = hero || flat, now = performance.now(); if (now - seen > 1500 && !touch) { o.yaw = HOME; spin = 0; } seen = now; // al volver a la portada, de frente
    if (!touch) { o.yaw += spin * dt; spin *= Math.exp(-dt * 2.6); if (Math.abs(spin) < 0.05) spin = 0; idle += dt; }
    if (!touch && !spin && idle > 5) { const goal = HOME + Math.round((o.yaw - HOME) / TAU) * TAU, k = 1 - Math.exp(-dt * 1.8); o.yaw += (goal - o.yaw) * k; if (hero) hero.pitch += (0.07 - hero.pitch) * k; } // si nadie lo toca, vuelve a mirar de frente
    if (!hero) { const w = cv.clientWidth, h = cv.clientHeight; if (w && h) { const q = 420; if (cv.width !== q) { cv.width = q; cv.height = 560; } R2d(look, t); } $('#lbLoad').classList.add('hidden'); return; }
    if (!calm && idle > next && !hero.gesture) { next = idle + 12 + Math.random() * 8; hero.act(GESTURES[turn++ % 3]); } if (idle < 1) next = 11;
    const c = LOOK[season().world]; hero.speed = touch ? 0 : spin; hero.set(look, { football: app.sport === 'football', stage: c[0], glow: c[1] });
    frame.wide = cv.clientWidth < cv.clientHeight ? 136 : 100; // en vertical se aleja un poco para que quepa la mascota entre los botones
    const on = hero.draw(calm && !hero.gesture ? 1 : t, dt); $('#lbLoad').classList.toggle('hidden', on || hero.ready);
    // En dispositivos lentos se baja la nitidez hasta que vaya fluido.
    if (on) { const now = performance.now(); if (now - fps[1] < 400) { fps[0]++; fps.sum = (fps.sum || 0) + now - fps[1]; } fps[1] = now; if (fps.sum > 2500) { const rate = fps[0] / fps.sum * 1000; if (rate < 38 && (hero.quality || 1) > 0.5) hero.quality = (hero.quality || 1) - 0.2; fps[0] = fps.sum = 0; } }
  }
  const R2d = (l, t) => Game.R.drawPreview(cv, l.char, l.team, calm ? 0 : t, l.animations, l.customization, { angle: flat.yaw });

  window.Lobby = { render, draw, play, eventOf, get hero() { return hero; }, modes: Object.keys(MODES), get mode() { return mode; } };
  render(); if (window.Scenes) Scenes.refresh($('#homeCard')); if (window.Icons && Icons.sweep) Icons.sweep($('#homeCard'));
})();
