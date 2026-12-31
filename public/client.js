/* HoopStars V2 - menus, networking, controls and game loop */
(function () {
  'use strict';
  const { W, H, FLOOR, TEAMS, CHARS, DT } = Sim;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  // Detectar dispositivos táctiles antes de cualquier inicialización de pantallas.
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const act1 = (code) => Controls.action('ball', code); // qué hace cada tecla: se cambia en Ajustes (controls.js)
  const held = {}, touch = {}, lastTap = { l: 0, r: 0 }, duoTap = [{}, {}];
  const duo = () => (app.mode === 'local' && app.local && app.local.duo) || ''; // dos personas en este aparato: 'vs' o 'team'
  // Estado del bucle de renderizado disponible antes de cualquier inicio de partida.
  let rafOn = false, last = 0;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Registrar la navegación al principio: así sigue activa incluso si
  // otra parte de la inicialización del juego falla más adelante.
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : e.target?.parentElement;
    if (!target) return;
    const cycleButton = target.closest('[data-local-cycle]');
    if (cycleButton) {
      e.preventDefault();
      const select = document.getElementById(cycleButton.dataset.localCycle);
      const display = document.getElementById(cycleButton.dataset.localCycle + 'Value');
      if (!select || !display) return;
      const options = Array.from(select.options).filter((option) => !option.disabled);
      const current = Math.max(0, options.findIndex(option => option.value === select.value));
      const direction = Number(cycleButton.dataset.direction) || 1;
      const next = (current + direction + options.length) % options.length;
      const incoming = options[next];
      display.classList.remove('picker-enter-left','picker-enter-right','picker-exit-left','picker-exit-right');
      display.classList.add(direction > 0 ? 'picker-exit-left' : 'picker-exit-right');
      window.setTimeout(() => {
        display.textContent = incoming.textContent.trim();
        display.classList.remove('picker-exit-left','picker-exit-right');
        void display.offsetWidth;
        display.classList.add(direction > 0 ? 'picker-enter-right' : 'picker-enter-left');
      }, 110);
      select.value = incoming.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const subpageButton = target.closest('[data-menu-subpage]');
    if (subpageButton) {
      e.preventDefault();
      setMenuSubpage(subpageButton.dataset.menuSubpage);
      return;
    }
    const pageButton = target.closest('[data-menu-page]');
    if (pageButton) {
      e.preventDefault();
      setMenuPage(pageButton.dataset.menuPage);
      return;
    }
    const el = target.closest('[data-act]');
    if (el) {
      e.preventDefault();
      try {
        act(el.dataset.act, el);
      } catch (error) {
        console.error('HoopStars action failed:', el.dataset.act, error);
        const detail = error && error.message ? error.message : String(error);
        const status = document.getElementById('netStatus');
        if (el.dataset.act === 'party-create' || el.dataset.act === 'party-join') {
          if (status) status.textContent = 'Error: ' + detail;
        } else {
          const toastEl = document.getElementById('toast');
          if (toastEl) {
            toastEl.textContent = 'Error al iniciar: ' + detail;
            toastEl.classList.remove('hidden');
          }
        }
      }
    }
  }, true);

  const cv = $('#cv'), ctx = cv.getContext('2d');

  // ---------------------------------------------------------------- estado
  const SPORTS = Sports.IDS, sportOf = Sports.of, ENGINES = { basketball: Sim, football: FootballSim, volley: VolleySim, turbo: TurboSim }, ballSport = (v) => (ENGINES[v] ? v : 'basketball');
  const sportTag = (v) => Sports.LIST[v].icon + ' ' + Sports.LIST[v].name;
  // Enlaces directos: /baloncesto, /futbol, /voleibol y /carreras abren el juego con ese deporte.
  let linkSport = { baloncesto: 'basketball', futbol: 'football', 'fútbol': 'football', voleibol: 'volley', voley: 'volley', turbogol: 'turbo', carreras: 'race', coches: 'race' }[(() => { try { return decodeURIComponent(location.pathname).normalize('NFC').toLowerCase().slice(1); } catch (e) { return ''; } })()] || '';
  const app = {
    name: '', char: 0, team: 0, sport: 'basketball', buildMode: 'preset', build: Sim.normalizeBuild(), animations: Sim.normalizeAnimations(),
    ws: null, myId: null, party: null, screen: 'menu', mode: null,
    match: null, you: -1, snap: null, disp: null, local: null, lt: null, paused: false, ended: false,
    lastIn: '', lastCd: null, muted: false, account: null, accountToken: '',
    shop: { coins: 0, owned: ['uniforms:classic', 'colors:team', 'shoes:court', 'characters:char-0', 'hair:fade', 'faces:clean', 'skin:skin-light', 'crowd:colors', 'shorts:classic', 'calls:two-0', 'calls:three-0', 'calls:dunk-0', 'calls:block-0', 'specials:stick', 'specials:bird', 'specials:catapult-bomb'], stats: { matches: 0, wins: 0, threes: 0, dunks: 0, blocks: 0 } },
    customization: Sim.normalizeCustomization(),
    rewardGuard: null,
    saved: Sim.normalizeSavedPlayers(), slot: null, pass: Pass.normalize(), matchStats: Pass.emptyStats(), lastXp: 0, progress: Goals.normalize(), server: null, me: null,
    demo: null, replay: null, lobby: null, looking: false, h2h: null, endInfo: null, rankTab: 'points', gid: '',
  };

  function normalizeShop(value) {
    value = value && typeof value === 'object' ? value : {};
    const stats = value.stats && typeof value.stats === 'object' ? value.stats : {};
    const keys = ['matches', 'wins', 'threes', 'dunks', 'blocks'];
    const normalizedStats = {};
    for (const key of keys) normalizedStats[key] = Math.max(0, Math.floor(Number(stats[key]) || 0));
    const back = Shop.refund(Array.isArray(value.owned) ? value.owned.filter((id) => typeof id === 'string').slice(0, 1200) : []), owned = back.owned;
    if (back.coins) setTimeout(() => toast('🎁 Ya no hay ambientes de pista en la tienda: te devolvemos ' + back.coins + ' monedas.'), 1500);
    for (const basic of ['uniforms:classic', 'colors:team', 'shoes:court', 'characters:char-0', 'hair:fade', 'faces:clean', 'skin:skin-light', 'crowd:colors', 'shorts:classic', 'calls:two-0', 'calls:three-0', 'calls:dunk-0', 'calls:block-0', 'specials:stick', 'specials:bird', 'specials:catapult-bomb']) if (!owned.includes(basic)) owned.push(basic);
    return { coins: Math.max(0, Math.floor(Number(value.coins) || 0)) + back.coins, owned, stats: normalizedStats, unlockAll: value.unlockAll === true, wishes: Shop.wishes(value), wish: Shop.wishes(value)[0] || '', booMode: value.booMode === true };
  }
  function recordPassEvent(event) {
    const online = app.mode === 'online', L = app.local;
    const me = online ? app.you : 0, info = online ? app.match && app.match.players : L && L.info;
    if (event.e === 'score' && window.Cosmetics) {
      const who = Number.isInteger(event.scorer) ? event.scorer : null;
      if (who != null && info && info[who]) window.Cosmetics.celebrate(who, Sim.normalizeCustomization(info[who].customization));
    }
    if (me < 0 || (!online && L && L.training)) return;
    const s = app.matchStats;
    if (event.e === 'score' && event.dunk && info && info[event.scorer] && info[me]) {
      const sideOf = (i) => (info[i].side != null ? info[i].side : i);
      if (sideOf(event.scorer) !== sideOf(me)) s.dunked = (s.dunked || 0) + 1;
    }
    if (event.e === 'steal' && event.p === me) s.steals++;
    if (event.e === 'score' && event.volley) { if (event.scorer === me && !event.own) s.points++; return; }
    if (event.e === 'score' && event.scorer === me) { s.points += event.pts || 0; if (event.goal) { if (!event.own) s.goals++; } else { s.baskets++; if (event.three) s.threes++; if (event.dunk) s.dunks++; } }
    if ((event.e === 'block' && event.p === me) || (event.e === 'dunk_block' && event.blocker === me)) s.blocks++;
  }
  function recordShopEvent(event) {
    if (!event) return;
    recordPassEvent(event);
    if (isTouch || Pad.on) { const me = app.mode === 'online' ? app.you : 0; if (event.e === 'score') vibrate(event.scorer === me ? (event.dunk ? [30, 40, 60] : 35) : 12); else if (event.p === me && (event.e === 'block' || event.e === 'steal')) vibrate(28); }
    // Solo cuentan tus jugadas, no las del rival.
    let changed = false; const mine = app.mode === 'online' ? app.you : 0;
    if ((event.e === 'score' ? event.scorer : event.e === 'dunk_block' ? event.blocker : event.p) !== mine) return;
    if (event.e === 'score' && event.three) { app.shop.stats.threes++; changed = true; }
    if (event.e === 'score' && event.dunk) { app.shop.stats.dunks++; changed = true; }
    if (event.e === 'block' || event.e === 'dunk_block') { app.shop.stats.blocks++; changed = true; }
    if (changed) saveProfile();
  }
  function rewardMatch(won, key, close) { // `close`: no ha ganado, pero la racha no se corta (podio en una carrera)
    if (app.rewardGuard === key) return 0;
    app.rewardGuard = key;
    if (app.tracker) { app.progress.style = League.learn(app.progress.style, app.tracker); app.tracker = null; }
    const titles = Shop.earned({ shop: app.shop, pass: app.pass, progress: app.progress });
    app.shop.stats.matches++;
    if (won) app.shop.stats.wins++;
    const perk = (app.account && app.perks) || {}, paid = Math.round((won ? 120 : 45) * (1 + (perk.coins || 0))); app.shop.coins += paid; // la oficina de la sede del clan paga un poco más
    const pr = app.progress; if (won) { pr.streak++; pr.topStreak = Math.max(pr.topStreak, pr.streak); } else if (!close) pr.streak = 0;
    const mine = { shop: app.shop, pass: app.pass, progress: app.progress }, day = today(), short = Shop.wishes(app.shop).map((k) => Shop.BY_KEY[k]).filter((it) => app.shop.coins < Shop.price(it, day));
    const L = app.mode === 'local' ? app.local : null;
    Goals.applyMatch(app.progress, { win: won, sport: (L ? L.sport : app.sport), stats: app.matchStats, hard: !!(L && L.diff >= 3), online: app.mode === 'online' });
    rollSeason();
    const gained = Pass.applyMatch(app.pass, { win: won, sport: app.sport === 'race' ? 'race' : ballSport(activeSport()), stats: app.matchStats, crazy: !!(L ? L.opts.mode : app.match && app.match.mode), career: !!L && L.kind === 'career', online: app.mode === 'online' }, today());
    if (gained.bonus) { app.shop.coins += gained.bonus.coins; setTimeout(() => toast('🎯 ¡Las 3 misiones de hoy completadas! +' + gained.bonus.coins + ' monedas y +' + gained.bonus.xp + ' XP'), 3400); }
    if (perk.xp) { const plus = Math.round(gained.xp * perk.xp); app.pass.xp += plus; gained.xp += plus; } app.matchStats = Pass.emptyStats(); app.lastXp = gained.xp;
    if (gained.done.length || gained.firstWin) toast((gained.firstWin ? '¡Primera victoria del día: XP doble! ' : '') + (gained.done.length ? '✅ Misión: ' + gained.done.join(' · ') : ''));
    const news = Shop.earned(mine).filter((id) => !titles.includes(id));
    if (news.length) setTimeout(() => toast('👑 Título nuevo: ' + news.map(Shop.titleName).join(' · ') + '. Póntelo en la Tienda.'), 4600);
    else { const wish = short.find((it) => app.shop.coins >= Shop.price(it, day)); if (wish) setTimeout(() => toast('🛍️ Ya tienes monedas para: ' + wish.name), 4600); }
    saveProfile();
    return paid;
  }

  function loadProfile() {
    try {
      const p = JSON.parse(localStorage.getItem('hoopstars.profile') || '{}');
      app.name = (p.name || '').slice(0, 14);
      app.sport = sportOf(p.sport);
      app.char = (p.char | 0) % CHARS.length;
      app.team = (p.team | 0) % TEAMS.length;
      app.buildMode = p.buildMode === 'custom' ? 'custom' : 'preset';
      app.build = Sim.normalizeBuild(p.build);
      app.animations = Sim.normalizeAnimations(p.animations);
      app.muted = !!p.muted;
      app.customization = Sim.normalizeCustomization(p.customization);
      app.shop = normalizeShop(p.shop);
      app.saved = Sim.normalizeSavedPlayers(p.saved);
      app.slot = validSlot(p.slot);
      app.pass = Pass.normalize(p.pass); giveBack(); dropUnowned();
      app.progress = Goals.normalize(p.progress, app.shop.stats);
      if (app.buildMode === 'custom' && !isOwned('builds', 'my-build')) app.buildMode = 'preset';
    } catch (e) { /* ignore */ }
    newSuper();
    if (!app.name) app.name = 'Jugador' + (100 + Math.floor(Math.random() * 900));
    // Las pruebas de Claude entran con ?claude y salen con ese nombre en el panel de visitas.
    if (new URLSearchParams(location.search).has('claude')) app.name = 'claude';
    R.setMuted(app.muted);
    // Código secreto de este dispositivo: permite llevar el historial entre amigos sin cuenta.
    try { app.gid = localStorage.getItem('hoopstars.gid') || ''; if (!app.gid) { app.gid = [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join(''); localStorage.setItem('hoopstars.gid', app.gid); } } catch (e) { /* sin almacenamiento no hay historial */ }
  }
  // El alley-oop es el superpoder de serie: quien nunca lo había cambiado pasa a llevarlo, una sola vez.
  function newSuper() { if (app.progress.oop) return; app.progress.oop = 1; if (app.customization.special === 'stick') app.customization.special = 'oop'; }
  function saveProfile() {
    const customBuild = app.buildMode === 'custom';
    try { localStorage.setItem('hoopstars.profile', JSON.stringify({ name: app.name, char: app.char, team: app.team, sport: app.sport, buildMode: app.buildMode, build: app.build, animations: app.animations, muted: app.muted, shop: app.shop, customization: app.customization, saved: app.saved, slot: app.slot, pass: app.pass, progress: app.progress })); } catch (e) { /* ignore */ }
    send({ t: 'profile', name: app.name, char: app.char, team: app.team, customBuild, build: app.build, animations: app.animations, customization: worn() });
    syncAccountProfile();
    updateSlotBar();
    updatePassBadge();
  }
  function accountProfileData() {
    return {
      name: app.name, char: app.char, team: app.team, sport: app.sport,
      buildMode: app.buildMode, build: app.build, animations: app.animations, muted: app.muted,
      shop: app.shop, customization: app.customization, saved: app.saved, slot: app.slot, pass: app.pass, progress: app.progress,
    };
  }
  let accountSyncT = null;
  function syncAccountProfile() {
    if (!app.accountToken) return;
    clearTimeout(accountSyncT);
    accountSyncT = setTimeout(async () => {
      try {
        const response = await fetch('/api/account/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + app.accountToken },
          body: JSON.stringify({ profile: accountProfileData() }),
        });
        if (response.status === 401) logoutAccount(false);
      } catch (e) { /* The server profile may sync when connection is restored. */ }
    }, 1000);
  }
  function applyAccountProfile(profile) {
    if (!profile || typeof profile !== 'object') return;
    app.name = String(profile.name || app.account.username || 'Jugador').slice(0, 14);
    app.sport = linkSport || sportOf(profile.sport); linkSport = '';
    app.char = ((profile.char | 0) % CHARS.length + CHARS.length) % CHARS.length;
    app.team = ((profile.team | 0) % TEAMS.length + TEAMS.length) % TEAMS.length;
    app.buildMode = profile.buildMode === 'custom' ? 'custom' : 'preset';
    app.build = Sim.normalizeBuild(profile.build);
    app.animations = Sim.normalizeAnimations(profile.animations);
    app.muted = !!profile.muted;
    app.shop = normalizeShop(profile.shop);
    // Cuentas antiguas sin ranuras: se conservan las de este dispositivo.
    if (profile.saved) { app.saved = Sim.normalizeSavedPlayers(profile.saved); app.slot = validSlot(profile.slot); }
    if (profile.pass) { app.pass = Pass.normalize(profile.pass); giveBack(); }
    const seenYear = window.Wrapped && Wrapped.now().at >= 0 && app.progress.wrap; // si el Wrapped está en pantalla, la cuenta también lo da por visto
    app.progress = Goals.normalize(profile.progress, app.shop.stats); if (seenYear && !app.progress.wrap) app.progress.wrap = seenYear;
    dropUnowned();
    if (app.buildMode === 'custom' && !isOwned('builds', 'my-build')) app.buildMode = 'preset';
    app.customization = Sim.normalizeCustomization(profile.customization); dropUnowned(); newSuper();
    R.setMuted(app.muted);
    try { localStorage.setItem('hoopstars.profile', JSON.stringify(accountProfileData())); } catch (e) { /* ignore */ }
  }
  // ------------------------------------------------------------ cuenta
  async function api(path, body, method) {
    let response, data;
    try {
      response = await fetch('/api/' + path, {
        method: method || (body ? 'POST' : 'GET'),
        headers: Object.assign(body ? { 'Content-Type': 'application/json' } : {}, app.accountToken ? { Authorization: 'Bearer ' + app.accountToken } : {}, app.gid ? { 'X-Device': app.gid } : {}),
        body: body ? JSON.stringify(body) : undefined,
      });
      data = await response.json();
    } catch (e) { throw new Error('No hay conexión con el servidor.'); }
    if (!response.ok) { const err = new Error(data.error || 'Algo ha fallado.'); err.status = response.status; throw err; }
    return data;
  }
  const sendAuth = () => send({ t: 'auth', token: app.accountToken || '' });
  function setToken(token) {
    app.accountToken = token || '';
    try { if (token) localStorage.setItem('hoopstars.account.token', token); else localStorage.removeItem('hoopstars.account.token'); } catch (e) { /* ignore */ }
    sendAuth();
  }
  const lastOwner = () => { try { return localStorage.getItem('hoopstars.owner') || ''; } catch (e) { return ''; } };
  function setMe(data) {
    try { localStorage.setItem('hoopstars.owner', data.username); } catch (e) { /* ignore */ }
    app.account = { username: data.username };
    app.me = { username: data.username, createdAt: data.createdAt };
  }
  function signedIn(data) {
    setToken(data.token);
    setMe(data);
    applyAccountProfile(data.profile);
    renderMenu(); renderAccount(); refreshRanking(); for (const f of Game.onSign) f();
  }
  async function restoreAccount() {
    try { app.server = await api('account/status'); } catch (e) { /* ignore */ }
    try { app.accountToken = localStorage.getItem('hoopstars.account.token') || ''; } catch (e) { /* ignore */ }
    if (app.accountToken) {
      try {
        const data = await api('account/profile');
        // Si se ha jugado con el servidor dormido o sin conexión, lo de este dispositivo va por delante: se conserva y se sube.
        const seen = (s) => (s && s.stats && s.stats.matches) || 0, mineFirst = lastOwner() === data.username && seen(app.shop) > seen(data.profile && data.profile.shop);
        setMe(data); if (mineFirst) syncAccountProfile(); else applyAccountProfile(data.profile); sendAuth();
      } catch (e) {
        // Solo se cierra la sesión si el servidor la rechaza; si está caído se conserva.
        if (e.status === 401) setToken('');
      }
    }
    app.restored = true;
    renderMenu(); renderAccount(); refreshRanking();
  }
  function logoutAccount(clearProfile) {
    app.account = null; app.me = null;
    setToken('');
    if (clearProfile) {
      try { localStorage.removeItem('hoopstars.profile'); } catch (e) { /* ignore */ }
      loadProfile();
    }
    renderMenu(); renderAccount(); refreshRanking();
  }

  const field = (id, label, type, auto, extra) => '<label>' + label + '<input id="' + id + '" type="' + type + '" autocomplete="' + auto + '" ' + (extra || '') + ' required></label>';
  // Formulario en ventana. onSubmit devuelve el aviso a mostrar; si falla, se queda abierto.
  function formPanel(title, note, fields, button, onSubmit) {
    showPanel('<div class="panel account-panel"><h2>' + title + '</h2>' + (note ? '<p class="account-note">' + note + '</p>' : '') +
      '<form id="accountForm">' + fields + '<button class="btn primary" type="submit">' + button + '</button></form>' +
      '<button class="btn ghost" data-act="close-modal">Cancelar</button></div>');
    const form = $('#accountForm');
    form.onsubmit = async (event) => {
      event.preventDefault();
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      const value = (id) => { const el = form.querySelector('#' + id); return el ? el.value : ''; };
      try {
        const message = await onSubmit(value);
        if (message) toast(message);
      } catch (e) { toast(e.message); submit.disabled = false; }
    };
  }
  // Recomendar una cuenta: solo cuando viene a cuento, diciendo para qué sirve, y siempre se puede decir que no.
  function askAccount(why, title) {
    showPanel('<div class="panel ask-acc"><h2>' + (title || 'Hazte una cuenta') + '</h2><p>' + why + '</p><ul><li>Tus monedas, tu nivel y tu ropa no se pierden</li><li>Sigues donde lo dejaste en otro móvil u ordenador</li><li>Puedes tener amigos y mandarles clips</li></ul>' +
      '<div class="end-actions"><button class="btn primary" data-act="account-register">Crear cuenta</button><button class="btn" data-act="account-login">Ya tengo una</button><button class="btn ghost" data-act="close-modal">Ahora no</button></div><p class="hint">Es gratis y no pide correo.</p></div>');
  }
  // Al volver a la portada con algo que perder: a los 3 partidos y, si dice que no, cada vez menos.
  function nudge() {
    if (app.account || app.accountToken || app.screen !== 'menu' || app.party || app.introOpen || !$('#modal').classList.contains('hidden')) return;
    const n = app.shop.stats.matches || 0; let s; try { s = JSON.parse(localStorage.getItem('hoopstars.cuenta')) || { n: 0, at: 0, m: 0 }; } catch (_) { return; }
    if (s.n >= 5 || n < 3 || n - s.m < 3 * (s.n + 1) || Date.now() - s.at < 20 * 3600e3) return;
    try { localStorage.setItem('hoopstars.cuenta', JSON.stringify({ n: s.n + 1, at: Date.now(), m: n })); } catch (_) { return; }
    askAccount('Llevas ' + n + ' partidos y ' + app.shop.coins + ' monedas, y solo están guardados en este aparato. Si se borra, se pierden.', 'No pierdas lo que has ganado');
  }
  function openAccount(mode) {
    const register = mode === 'register';
    formPanel(register ? 'Crear cuenta' : 'Iniciar sesión',
      register ? 'Apunta tu contraseña: si la olvidas no se puede recuperar.' : 'Para seguir con tus monedas y tu jugador en cualquier aparato. ¿No tienes cuenta? <button type="button" class="link-btn" data-act="account-register">Créala aquí</button>',
      field('accountName', 'Nombre de usuario', 'text', 'username', 'maxlength="24"') +
      field('accountPassword', 'Contraseña' + (register ? ' (mínimo 6 caracteres)' : ''), 'password', register ? 'new-password' : 'current-password', 'maxlength="100"' + (register ? ' minlength="6"' : '')),
      register ? 'Crear cuenta' : 'Entrar',
      async (v) => {
        const data = await api('account/' + (register ? 'register' : 'login'), { username: v('accountName').trim(), password: v('accountPassword'), profile: register ? accountProfileData() : undefined });
        hidePanel(); signedIn(data);
        return register ? 'Cuenta creada y perfil guardado.' : 'Sesión iniciada.';
      });
  }
  function openPasswordChange() {
    formPanel('Cambiar contraseña', 'Se cerrará la sesión en tus otros dispositivos.',
      field('accountCurrent', 'Contraseña actual', 'password', 'current-password', 'maxlength="100"') +
      field('accountPassword', 'Contraseña nueva', 'password', 'new-password', 'minlength="6" maxlength="100"') +
      field('accountRepeat', 'Repite la nueva', 'password', 'new-password', 'minlength="6" maxlength="100"'), 'Guardar',
      async (v) => {
        if (v('accountPassword') !== v('accountRepeat')) throw new Error('Las contraseñas nuevas no coinciden.');
        const data = await api('account/password', { current: v('accountCurrent'), password: v('accountPassword') });
        setToken(data.token); hidePanel();
        return 'Contraseña cambiada.';
      });
  }
  async function logoutEverywhere() {
    try { setToken((await api('account/logout-all', {})).token); toast('Cerradas las sesiones de tus otros dispositivos.'); }
    catch (e) { toast(e.message); }
  }
  async function logoutHere() {
    try { await api('account/logout', {}); } catch (e) { /* se cierra igualmente */ }
    logoutAccount(false);
    toast('Sesión cerrada. Tu perfil local sigue disponible.');
  }
  function renderAccount() {
    const box = $('#accountCard');
    if (!box) return;
    const server = app.server || {};
    const row = (label, value, buttons) => '<div class="acc-row"><div><small>' + label + '</small><b>' + value + '</b></div><div class="acc-actions">' + (buttons || '') + '</div></div>';
    const btn = (act, text) => '<button class="btn small ghost" type="button" data-act="' + act + '">' + text + '</button>';
    let html = '<div class="settings-group-title"><span>👤</span><div><b>Mi cuenta</b><small>Tu progreso, guardado y a salvo.</small></div></div>';
    if (!app.account) {
      html += '<p class="acc-note">No has iniciado sesión: tu progreso solo está en este dispositivo.</p><div class="acc-actions">' +
        '<button class="btn primary" type="button" data-act="account-register">Crear cuenta</button>' + btn('account-login', 'Iniciar sesión') + '</div>';
    } else {
      const me = app.me || {};
      html += row('Usuario', esc(app.account.username)) +
        row('Miembro desde', me.createdAt ? new Date(me.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '—') +
        row('Contraseña', '••••••••', btn('account-password', 'Cambiar'));
      html += '<div class="acc-actions">' + btn('account-sync', 'Sincronizar ahora') + btn('account-logout', 'Cerrar sesión') + btn('account-logout-all', 'Cerrar en otros dispositivos') + '</div>';
    }
    if (server.persistent === false) html += '<p class="acc-note warn">⚠️ El servidor aún no guarda las cuentas de forma permanente: se pueden perder al actualizar el juego.</p>';
    box.innerHTML = html;
  }

  // ------------------------------------------------------------- premios y ranking
  function giveGoalReward(goal) {
    app.shop.coins += goal.coins;
    const key = 'title:' + goal.title;
    if (goal.title && !app.pass.owned.includes(key)) app.pass.owned.push(key);
  }
  async function refreshRanking() {
    if (window.Social) Social.loadRecords(renderRank);
    try { app.ranking = await api('ranking'); } catch (e) { app.ranking = null; }
    // El título de campeón dura la semana siguiente a ganar.
    if (app.ranking && app.account) {
      const key = 'title:weekly', has = app.pass.owned.includes(key);
      if (app.ranking.champion && !has) { app.pass.owned.push(key); saveProfile(); toast('👑 ¡Ganaste el ranking de la semana pasada! Título desbloqueado.'); }
      else if (!app.ranking.champion && has) { app.pass.owned = app.pass.owned.filter((k) => k !== key); dropUnowned(); saveProfile(); }
    }
    renderRank();
  }
  function renderRank() { const box = $('#rankBody'); if (box && window.Scenes) box.innerHTML = Social.records() + rankingHTML(); }
  // ----------------------------------------------------------- ranking semanal
  const BOARDS = { points: ['Puntos', 'pts'], wins: ['Victorias', 'V'], threes: ['Triples', 'triples'], dunks: ['Mates', 'mates'], blocks: ['Tapones', 'tapones'] };
  function rankingHTML() {
    const r = app.ranking, again = '<button class="btn small ghost" type="button" data-act="ranking-refresh">Actualizar</button></div>';
    if (!r || !r.points) return '<div class="hub-panel"><h3>Ranking semanal</h3><p class="acc-note">No se puede cargar ahora mismo.</p>' + again;
    const tab = BOARDS[app.rankTab] ? app.rankTab : 'points', rows = r[tab], unit = BOARDS[tab][1], me = app.account && app.account.username, mine = r.mine && r.mine[tab];
    const podium = [1, 0, 2].map((i) => { const x = rows[i]; return '<div class="rk-step rk-' + (i + 1) + '">' + (x ? '<b' + (x[0] === me ? ' class="me"' : '') + '>' + esc(x[0]) + '</b><small>' + x[1] + ' ' + unit + '</small>' : '<b class="dim">—</b><small>libre</small>') + '<i>' + ['🥇', '🥈', '🥉'][i] + '</i></div>'; }).join('');
    let my = '';
    if (!me) my = '<p class="rk-mine">Inicia sesión para competir por los premios. <button class="btn small" data-act="account-login">Entrar</button></p>';
    else if (mine && mine.pos) my = '<p class="rk-mine">Vas <b>' + mine.pos + 'º</b> con <b>' + mine.value + '</b> ' + unit + (mine.gap ? '. Te faltan <b>' + mine.gap + '</b> para alcanzar a ' + esc(mine.above) + '.' : '. ¡Nadie por encima!') + '</p>';
    else my = '<p class="rk-mine">Aún no puntúas esta semana. Gana un partido online contra otra cuenta y entras.</p>';
    return '<div class="hub-panel rank-panel"><h3>Ranking semanal <small>⏳ ' + r.daysLeft + (r.daysLeft === 1 ? ' día' : ' días') + '</small></h3>' +
      (r.prize ? '<button class="btn primary rk-prize" type="button" data-act="rank-prize">🎁 Quedaste ' + r.prize.pos + 'º la semana pasada: cobra ' + r.prize.coins + ' monedas</button>' : '') +
      '<div class="rk-tabs">' + Object.entries(BOARDS).map(([k, v]) => '<button type="button" class="' + (k === tab ? 'on' : '') + '" data-act="rank-tab" data-tab="' + k + '">' + Scenes.badge(k) + v[0] + '</button>').join('') + '</div>' +
      '<div class="rk-podium real-emoji">' + podium + '</div>' +
      (rows.length > 3 ? '<ol class="rank" start="4">' + rows.slice(3).map(([u, n]) => '<li' + (u === me ? ' class="me"' : '') + '><b>' + esc(u) + '</b><span>' + n + ' ' + unit + '</span></li>').join('') + '</ol>' : '') + my +
      '<p class="acc-note real-emoji">Premios por puntos: 🥇 ' + r.prizes[0] + ' · 🥈 ' + r.prizes[1] + ' · 🥉 ' + r.prizes[2] + ' monedas. Ganar da 3 puntos y jugar, 1. Cuentan los partidos online entre cuentas (máx. 5 al día contra el mismo rival).</p>' +
      (r.podium.length ? '<p class="acc-note real-emoji">Semana pasada: ' + r.podium.map((x, i) => ['🥇', '🥈', '🥉'][i] + ' ' + esc(x[0])).join(' · ') + '</p>' : '') + again;
  }
  async function claimPrize() {
    const prize = await api('account/ranking-prize', {}).catch((e) => { toast(e.message); return null; });
    if (prize) { app.shop.coins += prize.coins; saveProfile(); renderMenu(); R.sfx('win'); toast('🎁 +' + prize.coins + ' monedas por quedar ' + prize.pos + 'º. ¡Enhorabuena!'); }
    refreshRanking();
  }

  // ------------------------------------------------------------------ carrera
  const careerRecord = (i) => { const r = app.progress.career.record[i]; return r ? { a: r[0], b: r[1] } : null; };
  // La ropa que ven los demás lleva también la racha de victorias.
  const worn = () => { app.customization.streak = app.progress.streak; return app.customization; };
  const myInfo = () => ({ name: app.name || 'Jugador', char: app.char, team: app.team, customBuild: app.buildMode === 'custom', build: app.build, animations: app.animations, customization: worn() });

  // -------------------------------------------------------------- pantallas
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showScreen(name) {
    // Barrido con los colores del juego al entrar y salir de la pista. No bloquea nada: solo se ve.
    if (app.screen && app.screen !== name && ([name, app.screen].some((s) => s === 'game' || s === 'race')) && !calm) {
      const w = $('#wipe'); w.classList.remove('go'); if (window.Detail) Detail.curtain(w, name === 'race' || app.screen === 'race' ? 'race' : activeSport()); void w.offsetWidth; w.classList.add('go');
    }
    app.screen = name; if (window.Lobby) Lobby.asks();
    const away = (name === 'game' || name === 'race') && app.mode === 'local'; if (away !== !!app.away) { app.away = away; send({ t: 'away', on: away }); } // el grupo sabe que estás ocupado
    for (const id of ['menu', 'game', 'race']) $('#' + id).classList.toggle('hidden', id !== name);
    updateTouch();
    if (name !== 'game') { app.replay = null; R.quiet = 0; }
    fit();
  }
  let toastT = null;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 3200);
  }
  function showPanel(html) {
    if (Game.shop) Game.shop.home();
    if (app.screen === 'game') { const o = $('#overlay'); o.innerHTML = html; o.classList.remove('hidden'); }
    else { const m = $('#modal'); m.innerHTML = html; m.classList.remove('hidden'); }
  }
  function hidePanel() {
    if (Game.shop) Game.shop.home();
    $('#overlay').classList.add('hidden'); $('#overlay').innerHTML = '';
    $('#modal').classList.add('hidden'); $('#modal').innerHTML = '';
    $('#overlay').classList.remove('replaying');
  }

  // El lienzo ocupa toda la ventana. `quality` baja si el dispositivo no llega a 45 fotogramas por segundo.
  // Si bajarla no acelera nada (hay móviles que se limitan solos a 30), se recupera la nitidez.
  // Lo que haya funcionado se recuerda una semana, para no empezar cada vez a tirones.
  const SHARP = 'hoopstars.nitidez', sharp0 = (() => { try { const o = JSON.parse(localStorage.getItem(SHARP) || 'null'); return o && Date.now() - o.at < 6048e5 && o.q >= 0.5 && o.q <= 1 ? o.q : 1; } catch (e) { return 1; } })();
  const keepSharp = (told) => { try { if (quality < 1) localStorage.setItem(SHARP, JSON.stringify({ q: quality, at: Date.now() })); else localStorage.removeItem(SHARP); if (told && !localStorage.getItem(SHARP + '.dicho')) { localStorage.setItem(SHARP + '.dicho', '1'); toast('He simplificado un poco los gráficos para que vaya fluido. Puedes cambiarlo en Ajustes.'); } } catch (e) { /* sin guardar */ } };
  let quality = sharp0, slowT = 0, slowN = 0, slowFps = 0, slowFixed = false, slowRun = 0;
  function fit() {
    if (app.screen === 'race') return;
    const target = app.screen === 'game' ? cv : $('#bgCv'), w = window.innerWidth, h = window.innerHeight;
    const px = Math.min(window.devicePixelRatio || 1, Math.sqrt((app.screen === 'game' ? 2400000 : 1100000) / (w * h))) * quality;
    target.width = Math.round(w * px); target.height = Math.round(h * px);
    R.setView(w, h, px);
  }
  // Se mira cada segundo y pico. `busy`: lo que tarda el procesador en cada fotograma; si es él quien no llega, bajar la nitidez no arregla nada.
  let busy = 8;
  function watchSpeed(dt) {
    slowT += dt; slowN++;
    if (slowT < 1.3) return;
    const fps = slowN / slowT, light = window.Light && Light.auto ? Light.level : 0, cpu = busy > 15;
    slowRun = fps < 50 && !document.hidden ? slowRun + 1 : 0;
    if (!document.hidden && (slowRun !== 1 || slowFps)) { // un tirón suelto no cuenta
      // Primero se quita el resplandor; luego se prueba con menos nitidez (si no ayuda, se devuelve) y al final se quita la luz.
      if (light === 2 && fps < 50) { Light.drop(1); slowRun = 0; keepSharp(true); }
      else if (light && cpu && fps < 38) { Light.drop(0); slowRun = 0; keepSharp(true); }
      else if (!slowFixed && slowFps && fps < slowFps * 1.12 && fps > 24) { quality = 1; slowFixed = true; keepSharp(); fit(); }
      else if (!slowFixed && fps < 42 && quality > 0.5) { quality = Math.max(0.5, quality - 0.25); slowFps = fps; keepSharp(true); fit(); }
      else { slowFps = 0; if (light && fps < 31) Light.drop(0); }
    }
    slowT = 0; slowN = 0;
  }
  window.addEventListener('resize', fit);

  // -------------------------------------------------------------------- menú
  // Recordatorio de la portada: ponerse nombre y entrar con cuenta. Se puede cerrar hasta la próxima visita.
  const isNew = () => !app.shop.stats.matches && !app.account && !app.accountToken;
  function firstMatch() { if (app.sport === 'race') return Race.local({ map: 'city', rivals: 5, diff: 1, laps: 2, sky: 'dry' }); startLocal({ kind: 'quick', sport: pickedSport(), diff: 1, size: 1, venue: 'random' }); }
  function renderHomeHint() {
    const box = $('#homeHint'); if (!box || !app.restored) return; // hasta saber si hay sesión, nada
    if (isNew()) { box.dataset.state = ''; box.classList.add('hidden'); return; } // la primera vez, solo lo justo
    const noName = /^Jugador\d*$/.test(app.name || 'Jugador'), noAccount = !app.account && !app.accountToken;
    const state = app.hintClosed || (!noName && !noAccount) ? '' : (noName ? 'n' : '') + (noAccount ? 'c' : '');
    if (box.dataset.state === state) return;
    box.dataset.state = state; box.classList.toggle('hidden', !state);
    box.innerHTML = !state ? '' : '<button class="hint-close" type="button" data-act="hint-close" aria-label="Cerrar">✕</button>' +
      (noName ? '<b>👋 ¿Cómo te llamas?</b><form id="hintForm"><input id="hintName" maxlength="14" placeholder="Tu apodo" autocomplete="off" aria-label="Tu apodo"><button class="btn small primary" type="submit">Guardar</button></form>' : '') +
      (noAccount ? '<b>' + (noName ? 'Y no pierdas tu progreso' : '💾 No pierdas tu progreso') + '</b><div class="hint-row"><button class="btn small" type="button" data-act="account-login">Iniciar sesión</button><button class="btn small" type="button" data-act="account-register">Crear cuenta</button></div>' : '') +
      '<small>Usa un apodo, no tu nombre real.</small>';
  }
  $('#homeHint').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#hintName').value.trim().slice(0, 14);
    if (!name) { $('#hintName').focus(); return; }
    app.name = name; saveProfile(); renderMenu(); toast('¡Hola, ' + name + '!');
  });
  function renderMenu() {
    $('#nameIn').value = app.name;
    const accountBar = $('#accountBar');
    if (accountBar) {
      accountBar.innerHTML = (app.account
        ? '<button class="btn small ghost" data-act="account-open">👤 ' + esc(app.account.username) + '</button>'
        : '<button class="btn small" data-act="account-login">Entrar</button>') +
        '<button type="button" class="gear-btn' + (app.menuPage === 'options' ? ' active' : '') + '" data-menu-page="options" aria-label="Ajustes">⚙️</button>';
    }
    renderHomeHint();
    if (Game.shop) Game.shop.render();
    renderPass();
    $('#muteBtn').textContent = app.muted ? '🔇 Sonido' : '🔊 Sonido';
    R.booMode = !!(app.shop && app.shop.booMode);
    const hn = $('#homeName'), hs = $('#homeStats'), ht = $('#homeTitle');
    if (ht) { const name = Shop.titleName(app.customization.title); ht.textContent = name || 'Elige tu título'; ht.classList.toggle('empty', !name); ht.classList.toggle('hidden', !name && isNew()); }
    if ($('#playSub')) $('#playSub').textContent = isNew() ? 'Tu primer partido, contra un rival fácil' : 'Contra otra persona conectada';
    if (hs) hs.classList.toggle('hidden', isNew());
    for (const b of $$('#sportPick button')) { b.classList.toggle('on', b.dataset.sport === app.sport); b.setAttribute('aria-pressed', b.dataset.sport === app.sport); }
    if (hn) hn.textContent = String(app.name || 'Jugador').toUpperCase();
    if (hs && app.shop) {
      const s = app.shop.stats || {};
      const cell = (n, l) => '<div><b>' + (n || 0) + '</b><span>' + l + '</span></div>';
      hs.innerHTML = cell(s.wins, 'VICTORIAS') + cell(s.threes, 'TRIPLES') + cell(s.dunks, 'MATES') + cell(s.blocks, 'TAPONES') + '<div class="coins"><b>' + app.shop.coins + '</b><span>MONEDAS</span></div>';
    }
    const srcSel = $('#localSport');
    if (srcSel && !app._sportSynced) { app._sportSynced = true; srcSel.value = app.sport; const dv = $('#localSportValue'); const op = srcSel.options[srcSel.selectedIndex]; if (dv && op) dv.textContent = op.textContent.trim(); }
    const sportLabel = Sports.LIST[ballSport(app.sport)].low;
    const cpuQuickBtn = $('#cpuQuickBtn'), cpuModeEl = $('#cpuMode');
    if (cpuQuickBtn) cpuQuickBtn.textContent = Sports.LIST[ballSport(app.sport)].icon + ' ' + (cpuModeEl && +cpuModeEl.value === 2 ? 'Partida rápida 2v2 vs CPU' : 'Partida rápida vs CPU') + ' · ' + sportLabel;
    if (window.Lobby) Lobby.render();
  }
  function powerArt(item) {
    const color = /^#[\da-f]{6}$/i.test(item.accent) ? item.accent : '#9fb2da';
    const svg = (art) => '<svg class="shop-art" viewBox="0 0 100 76" aria-hidden="true">' + art + '</svg>';
    if (item.id === 'oop') return svg('<path d="M10 66C22 22 44 8 66 20" fill="none" stroke="' + color + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 10"/><path d="M62 38h30M66 38l5 24h14l5-24" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M74 4c4 8 13 9 12 19a12 12 0 0 1-24 0c0-6 4-8 5-13 2 2 3 3 4 5 2-3 3-7 3-11z" fill="' + color + '"/><circle cx="74" cy="24" r="7" fill="#fff"/>');
    if (item.id === 'stick') return svg(
      '<path d="M50 67 43 12m4 37L24 25m25 14 24-22M47 48 30 63m18-15 20 15" fill="none" stroke="' + color + '" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M23 23c-9-10 2-17 11-10m36-1c9-8 18 2 10 10M42 8c0-11 16-11 16 0" fill="none" stroke="#adffb5" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="50" cy="12" r="13" fill="none" stroke="#e8ffcf" stroke-width="2" opacity=".8"/>'
    );
    if (item.id === 'bird') return svg(
      '<path d="M50 58c-12-16-23-23-36-25 8-5 18-5 27 1-3-10-10-17-20-20 15-1 27 6 34 19 7-13 19-20 34-19-10 3-17 10-20 20 9-6 19-6 27-1-13 2-24 9-36 25Z" fill="' + color + '" stroke="#ecffff" stroke-width="2"/>' +
      '<path d="M50 58v12m-12 0h24" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="50" cy="40" r="27" fill="none" stroke="#baf7ff" stroke-width="2" opacity=".65"/>'
    );
    if (item.id === 'catapult-bomb') return svg(
      '<path d="m22 63 17-28m-17 28h55M39 35l17 28m-17-28 33-19" fill="none" stroke="' + color + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="39" cy="35" r="8" fill="#ffe5aa" stroke="#fff" stroke-width="2"/><path d="M72 16 84 8m-11 14 16-2" stroke="#fff2b0" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="74" cy="14" r="13" fill="none" stroke="#ffb365" stroke-width="2" opacity=".8"/>'
    );
    {
      const marks = {
        guillermo: '<path d="M20 53h18l7-12 9 8 8-20 10 5" fill="none" stroke="' + color + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="m64 19 9 15 10-13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
        gonzalo: '<path d="M18 54h20l-8-13 12-10 10-13" fill="none" stroke="' + color + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="m45 17 10 1-2 10" fill="none" stroke="#fff" stroke-width="3"/>',
        serrano: '<path d="M18 54q25-42 54-13" fill="none" stroke="' + color + '" stroke-width="7" stroke-linecap="round"/><path d="m62 28 12 13-16 4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
        mikel: '<path d="M50 60V31m0 8L22 11m28 28 28-28" fill="none" stroke="' + color + '" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="20" r="9" fill="none" stroke="#fff" stroke-width="3"/>',
        herrer: '<path d="M17 51q18-42 35-5t31-5" fill="none" stroke="' + color + '" stroke-width="6" stroke-linecap="round"/><path d="m73 29 10 12-15 2" fill="none" stroke="#fff" stroke-width="3"/>',
        alex: '<path d="M50 12a27 27 0 1 1-24 14" fill="none" stroke="' + color + '" stroke-width="7" stroke-linecap="round"/><path d="m17 14 10 12-15 3" fill="none" stroke="#fff" stroke-width="3"/>',
      };
      if (item.id === 'guillermo' || item.id === 'gonzalo' || item.id === 'serrano' || item.id === 'mikel' || item.id === 'herrer' || item.id === 'alex') {
        return svg('<circle cx="50" cy="38" r="29" fill="#151d42" stroke="' + color + '" stroke-width="2.5"/>' + marks[item.id]);
      }
    }
    return svg(
      '<path d="M50 8 73 21v34L50 68 27 55V21L50 8Z" fill="#1e2851" stroke="' + color + '" stroke-width="3"/>' +
      '<path d="M39 25c15 0 15 26 0 26m22-26c-15 0-15 26 0 26m-22-13h22m-19-9h16m-16 18h16" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linecap="round"/>'
    );
  }
  const pv = { angle: 0.35, auto: true, drag: null, football: false };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pvsport]'); if (!b) return; pv.football = b.dataset.pvsport === 'football'; $$('[data-pvsport]').forEach((x) => x.classList.toggle('on', x === b)); });
  // ======================================================================= HOOP PASS
  const today = () => Pass.dayKey(new Date());
  // Los premios del 31 al 100 cambiaron: se descuentan las monedas de los antiguos y se avisa de que hay que recoger los nuevos.
  function giveBack() {
    const n = app.pass.back; if (!n) return; delete app.pass.back; app.shop.coins = Math.max(0, app.shop.coins - n);
    setTimeout(() => toast('🎁 Los premios del Hoop Pass desde el nivel 31 son nuevos y mejores. ¡Recógelos!'), 1500);
  }
  function dropUnowned() {
    for (const key of Sim.PASS_KEYS) if (app.customization[key] && !isOwned(key, app.customization[key])) app.customization[key] = '';
    if (CHARS[app.char].form && !isOwned('characters', 'char-' + app.char)) app.char = 0;
  }
  // Si ha entrado una temporada nueva, se guarda lo que quedó sin recoger y se avisa.
  function rollSeason() {
    const r = Pass.roll(app.pass, today()); if (!r) return;
    app.shop.coins += r.coins;
    if (r.level || r.items.length) { app.passNews = r; setTimeout(() => toast('🏆 Nueva temporada del Hoop Pass: ' + Pass.BY_ID[r.to].name), 1200); }
    saveProfile();
  }
  function updatePassBadge() {
    rollSeason();
    const dot = $('#passDot'); if (dot) dot.classList.toggle('hidden', isNew() || !(Pass.canClaimDaily(app.pass, today()) || Pass.canSpin(app.pass, today()) || Pass.claimable(app.pass).length));
  }
  const renderPass = () => { updatePassBadge(); if (Game.pass) Game.pass.render(); }; // pass-ui.js

  // ======================================================================= JUGADORES GUARDADOS
  function validSlot(i) { return Number.isInteger(i) && app.saved[i] ? i : null; }
  const currentPlayer = () => Sim.normalizePlayer({ name: app.name, char: app.char, team: app.team, buildMode: app.buildMode, build: app.build, animations: app.animations, customization: worn() });
  const samePlayer = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const isUnsaved = () => { const now = currentPlayer(); return !app.saved.some((p) => p && samePlayer(p, now)); };
  function storeSlot(i) {
    app.saved[i] = currentPlayer(); app.slot = i;
    saveProfile(); renderMenu();
    toast('Jugador guardado en la ranura ' + (i + 1) + '.');
  }
  function loadSlot(i) {
    const p = app.saved[i]; if (!p) return false;
    if (isUnsaved() && !confirm('Tu jugador actual tiene cambios sin guardar y se perderán. ¿Cargar «' + p.name + '»?')) return false;
    const copy = Sim.normalizePlayer(p);
    app.name = copy.name; app.char = copy.char; app.team = copy.team; app.build = copy.build; app.animations = copy.animations;
    app.buildMode = copy.buildMode === 'custom' && isOwned('builds', 'my-build') ? 'custom' : 'preset';
    Object.assign(app.customization, copy.customization);
    app.slot = i; dropUnowned();
    $('#nameIn').value = app.name;
    saveProfile(); renderMenu();
    return true;
  }
  function slotAction(action, i) {
    const p = app.saved[i];
    if (action === 'save') { if (!p || confirm('¿Reemplazar «' + p.name + '» por tu jugador actual?')) storeSlot(i); }
    else if (action === 'use') { if (loadSlot(i)) toast('Ahora juegas con ' + p.name + '.'); }
    else if (action === 'edit') { if (loadSlot(i)) { Game.shop.go('wear', 'uniforms'); toast('Cambia lo que quieras y pulsa «Guardar cambios».'); } }
    else if (action === 'delete' && p && confirm('¿Borrar «' + p.name + '» de la ranura ' + (i + 1) + '?')) {
      app.saved[i] = null; if (app.slot === i) app.slot = null;
      saveProfile(); renderMenu();
    }
  }
  function slotBarHTML() {
    const p = app.saved[app.slot]; if (!p) return '';
    const dirty = !samePlayer(p, currentPlayer());
    return '<div class="stand-save' + (dirty ? ' dirty' : '') + '"><span>Ranura ' + (app.slot + 1) + ' · <b>' + esc(p.name) + '</b> · ' + (dirty ? '● Cambios sin guardar' : '✓ Guardado') + '</span>' +
      '<button type="button" class="btn primary small" data-slot="save-current"' + (dirty ? '' : ' disabled') + '>Guardar cambios</button></div>';
  }
  function updateSlotBar() { const bar = $('#slotBar'); if (bar) bar.innerHTML = slotBarHTML(); }
  function savedSlotsHTML() {
    const btn = (action, i, label, cls) => '<button type="button" class="btn small ' + cls + '" data-slot="' + action + '" data-i="' + i + '">' + label + '</button>';
    const cards = app.saved.map((p, i) => p
      ? '<div class="slot-card' + (app.slot === i ? ' active' : '') + '"><small>RANURA ' + (i + 1) + '</small><canvas class="slot-pv" width="300" height="360" data-i="' + i + '"></canvas><b>' + esc(p.name) + '</b>' +
        btn('use', i, 'Usar', 'primary') + btn('edit', i, 'Editar', '') + btn('save', i, 'Reemplazar', 'ghost') + btn('delete', i, 'Borrar', 'ghost') + '</div>'
      : '<div class="slot-card empty"><small>RANURA ' + (i + 1) + '</small><span class="slot-plus">＋</span><b>Vacía</b>' + btn('save', i, 'Guardar actual', 'primary') + '</div>').join('');
    return '<div class="hub-panel"><h3>Mis jugadores</h3><p class="hint">Guarda hasta 5 jugadores con su nombre, aspecto, equipo, efecto y habilidades. «Editar» lo carga para que cambies lo que quieras.</p><div class="slot-grid">' + cards + '</div></div>';
  }
  function drawSavedSlots() {
    for (const cv of $$('.slot-pv')) {
      const p = app.saved[+cv.dataset.i];
      if (p) R.drawPreview(cv, p.char, p.team, 0, p.animations, p.customization, { angle: 0 });
    }
  }

  const isOwned = (category, id) => Shop.has({ shop: app.shop, pass: app.pass, progress: app.progress }, Shop.find(category, id));
  // ------------------------------------------- panel de visitas (código EST)
  const DEVICES = { movil: 'Móvil', tablet: 'Tablet', ordenador: 'Ordenador' };
  const KIND_NAMES = { duo: 'Dos en un aparato', online: 'JUGAR online', party: 'Grupo con amigos', career: 'Carrera', league: 'Liga de Copias', boss: 'Jefes finales', club: 'Mi Club', court: 'Pistas creadas', survival: 'Supervivencia', tourney: 'Torneo local', cpu: 'Contra la CPU', training: 'Entrenamiento' };
  const STAT_TABS = { resumen: 'Resumen', juegan: 'Qué juegan', gente: 'Jugadores', visitas: 'Visitas', resenas: 'Reseñas', denuncias: 'Denuncias', ideas: 'Ideas' };
  function placeName(p) {
    if (!p || p === '?') return 'Sin datos';
    if (p.length === 2) { try { return String.fromCodePoint(...[...p].map((c) => 127397 + c.charCodeAt(0))) + ' ' + new Intl.DisplayNames('es', { type: 'region' }).of(p); } catch (e) { return p; } }
    return 'Zona ' + p.split('/').pop().replace(/_/g, ' ');
  }
  const PLACE_NAMES = { anuncio: 'Anuncio', intro: 'Intro', partido: 'En un partido', carrera: 'En una carrera', play: 'Portada', adventures: 'Aventuras', bosses: 'Jefes', career: 'Modo Carrera', circuits: 'Circuitos', clans: 'Clanes', clips: 'Clips', club: 'Mi Club', courts: 'Crear pistas', create: 'Crear', forge: 'Crear habilidad', friends: 'Amigos', group: 'Grupo', league: 'Liga', modes: 'Elegir modo', pass: 'Hoop Pass', player: 'Mi jugador', survival: 'Supervivencia', options: 'Ajustes' };
  const sourceName = (r) => (r === 'invitacion' ? 'Enlace de un amigo' : r === 'directo' ? 'Directo (sin saber de dónde)' : r);
  const spent = (s) => (s < 60 ? s + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min');
  const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
  async function openStats() {
    if (!app.account) { toast('Inicia sesión con tu cuenta y vuelve a poner el código.'); return; }
    let d; try { d = await api('account/stats'); } catch (e) { toast(e.message); return; }
    if (d.claimed) toast('Listo: este panel es solo de tu cuenta.');
    app.statsData = d; renderStats();
  }
  const statGroup = (data, prefix) => Object.entries(data).filter(([k]) => k.startsWith(prefix)).map(([k, n]) => [k.slice(prefix.length), n]).sort((a, b) => b[1] - a[1]);
  // Lista con barras: cada fila lleva su cantidad y su porcentaje.
  function statList(rows, name) {
    const sum = rows.reduce((n, r) => n + r[1], 0), max = rows.length ? rows[0][1] : 1;
    return '<ul class="sv-list">' + (rows.slice(0, 9).map(([k, n]) => '<li><span>' + esc(name(k)) + '</span><b>' + n + ' <small>' + pct(n, sum) + '%</small></b><i><u style="width:' + n / max * 100 + '%"></u></i></li>').join('') || '<li>Todavía no hay datos</li>') + '</ul>';
  }
  // Lo más importante, en frases. Con pocos datos no se saca ninguna conclusión.
  function statTips(d) {
    const w = d.week, b = d.before, tips = [], people = d.players, W = w.people || 0, B = b.people || 0;
    if ((d.total.new || 0) < 10) tips.push('🌱 Aún ha entrado poca gente para sacar conclusiones. Comparte el enlace y vuelve en unos días.');
    if (B >= 10) tips.push(W > B * 1.1 ? '📈 Entra más gente que la semana pasada.' : W < B * 0.9 ? '📉 Entra menos gente que la semana pasada. Es buen momento para compartir el juego.' : '➡️ Entra más o menos la misma gente que la semana pasada.');
    if (people.count >= 10) { const p = pct(people.back, people.count); tips.push(p >= 30 ? '💙 El ' + p + '% de la gente vuelve. ¡Engancha!' : '🔁 Solo vuelve el ' + p + '% de la gente. Faltan motivos para entrar otro día.'); }
    if ((w.ended || 0) >= 10) { const p = pct(w.played || 0, w.ended); tips.push(p >= 70 ? '✅ En el ' + p + '% de las visitas se juega al menos un partido.' : '🚪 En el ' + (100 - p) + '% de las visitas no se juega ningún partido: se van desde el menú.'); }
    if ((w.alone || 0) >= 3) tips.push('🔎 ' + w.alone + ' veces alguien pulsó JUGAR esta semana y no encontró rival. Quedar a una hora con gente ayudaría.');
    const hours = statGroup(d.total, 'h:'); if ((d.total.visits || 0) >= 20 && hours.length) tips.push('⏰ La mejor hora es sobre las ' + +hours[0][0] + ':00. Anuncia tus novedades un poco antes.');
    const kinds = statGroup(w, 'k:').filter((k) => k[0] !== 'training'); if ((w.matches || 0) >= 10 && kinds.length) tips.push('🏀 Lo que más se juega esta semana: ' + (KIND_NAMES[kinds[0][0]] || kinds[0][0]) + '.');
    return tips;
  }
  function renderStats() {
    const d = app.statsData; if (!d) return;
    const T = d.total, w = d.week, b = d.before, days = d.days, today = days[13], tab = STAT_TABS[app.statsTab] ? app.statsTab : 'resumen';
    const when = (t) => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const num = (v, label, extra, cls) => '<div class="' + (cls || '') + '"><b>' + v + '</b><small>' + label + '</small>' + (extra || '') + '</div>';
    const change = (k) => { const was = b[k] || 0, is = w[k] || 0; if (!was) return ''; const p = Math.round((is - was) / was * 100); return '<em class="' + (p > 0 ? 'up' : p < 0 ? 'down' : '') + '">' + (p > 0 ? '▲ ' + p : p < 0 ? '▼ ' + -p : '= 0') + '% que la anterior</em>'; };
    const who = (v) => esc(v.u || v.n) + (v.u && v.u === d.owner ? ' (tú)' : '');
    let html = '';
    if (tab === 'resumen') {
      const max = Math.max(1, ...days.map((x) => x.people));
      html = '<div class="sv-nums">' + num(d.online.length, 'jugando ahora', '', 'live') + num(today.people, 'personas hoy', '<em>' + today.fresh + (today.fresh === 1 ? ' nueva' : ' nuevas') + '</em>') + num(today.matches, 'partidos hoy') + num(T.new || 0, 'personas en total') + num(T.peak || 0, 'récord a la vez') + num(T.accounts || 0, 'cuentas nuevas') + '</div>' +
        '<h3>Qué significa</h3><ul class="sv-tips">' + statTips(d).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
        '<h3>Últimos 7 días</h3><div class="sv-nums">' + num(w.new || 0, 'personas nuevas', change('new')) + num(w.visits || 0, 'visitas', change('visits')) + num(w.matches || 0, 'partidos', change('matches')) + num(w.visits ? spent(Math.round((w.seconds || 0) / w.visits)) : '—', 'por visita') + '</div>' +
        '<h3>Personas cada día</h3><div class="sv-bars">' + days.map((x) => '<div><span>' + (x.people || '') + '</span><i style="height:' + x.people / max * 72 + '%"></i><small>' + +x.day.slice(8) + '/' + +x.day.slice(5, 7) + '</small></div>').join('') + '</div>';
    } else if (tab === 'juegan') {
      const hours = Array.from({ length: 24 }, (_, i) => T['h:' + i] || 0), max = Math.max(1, ...hours);
      html = '<div class="sv-nums">' + num(w.ended ? pct(w.played || 0, w.ended) + '%' : '—', 'de las visitas juega') + num(w.visits ? ((w.matches || 0) / w.visits).toFixed(1).replace('.', ',') : '—', 'partidos por visita') + num(w.alone || 0, 'veces sin encontrar rival') + '</div>' +
        '<div class="sv-two"><div><h3>Tipo de partido</h3>' + statList(statGroup(w, 'k:'), (k) => KIND_NAMES[k] || k) + '</div><div><h3>Deporte</h3>' + statList(statGroup(w, 'g:'), (k) => Sports.LIST[Sports.of(k)].name) + '<h3>Modos locos</h3>' + statList(statGroup(w, 'x:'), (k) => (Sim.MODES[k] ? Sim.MODES[k].name : k)) + '</div></div>' +
        '<h3>Dónde se va quien no juega</h3>' + statList(statGroup(w, 'w:'), (k) => PLACE_NAMES[k] || k) +
        '<p class="sv-note">Datos de los últimos 7 días.</p><h3>A qué hora entran (hora de España, desde siempre)</h3><div class="sv-bars hours">' + hours.map((n, i) => '<div><span>' + (n || '') + '</span><i class="' + (n && n === max ? 'best' : '') + '" style="height:' + n / max * 70 + '%"></i><small>' + i + 'h</small></div>').join('') + '</div>';
    } else if (tab === 'gente') {
      const p = d.players;
      html = '<div class="sv-nums">' + num(p.count, 'personas con ficha') + num(p.back, 'han vuelto') + num(p.count ? pct(p.back, p.count) + '%' : '—', 'vuelve') + '</div>' +
        '<h3>Quién juega más</h3><div class="sv-scroll"><table class="tbl sv-log"><tr><th>#</th><th>Quién</th><th>Rato total</th><th>Visitas</th><th>Partidos</th><th>Última vez</th><th>Desde</th></tr>' + (p.top.map((v, i) => '<tr><td>' + (i + 1) + '</td><td>' + who(v) + '</td><td>' + spent(v.s) + '</td><td>' + v.v + '</td><td>' + v.m + '</td><td>' + when(v.last) + '</td><td>' + esc(placeName(v.p)) + '</td></tr>').join('') || '<tr><td colspan="7">Todavía no hay datos</td></tr>') + '</table></div>' +
        '<div class="sv-two"><div><h3>De dónde son</h3>' + statList(statGroup(T, 'p:'), placeName) + '</div><div><h3>Cómo llegan</h3>' + statList(statGroup(T, 'r:'), sourceName) + '<h3>Con qué juegan</h3>' + statList(statGroup(T, 'd:'), (k) => DEVICES[k] || k) + '</div></div>';
    } else if (tab === 'resenas') html = Review.report(d, { num, who, when });
    else if (tab === 'denuncias') html = Social.report(d, { num, who, when });
    else if (tab === 'ideas') html = Plus.report(d, { num, who, when, list: statList });
    else {
      const row = (v, on) => '<tr><td' + (on ? ' class="on">● Ahora' : '>' + when(v.at)) + '</td><td>' + who(v) + (v.f ? ' <mark>nuevo</mark>' : '') + '</td><td>' + esc(placeName(v.p)) + '</td><td>' + (DEVICES[v.d] || '') + '</td><td>' + spent(v.s) + '</td><td>' + v.m + '</td><td>' + (PLACE_NAMES[v.w] || '—') + '</td></tr>';
      html = '<div class="sv-scroll"><table class="tbl sv-log"><tr><th>Cuándo</th><th>Quién</th><th>Desde</th><th>Aparato</th><th>Rato</th><th>Partidos</th><th>Última pantalla</th></tr>' + d.online.map((v) => row(v, true)).concat(d.log.map((v) => row(v, false))).join('') + '</table></div>';
    }
    showPanel('<div class="panel stats-panel real-emoji"><h2>Visitas a tu juego</h2><div class="sv-tabs">' + Object.entries(STAT_TABS).map(([k, n]) => '<button type="button" class="' + (k === tab ? 'on' : '') + '" data-act="stats-tab" data-tab="' + k + '">' + n + (k === 'ideas' && d.ideas && d.ideas.total ? ' (' + d.ideas.total + ')' : k === 'resenas' && d.reviews && d.reviews.total ? ' (' + d.reviews.total + ')' : '') + (k === 'denuncias' && d.reports && d.reports.open ? ' (' + d.reports.open + ')' : '') + '</button>').join('') + '</div>' + html +
      '<div class="end-actions"><button class="btn" data-act="stats-refresh">Actualizar</button><button class="btn primary" data-act="close-modal">Cerrar</button></div></div>');
  }
  function toggleUnlockCode() {
    const input = $('#hubCode');
    const code = input ? input.value.trim().toLowerCase() : '';
    if (!code) { toast('Introduce un código.'); return; }
    if (code === 'booo' || code === 'ooob') {
      // BOOO cubre las gradas de carteles "GO BOOBIE!!"; solo OOOB lo apaga.
      if (code === 'booo' && app.shop.booMode) { toast('BOOO ya está activo. Solo se apaga con OOOB.'); input.value = ''; return; }
      if (code === 'ooob' && !app.shop.booMode) { toast('BOOO no está activo.'); input.value = ''; return; }
      app.shop.booMode = code === 'booo'; R.booMode = app.shop.booMode;
      toast(app.shop.booMode ? '¡GO BOOBIE!! Las gradas están cubiertas de carteles.' : 'Carteles desactivados.');
      input.value = ''; saveProfile(); renderMenu(); return;
    }
    if (code === 'est') { input.value = ''; openStats(); return; }
    if (code === 'reset') { input.value = ''; Game.careerBack(); return; } // devuelve la carrera de antes de la historia
    if (code !== 'xxxx') { toast('Código no válido.'); return; }
    if (app.shop.unlockAll) {
      toast('Este código ya se ha canjeado.');
      input.value = '';
      return;
    }
    // XXXX is a one-way unlock reward: never reset or remove existing progress.
    app.shop.unlockAll = true;
    app.shop.coins = Math.max(Number(app.shop.coins) || 0, 99999);
    toast('¡Código XXXX canjeado! Todo desbloqueado.');
    input.value = '';
    saveProfile(); renderMenu();
  }
  function adjustBuild(stat, delta) {
    if (!Sim.BUILD_STATS.includes(stat)) return;
    const spent = Object.values(app.build).reduce((sum, points) => sum + points, 0);
    if (delta > 0 && (spent >= Sim.BUILD_POINTS || app.build[stat] >= Sim.BUILD_MAX)) return;
    if (delta < 0 && app.build[stat] <= Sim.BUILD_MIN) return;
    app.build[stat] += delta;
    saveProfile(); renderMenu();
  }
  $('#nameIn').addEventListener('input', (e) => { app.name = e.target.value.slice(0, 14); saveProfile(); });
  $('#codeIn').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });

  // -------------------------------------------------------------------- red
  let connP = null, pingT = null, backT = 0, tries = 0, heard = 0;
  // Cómo ha llegado: invitación, otra web (solo su nombre) o directo.
  const cameFrom = (() => { try { return /[?&](party|clan|amigo)=/.test(location.search) ? 'invitacion' : document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).hostname : ''; } catch (e) { return ''; } })();
  function send(o) { if (app.ws && app.ws.readyState === 1) app.ws.send(JSON.stringify(o)); }
  function setStatus(t) { $('#netStatus').textContent = t || ''; }

  function connect() {
    if (app.ws && app.ws.readyState === 1) return Promise.resolve();
    if (connP) return connP;
    connP = new Promise((res, rej) => {
      setStatus('Conectando…');
      const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
      let opened = false; const slow = setTimeout(() => { if (!opened) ws.close(); }, 12000);
      ws.onopen = () => {
        clearTimeout(slow); opened = true; app.ws = ws; connP = null; tries = 0; heard = performance.now();
        if (app.back && app.seat) send({ t: 'resume', id: app.seat.id, key: app.seat.key }); else hello();
        clearInterval(pingT); pingT = setInterval(alive, 2000);
        res();
      };
      ws.onmessage = (e) => { if (app.ws !== ws) return; heard = performance.now(); try { onMsg(JSON.parse(e.data)); } catch (err) { console.error(err); } };
      ws.onclose = () => {
        clearTimeout(slow); if (!opened) { connP = null; setStatus('No se pudo conectar con el servidor.'); rej(new Error('ws')); } else dropped(ws);
      };
      ws.onerror = () => { /* onclose se encarga */ };
    });
    return connP;
  }
  function hello() {
        send({ t: 'hello', v: BUILD, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, from: cameFrom, gid: app.gid, name: app.name, char: app.char, team: app.team, customBuild: app.buildMode === 'custom', build: app.build, animations: app.animations, customization: worn() });
        sendAuth(); if (app.restored && app.accountToken && !app.account) restoreAccount(); // el servidor estaba dormido al abrir
        setStatus('Conectado'); told = ''; tellWhere();
  }
  // En qué pantalla estás, para saber dónde se va la gente que no llega a jugar.
  const whereNow = () => ($('#plusAd, #wrapped') ? 'anuncio' : $('#intro') ? 'intro' : app.screen === 'game' ? 'partido' : app.screen === 'race' ? 'carrera' : app.menuPage || 'play');
  // Si se publica una versión nueva con el juego abierto, se recarga solo al estar tranquilo en la portada: nunca en un partido, en un grupo ni a medio hacer algo.
  const BUILD = document.querySelector('meta[name="build"]').content; let newer = '', still = 0;
  setInterval(() => {
    if (!newer) return; let tried = ''; try { tried = sessionStorage.getItem('hoopstars.build') || ''; } catch (e) { return; }
    const idle = tried !== newer && app.screen === 'menu' && (app.menuPage || 'play') === 'play' && !app.party && !app.looking && !app.introOpen && !app.back && $('#modal').classList.contains('hidden') && $('#askBox').classList.contains('hidden') && !(window.Chest && Chest.busy) && !/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
    still = idle ? still + 1 : 0; if (still < 3) return; try { sessionStorage.setItem('hoopstars.build', newer); } catch (e) { return; } location.reload();
  }, 2000);
  let told = ''; function tellWhere() { const w = whereNow(); if (w !== told && app.ws && app.ws.readyState === 1) { told = w; send({ t: 'at', w }); } }
  setInterval(tellWhere, 1000);
  // ¿Sigue ahí el servidor? En un partido llegan 30 mensajes por segundo: unos segundos de silencio son un corte.
  let pinged = 0, rtt = 0;
  function alive() {
    const now = performance.now(), playing = app.mode === 'online' && !app.ended;
    if (now - pinged > (playing ? 1500 : 15000)) { pinged = now; send({ t: 'ping', n: now }); }
    if (app.ws && now - heard > (playing ? 4000 : 40000)) dropped(app.ws);
  }
  const check = () => { if (!app.ws) { if (!connP) retry(true); return; } const ws = app.ws, at = performance.now(); send({ t: 'ping' }); setTimeout(() => { if (app.ws === ws && heard < at) dropped(ws); }, app.mode === 'online' ? 2200 : 4000); };
  window.addEventListener('online', check); if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', check); // del wifi a los datos
  // Al recargar o cerrar en pleno partido se guarda el sitio unos segundos: si vuelves, sigues jugando.
  const SEAT = 'hoopstars.seat', playing = () => app.mode === 'online' && app.match && !app.ended && app.you >= 0 && app.seat;
  window.addEventListener('pagehide', () => { if (playing()) { try { localStorage.setItem(SEAT, JSON.stringify({ id: app.seat.id, key: app.seat.key, at: Date.now() })); return; } catch (_) { /* sin sitio guardado */ } } send({ t: 'bye' }); });
  function savedSeat() { try { const s = JSON.parse(localStorage.getItem(SEAT)); localStorage.removeItem(SEAT); if (s && s.key && Date.now() - s.at < 58000) { app.seat = { id: s.id, key: s.key }; app.back = 'load'; app.backUntil = Date.now() + 25000; backNote(true, 'Volviendo a tu partido…'); return true; } } catch (_) { /* nada guardado */ } return false; }
  window.addEventListener('pageshow', (e) => { if (e.persisted) check(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  // Se ha cortado: se intenta volver al mismo sitio (grupo y partido) antes de darlo por perdido.
  function dropped(ws) {
    if (app.ws !== ws) return;
    app.ws = null; clearInterval(pingT); setStatus('Desconectado'); stopSearch(); app.looking = false; app.lobby = null; showOnline();
    if ((app.party || app.mode === 'online') && !app.back) { app.back = true; app.backUntil = Date.now() + 75000; backNote(true, app.mode === 'online' && !app.ended ? 'Se ha cortado la conexión. No pierdes: la máquina juega por ti hasta que vuelvas.' : ''); }
    retry();
  }
  function retry(now) {
    clearTimeout(backT);
    backT = setTimeout(() => {
      if (app.ws || connP) return;
      connect().catch(() => { if (app.back && Date.now() > app.backUntil) { app.back = false; onDisconnected(); } retry(); });
    }, now ? 50 : Math.min(15000, 300 * Math.pow(2, tries++)) * (0.7 + Math.random() * 0.6));
  }
  function backNote(on, text) { let el = $('#backNote'); if (!el) { el = document.createElement('div'); el.id = 'backNote'; el.setAttribute('role', 'status'); document.body.appendChild(el); } if (on) el.textContent = text || 'Se ha cortado la conexión. Volviendo…'; el.classList.toggle('hidden', !on); }
  function onResume(m) {
    const load = app.back === 'load'; app.back = false; backNote(false); if (m.ok && load) sendAuth();
    const how = m.end && !m.match ? (m.end.race ? 'La carrera terminó mientras volvías: puesto ' + m.end.race + '.' : 'El partido terminó mientras volvías: ' + (m.end.won ? 'has ganado ' : 'has perdido ') + m.end.sc[m.end.side] + '-' + m.end.sc[1 - m.end.side] + '.') : 'Tu partido terminó mientras volvías.';
    if (load && !(m.ok && m.match)) toast(how);
    if (!m.ok) { const was = load || (app.mode === 'online' && app.match && !app.ended && app.you >= 0); app.seat = app.fresh; app.myId = app.fresh.id; hello(); if (was) send({ t: 'cut' }); onDisconnected(); return; }
    app.myId = m.id; setStatus('Conectado'); send({ t: 'away', on: !!app.away }); if (m.match && m.sub) toast('Has vuelto. La máquina jugaba por ti.'); else if (!load) toast('Conexión recuperada.'); else if (m.match) toast('Has vuelto a tu partido.');
    if (!m.party) app.party = null;
    if (app.mode === 'online' && !m.match && !app.ended) { exitToMenu(); if (!load) toast(how); }
  }

  // Una mejora recién publicada le ha cortado el partido: cuenta como ganado y lleva monedas. Se espera a estar en la portada y con la cuenta ya cargada.
  let sorry = null; const SORRY = 'hoopstars.perdon';
  function paySorry() {
    if (!sorry) return; if (!app.restored || app.screen !== 'menu' || app.introOpen || $('#intro') || $('#plusAd') || !$('#modal').classList.contains('hidden') || (window.Chest && Chest.busy)) { setTimeout(paySorry, 700); return; }
    const m = sorry; sorry = null; let had = ''; try { had = localStorage.getItem(SORRY) || ''; localStorage.setItem(SORRY, m.id); } catch (e) { /* sin guardar */ }
    send({ t: 'sorry_ok', id: m.id }); if (had === m.id) return;
    const pr = app.progress; app.shop.stats.matches++; app.shop.stats.wins++; pr.streak++; pr.topStreak = Math.max(pr.topStreak, pr.streak); app.shop.coins += m.coins; saveProfile(); renderMenu(); R.sfx('win');
    showPanel('<div class="panel"><h2>¡Lo sentimos!</h2><p>Tu juego se ha parado porque se acaba de implementar una mejora.</p><p><b>Te hemos dado el partido por ganado y ' + m.coins + ' monedas para la tienda.</b></p><button class="btn primary" data-act="resume">¡Gracias!</button></div>');
  }

  function onDisconnected() {
    backNote(false);
    if (app.mode === 'online' || app.party) {
      toast('Se perdió la conexión con el servidor.');
      const online = app.mode === 'online'; app.party = null; app.match = null; if (online) { app.mode = null; hidePanel(); showScreen('menu'); }
      if (window.Lobby) Lobby.render();
    }
  }

  function onMsg(m) {
    switch (m.t) {
      case 'welcome': newer = BUILD && m.v && m.v !== BUILD ? m.v : ''; app.fresh = { id: m.id, key: m.key }; if (!app.back) { app.seat = app.fresh; app.myId = m.id; } break;
      case 'resume': onResume(m); break;
      case 'pong': if (m.n > 0) { rtt = Math.max(1, Math.round(performance.now() - m.n)); if (app.net && app.mode === 'online') app.net.pong(rtt); } break;
      case 'lobby': onLobby(m); break;
      case 'missing': if (app.match && m.mid === app.match.mid && !app.ended) { if (m.on) backNote(true, 'A ' + m.name + ' se le ha cortado la conexión.' + (m.s ? ' Le esperamos ' + m.s + ' segundos.' : app.sport === 'race' ? '' : ' La máquina ocupa su sitio.')); else { backNote(false); toast(m.name + ' ha vuelto.'); } } break;
      case 'skip': app.skipText = m.n + ' de ' + m.of + ' quieren saltar'; break;
      case 'bet_on': case 'bet_new': case 'bet_taken': case 'bet_end': case 'bet_no': Bets.net(m); break;
      case 'dance': Dances.net(m); break;
      case 'record': Social.record(m); break;
      case 'reported': Social.sent(m); break;
      case 'emote': if (app.mode === 'online' && R.EMOTES[m.i]) R.emote(m.p, R.EMOTES[m.i]); break;
      case 'h2h': onHistory(m); break;
      case 'error':
        toast(m.msg);
        if (m.code === 'nojoin') { hidePanel(); }
        break;
      case 'toast': toast(m.msg); break;
      case 'bring': if (window.Bring) Bring.claim(); break;
      case 'sorry': sorry = m; paySorry(); break;
      case 'need_account': if (app.screen === 'menu' && !app.account && $('#modal').classList.contains('hidden')) askAccount('<b>' + esc(m.name) + '</b> quiere ser tu amigo. Para guardar amigos hace falta una cuenta.'); else toast(m.name + ' quiere ser tu amigo. Hazte una cuenta para guardarlo.'); break;
      case 'queue':
        if (m.state === 'waiting') showSearch(); else if (app.looking) { stopSearch(); hidePanel(); }
        break;
      case 'match_start': startOnlineMatch(m); break;
      case 'snap': if (app.screen === 'race') Race.snap(m); else onSnap(m); break;
      case 'match_end': if (m.sport === 'race') Race.end(m); else onMatchEnd(m); break;
      case 'party':
        { const fresh = !app.party || app.party.code !== m.code, had = new Map(app.party ? app.party.members.map((x) => [x.id, x]) : []);
          m.members = m.members.map((x) => (x.customization ? x : Object.assign({}, had.get(x.id), x))); { const was = app.party; app.party = m; if (was && was.code === m.code) Podium.group(was, m); } // el aspecto solo llega cuando cambia
           app.myId = m.you; if (fresh) $('#chatLog').textContent = '';
          if (app.screen === 'menu') { if (fresh && m.members.length > 1) { hidePanel(); setMenuPage('play'); } renderParty(); } VoteUI.sync(); if (window.Bets) Bets.render(); }
        break;
      case 'final': Podium.banner(m); break;
      case 'party_left': app.party = null; VoteUI.sync(); if (app.menuPage === 'group') setMenuPage('play'); if (app.mode === 'online' && app.you < 0) exitToMenu(); if (m.msg) toast(m.msg); if (window.Lobby) Lobby.render(); break;
      case 'chat': addChat(m.name, m.text); if (m.name && window.Lobby) Lobby.say(m.id, m.text); break;
      case 'challenge':
        showPanel('<div class="panel"><h2>¡Reto!</h2><p><b>' + esc(m.name) + '</b> te reta a un 1v1 ' + (m.vote ? '. El deporte lo votáis entre los dos' : m.sport === 'court' ? 'en la pista «' + esc(m.track) + '»' : 'de ' + (m.sport === 'crazy' ? 'modo loco: ' + (Sim.MODES[m.crazy] ? Sim.MODES[m.crazy].name.toLowerCase() : 'sorpresa') : m.sport === 'mix' && m.mix ? 'uno de estos deportes, al azar: ' + Sports.names(m.mix) : m.sport === 'race' ? 'una carrera' : Sports.LIST[Sports.of(m.sport)].low)) + (m.daily ? ' con el modo de hoy' : '') + (m.sport === 'race' || m.sport === 'mix' ? '.' : ', ' + m.dur + ' s.') + '</p>' +
          '<button class="btn primary" data-act="chal-yes" data-id="' + m.from + '">Aceptar</button><button class="btn" data-act="chal-no" data-id="' + m.from + '">Rechazar</button></div>');
        break;
      case 'rematch_req': { const el = $('#rmInfo'); if (el) el.textContent = 'Tu rival quiere la revancha.'; else toast('Tu rival quiere la revancha.'); break; }
      case 'opp_left': { const el = $('#rmInfo'); if (el) el.textContent = 'Tu rival ha salido.'; const b = $('#rmBtn'); if (b) b.disabled = true; break; }
      default: if (Game.net && Game.net[m.t]) Game.net[m.t](m); break;
    }
  }

  // ----------------------------------------------------------- partida online
  function startOnlineMatch(m) {
    if (m.sport === 'race') { hidePanel(); stopSearch(); if (m.you >= 0 && !m.again) send({ t: 'played', k: m.kind === 'quick' ? 'online' : 'party', g: 'race', x: m.mode }); return Race.online(m); }
    if (app.screen === 'race') Race.stop();
    hidePanel(); stopSearch(); app.looking = false;
    beginMatch(m.players.length, m.you < 0 || m.again ? null : { k: m.kind === 'quick' ? 'online' : 'party', g: m.sport, x: m.mode });
    if (m.sport === 'basketball' && !m.mode && m.players.length === 2 && m.you >= 0) app.tracker = League.tracker(m.you);
    app.matchStats = Pass.emptyStats(); app.mode = 'online'; app.match = m; app.sport = ballSport(m.sport); app.you = m.you;
    updateGameControls(); updateTouch(); app.snap = null; app.disp = null; app.net = Netcode.create({ players: m.players, you: m.you, sport: app.sport, mode: m.mode }); if (rtt) app.net.pong(rtt); app.ended = false; app.paused = false;
    app.local = null; app.lastIn = ''; app.lastCd = null;
    R.resetFx(); resetInputs();
    showScreen('game');
    startLoop();
  }

  function teamName(players, side) {
    if (players.length > 4) return 'Equipo de ' + (players.find((player) => player.side === side) || {}).name;
    return players
      .filter((player, index) => player.side == null ? (players.length === 4 ? Math.floor(index / 2) : index) === side : player.side === side)
      .map((player) => player.name)
      .join(' / ');
  }

  // ---- Comentarista: narra la jugada (voz + subtítulos bajo la cancha). Las canastas las gritan las frases equipadas (R.narrate).
  const subsEl = () => $('#subs');
  R.onSubtitle = (text, o) => {
    const el = subsEl(); if (!el) return;
    if (!text || !R.opts.subs) { el.classList.add('hidden'); return; }
    el.textContent = text; el.classList.toggle('shout', !!(o && o.shout)); el.classList.remove('hidden');
  };
  const pickLine = (() => { const last = {}; return (key, list) => { let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === last[key]) i = (i + 1) % list.length; last[key] = i; return list[i]; }; })();
  R.commentate = (e) => {
    if (app.screen !== 'game' || activeSport() !== 'basketball') return;
    const info = currentInfo(), nm = (i) => (info[i] && info[i].name ? String(info[i].name).replace(/\s*\(CPU\)/, '') : 'The player');
    const say = (key, lines, prio) => R.say(pickLine(key, lines).replace(/\{n\}/g, nm(e.p)), { prio });
    switch (e.e) {
      case 'tip': say('tip', ['And we are underway!', 'Tip-off! Here we go!', 'The ball is up, let\'s play!'], 2); break;
      case 'shot': say(e.three ? 'shot3' : 'shot', e.three ? ['{n} lets it fly from deep!', '{n} goes for three!', '{n} pulls up from downtown!'] : ['{n} takes the shot!', '{n} pulls up!', '{n} shoots!'], 2); break;
      case 'dunk': say('dunk', ['{n} rises for the dunk!', '{n} is flying to the rim!', '{n} attacks the rim!'], 2); break;
      case 'dunk_miss': say('dunkm', ['{n} can\'t finish it!', 'No good, {n} misses the dunk!'], 2); break;
      case 'rim': say('rim', ['It rattles off the rim!', 'Off the iron!', 'Oh, so close!'], 2); break;
      case 'board': say('board', ['Off the glass!', 'It kisses the backboard!'], 1); break;
      case 'steal': say('steal', ['{n} picks the pocket!', 'Stolen by {n}!', '{n} takes it away!'], 2); break;
      case 'pick': say('pick', ['{n} grabs the loose ball.', '{n} recovers the ball.', '{n} takes control.'], 1); break;
      case 'fake': say('fake', ['Nice fake by {n}!', '{n} sells the fake!', '{n} with a little juke!'], 1); break;
      case 'jump': say('jump', ['{n} goes up!', '{n} elevates!'], 1); break;
      case 'dash': say('dash', ['{n} turns on the jets!', '{n} sprints down the court!'], 1); break;
      case 'board_break': say('bb', ['The backboard is shattered!', 'He broke the glass! Unbelievable!'], 3); break;
      case 'ot': say('ot', ['We are going to overtime!', 'Overtime! What a game!'], 3); break;
      case 'buzz': say('buzz', ['And that is the buzzer!', 'Time is up!'], 3); break;
      case 'end': say('end', ['And that\'s the game! What a performance!', 'Final buzzer! That\'s a wrap!'], 3); break;
      default: break;
    }
  };

  const lastCall = {};
  function fxCtx() {
    const info = currentInfo();
    const profile = (player) => info[player];
    const packFor = (player) => Sim.animationPack(profile(player) && profile(player).animations && profile(player).animations.pack);
    return { mine: (player) => (duo() ? player < 2 : app.mode === 'local' ? player === 0 : player === app.you), hoopStyle: (player) => packFor(player).hoopStyle, color: (side) => {
      const index = side * Math.max(1, info.length / 2);
      return Sim.resolveTeam(info[index]).c1;
    }, animation: (player, kind, index) => {
      const owner = profile(player);
      return owner && owner.animations ? Sim.packAnimation(owner.animations.pack, kind, index, player) : null;
    }, accent: (player) => {
      const owner = profile(player);
      const fxc = owner && owner.customization && owner.customization.fxColor;
      if (fxc) return fxc;
      const selected = owner && owner.customization && owner.customization.accent;
      return selected && selected !== '#ffffff' ? selected : packFor(player).accent;
    }, teamMark: (player) => {
      const owner = profile(player);
      return owner ? Sim.resolveTeam(owner).name.slice(0, 1).toUpperCase() : '★';
    }, moment: (player, kind) => {
      const owner = profile(player);
      const raw = owner && owner.customization && owner.customization.calls
        ? owner.customization.calls[kind] : [0];
      let selected = Array.isArray(raw) ? raw : Number.isInteger(raw) ? [raw] : [0];
      // Solo suenan frases desbloqueadas y equipadas (las del jugador local se validan contra su inventario).
      if (owner && owner.name === (app.name || 'Jugador') && !/\(CPU\)/.test(owner.name)) selected = selected.filter((i) => i === 0 || isOwned('calls', kind + '-' + i));
      if (!selected.length) return -1;
      // Variedad: no repetir la última frase mientras haya alternativas.
      const key = player + ':' + kind, last = lastCall[key];
      const pool = selected.length > 1 ? selected.filter((i) => i !== last) : selected;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      lastCall[key] = pick;
      return pick;
    } };
  }
  function currentInfo() {
    if (app.mode === 'local' && app.local) return app.local.info;
    if (app.match) return app.match.players;
    return [myInfo(), myInfo()];
  }

  function onSnap(m) {
    if (app.mode !== 'online' || !app.match || m.mid !== app.match.mid) return;
    const s = m.s;
    const fc = fxCtx();
    if (app.tracker) app.tracker.frame(s.p[app.you], s.b.h >= 0 && s.b.h !== app.you, (m.k || 2) / 60);
    for (const e of s.ev) { if (app.tracker) app.tracker.event(e, s.p[app.you].x, app.you, (p) => p === app.you); recordShopEvent(e); playEvent(e, app.sport, fc); }
    if (s.ph !== 'countdown') { Replay.record(app.rec, (m.k || 2) / 60, s.ev, () => s); if (window.ClipsUI) ClipsUI.tap((m.k || 2) / 60, s.ev, () => s); }
    app.snap = s; if (app.net) app.net.snap(s, m.n, performance.now() / 1000);
  }

  // Lo que se pinta sale de netcode.js: los demás, un pelín tarde y sin tirones; tu jugador, al momento.
  function updateDisp(dt, now) { if (app.net) app.disp = app.net.view(now, dt); } // `now`: la hora del refresco de pantalla, que va a compás
  // Barras de señal: cuánto tarda en ir y volver un mensaje.
  let barsT = 0;
  function showSignal(dt) {
    if ((barsT -= dt) > 0) return; barsT = 0.5; const on = app.mode === 'online' && !app.ended, race = app.screen === 'race', now = performance.now(), q = app.back ? { bars: 0, ms: 0 } : app.net && !race ? app.net.signal(now / 1000) : { ms: rtt, bars: Netcode.barsOf(rtt, now - heard > 1500) };
    for (const el of $$('.net-bars')) { el.classList.toggle('hidden', !on); if (!on) continue; if (el.dataset.n !== String(q.bars)) { el.dataset.n = q.bars; el.title = ['Sin señal', 'Conexión mala', 'Conexión regular', 'Conexión buena', 'Conexión muy buena'][q.bars]; el.setAttribute('aria-label', el.title); } el.querySelector('small').textContent = q.bars ? q.ms + ' ms' : ''; }
    netAlert(on && !app.back ? q.bars : -1);
  }
  // Aviso grande: si se corta, mientras dure; si va mal, unos segundos y no se repite hasta pasado un rato.
  const NET = { bad: 0, shown: '', until: 0, again: 0 };
  function netAlert(bars) {
    const now = Date.now(), el = $('#netWarn'), put = (kind, a, b, secs) => { if (NET.shown !== kind) { NET.shown = kind; el.className = kind || 'hidden'; if (kind) { el.children[0].textContent = I18n.t(a); el.children[1].textContent = b ? I18n.t(b) : ''; } } NET.until = kind ? now + secs * 1000 : 0; };
    if (bars < 0) { NET.bad = 0; if (NET.shown) put(''); return; } NET.bad = bars < 2 ? NET.bad + 1 : 0;
    if (bars === 0) return NET.bad > 1 ? put('lost', 'Sin conexión', 'Intentando volver al partido…', 3) : undefined;
    if (NET.shown === 'lost') return put('ok', 'Ya vuelves a tener conexión', '', 2);
    if (NET.bad >= 6 && now > NET.again) { NET.again = now + 60000; return put('bad', 'Tu conexión va mal', 'El partido puede ir a tirones. Acércate al wifi o cierra otras descargas.', 6); }
    if (NET.shown && now > NET.until) put('');
  }

  // ---------------------------------------------------------- final de partido
  const cleanName = (n) => String(n || '').replace(/\s*\(CPU\)/, '');
  // Filas de estadísticas: [nombre, valor de un jugador, cómo se escribe].
  const STAT_ROWS = {
    basketball: [['Puntos', (s) => s.pts], ['Triples', (s) => s.three], ['Mates', (s) => s.dunk], ['Tapones', (s) => s.block], ['Robos', (s) => s.steal], ['Rebotes', (s) => s.reb], ['% de tiro', (s) => (s.att ? Math.round(Math.min(1, s.made / s.att) * 100) : 0)]],
    football: [['Goles', (s) => s.goal], ['Tiros', (s) => s.shot], ['Pases', (s) => s.pass], ['Robos', (s) => s.steal], ['Paradas', (s) => s.save]],
    turbo: [['Goles', (s) => s.goal], ['Tiros', (s) => s.shot], ['Paradas', (s) => s.save], ['Toques', (s) => s.touch]],
    volley: [['Puntos', (s) => s.point], ['Remates', (s) => s.spike], ['Saques directos', (s) => s.ace], ['Bloqueos', (s) => s.wall], ['Recepciones', (s) => s.dig]],
  };
  const SHORT = { Puntos: 'PTS', Triples: '3P', Mates: 'MAT', Tapones: 'TAP', Robos: 'ROB', Rebotes: 'REB', '% de tiro': '%', Goles: 'GOL', Tiros: 'TIR', Pases: 'PAS', Paradas: 'PAR', Toques: 'TOQ', Remates: 'REM', 'Saques directos': 'SAQ', Bloqueos: 'BLO', Recepciones: 'REC' };
  const sideOfInfo = (info, i) => (info[i].side == null ? (info.length === 4 ? i >> 1 : i) : info[i].side);
  function teamStats(info, stats, side) { const sum = {}; stats.forEach((s, i) => { if (sideOfInfo(info, i) === side) for (const k in s) sum[k] = (sum[k] || 0) + s[k]; }); return sum; }
  function statsHTML(o) {
    const rows = STAT_ROWS[o.sport], n = o.info.map((p) => esc(cleanName(p.name)));
    const value = (s) => (o.sport === 'volley' ? s.point * 4 + s.ace * 2 + s.wall * 2 + s.dig * 0.5 : o.sport === 'turbo' ? s.goal * 5 + s.save * 2 + s.shot * 0.5 + s.touch * 0.1 : o.sport === 'football' ? s.goal * 5 + s.steal + s.pass * 0.5 + s.save : s.pts + (s.block + s.steal) * 2 + s.reb + s.dunk);
    const mvp = o.stats.reduce((b, s, i) => (value(s) > value(o.stats[b]) ? i : b), 0); if (value(o.stats[mvp])) o.mvp = mvp;
    // En los partidos por equipos solo salen los seis mejores y tú.
    const all = o.stats.map((s, i) => [s, i]), shown = all.length <= 8 ? all : all.slice().sort((a, b) => value(b[0]) - value(a[0])).filter(([, i], at) => at < 6 || i === o.you);
    let h = '<div class="end-stats">' + (value(o.stats[mvp]) ? '<p class="mvp">⭐ Mejor jugador: <b>' + n[mvp] + '</b></p>' : '');
    if (o.info.length === 2) h += rows.map(([label, f]) => { const a = f(o.stats[0]), b = f(o.stats[1]), max = Math.max(1, a, b); return '<div class="st-row"><b class="' + (a > b ? 'hi' : '') + '">' + a + '</b><i class="l"><u style="width:' + a / max * 100 + '%"></u></i><span>' + label + '</span><i class="r"><u style="width:' + b / max * 100 + '%"></u></i><b class="' + (b > a ? 'hi' : '') + '">' + b + '</b></div>'; }).join('');
    else h += '<table class="tbl"><tr><th></th>' + rows.map(([label]) => '<th>' + (SHORT[label] || label) + '</th>').join('') + '</tr>' + shown.map(([s, i]) => '<tr class="' + (i === o.you ? 'me' : '') + '"><td>' + n[i] + '</td>' + rows.map(([, f]) => '<td>' + f(s) + '</td>').join('') + '</tr>').join('') + '</table>';
    return h + '</div>';
  }
  function historyHTML(info, h) {
    if (!h) return '';
    const lead = h.a === h.b ? 'Empatados' : esc(cleanName(info[h.a > h.b ? 0 : 1].name)) + ' va por delante';
    return '🤝 Historial: <b>' + esc(cleanName(info[0].name)) + ' ' + h.a + ' – ' + h.b + ' ' + esc(cleanName(info[1].name)) + '</b> · ' + lead;
  }
  function onHistory(m) {
    if (!app.match || m.mid !== app.match.mid) return;
    app.h2h = { a: m.a, b: m.b };
    const el = $('#endH2h'); if (m.end && el) el.innerHTML = historyHTML(app.match.players, app.h2h);
  }
  // Tarjeta de resultado: resultado, estadísticas y botones, con las repeticiones de fondo.
  function showEnd(o) {
    Object.assign(o, { names: [0, 1].map((k) => esc(teamName(o.info, k).replace(/ \(CPU\)/g, ''))), sideOf: (i) => sideOfInfo(o.info, i), clean: cleanName, rows: STAT_ROWS[o.sport], mvp: -1 });
    app.endInfo = o; $('#emoteWheel').classList.add('hidden'); R.onSubtitle('');
    const title = o.title || (o.win ? '¡VICTORIA!' : 'DERROTA'), mode = Sim.MODES[o.mode];
    showPanel('<div class="panel end-card ' + (o.win ? 'is-win' : 'is-lose') + '">' +
      '<div class="end-banner"><span class="end-kicker">' + (o.kicker ? esc(o.kicker) : mode ? mode.icon + ' ' + mode.name.toUpperCase() : Sports.LIST[o.sport].name.toUpperCase()) + (o.kicker ? '' : ' · FINAL') + '</span><h2>' + title + '</h2></div>' +
      '<div class="end-score"><div class="end-team' + (o.you >= 0 && sideOfInfo(o.info, o.you) === 0 ? ' me' : '') + '"><span>' + esc(teamName(o.info, 0).replace(/ \(CPU\)/g, '')) + '</span><b>' + o.sc[0] + '</b></div><div class="end-vs">' + Icons.svg({ football: 'soccer', volley: 'volley', turbo: 'buggy' }[o.sport] || 'ball') + '</div><div class="end-team' + (o.you >= 0 && sideOfInfo(o.info, o.you) === 1 ? ' me' : '') + '"><span>' + esc(teamName(o.info, 1).replace(/ \(CPU\)/g, '')) + '</span><b>' + o.sc[1] + '</b></div></div>' +
      (o.note ? '<p class="end-note">' + o.note + '</p>' : '') + (o.quote ? '<blockquote class="end-quote">«' + o.quote[1] + '» <small>— ' + esc(o.quote[0]) + '</small></blockquote>' : '') +
      (o.reward ? '<div class="end-reward">' + Icons.svg('coin') + '<b>+' + o.reward + '</b> monedas' + (app.lastXp ? ' · <b>+' + app.lastXp + '</b> XP' : '') + '</div>' : '') + (o.reward && o.win && app.progress.streak > 1 ? '<p class="end-streak">🔥 <b>' + app.progress.streak + '</b> victorias seguidas</p>' : '') + (o.extra || '') +
      '<p id="endH2h" class="end-h2h">' + historyHTML(o.info, o.h2h) + '</p>' + (o.stats && o.stats.length ? statsHTML(o) : '') + (app.party ? '' : Ending.graph(o)) +
      '<p id="rmInfo" class="end-note"></p><div class="end-actions">' + o.actions + (o.stats && o.stats.length ? '<button class="btn ghost" data-act="share-card">📸 Compartir</button>' : '') + '</div>' + (app.mode === 'online' && o.you >= 0 ? Social.flags(o.info, o.you) : '') + '</div>');
    app.replay = Replay.player(Replay.finish(app.rec));
    if (app.replay) { R.resetFx(); $('#overlay').classList.add('replaying'); }
    Ending.play(o); Detail.card($('.end-card'));
  }
  async function shareCard(el) {
    const o = app.endInfo; if (!o) return;
    el.disabled = true;
    const a = teamStats(o.info, o.stats, 0), b = teamStats(o.info, o.stats, 1), rows = STAT_ROWS[o.sport].slice(o.sport === 'turbo' ? 0 : 1, 5).map(([label, f]) => [label, f(a) || 0, f(b) || 0]);
    const mode = Sim.MODES[o.mode];
    try {
      const msg = await Card.share({ win: o.win, title: o.title || (o.win ? '¡VICTORIA!' : 'DERROTA'), sc: o.sc, players: o.info, names: [cleanName(teamName(o.info, 0)), cleanName(teamName(o.info, 1))], sport: o.sport, stats: rows,
        tag: (mode ? mode.name : Sports.LIST[o.sport].name) + (o.sport === 'football' || o.sport === 'turbo' ? '' : ' · ' + (o.sport === 'volley' ? VolleyMaps.NAMES : Sim.VENUES)[o.venue || 'arena']) });
      if (msg) toast(msg);
    } catch (e) { console.error(e); toast('No se pudo crear la imagen.'); }
    el.disabled = false;
  }
  function drawReplay(dt, t) {
    const f = Replay.play(app.replay, dt), online = app.mode === 'online', info = Access.info(online ? app.match.players : app.local.info, online ? app.you : 0), sport = online ? app.sport : app.local.sport;
    R.quiet = 2;
    if (f.cut) { R.resetFx(); R.fx.flash = 1; R.fx.flashCol = '#fff'; }
    const fc = fxCtx(); for (const e of f.ev) playEvent(e, sport, fc);
    R.fx.stop = 0;
    const v = { s: f.s, info, you: -1, sport, venue: online ? app.match.venue : app.local.venue, replay: { p: f.p, side: innerWidth > innerHeight }, t };
    (sport === 'basketball' ? R : ENGINES[sport]).drawScene(ctx, v, dt * 0.45);
  }

  function onMatchEnd(m) {
    if (!app.back) backNote(false);
    if (app.mode !== 'online' || !app.match || m.mid !== app.match.mid) return;
    app.ended = true;
    const spec = app.you < 0, p = m.players, win = !spec && m.winner === (p[app.you] ? p[app.you].side : app.you);
    if (!spec) R.sfx(win ? 'win' : 'lose');
    const reward = spec ? 0 : rewardMatch(win, 'online:' + m.mid);
    showEnd({
      win: win || spec, title: spec ? 'GANA ' + esc(cleanName(teamName(p, m.winner))) : '', sc: m.sc, info: p, stats: m.stats, sport: ballSport(m.sport), mode: m.mode, venue: app.match.venue, reward, you: app.you, h2h: app.h2h,
      note: m.forfeit ? 'Partido decidido por abandono.' : app.match.squad && !spec ? (win ? 'Todo tu equipo pasa a la siguiente ronda.' : 'Tu equipo queda eliminado. Puedes ver cómo sigue el torneo.') : '',
      actions: m.kind !== 'quick' || spec ? '<button class="btn primary" data-act="back-party">Volver al grupo</button>'
        : p.length === 2 ? '<button id="rmBtn" class="btn primary" data-act="rematch">Revancha</button><button class="btn" data-act="leave-match">Salir</button>' : '<button class="btn primary" data-act="leave-match">Salir al menú</button>',
    });
  }

  // ------------------------------------------------------------ durante el partido
  function beginMatch(count, what) {
    if (what) send(Object.assign({ t: 'played' }, what));
    app.flow = [[0, 0, 0]]; app.flowT = 0; app.tally = Sim.newTally(count); app.rec = Replay.recorder(); app.replay = null; app.endInfo = null; app.h2h = null;
    app.skipEnd = false; app.skipText = ''; app.introSeen = false; app.beatT = 0; app.hintT = 0; app.emoteAt = 0;
    Game.onLeave.forEach((f) => f()); app.tracker = null; R.quiet = 0; $('#gameControls').classList.add('faded'); $('#emoteWheel').classList.add('hidden');
  }
  function playEvent(e, sport, fc) {
    if (sport === 'volley') { volleyEvent(e); return; }
    if (sport === 'turbo') { TurboArt.onEvent(e); return; }
    if (sport !== 'football') { R.onEvent(e, fc); return; }
    if (e.e === 'score') { R.sfx('goal_horn'); if (e.bike) { R.fx.shake = Math.max(R.fx.shake, 12); R.say('Bicycle kick! Unbelievable!', { prio: 3 }); } } else if (e.e === 'tackle' || e.e === 'steal') R.sfx('tackle'); else if (e.e === 'shot') { R.sfx('kick', e.special ? 1.2 : 0.8); } else if (e.e === 'pass') R.sfx('kick', 0.35); else if (e.e === 'goal_save') { R.sfx('smack'); } else if (e.e === 'pens') { R.sfx('whistle'); R.say('Penalty shootout!', { prio: 3 }); } else if (e.e === 'pen') { R.sfx({ goal: 'goal_horn', save: 'smack', out: 'whistle' }[e.r]); }
    else if (e.e === 'skill') { R.sfx(e.cine ? 'super_charge' : 'super_release', { release: 1.7 }); if (e.cine) R.say(R.powerPhrase(e.kind), { prio: 3, pitch: 1.12 }); }
  }
  // Arena que salta y sonido de cada golpe del voleibol.
  function sand(x, n, power) { for (let i = 0; i < n; i++) R.fx.particles.push({ x, y: Sim.FLOOR, px: x, py: Sim.FLOOR, vx: (Math.random() - 0.5) * 260 * power, vy: -(60 + Math.random() * 190) * power, age: 0, life: 0.35 + Math.random() * 0.3, size: 2 + Math.random() * 3, color: i % 2 ? '#f7dca0' : '#d9ab62', spin: 0, rotation: 0, shape: 'dot' }); }
  // Récord del entrenamiento de voleibol contra la pared (se guarda en este aparato).
  const WALL_KEY = 'hoopstars.pared', wallBest = () => { try { return Math.min(99999, parseInt(localStorage.getItem(WALL_KEY), 10) || 0); } catch (e) { return 0; } };
  function volleyEvent(e) {
    if (e.e === 'wallhit') { R.sfx('smack', e.kind === 'super' ? 1.3 : 0.7); if (e.kind !== 'wall') R.sfx('score'); if (e.kind === 'super') R.fx.shake = Math.max(R.fx.shake, 14); if (e.n >= e.best && e.best > wallBest()) { try { localStorage.setItem(WALL_KEY, e.best); } catch (err) { /* sin sitio: no se guarda */ } } return; }
    if (e.e === 'wallend') { R.sfx(e.rec ? 'win' : 'whistle'); return; }
    if (e.e === 'spike') { R.sfx('smack', e.special ? 1.3 : 1); R.fx.shake = Math.max(R.fx.shake, e.special ? 14 : 4); } else if (e.e === 'serve') R.sfx('kick', 0.6); else if (e.e === 'vblock') { R.sfx('slam', 0.6); R.fx.shake = Math.max(R.fx.shake, 6); }
    else if (e.e === 'bump' || e.e === 'vset' || e.e === 'over') R.sfx('kick', e.hard ? 0.6 : 0.35); else if (e.e === 'dive') R.sfx('whoosh', 0.6);
    else if (e.e === 'land') { sand(e.x, e.hard ? 22 : 9, e.hard ? 1.2 : 0.7); R.sfx('dribble', e.hard ? 1 : 0.6); }
    else if (e.e === 'score') { R.sfx('whistle'); R.sfx('score'); if (e.special) R.fx.shake = 16; }
    else if (e.e === 'charge') R.sfx('zap', 0.6); else if (e.e === 'skill') { R.sfx('super_charge', { release: 1.1 }); R.say('Super spike!', { prio: 3, pitch: 1.12 }); }
  }
  // Latidos en los últimos 10 segundos: el doble de rápido en los 5 finales.
  function heartbeat(s, dt) {
    const left = s.tm !== undefined ? s.tm : s.t, on = Number.isFinite(left) && !s.tr && !s.ot && !s.overtime && left > 0 && left <= 10 && (s.ph === 'play' || s.ph === 'live') && !app.paused;
    if (!on || Detail.live) { app.beatT = 0; return; }
    app.beatT -= dt;
    if (app.beatT <= 0) { app.beatT = left <= 5 ? 0.5 : 1; R.sfx('heart'); }
  }
  function controlsHint(s, dt) {
    if (s.ph === 'countdown' || app.hintT < 0) return;
    if (!app.hintT) $('#gameControls').classList.remove('faded');
    app.hintT += dt; if (app.hintT > 8 && activeSport() !== 'volley' && activeSport() !== 'turbo' && !duo()) { app.hintT = -1; $('#gameControls').classList.add('faded'); }
  }
  // --------------------------------------------------------------- partida local
  function randOpp(avoidTeam) {
    const names = ['Max', 'Luna', 'Rayo', 'Kira', 'Dani', 'Zeta', 'Toni', 'Nova', 'Biel', 'Ari', 'Leo', 'Mia', 'Hugo', 'Sol'];
    let team; do { team = Math.floor(Math.random() * TEAMS.length); } while (team === avoidTeam);
    return { name: names[(randOpp.n = ((randOpp.n || 0) + 1 + Math.floor(Math.random() * 3)) % names.length)] + ' (CPU)', char: Math.floor(Math.random() * Sim.BASE_CHARS), team, customization: cpuLook() };
  }
  // Los rivales de la CPU llevan cosas de la tienda: así se ven puestas antes de comprarlas.
  function cpuLook() {
    const c = {}, any = (cat) => { const l = Shop.items(cat).filter((it) => !it.only && !it.need && it.price < 700); return l[Math.floor(Math.random() * l.length)]; };
    for (const [cat, chance] of [['skin', 1], ['haircolor', 1], ['hair', 1], ['uniforms', 0.6], ['shorts', 0.4], ['shoes', 0.7], ['socks', 0.4], ['faces', 0.4], ['hat', 0.3], ['arm', 0.3], ['back', 0.2], ['title', 0.45]]) {
      if (Math.random() < chance) { const it = any(cat); c[Shop.CATS[cat].slot] = cat === 'skin' ? it.value : cat === 'haircolor' ? it.accent : it.id; }
    }
    return Sim.normalizeCustomization(c);
  }

  // Deporte elegido en el selector de "Jugar" (si es mixto o no existe, el último deporte usado).
  function pickedSport() {
    const el = $('#localSport');
    const v = el && el.value;
    return SPORTS.includes(v) ? v : app.sport;
  }
  document.addEventListener('change', (e) => {
    if (!e.target || e.target.id !== 'localSport') return;
    if (SPORTS.includes(e.target.value)) { app.sport = e.target.value; saveProfile(); renderMenu(); }
  });
  function startLocal(o) {
    hidePanel();
    if (o.sport === 'mix' && !o.mode) o = Object.assign({}, o, { sport: Sports.any(localMix()) }); // partido suelto: uno de los elegidos
    const dayRace = Sim.MODES[o.mode] && Sim.MODES[o.mode].sport === 'race'; if (dayRace || (o.sport === 'race' && !o.mode)) return Race.local(o);
    const mode = Sim.resolveMode(o.mode), wanted = mode ? Sim.MODES[mode].sport || 'basketball' : o.sport || app.sport;
    if (app.screen === 'race') Race.stop();
    const sport = ballSport(wanted), venue = sport === 'football' || sport === 'turbo' ? 'arena' : Sim.resolveVenue(o.venue);
    const engine = ENGINES[sport];
    const size = o.size === 2 || (o.players && o.players.length === 4) ? 2 : 1;
    let info = o.players ? o.players.map((player) => Object.assign({}, player)) : [myInfo(), o.opp || randOpp(app.team)];
    if (size === 2 && !o.players) {
      const teammate = Object.assign({}, randOpp(app.team), { team: app.team });
      let opponentTeam = Math.floor(Math.random() * TEAMS.length);
      if (opponentTeam === app.team) opponentTeam = (opponentTeam + 1) % TEAMS.length;
      const opponents = [randOpp(opponentTeam), randOpp(opponentTeam)].map((player) => Object.assign({}, player, { team: opponentTeam }));
      info = [myInfo(), teammate, ...opponents];
    }
    if (info.length === 2 && info[1].team === info[0].team && !info[1].boss) info[1] = Object.assign({}, info[1], { team: (info[1].team + 1) % TEAMS.length });
    if (info.length === 4) {
      info[0] = Object.assign({}, info[0], { side: 0 }); info[1] = Object.assign({}, info[1], { side: 0 });
      info[2] = Object.assign({}, info[2], { side: 1 }); info[3] = Object.assign({}, info[3], { side: 1 });
    }
    if (!info[1].boss) info = Sim.separateTeams(info);
    const intro = o.training || o.world || o.brisk ? 0 : Sim.introSeconds(info.length) + (o.final ? Sim.FINAL_SECONDS : 0), countdown = o.countdown || (o.training ? 3 : intro + (sport !== 'basketball' ? 3 : 0));
    const g = engine.createGame({ duration: o.time || 60, training: !!o.training, best: o.training && sport === 'volley' ? wallBest() : 0, mode, rules: o.rules, world: o.world ? World.create(o.world) : null, noCine: !!o.world, players: info, countdown, intro: !o.training && !o.world && !o.brisk, introSeconds: intro });
    if (o.setup) o.setup(g);
    if (o.boost && sport === 'basketball') g.players[1].stats = Object.fromEntries(Object.entries(g.players[1].stats).map(([k, v]) => [k, typeof v === 'number' ? v * o.boost : v]));
    if (o.kind === 'career') g.players[0].stats = Object.assign({}, g.players[0].stats, Career.skillStats(app.progress.career, g.players[0].stats));
    const ai = info.map((player, index) => index === 0 || o.noAi || (o.duo && index === 1) ? null : engine.newAI(o.training ? 0 : o.levels ? o.levels[index] : (o.diff || 2), o.style));
    beginMatch(info.length, { k: o.training ? 'training' : o.duo ? 'duo' : o.kind === 'quick' ? 'cpu' : o.kind, g: sport, x: mode });
    Courts.floorText = o.floor || '';
    app.local = { g, ai, duo: o.duo || '', engine, sport, mode, venue, acc: 0, info, kind: o.kind, diff: o.diff, training: !!o.training, endShown: false, opts: Object.assign({}, o, { size, sport }), matchKey: 'local:' + Date.now() };
    if (sport === 'basketball' && !mode && !o.training && info.length === 2 && !o.rules && !o.duo) app.tracker = League.tracker(0);
    app.matchStats = Pass.emptyStats(); app.mode = 'local'; app.match = null; app.you = 0; app.paused = false; app.ended = false; app.lastCd = null;
    if (o.duo) Duo.start(app.local);
    showScreen('game'); updateGameControls(); updateTouch();
    R.resetFx(); resetInputs();
    startLoop();
  }

  function stepLocal(dt) {
    const L = app.local;
    if (!L || app.paused || L.endShown) return;
    if (R.fx.stop > 0) return; // congelado por un golpe: el tiempo tampoco se acumula
    L.acc = Math.min(0.1, L.acc + dt);
    const fc = fxCtx();
    while (L.acc > 1e-6 && !(R.fx.stop > 0)) { // se va siempre un paso por delante y se dibuja el punto intermedio
      L.was = Smooth.mark(L.g);
      for (let i = 1; i < L.ai.length; i++) if (L.ai[i]) L.engine.aiStep(L.g, i, L.ai[i], DT);
      L.engine.step(L.g, DT);
      if (app.tracker) { const b = L.g.ball.held; app.tracker.frame({ sl: L.g.players[0].stealT > 0 }, b > 0, DT); }
      L.acc -= DT;
      const ev = L.g.ev; L.g.ev = [];
      for (const e of ev) {
        if (app.tracker) app.tracker.event(e, L.g.players[0].x, 0, (p) => p === 0);
        if (L.duo !== 'vs') recordShopEvent(e); playEvent(e, L.sport, fc); Sim.tally(app.tally, e, L.info);
        if (e.e === 'score' && !L.training && L.duo !== 'vs') aiReact(e.scorer);
      }
      if (L.opts.onStep) L.opts.onStep(L, DT, ev);
      if (L.g.phase !== 'countdown') { let now; const snap = () => now || (now = L.engine.snapshot(L.g)); if (!L.training) Replay.record(app.rec, DT, ev, snap); ClipsUI.tap(DT, ev, snap); }
    }
    if (L.g.phase === 'over' && (app.skipEnd || L.g.overT > (L.g.cine ? L.g.cine.d + 0.8 : 1.8))) { L.endShown = true; onLocalEnd(); }
  }

  function onLocalEnd() {
    const L = app.local, g = L.g, vs = L.duo === 'vs', win = vs || g.winner === 0;
    R.sfx(win ? 'win' : 'lose');
    const reward = L.training || vs ? 0 : rewardMatch(win, 'local:' + (L.matchKey || L.g.t));
    const o = { win, sc: g.scores.slice(), info: L.info, stats: app.tally.p, sport: L.sport, mode: L.mode, venue: L.venue, reward, you: 0,
      actions: '<button class="btn primary" data-act="local-rematch">Revancha</button><button class="btn" data-act="exit-local">Salir al menú</button>' };
    if (vs) { o.title = '¡GANA ' + esc(L.info[g.winner].name).toUpperCase() + '!'; o.you = -1; o.note = 'Los partidos entre vosotros dos son por diversión: no dan monedas.'; o.actions += '<button class="btn" data-act="duo-open">Cambiar de juego</button>'; }
    if (L.kind === 'tourney') { app.ltResult = { win, sc: g.scores.slice() }; o.actions = '<button class="btn primary" data-act="lt-continue">Ver el cuadro →</button>'; }
    if (L.opts.onEnd) L.opts.onEnd(o, L);
    showEnd(o);
  }

  // ------------------------------------------------------- torneo local (vs CPU)
  const pairUp = (list) => { const r = []; for (let i = 0; i < list.length; i += 2) r.push({ a: list[i], b: list[i + 1] == null ? null : list[i + 1], w: null, sc: null }); return r; };
  function ltStart() {
    const sportControl = $('#localSport') || $('#ltSport');
    const diffControl = $('#localDiff') || $('#diffSel');
    const sizeControl = $('#localSize') || $('#cpuMode');
    const sport = sportControl && [...SPORTS, 'mix', 'crazy'].includes(sportControl.value) ? sportControl.value : 'basketball';
    const diff = +(diffControl ? diffControl.value : 2);
    const mix = sport === 'mix' ? localMix() : null, racing = sport === 'race' || !!mix, size = !racing && +(sizeControl ? sizeControl.value : 1) === 2 ? 2 : 1, many = racing ? +$('#localPlayers').value || 8 : 8;
    const pool = ['Max', 'Luna', 'Rayo', 'Kira', 'Dani', 'Zeta', 'Toni', 'Nova', 'Biel', 'Ari', 'Leo', 'Mia', 'Iker', 'Vera', 'Hugo', 'Alma', 'Bruno', 'Cloe', 'Teo', 'Noa', 'Gael', 'Lola', 'Izan', 'Emma', 'Pol', 'Sira', 'Marc', 'Jana', 'Enzo', 'Abril', 'Nico', 'Carla'];
    pool.sort(() => Math.random() - 0.5);
    const entrants = [];
    if (size === 2) {
      const teammate = Object.assign({}, randOpp(app.team), { team: app.team });
      entrants.push({ name: app.name + ' + ' + teammate.name, players: [myInfo(), teammate] });
      for (let i = 0; i < 6; i += 2) {
        const team = (app.team + 1 + i / 2) % TEAMS.length;
        const roster = [0, 1].map((j) => ({ name: pool[i + j] + ' (CPU)', char: Math.floor(Math.random() * Sim.BASE_CHARS), team }));
        entrants.push({ name: roster.map((player) => player.name).join(' + '), players: roster });
      }
    } else {
      entrants.push({ name: app.name, players: [myInfo()] });
      for (let i = 0; i < many - 1; i++) {
        const player = { name: pool[i] + ' (CPU)', char: Math.floor(Math.random() * Sim.BASE_CHARS), team: (app.team + 1 + i) % TEAMS.length };
        entrants.push({ name: player.name, players: [player] });
      }
    }
    const order = [0, ...entrants.slice(1).map((_, i) => i + 1).sort(() => Math.random() - 0.5)];
    const names = {}; entrants.forEach((entry, i) => { names[i] = entry.name; });
    const plan = racing ? Cars.plan(many, mix || sport, $('#localCut').value) : null, totalRounds = plan ? plan.length : Math.ceil(Math.log2(Math.max(2, entrants.length)));
    const roundSports = [plan ? plan[0].s : sport];
    app.lt = { entrants, diff, size, sport, mix, plan, mode: sport === 'crazy' ? $('#localCrazy').value : '', venue: $('#localVenue').value, totalRounds, tr: { fmt: 'elim', sport, mix, totalRounds, roundSports, plan, status: 'running', round: 0, champion: null, names, rounds: [plan ? ltRound(plan[0], order) : pairUp(order)], nextIn: 0 } };
    ltShow();
  }
  const ltRound = (step, list) => (step.s === 'race' ? [{ race: 1, ids: list, q: step.q, a: null, b: null, w: null, sc: null, order: null }] : pairUp(list));
  const ltSport = (i) => { const lt = app.lt; return lt.plan ? lt.plan[i].s : lt.sport; };
  function ltMySlot() { const tr = app.lt.tr; return tr.rounds[tr.round].find((s) => (s.race ? s.ids.includes(0) : s.a === 0 || s.b === 0)); }
  function ltShow(msg) {
    const lt = app.lt, tr = lt.tr;
    const alive = tr.status === 'running';
    let h = '<div class="panel tournament-panel" style="min-width:min(760px,94vw)"><h2>' + (lt.sport === 'crazy' ? 'Torneo loco 🤪' : lt.sport === 'mix' ? 'Torneo mixto 🔀' : 'Torneo de ' + Sports.LIST[lt.sport].low + ' ' + Sports.LIST[lt.sport].icon) + '</h2>' +
      (tr.status === 'done' ? tournamentPodiumHTML(tr) : '') +
      (msg ? '<p>' + msg + '</p>' : '') + bracketHTML(tr);
    if (alive) h += '<button class="btn primary" data-act="lt-play">' + (ltSport(tr.round) === 'race' ? '¡A correr!' : 'Jugar mi partido') + '</button><button class="btn" data-act="lt-exit">Abandonar torneo</button>';
    else h += '<button class="btn primary" data-act="lt-exit">Volver al menú</button>';
    h += '</div>';
    if (app.screen === 'race') Race.stop(); if (app.screen !== 'menu') showScreen('menu');
    showPanel(h);
  }
  // Los tres primeros de un torneo acabado: [campeón, segundo, tercero]. El tercero puede ser una lista (semifinal por equipos).
  function tourneyTop(tr) {
    let runnerUp = null, third = null;
    if (tr.fmt === 'liga' && tr.table && tr.table.length) {
      const ranking = tr.table;
      runnerUp = ranking.find((row) => row.id !== tr.champion)?.id ?? null;
      third = ranking.find((row) => row.id !== tr.champion && row.id !== runnerUp)?.id ?? null;
    } else {
      const finalRound = tr.rounds[tr.rounds.length - 1] || [];
      const final = finalRound.find((slot) => slot.a === tr.champion || slot.b === tr.champion);
      if (final) runnerUp = final.a === tr.champion ? final.b : final.a;
      if (finalRound[0] && finalRound[0].race) { runnerUp = finalRound[0].order[1] ?? null; third = finalRound[0].order[2] ?? null; }
      const semi = tr.rounds.length > 1 ? tr.rounds[tr.rounds.length - 2] : [];
      const thirdCandidates = semi.filter((slot) => slot.w != null && slot.a != null && slot.b != null)
        .map((slot) => {
          const loser = slot.w === slot.a ? slot.b : slot.a;
          const loserScore = slot.sc ? slot.sc[slot.a === loser ? 0 : 1] : 0;
          const winnerScore = slot.sc ? slot.sc[slot.w === slot.a ? 0 : 1] : 0;
          return { id: loser, score: loserScore, margin: winnerScore - loserScore };
        }).sort((a, b) => a.margin - b.margin || b.score - a.score);
      const before = semi[0] && semi[0].race && !(finalRound[0] && finalRound[0].race) ? semi[0].order.find((id) => id !== tr.champion && id !== runnerUp) ?? null : null; // final de duelo tras una carrera: tercero, el mejor de los que no pasaron
      const squad = semi[0] && semi[0].team && semi[0].won != null ? (semi[0].won ? semi[0].ga : semi[0].gb) : null; // semifinal por equipos: el tercer puesto es de los que perdieron
      if (squad) third = squad;
      if (third == null) third = before != null ? before : thirdCandidates.length ? thirdCandidates[0].id : null;
    }
    return [tr.champion, runnerUp, third];
  }
  function tournamentPodiumHTML(tr) {
    if (!tr || tr.status !== 'done' || tr.champion == null) return '';
    const [, runnerUp, third] = tourneyTop(tr);
    const playerLabel = (id) => id == null ? '—' : Array.isArray(id) ? id.slice(0, 2).map(playerLabel).join(', ') : esc(tr.names[id] || 'Jugador');
    const card = (id, place, medal, height, delay) =>
      '<div class="podium-place place-' + place + '" style="--podium-height:' + height + 'px;--podium-delay:' + delay + 's">' +
        '<div class="podium-person"><span class="podium-medal">' + medal + '</span><b>' + playerLabel(id) + '</b></div>' +
        '<div class="podium-step"><strong>' + place + '</strong><small>' + (place === 1 ? 'CAMPEÓN' : place === 2 ? 'SUBCAMPEÓN' : 'TERCER PUESTO') + '</small></div></div>';
    return '<section class="tourney-podium"><h3>🏆 CLASIFICACIÓN FINAL</h3><div class="podium-stage">' +
      card(runnerUp, 2, '🥈', 104, 0.85) +
      card(tr.champion, 1, '🥇', 148, 1.7) +
      card(third, 3, '🥉', 78, 0.05) +
      '</div></section>';
  }
  function ltSim(slot, roundSport) {
    if (slot.race) { slot.order = slot.ids.slice().sort(() => Math.random() - 0.5); slot.w = slot.order[0]; return; }
    if (slot.b == null) { slot.w = slot.a; return; }
    const aw = Math.random() < 0.5;
    const goals = roundSport === 'football' || roundSport === 'turbo', hi = goals ? 1 + Math.floor(Math.random() * 5) : roundSport === 'volley' ? 4 + Math.floor(Math.random() * 4) : 18 + Math.floor(Math.random() * 14);
    const lo = goals || roundSport === 'volley' ? Math.floor(Math.random() * Math.max(1, hi)) : Math.max(4, hi - 2 - Math.floor(Math.random() * 12));
    slot.w = aw ? slot.a : slot.b; slot.sc = aw ? [hi, lo] : [lo, hi];
  }
  function ltAdvance() {
    const lt = app.lt, tr = lt.tr, r = tr.rounds[tr.round];
    const roundSport = ltSport(tr.round);
    tr.roundSports[tr.round] = roundSport;
    r.forEach((s) => { if (s.w == null) ltSim(s, roundSport); });
    const winners = r.flatMap((s) => (s.race ? s.order.slice(0, s.q) : [s.w]));
    if (winners.length === 1 || (lt.plan && tr.round >= lt.plan.length - 1)) { tr.champion = winners[0]; tr.status = 'done'; } else {
      tr.rounds.push(lt.plan ? ltRound(lt.plan[tr.round + 1], winners) : pairUp(winners)); tr.round++;
      tr.roundSports[tr.round] = ltSport(tr.round);
    }
  }
  function ltAfterMatch(win, sc) {
    const lt = app.lt, tr = lt.tr, slot = ltMySlot();
    slot.w = win ? 0 : (slot.a === 0 ? slot.b : slot.a);
    slot.sc = slot.a === 0 ? sc : [sc[1], sc[0]];
    ltSettle(win);
  }
  // Tras una ronda de carreras: `order` son los participantes en el orden de llegada.
  function ltAfterRace(order) { const slot = ltMySlot(); slot.order = order; slot.w = order[0]; ltSettle(order.indexOf(0) < slot.q, 'Has quedado ' + (order.indexOf(0) + 1) + '.º'); }
  function ltSettle(win, place) {
    const lt = app.lt, tr = lt.tr; ltAdvance();
    let msg;
    if (!win) {
      while (tr.status !== 'done') ltAdvance();
      msg = '<b>' + (place ? place + (tr.rounds.length > 1 || lt.plan.length > 1 ? ' y no te clasificas.' : '.') : 'Has sido eliminado.') + '</b>';
    } else if (tr.champion === 0) msg = '🏆 <b>¡Eres el campeón del torneo!</b>';
    else msg = tr.status === 'done' ? '<b>¡Torneo terminado! Aquí tienes el podio final.</b>' : '<b>' + (place ? place + '. ' : '') + '¡Pasas de ronda!</b>';
    app.mode = null; app.local = null;
    if (tr.status !== 'done') return ltShow(msg);
    const ids = tourneyTop(tr).filter((id) => id != null);
    ltShow(msg); Podium.play({ top: ids.map((id) => lt.entrants[id].players), names: ids.map((id) => cleanName(lt.entrants[id].name)) });
  }
  function ltPlay() {
    const lt = app.lt, slot = ltMySlot();
    if (slot.race) return Race.local({ kind: 'tourney', ids: slot.ids, names: lt.tr.names, entrants: lt.entrants, diff: lt.diff, pass: slot.q, ko: !!lt.plan[lt.tr.round].ko, final: lt.tr.round >= lt.plan.length - 1, map: $('#localMap').value, laps: +$('#localLaps').value, sky: 'random' });
    if (slot.b == null) { slot.w = 0; return ltSettle(true); }
    const oppId = slot.a === 0 ? slot.b : slot.a;
    const players = [
      ...lt.entrants[0].players.map((player) => Object.assign({}, player, { side: 0 })),
      ...lt.entrants[oppId].players.map((player) => Object.assign({}, player, { side: 1 })),
    ];
    const sport = ltSport(lt.tr.round);
    startLocal({ kind: 'tourney', size: lt.size, diff: lt.diff, players, sport, mode: lt.mode, venue: lt.venue, final: lt.tr.rounds[lt.tr.round].length === 1, label: lt.tr.rounds[lt.tr.round].length === 1 ? 'Final' : '' });
  }

  // ----------------------------------------------------------------- bracket
  const nameOf = (tr, id) => (id == null ? '—' : esc(tr.names[id] != null ? tr.names[id] : 'J' + id));
  function slotHTML(tr, s) {
    if (s.race) { const list = s.order || s.ids, cut = s.order ? s.q : 0; return '<div class="bm br' + (s.live ? ' live' : '') + (list.length > 16 ? ' wide' : '') + '">' + list.map((id, i) => '<div class="' + (s.order ? (i < cut ? 'win' : 'lose') : '') + '"><span>' + (s.order ? '<i>' + (i + 1) + '.º</i> ' : '') + nameOf(tr, id) + '</span></div>').join('') + '</div>'; }
    if (s.team) return '<div class="bm sq' + (s.live ? ' live' : '') + '">' + [s.ga, s.gb].map((g, i) => '<div class="' + (s.won == null ? '' : s.won === i ? 'win' : 'lose') + '"><span>' + g.map((id) => nameOf(tr, id)).join(', ') + '</span><b>' + (s.sc ? s.sc[i] : '') + '</b></div>').join('') + '</div>';
    const rowA = '<div class="' + (s.w != null ? (s.w === s.a ? 'win' : 'lose') : '') + '"><span>' + nameOf(tr, s.a) + '</span><b>' + (s.sc ? s.sc[0] : '') + '</b></div>';
    const rowB = s.b == null ? '<div class="tbd"><span>pasa directo</span></div>'
      : '<div class="' + (s.w != null ? (s.w === s.b ? 'win' : 'lose') : '') + '"><span>' + nameOf(tr, s.b) + '</span><b>' + (s.sc ? s.sc[1] : '') + '</b></div>';
    return '<div class="bm' + (s.live ? ' live' : '') + '">' + rowA + rowB + '</div>';
  }
  function bracketHTML(tr) {
    let h = tr.sport ? '<p class="tourney-sport">' + (tr.sport === 'crazy' ? '🤪 TORNEO DE MODOS LOCOS' : tr.sport === 'mix' ? '🔀 TORNEO MIXTO' + (tr.mix ? ' · ' + tr.mix.map((s) => Sports.LIST[s].icon).join(' ') : '') : tr.sport === 'court' ? '🏀 TORNEO DE BALONCESTO' : Sports.LIST[Sports.of(tr.sport)].icon + ' TORNEO DE ' + Sports.LIST[Sports.of(tr.sport)].low.toUpperCase()) + '</p>' : '';
    if (tr.champion != null) h += '<div class="champ">🏆 ' + nameOf(tr, tr.champion) + '</div>';
    if (tr.fmt === 'elim') {
      h += '<div class="bracket">';
      tr.rounds.forEach((r, ri) => {
        const title = tr.plan ? (ri === tr.plan.length - 1 ? 'Final' : 'Ronda ' + (ri + 1)) : r[0].team ? 'Ronda ' + (ri + 1) : r.length === 1 ? 'Final' : r.length === 2 ? 'Semifinales' : r.length === 4 ? 'Cuartos' : 'Ronda ' + (ri + 1);
        const roundSport = tr.roundSports && tr.roundSports[ri] || (SPORTS.includes(tr.sport) ? tr.sport : null);
        const under = !roundSport ? '' : ' · ' + sportTag(roundSport) + (r[0].team ? '<small>Pasa el equipo que gane</small>' : r[0].race && ri < tr.plan.length - 1 ? '<small>Pasan ' + r[0].q + ' de ' + r[0].ids.length + '</small>' : '');
        h += '<div class="bcol"><h4>' + title + under + '</h4>' + r.map((s) => slotHTML(tr, s)).join('') + '</div>';
      });
      h += '</div>';
    } else {
      h += '<table class="tbl"><tr><th>#</th><th>Jugador</th><th>PJ</th><th>G</th><th>P</th><th>PF</th><th>PC</th><th>Pts</th></tr>';
      (tr.table || []).forEach((r, i) => { h += '<tr><td>' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td>' + r.pj + '</td><td>' + r.pg + '</td><td>' + r.pp + '</td><td>' + r.pf + '</td><td>' + r.pc + '</td><td><b>' + r.pts + '</b></td></tr>'; });
      h += '</table><div class="rounds-list">';
      tr.rounds.forEach((r, ri) => {
        h += '<div><b>Jornada ' + (ri + 1) + (ri === tr.round && tr.status === 'running' ? ' (en juego)' : '') + ':</b> ' +
          r.map((s) => {
            if (s.b == null) return esc(tr.names[s.a]) + ' (descansa)';
            const sc = s.sc ? ' ' + s.sc[0] + '-' + s.sc[1] + ' ' : ' vs ';
            return (s.w === s.a ? '<b>' + nameOf(tr, s.a) + '</b>' : nameOf(tr, s.a)) + sc + (s.w === s.b ? '<b>' + nameOf(tr, s.b) + '</b>' : nameOf(tr, s.b));
          }).join(' · ') + '</div>';
      });
      h += '</div>';
    }
    if (tr.status === 'running' && tr.nextIn > 0) h += '<p class="hint">Siguiente ronda en ' + tr.nextIn + ' s…</p>';
    if (tr.status === 'cancelled') h += '<p class="hint">Torneo cancelado.</p>';
    return h;
  }

  // ------------------------------------------------------------------- party
  // Casillas de deportes: se marcan y se desmarcan; siempre quedan al menos dos.
  function paintMix(box, list, off) {
    const key = list.slice().sort() + '|' + off; if (box.dataset.key === key) return; box.dataset.key = key;
    box.innerHTML = SPORTS.map((s) => '<button type="button" data-act="mix-sport" data-sport="' + s + '" aria-pressed="' + list.includes(s) + '"' + (off ? ' disabled' : '') + '>' + sportTag(s) + '</button>').join('');
    if (window.Icons && Icons.sweep) Icons.sweep(box);
  }
  function localMix() { let v = null; try { v = Sports.mix(JSON.parse(localStorage.getItem('hoopstars.mix'))); } catch (e) { /* sin guardar */ } return v || SPORTS.slice(); }
  function pickMix(id, group) {
    const list = group ? app.party.settings.mix : localMix(), next = list.includes(id) ? list.filter((s) => s !== id) : [...list, id];
    if (next.length < 2) return toast('Deja marcados al menos dos. Para jugar solo a uno, elígelo arriba.');
    if (group) return send({ t: 'party_set', mix: next });
    try { localStorage.setItem('hoopstars.mix', JSON.stringify(next)); } catch (e) { /* sin guardar */ } paintMix($('#localMix'), next, false);
  }
  const planText = (plan) => (plan[0].ko ? 'Con los que sois ahora: ' + plan[0].n + ' coches y ' + Cars.knock(plan[0].n).length + ' vueltas. En cada vuelta caen los últimos y gana quien aguante hasta el final.' : 'Con los que sois ahora: ' + plan.map((r, i) => (r.s === 'race' ? 'carrera de ' + r.n : Sports.LIST[r.s].low) + (i === plan.length - 1 ? ' (final)' : r.s === 'race' ? ' (pasan ' + r.q + ')' : '')).join(' → ') + '.');
  function renderParty() {
    const p = app.party; if (!p) return;
    const me = p.you, isHost = p.host === me, tr = p.tourney, running = !!(tr && tr.status === 'running');
    if (window.Lobby) Lobby.render();
    const dur = $('#pDur'), fmt = $('#pFmt'), mode = $('#pMode'), sport = $('#pSport');
    if (document.activeElement !== dur) dur.value = String(p.settings.dur);
    if (document.activeElement !== fmt) fmt.value = p.settings.fmt;
    if (document.activeElement !== mode) mode.value = String(p.settings.mode || 1);
    const voted = !!p.settings.vote, SP = voted ? '' : p.settings.sport; // votando valen los ajustes de todos los deportes
    if (document.activeElement !== sport) sport.value = voted ? 'vote' : SP || 'basketball';
    for (const h of $$('#groupBox .set-h')) h.classList.toggle('hidden', !voted);
    const crazy = $('#pCrazy'), venue = $('#pVenue');
    if (document.activeElement !== crazy) crazy.value = p.settings.crazy;
    if (document.activeElement !== venue) venue.value = p.settings.venue;
    $('#pCrazyRow').classList.toggle('hidden', SP !== 'crazy'); $('#pVenueRow').classList.toggle('hidden', ['football', 'turbo', 'court'].includes(SP) || (SP === 'mix' && !p.settings.mix.includes('basketball') && !p.settings.mix.includes('volley'))); venueNames(venue, SP);
    const track = $('#pTrack'), tr0 = p.settings.track; $('#pTrackRow').classList.toggle('hidden', SP !== 'court');
    if (document.activeElement !== track) { const own = Maker.HOUSE.map((c) => [c.id, c.name]); if (tr0 && !own.some((c) => c[0] === tr0.id)) own.unshift([tr0.id, tr0.name]); track.innerHTML = own.map((c) => '<option value="' + esc(c[0]) + '">' + esc(c[1]) + '</option>').join('') + '<option value="?">Escribir un código…</option>'; if (tr0) track.value = tr0.id; }
    track.disabled = !isHost || running;
    $('#pCrazyHint').textContent = voted ? 'Al pulsar JUGAR vota todo el grupo. Si sale mixto, votáis cuántos deportes y cuáles.' : SP === 'crazy' ? (Sim.MODES[p.settings.crazy] ? Sim.MODES[p.settings.crazy].text : 'Un modo distinto y al azar en cada partido.') : SP === 'court' && p.settings.track ? Maker.tags(p.settings.track).join(' · ') : '';
    crazy.disabled = venue.disabled = !isHost || running;
    dur.disabled = mode.disabled = sport.disabled = !isHost || running;
    const mix = SP === 'mix' ? p.settings.mix : null, racy = SP === 'race' || (!!mix && mix.includes('race')); fmt.disabled = !isHost || running || racy || !!mix;
    $('#pMixRow').classList.toggle('hidden', !mix); if (mix) paintMix($('#pMix'), mix, !isHost || running);
    { const own = p.settings.circuit, sel = $('#pMap'); let op = sel.querySelector('[data-own]'); if (own && !op) { op = document.createElement('option'); op.dataset.own = 1; op.translate = false; sel.append(op); } if (own) { op.value = own.id; op.textContent = own.name; } else if (op) op.remove(); }
    for (const [id, k] of [['pMap', 'map'], ['pLaps', 'laps'], ['pCut', 'cut'], ['pSky', 'sky']]) { const el = $('#' + id); el.closest('.setrow').classList.toggle('hidden', !racy && !voted); if (document.activeElement !== el) el.value = String(p.settings[k]); el.disabled = !isHost || running; }
    for (const el of [dur, fmt]) el.closest('.setrow').classList.toggle('hidden', SP === 'race' || ((racy || mix) && el === fmt)); if (SP === 'race') $('#pVenueRow').classList.add('hidden');
    const cutEl = $('#pCut'); cutEl.options[0].hidden = cutEl.options[0].disabled = !!mix; if (mix && p.settings.cut === 'ko') cutEl.value = 'half'; $('#pLaps').closest('.setrow').classList.toggle('hidden', (!racy && !voted) || (racy && !mix && p.settings.cut === 'ko'));
    if ((racy || mix) && !running) $('#pCrazyHint').textContent = planText(Cars.plan(Math.max(2, mode.value === '2' ? Math.floor(p.members.length / 2) : p.members.length), mix || SP, p.settings.cut));
    const foot = $('#pFoot'), squads = (voted ? SPORTS : mix || [SP]).filter((s) => s === 'football' || s === 'volley'), kicks = squads.length > 0 && p.settings.fmt === 'elim', which = Sports.names(squads); foot.closest('.setrow').classList.toggle('hidden', !kicks); if (kicks) $('#pFootName').textContent = 'Rondas de ' + which;
    if (document.activeElement !== foot) foot.value = p.settings.foot; foot.disabled = !isHost || running;
    const units = mode.value === '2' ? Math.floor(p.members.length / 2) : p.members.length, half = units / 2 * (mode.value === '2' ? 2 : 1);
    $('#pFootHint').textContent = !kicks || p.settings.foot !== 'teams' ? (kicks ? 'En las rondas de ' + which + ' se juega uno contra uno y pasa la mitad.' : '') : units >= 4 && units % 2 === 0 ? 'En las rondas de ' + which + ' se juega un solo partido y pasa el equipo que gane entero. Con los que sois ahora: ' + half + ' contra ' + half + '.' + (squads.includes('volley') && half * 2 > VolleySim.MAX_PLAYERS ? ' En voleibol caben 6 contra 6: si sois más, esa ronda es uno contra uno.' : '') : 'Para hacer dos equipos hay que ser pares y al menos 4. Si no, esa ronda se juega uno contra uno.';
    $('#pStart').classList.toggle('hidden', !isHost || running);
    $('#pStart').disabled = p.members.length < (mode.value === '2' ? 4 : 2);
    $('#pStop').classList.toggle('hidden', !(isHost && running));
    $('#pHostHint').textContent = !isHost ? 'Solo el anfitrión puede cambiar los ajustes e iniciar el torneo.' :
      p.members.length < (mode.value === '2' ? 4 : 2) ? 'Invita a tus amigos con el código o el enlace (2 jugadores para 1v1, 4 para 2v2).' : '';
    $('#pTourneyCard').classList.toggle('hidden', !tr);
    if (tr) $('#pTourney').innerHTML = (tr.status === 'done' ? tournamentPodiumHTML(tr) : '') + bracketHTML(tr);
    $('#pLive').innerHTML = p.live.length
      ? p.live.map((m) => m.sport === 'race' ? '<div class="livem"><span>🏎️ Carrera de ' + m.race + ' · vuelta ' + m.lap + ' de ' + m.laps + '<br><small class="dim">Va primero ' + esc(m.a) + '</small></span><button class="btn" data-act="spectate" data-id="' + m.mid + '">Ver</button></div>' : '<div class="livem"><span>' + Sports.LIST[Sports.of(m.sport)].icon + ' ' + esc(m.a) + ' <b>' + m.sc[0] + '–' + m.sc[1] + '</b> ' + esc(m.b) + '<br><small class="dim">' + esc(m.label) + '</small></span><button class="btn" data-act="spectate" data-id="' + m.mid + '">Ver</button></div>').join('')
      : '<p class="hint">Ningún partido ahora mismo.</p>';
  }
  function addChat(name, text) {
    const log = $('#chatLog');
    const p = document.createElement('p');
    if (!name) { p.className = 'sys'; p.textContent = text; } else { p.setAttribute('translate', 'no'); p.innerHTML = '<b>' + esc(name) + ':</b> ' + esc(text); }
    log.appendChild(p);
    while (log.children.length > 80) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  }
  $('#chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('#chatIn'); const t = i.value.trim();
    if (t) send({ t: 'chat', text: t });
    i.value = '';
  });
  $('#pDur').addEventListener('change', (e) => send({ t: 'party_set', dur: +e.target.value }));
  $('#pFmt').addEventListener('change', (e) => send({ t: 'party_set', fmt: e.target.value }));
  $('#pMode').addEventListener('change', (e) => send({ t: 'party_set', mode: +e.target.value }));
  for (const [id, k] of [['pMap', 'map'], ['pLaps', 'laps'], ['pCut', 'cut'], ['pSky', 'sky'], ['pFoot', 'foot']]) $('#' + id).addEventListener('change', (e) => send({ t: 'party_set', [k]: k === 'laps' ? +e.target.value : e.target.value }));
  $('#pCrazy').addEventListener('change', (e) => send({ t: 'party_set', crazy: e.target.value }));
  $('#pVenue').addEventListener('change', (e) => send({ t: 'party_set', venue: e.target.value }));
  $('#pSport').addEventListener('change', (e) => send(e.target.value === 'court' ? { t: 'party_set', track: (app.party && app.party.settings.track || Maker.HOUSE[0]).id } : { t: 'party_set', sport: e.target.value }));
  $('#pTrack').addEventListener('change', (e) => {
    if (e.target.value !== '?') return send({ t: 'party_set', track: e.target.value });
    e.target.blur(); showPanel('<div class="panel"><h2>Código de la pista</h2><p>Son 6 letras o números. Lo ves al abrir una pista.</p><form id="trackForm"><input id="trackIn" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC234"><button class="btn primary">Usar esta pista</button></form><button class="btn ghost" data-act="ct-close">Cancelar</button></div>');
    $('#trackForm').addEventListener('submit', (ev) => { ev.preventDefault(); send({ t: 'party_set', track: $('#trackIn').value }); hidePanel(); }); $('#trackIn').focus();
  });
  // ---- ajustes reales (se guardan aparte del perfil)
  const settings = { volume: 80, music: 50, vib: true, narrator: true, subs: true, shake: true, flash: true };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('hoopstars.settings') || '{}')); } catch (e) { /* ignore */ }
  for (const k of ['cb', 'fps', 'narRate']) delete settings[k]; // ajustes que ya no existen
  if (!settings.narratorV2) { settings.narrator = true; settings.narratorV2 = true; try { localStorage.setItem('hoopstars.settings', JSON.stringify(settings)); } catch (e) { /* ignore */ } } // el comentarista con voz nace activado
  // Antes la barra de Sonido también bajaba la música. Ahora van aparte: se ajusta una vez para que a cada cual le suene igual que ayer.
  if (!settings.audioV2) { settings.music = Math.min(100, Math.round(settings.music * settings.volume / 80 / 5) * 5); settings.audioV2 = true; try { localStorage.setItem('hoopstars.settings', JSON.stringify(settings)); } catch (e) { /* ignore */ } }
  function applySettings(save) {
    R.setVolume(settings.volume / 100); Music.setVolume(settings.music / 100); $('#musicRange').value = settings.music; $('#musicOut').textContent = settings.music + '%'; R.setNarrator(settings.narrator);
    Object.assign(R.opts, { subs: settings.subs !== false, shake: settings.shake !== false, flash: settings.flash !== false });
    for (const [id, k] of [['subsChk', 'subs'], ['shakeChk', 'shake'], ['flashChk', 'flash']]) { const el = $('#' + id); if (el) el.checked = settings[k] !== false; }
    $('#vibSel').value = settings.vib === false ? '0' : settings.vib === 2 ? '2' : '1';
    const v = $('#volumeRange'), o = $('#volumeOut'), n = $('#narratorChk');
    if (v) v.value = settings.volume; if (o) o.textContent = settings.volume + '%';
    if (n) n.checked = settings.narrator;
    if (save) try { localStorage.setItem('hoopstars.settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }
  $('#volumeRange').addEventListener('input', (e) => { settings.volume = +e.target.value; applySettings(true); R.unlock(); R.sfx('score'); });
  $('#musicRange').addEventListener('input', (e) => { settings.music = +e.target.value; applySettings(true); R.unlock(); });
  $('#narratorChk').addEventListener('change', (e) => { settings.narrator = e.target.checked; applySettings(true); });
  for (const [id, k] of [['subsChk', 'subs'], ['shakeChk', 'shake'], ['flashChk', 'flash']]) $('#' + id).addEventListener('change', (e) => { settings[k] = e.target.checked; applySettings(true); });
  $('#vibSel').addEventListener('change', (e) => { settings.vib = [false, true, 2][+e.target.value]; applySettings(true); vibrate(30); });
  applySettings(false);

  // ---------------------------------------------------------------- controles
  function resetInputs() { for (const k in held) delete held[k]; for (const k in touch) touch[k] = false; $$('#touch button').forEach((b) => b.classList.remove('on')); app.lastIn = ''; pushInput(); }
  // La tecla de chutar y rematar es, en baloncesto, la del auto alley-oop; ahí la de pasar no hace nada.
  const press = (s, a) => { if (activeSport() !== 'basketball') s[a] = true; else if (a === 'c') s.pass = true; else if (a !== 'pass') s[a] = true; };
  function curInput() {
    const s = { l: false, r: false, u: false, d: false, x: false, z: false, c: false, pass: false, f: false, keeperUp: false, keeperDown: false };
    for (const c in held) { const a = act1(c); if (!a || a === 'clip') continue; if (a === 'w') s[activeSport() === 'football' ? 'keeperUp' : 'u'] = true; else if (a === 's') s[activeSport() === 'football' ? 'keeperDown' : 'd'] = true; else press(s, a); }
    for (const k in touch) if (touch[k]) s[k] = true;
    return s;
  }
  function duoInput(p) {
    const s = { l: false, r: false, u: false, d: false, x: false, z: false, c: false, pass: false, f: false }, T = Duo.touch[p]; for (const c in held) { const a = Controls.action('p' + (p + 1), c); if (a) press(s, a); } for (const k in T) if (T[k]) s[k] = true; return s;
  }
  // En pareja solo se toca el mando de quien ha pulsado, para no cortarle la carrera al otro.
  function duoPush(who, dash) {
    const L = app.local; if (!duo() || app.paused) return; for (const p of who == null ? [0, 1] : [who]) L.engine.setInput(L.g.players[p].inp, Object.assign(duoInput(p), dash ? { dash } : null));
  }
  function pushInput(dash) {
    if (duo()) return duoPush();
    const s = curInput(); if (dash) s.dash = dash;
    if (app.mode === 'local' && app.local && !app.paused) app.local.engine.setInput(app.local.g.players[0].inp, s);
    else if (app.mode === 'online' && app.you >= 0) {
      const k = JSON.stringify(s);
      if (dash || k !== app.lastIn) { app.lastIn = k; if (app.net) app.net.input(s, dash || 0, performance.now() / 1000); send(Object.assign({ t: 'in' }, s)); }
    }
  }
  const inField = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');

  // Capturar las teclas antes de los controles del navegador o de otros elementos.
  // El desbloqueo de audio es opcional: nunca debe interrumpir el movimiento.
  document.addEventListener('keydown', (e) => {
    try { if (window.R && typeof window.R.unlock === 'function') window.R.unlock(); } catch (error) { /* El audio no bloquea los controles. */ }
    if (app.screen !== 'game') return;
    // Un selector del menú puede conservar el foco aunque el menú ya esté oculto.
    // Solo ignorar teclas si el campo pertenece a la propia pantalla de juego.
    if (inField(e) && e.target.closest && e.target.closest('#game')) return;
    if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); return; }
    const code = e.code || e.key, a = duo() ? null : act1(code);
    if (duo()) {
      const who = Controls.action('p1', code) ? 0 : Controls.action('p2', code) ? 1 : -1;
      if (who >= 0) {
        e.preventDefault(); if (e.repeat) return; if (code === 'Space') skipNow(); held[code] = true; const k = Controls.action('p' + (who + 1), code); let dash = 0;
        if (k === 'l' || k === 'r') { const now = performance.now(), T = duoTap[who]; if (now - (T[k] || -999) < 260) { dash = k === 'r' ? 1 : -1; T[k] = 0; } else T[k] = now; }
        duoPush(who, dash); return;
      }
    }
    if (e.code === 'KeyR' && !a && app.mode === 'local' && app.local && app.local.training && !e.repeat) { if (!app.local.opts.onStep) startLocal(app.local.opts); return; }
    if (!e.repeat && /^(Digit|Numpad)[1-6]$/.test(e.code)) { e.preventDefault(); doEmote(+e.code.slice(-1) - 1); return; }
    if (e.code === 'Space' || e.code === 'Enter') { if (e.target.closest && e.target.closest('#overlay')) return; e.preventDefault(); if (!e.repeat) skipNow(); if (!a) return; }
    if (!a || a === 'clip') return;
    e.preventDefault();
    if (e.repeat) return;
    held[code] = true;
    let dash = 0;
    if (a === 'l' || a === 'r') {
      const now = performance.now();
      if (now - lastTap[a] < 260) { dash = a === 'r' ? 1 : -1; lastTap[a] = 0; } else lastTap[a] = now;
    }
    pushInput(dash);
  }, true);
  document.addEventListener('keyup', (e) => {
    const code = e.code || e.key;
    if (!held[code]) return;
    delete held[code];
    if (app.screen === 'game') { e.preventDefault(); if (duo()) duoPush(Controls.action('p1', code) ? 0 : 1); else pushInput(); }
  }, true);
  window.addEventListener('blur', () => { resetInputs(); });
  window.addEventListener('pointerdown', () => R.unlock(), { once: false });

  // táctil
  function activeSport() { return app.mode === 'local' && app.local ? app.local.sport : app.sport; }
  function updateGameControls() {
    const now = activeSport(); for (const s in ENGINES) $('#' + s + 'Controls').classList.toggle('hidden', s !== now || !!duo()); $('#duoControls').classList.toggle('hidden', !duo());
  }
  function updateTouch() { const football = activeSport() === 'football'; $('#touch').classList.toggle('hidden', !(isTouch && app.screen === 'game') || !!duo()); $('#touch').classList.toggle('football', football); for (const s of ['volley', 'turbo']) $('#touch').classList.toggle(s, activeSport() === s); if (window.ControlsUI) ControlsUI.apply(); }
  cv.addEventListener('pointerdown', () => skipNow());
  $$('#touch button').forEach((b) => {
    const k = b.dataset.k;
    const down = (e) => {
      e.preventDefault(); R.unlock(); vibrate(8);
      if (k === 'x' && b.dataset.run) { b.classList.add('on'); const g = lastView && lastView.s.p[lastView.you]; if (g) pushInput(touch.l ? -1 : touch.r ? 1 : g.f); return; }
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      touch[k] = true; b.classList.add('on');
      let dash = 0;
      pushInput(dash);
    };
    const up = (e) => { e.preventDefault(); touch[k] = false; b.classList.remove('on'); pushInput(); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // Mando deslizante: el pulgar no se levanta para cambiar de lado. Dos toques rápidos, a correr.
  const vibrate = (ms) => { if (window.Pad && settings.vib !== false) Pad.rumble(ms); if (settings.vib !== false && isTouch && navigator.vibrate) try { navigator.vibrate(settings.vib === 2 ? ms * 2.5 : ms); } catch (e) { /* ignore */ } };
  {
    const eight = () => activeSport() === 'football'; // en fútbol se apunta en todas direcciones
    const pad = $('#pad'), knob = $('#pad .knob'); let id = null, tapDir = 0, tapAt = 0, flick = '';
    const move = (e) => {
      const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, m = r.width * 0.32, football = eight();
      if (activeSport() === 'basketball' && !flick && Math.abs(y) > r.height * 0.36 && Math.abs(y) > Math.abs(x) * 1.6) { flick = y < 0 ? 'pass' : 'x'; const g = lastView && lastView.s.p[lastView.you]; if (g && g.b) { touch[flick] = true; vibrate(14); setTimeout(() => { touch.pass = touch.x = false; pushInput(); }, 80); } }
      const was = touch.l ? -1 : touch.r ? 1 : 0, dead = was ? 6 : 10, dir = Math.abs(x) > dead ? Math.sign(x) : 0;
      touch.l = dir < 0; touch.r = dir > 0; touch.u2 = false;
      if (football) { touch.l = x < -18; touch.r = x > 18; touch.u = y < -18; touch.d = y > 18; }
      knob.style.transform = 'translate(' + Math.max(-m, Math.min(m, x)) + 'px,' + (football ? Math.max(-m, Math.min(m, y)) : 0) + 'px)';
      return dir;
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault(); R.unlock(); id = e.pointerId; try { pad.setPointerCapture(id); } catch (err) { /* */ }
      pad.classList.add('on'); const dir = move(e), now = performance.now(); let dash = 0;
      if (dir && dir === tapDir && now - tapAt < 300) { dash = dir; tapDir = 0; vibrate(14); } else { tapDir = dir; tapAt = now; }
      pushInput(dash);
    });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) { move(e); pushInput(); } });
    const end = (e) => { if (e.pointerId !== id) return; id = null; flick = ''; pad.classList.remove('on'); knob.style.transform = ''; touch.l = touch.r = false; if (eight()) touch.u = touch.d = false; pushInput(); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, end);
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const ICONS = {
    shot: '<path d="M12 21V5M5.500 11.500 12 5l6.500 6.500"/>', dunk: '<path d="M4 6h16M7 6l2 9h6l2-9M12 11v10"/>', jump: '<path d="M6 14l6-6 6 6M6 20l6-6 6 6"/>', fake: '<path d="M4 8c5-5 11 5 16 0M4 16c5-5 11 5 16 0"/>',
    guard: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/>', steal: '<path d="M7 12V6.500a1.500 1.500 0 013 0V11V5a1.500 1.500 0 013 0v6-4.500a1.500 1.500 0 013 0V12v-2a1.500 1.500 0 013 0v5c0 4-2.500 6-6 6-4 0-5-2-8-6.500 1-1.500 2-1 3 .5"/>', run: '<path d="M4 7h7M3 12h6M4 17h7M13 5l7 7-7 7"/>', sup: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>', kick: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500l4 3-1.500 4.500h-5L8 10.500z"/>', pass: '<path d="M3 12h15M12 6l6 6-6 6"/>', set: '<path d="M5 20v-6l4-3M19 20v-6l-4-3"/><circle cx="12" cy="6" r="3.500"/>', spike: '<path d="M5 5l13 13M18 9v9H9"/>',
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>';
  $$('#touch .football-only').forEach((b) => { b.querySelector('.ti').innerHTML = icon({ x: 'steal', c: 'kick', pass: 'pass', z: 'sup' }[b.dataset.k]); });
  $$('#touch .volley-only').forEach((b) => { b.querySelector('.ti').innerHTML = icon({ x: 'set', c: 'spike', u: 'jump', z: 'sup' }[b.dataset.k]); });
  $$('#touch .turbo-only').forEach((b) => { b.querySelector('.ti').innerHTML = icon({ x: 'sup', c: 'jump' }[b.dataset.k]); });
  // Los botones dicen lo que van a hacer: tirar o hacer un mate con balón; saltar, robar o defender sin él.
  for (const [k, i] of [['u', 'shot'], ['d', 'fake'], ['x', 'steal'], ['z', 'sup']]) document.querySelector('#touch .basketball-only[data-k="' + k + '"] .ti').innerHTML = icon(i);
  let lastView = null, labelKey = '', foot = { vx: 0, beat: 0 };
  function touchLabels(v) {
    lastView = v; if (!isTouch || v.you < 0) return;
    const me = v.s.p[v.you], side = v.s.p.length === 4 ? v.you >> 1 : v.you, near = Math.abs(Sim.HOOPS[side].cx - me.x) <= 165, ball = !!me.b, full = me.m >= 100;
    const k = [ball, near, full, Math.floor(me.m / 5)].join(); if (k === labelKey) return; labelKey = k;
    const set = (key, ic, text) => { const b = document.querySelector('#touch .basketball-only[data-k="' + key + '"]'); if (b.dataset.ic === ic) return b; b.dataset.ic = ic; b.querySelector('.ti').innerHTML = icon(ic); b.querySelector('small').textContent = text; return b; };
    if (ball) set('u', near ? 'dunk' : 'shot', near ? 'MATE' : 'TIRO'); else set('u', 'jump', 'SALTAR');
    set('d', ball ? 'fake' : 'guard', ball ? 'AMAGO' : 'DEFENDER');
    const x = set('x', ball ? 'run' : 'steal', ball ? 'CORRER' : 'ROBAR'); if (ball) x.dataset.run = '1'; else delete x.dataset.run;
    const z = set('z', 'sup', 'SUPER'); z.style.setProperty('--m', me.m + '%'); z.classList.toggle('ready', full && ball); z.classList.toggle('low', !full);
  }
  // En el voleibol, el botón grande dice qué va a pasar: sacar, rematar o pasarla.
  function volleyLabels(v) {
    if (!isTouch || v.you < 0) return; const me = v.s.p[v.you], full = me.m >= 100, serve = v.s.sv === v.you, k = [serve, full, Math.floor(me.m / 5)].join(); if (k === labelKey) return; labelKey = k;
    document.querySelector('#touch .volley-only[data-k="c"] small').textContent = serve ? 'POR ABAJO' : 'REMATAR'; document.querySelector('#touch .volley-only[data-k="u"] small').textContent = serve ? 'POR ARRIBA' : 'SALTAR'; const z = document.querySelector('#touch .volley-only[data-k="z"]'); z.style.setProperty('--m', me.m + '%'); z.classList.toggle('ready', full); z.classList.toggle('low', !full);
  }
  // En el fútbol, el de pasar sirve para la chilena cuando el balón viene de un pase.
  function footLabels(v) { if (!isTouch || v.you < 0) return; const b = v.s.b, bike = !!b && b.a != null && b.as === v.s.p[v.you].side, k = 'f' + bike; if (k === labelKey) return; labelKey = k; const el = $('#touch .football-only[data-k="pass"]'); el.querySelector('small').textContent = bike ? 'CHILENA' : 'PASAR'; el.classList.toggle('ready', bike); }
  // En Turbogol, el botón del turbo enseña cuánto queda.
  function turboLabel(v) { if (!isTouch || v.you < 0) return; const m = Math.floor(v.s.p[v.you].m / 5) * 5; if (m === labelKey) return; labelKey = m; const b = $('#touch .turbo-only[data-k="x"]'); b.style.setProperty('--m', m + '%'); b.classList.toggle('low', m < 5); }
  // Botes y chirridos de zapatilla: detalles pequeños que hacen que la pista parezca de verdad.
  function footSounds(v) {
    const s = v.s, me = s.p[Math.max(0, v.you)]; if (s.ph !== 'play' || app.paused || s.sp) return;
    if (Math.abs(me.vx) > 120 && Math.abs(foot.vx) > 120 && me.vx * foot.vx < 0 && me.y >= Sim.FLOOR - 1) R.sfx('squeak');
    if (Math.abs(me.vx) > 60) foot.vx = me.vx;
    const h = s.b.h, p = h >= 0 && s.p[h], beat = Math.floor((s.gt * 9) / Math.PI);
    if (p && beat !== foot.beat && !p.sh && !p.du && !p.fk) R.sfx('dribble', h === v.you ? 1 : 0.5); foot.beat = beat;
  }
  // Silbato del árbitro en el fútbol y el voleibol: al sacar y al acabar.
  function referee(s) { const was = foot.ph; foot.ph = s.ph; if (was && was !== s.ph && !app.paused) { if (s.ph === 'play') R.sfx('whistle'); else if (s.ph === 'over') R.sfx('whistle', { end: 1 }); } }
  function soundtrack() {
    let want = { song: 'menu', duck: false, level: 1 };
    if (window.Wrapped && Wrapped.song) return Music.update(Wrapped.song);
    if (window.Story && Story.song) return Music.update(Story.song);
    if (window.PlusAd && PlusAd.song) return Music.update(PlusAd.song);
    if (app.screen === 'race') return Music.update(Race.song());
    if (app.screen === 'game') {
      const s = lastView && lastView.s, L = app.mode === 'local' && app.local, playing = !!s && app.mode;
      const clock = s && s.tm !== undefined ? s.tm : s && s.t, left = Number.isFinite(clock) ? clock : 99, hot = playing && !s.tr && s.ph !== 'over' && (s.ot || s.overtime || (left > 0 && left <= 15));
      want = { song: (L && L.opts.song) || 'match', heat: hot ? 1 : 0, duck: R.speaking() || app.ended, level: app.paused ? 0.35 : Detail.live ? 0 : 1 };
    } else if (Game.pages[app.menuPage] && Game.pages[app.menuPage].song) want.song = Game.pages[app.menuPage].song;
    Music.update(want);
  }
  document.addEventListener('pointerdown', (e) => { if (app.screen !== 'game' && e.target.closest && e.target.closest('button, .btn, select')) R.sfx(e.target.closest('[data-menu-page],[data-menu-subpage]') ? 'open' : 'ui'); });
  let hovered = null; document.addEventListener('pointerover', (e) => { const b = e.pointerType === 'mouse' && e.target.closest && e.target.closest('button, .btn'); if (b !== hovered) { hovered = b; if (b && !b.disabled && app.screen !== 'game' && app.screen !== 'race') R.sfx('ui_hover'); } });

  // ---- saltar la presentación o la celebración final
  const SKIP = isTouch ? 'Toca para saltar' : 'ESPACIO para saltar';
  function skipNow() {
    if (app.screen !== 'game' || app.paused || app.ended || app.replay) return;
    if (app.mode === 'local' && app.local) {
      const L = app.local, g = L.g;
      if (g.phase === 'countdown' && !L.training) L.engine.skipIntro(g);
      else if (g.phase === 'over' && g.overT > 1.2) app.skipEnd = true;
    } else if (app.mode === 'online' && app.you >= 0 && app.snap && app.snap.intro && !app.skipText) { app.skipText = 'Esperando a que salte el rival…'; send({ t: 'skip' }); }
  }
  // ---- emotes
  function doEmote(i) {
    const now = performance.now();
    if (!R.EMOTES[i] || app.screen !== 'game' || app.replay || app.paused || app.you < 0 || now - (app.emoteAt || -9999) < 1300) return;
    app.emoteAt = now;
    if (app.mode === 'online') { send({ t: 'emote', i }); return; }
    R.emote(app.you, R.EMOTES[i]);
    const L = app.local; // la CPU a veces contesta
    if (L && !L.training && L.duo !== 'vs' && Math.random() < 0.5) setTimeout(() => { if (app.local === L && !L.endShown) R.emote(L.info.length === 4 ? 2 : 1, R.EMOTES[Math.floor(Math.random() * R.EMOTES.length)]); }, 700 + Math.random() * 700);
  }
  function aiReact(scorer) {
    const L = app.local, rival = L.info.length === 4 ? 2 : 1, theirs = sideOfInfo(L.info, scorer) === 1;
    if (Math.random() < (theirs ? 0.25 : 0.14)) R.emote(rival, theirs ? ['🔥', '💪', '😂'][Math.floor(Math.random() * 3)] : ['😭', '👏', '🫡'][Math.floor(Math.random() * 3)]);
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => toast('Tu navegador no deja poner pantalla completa.'));
  }
  // ---- partida rápida contra quien esté conectado (o la CPU si no aparece nadie)
  let searchT = null;
  const onlineText = () => { const n = app.lobby ? app.lobby.online : 0; return n > 1 ? '🟢 ' + n + ' jugadores conectados' : n === 1 ? '🟢 Ahora mismo solo estás tú' : '⚪ Conectando…'; };
  function quickMatch() {
    connect().then(() => { send({ t: 'queue', size: 2, sport: app.sport, any: true }); app.looking = true; clearTimeout(searchT); searchT = setTimeout(() => { toast('No hay nadie libre: juegas contra la CPU.'); searchToCpu(); }, 20000); })
      .catch(() => { toast('Sin conexión: juegas contra la CPU.'); searchToCpu(); });
  }
  function stopSearch() { clearTimeout(searchT); searchT = null; app.looking = false; $('#lobbyCall').classList.add('hidden'); }
  function showSearch() { showPanel('<div class="panel search-panel"><div class="radar"><i></i><i></i><b>🏀</b></div><h2>Buscando rival…</h2><p>' + 'Juegas contra la primera persona que esté libre.</p><p id="searchOnline" class="acc-note">' + onlineText() + '</p><div class="end-actions"><button class="btn primary" data-act="search-cpu">Jugar contra la CPU</button><button class="btn" data-act="queue-cancel">Cancelar</button></div></div>'); }
  function searchToCpu() { stopSearch(); send({ t: 'unqueue' }); send({ t: 'alone' }); if (app.sport === 'race') return Race.local({ map: 'random', rivals: 7, diff: 2, laps: 3, sky: 'random' }); startLocal({ kind: 'quick', diff: 2, size: 1, sport: pickedSport(), venue: 'random' }); }
  function showOnline() { for (const id of ['onlineNow', 'searchOnline']) { const el = $('#' + id); if (el) el.textContent = onlineText(); } }
  function onLobby(m) {
    app.lobby = m; showOnline();
    const call = $('#lobbyCall'), show = m.looking > 0 && !app.looking && app.screen === 'menu' && !(app.party && app.party.members.length > 1);
    call.classList.toggle('hidden', !show);
    if (show) call.querySelector('span').textContent = '🔔 ' + (m.name || 'Alguien') + ' busca rival ahora mismo';
  }
  // ---- selectores de modo loco y pista
  // Las mismas pistas se llaman distinto en el voleibol, que tiene sus propios mapas.
  function venueNames(sel, sport) { const names = sport === 'volley' ? VolleyMaps.NAMES : Sim.VENUES; if (sel.dataset.of === names.arena) return; sel.dataset.of = names.arena; for (const o of sel.options) if (names[o.value]) o.textContent = I18n.t(names[o.value]); const shown = $('#' + sel.id + 'Value'); if (shown && sel.selectedOptions[0]) shown.textContent = sel.selectedOptions[0].textContent; }
  function buildPickers() {
    const modes = '<option value="random">🎲 Sorpresa</option>' + Object.entries(Sim.MODES).filter((e) => !e[1].day).map(([id, m]) => '<option value="' + id + '">' + m.icon + ' ' + m.name + '</option>').join('');
    const venues = Object.entries(Sim.VENUES).map(([id, name]) => '<option value="' + id + '">' + name + '</option>').join('') + '<option value="random">🎲 Al azar</option>';
    $('#localCrazy').innerHTML = $('#pCrazy').innerHTML = modes; $('#localVenue').innerHTML = $('#pVenue').innerHTML = venues;
    const sync = () => {
      const sport = $('#localSport').value, crazy = $('#localCrazy').value;
      $('#localCrazyRow').classList.toggle('hidden', sport !== 'crazy'); const cup = $('#localMode').value === 'tourney', mixed = sport === 'mix', racy = sport === 'race' || (mixed && cup); $('#localMixRow').classList.toggle('hidden', !mixed); if (mixed) paintMix($('#localMix'), localMix(), false);
      $('#localVenueRow').classList.toggle('hidden', sport === 'football' || sport === 'turbo' || sport === 'race'); venueNames($('#localVenue'), sport);
      for (const id of ['localPlayers', 'localCut', 'localMap', 'localLaps']) $('#' + id).closest('.local-setting-row').classList.toggle('hidden', !racy || !cup); $('#localSize').closest('.local-setting-row').classList.toggle('hidden', racy); $('#localDiff').closest('.local-setting-row').classList.toggle('hidden', sport === 'race' && !cup); const lc = $('#localCut'); lc.options[0].hidden = lc.options[0].disabled = mixed; if (mixed && lc.value === 'ko') { lc.value = 'half'; lc.dispatchEvent(new Event('change', { bubbles: true })); } $('#localLaps').closest('.local-setting-row').classList.toggle('hidden', !racy || !cup || (!mixed && lc.value === 'ko'));

      $('#localModeHint').textContent = sport === 'crazy' ? (Sim.MODES[crazy] ? Sim.MODES[crazy].text : 'Un modo loco distinto y al azar cada vez.') : mixed ? (cup ? 'Cada ronda, un deporte de los que marques.' : 'Cada partido será de uno de los que marques, al azar.') : racy ? (cup ? ($('#localCut').value === 'ko' && !mixed ? 'Todos a la vez. En cada vuelta caen los últimos y gana quien aguante hasta el final.' : 'Varias rondas contra la máquina. En las carreras corren todos a la vez y pasan los primeros.') : 'Ahora eliges circuito, rivales y vueltas.') : $('#localMode').value === 'tourney' ? 'Compite en un cuadro de torneo contra la CPU.' : 'Partido individual contra la CPU.';
    };
    for (const id of ['localSport', 'localCrazy', 'localMode', 'localCut']) $('#' + id).addEventListener('change', sync);
    sync();
    $('#emoteWheel').innerHTML = R.EMOTES.map((e, i) => '<button data-act="emote" data-i="' + i + '" aria-label="Emote ' + (i + 1) + '">' + e + '<small>' + (i + 1) + '</small></button>').join('');
    if (!document.documentElement.requestFullscreen) $('#fullBtn').classList.add('hidden');
  }
  // ---- página principal: el jugador en 3D y todo alrededor (lobby.js)
  function drawHome(dt, t) {
    const on = (app.menuPage || 'play') === 'play' && (app.menuSub || 'home') === 'home';
    document.body.classList.toggle('live-home', on);
    if (on && !app.introOpen && window.Lobby) Lobby.draw(t, dt);
  }
  // -------------------------------------------------------------------- pausa
  // La ayuda enseña siempre las teclas que tenga puestas cada cual.
  function controlsHTML(backAct) {
    if (duo()) { const side = (p) => '<h3 translate="no">' + esc(app.local.info[p].name) + '</h3><table class="keys">' + Object.keys(Controls.SETS.p1).map((a) => '<tr><td>' + Controls.kbd('p' + (p + 1), a) + '</td><td>' + Controls.SETS.p1[a][0] + '</td></tr>').join('') + '</table>'; return '<div class="panel"><h2>Controles</h2>' + side(0) + side(1) + '<button class="btn primary" data-act="' + backAct + '">Volver</button></div>'; }
    const K = (...l) => Controls.kbd('ball', ...l), sport = activeSport(), run = '2× <kbd translate="no">' + Controls.first('ball', 'l') + '</kbd> / <kbd translate="no">' + Controls.first('ball', 'r') + '</kbd>', row = (k, t) => '<tr><td>' + k + '</td><td>' + t + '</td></tr>';
    const rows = sport === 'football' ? row(K('l', 'r'), 'Mover al jugador por el campo') + row(K('u', 'd'), 'Subir y bajar con el jugador') + row(K('w', 's'), 'Mover el portero arriba y abajo') + row(K('x'), 'Robar con entrada') + row(K('c'), 'Chutar a portería') + row(K('pass'), 'Pasar al compañero. Si estás solo, te la picas hacia delante') + row(K('f'), 'Chilena: justo cuando te llega el balón de un pase') + row(K('z'), 'SUPER con la barra llena: gol garantizado')
      : sport === 'turbo' ? row(K('l', 'r'), 'Conducir. Mantén la flecha para subir por las paredes y el techo') + row(K('l', 'r'), 'En el aire: balancear el coche hacia delante o hacia atrás') + row(K('u'), 'Saltar. Otra vez en el aire: segundo salto') + row(K('u') + ' + ' + K('l', 'r'), 'En el aire: pirueta hacia ese lado. Golpea mucho más fuerte') + row(K('z'), 'Turbo: empuja hacia donde mira el morro. Se recarga al rodar')
      : sport === 'volley' ? row(K('l', 'r'), 'Moverte. Si estás debajo del balón, lo recibes solo') + row(K('c'), 'Rematar: salta solo si el balón va alto. Al sacar, saque por abajo, seguro') + row(K('f'), 'Saque por arriba: más rápido y difícil de recibir. Si apuntas al fondo, se puede ir fuera') + row(K('x', 'pass'), 'Colocar: la dejas alta junto a la red') + row(K('u', 'w'), 'Saltar. Pegado a la red, bloqueas') + row(run, 'Tirarte a por un balón lejano') + row(K('z'), 'SUPER con la barra llena: tu próximo toque es un súper remate')
        : row(K('l', 'r'), 'Moverte') + row(K('u', 'w'), 'Mantén para cargar el tiro y suelta para fijar la precisión. Sin balón: saltar para bloquear.') + row(K('d', 's'), 'Amagar (con balón). Sin balón: agacharte para defender y bloquear.') + row(K('x'), 'Robar el balón. Si lo llevas tú: cambio entre las piernas') + row(K('c'), 'Auto alley-oop: te la pasas con el tablero y la machacas') + row(K('z'), 'Supertirada (con la barra SUPER llena)') + row(run, 'Correr (dash)');
    const more = sport === 'football' ? '' : '<p style="text-align:left">' + (sport === 'turbo' ? 'Para volar: salta, balancea el coche hasta que el morro mire hacia arriba y mantén el turbo. Con el tiempo a cero se sigue jugando hasta que el balón toque el suelo; si hay empate, gol de oro.' : sport === 'volley' ? 'Tres toques por campo como mucho. Mientras golpeas, mantén la flecha hacia el rival para mandarla al fondo o hacia atrás para dejarla corta.' : 'Canasta de 2 puntos dentro de la línea discontinua y de 3 detrás. Gana quien más puntos tenga al acabar el tiempo; si hay empate, canasta de oro: el primero que meta gana. Para bloquear, salta justo cuando el rival salta a tirar. En móvil usa los botones de pantalla (doble toque en ◀ ▶ para correr).') + '</p>';
    return '<div class="panel"><h2>' + (sport === 'football' ? 'Controles de fútbol' : sport === 'volley' ? 'Controles de voleibol' : sport === 'turbo' ? 'Controles de Turbogol' : 'Controles') + '</h2><table class="keys">' + rows +
      row('<kbd>1</kbd> – <kbd>6</kbd>', 'Emotes') + row(K('clip'), 'Guardar un clip de los últimos 10 segundos') + row('<kbd>Esc</kbd>', 'Pausa') + '</table>' + more + '<button class="btn primary" data-act="' + backAct + '">Volver</button></div>';
  }
  // Tira de teclas de debajo de la pista: cada <span data-ks="l r"> lleva las suyas.
  function paintKeys() { for (const s of $$('#gameControls [data-ks]')) { let i = s.querySelector('i'); if (!i) { i = document.createElement('i'); s.prepend(i); } i.innerHTML = (s.dataset.pre || '') + s.dataset.ks.split(' ').map((a) => '<kbd translate="no">' + Controls.first('ball', a) + '</kbd>').join(' ') + ' '; } }
  Controls.onChange(paintKeys); paintKeys();
  function togglePause() {
    if (app.ended || (app.local && app.local.endShown)) return;
    const open = !$('#overlay').classList.contains('hidden');
    if (open) { hidePanel(); app.paused = false; resetInputs(); return; }
    openPause();
  }
  function openPause() {
    if (app.mode === 'local') app.paused = true;
    resetInputs();
    let h = '<div class="panel"><h2>' + (app.mode === 'local' ? 'Pausa' : 'Menú') + '</h2><button class="btn primary" data-act="resume">Continuar</button>';
    if (app.mode === 'local' && app.local && (app.local.kind === 'quick' || app.local.training) && !app.local.opts.onStep) h += '<button class="btn" data-act="local-rematch">Reiniciar</button>';
    h += '<button class="btn" data-act="controls-game">Controles</button>' +
      '<button class="btn" data-act="mute">' + (app.muted ? '🔇 Activar sonido' : '🔊 Silenciar') + '</button>';
    if (app.mode === 'online') h += '<button class="btn danger" data-act="' + (app.you < 0 ? 'unspec' : 'leave-confirm') + '">' + (app.you < 0 ? 'Dejar de ver' : 'Abandonar partida') + '</button>';
    else h += '<button class="btn danger" data-act="exit-local">Salir al menú</button>'; if (app.local && app.local.opts.leaveNote) h += '<p class="acc-note">' + app.local.opts.leaveNote + '</p>';
    h += '</div>';
    showPanel(h);
  }

  // ------------------------------------------------------------------ acciones
  function exitToMenu() {
    const wasOnline = app.mode === 'online'; Game.onLeave.forEach((f) => f()); hidePanel(); app.mode = null; app.local = null; app.match = null; app.paused = false;
    showScreen('menu'); setTimeout(() => { nudge(); if (window.Review) Review.ask(); if (window.Bring) Bring.ask(); }, 900);
    if (app.party) { if (wasOnline) setMenuPage('play'); renderParty(); }
  }

  function act(a, el) {
    // El sonido nunca debe bloquear una acción de juego o de red.
    if (window.R && typeof window.R.unlock === 'function') {
      try { window.R.unlock(); } catch (error) { console.warn('Audio unlock failed:', error); }
    }
    switch (a) {
      case 'build-toggle': app.buildMode = app.buildMode === 'custom' ? 'preset' : 'custom'; saveProfile(); renderMenu(); break;
      case 'build-point': adjustBuild(el.dataset.stat, +el.dataset.delta); break;
      case 'shop': setMenuPage('player'); break;
      case 'page-back': setMenuPage(PARENT[app.menuSub === 'local' && app.menuPage === 'play' ? 'local' : app.menuPage] || 'play'); break;
      case 'shop-code': toggleUnlockCode(); break;
      case 'account-register': openAccount('register'); break;
      case 'account-login': openAccount('login'); break;
      case 'account-sync': syncAccountProfile(); toast('Perfil sincronizado con la cuenta.'); break;
      case 'account-logout': logoutHere(); break;
      case 'account-logout-all': logoutEverywhere(); break;
      case 'account-password': openPasswordChange(); break;
      case 'account-open': setMenuPage('options'); break;
      case 'rank-tab': app.rankTab = el.dataset.tab; renderRank(); break;
      case 'rank-prize': claimPrize(); break;
      case 'hint-close': app.hintClosed = true; renderHomeHint(); break;
      case 'stats-refresh': openStats(); break;
      case 'stats-tab': app.statsTab = el.dataset.tab; renderStats(); break;
      case 'emotes': $('#emoteWheel').classList.toggle('hidden'); break;
      case 'emote': doEmote(+el.dataset.i); $('#emoteWheel').classList.add('hidden'); break;
      case 'fullscreen': toggleFullscreen(); break;
      case 'share-card': shareCard(el); break;
      case 'quick-match': if (isNew() && !(app.party && app.party.members.length > 1)) firstMatch(); else if (!(window.Lobby && Lobby.play())) quickMatch(); break;
      case 'online-match': if (app.lobby && app.lobby.looking && (app.lobby.sport === 'race') !== (app.sport === 'race')) { app.sport = app.lobby.sport; saveProfile(); renderMenu(); } quickMatch(); break;
      case 'sport-pick': { if (window.Lobby && Lobby.pickSport(el.dataset.sport)) break; const sel = $('#localSport'); app.sport = el.dataset.sport; if (sel) { sel.value = app.sport; const dv = $('#localSportValue'), op = sel.options[sel.selectedIndex]; if (dv && op) dv.textContent = op.textContent.trim(); } saveProfile(); renderMenu(); break; }
      case 'search-cpu': searchToCpu(); break;
      case 'lt-continue': { const r = app.ltResult; ltAfterMatch(r.win, r.sc); break; }
      case 'ranking-refresh': refreshRanking(); break;
      case 'mute': app.muted = !app.muted; R.setMuted(app.muted); saveProfile(); renderMenu(); if (app.screen === 'game' && !$('#overlay').classList.contains('hidden')) openPause(); break;
      case 'controls': showPanel(controlsHTML('close-modal')); break;
      case 'controls-game': showPanel(controlsHTML('pause-open')); break;
      case 'close-modal': hidePanel(); break;
      case 'pause-open': openPause(); break;
      case 'pause': togglePause(); break;
      case 'resume': hidePanel(); app.paused = false; resetInputs(); break;

      case 'queue-cancel': stopSearch(); send({ t: 'unqueue' }); hidePanel(); break;
      case 'party-create': connect().then(() => send({ t: 'party_create' })).catch(() => toast('No se pudo conectar con el servidor.')); break;
      case 'party-join': {
        const code = $('#codeIn').value.trim().toUpperCase();
        if (code.length !== 4) { toast('Escribe el código de 4 letras.'); break; }
        connect().then(() => send({ t: 'party_join', code })).catch(() => toast('No se pudo conectar con el servidor.'));
        break;
      }
      case 'party-leave': send({ t: 'party_leave' }); break;
      case 'party-copy': {
        const url = location.origin + '/?party=' + (app.party ? app.party.code : '');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => toast('Enlace copiado.'), () => window.prompt('Copia el enlace:', url));
        else window.prompt('Copia el enlace:', url);
        break;
      }
      case 'tourney-start': send({ t: 'party_tourney' }); break;
      case 'tourney-stop': send({ t: 'party_tourney_stop' }); break;
      case 'challenge': send({ t: 'party_challenge', to: +el.dataset.id }); break;
      case 'chal-yes': send({ t: 'challenge_reply', from: +el.dataset.id, ok: true }); hidePanel(); break;
      case 'chal-no': send({ t: 'challenge_reply', from: +el.dataset.id, ok: false }); hidePanel(); break;
      case 'spectate': send({ t: 'spectate', mid: +el.dataset.id }); break;
      case 'unspec': send({ t: 'unspectate' }); exitToMenu(); break;
      case 'rematch': send({ t: 'rematch' }); el.disabled = true; el.textContent = 'Esperando al rival…'; break;
      case 'leave-confirm':
        showPanel('<div class="panel"><h2>¿Abandonar?</h2><p>Perderás la partida.</p><button class="btn danger" data-act="leave-match">Sí, abandonar</button><button class="btn" data-act="resume">Seguir jugando</button></div>');
        break;
      case 'leave-match': send({ t: 'leave_match' }); exitToMenu(); break;
      case 'back-party': send(app.you < 0 ? { t: 'unspectate' } : { t: 'leave_match' }); exitToMenu(); break;

      case 'mix-sport': pickMix(el.dataset.sport, !!el.closest('#pMix')); break;
      case 'local-start': {
        const sport = $('#localSport').value;
        if ($('#localMode').value === 'tourney') { ltStart(); break; }
        if (SPORTS.includes(sport)) { app.sport = sport; saveProfile(); }
        if (sport === 'race') { Race.setup(); break; }
        startLocal({ kind: 'quick', diff: +$('#localDiff').value, size: +$('#localSize').value, sport, mode: sport === 'crazy' ? $('#localCrazy').value : '', venue: $('#localVenue').value });
        break;
      }
      case 'quick-cpu': startLocal({ kind: 'quick', diff: $('#diffSel') ? +$('#diffSel').value : 2, size: $('#cpuMode') ? +$('#cpuMode').value : 1, sport: pickedSport() }); break;
      case 'training': showPanel('<div class="panel train-pick"><h2>Entrenar</h2><button class="btn primary" data-act="tuto-start">🎓 Tutorial<small>Aprende todo en dos minutos</small></button><button class="btn" data-act="free-training">🏀 Pista libre<small>Practica sin reloj ni rival</small></button><button class="btn ghost" data-act="close">Cerrar</button></div>'); break;
      case 'free-training': hidePanel(); if (pickedSport() === 'race') { Race.setup(true); break; } startLocal({ kind: 'training', training: true, sport: pickedSport() }); break;
      case 'local-rematch': startLocal(app.local ? app.local.opts : { kind: 'quick', diff: 2 }); break;
      case 'exit-local': exitToMenu(); break;
      case 'tourney-cpu': ltStart(); break;
      case 'lt-play': ltPlay(); break;
      case 'lt-exit': app.lt = null; hidePanel(); showScreen('menu'); break;
      default: if (Game.acts[a]) Game.acts[a](el); break;
    }
  }
  function setMenuSubpage(page) {
    if (page === 'online') return setMenuPage('friends');
    const isHome = page === 'home';
    if ((app.menuPage || 'play') !== 'play') setMenuPage('play');
    const hc = $('#homeCard'); if (hc) hc.classList.toggle('hidden', !isHome);
    app.menuSub = page;
    document.querySelectorAll('[data-menu-subsection]').forEach((section) => {
      section.classList.toggle('hidden', section.dataset.menuSubsection !== page);
    });
    const menu = $('#menu');
    if (menu) menu.scrollTop = 0;
  }
  // Cada apartado es su propia pantalla. «Volver» lleva a la que lo contiene; las demás salen de la portada.
  const PARENT = { hq: 'clans', cards: 'friends', career: 'adventures', bosses: 'adventures', league: 'adventures', club: 'adventures', survival: 'adventures', clans: 'adventures', create: 'adventures', courts: 'create', circuits: 'create', forge: 'create', local: 'modes' };
  function setMenuPage(page) {
    if (!document.querySelector('[data-menu-section="' + page + '"]')) return;
    document.querySelectorAll('[data-menu-section]').forEach((section) => {
      section.classList.toggle('hidden', section.dataset.menuSection !== page);
    });
    document.querySelectorAll('[data-menu-page]').forEach((button) => {
      const active = button.dataset.menuPage === page;
      button.classList.toggle('active', active);
      button.setAttribute('aria-current', active ? 'page' : 'false');
    });
    app.menuPage = page;
    if (page === 'play') setMenuSubpage('home');
    if (page === 'pass') { if (Game.pass) Game.pass.open(); renderPass(); }
    if (page === 'friends') { renderRank(); refreshRanking(); }
    if (page === 'options') renderAccount();
    if (Game.pages[page]) Game.pages[page].render();
    if (page === 'player' && Game.shop) Game.shop.shown(); // las miniaturas solo se pintan con la tienda a la vista
    if (window.Scenes) Scenes.refresh($('#menu'));
    const menu = $('#menu');
    if (menu) menu.scrollTop = 0;
  }



  // ------------------------------------------------------------ bucle principal
  function startLoop() { if (!rafOn) { rafOn = true; last = performance.now(); requestAnimationFrame(frame); } }

  function getView(t) {
    if (app.mode === 'local' && app.local) {
      const L = app.local;
      return { s: Smooth.blend(L.engine.snapshot(L.g), L.was, 1 + L.acc / DT, L.sport === 'turbo'), info: Access.info(L.info, 0), you: 0, two: L.duo ? 1 : undefined, sport: L.sport, venue: L.venue, h2h: L.kind === 'career' ? careerRecord(L.opts.rival) : null, final: L.opts.final, skipHint: SKIP, t, cdSub: L.training ? L.opts.label || 'Entrenamiento' : (L.opts.label || (L.kind === 'tourney' ? 'Torneo' : '¡Suerte!')) };
    }
    if (app.mode === 'online' && app.disp && app.match) {
      return { s: app.disp, info: Access.info(app.match.players, app.you), you: app.you, sport: app.sport, venue: app.match.venue, h2h: app.h2h, final: app.match.final, skipHint: app.you < 0 ? ' ' : app.skipText || SKIP, t, cdSub: app.you < 0 ? 'Espectador' : app.match.label };
    }
    return null;
  }

  const pace = Smooth.pace();
  function frame(ts) {
    if (pace.skip(ts)) { requestAnimationFrame(frame); return; }
    const began = performance.now();
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    const t = ts / 1000; if (window.Light) Light.tick(); R.opts.group = !!app.party;
    if (app.screen === 'game') watchSpeed(dt);
    soundtrack();
    if (app.screen === 'game' || app.screen === 'race') showSignal(dt);
    if (app.screen === 'race') Race.frame(dt, t);
    else if (app.screen === 'game' && app.replay) drawReplay(dt, t);
    else if (app.screen === 'game') {
      if (R.fx.stop > 0) R.fx.stop -= dt; // golpe: todo se congela un instante
      if (app.mode === 'local') stepLocal(dt);
      else if (app.mode === 'online' && !(R.fx.stop > 0)) updateDisp(dt, t);
      const v = getView(t);
      if (v) {
        if (v.s.ph === 'play') app.flowT += dt; const fl = app.flow && app.flow[app.flow.length - 1]; if (fl && v.s.sc && (v.s.sc[0] !== fl[1] || v.s.sc[1] !== fl[2]) && app.flow.length < 200) app.flow.push([app.flowT, v.s.sc[0], v.s.sc[1]]); // para la gráfica del final
        $('#touch').classList.toggle('intro-active', !!v.s.intro);
        (v.sport === 'basketball' ? R : ENGINES[v.sport]).drawScene(ctx, v, dt);
        if (app.local && app.mode === 'local' && app.local.opts.drawWorld && !v.s.sp) { R.worldIn(ctx); app.local.opts.drawWorld(ctx, t); }
        if (v.sport === 'basketball') { touchLabels(v); footSounds(v, dt); } else { lastView = v; if (v.sport === 'volley') volleyLabels(v); else if (v.sport === 'turbo') turboLabel(v); else footLabels(v); referee(v.s); }
        const s = v.s, W = R.view.VW, H = R.view.VH; if (v.two) Duo.tick(s);
        Detail.final(s, v.sport, dt, app.paused || app.ended); heartbeat(s, dt); controlsHint(s, dt); R.viewIn(ctx);
        if (s.intro && !app.introSeen) { app.introSeen = true; R.sfx('door'); }
        if (!s.intro && app.introSeen === true) { app.introSeen = 1; if (app.local && app.local.opts.says) R.emote(1, app.local.opts.says[0]); }
        if (s.ph === 'countdown' && s.tp && !s.intro) {
          const n = Math.ceil(s.pt);
          if (n !== app.lastCd) { app.lastCd = n; if (n > 0) R.sfx('beep'); }
        } else app.lastCd = null;
        if (app.mode === 'online' && app.you < 0) {
          ctx.save(); ctx.font = '700 14px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.6)'; R.rr(ctx, W / 2 - 60, 70, 120, 22, 10); ctx.fill();
          ctx.fillStyle = '#ffd34d'; ctx.fillText('👁 ESPECTADOR', W / 2, 86); ctx.restore();
        }
        if (app.mode === 'local' && app.local.training && !app.local.opts.onStep && app.local.sport !== 'volley') {
          ctx.save(); ctx.font = '700 13px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.55)'; R.rr(ctx, W / 2 - 95, H - 30, 190, 22, 10); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText('ENTRENAMIENTO · R reiniciar', W / 2, H - 14); ctx.restore();
        }
      }
    } else if (app.screen === 'menu') {
      drawHome(dt, t);
      if (Game.pass) Game.pass.draw(t);
      const pg = Game.pages[app.menuPage]; if (pg && pg.draw) pg.draw(t, dt); if (app.menuPage !== 'clips' && window.ClipsUI && ClipsUI.view) ClipsUI.draw(t, dt); // clip abierto desde la portada o una ficha
      const hcv = $('#homeCv');
      if (hcv && hcv.offsetParent) { const look = Game.shop.previewLook(); R.drawPreview(hcv, look.char, app.team, t, app.animations, look.cust, { angle: 0.55 + Math.sin(t * 0.7) * 0.4 }); }
    }
    if (app.screen === 'menu' && Game.shop) { Game.shop.draw(t); if (window.Scenes) Scenes.draw(t * 1000); }
    if (pv.auto && !pv.drag) pv.angle += 0.72 * dt;
    busy += (Math.min(60, performance.now() - began) - busy) * 0.04;
    requestAnimationFrame(frame);
  }

  document.addEventListener('pointerdown', (e) => {
    const cv = e.target.closest && e.target.closest('canvas.rot-canvas, #prevCv');
    if (cv) { pv.drag = { x: e.clientX }; pv.auto = false; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
  });
  document.addEventListener('pointermove', (e) => { if (pv.drag) { pv.angle += (e.clientX - pv.drag.x) * 0.012; pv.drag.x = e.clientX; } });
  const endDrag = () => { pv.drag = null; };
  document.addEventListener('click', (e) => {
    const rot = e.target.closest && e.target.closest('[data-rot-step]');
    if (rot) { pv.angle += Number(rot.dataset.rotStep) * Math.PI / 4; pv.auto = false; return; }
    if (e.target.closest && e.target.closest('[data-rot-auto]')) pv.auto = !pv.auto;
  });
  document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
  // Puente para las pantallas que viven en su propio archivo (liga, jefes, club, creador...).
  const Game = window.Game = { tourneyTop, askAccount, onSign: [], onLeave: [() => { Courts.floorText = ''; }], app, $, esc, toast, api, send, R, showScreen, showPanel, hidePanel, pv, powerArt, slots: { html: savedSlotsHTML, bar: slotBarHTML, draw: drawSavedSlots, store: storeSlot, action: slotAction }, startLocal, exitToMenu, setMenuPage, setMenuSubpage, isNew, saveProfile, renderMenu, myInfo, rewardMatch, duoPush, duo, tourney: () => app.lt, ltAfterRace, firstMatch, playEvent, giveGoalReward, randOpp, acts: {}, pages: {} };
  // ------------------------------------------------------------------- inicio
  loadProfile();
  if (linkSport) { app.sport = linkSport; history.replaceState(null, '', '/' + location.search); }
  renderMenu();
  restoreAccount();
  fit();
  updateTouch();
  buildPickers();
  startLoop();

  // enlace de invitación ?party=CODE
  const q = new URLSearchParams(location.search).get('party');
  // Conectar desde el principio permite avisarte cuando alguien busca partido.
  if (!q) savedSeat();
  if (!q) connect().catch(() => retry()); // se puede jugar sin conexión
  if (q) {
    app.invited = true;
    const code = q.trim().toUpperCase().slice(0, 4);
    $('#codeIn').value = code;
    history.replaceState(null, '', location.pathname);
    if (code.length === 4) connect().then(() => send({ t: 'party_join', code })).catch(() => toast('No se pudo conectar con el servidor.'));
  }

  // API de diagnóstico disponible solo en ejecuciones E2E explícitas.
  if (new URLSearchParams(location.search).has('e2e')) {
    window.__HOOPSTARS_E2E__ = {
      game: () => app.local && app.local.g, tick: (sec) => { for (let i = 0; i < sec * 60; i++) { R.fx.stop = 0; stepLocal(DT); } }, startLocal: (extra) => startLocal(Object.assign({ sport: 'basketball', training: true, diff: 0, size: 1, kind: 'quick' }, extra)),
      app, R, setMenuPage, connect,
      state: () => ({ screen: app.screen, mode: app.mode, phase: app.local && app.local.g.phase, x: app.local && app.local.g.players[0].x }),
    };
  }
})();
