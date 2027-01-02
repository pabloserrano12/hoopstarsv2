/* La página principal ES la sala de tu grupo: tú en el centro, tus amigos a tu lado (hasta 32) y unos pocos botones.
   Lobby.render() pone los datos al día, Lobby.draw(t, dt) pinta cada fotograma y Lobby.play() empieza lo elegido. */
(function () {
  'use strict';
  const { app, $, esc, send, toast, R } = Game, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2;
  try { indexedDB.deleteDatabase('hoop3d'); } catch (_) { /* restos de la versión en 3D */ }
  const GLOW = { winter: '#8fe9ff', neon: '#8fe9ff', jungle: '#8fe9ff', ocean: '#8fe9ff', space: '#8fe9ff', haunted: '#8fe9ff' };
  const day = () => Pass.dayKey(new Date()), season = () => Pass.seasonAt(day()), few = (n, s) => n + ' ' + s + (n === 1 ? '' : 's');
  const group = () => (app.party && app.party.members.length > 1 ? app.party : null), boss = () => !!app.party && app.party.host === app.party.you;

  // ------------------------------------------------ modo de hoy: uno distinto cada día para cada deporte, el mismo para todos
  const eventOf = (id) => Sim.modeOfDay(id || sport()), event = (id) => Sim.MODES[eventOf(id)];
  // Con la votación el deporte del grupo no se sabe hasta que se vota: los textos no hablan de ninguno.
  const voting = () => !!group() && !!group().settings.vote;
  const racing = () => !voting() && (group() ? group().settings.sport : app.sport) === 'race', sport = () => { const s = group() ? group().settings.sport : app.sport; return Sports.IDS.includes(s) ? s : Sports.of(app.sport); }, football = () => sport() === 'football';

  // ------------------------------------------------ modos de juego: lo que hace el botón JUGAR
  const SOLO = {
    online: { name: 'Partido online', sub: () => 'Contra otra persona conectada', icon: '🌐', color: '#1b86ff' },
    cpu: { name: 'Contra la máquina', sub: () => 'Un partido rápido, sin esperar', icon: '🤖', color: '#8c46e0', go: () => (racing() ? Race.setup(false) : Game.startLocal({ kind: 'quick', diff: 2, size: 1, sport: sport(), venue: 'random' })) },
    duo: { name: 'Dos en este aparato', sub: () => 'Con alguien a tu lado', icon: '👥', color: '#0f9fb5', go: () => Game.acts['duo-open']() },
    event: { name: 'Modo de hoy', sub: () => event().name + '. Mañana, otro', icon: '🔥', color: '#e8203f', go: () => (racing() ? Race.local({ map: 'random', rivals: 5, diff: 2, laps: 3, sky: 'random', mode: eventOf() }) : Game.startLocal({ kind: 'quick', diff: 2, size: 1, sport: sport(), mode: eventOf(), venue: 'random' })) },
    free: { name: 'Pista libre', sub: () => (sport() === 'volley' ? 'Contra la pared: bate tu récord' : 'Practica sin rival y sin reloj'), icon: '🏀', color: '#16a65a', go: () => (racing() ? Race.setup(true) : Game.startLocal({ kind: 'training', training: true, sport: sport() })) },
  };
  // En las carreras los mismos modos se cuentan de otra manera, y no hay dos contra dos.
  const RACE = { online: ['Carrera online', 'Contra otra persona conectada'], cpu: ['Contra la máquina', 'De 1 a 7 rivales, tú eliges circuito'], duo: ['Dos en este aparato', 'A pantalla partida'], free: ['Entrenar solo', 'Da vueltas y bate tu récord'], duel: ['Carrera', 'Corre todo el grupo a la vez'], tourney: ['Torneo', 'Por rondas o todos en una carrera'], event: 0 };
  const modesOf = (all) => Object.fromEntries(Object.entries(all).filter(([id]) => !racing() || id in RACE).map(([id, m]) => [id, racing() && RACE[id] ? Object.assign({}, m, { name: RACE[id][0], sub: () => RACE[id][1], icon: id === 'free' || id === 'duel' ? '🏎️' : m.icon }) : m]));
  const TEAM = {
    duel: { name: 'Uno contra uno', sub: () => 'Dos del grupo; los demás miran', icon: '⚡', color: '#e8203f', need: 2 },
    doubles: { name: 'Dos contra dos', sub: () => 'Equipos al azar. Hacen falta 4', icon: '🙌', color: '#1b86ff', need: 4 },
    tourney: { name: 'Torneo', sub: () => 'Juega todo el grupo', icon: '🏆', color: '#ff8a1a', need: 2 },
  };
  const KEY = 'hoopMode', stored = () => { try { return localStorage.getItem(KEY); } catch (_) { return ''; } };
  let mode = SOLO[stored()] ? stored() : 'online', team = 'duel';
  // Con dos personas no hay dos contra dos: se queda en uno contra uno.
  const teamMode = () => (TEAM[team].need > group().members.length || (racing() && team === 'doubles') ? 'duel' : team), soloMode = () => (racing() && !(mode in RACE) ? 'cpu' : mode);
  const watching = () => { const p = group(), me = p && p.members.find((m) => m.id === p.you); return p && p.live.length && me && !me.busy ? p.live[0] : null; };
  const cup = () => { const p = group(); return p && p.tourney && p.tourney.status === 'running'; };
  function play() {
    const p = group();
    if (p) {
      const live = watching();
      if (live) send({ t: 'spectate', mid: live.mid });
      else if (cup()) toast(p.tourney.nextIn ? 'La siguiente ronda empieza en ' + p.tourney.nextIn + ' s.' : 'El torneo está en marcha.');
      else if (p.series) toast('El mixto sigue en unos segundos.');
      else if (!boss()) toast('Empieza el anfitrión: ' + (p.members.find((m) => m.id === p.host) || {}).name + '.');
      else send({ t: 'party_go', kind: teamMode() });
      return true;
    }
    const m = SOLO[soloMode()]; if (!m.go) return false; m.go(); return true;
  }
  // El modo de hoy en grupo es un interruptor: vale para el uno contra uno, el dos contra dos y los torneos.
  const mixed = (p) => !!p.settings.vote || p.settings.sport === 'mix', canDaily = (p) => !!p.settings.vote || !['crazy', 'court'].includes(p.settings.sport), dailyOn = (p) => !!p.settings.daily && canDaily(p), dailyName = (p) => (mixed(p) ? 'el de cada deporte' : event(p.settings.sport).name);
  const dailyTile = (p) => { const on = dailyOn(p), mix = mixed(p); return !canDaily(p) ? '' : '<section class="md-group"><h3>Modo de hoy</h3><button type="button" class="md-day' + (on ? ' on' : '') + '" data-act="lobby-daily" aria-pressed="' + on + '"' + (boss() ? '' : ' disabled') + '><i>🔥</i><span><b>' + (mix ? 'El del deporte que toque' : esc(event(p.settings.sport).name)) + '</b><small>' + (mix ? 'Reglas especiales que cambian cada día.' : esc(event(p.settings.sport).text)) + '</small></span><em>' + (on ? 'Activado' : 'Desactivado') + '</em></button></section>'; };
  Game.acts['lobby-daily'] = () => { const p = group(); if (p && boss()) send({ t: 'party_set', daily: !p.settings.daily }); };
  // El deporte del grupo lo elige el anfitrión.
  function pickSport(id) { if (!group()) return false; if (boss()) send({ t: 'party_set', sport: id }); else toast('Los ajustes los elige el anfitrión.'); return true; }

  // En solitario, un botón abre las cinco tarjetas a pantalla completa. Mientras están abiertas, la sala de detrás no se pinta.
  const sheet = $('#sportSheet'), openSport = () => !sheet.classList.contains('hidden');
  function showSport() { const s = Sports.of(app.sport), c = $('#lbSport canvas'); $('#lbSportName').textContent = I18n.t(Sports.LIST[s].name); if (c.dataset.scene !== 'mini-' + s) { c.dataset.scene = 'mini-' + s; c.dataset.ok = ''; if (window.Scenes) Scenes.refresh($('#lbSport')); } }
  function closeSports() { if (!openSport()) return; sheet.classList.add('hidden'); sheet.classList.remove('picked'); if (window.Scenes) Scenes.all = null; if (app.screen === 'menu') $('#lbSport').focus({ preventScroll: true }); }
  Game.acts['sport-open'] = () => { if (group()) return; sheet.classList.remove('hidden'); if (window.Scenes) { Scenes.all = sheet; Scenes.refresh(sheet); } const on = sheet.querySelector('.on') || sheet.querySelector('[data-sport]'); on.focus({ preventScroll: true }); };
  Game.acts['sport-close'] = closeSports;
  $('#sportPick').addEventListener('click', (e) => { if (!e.target.closest('button') || !openSport()) return; const was = app.sport; sheet.classList.add('picked'); setTimeout(() => { closeSports(); if (app.sport !== was && window.Juice) Juice.sport(app.sport); }, calm ? 0 : 380); }); // se ve cuál has elegido y se cierra
  document.addEventListener('keydown', (e) => {
    if (!openSport()) return; const all = [...sheet.querySelectorAll('button')], i = all.indexOf(document.activeElement), step = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape') closeSports(); else if (step) all[(i + step + all.length) % all.length].focus(); else return; e.preventDefault(); e.stopPropagation();
  }, true);

  const ART = (attr) => { const m = attr.match(/data-(?:id|menu-page|menu-subpage|act)="([\w-]+)"(?!.*data-id)/); return 't-' + (m[1] === 'tuto-start' ? 'tutorial' : m[1]); };
  const card = (attr, icon, color, name, sub, on) => '<button type="button" class="md-tile' + (on ? ' on' : '') + '" style="--c:' + color + '" ' + attr + '>' + Scenes.scene(ART(attr)) + '<b>' + esc(name) + '</b><small>' + esc(sub) + '</small></button>';
  Game.pages.modes = { render() {
    const p = group(), box = $('#modesBody'); if (!box) return;
    const list = (all, now) => Object.entries(all).map(([id, m]) => card('data-act="lobby-mode" data-id="' + id + '" aria-pressed="' + (id === now) + '"', m.icon, m.color, m.name, m.sub(), id === now)).join('');
    box.innerHTML = '<div class="page-heading"><h2>¿A qué jugamos?</h2><p>' + (p ? (boss() ? (voting() ? 'Elige cómo jugáis. El deporte se vota al pulsar JUGAR.' : 'Elige qué jugáis. Luego pulsa JUGAR.') : 'Lo elige el anfitrión del grupo.') : 'Elige uno. Luego pulsa JUGAR.') + '</p></div>' +
      (p ? '<section class="md-group"><h3>Con tu grupo</h3><div class="md-list">' + list(modesOf(TEAM), teamMode()) + '</div></section>' + dailyTile(p) : '<section class="md-group"><div class="md-list md-five">' + list(modesOf(SOLO), soloMode()) + '</div></section>') +
      '<section class="md-group"><h3>Más cosas</h3><div class="md-list">' + card('data-menu-subpage="local"', '⚙️', '#ff8a1a', racing() ? 'Torneo contra la máquina' : 'Partido a medida', racing() ? 'Hasta 32 coches, o mezclado con otro deporte' : 'Dificultad, reglas, 2 contra 2 y torneo') + (racing() ? card('data-act="garage"', '🏎️', '#1f2f6b', 'Mi coche', 'Cámbiale el color, las llantas y todo') : card('data-menu-page="courts"', '🎨', '#1b86ff', 'Pistas', 'Dibuja la tuya o juega en las de otros') + card('data-act="tuto-start"', '🎓', '#16a65a', 'Tutorial', 'Aprende a jugar en dos minutos')) + '</div></section>';
    if (window.Icons && Icons.sweep) Icons.sweep(box);
  } };
  Game.acts['lobby-mode'] = (el) => {
    const id = el.dataset.id;
    if (group()) { if (!boss()) return toast('Lo elige el anfitrión.'); if (TEAM[id].need > group().members.length) return toast('Hacen falta ' + TEAM[id].need + ' personas en el grupo.'); team = id; }
    else { mode = SOLO[id] ? id : 'online'; try { localStorage.setItem(KEY, mode); } catch (_) { /* sin guardar */ } }
    Game.setMenuPage('play'); render();
  };
  Game.acts.garage = () => { Game.hidePanel(); Game.setMenuPage('player'); Game.shop.go('garage'); };
  Game.acts['lobby-look'] = () => { Game.hidePanel(); Game.setMenuPage('player'); Game.shop.go('look'); };

  // ------------------------------------------------ fichas: la tuya y la de quien toques
  const cell = (n, l) => '<div><b>' + (n || 0) + '</b><span>' + l + '</span></div>';
  Game.acts['lobby-me'] = () => {
    const s = app.shop.stats || {};
    Game.showPanel('<div class="panel lb-card"><h2>' + esc(app.name || 'Jugador') + '</h2><p>' + esc(Shop.titleName(app.customization.title) || 'Sin título') + ' · Nivel ' + Pass.level(app.pass) + '</p><div class="lb-stats">' + cell(s.matches, 'Partidos') + cell(s.wins, 'Victorias') + cell(s.threes, 'Triples') + cell(s.dunks, 'Mates') + cell(s.blocks, 'Tapones') + cell(app.shop.coins, 'Monedas') + '</div><div class="sw-box" id="swMine"></div>' + (app.account || app.accountToken ? '' : '<div class="sw-ask"><p><b>Tu progreso solo está en este aparato.</b> Con una cuenta no se pierde.</p><button class="btn small primary" data-act="account-register">Crear cuenta</button><button class="btn small" data-act="account-login">Entrar</button></div>') +
      '<div class="end-actions"><button class="btn primary" data-act="lobby-look">Cambiar aspecto</button><button class="btn" data-act="dance">🕺 ' + (Dances.own() ? 'Dejar de bailar' : 'Bailar') + ' <kbd>B</kbd></button><button class="btn" data-act="home-title">Nombre y título</button><button class="btn ghost" data-act="close-modal">Cerrar</button></div></div>'); Showcase.own('swMine');
  };
  const oldTitle = Game.acts['home-title']; Game.acts['home-title'] = (el) => { Game.hidePanel(); oldTitle(el); };
  // Las vitrinas de los demás se piden al abrir su ficha.
  let asking = null; const askShow = (ref, msg) => { asking = ref; send(Object.assign({ t: 'show' }, msg)); };
  const onShow = (m) => { if (m.ref !== asking) return; const box = $('#swOther'); if (!box) return; if (m.d) Showcase.fill('swOther', m.d, false); else box.innerHTML = '<p class="sw-none">No tiene cuenta, así que no tiene vitrina.</p>'; };
  const waitBox = '<div class="sw-box" id="swOther"><p class="sw-none">Cargando…</p></div>';
  // ¿Ya somos amigos? Lo dice la lista de gente conectada; el nombre es el plan B mientras llega.
  const isPal = (m) => (crowdNow && crowdNow.list.some((q) => q.id === m.id && q.pal)) || friends.some((f) => f.here && f.name === m.name);
  const palBtn = (m, cls) => (isPal(m) ? '' : '<button class="btn ' + cls + '" data-act="grp-friend" data-id="' + m.id + '"' + (asked('friend', m.id) ? ' disabled>Pedido ✓' : '>Ser amigos') + '</button>');
  Game.acts['grp-friend'] = (el) => {
    if (!app.account) return Game.askAccount('Para guardar amigos hace falta una cuenta.'); const id = +el.dataset.id; send({ t: 'friend_ask', id }); sent.set('friend' + id, Date.now() + 30000); el.disabled = true; el.textContent = 'Pedido ✓';
  };
  Game.acts['friend-show'] = (el) => { const f = friends.find((q) => q.user === el.dataset.user); if (!f) return; Game.showPanel('<div class="panel lb-card"><h2>' + esc(f.name) + '</h2><p>' + (f.busy ? 'Jugando' : f.on ? 'Conectado' : 'Desconectado') + '</p>' + waitBox + '<div id="palRace"></div><button class="btn primary" data-act="gift-pick" data-user="' + esc(f.user) + '" data-name="' + esc(f.name) + '">🎁 Hacerle un regalo</button><button class="btn ghost" data-act="close-modal">Cerrar</button></div>'); Race.getTimes().then(() => { const box = $('#palRace'); if (!box) return; const l = Cars.MAP_IDS.filter((map) => Race.palsOf(map).some((r) => r.u === f.user)); if (l.length) box.innerHTML = '<p><b>Corre contra su mejor vuelta</b></p><div class="fr-row">' + l.map((map) => '<button class="btn small" data-act="race-dare" data-user="' + esc(f.user) + '" data-map="' + map + '">' + esc(Cars.MAPS[map].name) + '</button>').join('') + '</div>'; }).catch(() => {}); askShow(f.user, { user: f.user }); };
  Game.acts['grp-card'] = (el) => { const m = app.party && app.party.members.find((q) => q.id === +el.dataset.id); if (m) memberCard(m); };
  function memberCard(m) {
    const free = !m.busy && !(app.party.tourney && app.party.tourney.status === 'running');
    Game.showPanel('<div class="panel lb-card"><h2>' + esc(m.name) + '</h2><p>' + esc((m.customization && Shop.titleName(m.customization.title)) || 'Sin título') + (m.id === app.party.host ? ' · Anfitrión' : '') + (m.busy === 2 ? ' · Sin conexión' : m.busy ? ' · Jugando' : '') + '</p><div class="lb-menu">' +
      (Dances.dancing(m.id) && !Dances.own() ? '<button class="btn primary" data-act="dance" data-id="' + m.id + '">🕺 Bailar igual</button>' : '') + (free ? '<button class="btn primary" data-act="lobby-duel" data-id="' + m.id + '">Retar a un 1 contra 1</button>' : '') + palBtn(m, '') +
      (boss() ? '<button class="btn danger" data-act="lobby-kick" data-id="' + m.id + '">Sacar del grupo</button>' : '') + '<button class="btn ghost" data-act="report-open" data-id="' + m.id + '" data-name="' + esc(m.name) + '">🚩 Denunciar</button><button class="btn ghost" data-act="close-modal">Cerrar</button></div>' + waitBox + '</div>'); askShow(m.id, { id: m.id });
  }
  Game.acts['lobby-duel'] = (el) => { send({ t: 'party_challenge', to: +el.dataset.id }); Game.hidePanel(); };
  Game.acts['lobby-kick'] = (el) => { send({ t: 'party_kick', id: +el.dataset.id }); Game.hidePanel(); };

  // ------------------------------------------------ amigos y grupo
  let friends = [];
  const codeCard = (p) => '<h3>Tu grupo</h3><p class="fr-code" aria-label="Código del grupo">' + p.code + '</p><p>Pásale este código a quien quieras. ' + p.members.length + ' de 32 personas.</p><div class="fr-row"><button class="btn primary" data-act="party-copy">🔗 Copiar enlace</button><button class="btn danger" data-act="party-leave">Salir del grupo</button></div>';
  // Quién hay en el grupo, con el botón de hacerse amigos al lado.
  const memberList = (p) => { const l = p.members.filter((m) => m.id !== p.you); return !l.length ? '' : '<h3 class="gp-who">En el grupo contigo</h3><div class="gp-list">' + l.map((m) => '<div class="fr-pal' + (m.busy === 2 ? '' : ' on') + (m.busy === 1 ? ' busy' : '') + '"><i aria-hidden="true"></i><button type="button" class="fr-name" data-act="grp-card" data-id="' + m.id + '"><b>' + esc(m.name) + '</b><small>' + (m.id === p.host ? 'Anfitrión · ' : '') + (isPal(m) ? 'Amigo' : m.busy === 2 ? 'Sin conexión' : m.busy ? 'Jugando' : 'Ver su ficha') + '</small></button>' + palBtn(m, 'small') + '</div>').join('') + '</div>'; };
  // Todos los que están conectados: invitar, entrar en su grupo o pedirle ser amigos. Lo ya pedido se queda marcado un rato.
  let crowdNow = null, shown = ''; const sent = new Map();
  const asked = (kind, id) => (sent.get(kind + id) || 0) > Date.now();
  function renderPeople() {
    const box = $('#ppList'); if (!box) return;
    const btn = (kind, m, text, cls) => '<button class="btn small ' + cls + '" data-act="pp-' + kind + '" data-id="' + m.id + '"' + (asked(kind, m.id) ? ' disabled>Pedido ✓' : ' aria-label="' + esc(text + ': ' + m.name) + '">' + text) + '</button>';
    const html = !crowdNow ? '<p class="fr-none">Buscando gente…</p>' : !crowdNow.list.length ? '<p class="fr-none">Ahora mismo no hay nadie más. Pásale el juego a un amigo y aparecerá aquí.</p>'
      : crowdNow.list.map((m) => '<div class="fr-pal pp on' + (m.busy ? ' busy' : '') + '"><i aria-hidden="true"></i><span><b>' + esc(m.name) + '</b><small>' + (m.here ? 'En tu grupo' : (m.busy ? 'Jugando' : 'Libre') + (m.grp ? ' · En un grupo de ' + m.grp : '')) + (m.pal ? ' · Amigo' : '') + '</small></span><div class="pp-acts">' +
        (m.here ? '' : (m.grp ? btn('join', m, m.open ? 'Unirme' : 'Pedir unirme', 'primary') : '') + (m.busy ? '' : btn('invite', m, 'Invitar', m.grp ? '' : 'primary'))) + (m.pal ? '' : btn('friend', m, 'Ser amigos', 'pp-pal')) + '<button class="pp-flag" data-act="report-open" data-id="' + m.id + '" data-name="' + esc(m.name) + '" aria-label="' + esc('Denunciar: ' + m.name) + '" title="Denunciar">🚩</button></div></div>').join('') + (crowdNow.n > crowdNow.list.length ? '<p class="fr-none">Y ' + (crowdNow.n - crowdNow.list.length) + ' más.</p>' : '');
    $('#ppCount').textContent = crowdNow ? '(' + crowdNow.n + ')' : ''; if (html === shown && box.firstChild) return; // sin repintar no se pierde el botón que estás pulsando
    const at = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset : null; box.innerHTML = shown = html;
    if (at) { const el = box.querySelector('[data-act="' + at.act + '"][data-id="' + at.id + '"]'); if (el) el.focus(); }
  }
  const ask = (kind, msg) => { Game.acts['pp-' + kind] = (el) => { const id = +el.dataset.id; if (kind === 'friend' && !app.account) return Game.askAccount('Para guardar amigos hace falta una cuenta.'); send({ t: msg, id }); sent.set(kind + id, Date.now() + 30000); renderPeople(); }; };
  ask('invite', 'person_invite'); ask('join', 'person_join'); ask('friend', 'friend_ask');
  function renderGroup() {
    const p = app.party, box = $('#grpCard'); if (!box || !p) return; const mine = boss(), open = !!p.settings.open;
    box.innerHTML = codeCard(p) + memberList(p) + '<h3 class="gp-who">Quién puede entrar</h3><div class="gp-open" role="group" aria-label="Quién puede entrar">' + [[false, 'Con permiso', 'Tienen que pedirlo'], [true, 'Cualquiera', 'Entran sin preguntar']].map(([v, n, s]) => '<button type="button" data-act="group-open" data-open="' + (v ? 1 : '') + '" aria-pressed="' + (v === open) + '"' + (mine ? '' : ' disabled') + '><b>' + n + '</b><small>' + s + '</small></button>').join('') + '</div><p class="hint">' + (mine ? 'Quien tenga el código o una invitación entra siempre.' : 'Los ajustes los cambia el anfitrión.') + '</p>';
    if (window.Icons) Icons.sweep(box);
  }
  Game.acts['group-open'] = (el) => send({ t: 'party_set', open: !!el.dataset.open });
  Game.pages.group = { render() { if (!app.party) return Game.setMenuPage('friends'); look(); renderGroup(); } };
  function renderFriends() {
    const p = app.party, box = $('#frGroup'); if (!box) return;
    box.innerHTML = p ? codeCard(p) + memberList(p)
      : '<h3>Crea un grupo</h3><p>Te damos un código. Tus amigos lo escriben y aparecen a tu lado en la página principal.</p><button class="btn primary" data-act="party-create">Crear grupo</button>';
    renderPeople(); if (Game.pushDraw) Game.pushDraw();
    $('#frList').innerHTML = !app.account ? '<p class="fr-none">Con una cuenta puedes guardar a tus amigos y ver cuándo están conectados.</p><button class="btn" data-act="account-login">Entrar o crear cuenta</button>'
      : (friends.length ? friends.slice().sort((a, b) => b.on - a.on || a.user.localeCompare(b.user)).map((f) => '<div class="fr-pal' + (f.on ? ' on' : '') + '"><i aria-hidden="true"></i><button type="button" class="fr-name" data-act="friend-show" data-user="' + esc(f.user) + '"><b>' + esc(f.name) + '</b><small>' + (f.here ? 'En tu grupo' : f.busy ? 'Jugando' : f.on ? 'Conectado' : 'Desconectado') + '</small></button>' + (f.on && !f.here && !f.busy ? '<button class="btn small primary" data-act="friend-invite" data-user="' + esc(f.user) + '">Invitar</button>' : !f.on && f.bell ? '<button class="btn small" data-act="friend-invite" data-user="' + esc(f.user) + '">🔔 Avisar</button>' : '') + '<button class="fr-gift" data-act="gift-pick" data-user="' + esc(f.user) + '" data-name="' + esc(f.name) + '" aria-label="Regalar algo a ' + esc(f.name) + '">🎁</button><button class="fr-del" data-act="friend-del" data-user="' + esc(f.user) + '" aria-label="Quitar a ' + esc(f.name) + '">✕</button></div>').join('') : '<p class="fr-none">Aún no tienes amigos guardados. Pulsa «Ser amigos» en la lista de gente conectada o escribe aquí su nombre.</p>') +
        '<form id="frForm" class="fr-row"><input id="frUser" maxlength="24" placeholder="Su nombre" autocomplete="off" autocapitalize="none" aria-label="Nombre de tu amigo"><button class="btn">Añadir</button></form>';
  }
  document.addEventListener('submit', (e) => { if (e.target.id !== 'frForm') return; e.preventDefault(); const v = $('#frUser').value.trim(); if (v) { send({ t: 'friend_ask', user: v }); $('#frUser').value = ''; } });
  const look = () => { send({ t: 'friends' }); send({ t: 'people' }); };
  Game.pages.friends = { render() { look(); renderFriends(); Cards.door(); if (window.Bring) Bring.card(); } };
  setInterval(() => { if (app.screen === 'menu' && app.menuPage === 'friends' && !document.hidden) look(); }, 4000);
  Game.acts['friend-ask'] = (el) => { send({ t: 'friend_ask', id: +el.dataset.id }); Game.hidePanel(); };
  Game.acts['friend-invite'] = (el) => { send({ t: 'friend_invite', user: el.dataset.user }); el.disabled = true; };
  Game.acts['friend-del'] = (el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Quitar?'; return; } send({ t: 'friend_del', user: el.dataset.user }); };
  // Avisos de otras personas: una tarjeta que no tapa lo que estás haciendo. Jugando se guardan hasta que vuelvas.
  const ASKS = {
    invite: { text: (m) => '<b>' + esc(m.name) + '</b> te invita a su grupo' + (m.n > 1 ? ' (' + m.n + ' personas)' : '') + '.' + (m.lose && group() ? ' Saldrías del tuyo.' : ''), yes: 'Entrar', go: (m) => send({ t: 'party_join', code: m.code }) },
    join: { text: (m) => '<b>' + esc(m.name) + '</b> quiere entrar en tu grupo.', yes: 'Dejar entrar', go: (m) => send({ t: 'join_yes', from: m.from }) },
    friend: { text: (m) => '<b>' + esc(m.name) + '</b> (' + esc(m.user) + ') quiere ser tu amigo.', yes: 'Aceptar', go: (m) => send({ t: 'friend_yes', user: m.user }) },
    gift: { text: (m) => '<b>' + esc(m.name) + '</b> te ha enviado un regalo.' + (m.n > 1 ? ' Y tienes ' + (m.n - 1) + ' más.' : ''), yes: 'Abrir', go: () => Gifts.openAll() },
  };
  let waiting = [], showing = null;
  function asks() {
    const box = $('#askBox'), now = Date.now(); waiting = waiting.filter((q) => q.until > now && (q.kind !== 'join' || app.party));
    const q = app.screen === 'menu' ? waiting[0] : null; if (q === showing && q) return; showing = q || null; box.classList.toggle('hidden', !q); if (!q) { box.innerHTML = ''; return; }
    box.innerHTML = '<p>' + ASKS[q.kind].text(q.m) + '</p><div><button class="btn small primary" data-act="ask-yes">' + ASKS[q.kind].yes + '</button><button class="btn small" data-act="ask-no">Ahora no</button></div>';
  }
  function newAsk(kind, m) {
    waiting = waiting.filter((q) => !(q.kind === kind && (kind === 'friend' ? q.m.user === m.user : q.m.from === m.from))); if (waiting.length > 5) return;
    waiting.push({ kind, m, until: kind === 'gift' ? Infinity : Date.now() + 55000 }); if (app.screen === 'game') kind !== 'gift' && toast(m.name + (kind === 'invite' ? ' te invita a su grupo.' : kind === 'join' ? ' quiere entrar en tu grupo.' : ' quiere ser tu amigo.')); else R.sfx('ui'); asks();
  }
  const answer = (yes) => () => { const q = showing; if (!q) return; waiting = waiting.filter((x) => x !== q); if (yes) ASKS[q.kind].go(q.m); else if (q.kind !== 'gift') send({ t: 'ask_no', kind: q.kind, from: q.m.from, user: q.m.user }); asks(); };
  Game.acts['ask-yes'] = answer(true); Game.acts['ask-no'] = answer(false);
  setInterval(asks, 1000);
  Game.net = {
    clip_new(m) { ClipsUI.incoming(m); },
    friends(m) { friends = m.list || []; ClipsUI.pals(); const typing = document.activeElement && document.activeElement.id === 'frUser' && document.activeElement.value; if (app.menuPage === 'friends' && !typing) renderFriends(); },
    people(m) { crowdNow = m; if (app.menuPage === 'friends') renderPeople(); else if (app.menuPage === 'group') renderGroup(); },
    show: onShow, card(m) { Cards.won(m.card); }, card_row(m) { Cards.risk(m); },
    friend_ask(m) { newAsk('friend', m); }, invite(m) { newAsk('invite', m); }, join_ask(m) { newAsk('join', m); },
  };

  // ------------------------------------------------ datos de la portada
  const put = (id, text) => { const el = $('#' + id); if (el && el.textContent !== I18n.t(text)) el.textContent = text; };
  function render() {
    const root = $('#homeCard'), fresh = Game.isNew(), s = season(), d = day(), lv = Pass.level(app.pass), top = lv >= Pass.LEVELS, xp = top ? Pass.LEVEL_XP : app.pass.xp % Pass.LEVEL_XP, p = group();
    steps = p ? 4 : Game.stage(); if (+root.dataset.stage < steps) root.dataset.grew = steps; root.dataset.stage = steps; // la portada crece con los partidos; en grupo, entera
    put('lbLevel', String(lv)); put('lbXp', top ? 'Nivel máximo' : xp + ' / ' + Pass.LEVEL_XP + ' XP'); Detail.coins([$('#lbCoins'), $('#pgCoins')], app.shop.coins);
    for (const el of root.querySelectorAll('.lb-xp u')) el.style.width = xp / Pass.LEVEL_XP * 100 + '%';
    const left = Pass.daysLeft(d); put('lbSeason', s.name + (Pass.seasonOpen(d) ? ' · ' + (left === 1 ? 'último día' : 'quedan ' + few(left, 'día')) : ''));
    const gifts = Pass.claimable(app.pass).length + (Pass.canClaimDaily(app.pass, d) ? 1 : 0) + (Pass.canSpin(app.pass, d) ? 1 : 0), dot = $('#lbGifts'); dot.classList.toggle('hidden', fresh || !gifts); dot.textContent = gifts; dot.setAttribute('aria-label', few(gifts, 'premio') + ' por recoger');
    // Botón de modo y JUGAR: solo o en grupo.
    const live = watching(), now = p ? modesOf(TEAM)[teamMode()] : modesOf(SOLO)[soloMode()];
    put('lbMode', now.name); put('playWord', live ? (live.sport === 'race' ? 'VER CARRERA' : 'VER PARTIDO') : p && !boss() ? 'ESPERA' : 'JUGAR');
    put('playSub', live ? (live.sport === 'race' ? 'Carrera de ' + live.race + ', va primero ' + live.a : live.a + ' contra ' + live.b) : cup() ? 'Siguiente ronda en unos segundos' : p && p.series ? 'Mixto: ahora toca ' + Sports.LIST[p.series.list[p.series.i]].low : p ? (dailyOn(p) ? 'Modo de hoy: ' + dailyName(p) : boss() ? (voting() ? 'Votáis el deporte y a jugar' : p.members.length + ' en el grupo') : 'Empieza el anfitrión') : fresh ? 'Contra un rival fácil' : now.sub());
    $('.hero-play').classList.toggle('long', !!live);
    $('#lbSport').classList.toggle('hidden', !!p); if (p) closeSports(); else showSport();
    const pill = $('#lbGroup'); pill.innerHTML = app.party ? '<b>' + app.party.code + '</b><span>' + few(app.party.members.length, 'persona') + '</span>' : '<b>＋</b><span>Invitar amigos</span>'; if (window.Icons) Icons.sweep(pill);
    pill.setAttribute('aria-label', app.party ? 'Tu grupo, código ' + app.party.code : 'Invitar amigos');
    root.style.setProperty('--glow', GLOW[s.world]); $('#lbSet').classList.toggle('hidden', !app.party); if (app.menuPage === 'group') { if (app.party) renderGroup(); else Game.setMenuPage('play'); } if (app.menuPage === 'friends') renderFriends(); if (app.menuPage === 'modes') Game.pages.modes.render();
    sky.key = '';
  }

  // ------------------------------------------------ la sala
  const cv = $('#lbStage'), cx = cv.getContext('2d'), sky = { key: '', at: 0 }, people = new Map(), says = new Map(), HOME = 0.34;
  let feet = 0, steps = 4, spots = [], taken = [], held = null, budget = 0, cursor = 0;
  // Fondo en tres capas: el paisaje de la temporada (se mueve), la pista (se dibuja una vez y se guarda) y las bombillas.
  const court = document.createElement('canvas'); let toysOn = false;
  // Lo que se mueve al tocarlo va en su propia capa: el fondo no se repinta por ello.
  function paintToys(w, h) {
    const c = $('#lbToys'); if (Toys.on !== toysOn) { toysOn = Toys.on; c.classList.toggle('hidden', !toysOn); if (!toysOn) c.width = c.height = 0; } if (!toysOn) return;
    const k = Math.min(1.5, window.devicePixelRatio || 1), W = Math.round(w * k), H = Math.round(h * k), x = c.getContext('2d'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); Toys.paint(x);
  }
  function paintSky(t, back) {
    const c = $('#lbSky'), w = c.clientWidth, h = c.clientHeight, s = season().world; if (w < 60 || h < 60) return;
    const floor = cv.offsetTop + feet, horizon = Math.round(Math.min(floor - cv.clientHeight * 0.25, cv.offsetTop + back - 16)), o = { w, h, floor, horizon, world: s, football: football(), race: racing(), volley: sport() === 'volley', turbo: sport() === 'turbo', tall: cv.clientHeight, crowded: floor - horizon > cv.clientHeight * 0.3, bulbs: cv.offsetTop - 2, away: Toys.away }, key = [w, h, floor, horizon, s, sport(), Toys.sync(o)].join('|');
    paintToys(w, h); if (sky.key === key && (calm || t - sky.at < (people.size > 9 || lazy ? 0.12 : 0.05))) return; const k = Math.min(Math.max(1.25, window.devicePixelRatio || 1), Math.sqrt(3e6 / (w * h))), W = Math.round(w * k), H = Math.round(h * k);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d'), fresh = sky.court !== key + k;
    if (fresh) { court.width = W; court.height = H; const v = court.getContext('2d'); v.setTransform(k, 0, 0, k, 0, 0); Venue.paint(v, o); if (window.Light) Light.stage(v, o, k); sky.court = key + k; }
    sky.key = key; sky.at = t; const land = horizon * 1.06, z = land / 400; x.setTransform(k * z, 0, 0, k * z, 0, 0); Worlds.paint(x, w / z, 400, s, Pass.level(app.pass) / Pass.LEVELS, calm ? 1 : t); if (s !== 'winter') { x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = 'rgba(14,78,205,.5)'; x.fillRect(0, 0, w, horizon); } if (window.Light) { x.setTransform(k, 0, 0, k, 0, 0); Light.sky(x, w, horizon, s, calm ? 1 : t); }
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(court, 0, 0); x.setTransform(k, 0, 0, k, 0, 0); daylight(x, w, h, horizon, calm ? 1 : t); Venue.lights(x, o, calm ? 1 : t);
  }
  const state = (id) => { let s = people.get(id); if (!s) people.set(id, s = { yaw: HOME, spin: 0, idle: 9, at: -9, came: app.party ? performance.now() / 1000 : -9, key: '', cv: null }); return s; };
  // Yo siempre primero; el anfitrión, a mi lado.
  function crowd() {
    const me = Object.assign({ id: 'me' }, Game.myInfo()), p = app.party; if (!p) return [me];
    me.id = p.you; return [me, ...p.members.filter((m) => m.id !== p.you).sort((a, b) => (b.id === p.host) - (a.id === p.host))];
  }
  const tagSize = (h) => Math.max(10, Math.min(15, h * 0.062)), crownOf = (m) => (m.customization && m.customization.hat ? 1.17 : 1.0);
  // Si el título, la racha y el nombre no caben encima de alguien de la primera fila, esa fila se encoge lo justo.
  function fitTags(list, place) {
    let k = 1; list.forEach((m, i) => { const q = place[i], c = m.customization || {}; if (q.row || !window.Cosmetics || !(c.title || c.streak > 1 || c.frame)) return; const s = tagSize(q.h); k = Math.min(k, (q.y - 10 - Cosmetics.tagRise(c, s / 13) - s * 0.1) / (q.h * crownOf(m))); });
    if (k < 1) for (const q of place) if (!q.row) q.h *= Math.max(0.7, k);
  }
  function label(x, m, q, d) {
    const size = tagSize(q.h), y = q.y - q.h * crownOf(m) - 8, host = app.party && m.id === app.party.host && group();
    x.font = '800 ' + size + 'px Barlow, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let name = String(m.name || 'Jugador'); const room = Math.max(44, Math.min(q.room - 6, 190)) - (host ? size : 0); if (x.measureText(name).width > room - 12) { while (name.length > 1 && x.measureText(name + '…').width > room - 12) name = name.slice(0, -1); name += '…'; }
    const w = x.measureText(name).width + 14 + (host ? size * 1.1 : 0), talks = says.has(m.id);
    if (!talks && taken.some((r) => Math.abs(r.x - q.x) < (r.w + w) / 2 + 3 && Math.abs(r.y - y) < size * 1.7)) return; taken.push({ x: q.x, y, w });
    const c = m.customization || {}; if (window.Cosmetics && !q.row && (c.frame || c.title || c.ink || c.streak > 1)) { x.textBaseline = 'alphabetic'; Cosmetics.nameTag(x, name, q.x, y + size * 0.3, c, size / 13); }
    else { x.fillStyle = m.id === (app.party ? app.party.you : 'me') ? '#1b6fe0' : 'rgba(6,14,52,.78)'; x.beginPath(); x.roundRect(q.x - w / 2, y - size * 0.8, w, size * 1.6, size * 0.8); x.fill();
    x.fillStyle = '#fff'; x.fillText(name, q.x + (host ? size * 0.55 : 0), y + 0.5); if (host && window.Icons) Icons.draw(x, '👑', q.x - w / 2 + size * 0.95, y, size, '#ffd34d'); }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (m.busy) { x.font = '700 ' + Math.max(10, size - 2) + 'px Barlow, Arial, sans-serif'; x.fillStyle = '#ffd34d'; x.fillText(m.busy === 2 ? 'sin conexión' : 'jugando', q.x, q.y - q.h * 0.45); }
    const s = says.get(m.id); if (!s) return; if (d - s.at > 5) { says.delete(m.id); return; }
    x.font = '700 14px Barlow, Arial, sans-serif'; const b = Math.min(230, x.measureText(s.text).width + 22), by = Math.max(18, y - size - 18), bx = Math.max(b / 2 + 4, Math.min(cv.clientWidth - b / 2 - 4, q.x)); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(bx - b / 2, by - 14, b, 28, 12); x.fill(); x.beginPath(); x.moveTo(q.x - 6, by + 13); x.lineTo(q.x + 6, by + 13); x.lineTo(q.x, by + 21); x.fill(); x.fillStyle = '#0a2a5c'; x.fillText(s.text, bx, by + 0.5, 210);
  }
  function ghost(x, q, t) { // hueco para otra persona
    const w = q.h * 0.36, h = q.h * 0.8, y = q.y - h; x.save(); x.globalAlpha = 0.8 + (calm ? 0 : Math.sin(t * 2.4) * 0.12); x.fillStyle = 'rgba(18,86,204,.6)'; x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 2.5; x.setLineDash([9, 7]); x.beginPath(); x.roundRect(q.x - w / 2, y, w, h, 18); x.fill(); x.stroke(); x.setLineDash([]);
    x.lineWidth = 5; x.lineCap = 'round'; const r = Math.min(13, w * 0.2), m = y + h * 0.46; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(q.x - r, m); x.lineTo(q.x + r, m); x.moveTo(q.x, m - r); x.lineTo(q.x, m + r); x.stroke();
    if (w > 46) { x.fillStyle = '#fff'; x.font = '700 14px Barlow, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('Invitar', q.x, m + r + 20, w - 8); } x.restore();
  }
  // Al volver a la portada tu personaje sabe qué ha pasado: entra corriendo la primera vez, estrena la ropa nueva, celebra o se sacude el polvo.
  let entered = false, dress = '', seenAt = 0;
  function greet(m) {
    const n = performance.now(), back = n - seenAt > 400; seenAt = n; if (app.introOpen || $('#boot') || !$('#modal').classList.contains('hidden')) return; const first = !entered; if (!first && !back) return;
    const c = Object.assign({}, m.customization, { streak: 0, title: '', frame: '', ink: '', dance: '' }), now = [m.char, m.team, JSON.stringify(c)].join(), end = app.lastEnd; app.lastEnd = null; entered = true; const changed = dress && dress !== now; dress = now;
    if (first) Detail.do('runin'); else if (end) { Detail.do(end.win ? 'party' : 'dust'); R.sfx(end.win ? 'level' : 'sneaker_squeak', 0.7); } else if (changed) Detail.do('admire');
  }
  const dust = (x, q, u) => { x.fillStyle = 'rgba(255,255,255,' + 0.6 * (1 - u) + ')'; for (let i = 0; i < 8; i++) { const d = i < 4 ? -1 : 1; x.beginPath(); x.arc(q.x + d * q.h * (0.12 + u * (0.16 + (i % 4) * 0.07)), q.y - u * q.h * 0.05 * (i % 3), q.h * (0.02 + u * 0.03), 0, TAU); x.fill(); } };
  // La luz de la pista según la hora: mañana clara, tarde naranja y noche azul con luna y estrellas. ?hora=22 la fuerza.
  const forced = new URLSearchParams(location.search).get('hora'), hour = () => (forced ? +forced : new Date().getHours() + new Date().getMinutes() / 60);
  function daylight(x, w, h, y0, t) {
    const n = hour(), part = n < 6 || n >= 21 ? 'night' : n < 10 ? 'dawn' : n >= 18 ? 'dusk' : ''; if (!part) return; const g = x.createLinearGradient(0, 0, 0, h), C = { night: ['rgba(4,6,46,.62)', 'rgba(8,10,60,.3)'], dusk: ['rgba(10,40,140,.5)', 'rgba(40,130,255,0)'], dawn: ['rgba(150,210,255,.3)', 'rgba(220,240,255,.1)'] }[part]; g.addColorStop(0, C[0]); g.addColorStop(1, C[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); if (part !== 'night') return;
    x.fillStyle = '#fff'; for (let i = 0; i < 34; i++) { x.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.6 + i * 2.1); x.fillRect((i * 137.5) % w, (i * 53.7) % (y0 * 0.62), 1.6 + i % 2, 1.6 + i % 2); } x.globalAlpha = 1; const mx = w * 0.79, my = y0 * 0.3, r = Math.min(30, y0 * 0.1); const halo = x.createRadialGradient(mx, my, r * 0.6, mx, my, r * 3.2); halo.addColorStop(0, 'rgba(255,246,206,.4)'); halo.addColorStop(1, 'rgba(255,246,206,0)'); x.fillStyle = halo; x.fillRect(mx - r * 3.2, my - r * 3.2, r * 6.4, r * 6.4); x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(mx, my, r, 0, TAU); x.fill(); x.fillStyle = 'rgba(196,176,120,.4)'; for (const [a, b, c] of [[-0.3, -0.2, 0.2], [0.25, 0.3, 0.26], [0.3, -0.4, 0.13]]) { x.beginPath(); x.arc(mx + a * r, my + b * r, c * r, 0, TAU); x.fill(); }
  }
  // Los demás se guardan ya dibujados y se refrescan por turnos: 32 personas cuestan casi lo mismo que cuatro.
  function sprite(m, s, q, t, dpr, up) { // up: chocando la mano contigo
    const w = Math.ceil(q.h * 0.98 * dpr), h = Math.ceil(q.h * 1.42 * dpr), key = [w, h, m.char, m.team, m.name, JSON.stringify(m.customization), football(), q.flip].join('|'), dance = Dances.at(m.id), joy = (!calm && t - s.came < 0.9) || !!dance || s.danced, fresh = s.key !== key;
    if (!fresh && !up && !s.up && (budget <= 0 || (!joy && !s.spin && !(held && held.s === s) && (calm || t - s.at < 0.1)))) return s.cv; budget--;
    if (!s.cv) s.cv = document.createElement('canvas'); if (s.cv.width !== w || s.cv.height !== h) { s.cv.width = w; s.cv.height = h; }
    s.key = key; s.at = t; s.up = !!up; s.danced = !!dance; const x = s.cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.setTransform(dpr, 0, 0, dpr, 0, 0); R.drawFigure(x, w / dpr / 2 + (dance ? (dance.dx || 0) * q.h / 112 : 0), q.h * 1.32, q.h * (dance ? 0.88 : 1), s.yaw + ((dance && dance.yaw) || 0), m, calm ? 1 : t + (m.id % 7), up ? { flip: q.flip, football: football(), hands: [[27 + 6 * up, -40 - 52 * up], [-27, -42]], armsBack: up > 0.25 } : Object.assign({ joy: joy && !dance, flip: q.flip, football: football() }, dance)); return s.cv;
  }
  // Si la portada no va fluida, primero se deja de dibujar por encima de la resolución de la pantalla y, si aún no llega, se afloja un poco la nitidez.
  // Se empieza a mirar pasados dos segundos: al abrir la página todo va lento un momento.
  let lazy = 0, seenT = 0, seenN = 0, runs = 0, up = 0;
  function watch(dt) {
    up += dt; if (up < 2 || lazy > 1 || (window.Light && !Light.auto)) return; seenT += dt; seenN++; if (seenT < 1.5) return; const fps = seenN / seenT; seenT = seenN = 0; runs = fps < 45 ? runs + 1 : 0; if (runs > 1) { lazy++; runs = 0; }
  }
  function draw(t, dt) {
    if (document.hidden || openSport()) return;
    watch(dt); const W = cv.clientWidth, H = cv.clientHeight, n0 = app.party ? app.party.members.length : 1, dpr = Math.min(3, Math.max(lazy ? 1 : n0 > 12 ? 1.25 : 1.5, window.devicePixelRatio || 1), Math.sqrt((lazy > 1 ? 1.1e6 : 3.2e6) / Math.max(1, W * H))); if (W < 60 || H < 60) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const list = crowd(), n = list.length, x = cx, now = performance.now() / 1000; let free = [];
    const place = Lineup.place(n > 1 && n < 5 ? n + 1 : n, W, H); fitTags(list, place); feet = Math.round(place[0].y); paintSky(t, place[place.length - 1].y);
    if (n === 1) { const q = place[0], far = Math.min(W * 0.39, q.h * 0.74); free = [-1, 1].map((g) => ({ x: q.x + g * far, y: q.y - q.h * 0.05, h: Math.min(q.h * 0.62, W * 0.42), room: 90 })); } else if (n < 5) free = [place[n]];
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    if (racing() && n < 5 && window.Race) { const q = place[0], k = q.h * (n > 1 ? 0.9 : 1.24) / 240; x.save(); x.translate(q.x, q.y - q.h * 0.05 - 51 * k); x.scale(k, k); Race.side(x, Shop.carLook(app.customization), 0); x.restore(); }
    const me = place[0], glow = GLOW[season().world], pad = me.h * (n > 1 ? 0.3 : 0.42); // plataforma
    x.save(); x.translate(me.x, me.y + me.h * 0.005); x.scale(1, 0.22); x.fillStyle = 'rgba(6,14,52,.4)'; x.beginPath(); x.arc(0, 34, pad * 1.08, 0, TAU); x.fill(); x.fillStyle = '#0f3d8c'; x.beginPath(); x.arc(0, me.h * 0.07, pad, 0, Math.PI); x.lineTo(-pad, 0); x.arc(0, 0, pad, Math.PI, TAU); x.fill(); const g = x.createRadialGradient(0, 0, pad * 0.1, 0, 0, pad); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, glow); g.addColorStop(1, '#1b6fe0'); x.globalAlpha = 0.85; x.fillStyle = g; x.beginPath(); x.arc(0, 0, pad, 0, TAU); x.fill(); x.globalAlpha = 1; x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); x.restore();
    if (window.Light) { Light.aura(x, me.x, me.y, me.h, season().world, calm ? 1 : t); }
    for (const q of free) ghost(x, q, t);
    const hi = Toys.arrivals(app.party, list.map((m) => m.id)), mate = hi ? list.findIndex((m) => m.id === hi.id) : -1, meet = mate > 0 ? Toys.meet(place[0], place[mate]) : null;
    budget = 3; cursor = (cursor + 3) % Math.max(1, n); spots = free.map((q) => ({ q })).concat([]);
    for (const q of place) q.flip = q.x > me.x + 4; // los de la derecha miran hacia dentro
    for (const m of list) { const s = state(m.id); if (!(held && held.s === s)) { s.yaw += s.spin * dt; s.spin *= Math.exp(-dt * 2.6); if (Math.abs(s.spin) < 0.05) s.spin = 0; s.idle += dt; if (!s.spin && s.idle > 5) { const goal = HOME + Math.round((s.yaw - HOME) / TAU) * TAU; s.yaw += (goal - s.yaw) * (1 - Math.exp(-dt * 2)); } } }
    for (let i = 1; i < n; i++) { const j = 1 + (i + cursor) % (n - 1 || 1); sprite(list[j], state(list[j].id), place[j], now, dpr, meet && j === mate ? meet.on : 0); }
    for (let i = n - 1; i >= 0; i--) {
      const m = list[i], q = place[i], s = state(m.id); if (!i && window.Light && !racing()) Light.shine = 0.3; if (!i) {
        greet(m); const r = cv.getBoundingClientRect(), base = { football: football(), skin: m.customization && m.customization.ball }, idle = Detail.life(t, dt, { x: r.left + q.x, y: r.top + q.y - q.h * 0.75 }, { ball: sport() === 'basketball', soccer: football(), sport: sport(), lost: !!app.lost, busy: !!meet || Dances.dancing(m.id) || (held && held.s === s) || Math.abs(s.spin) > 0.05 || Math.cos(s.yaw) < 0.4 });
        const o = meet ? { flip: meet.side < 0, hands: [[27 + 6 * meet.on, -40 - 52 * meet.on], [-27, -42]], armsBack: meet.on > 0.25 } : Object.assign({}, idle, Dances.at(m.id)), small = Dances.dancing(m.id) ? 0.88 : 1, ox = (meet ? meet.me : 0) + (o.dx || 0) * q.h / 112; R.drawFigure(x, q.x + ox, q.y, q.h * small, s.yaw + (o.yaw || 0), m, calm ? 1 : t, Object.assign(base, o)); Detail.over(x, q, o); if (o.dx && o.legs && Math.abs(o.dx) > 60 && window.R && Math.random() < 0.06) R.sfx('bounce', 0.5); Toys.hand(cv.offsetLeft - cv.offsetWidth / 2 + q.x, cv.offsetTop + q.y - q.h * 0.72);
        if (meet && meet.flash >= 0) Toys.flash(x, q.x + ox + meet.side * q.h * 0.3, q.y - q.h * 0.84, q.h * 0.13, meet.flash); if (Math.abs(s.spin) > 0.05) Detail.whirl(s.spin * dt, dt); else Detail.whirl(0, dt);
      }
      else if (s.cv) { x.globalAlpha = m.busy ? 0.5 : 1; const fall = calm ? 1 : Math.min(1, (now - s.came) / 0.5), high = fall < 1 ? (1 - fall * fall) * (q.y + 40) : 0; if (fall < 1) s.fell = true; else if (s.fell) { s.fell = false; s.land = now; R.sfx('bounce'); } if (s.land && now - s.land < 0.5) dust(x, q, (now - s.land) / 0.5); x.drawImage(s.cv, Math.round((q.x + (meet && i === mate ? meet.you : 0)) * dpr - s.cv.width / 2) / dpr, Math.round((q.y - high - q.h * 1.32) * dpr) / dpr, s.cv.width / dpr, s.cv.height / dpr); // a píxel entero: nítido
      x.globalAlpha = 1; }
      spots.push({ q, m, s });
    }
    // Los nombres, encima de todos y empezando por delante: si no cabe uno, se ve al tocar a esa persona.
    taken = []; for (let i = 0; i < n; i++) label(x, list[i], place[i], now);
    if (people.size > 80) { const here = new Set(list.map((m) => m.id)); for (const id of people.keys()) if (!here.has(id)) people.delete(id); }
  }
  const mine = () => state(app.party ? app.party.you : 'me'), skyPoint = (e) => { const r = $('#lbSky').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // Tu ficha espera un instante: si le sigues tocando no se abre, y tu personaje reacciona.
  let opening = 0; const tapMe = () => { clearTimeout(opening); if (calm) { Game.acts['lobby-me'](); return; } const many = performance.now() - tapMe.at < 600; tapMe.at = performance.now(); if (!many) tapMe.n = 0; tapMe.n = (tapMe.n || 0) + 1; Detail.poke(); if (tapMe.n < 3) opening = setTimeout(() => { if (app.screen === 'menu' && (app.menuPage || 'play') === 'play') Game.acts['lobby-me'](); }, 340); };
  const hit = (e) => { const r = cv.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top; for (let i = spots.length - 1; i >= 0; i--) { const q = spots[i].q; if (Math.abs(a - q.x) < q.h * 0.27 && b < q.y + 12 && b > q.y - q.h * 1.12) return spots[i]; } return null; };
  cv.addEventListener('pointerdown', (e) => { const s = hit(e); if (!s) return; held = Object.assign({ px: e.clientX, moved: 0, at: performance.now() }, s); if (s.s) { s.s.spin = 0; s.s.idle = 0; } try { cv.setPointerCapture(e.pointerId); } catch (_) { /* da igual */ } });
  cv.addEventListener('pointermove', (e) => {
    if (!held) { cv.style.cursor = hit(e) || Toys.at(...skyPoint(e)) ? 'pointer' : ''; return; }
    const dx = e.clientX - held.px, now = performance.now(); held.moved += Math.abs(dx); held.px = e.clientX; if (held.s) { if (held.s === mine()) Detail.whirl(dx * 0.012, 0); held.s.yaw += dx * 0.012 * (held.q.flip ? -1 : 1); held.s.spin = held.s.spin * 0.4 + dx * 0.012 * (held.q.flip ? -1 : 1) / Math.max(0.008, (now - held.at) / 1000) * 0.6; held.s.idle = 0; } held.at = now; if (held.moved > 30) $('#homeCard').classList.add('turned');
  });
  const end = (e) => { const h = held; held = null; if (!h) return; if (h.s && performance.now() - h.at > 90) h.s.spin = 0; if (e.type !== 'pointerup' || h.moved > 7) return; if (h.s) h.s.spin = 0; R.sfx('ui'); if (!h.m) Game.setMenuPage('friends'); else if (h.m === undefined || h.s === mine()) tapMe(); else memberCard(h.m); };
  $('#homeCard').addEventListener('click', (e) => { if (!e.target.matches('#lbStage, #lbSky, .lb-shade, #homeCard') || (e.target === cv && hit(e))) return; Toys.tap(...skyPoint(e)); });
  $('.lb-shade').addEventListener('pointermove', (e) => { e.currentTarget.style.cursor = Toys.at(...skyPoint(e)) ? 'pointer' : ''; });
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('keydown', (e) => { const s = state(app.party ? app.party.you : 'me'); if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { s.yaw += e.key === 'ArrowLeft' ? -0.4 : 0.4; s.idle = 0; e.preventDefault(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Game.acts['lobby-me'](); } });

  window.Lobby = { newAsk, pals: () => friends.slice().sort((a, b) => b.on - a.on || a.user.localeCompare(b.user)), render, asks, draw, play, pickSport, eventOf, say: (id, text) => { if (id) says.set(id, { text: text.length > 34 ? text.slice(0, 33) + '…' : text, at: performance.now() / 1000 }); }, state, get spots() { return spots; }, get mode() { return mode; } };
  render(); if (window.Icons && Icons.sweep) Icons.sweep($('#menu'));
})();
