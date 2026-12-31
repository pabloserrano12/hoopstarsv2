/* Dos personas en el mismo aparato: cada una con su lado del teclado o su mitad de la pantalla.
   Partidos: uno contra otro o juntos contra la máquina. Carreras: a pantalla partida (la parte de la carrera está en race-ui.js). */
(function () {
  'use strict';
  const { app, $, esc, R } = Game, touchy = ('ontouchstart' in window) || navigator.maxTouchPoints > 0, SAVE = 'hoopstars.duo', phone = matchMedia('(pointer: coarse) and (hover: none)').matches;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE) || 'null') || {}; } catch (e) { return {}; } })(), store = () => { try { localStorage.setItem(SAVE, JSON.stringify(saved)); } catch (e) { /* sin guardar */ } };
  const fresh = () => { const o = Game.randOpp(app.team); return { char: o.char, team: o.team, customization: Object.assign({}, o.customization, { title: '' }) }; };
  // La otra persona: su nombre y su aspecto se recuerdan de una vez para otra.
  function guest() {
    if (!saved.look || !Number.isInteger(saved.look.char)) saved.look = fresh();
    const l = saved.look; return { name: String(saved.name || '').trim().slice(0, 14) || 'Jugador 2', char: Math.abs(l.char) % Sim.BASE_CHARS, team: Math.abs(l.team | 0) % Sim.TEAMS.length, customization: Sim.normalizeCustomization(l.customization) };
  }
  let sport = null; const way = () => (saved.way === 'team' ? 'team' : 'vs');
  function open() {
    sport = sport || app.sport; const race = sport === 'race', g = guest(), seg = (list, now, act) => '<div class="seg">' + list.map(([id, n, l]) => '<button type="button" class="' + (id === now ? 'on' : '') + '" data-act="' + act + '" data-id="' + id + '" aria-pressed="' + (id === now) + '"' + (l ? ' aria-label="' + l + '"' : '') + '>' + n + '</button>').join('') + '</div>';
    const keys = (p) => (phone ? '<small>' + (p === 'p1' ? 'Botones de la izquierda' : 'Botones de la derecha') + '</small>' : '<small>Se mueve con ' + ['l', 'r'].map((a) => Controls.first(p, a)).join(' ') + '</small>');
    Game.showPanel('<div class="panel duo"><h2>Dos jugadores</h2><p>Jugad los dos en este mismo aparato.</p>' + seg(Sports.IDS.map((id) => [id, Sports.LIST[id].icon, Sports.LIST[id].name]), sport, 'duo-sport') +
      seg(race ? [['vs', 'Solo los dos'], ['team', 'Con más coches']] : [['vs', 'Uno contra otro'], ['team', 'Juntos contra la máquina']], way(), 'duo-way') +
      '<div class="duo-pair"><section><canvas id="duoA" width="260" height="300"></canvas><b translate="no">' + esc(app.name || 'Jugador 1') + '</b>' + keys('p1') + '</section><section><canvas id="duoB" width="260" height="300"></canvas><input id="duoName" maxlength="14" placeholder="Jugador 2" autocomplete="off" aria-label="Nombre del jugador 2" value="' + esc(saved.name || '') + '">' + keys('p2') + '<button class="btn small ghost" data-act="duo-look">🎲 Otro aspecto</button></section></div>' +
      '<div class="end-actions"><button class="btn primary" data-act="duo-go">' + (race ? 'Elegir circuito →' : '¡A jugar!') + '</button>' + (phone ? '' : '<button class="btn" data-act="duo-keys">Ver o cambiar las teclas</button>') + '<button class="btn ghost" data-act="close-modal">Cerrar</button></div></div>');
    if (window.Icons) Icons.sweep($('#modal')); $('#duoName').addEventListener('input', (e) => { saved.name = e.target.value; store(); });
    const me = Game.myInfo(), pose = () => { const a = $('#duoA'), b = $('#duoB'); if (!a || !b) return; const t = performance.now() / 1000; R.drawPreview(a, me.char, me.team, t, me.animations, me.customization, { angle: 0.5 }); R.drawPreview(b, g.char, rival(me, g).team, t + 1.3, null, g.customization, { angle: -0.5 }); requestAnimationFrame(pose); }; pose();
  }
  const rival = (me, g) => Object.assign({}, g, { team: way() === 'team' ? me.team : g.team === me.team ? (g.team + 1) % Sim.TEAMS.length : g.team });
  function go() {
    const g = guest(), me = Game.myInfo(); app.sport = sport; Game.saveProfile(); Game.renderMenu();
    if (sport === 'race') { Race.setup(false, Object.assign(g, { more: way() === 'team' })); return; }
    const foe = (me.team + 1 + Math.floor(Math.random() * (Sim.TEAMS.length - 1))) % Sim.TEAMS.length, cpu = () => Object.assign(Game.randOpp(me.team), { team: foe }), mate = rival(me, g);
    Game.startLocal({ kind: 'quick', diff: 2, sport, venue: 'random', duo: way(), players: way() === 'team' ? [Object.assign({ human: true }, me), Object.assign({ human: true }, mate), cpu(), cpu()] : [me, mate] });
    if (phone && innerHeight > innerWidth) Game.toast('Girad el móvil: así cabéis mejor los dos.');
  }
  Object.assign(Game.acts, {
    'duo-open'() { sport = app.sport; open(); }, 'duo-sport'(el) { sport = el.dataset.id; open(); }, 'duo-way'(el) { saved.way = el.dataset.id; store(); open(); }, 'duo-look'() { saved.look = fresh(); store(); open(); }, 'duo-go'() { go(); },
    'duo-keys'() { Game.acts['ctl-tab']({ dataset: { id: 'duo' } }); },
  });

  // ------------------------------------------------ mandos en la pantalla: media para cada uno
  const LAY = { basketball: [['z', 'SUPER'], ['x', 'ROBAR'], ['d', 'AMAGO'], ['u', 'TIRO']], football: [['z', 'SUPER'], ['x', 'ROBAR'], ['pass', 'PASAR'], ['c', 'CHUTAR']], volley: [['z', 'SUPER'], ['x', 'COLOCAR'], ['u', 'SALTAR'], ['c', 'REMATAR']], turbo: [['x', 'TURBO'], ['c', 'SALTAR']], race: [['c', 'NITRO'], ['d', 'FRENO'], ['x', 'DERRAPE']] };
  let box = null, push = null, kind = '';
  function pads(on, where, sp, onPush) {
    if (box) { box.remove(); box = null; } kind = sp; push = onPush; for (const T of Duo.touch) for (const k in T) delete T[k]; if (!on || !touchy) return;
    box = document.createElement('div'); box.id = 'duoTouch'; box.className = 's-' + sp; box.innerHTML = [0, 1].map((p) => '<div class="du-side" data-p="' + p + '"><div class="du-pad" data-p="' + p + '"><i></i><i></i><b></b></div><div class="du-btns">' + LAY[sp].map(([k, t], i) => '<button type="button" data-p="' + p + '" data-k="' + k + '" class="' + (i === LAY[sp].length - 1 ? 'hot' : k === 'z' ? 'sup' : '') + '">' + t + '</button>').join('') + '</div></div>').join('');
    where.appendChild(box);
    for (const b of box.querySelectorAll('button')) {
      const T = Duo.touch[+b.dataset.p], k = b.dataset.k, set = (v) => (e) => { e.preventDefault(); if (v) try { b.setPointerCapture(e.pointerId); } catch (err) { /* da igual */ } T[k] = v; b.classList.toggle('on', v); push(+b.dataset.p, 0); };
      b.addEventListener('pointerdown', set(true)); b.addEventListener('pointerup', set(false)); b.addEventListener('pointercancel', set(false));
    }
    for (const pad of box.querySelectorAll('.du-pad')) {
      const p = +pad.dataset.p, T = Duo.touch[p], knob = pad.querySelector('b'); let id = null, tapDir = 0, tapAt = 0;
      const move = (e) => { const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, m = r.width * 0.3, two = kind === 'football'; T.l = x < -9; T.r = x > 9; if (two) { T.u = y < -14; T.d = y > 14; } knob.style.transform = 'translate(' + Math.max(-m, Math.min(m, x)) + 'px,' + (two ? Math.max(-m, Math.min(m, y)) : 0) + 'px)'; return T.l ? -1 : T.r ? 1 : 0; };
      pad.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch (err) { /* da igual */ } const dir = move(e), now = performance.now(); let dash = 0; if (dir && dir === tapDir && now - tapAt < 300) { dash = dir; tapDir = 0; } else { tapDir = dir; tapAt = now; } push(p, dash); });
      pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) { move(e); push(p, 0); } });
      const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; T.l = T.r = false; if (kind === 'football') T.u = T.d = false; push(p, 0); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, end);
    }
    box.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ------------------------------------------------ teclas y barra SUPER de cada uno, debajo de la pista
  const NAMES = { basketball: [['l', ''], ['r', 'Mover'], ['u', 'Tirar'], ['d', 'Amagar'], ['x', 'Robar'], ['c', 'Alley-oop'], ['z', 'SUPER']], football: [['l', ''], ['r', ''], ['u', ''], ['d', 'Mover'], ['x', 'Robar'], ['c', 'Chutar'], ['pass', 'Pasar'], ['z', 'SUPER']], volley: [['l', ''], ['r', 'Mover'], ['u', 'Saltar'], ['x', 'Colocar'], ['c', 'Rematar'], ['z', 'SUPER']], turbo: [['l', ''], ['r', 'Mover y balancear'], ['u', 'Saltar'], ['z', 'Turbo']] };
  let marks = [];
  function start(L) {
    const el = $('#duoControls'); pads(true, $('#stage'), L.sport, Game.duoPush);
    el.innerHTML = [0, 1].map((p) => '<div class="du-info"><b translate="no">' + esc(L.info[p].name) + '</b><u><i></i></u><span>' + NAMES[L.sport].map(([a, t]) => '<kbd translate="no">' + Controls.first('p' + (p + 1), a) + '</kbd>' + (t ? ' <em>' + t + '</em>' : '')).join(' ') + '</span></div>').join(''); marks = [-1, -1];
  }
  function tick(s) {
    const bars = $('#duoControls').querySelectorAll('u i'); for (const p of [0, 1]) { const m = Math.round((s.p[p] || {}).m || 0); if (m === marks[p] || !bars[p]) continue; marks[p] = m; bars[p].style.width = m + '%'; bars[p].classList.toggle('full', m >= 100 && kind !== 'turbo'); const b = box && box.querySelector('.sup[data-p="' + p + '"]'); if (b) { b.style.setProperty('--m', m + '%'); b.classList.toggle('ready', m >= 100); } }
    if (box) box.classList.toggle('hidden', !!s.intro);
  }
  Game.onLeave.push(() => pads(false));
  const Duo = window.Duo = { open, guest, start, tick, pads, touch: [{}, {}] };
})();
