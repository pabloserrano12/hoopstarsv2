/* HoopStars V2 - menus, networking, controls and game loop */
(function () {
  'use strict';
  const { W, H, FLOOR, TEAMS, CHARS, DT } = Sim;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  // Detectar dispositivos táctiles antes de cualquier inicialización de pantallas.
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const KEYMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyW: 'w', KeyS: 's', KeyX: 'x', KeyZ: 'z', KeyK: 'z', KeyC: 'c', KeyV: 'pass' };
  const held = {}, touch = {}, lastTap = { l: 0, r: 0 };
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
      const options = Array.from(select.options);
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
  const app = {
    hubSection: 'look', name: '', char: 0, team: 0, sport: 'basketball', buildMode: 'preset', build: Sim.normalizeBuild(), animations: Sim.normalizeAnimations(),
    ws: null, myId: null, party: null, screen: 'menu', mode: null,
    match: null, you: -1, snap: null, disp: null, local: null, lt: null, paused: false, ended: false,
    lastIn: '', lastCd: null, muted: false, account: null, accountToken: '',
    shop: { coins: 0, owned: ['uniforms:classic', 'colors:team', 'shoes:court', 'characters:char-0', 'hair:fade', 'faces:clean', 'skin:skin-light', 'crowd:colors', 'shorts:classic', 'calls:two-0', 'calls:three-0', 'calls:dunk-0', 'calls:block-0', 'specials:stick', 'specials:bird', 'specials:catapult-bomb'], stats: { matches: 0, wins: 0, threes: 0, dunks: 0, blocks: 0 } },
    customization: Sim.normalizeCustomization(),
    shopCategory: 'uniforms', shopCallKind: 'two',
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
    const owned = Array.isArray(value.owned) ? value.owned.filter((id) => typeof id === 'string').slice(0, 500) : [];
    for (const basic of ['uniforms:classic', 'colors:team', 'shoes:court', 'characters:char-0', 'hair:fade', 'faces:clean', 'skin:skin-light', 'crowd:colors', 'shorts:classic', 'calls:two-0', 'calls:three-0', 'calls:dunk-0', 'calls:block-0', 'specials:stick', 'specials:bird', 'specials:catapult-bomb']) if (!owned.includes(basic)) owned.push(basic);
    if (value.unlockAll === true) {
      for (const category of ['uniforms', 'shorts', 'colors', 'shoes', 'characters', 'hair', 'faces', 'skin', 'crowd', 'builds', 'calls', 'specials']) {
        for (const item of Sim.SHOP_CATALOG[category]) {
          const key = category + ':' + item.id;
          if (!owned.includes(key)) owned.push(key);
        }
      }
    }
    return { coins: Math.max(0, Math.floor(Number(value.coins) || 0)), owned, stats: normalizedStats, unlockAll: value.unlockAll === true, booMode: value.booMode === true };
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
    if (event.e === 'score' && event.scorer === me) { s.points += event.pts || 0; if (event.goal) s.goals++; else { s.baskets++; if (event.three) s.threes++; if (event.dunk) s.dunks++; } }
    if ((event.e === 'block' && event.p === me) || (event.e === 'dunk_block' && event.blocker === me)) s.blocks++;
  }
  function recordShopEvent(event) {
    if (!event) return;
    recordPassEvent(event);
    if (isTouch) { const me = app.mode === 'online' ? app.you : 0; if (event.e === 'score') vibrate(event.scorer === me ? (event.dunk ? [30, 40, 60] : 35) : 12); else if (event.p === me && (event.e === 'block' || event.e === 'steal')) vibrate(28); }
    // Solo cuentan tus jugadas, no las del rival.
    let changed = false; const mine = app.mode === 'online' ? app.you : 0;
    if ((event.e === 'score' ? event.scorer : event.e === 'dunk_block' ? event.blocker : event.p) !== mine) return;
    if (event.e === 'score' && event.three) { app.shop.stats.threes++; changed = true; }
    if (event.e === 'score' && event.dunk) { app.shop.stats.dunks++; changed = true; }
    if (event.e === 'block' || event.e === 'dunk_block') { app.shop.stats.blocks++; changed = true; }
    if (changed) saveProfile();
  }
  function rewardMatch(won, key) {
    if (app.rewardGuard === key) return 0;
    app.rewardGuard = key;
    if (app.tracker) { app.progress.style = League.learn(app.progress.style, app.tracker); app.tracker = null; }
    app.shop.stats.matches++;
    if (won) app.shop.stats.wins++;
    app.shop.coins += won ? 120 : 45;
    const L = app.mode === 'local' ? app.local : null;
    const fresh = Goals.applyMatch(app.progress, { win: won, sport: (L ? L.sport : app.sport), stats: app.matchStats, hard: !!(L && L.diff >= 3), online: app.mode === 'online' });
    for (const a of fresh) giveGoalReward(a);
    if (fresh.length) setTimeout(() => toast('🏅 Logro: ' + fresh.map((a) => a.name).join(' · ')), 2600);
    const gained = Pass.applyMatch(app.pass, { win: won, sport: app.sport === 'football' || (app.local && app.mode === 'local' && app.local.sport === 'football') ? 'football' : 'basketball', stats: app.matchStats, crazy: !!(L ? L.opts.mode : app.match && app.match.mode), career: !!L && L.kind === 'career', online: app.mode === 'online' }, today());
    if (gained.bonus) { app.shop.coins += gained.bonus.coins; setTimeout(() => toast('🎯 ¡Las 3 misiones de hoy completadas! +' + gained.bonus.coins + ' monedas y +' + gained.bonus.xp + ' XP'), 3400); }
    app.matchStats = Pass.emptyStats(); app.lastXp = gained.xp;
    if (gained.done.length || gained.firstWin) toast((gained.firstWin ? '¡Primera victoria del día: XP doble! ' : '') + (gained.done.length ? '✅ Misión: ' + gained.done.join(' · ') : ''));
    saveProfile();
    return won ? 120 : 45;
  }

  function loadProfile() {
    try {
      const p = JSON.parse(localStorage.getItem('hoopstars.profile') || '{}');
      app.name = (p.name || '').slice(0, 14);
      app.sport = p.sport === 'football' ? 'football' : 'basketball';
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
      app.pass = Pass.normalize(p.pass); dropUnowned();
      app.progress = Goals.normalize(p.progress, app.shop.stats);
      if (app.buildMode === 'custom' && !app.shop.owned.includes('builds:my-build')) app.buildMode = 'preset';
    } catch (e) { /* ignore */ }
    if (!app.name) app.name = 'Jugador' + (100 + Math.floor(Math.random() * 900));
    // Las pruebas de Claude entran con ?claude y salen con ese nombre en el panel de visitas.
    if (new URLSearchParams(location.search).has('claude')) app.name = 'claude';
    R.setMuted(app.muted);
    // Código secreto de este dispositivo: permite llevar el historial entre amigos sin cuenta.
    try { app.gid = localStorage.getItem('hoopstars.gid') || ''; if (!app.gid) { app.gid = [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join(''); localStorage.setItem('hoopstars.gid', app.gid); } } catch (e) { /* sin almacenamiento no hay historial */ }
  }
  function saveProfile() {
    const customBuild = app.buildMode === 'custom';
    try { localStorage.setItem('hoopstars.profile', JSON.stringify({ name: app.name, char: app.char, team: app.team, sport: app.sport, buildMode: app.buildMode, build: app.build, animations: app.animations, muted: app.muted, shop: app.shop, customization: app.customization, saved: app.saved, slot: app.slot, pass: app.pass, progress: app.progress })); } catch (e) { /* ignore */ }
    send({ t: 'profile', name: app.name, char: app.char, team: app.team, customBuild, build: app.build, animations: app.animations, customization: app.customization });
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
    app.sport = profile.sport === 'football' ? 'football' : 'basketball';
    app.char = ((profile.char | 0) % CHARS.length + CHARS.length) % CHARS.length;
    app.team = ((profile.team | 0) % TEAMS.length + TEAMS.length) % TEAMS.length;
    app.buildMode = profile.buildMode === 'custom' ? 'custom' : 'preset';
    app.build = Sim.normalizeBuild(profile.build);
    app.animations = Sim.normalizeAnimations(profile.animations);
    app.muted = !!profile.muted;
    app.shop = normalizeShop(profile.shop);
    // Cuentas antiguas sin ranuras: se conservan las de este dispositivo.
    if (profile.saved) { app.saved = Sim.normalizeSavedPlayers(profile.saved); app.slot = validSlot(profile.slot); }
    if (profile.pass) app.pass = Pass.normalize(profile.pass);
    app.progress = Goals.normalize(profile.progress, app.shop.stats);
    dropUnowned();
    if (app.buildMode === 'custom' && !app.shop.owned.includes('builds:my-build')) app.buildMode = 'preset';
    app.customization = Sim.normalizeCustomization(profile.customization);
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
  function setMe(data) {
    app.account = { username: data.username };
    app.me = { username: data.username, createdAt: data.createdAt };
  }
  function signedIn(data) {
    setToken(data.token);
    setMe(data);
    applyAccountProfile(data.profile);
    renderMenu(); renderAccount(); refreshRanking();
  }
  async function restoreAccount() {
    try { app.server = await api('account/status'); } catch (e) { /* ignore */ }
    try { app.accountToken = localStorage.getItem('hoopstars.account.token') || ''; } catch (e) { /* ignore */ }
    if (app.accountToken) {
      try {
        const data = await api('account/profile');
        setMe(data); applyAccountProfile(data.profile); sendAuth();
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
  function openAccount(mode) {
    const register = mode === 'register';
    formPanel(register ? 'Crear cuenta' : 'Iniciar sesión',
      register ? 'Apunta tu contraseña: si la olvidas no se puede recuperar.' : '',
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

  // ------------------------------------------------------------- retos
  function giveGoalReward(goal) {
    app.shop.coins += goal.coins;
    const key = 'title:' + goal.title;
    if (goal.title && !app.pass.owned.includes(key)) app.pass.owned.push(key);
  }
  async function refreshRanking() {
    try { app.ranking = await api('ranking'); } catch (e) { app.ranking = null; }
    // El título de campeón dura la semana siguiente a ganar.
    if (app.ranking && app.account) {
      const key = 'title:weekly', has = app.pass.owned.includes(key);
      if (app.ranking.champion && !has) { app.pass.owned.push(key); saveProfile(); toast('👑 ¡Ganaste el ranking de la semana pasada! Título desbloqueado.'); }
      else if (!app.ranking.champion && has) { app.pass.owned = app.pass.owned.filter((k) => k !== key); dropUnowned(); saveProfile(); }
    }
    renderGoals();
  }
  function renderGoals() {
    const box = $('#goalsBody');
    if (!box) return;
    const p = app.progress;
    const rank = rankingHTML();
    const goals = '<div class="hub-panel"><h3>Logros <small>(' + p.done.length + '/' + Goals.ACHIEVEMENTS.length + ')</small></h3>' + Goals.ACHIEVEMENTS.map((a) => {
      const done = p.done.includes(a.id), value = Math.min(a.goal, p.stats[a.stat]);
      return '<div class="mission' + (done ? ' done' : '') + '"><div><b>' + (done ? '🏅 ' : '') + esc(a.name) + '</b><span>' + value + '/' + a.goal + '</span></div><p class="acc-note">' + esc(a.text) + ' · 🪙 ' + a.coins + (a.title ? ' + título «' + esc(Pass.BY_KEY['title:' + a.title].name) + '»' : '') + '</p><div class="pass-bar"><i style="width:' + Math.round(value / a.goal * 100) + '%"></i></div></div>';
    }).join('') + '</div>';
    box.innerHTML = rank + goals;
  }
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
      '<div class="rk-tabs">' + Object.entries(BOARDS).map(([k, v]) => '<button type="button" class="' + (k === tab ? 'on' : '') + '" data-act="rank-tab" data-tab="' + k + '">' + v[0] + '</button>').join('') + '</div>' +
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
  const rivalInfo = (r) => ({ name: r.name, char: r.char, team: r.team, size: r.size, tagline: r.tagline, customization: Sim.normalizeCustomization(r.look), animations: Sim.normalizeAnimations() });
  function renderCareer() {
    const box = $('#careerBody'); if (!box) return;
    const c = app.progress.career, dv = Career.division(c), d = Career.day(c), table = Career.table(c), pos = table.findIndex((x) => x.id === 0) + 1;
    const path = Career.DIVISIONS.map((x, i) => '<li class="' + (i === c.div ? 'now' : i <= c.best ? 'done' : 'locked') + '"><span>' + x.icon + '</span><b>' + x.name + '</b><small>' + (c.titles[x.id] ? '🏆 × ' + c.titles[x.id] : i <= c.best ? 'Alcanzada' : 'Bloqueada') + '</small></li>').join('');
    const head = '<div class="cr-head"><div><span>TEMPORADA ' + c.season + '</span><h2>' + dv.icon + ' ' + dv.name + '</h2></div><div class="cr-nums"><div><b>' + (d ? pos + 'º' : '—') + '</b><small>PUESTO</small></div><div><b>' + c.fans.toLocaleString('es-ES') + '</b><small>FANS</small></div><div><b>' + c.points + '</b><small>PUNTOS DE ENTRENO</small></div></div></div><ol class="cr-path">' + path + '</ol>';
    let next;
    if (c.done) {
      const last = c.div === Career.DIVISIONS.length - 1;
      next = '<div class="hub-panel cr-next cr-over"><div><span class="cr-kicker">FIN DE TEMPORADA</span><h3>' + (c.done.pos === 1 ? '🏆 ¡Campeón de la ' + dv.name + '!' : 'Has acabado ' + c.done.pos + 'º') + '</h3><p>' + (c.done.up ? 'Asciendes a la siguiente división. Allí los rivales son mucho mejores.' : last && c.done.pos === 1 ? 'Eres leyenda. ¿Puedes repetir? Tus rivales vuelven más fuertes.' : 'Suben los dos primeros. Entrena y vuelve a intentarlo.') + '</p>' +
        '<button class="btn primary" data-act="career-season">Empezar la temporada ' + (c.season + 1) + ' →</button></div></div>';
    } else {
      const r = dv.rivals[d], rec = c.record[Career.rivalIndex(c, d)], sponsor = Career.SPONSORS.find((x) => x.id === c.sponsor);
      next = '<div class="hub-panel cr-next"><canvas id="careerCv" width="260" height="330"></canvas><div><span class="cr-kicker">JORNADA ' + (d + 1) + ' DE ' + Career.DAYS + ' · ' + Sim.VENUES[r.venue].toUpperCase() + '</span><h3>' + esc(r.name) + '</h3><b class="cr-tag">' + r.tagline + '</b><p>' + r.bio + '</p><blockquote>«' + r.says[0] + '»</blockquote>' +
        '<ul class="cr-facts"><li>Nivel <b>' + '<span class="cr-level">' + [1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= r.diff ? 'on' : '') + '"></i>').join('') + '</span>' + '</b></li><li>Historial <b>' + (rec ? rec[0] + ' – ' + rec[1] : 'primera vez') + '</b></li><li>Premio <b>🪙 ' + r.coins + '</b></li><li>Objetivo <b>' + Career.objective(c).text + '</b> (+1 punto)</li></ul>' +
        (sponsor ? '<p class="cr-sponsor">' + sponsor.icon + ' Patrocina <b>' + sponsor.name + '</b>: ' + sponsor.text + '.</p><button class="btn primary big" data-act="career-play">JUGAR LA JORNADA →</button>'
          : '<p class="cr-sponsor"><b>Antes de empezar, elige patrocinador para la temporada:</b></p><div class="cr-sponsors">' + Career.SPONSORS.map((x) => '<button class="btn" data-act="career-sponsor" data-id="' + x.id + '"><b>' + x.icon + ' ' + x.name + '</b><small>' + x.text + '</small></button>').join('') + '</div>') + '</div></div>';
    }
    const rows = table.map((x, i) => '<tr class="' + (x.id === 0 ? 'me' : '') + (i < 2 ? ' up' : '') + '"><td>' + (i + 1) + '</td><td>' + (x.id ? esc(x.name) : esc(app.name || 'Tú')) + '</td><td>' + x.pj + '</td><td>' + x.g + '</td><td>' + x.p + '</td><td>' + (x.dif > 0 ? '+' : '') + x.dif + '</td><td><b>' + x.pts + '</b></td></tr>').join('');
    const league = '<div class="hub-panel"><h3>Clasificación</h3><table class="tbl cr-table"><tr><th>#</th><th>Jugador</th><th>PJ</th><th>G</th><th>P</th><th>DIF</th><th>PTS</th></tr>' + rows + '</table><p class="acc-note">' + (c.div < Career.DIVISIONS.length - 1 ? 'Los dos primeros ascienden. ' : '') + 'El campeón gana 🪙 ' + dv.prize + '.</p></div>';
    const gym = '<div class="hub-panel"><h3>Entrenamiento <small>' + c.points + (c.points === 1 ? ' punto' : ' puntos') + '</small></h3>' + Object.entries(Career.SKILLS).map(([k, s]) => {
      const lv = c.skills[k], cost = Career.trainCost(lv), max = lv >= Career.SKILL_MAX;
      return '<div class="cr-skill"><span>' + s.icon + '</span><div><b>' + s.name + ' ' + lv + '</b><small>' + s.text + '</small><div class="pass-bar"><i style="width:' + lv * 10 + '%"></i></div></div><button class="btn small" data-act="career-train" data-skill="' + k + '"' + (max || c.points < cost ? ' disabled' : '') + '>' + (max ? 'MÁX' : '+1 · ' + cost + ' pt') + '</button></div>';
    }).join('') + '<p class="acc-note">Solo mejora a tu jugador en la carrera. Ganas puntos con cada jornada.</p></div>';
    const news = '<div class="hub-panel"><h3>Noticias</h3>' + (c.news.length ? '<ul class="cr-news">' + c.news.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p class="acc-note">Nadie habla de ti todavía. Eso cambia hoy.</p>') + '</div>';
    box.innerHTML = head + next + '<div class="cr-grid">' + league + gym + news + '</div>';
  }
  function drawCareerRival(cv2, t) {
    const c = app.progress.career, r = Career.division(c).rivals[Career.day(c)]; if (!r) return;
    const p = rivalInfo(r); R.drawPreview(cv2, p.char, p.team, t, p.animations, p.customization, { angle: 0.5 + Math.sin(t * 0.7) * 0.4 });
  }
  function playCareer() {
    const c = app.progress.career, d = Career.day(c), r = Career.division(c).rivals[d];
    if (!r) return;
    const team = r.team === app.team ? (r.team + 1) % TEAMS.length : r.team;
    startLocal({ kind: 'career', rival: Career.rivalIndex(c, d), says: r.says, sport: 'basketball', size: 1, diff: r.diff, style: r.style, boost: Career.boostOf(c, d), venue: r.venue, opp: Object.assign(rivalInfo(r), { team }) });
  }
  function careerEnd(o) {
    const L = app.local, st = o.stats[0], out = Career.play(app.progress.career, { win: o.win, sc: o.sc, name: app.name, stats: st });
    if (!out) return;
    const before = app.pass.owned.includes('title:' + out.end?.title);
    giveGoalReward({ coins: out.coins, title: out.end ? out.end.title : '' });
    o.quote = [out.rival.name, L.opts.says[o.win ? 2 : 1]];
    o.reward += out.coins;
    o.extra = '<ul class="cr-gain"><li>🏋️ +' + out.points + ' entreno</li><li>📣 +' + out.fans + ' fans</li>' + (out.sponsor ? '<li>🤝 +' + out.sponsor + ' patrocinador</li>' : '') + '<li class="' + (out.objectiveDone ? 'ok' : 'no') + '">' + (out.objectiveDone ? '✔ ' : '✘ ') + out.objective + '</li></ul>' +
      (out.end ? '<p class="cr-end">' + (out.end.champion ? '🏆 ¡CAMPEÓN DE LA ' + out.end.division.name.toUpperCase() + '!' : 'Temporada terminada: ' + out.end.pos + 'º puesto') + (out.end.up ? ' · ¡ASCIENDES!' : '') + (out.end.title && !before ? '<br>Título «' + esc(Pass.BY_KEY['title:' + out.end.title].name) + '» desbloqueado' : '') + '</p>' : '');
    o.actions = '<button class="btn primary" data-act="career-open">Seguir la carrera →</button>';
    saveProfile(); renderMenu();
  }
  const myInfo = () => ({ name: app.name || 'Jugador', char: app.char, team: app.team, customBuild: app.buildMode === 'custom', build: app.build, animations: app.animations, customization: app.customization });

  // -------------------------------------------------------------- pantallas
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showScreen(name) {
    // Barrido con los colores del juego al entrar y salir de la pista. No bloquea nada: solo se ve.
    if (app.screen && app.screen !== name && (name === 'game' || app.screen === 'game') && !calm) {
      const w = $('#wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
    }
    app.screen = name;
    for (const id of ['menu', 'party', 'game']) $('#' + id).classList.toggle('hidden', id !== name);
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
    if (app.screen === 'game') { const o = $('#overlay'); o.innerHTML = html; o.classList.remove('hidden'); }
    else { const m = $('#modal'); m.innerHTML = html; m.classList.remove('hidden'); }
  }
  function hidePanel() {
    $('#overlay').classList.add('hidden'); $('#overlay').innerHTML = '';
    $('#modal').classList.add('hidden'); $('#modal').innerHTML = '';
    $('#overlay').classList.remove('replaying');
  }

  // El lienzo ocupa toda la ventana. `quality` baja si el dispositivo no llega a 45 fotogramas por segundo.
  // Si bajarla no acelera nada (hay móviles que se limitan solos a 30), se recupera la nitidez.
  let quality = 1, slowT = 0, slowN = 0, slowFps = 0, slowFixed = false;
  function fit() {
    const target = app.screen === 'game' ? cv : $('#bgCv'), w = window.innerWidth, h = window.innerHeight;
    const px = Math.min(window.devicePixelRatio || 1, Math.sqrt((app.screen === 'game' ? 2400000 : 1100000) / (w * h))) * quality;
    target.width = Math.round(w * px); target.height = Math.round(h * px);
    R.setView(w, h, px);
  }
  function watchSpeed(dt) {
    slowT += dt; slowN++;
    if (slowT < 2.5) return;
    const fps = slowN / slowT;
    if (!document.hidden && !slowFixed) {
      if (slowFps && fps < slowFps * 1.12) { quality = 1; slowFixed = true; fit(); }
      else if (fps < 45 && quality > 0.5) { quality = Math.max(0.5, quality - 0.25); slowFps = fps; fit(); }
      else slowFps = 0;
    }
    slowT = 0; slowN = 0;
  }
  window.addEventListener('resize', fit);

  // -------------------------------------------------------------------- menú
  // Recordatorio de la portada: ponerse nombre y entrar con cuenta. Se puede cerrar hasta la próxima visita.
  function renderHomeHint() {
    const box = $('#homeHint'); if (!box || !app.restored) return; // hasta saber si hay sesión, nada
    const newbie = !app.progress.tuto && !(app.shop.stats.matches > 2);
    const noName = /^Jugador\d*$/.test(app.name || 'Jugador'), noAccount = !app.account && !app.accountToken;
    const state = app.hintClosed || (!noName && !noAccount && !newbie) ? '' : (newbie ? 't' : '') + (noName ? 'n' : '') + (noAccount ? 'c' : '');
    if (box.dataset.state === state) return;
    box.dataset.state = state; box.classList.toggle('hidden', !state);
    box.innerHTML = !state ? '' : '<button class="hint-close" type="button" data-act="hint-close" aria-label="Cerrar">✕</button>' +
      (newbie ? '<b>🎓 ¿Es tu primera vez?</b><div class="hint-row"><button class="btn small primary" type="button" data-act="tuto-start">Aprender y ganar 200 🪙</button><button class="btn small" type="button" data-act="tuto-no">Ya sé jugar</button></div>' : '') +
      (noName ? '<b>👋 ¿Cómo te llamas?</b><form id="hintForm"><input id="hintName" maxlength="14" placeholder="Tu apodo" autocomplete="off" aria-label="Tu apodo"><button class="btn small primary" type="submit">Guardar</button></form>' : '') +
      (noAccount && !newbie ? '<b>' + (noName ? 'Y no pierdas tu progreso' : '💾 No pierdas tu progreso') + '</b><div class="hint-row"><button class="btn small" type="button" data-act="account-login">Iniciar sesión</button><button class="btn small" type="button" data-act="account-register">Crear cuenta</button></div>' : '') +
      '<small>Usa un apodo, no tu nombre real. El creador del juego ve tu apodo, tu país y cuándo juegas.</small>';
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
      accountBar.innerHTML = app.account
        ? '<span class="account-name">👤 ' + esc(app.account.username) + '</span><button class="btn small ghost" data-act="account-open">Mi cuenta</button>'
        : '<button class="btn small" data-act="account-register">Crear cuenta</button><button class="btn small ghost" data-act="account-login">Iniciar sesión</button>';
    }
    renderHomeHint();
    renderHub();
    renderPass();
    $('#muteBtn').textContent = app.muted ? '🔇 Sonido' : '🔊 Sonido';
    R.booMode = !!(app.shop && app.shop.booMode);
    const hn = $('#homeName'), hs = $('#homeStats');
    if (hn) hn.textContent = String(app.name || 'Jugador').toUpperCase();
    if (hs && app.shop) {
      const s = app.shop.stats || {};
      const cell = (n, l) => '<div><b>' + (n || 0) + '</b><span>' + l + '</span></div>';
      hs.innerHTML = cell(s.wins, 'VICTORIAS') + cell(s.threes, 'TRIPLES') + cell(s.dunks, 'MATES') + cell(s.blocks, 'TAPONES') + '<div class="coins"><b>' + app.shop.coins + '</b><span>MONEDAS</span></div>';
    }
    const srcSel = $('#localSport');
    if (srcSel && !app._sportSynced) { app._sportSynced = true; srcSel.value = app.sport; const dv = $('#localSportValue'); const op = srcSel.options[srcSel.selectedIndex]; if (dv && op) dv.textContent = op.textContent.trim(); }
    const sportLabel = app.sport === 'football' ? 'fútbol' : 'baloncesto';
    const cpuQuickBtn = $('#cpuQuickBtn'), cpuModeEl = $('#cpuMode');
    if (cpuQuickBtn) cpuQuickBtn.textContent = (app.sport === 'football' ? '⚽ ' : '🏀 ') + (cpuModeEl && +cpuModeEl.value === 2 ? 'Partida rápida 2v2 vs CPU' : 'Partida rápida vs CPU') + ' · ' + sportLabel;
  }
  function shopArtwork(category, item) {
    const color = /^#[\da-f]{6}$/i.test(item.accent) ? item.accent : '#9fb2da';
    const svg = (art) => '<svg class="shop-art" viewBox="0 0 100 76" aria-hidden="true">' + art + '</svg>';
    if (category === 'specials' && item.id === 'stick') return svg(
      '<path d="M50 67 43 12m4 37L24 25m25 14 24-22M47 48 30 63m18-15 20 15" fill="none" stroke="' + color + '" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M23 23c-9-10 2-17 11-10m36-1c9-8 18 2 10 10M42 8c0-11 16-11 16 0" fill="none" stroke="#adffb5" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="50" cy="12" r="13" fill="none" stroke="#e8ffcf" stroke-width="2" opacity=".8"/>'
    );
    if (category === 'specials' && item.id === 'bird') return svg(
      '<path d="M50 58c-12-16-23-23-36-25 8-5 18-5 27 1-3-10-10-17-20-20 15-1 27 6 34 19 7-13 19-20 34-19-10 3-17 10-20 20 9-6 19-6 27-1-13 2-24 9-36 25Z" fill="' + color + '" stroke="#ecffff" stroke-width="2"/>' +
      '<path d="M50 58v12m-12 0h24" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="50" cy="40" r="27" fill="none" stroke="#baf7ff" stroke-width="2" opacity=".65"/>'
    );
    if (category === 'specials' && item.id === 'catapult-bomb') return svg(
      '<path d="m22 63 17-28m-17 28h55M39 35l17 28m-17-28 33-19" fill="none" stroke="' + color + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="39" cy="35" r="8" fill="#ffe5aa" stroke="#fff" stroke-width="2"/><path d="M72 16 84 8m-11 14 16-2" stroke="#fff2b0" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="74" cy="14" r="13" fill="none" stroke="#ffb365" stroke-width="2" opacity=".8"/>'
    );
    if (category === 'specials') {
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
    if (category === 'uniforms') return svg(
      '<path d="m34 8 10 6h12l10-6 21 12-10 18-11-6v35H34V32l-11 6-10-18L34 8Z" fill="' + color + '" stroke="#f4f6ff" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="m43 14 7 8 7-8M35 31l9 5m21-5-9 5M37 43h26M37 48h4m18 0h4" fill="none" stroke="#f4f6ff" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M46 26h8l-4 5-4-5Z" fill="#141b3f"/><path d="M47 54h6" stroke="#141b3f" stroke-width="2"/>'
    );
    if (category === 'shorts') return svg(
      '<path d="M26 8h48l-4 59H52l-2-26-3 26H30L26 8Z" fill="' + color + '" stroke="#f4f6ff" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M27 17h46M50 18v23M33 53h12m10 0h12" fill="none" stroke="#f4f6ff" stroke-width="2.3" stroke-linecap="round"/>' +
      '<path d="M32 13h8m20 0h8M32 60h10m16 0h9" stroke="#141b3f" stroke-width="2.5" stroke-linecap="round"/>'
    );
    if (category === 'shoes') return svg(
      '<path d="M18 45c8 0 14-7 18-18l8 3c4 11 11 16 24 19l11 3c5 2 7 5 7 10v4H19c-6 0-9-3-9-8s3-13 8-13Z" fill="' + color + '" stroke="#f4f6ff" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M10 61c9 3 22 2 38 1 14-1 27 0 38 2v4H18c-5 0-8-2-8-7Z" fill="#eaf0ff" stroke="#1b2449" stroke-width="1.6"/>' +
      '<path d="m34 35 15 6m-17-1 14 6m-17-1 13 6m-6-15 5-4m3 8 5-4m2 8 5-4" stroke="#182044" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M18 53h12m31 1 7 3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'
    );
    if (category === 'colors') return svg(
      '<circle cx="50" cy="38" r="29" fill="#171d42" stroke="#e8edff" stroke-width="2"/>' +
      '<path d="M50 9a29 29 0 0 1 0 58V9Z" fill="' + color + '"/><path d="M50 9a29 29 0 0 0 0 58V9Z" fill="#fff" opacity=".92"/>' +
      '<circle cx="50" cy="38" r="7" fill="#141a3b"/><path d="M20 70h60" stroke="' + color + '" stroke-width="3" stroke-linecap="round"/>'
    );
    if (category === 'calls') return svg(
      '<path d="M15 12h70a6 6 0 0 1 6 6v34a6 6 0 0 1-6 6H49L32 69V58H15a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6Z" fill="#131a3c" stroke="' + color + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M24 39h5m5-9v18m7-24v30m7-18h5m7-9v18m7-24v30m7-18h5" stroke="' + color + '" stroke-width="3" stroke-linecap="round"/>'
    );
    if (category === 'characters' || category === 'hair' || category === 'faces' || category === 'skin') return svg(
      '<path d="M20 70c2-16 13-25 30-25s28 9 30 25" fill="' + (category === 'skin' ? color : '#25315e') + '" stroke="#f4f6ff" stroke-width="2"/>' +
      '<ellipse cx="50" cy="31" rx="20" ry="23" fill="' + (category === 'characters' || category === 'skin' ? color : '#d69d72') + '" stroke="#f4f6ff" stroke-width="2"/>' +
      '<path d="M30 29c1-16 10-24 21-24 13 0 19 10 19 23-5-5-9-8-18-8-8 0-14 3-22 9Z" fill="#22203a"/>' +
      '<path d="M40 33h3m14 0h3m-16 10q6 5 12 0" fill="none" stroke="#1b203a" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M32 67q18-12 36 0" fill="none" stroke="' + color + '" stroke-width="4"/>'
    );
    if (category === 'crowd') return svg(
      '<path d="M11 67c1-13 8-20 18-20s17 7 18 20M53 67c1-13 8-20 18-20s17 7 18 20" fill="' + color + '" stroke="#f4f6ff" stroke-width="2"/>' +
      '<circle cx="29" cy="32" r="11" fill="#d69d72" stroke="#f4f6ff" stroke-width="2"/><circle cx="71" cy="32" r="11" fill="#e7b98b" stroke="#f4f6ff" stroke-width="2"/>' +
      '<path d="M20 28 29 16l9 12m24 0 9-12 9 12" fill="none" stroke="' + color + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M45 20v32m-6-5 6 6 6-6" fill="none" stroke="#f4f6ff" stroke-width="2.5" stroke-linecap="round"/>'
    );
    return svg(
      '<path d="M50 8 73 21v34L50 68 27 55V21L50 8Z" fill="#1e2851" stroke="' + color + '" stroke-width="3"/>' +
      '<path d="M39 25c15 0 15 26 0 26m22-26c-15 0-15 26 0 26m-22-13h22m-19-9h16m-16 18h16" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linecap="round"/>'
    );
  }
  function isShopItemEquipped(category, id, item) {
    if (category === 'uniforms') return app.customization.jersey === id;
    if (category === 'shorts') return app.customization.shorts === id;
    if (category === 'colors') return app.customization.accent === (Sim.SHOP_CATALOG.colors.find((item) => item.id === id) || {}).accent;
    if (category === 'shoes') return app.customization.shoes === id;
    if (category === 'characters') return app.char === Number(id.replace('char-', '') || 0);
    if (category === 'calls') return (app.customization.calls[item.callKind] || []).includes(item.callIndex);
    if (category === 'hair') return app.customization.hairStyle === id;
    if (category === 'faces') return app.customization.face === id;
    if (category === 'skin') return app.customization.skin === (Sim.SHOP_CATALOG.skin.find((item) => item.id === id) || {}).value;
    if (category === 'crowd') return app.customization.crowd === id;
    if (category === 'builds') return app.buildMode === 'custom';
    if (category === 'specials') return app.customization.special === id;
    if (category === 'effects') return app.animations.pack === id;
    return false;
  }
  function shopItemRequirementMet(category, item) {
    if (item.price === 0 || item.requirement === 'Incluido') return true;
    const s = app.shop.stats, id = item.id;
    if (category === 'effects') {
      const m = /^(\d+)\s+(\S+)/.exec(item.requirement || ''), stat = m && { victorias: 'wins', triples: 'threes', mates: 'dunks', bloques: 'blocks', bloqueos: 'blocks' }[m[2]];
      return !!stat && s[stat] >= Number(m[1]);
    }
    if (app.shop.unlockAll) return true;
    if (category === 'uniforms') return id === 'striped' ? s.threes >= 0 : id === 'split' ? s.wins >= 5 : id === 'galaxy' ? s.dunks >= 10 : s.wins >= 20;
    if (category === 'colors') return id === 'cyan' ? s.wins >= 3 : id === 'pink' ? s.threes >= 5 : id === 'lime' ? s.blocks >= 8 : s.wins >= 15;
    if (category === 'shoes') return id === 'sky' ? s.dunks >= 5 : id === 'fire' ? s.wins >= 8 : s.dunks >= 12;
    if (category === 'characters') return id === 'char-0' || s.wins >= (Number(id.replace('char-', '') || 0) < 4 ? 3 : 12);
    if (category === 'hair') return id === 'afro' ? s.wins >= 3 : id === 'mohawk' ? s.wins >= 5 : id === 'curls' ? s.wins >= 8 : s.wins >= 12;
    if (category === 'faces') return id === 'shades' ? s.threes >= 5 : id === 'paint' ? s.wins >= 8 : id === 'beard' ? s.wins >= 10 : s.wins >= 15;
    if (category === 'skin') return s.wins >= ({ 'skin-sand': 2, 'skin-copper': 4, 'skin-umber': 6, 'skin-deep': 10 }[id] || 0);
    if (category === 'crowd') return ({ ultras: 25, mascots: 50, packed: 75, superfans: 100 }[id] || 0) <= s.wins;
    if (category === 'shorts') return id === 'striped' ? s.wins >= 5 : s.wins >= 12;
    if (category === 'calls') {
      const stat = { two: 'wins', three: 'threes', dunk: 'dunks', block: 'blocks' }[item.callKind];
      return !!stat && s[stat] >= item.callIndex * 2;
    }
    if (category === 'builds') return s.wins >= 60;
    return true;
  }
  const pv = { angle: 0.35, auto: true, drag: null, football: false };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pvsport]'); if (!b) return; pv.football = b.dataset.pvsport === 'football'; $$('[data-pvsport]').forEach((x) => x.classList.toggle('on', x === b)); });
  function previewLook() {
    const cust = JSON.parse(JSON.stringify(app.customization));
    let char = app.char;
    if (app.standsDraft) cust.stands = Sim.normalizeStands(app.standsDraft);
    const T = app.tryOn;
    if (T) {
      const item = findItem(T.category, T.id);
      if (item) {
        if (T.category === 'crowd') cust.crowd = T.id;
        if (T.category === 'effects') cust.packPreview = T.id;
        if (T.category === 'uniforms') cust.jersey = T.id;
        if (T.category === 'shorts') cust.shorts = T.id;
        if (T.category === 'colors') cust.accent = item.accent;
        if (T.category === 'shoes') cust.shoes = T.id;
        if (T.category === 'characters') char = Number(T.id.replace('char-', '') || 0);
        if (T.category === 'hair') { cust.hairStyle = T.id; cust.hair = item.accent; }
        if (T.category === 'faces') cust.face = T.id;
        if (T.category === 'skin') cust.skin = item.value;
      }
    }
    return { char, cust };
  }
  function shopActionHTML() {
    const T = app.tryOn;
    if (!T) return '<p class="shop-hint">Pulsa un artículo para probártelo antes de comprarlo.</p>';
    const item = (Sim.SHOP_CATALOG[T.category] || []).find((x) => x.id === T.id);
    if (!item) return '';
    const owned = app.shop.owned.includes(T.category + ':' + T.id);
    const equipped = isShopItemEquipped(T.category, T.id, item);
    const ready = shopItemRequirementMet(T.category, item);
    let label, dis = false;
    if (equipped) { label = '✓ Equipado'; dis = true; }
    else if (owned) label = 'Equipar';
    else if (!ready) { label = '🔒 ' + item.requirement; dis = true; }
    else label = 'Comprar · ' + item.price + ' monedas';
    return '<div class="try-name">Probando: <b>' + esc(item.name) + '</b></div><button type="button" class="btn primary" data-shop-action' + (dis ? ' disabled' : '') + '>' + esc(label) + '</button>';
  }
  function rotControlsHTML() {
    return '<div class="rot-controls"><button type="button" class="mini" data-rot-step="-1" aria-label="Girar a la izquierda">⟲</button><button type="button" class="mini" data-rot-auto aria-label="Giro automático">⟳ auto</button><button type="button" class="mini" data-rot-step="1" aria-label="Girar a la derecha">⟳</button></div><small class="rot-hint">Arrastra para girar al personaje</small>';
  }
  // ======================================================================= HOOP PASS
  const today = () => Pass.dayKey(new Date());
  function dropUnowned() {
    for (const key of Sim.PASS_KEYS) if (app.customization[key] && !app.pass.owned.includes(key + ':' + app.customization[key])) app.customization[key] = '';
  }
  const rewardText = (r) => (r.coins ? '+' + r.coins + ' monedas' : r.xp ? '+' + r.xp + ' XP' : r.item.name);
  const rewardArt = (r) => '<canvas class="pass-ico" width="120" height="120" data-reward="' + (r.coins ? 'coins' : r.xp ? 'xp' : r.chest ? 'chest' : r.item.key) + '"></canvas>';
  function updatePassBadge() {
    const dot = $('#passDot'); if (dot) dot.classList.toggle('hidden', !(Pass.canClaimDaily(app.pass, today()) || Pass.claimable(app.pass).length));
  }
  function renderPass() {
    updatePassBadge();
    const body = $('#passBody'); if (!body) return;
    const pass = app.pass, day = today(), lvl = Pass.level(pass), open = Pass.seasonOpen(day), pending = Pass.claimable(pass);
    const into = lvl >= Pass.LEVELS ? Pass.LEVEL_XP : pass.xp % Pass.LEVEL_XP;
    const bar = (v, max) => '<div class="pass-bar"><i style="width:' + Math.min(100, v / max * 100) + '%"></i></div>';
    const head = '<div class="hub-panel pass-head"><span>TEMPORADA 1 · ' + Pass.SEASON.name.toUpperCase() + '</span><h2>HOOP PASS</h2><p>' + (open ? '⏳ Quedan ' + Pass.daysLeft(day) + ' días' : 'Temporada terminada') + '</p>' +
      '<div class="pass-level"><b>Nivel ' + lvl + '</b><span>' + (lvl >= Pass.LEVELS ? '¡Completado!' : into + ' / ' + Pass.LEVEL_XP + ' XP') + '</span></div>' + bar(into, Pass.LEVEL_XP) + '</div>';
    const ready = Pass.canClaimDaily(pass, day), pos = (ready ? pass.streak : pass.streak - 1) % 7;
    const days = Pass.CALENDAR.map((r, i) => '<div class="day' + (i < pos || (!ready && i === pos) ? ' done' : '') + (ready && i === pos ? ' today' : '') + '"><small>DÍA ' + (i + 1) + '</small>' + rewardArt(r) + '<b>' + (r.chest ? 'Cofre' : r.coins ? r.coins : r.xp + ' XP') + '</b></div>').join('');
    const daily = '<div class="hub-panel"><h3>Recompensa diaria</h3><div class="days">' + days + '</div><button type="button" class="btn primary" data-pass="daily"' + (ready ? '' : ' disabled') + '>' + (ready ? '🎁 Reclamar' : '✓ Vuelve mañana') + '</button><p class="hint">Si fallas un día no pierdes el progreso. El cofre del día 7 trae un objeto que solo sale ahí.</p></div>';
    const missions = '<div class="hub-panel"><h3>Misiones de hoy</h3>' + Pass.missionState(pass, day).map((m) => '<div class="mission' + (m.value >= m.goal ? ' done' : '') + '"><div><b>' + m.text + '</b><span>' + (m.value >= m.goal ? '✓ Completada' : m.value + '/' + m.goal + ' · +' + Pass.MISSION_XP + ' XP') + '</span></div>' + bar(m.value, m.goal) + '</div>').join('') + '<p class="hint">Primera victoria del día: XP doble en ese partido. El entrenamiento no da XP.</p></div>';
    const track = Pass.TRACK.map((r, i) => {
      const n = i + 1, reward = typeof r === 'string' ? { item: Pass.BY_KEY[r] } : r, claimed = pass.claimed.includes(n), can = pending.includes(n);
      return '<div class="tier' + (claimed ? ' done' : can ? ' can' : ' locked') + (reward.item ? ' rare' : '') + '"><small>NIVEL ' + n + '</small>' + rewardArt(reward) + '<b>' + rewardText(reward) + '</b>' +
        (can ? '<button type="button" class="btn small primary" data-pass="level" data-n="' + n + '">Reclamar</button>' : '<span>' + (claimed ? '✓' : '🔒') + '</span>') + '</div>';
    }).join('');
    const tiers = '<div class="hub-panel"><h3>Premios del pase</h3>' + (pending.length > 1 ? '<button type="button" class="btn primary" data-pass="all">Reclamar todo (' + pending.length + ')</button>' : '') + '<div class="tiers">' + track + '</div></div>';
    const mine = Object.entries(Pass.SLOTS).map(([slot, label]) => {
      const list = Pass.ITEMS.filter((it) => it.slot === slot && pass.owned.includes(it.key));
      return list.length ? '<h4>' + label + '</h4><div class="mine">' + list.map((it) => '<button type="button" class="mine-item' + (app.customization[slot] === it.id ? ' on' : '') + '" data-pass="equip" data-key="' + it.key + '">' + rewardArt({ item: it }) + '<b>' + it.name + '</b><span>' + (app.customization[slot] === it.id ? '✓ Puesto' : 'Usar') + '</span></button>').join('') + '</div>' : '';
    }).join('');
    const own = '<div class="hub-panel"><h3>Mis exclusivos <small>(' + pass.owned.length + '/' + Pass.ITEMS.length + ')</small></h3><canvas id="passPv" width="320" height="340"></canvas>' + (mine || '<p class="hint">Aún no tienes ninguno. Reclama tu recompensa diaria y juega para subir de nivel.</p>') + '</div>';
    const scroll = ($('#passBody .tiers') || {}).scrollLeft;
    body.innerHTML = head + daily + missions + tiers + own;
    for (const cv of body.querySelectorAll('.pass-ico')) {
      const key = cv.dataset.reward;
      Cosmetics.icon(cv, key === 'coins' ? { coins: 1 } : key === 'xp' ? { xp: 1 } : key === 'chest' ? { chest: 1 } : Pass.BY_KEY[key]);
    }
    const tr = body.querySelector('.tiers'); tr.scrollLeft = scroll != null ? scroll : Math.max(0, ((pending[0] || lvl + 1) - 1) * 118 - 40);
  }
  function takeReward(r) {
    if (!r) return;
    if (r.coins) app.shop.coins += r.coins;
    toast('🎁 ' + rewardText(r) + (r.item ? ' — ¡ya puedes usarlo!' : ''));
    R.sfx('win');
  }
  function passAction(el) {
    const a = el.dataset.pass;
    if (a === 'daily') takeReward(Pass.claimDaily(app.pass, today()));
    else if (a === 'level') takeReward(Pass.claimLevel(app.pass, +el.dataset.n));
    else if (a === 'all') { const list = Pass.claimable(app.pass); for (const n of list) { const r = Pass.claimLevel(app.pass, n); if (r.coins) app.shop.coins += r.coins; } toast('🎁 ' + list.length + ' premios reclamados.'); R.sfx('win'); }
    else if (a === 'equip') { const it = Pass.BY_KEY[el.dataset.key]; app.customization[it.slot] = app.customization[it.slot] === it.id ? '' : it.id; }
    saveProfile(); renderMenu();
  }
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-pass]'); if (el && !el.disabled) passAction(el); });
  function drawPassPreview(t) {
    const cv = $('#passPv'); if (!cv || !cv.offsetParent) return;
    const look = app.customization;
    R.drawPreview(cv, app.char, app.team, t, app.animations, look, { angle: 0.4 });
    const ctx = cv.getContext('2d');
    if (look.pet) Cosmetics.pet(ctx, look.pet, 265, 305, t, -1, 1.7);
    if (look.ball || look.trail) {
      const pts = Array.from({ length: 10 }, (_, i) => { const u = t * 2 - (9 - i) * 0.12; return { x: 55 + Math.sin(u) * 25, y: 150 + Math.cos(u * 1.3) * 60 }; }), head = pts[9];
      if (look.trail) Cosmetics.trail(ctx, look.trail, pts, 1.2);
      ctx.save(); ctx.translate(head.x, head.y); if (!Cosmetics.ball(ctx, look.ball, 18, t)) { ctx.fillStyle = '#f58220'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); } ctx.restore();
    }
    if (look.title || look.frame) Cosmetics.nameTag(ctx, app.name || 'Jugador', 160, 36, look, 1.3);
  }

  // ======================================================================= JUGADORES GUARDADOS
  function validSlot(i) { return Number.isInteger(i) && app.saved[i] ? i : null; }
  const currentPlayer = () => Sim.normalizePlayer({ name: app.name, char: app.char, team: app.team, buildMode: app.buildMode, build: app.build, animations: app.animations, customization: app.customization });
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
    app.slot = i; app.tryOn = null;
    $('#nameIn').value = app.name;
    saveProfile(); renderMenu();
    return true;
  }
  function slotAction(action, i) {
    const p = app.saved[i];
    if (action === 'save') { if (!p || confirm('¿Reemplazar «' + p.name + '» por tu jugador actual?')) storeSlot(i); }
    else if (action === 'use') { if (loadSlot(i)) toast('Ahora juegas con ' + p.name + '.'); }
    else if (action === 'edit') { if (loadSlot(i)) { app.hubSection = 'look'; app.shopCategory = 'uniforms'; renderHub(); toast('Cambia lo que quieras y pulsa «Guardar cambios».'); } }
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

  // ======================================================================= MI JUGADOR (hub de 6 secciones)
  const HUB = [
    { id: 'saved', label: 'Mis jugadores', icon: '💾', groups: [] },
    { id: 'look', label: 'Ropa y apariencia', icon: '👕', groups: [['uniforms', 'Camisetas'], ['shorts', 'Pantalones'], ['shoes', 'Zapatillas'], ['colors', 'Colores'], ['hair', 'Pelo'], ['faces', 'Cara'], ['skin', 'Piel'], ['characters', 'Personaje']] },
    { id: 'stands', label: 'Grada', icon: '🏟️', groups: [['crowd', 'Público']] },
    { id: 'fx', label: 'Efectos', icon: '✨', groups: [['effects', 'Estilo de explosión']] },
    { id: 'voice', label: 'Comentarista', icon: '🎙️', groups: [['calls', 'Frases']] },
    { id: 'team', label: 'Identidad del equipo', icon: '🛡️', groups: [] },
    { id: 'skills', label: 'Habilidades', icon: '⚡', groups: [['builds', 'Mi build'], ['specials', 'Poderes']] },
  ];
  const CATEGORY_LABEL = { uniforms: 'Camiseta', shorts: 'Pantalón', shoes: 'Zapatillas', colors: 'Color', hair: 'Pelo', faces: 'Cara', skin: 'Piel', characters: 'Personaje', crowd: 'Público', effects: 'Efecto', calls: 'Frase', builds: 'Build', specials: 'Poder' };
  const SWATCHES = ['#ff4d4d', '#ff8a1a', '#ffd34d', '#4be07a', '#36c9ff', '#4d6bff', '#b67cff', '#ff5fb0', '#ffffff', '#1b1f3a'];
  const effectItems = () => Sim.ANIMATION_PACKS.map((p) => ({ id: p.id, name: p.name, category: 'effects', price: p.price, requirement: p.requirement, accent: p.accent, icon: p.icon, desc: p.desc, rarity: p.rarity }));
  const catalogItems = (category) => category === 'effects' ? effectItems() : (Sim.SHOP_CATALOG[category] || []);
  const findItem = (category, id) => catalogItems(category).find((x) => x.id === id);
  const isOwned = (category, id) => app.shop.unlockAll || app.shop.owned.includes(category + ':' + id) || (category === 'effects' && app.shop.owned.includes(id));
  function itemName(category, predicate) { const it = catalogItems(category).find(predicate); return it ? it.name : '—'; }
  function refreshShopViews() {
    renderHub();
    if (!$('#modal').classList.contains('hidden') && app.screen !== 'game') openShop();
  }
  function hubCardHTML(category, item) {
    const owned = isOwned(category, item.id), equipped = isShopItemEquipped(category, item.id, item);
    const ready = shopItemRequirementMet(category, item), previewing = app.tryOn && app.tryOn.category === category && app.tryOn.id === item.id;
    const state = equipped ? '<span class="state st-eq">✓ EQUIPADO</span>' : owned ? '<span class="state st-own">DESBLOQUEADO</span>' : '<span class="state st-lock">🔒 ' + (ready ? item.price + ' monedas' : esc(item.requirement)) + '</span>';
    const art = category === 'effects' ? '<span class="fx-art" style="--c:' + item.accent + '">' + item.icon + '</span>' : shopArtwork(category, item);
    return '<button type="button" class="shop-card hub-card' + (equipped ? ' selected' : '') + (previewing ? ' previewing' : '') + (owned ? '' : ' locked') + '" style="--shop-accent:' + item.accent + '" data-shop-category="' + category + '" data-shop-item="' + item.id + '">' +
      '<span class="shop-art-wrap">' + art + '</span><b>' + esc(item.name) + '</b>' + (item.desc ? '<span class="shop-description">' + esc(item.desc) + '</span>' : '') + state + '</button>';
  }
  function hubActionHTML() {
    const T = app.tryOn;
    if (!T) return '<span class="hint">Pulsa un elemento para verlo en tu jugador antes de equiparlo.</span>';
    const item = findItem(T.category, T.id); if (!item) return '';
    const owned = isOwned(T.category, T.id), equipped = isShopItemEquipped(T.category, T.id, item), ready = shopItemRequirementMet(T.category, item);
    let label, dis = false;
    if (T.category === 'calls') label = equipped ? 'Quitar frase' : owned ? 'Añadir frase' : !ready ? '🔒 ' + item.requirement : 'Desbloquear · ' + item.price + ' monedas';
    else if (equipped && T.category === 'specials') label = 'Quitar poder';
    else if (equipped) { label = '✓ Equipado'; dis = true; }
    else if (owned) label = 'Equipar';
    else if (!ready) { label = '🔒 ' + item.requirement; dis = true; }
    else label = 'Desbloquear · ' + item.price + ' monedas';
    return '<span class="try-name">Viendo: <b>' + esc(item.name) + '</b> · ' + CATEGORY_LABEL[T.category] + '</span><button type="button" class="btn primary small" data-shop-action' + (dis ? ' disabled' : '') + '>' + esc(label) + '</button><button type="button" class="btn ghost small" data-hub-cancel>Cancelar vista</button>';
  }
  const swatchRow = (attr, current, extra) => '<div class="swatches">' + (extra || '') + SWATCHES.map((c) => '<button type="button" class="swatch' + (current === c ? ' on' : '') + '" style="background:' + c + '" ' + attr + '="' + c + '" aria-label="Color ' + c + '"></button>').join('') + '</div>';
  const standSwatches = (key, current, none) => '<div class="swatches"><button type="button" class="swatch team' + (current === none.val ? ' on' : '') + '" data-stand-color="' + key + '" data-val="' + none.val + '">' + none.label + '</button>' + SWATCHES.map((c) => '<button type="button" class="swatch' + (current === c ? ' on' : '') + '" style="background:' + c + '" data-stand-color="' + key + '" data-val="' + c + '" aria-label="Color ' + c + '"></button>').join('') + '</div>';
  const seg = (key, current, opts) => '<div class="seg">' + opts.map(([v, l]) => '<button type="button" class="' + (current === v ? 'on' : '') + '" data-stand="' + key + '" data-val="' + v + '">' + l + '</button>').join('') + '</div>';
  function hubSectionBody(sec) {
    const cust = app.customization;
    if (sec.id === 'saved') return savedSlotsHTML();
    if (sec.id === 'team') {
      const id = cust.identity, eff = Sim.resolveTeam({ team: app.team, customization: cust });
      return '<div class="hub-panel"><h3>Tu equipo</h3><p class="hint">Estos datos salen en el marcador, la camiseta, la grada y las presentaciones.</p>' +
        '<label class="editor-field">Nombre del equipo<input id="identName" maxlength="14" value="' + esc(id.name || eff.name) + '" autocomplete="off"></label>' +
        '<label class="editor-field">Número de camiseta (0–99)<input id="identNum" type="number" min="0" max="99" value="' + (Number.isInteger(id.number) ? id.number : app.char + 1) + '"></label>' +
        '<div class="editor-field">Color principal' + swatchRow('data-ident-c1', eff.c1) + '<input class="color-in" type="color" id="identC1" value="' + eff.c1 + '" aria-label="Color principal personalizado"></div>' +
        '<div class="editor-field">Color secundario' + swatchRow('data-ident-c2', eff.c2) + '<input class="color-in" type="color" id="identC2" value="' + eff.c2 + '" aria-label="Color secundario personalizado"></div>' +
        '<button type="button" class="btn ghost small" data-ident-reset>Restablecer identidad</button></div>';
    }
    const g = sec.groups.find((x) => x[0] === app.shopCategory) || sec.groups[0];
    const category = g ? g[0] : null;
    const groupTabs = sec.groups.length > 1 ? '<div class="call-tabs">' + sec.groups.map(([k, l]) => '<button type="button" class="call-tab' + (k === category ? ' active' : '') + '" data-hub-group="' + k + '">' + l + '</button>').join('') + '</div>' : '';
    let extra = '', extraTop = '', before = '';
    if (sec.id === 'voice') {
      const kinds = { two: '2 puntos', three: 'Triples', dunk: 'Mates / jugadas especiales', block: 'Tapones / defensa' };
      before = '<div class="call-tabs">' + Object.entries(kinds).map(([k, l]) => '<button type="button" class="call-tab' + (app.shopCallKind === k ? ' active' : '') + '" data-shop-call-kind="' + k + '">' + l + ' · ' + ((cust.calls[k] || []).length) + '</button>').join('') + '</div><p class="hint">Activa todas las frases que quieras: se elegirá una al azar (sin repetir la anterior) cuando anotes. Los subtítulos salen en mayúsculas.</p>';
    }
    if (sec.id === 'stands') {
      const s = standsDraft(), dirty = !!app.standsDraft;
      const SH = [['rect', '▭ Rectángulo'], ['round', '◯ Ovalado'], ['pennant', '▽ Banderín'], ['arrow', '➜ Flecha'], ['shield', '⛉ Escudo']], SZ = [['s', 'Pequeño'], ['m', 'Mediano'], ['l', 'Grande']];
      const bseg = (i, key, cur, opts) => '<div class="seg">' + opts.map(([v, l]) => '<button type="button" class="' + (cur === v ? 'on' : '') + '" data-bn="' + i + '" data-bn-key="' + key + '" data-val="' + v + '">' + l + '</button>').join('') + '</div>';
      const bcards = s.banners.map((b, i) => '<div class="banner-card"><div class="banner-head"><b>Cartel ' + (i + 1) + '</b><button type="button" class="btn ghost small" data-bn-del="' + i + '">Quitar</button></div>' +
        '<input class="bn-text" data-bn-text="' + i + '" maxlength="18" value="' + esc(b.text) + '" placeholder="TU MENSAJE" autocomplete="off">' +
        bseg(i, 'shape', b.shape, SH) + bseg(i, 'size', b.size, SZ) +
        '<div class="swatches">' + SWATCHES.map((c) => '<button type="button" class="swatch' + (b.color === c ? ' on' : '') + '" style="background:' + c + '" data-bn="' + i + '" data-bn-key="color" data-val="' + c + '" aria-label="Color ' + c + '"></button>').join('') + '</div></div>').join('');
      extraTop = '<div class="hub-panel"><h3>Previsualización de la grada</h3><canvas id="standsPv" width="480" height="150"></canvas></div>';
      extra = '<div class="hub-panel stand-ctrls"><h3>Ajustes de la grada <small>(gratis)</small></h3>' +
        '<div class="stand-save' + (dirty ? ' dirty' : '') + '"><span>' + (dirty ? '● Cambios sin guardar' : '✓ Todo guardado') + '</span><div>' +
        (dirty ? '<button type="button" class="btn ghost small" data-stands-discard>Descartar</button> ' : '') +
        '<button type="button" class="btn primary small" data-stands-save' + (dirty ? '' : ' disabled') + '>Guardar grada</button></div></div>' +
        '<div class="editor-field">Cantidad de público' + seg('density', s.density, [['low', 'Pocos'], ['mid', 'Normal'], ['high', 'Lleno']]) + '</div>' +
        '<div class="editor-field">Camisetas del público' + standSwatches('shirts', s.shirts, { val: 'team', label: 'Equipo' }) + '</div>' +
        '<div class="editor-field">Banderas' + standSwatches('flag', s.flag || '', { val: '', label: 'Ninguna' }) + '</div>' +
        '<div class="editor-field">Carteles <small>(' + s.banners.length + '/5 · se reparten sueltos por la grada)</small>' + bcards +
        (s.banners.length < 5 ? '<button type="button" class="btn ghost small" data-bn-add>+ Añadir cartel</button>' : '') + '</div>' +
        '<div class="editor-field">Iluminación decorativa' + standSwatches('lights', s.lights, { val: 'none', label: 'Apagada' }) + '</div>' +
        '<div class="editor-field">Reacciones del público' + seg('cheer', s.cheer, [['calm', 'Tranquilo'], ['normal', 'Normal'], ['wild', 'Eufórico']]) + '</div></div>';
    }
    if (sec.id === 'fx') {
      const look = previewLook();
      extraTop = '<div class="hub-panel"><h3>Previsualización del efecto</h3><canvas id="fxPv" width="480" height="150"></canvas><p class="hint">Es la animación del aro de tus canastas de 2 y 3 puntos (el triple es algo más intenso). Los efectos grandes son solo de los poderes.</p>' +
        '<div class="editor-field">Color de la animación' + swatchRow('data-fx-color', look.cust.fxColor, '<button type="button" class="swatch team' + (!look.cust.fxColor ? ' on' : '') + '" data-fx-color="">Auto</button>') + '</div></div>';
    }
    let cards;
    if (sec.id === 'voice') cards = catalogItems('calls').filter((i) => i.callKind === app.shopCallKind).map((i) => hubCardHTML('calls', i)).join('');
    else if (sec.id === 'skills' && category === 'builds') cards = '';
    else cards = category ? catalogItems(category).map((i) => hubCardHTML(category, i)).join('') : '';
    let skills = '';
    if (sec.id === 'skills' && category === 'builds') skills = skillsPanelHTML();
    const panel = '<div class="hub-panel"><div class="hub-action" id="hubAction">' + hubActionHTML() + '</div>' + groupTabs + before + (skills || '<div class="shop-grid hub-grid' + (category === 'specials' ? ' special-grid' : '') + '">' + cards + '</div>') + '</div>';
    return (sec.id === 'stands' || sec.id === 'fx') ? extraTop + panel + extra : panel + extra;
  }
  const STAT_LABEL = { speed: ['Velocidad', 'Rapidez al correr y al hacer dash'], jump: ['Salto', 'Altura del salto y del tiro'], shoot: ['Tiro', 'Probabilidad de encestar'], steal: ['Robo', 'Probabilidad de robar el balón'], block: ['Defensa / tapón', 'Alcance de tus bloqueos'] };
  function skillsPanelHTML() {
    const custom = app.buildMode === 'custom', unlocked = isOwned('builds', 'my-build');
    const c = CHARS[app.char];
    const spent = Object.values(app.build).reduce((n, v) => n + v, 0);
    const rows = Sim.BUILD_STATS.map((k) => {
      const pts = custom ? app.build[k] : Math.round((c[k] - 0.75) / 0.05);
      const controls = custom ? '<button class="stat-step" data-act="build-point" data-stat="' + k + '" data-delta="-1"' + (app.build[k] <= Sim.BUILD_MIN ? ' disabled' : '') + '>−</button><b>' + pts + '</b><button class="stat-step" data-act="build-point" data-stat="' + k + '" data-delta="1"' + (spent >= Sim.BUILD_POINTS || app.build[k] >= Sim.BUILD_MAX ? ' disabled' : '') + '>+</button>' : '<b>' + pts + '</b>';
      return '<div class="skill-row"><div><span>' + STAT_LABEL[k][0] + '</span><small>' + STAT_LABEL[k][1] + '</small></div><div class="skill-bar"><i style="width:' + Math.min(100, pts / Sim.BUILD_MAX * 100) + '%"></i></div><div class="skill-ctl">' + controls + '</div></div>';
    }).join('');
    const buildItem = findItem('builds', 'my-build');
    const toggle = unlocked
      ? '<button type="button" class="btn small' + (custom ? ' ghost' : ' primary') + '" data-act="build-toggle">' + (custom ? 'Usar personaje predefinido' : 'Activar Mi build') + '</button>'
      : '<button type="button" class="btn small primary" data-shop-category="builds" data-shop-item="my-build">' + (shopItemRequirementMet('builds', buildItem) ? 'Desbloquear Mi build · ' + buildItem.price + ' monedas' : '🔒 ' + esc(buildItem.requirement)) + '</button>';
    return '<div class="skills"><div class="build-budget">' + (custom ? 'Mi build activo · puntos <b>' + spent + ' / ' + Sim.BUILD_POINTS + '</b>' : 'Atributos de ' + esc(c.name) + ' (personaje predefinido)') + '</div>' + rows + '<div class="skills-foot">' + toggle + '</div>' +
      '<p class="hint">Cada habilidad afecta directamente al partido. No existen (todavía) estadísticas de pase, manejo, triple o resistencia, por eso no se muestran.</p></div>';
  }
  function equipSummaryHTML() {
    const c = app.customization, team = Sim.resolveTeam({ team: app.team, customization: c });
    const ch = CHARS[app.char], custom = app.buildMode === 'custom';
    const row = (k, v) => '<div class="eq-row"><span>' + k + '</span><b>' + v + '</b></div>';
    const chip = (col) => '<i class="chip" style="background:' + col + '"></i>';
    const pack = Sim.animationPack(app.animations.pack);
    const callCount = Object.entries(c.calls).map(([k, v]) => ({ two: '2P', three: '3P', dunk: 'Mate', block: 'Tapón' }[k]) + ' ' + v.length).join(' · ');
    const stats = Sim.BUILD_STATS.map((k) => { const pts = custom ? app.build[k] : Math.round((ch[k] - 0.75) / 0.05); return '<span class="mini-stat" title="' + STAT_LABEL[k][0] + '">' + STAT_LABEL[k][0].slice(0, 3).toUpperCase() + ' <b>' + pts + '</b></span>'; }).join('');
    return '<h3>MI EQUIPAMIENTO</h3>' +
      '<div class="eq-group"><h4>Mi jugador</h4>' + row('Personaje', esc(ch.name)) + row('Camiseta', esc(itemName('uniforms', (i) => i.id === c.jersey))) + row('Pantalón', esc(itemName('shorts', (i) => i.id === c.shorts))) + row('Zapatillas', esc(itemName('shoes', (i) => i.id === c.shoes))) + row('Pelo', esc(itemName('hair', (i) => i.id === c.hairStyle))) + row('Cara', esc(itemName('faces', (i) => i.id === c.face))) + row('Piel', esc(itemName('skin', (i) => i.value === c.skin))) + '</div>' +
      '<div class="eq-group"><h4>Mi identidad</h4>' + row('Equipo', esc(team.name)) + row('Número', '#' + Sim.jerseyNumber({ char: app.char, customization: c })) + row('Colores', chip(team.c1) + chip(team.c2)) + '</div>' +
      '<div class="eq-group"><h4>Mi partido</h4>' + row('Efecto', esc(pack.name) + (c.fxColor ? ' ' + chip(c.fxColor) : '')) + row('Frases', callCount) + row('Grada', esc(itemName('crowd', (i) => i.id === c.crowd)) + ' · ' + { low: 'poca', mid: 'normal', high: 'llena' }[c.stands.density] + (c.stands.banners.length ? ' · ' + c.stands.banners.length + ' cartel' + (c.stands.banners.length > 1 ? 'es' : '') : '')) + row('Poder', esc(c.special === 'none' ? 'Ninguno' : c.special)) + '</div>' +
      '<div class="eq-group"><h4>Mis habilidades' + (custom ? ' · Mi build' : '') + '</h4><div class="mini-stats">' + stats + '</div></div>';
  }
  function renderHub() {
    const tabs = $('#hubTabs'), body = $('#hubBody'); if (!tabs || !body) return;
    const sec = HUB.find((s) => s.id === app.hubSection) || HUB[0];
    $('#hubCoins').innerHTML = '🪙 <b>' + app.shop.coins + '</b> monedas';
    tabs.innerHTML = HUB.map((s) => '<button type="button" class="hub-tab' + (s.id === sec.id ? ' active' : '') + '" data-hub-tab="' + s.id + '"><span>' + s.icon + '</span>' + s.label + '</button>').join('');
    const keepScroll = ($('#hubBody .hub-grid') || {}).scrollTop || 0;
    body.innerHTML = '<div id="slotBar">' + slotBarHTML() + '</div>' + hubSectionBody(sec);
    drawSavedSlots();
    const gr = $('#hubBody .hub-grid'); if (gr) gr.scrollTop = keepScroll;
    body.insertAdjacentHTML('beforeend', '<div class="hub-code"><span class="hub-code-title">CÓDIGOS</span><input id="hubCode" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Introduce un código"><button class="btn small primary" data-act="shop-code">Canjear</button></div>');
    $('#equipSummary').innerHTML = equipSummaryHTML();
    const nm = $('#nameIn'); if (nm && document.activeElement !== nm) nm.value = app.name;
  }
  function standsDraft() { return app.standsDraft || app.customization.stands; }
  function editStands() { if (!app.standsDraft) app.standsDraft = JSON.parse(JSON.stringify(app.customization.stands)); return app.standsDraft; }
  // Quitar un cartel se aplica al momento, sin necesidad de «Guardar grada».
  function removeBanner(i) {
    const draft = editStands(), saved = app.customization.stands;
    draft.banners.splice(i, 1);
    if (i < saved.banners.length) saved.banners.splice(i, 1);
    if (JSON.stringify(Sim.normalizeStands(draft)) === JSON.stringify(Sim.normalizeStands(saved))) app.standsDraft = null;
    saveProfile(); renderHub(); toast('Cartel quitado.');
  }
  function setStand(key, val) { editStands()[key] = val; renderHub(); }
  function bindHub() {
    const root = $('#hubBody'), tabs = $('#hubTabs');
    tabs.addEventListener('click', (e) => {
      const t = e.target.closest('[data-hub-tab]'); if (!t) return;
      app.hubSection = t.dataset.hubTab; app.tryOn = null;
      const sec = HUB.find((s) => s.id === app.hubSection);
      app.shopCategory = sec.groups.length ? sec.groups[0][0] : app.shopCategory;
      renderHub();
    });
    root.addEventListener('click', (e) => {
      const slot = e.target.closest('[data-slot]');
      if (slot) { if (slot.dataset.slot === 'save-current') storeSlot(app.slot); else slotAction(slot.dataset.slot, +slot.dataset.i); return; }
      const grp = e.target.closest('[data-hub-group]');
      if (grp) { app.shopCategory = grp.dataset.hubGroup; app.tryOn = null; renderHub(); return; }
      const ck = e.target.closest('[data-shop-call-kind]');
      if (ck) { app.shopCallKind = ck.dataset.shopCallKind; app.tryOn = null; renderHub(); return; }
      if (e.target.closest('[data-hub-cancel]')) { app.tryOn = null; renderHub(); return; }
      if (e.target.closest('[data-shop-action]')) { if (app.tryOn) commitShop(app.tryOn.category, app.tryOn.id); return; }
      const item = e.target.closest('[data-shop-item]');
      if (item) { app.tryOn = { category: item.dataset.shopCategory, id: item.dataset.shopItem }; renderHub(); return; }
      if (e.target.closest('[data-stands-save]')) { app.customization.stands = Sim.normalizeStands(app.standsDraft); app.standsDraft = null; saveProfile(); renderHub(); toast('Grada guardada.'); return; }
      if (e.target.closest('[data-stands-discard]')) { app.standsDraft = null; renderHub(); return; }
      if (e.target.closest('[data-bn-add]')) { const d = editStands(); if (d.banners.length < 5) d.banners.push({ text: '', shape: 'rect', size: 'm', color: SWATCHES[2] }); renderHub(); return; }
      const bd = e.target.closest('[data-bn-del]'); if (bd) { removeBanner(+bd.dataset.bnDel); return; }
      const bn = e.target.closest('[data-bn]'); if (bn) { const b = editStands().banners[+bn.dataset.bn]; if (b) b[bn.dataset.bnKey] = bn.dataset.val; renderHub(); return; }
      const sc = e.target.closest('[data-stand-color]');
      if (sc) { const key = sc.dataset.standColor, v = sc.dataset.val; setStand(key, key === 'flag' && v === '' ? null : v); return; }
      const sg = e.target.closest('[data-stand]'); if (sg) { setStand(sg.dataset.stand, sg.dataset.val); return; }
      const fx = e.target.closest('[data-fx-color]'); if (fx) { app.customization.fxColor = fx.dataset.fxColor || null; saveProfile(); renderHub(); return; }
      const c1 = e.target.closest('[data-ident-c1]'); if (c1) { app.customization.identity.c1 = c1.dataset.identC1; saveProfile(); renderHub(); return; }
      const c2 = e.target.closest('[data-ident-c2]'); if (c2) { app.customization.identity.c2 = c2.dataset.identC2; saveProfile(); renderHub(); return; }
      if (e.target.closest('[data-ident-reset]')) { app.customization.identity = Sim.normalizeIdentity(); saveProfile(); renderHub(); toast('Identidad restablecida.'); }
    });
    root.addEventListener('input', (e) => {
      const id = app.customization.identity;
      if (e.target.id === 'identName') { id.name = e.target.value.slice(0, 14); saveProfile(); $('#equipSummary').innerHTML = equipSummaryHTML(); }
      else if (e.target.id === 'identNum') { const n = parseInt(e.target.value, 10); id.number = Number.isInteger(n) && n >= 0 && n <= 99 ? n : null; saveProfile(); $('#equipSummary').innerHTML = equipSummaryHTML(); }
      else if (e.target.id === 'identC1') { id.c1 = e.target.value; saveProfile(); $('#equipSummary').innerHTML = equipSummaryHTML(); }
      else if (e.target.id === 'identC2') { id.c2 = e.target.value; saveProfile(); $('#equipSummary').innerHTML = equipSummaryHTML(); }
      else if (e.target.dataset && e.target.dataset.bnText != null) {
        const b = editStands().banners[+e.target.dataset.bnText]; if (b) { b.text = e.target.value.toUpperCase().slice(0, 18); e.target.value = b.text; }
        const bar = $('.stand-save'); if (bar) { bar.classList.add('dirty'); bar.querySelector('span').textContent = '● Cambios sin guardar'; const sv = bar.querySelector('[data-stands-save]'); if (sv) sv.disabled = false; }
      }
    });
  }

  function partySlotsHTML() {
    const buttons = app.saved.map((p, i) => p ? '<button type="button" class="call-tab' + (app.slot === i ? ' active' : '') + '" data-use-slot="' + i + '">' + esc(p.name) + '</button>' : '').join('');
    return buttons ? '<p class="shop-hint">💾 Usar un jugador guardado</p><div class="call-tabs">' + buttons + '</div>' : '';
  }
  function openShop() {
    const prevScroll = ($('#modal .shop-grid') || {}).scrollTop || 0;
    const labels = {
      uniforms: 'Camisetas', shorts: 'Pantalones', colors: 'Colores', shoes: 'Zapatillas',
      calls: 'Frases', characters: 'Personajes', hair: 'Pelo', faces: 'Cara', skin: 'Piel',
      crowd: 'Público', builds: 'Mi build', specials: 'Poderes',
    };
    const tabs = Object.keys(labels).map((key) => '<button type="button" class="shop-tab' + (app.shopCategory === key ? ' active' : '') + '" data-shop-category="' + key + '">' + labels[key] + '</button>').join('');
    const items = Sim.SHOP_CATALOG[app.shopCategory] || [];
    const callKinds = { two: '2 puntos', three: 'Triples', dunk: 'Mates', block: 'Tapones' };
    const callTabs = app.shopCategory === 'calls'
      ? '<div class="call-tabs">' + Object.entries(callKinds).map(([kind, label]) =>
        '<button type="button" class="call-tab' + (app.shopCallKind === kind ? ' active' : '') + '" data-shop-call-kind="' + kind + '">' + label + '</button>'
      ).join('') + '</div><p class="shop-hint">Activa o desactiva todas las frases que quieras entre las desbloqueadas. Se elegirá una al azar en cada jugada.</p>'
      : '';
    const cards = items.map((item) => {
      if (app.shopCategory === 'calls' && item.callKind !== app.shopCallKind) return '';
      const ownedKey = app.shopCategory + ':' + item.id;
      const owned = app.shop.owned.includes(ownedKey);
      const equipped = isShopItemEquipped(app.shopCategory, item.id, item);
      const ready = shopItemRequirementMet(app.shopCategory, item);
      return '<button type="button" class="shop-card' + (app.shopCategory === 'specials' ? ' special-card' : '') + (equipped ? ' selected' : '') + (app.tryOn && app.tryOn.category === app.shopCategory && app.tryOn.id === item.id ? ' previewing' : '') + (owned ? '' : ' locked') +
        '" style="--shop-accent:' + item.accent + '" data-shop-category="' + app.shopCategory + '" data-shop-item="' + item.id + '">' +
        '<span class="shop-art-wrap">' + shopArtwork(app.shopCategory, item) + '</span><b>' + esc(item.name) + '</b>' +
        (app.shopCategory === 'specials'
          ? '<span class="shop-description">' + esc(item.desc) + '</span>'
          : '<span class="shop-type" style="color:' + item.accent + '">' + labels[app.shopCategory].toUpperCase() + '</span>') +
        '<span class="shop-price">' + (owned ? (app.shopCategory === 'calls' ? (equipped ? '✓ Añadida · quitar' : '＋ Añadir frase') : (equipped ? 'Seleccionado' : 'Elegir')) : ready ? item.price + ' monedas' : esc(item.requirement)) + '</span></button>';
    }).join('');
    const specialHeader = app.shopCategory === 'specials'
      ? '<div class="specials-banner"><span class="specials-sigil">✦</span><div><b>HABILIDADES ESPECIALES</b><small>Equipa una técnica y activa SUPER durante el partido</small></div><span class="specials-sigil">✦</span></div>'
      : '';
    showPanel('<div class="panel shop shop-v2"><div class="shop-stage"><canvas id="shopPv" class="rot-canvas" width="320" height="400"></canvas>' + rotControlsHTML() + '<div class="shop-action">' + shopActionHTML() + '</div></div><div class="shop-side"><h2>Tienda Hoops</h2><p class="shop-wallet"><svg class="currency-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.8 8.3c-.6-.7-1.6-1.1-2.8-1.1-1.5 0-2.5.7-2.5 1.8 0 2.8 5.2 1.1 5.2 4.1 0 1.2-1.1 2-2.8 2-1.3 0-2.4-.5-3.1-1.3M12 5.5v13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg> <b>' + app.shop.coins + '</b> monedas</p>' +
      partySlotsHTML() + '<div class="shop-tabs">' + tabs + '</div>' + specialHeader + callTabs + '<div class="shop-items shop-grid' + (app.shopCategory === 'specials' ? ' special-grid' : '') + '">' + cards + '</div>' +
      '<div class="shop-stats">Victorias: <b>' + app.shop.stats.wins + '</b> · Triples: <b>' + app.shop.stats.threes + '</b> · Mates: <b>' + app.shop.stats.dunks + '</b> · Bloqueos: <b>' + app.shop.stats.blocks + '</b></div>' +
      '<button class="btn primary" data-act="' + (app.screen === 'party' ? 'party-shop-close' : 'close-modal') + '">' + (app.screen === 'party' ? 'Volver a la party' : 'Cerrar') + '</button></div></div>');
    const g2 = $('#modal .shop-grid'); if (g2) g2.scrollTop = prevScroll;
  }
  // ------------------------------------------- panel de visitas (código ESTADISTICAS)
  const DEVICES = { movil: 'Móvil', tablet: 'Tablet', ordenador: 'Ordenador' };
  const KIND_NAMES = { online: 'JUGAR online', party: 'Party con amigos', career: 'Carrera', league: 'Liga de Copias', boss: 'Jefes finales', club: 'Mi Club', court: 'Pistas creadas', tourney: 'Torneo local', cpu: 'Contra la CPU', training: 'Entrenamiento' };
  const STAT_TABS = { resumen: 'Resumen', juegan: 'Qué juegan', gente: 'Jugadores', visitas: 'Visitas' };
  function placeName(p) {
    if (!p || p === '?') return 'Sin datos';
    if (p.length === 2) { try { return String.fromCodePoint(...[...p].map((c) => 127397 + c.charCodeAt(0))) + ' ' + new Intl.DisplayNames('es', { type: 'region' }).of(p); } catch (e) { return p; } }
    return 'Zona ' + p.split('/').pop().replace(/_/g, ' ');
  }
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
        '<div class="sv-two"><div><h3>Tipo de partido</h3>' + statList(statGroup(w, 'k:'), (k) => KIND_NAMES[k] || k) + '</div><div><h3>Deporte</h3>' + statList(statGroup(w, 'g:'), (k) => (k === 'football' ? 'Fútbol' : 'Baloncesto')) + '<h3>Modos locos</h3>' + statList(statGroup(w, 'x:'), (k) => (Sim.MODES[k] ? Sim.MODES[k].name : k)) + '</div></div>' +
        '<p class="sv-note">Datos de los últimos 7 días.</p><h3>A qué hora entran (hora de España, desde siempre)</h3><div class="sv-bars hours">' + hours.map((n, i) => '<div><span>' + (n || '') + '</span><i class="' + (n && n === max ? 'best' : '') + '" style="height:' + n / max * 70 + '%"></i><small>' + i + 'h</small></div>').join('') + '</div>';
    } else if (tab === 'gente') {
      const p = d.players;
      html = '<div class="sv-nums">' + num(p.count, 'personas con ficha') + num(p.back, 'han vuelto') + num(p.count ? pct(p.back, p.count) + '%' : '—', 'vuelve') + '</div>' +
        '<h3>Quién juega más</h3><div class="sv-scroll"><table class="tbl sv-log"><tr><th>#</th><th>Quién</th><th>Rato total</th><th>Visitas</th><th>Partidos</th><th>Última vez</th><th>Desde</th></tr>' + (p.top.map((v, i) => '<tr><td>' + (i + 1) + '</td><td>' + who(v) + '</td><td>' + spent(v.s) + '</td><td>' + v.v + '</td><td>' + v.m + '</td><td>' + when(v.last) + '</td><td>' + esc(placeName(v.p)) + '</td></tr>').join('') || '<tr><td colspan="7">Todavía no hay datos</td></tr>') + '</table></div>' +
        '<div class="sv-two"><div><h3>De dónde son</h3>' + statList(statGroup(T, 'p:'), placeName) + '</div><div><h3>Cómo llegan</h3>' + statList(statGroup(T, 'r:'), sourceName) + '<h3>Con qué juegan</h3>' + statList(statGroup(T, 'd:'), (k) => DEVICES[k] || k) + '</div></div>';
    } else {
      const row = (v, on) => '<tr><td' + (on ? ' class="on">● Ahora' : '>' + when(v.at)) + '</td><td>' + who(v) + (v.f ? ' <mark>nuevo</mark>' : '') + '</td><td>' + esc(placeName(v.p)) + '</td><td>' + (DEVICES[v.d] || '') + '</td><td>' + spent(v.s) + '</td><td>' + v.m + '</td></tr>';
      html = '<div class="sv-scroll"><table class="tbl sv-log"><tr><th>Cuándo</th><th>Quién</th><th>Desde</th><th>Aparato</th><th>Rato</th><th>Partidos</th></tr>' + d.online.map((v) => row(v, true)).concat(d.log.map((v) => row(v, false))).join('') + '</table></div>';
    }
    showPanel('<div class="panel stats-panel real-emoji"><h2>Visitas a tu juego</h2><div class="sv-tabs">' + Object.entries(STAT_TABS).map(([k, n]) => '<button type="button" class="' + (k === tab ? 'on' : '') + '" data-act="stats-tab" data-tab="' + k + '">' + n + '</button>').join('') + '</div>' + html +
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
    if (code === 'estadisticas' || code === 'estadísticas') { input.value = ''; openStats(); return; }
    if (code !== 'xxxx') { toast('Código no válido.'); return; }
    if (app.shop.unlockAll) {
      toast('Este código ya se ha canjeado.');
      input.value = '';
      return;
    }
    // XXXX is a one-way unlock reward: never reset or remove existing progress.
    app.shop.unlockAll = true;
    app.shop.coins = Math.max(Number(app.shop.coins) || 0, 99999);
    const owned = new Set(Array.isArray(app.shop.owned) ? app.shop.owned : []);
    for (const category of ['uniforms', 'shorts', 'colors', 'shoes', 'characters', 'calls', 'hair', 'faces', 'skin', 'crowd', 'builds', 'specials', 'effects']) {
      for (const item of catalogItems(category)) owned.add(category + ':' + item.id);
    }
    app.shop.owned = Array.from(owned);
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
  $('#modal').addEventListener('click', (e) => {
    const saved = e.target.closest('[data-use-slot]');
    if (saved) { if (loadSlot(+saved.dataset.useSlot)) openShop(); return; }
    const tab = e.target.closest('[data-shop-category][data-shop-category]:not([data-shop-item])');
    if (tab) { app.shopCategory = tab.dataset.shopCategory; openShop(); return; }
    const callTab = e.target.closest('[data-shop-call-kind]');
    if (callTab) { app.shopCallKind = callTab.dataset.shopCallKind; openShop(); return; }
    if (e.target.closest('[data-shop-action]')) {
      if (app.tryOn) { const t0 = app.tryOn; commitShop(t0.category, t0.id); }
      return;
    }
    const choice = e.target.closest('[data-shop-item]');
    if (!choice) return;
    const category = choice.dataset.shopCategory, id = choice.dataset.shopItem;
    if (category !== 'calls') { app.tryOn = { category, id }; openShop(); return; }
    commitShop(category, id);
  });
  function commitShop(category, id) {
    const item = findItem(category, id);
    if (!item) return;
    const ownedKey = category + ':' + id;
    const owned = isOwned(category, id);
    const equip = () => {
      if (category === 'uniforms') app.customization.jersey = id;
      if (category === 'shorts') app.customization.shorts = id;
      if (category === 'colors') app.customization.accent = item.accent;
      if (category === 'shoes') app.customization.shoes = id;
      if (category === 'characters') app.char = Number(id.replace('char-', '') || 0);
      if (category === 'calls') { const selected = app.customization.calls[item.callKind] || (app.customization.calls[item.callKind] = []); if (!selected.includes(item.callIndex)) selected.push(item.callIndex); }
      if (category === 'hair') { app.customization.hairStyle = id; app.customization.hair = item.accent; }
      if (category === 'faces') app.customization.face = id;
      if (category === 'skin') app.customization.skin = item.value;
      if (category === 'crowd') app.customization.crowd = id;
      if (category === 'builds') app.buildMode = 'custom';
      if (category === 'specials') app.customization.special = id;
      if (category === 'effects') app.animations = Sim.normalizeAnimations(Object.assign({}, app.animations, { pack: id }));
    };
    if (owned) {
      if (category === 'specials' && app.customization.special === id) { app.customization.special = 'none'; app.tryOn = null; saveProfile(); renderMenu(); refreshShopViews(); toast('Poder quitado.'); return; }
      if (category === 'calls') {
        const selected = app.customization.calls[item.callKind] || (app.customization.calls[item.callKind] = []);
        app.customization.calls[item.callKind] = selected.includes(item.callIndex)
          ? selected.filter((index) => index !== item.callIndex)
          : selected.concat(item.callIndex);
      } else equip();
      app.tryOn = null; saveProfile(); renderMenu(); refreshShopViews(); return;
    }
    if (!shopItemRequirementMet(category, item)) { toast('Aún no cumples el requisito: ' + item.requirement + '.'); return; }
    if (app.shop.coins < item.price) { toast('Necesitas ' + (item.price - app.shop.coins) + ' monedas más.'); return; }
    app.shop.coins -= item.price;
    app.shop.owned.push(ownedKey);
    equip();
    saveProfile(); renderMenu();
    toast(item.name + ' desbloqueado y equipado.');
    app.tryOn = null;
    refreshShopViews();
  }
  $('#nameIn').addEventListener('input', (e) => { app.name = e.target.value.slice(0, 14); saveProfile(); });
  $('#codeIn').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });

  // -------------------------------------------------------------------- red
  let connP = null, pingT = null;
  // Cómo ha llegado: invitación, otra web (solo su nombre) o directo.
  const cameFrom = (() => { try { return /[?&]party=/.test(location.search) ? 'invitacion' : document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).hostname : ''; } catch (e) { return ''; } })();
  function send(o) { if (app.ws && app.ws.readyState === 1) app.ws.send(JSON.stringify(o)); }
  function setStatus(t) { $('#netStatus').textContent = t || ''; }

  function connect() {
    if (app.ws && app.ws.readyState === 1) return Promise.resolve();
    if (connP) return connP;
    connP = new Promise((res, rej) => {
      setStatus('Conectando…');
      const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
      let opened = false;
      ws.onopen = () => {
        opened = true; app.ws = ws; connP = null;
        send({ t: 'hello', zone: Intl.DateTimeFormat().resolvedOptions().timeZone, from: cameFrom, gid: app.gid, name: app.name, char: app.char, team: app.team, customBuild: app.buildMode === 'custom', build: app.build, animations: app.animations, customization: app.customization });
        sendAuth();
        setStatus('Conectado');
        clearInterval(pingT); pingT = setInterval(() => send({ t: 'ping' }), 20000);
        res();
      };
      ws.onmessage = (e) => { try { onMsg(JSON.parse(e.data)); } catch (err) { console.error(err); } };
      ws.onclose = () => {
        connP = null; clearInterval(pingT);
        if (app.ws === ws) { app.ws = null; onDisconnected(); }
        if (!opened) { setStatus('No se pudo conectar con el servidor.'); rej(new Error('ws')); }
      };
      ws.onerror = () => { /* onclose se encarga */ };
    });
    return connP;
  }

  function onDisconnected() {
    setStatus('Desconectado');
    if (app.mode === 'online' || app.party || app.screen === 'party') {
      toast('Se perdió la conexión con el servidor.');
      app.party = null; app.match = null; app.mode = null;
      hidePanel(); showScreen('menu');
    }
  }

  function onMsg(m) {
    switch (m.t) {
      case 'welcome': app.myId = m.id; break;
      case 'lobby': onLobby(m); break;
      case 'skip': app.skipText = m.n + ' de ' + m.of + ' quieren saltar'; break;
      case 'emote': if (app.mode === 'online' && R.EMOTES[m.i]) R.emote(m.p, R.EMOTES[m.i]); break;
      case 'h2h': onHistory(m); break;
      case 'error':
        toast(m.msg);
        if (m.code === 'nojoin') { hidePanel(); }
        break;
      case 'toast': toast(m.msg); break;
      case 'queue':
        if (m.state === 'waiting') showSearch();
        break;
      case 'match_start': startOnlineMatch(m); break;
      case 'snap': onSnap(m); break;
      case 'match_end': onMatchEnd(m); break;
      case 'party':
        app.party = m; app.myId = m.you;
        if (app.screen !== 'game') { if (app.screen !== 'party') { hidePanel(); showScreen('party'); } renderParty(); }
        break;
      case 'party_left': app.party = null; hidePanel(); showScreen('menu'); break;
      case 'chat': addChat(m.name, m.text); break;
      case 'challenge':
        showPanel('<div class="panel"><h2>¡Reto!</h2><p><b>' + esc(m.name) + '</b> te reta a un 1v1 ' + (m.sport === 'court' ? 'en la pista «' + esc(m.track) + '»' : 'de ' + (m.sport === 'crazy' ? 'modo loco: ' + (Sim.MODES[m.crazy] ? Sim.MODES[m.crazy].name.toLowerCase() : 'sorpresa') : m.sport === 'football' ? 'fútbol' : 'baloncesto')) + ', ' + m.dur + ' s.</p>' +
          '<button class="btn primary" data-act="chal-yes" data-id="' + m.from + '">Aceptar</button><button class="btn" data-act="chal-no" data-id="' + m.from + '">Rechazar</button></div>');
        break;
      case 'rematch_req': { const el = $('#rmInfo'); if (el) el.textContent = 'Tu rival quiere la revancha.'; else toast('Tu rival quiere la revancha.'); break; }
      case 'opp_left': { const el = $('#rmInfo'); if (el) el.textContent = 'Tu rival ha salido.'; const b = $('#rmBtn'); if (b) b.disabled = true; break; }
      default: break;
    }
  }

  // ----------------------------------------------------------- partida online
  function startOnlineMatch(m) {
    hidePanel(); stopSearch(); app.looking = false;
    beginMatch(m.players.length, m.you < 0 ? null : { k: m.kind === 'quick' ? 'online' : 'party', g: m.sport, x: m.mode });
    if (m.sport !== 'football' && !m.mode && m.players.length === 2 && m.you >= 0) app.tracker = League.tracker(m.you);
    app.matchStats = Pass.emptyStats(); app.mode = 'online'; app.match = m; app.sport = m.sport === 'football' ? 'football' : 'basketball'; app.you = m.you;
    updateGameControls(); updateTouch(); app.snap = null; app.disp = null; app.ended = false; app.paused = false;
    app.local = null; app.lastIn = ''; app.lastCd = null;
    R.resetFx(); resetInputs();
    showScreen('game');
    startLoop();
  }

  function teamName(players, side) {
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
    if (app.screen !== 'game' || app.sport === 'football') return;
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
    return { hoopStyle: (player) => packFor(player).hoopStyle, color: (side) => {
      const index = info.length === 4 ? side * 2 : side;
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
      if (owner && owner.name === (app.name || 'Jugador') && !/\(CPU\)/.test(owner.name)) selected = selected.filter((i) => i === 0 || app.shop.owned.includes('calls:' + kind + '-' + i));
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
    if (app.tracker) app.tracker.frame(s.p[app.you], s.b.h >= 0 && s.b.h !== app.you, 1 / 30);
    for (const e of s.ev) { if (app.tracker) app.tracker.event(e, s.p[app.you].x, app.you, (p) => p === app.you); recordShopEvent(e); playEvent(e, app.sport, fc); }
    if (s.ph !== 'countdown') Replay.record(app.rec, 1 / 30, s.ev, () => s);
    app.snap = s;
    if (!app.disp) app.disp = JSON.parse(JSON.stringify(s));
  }

  function updateDisp(dt) {
    const s = app.snap, d = app.disp;
    if (!s || !d) return;
    for (const key in d) if (!(key in s)) delete d[key];
    for (const key in s) if (key !== 'p' && key !== 'b') d[key] = s[key];
    const k = 1 - Math.exp(-dt * 26);
    for (let i = 0; i < s.p.length; i++) {
      const tp = s.p[i], dp = d.p[i];
      for (const key in tp) {
        if (key === 'x' || key === 'y') continue;
        dp[key] = tp[key];
      }
      if (Math.abs(tp.x - dp.x) > 140 || Math.abs(tp.y - dp.y) > 160) { dp.x = tp.x; dp.y = tp.y; }
      else { dp.x += (tp.x - dp.x) * k; dp.y += (tp.y - dp.y) * k; }
    }
    const tb = s.b, db = d.b, kb = 1 - Math.exp(-dt * 40);
    for (const key in tb) { if (key !== 'x' && key !== 'y') db[key] = tb[key]; }
    if (Math.abs(tb.x - db.x) > 200 || Math.abs(tb.y - db.y) > 200 || s.ph === 'countdown') { db.x = tb.x; db.y = tb.y; }
    else { db.x += (tb.x - db.x) * kb; db.y += (tb.y - db.y) * kb; }
  }

  // ---------------------------------------------------------- final de partido
  const cleanName = (n) => String(n || '').replace(/\s*\(CPU\)/, '');
  // Filas de estadísticas: [nombre, valor de un jugador, cómo se escribe].
  const STAT_ROWS = {
    basketball: [['Puntos', (s) => s.pts], ['Triples', (s) => s.three], ['Mates', (s) => s.dunk], ['Tapones', (s) => s.block], ['Robos', (s) => s.steal], ['Rebotes', (s) => s.reb], ['% de tiro', (s) => (s.att ? Math.round(Math.min(1, s.made / s.att) * 100) : 0)]],
    football: [['Goles', (s) => s.goal], ['Tiros', (s) => s.shot], ['Pases', (s) => s.pass], ['Robos', (s) => s.steal], ['Paradas', (s) => s.save]],
  };
  const SHORT = { Puntos: 'PTS', Triples: '3P', Mates: 'MAT', Tapones: 'TAP', Robos: 'ROB', Rebotes: 'REB', '% de tiro': '%', Goles: 'GOL', Tiros: 'TIR', Pases: 'PAS', Paradas: 'PAR' };
  const sideOfInfo = (info, i) => (info[i].side == null ? (info.length === 4 ? i >> 1 : i) : info[i].side);
  function teamStats(info, stats, side) { const sum = {}; stats.forEach((s, i) => { if (sideOfInfo(info, i) === side) for (const k in s) sum[k] = (sum[k] || 0) + s[k]; }); return sum; }
  function statsHTML(o) {
    const rows = STAT_ROWS[o.football ? 'football' : 'basketball'], n = o.info.map((p) => esc(cleanName(p.name)));
    const value = (s) => (o.football ? s.goal * 5 + s.steal + s.pass * 0.5 + s.save : s.pts + (s.block + s.steal) * 2 + s.reb + s.dunk);
    const mvp = o.stats.reduce((b, s, i) => (value(s) > value(o.stats[b]) ? i : b), 0);
    let h = '<div class="end-stats">' + (value(o.stats[mvp]) ? '<p class="mvp">⭐ Mejor jugador: <b>' + n[mvp] + '</b></p>' : '');
    if (o.info.length === 2) h += rows.map(([label, f]) => { const a = f(o.stats[0]), b = f(o.stats[1]), max = Math.max(1, a, b); return '<div class="st-row"><b class="' + (a > b ? 'hi' : '') + '">' + a + '</b><i class="l"><u style="width:' + a / max * 100 + '%"></u></i><span>' + label + '</span><i class="r"><u style="width:' + b / max * 100 + '%"></u></i><b class="' + (b > a ? 'hi' : '') + '">' + b + '</b></div>'; }).join('');
    else h += '<table class="tbl"><tr><th></th>' + rows.map(([label]) => '<th>' + (SHORT[label] || label) + '</th>').join('') + '</tr>' + o.stats.map((s, i) => '<tr class="' + (i === o.you ? 'me' : '') + '"><td>' + n[i] + '</td>' + rows.map(([, f]) => '<td>' + f(s) + '</td>').join('') + '</tr>').join('') + '</table>';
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
    app.endInfo = o; $('#emoteWheel').classList.add('hidden'); R.onSubtitle('');
    const title = o.title || (o.win ? '¡VICTORIA!' : 'DERROTA'), mode = Sim.MODES[o.mode];
    showPanel('<div class="panel end-card ' + (o.win ? 'is-win' : 'is-lose') + '">' +
      '<div class="end-banner"><span class="end-kicker">' + (o.kicker ? esc(o.kicker) : mode ? mode.icon + ' ' + mode.name.toUpperCase() : o.football ? 'FÚTBOL' : 'BALONCESTO') + (o.kicker ? '' : ' · FINAL') + '</span><h2>' + title + '</h2></div>' +
      '<div class="end-score"><div class="end-team' + (o.you >= 0 && sideOfInfo(o.info, o.you) === 0 ? ' me' : '') + '"><span>' + esc(teamName(o.info, 0).replace(/ \(CPU\)/g, '')) + '</span><b>' + o.sc[0] + '</b></div><div class="end-vs">' + Icons.svg(o.football ? 'soccer' : 'ball') + '</div><div class="end-team' + (o.you >= 0 && sideOfInfo(o.info, o.you) === 1 ? ' me' : '') + '"><span>' + esc(teamName(o.info, 1).replace(/ \(CPU\)/g, '')) + '</span><b>' + o.sc[1] + '</b></div></div>' +
      (o.note ? '<p class="end-note">' + o.note + '</p>' : '') + (o.quote ? '<blockquote class="end-quote">«' + o.quote[1] + '» <small>— ' + esc(o.quote[0]) + '</small></blockquote>' : '') +
      (o.reward ? '<div class="end-reward">' + Icons.svg('coin') + '<b>+' + o.reward + '</b> monedas' + (app.lastXp ? ' · <b>+' + app.lastXp + '</b> XP' : '') + '</div>' : '') + (o.extra || '') +
      '<p id="endH2h" class="end-h2h">' + historyHTML(o.info, o.h2h) + '</p>' + (o.stats && o.stats.length ? statsHTML(o) : '') +
      '<p id="rmInfo" class="end-note"></p><div class="end-actions">' + o.actions + (o.stats && o.stats.length ? '<button class="btn ghost" data-act="share-card">📸 Compartir</button>' : '') + '</div></div>');
    app.replay = Replay.player(Replay.finish(app.rec));
    if (app.replay) { R.resetFx(); $('#overlay').classList.add('replaying'); }
  }
  async function shareCard(el) {
    const o = app.endInfo; if (!o) return;
    el.disabled = true;
    const a = teamStats(o.info, o.stats, 0), b = teamStats(o.info, o.stats, 1), rows = STAT_ROWS[o.football ? 'football' : 'basketball'].slice(1, 5).map(([label, f]) => [label, f(a) || 0, f(b) || 0]);
    const mode = Sim.MODES[o.mode];
    try {
      const msg = await Card.share({ win: o.win, title: o.title || (o.win ? '¡VICTORIA!' : 'DERROTA'), sc: o.sc, players: o.info, names: [cleanName(teamName(o.info, 0)), cleanName(teamName(o.info, 1))], football: o.football, stats: rows,
        tag: (mode ? mode.name : o.football ? 'Fútbol' : 'Baloncesto') + (o.football ? '' : ' · ' + Sim.VENUES[o.venue || 'arena']) });
      if (msg) toast(msg);
    } catch (e) { console.error(e); toast('No se pudo crear la imagen.'); }
    el.disabled = false;
  }
  function drawReplay(dt, t) {
    const f = Replay.play(app.replay, dt), online = app.mode === 'online', info = online ? app.match.players : app.local.info, sport = online ? app.sport : app.local.sport;
    R.quiet = 2;
    if (f.cut) { R.resetFx(); R.fx.flash = 1; R.fx.flashCol = '#fff'; }
    const fc = fxCtx(); for (const e of f.ev) playEvent(e, sport, fc);
    R.fx.stop = 0;
    const v = { s: f.s, info, you: -1, sport, venue: online ? app.match.venue : app.local.venue, replay: { p: f.p, side: innerWidth > innerHeight }, t };
    if (sport === 'football') FootballSim.drawScene(ctx, v, dt * 0.45); else R.drawScene(ctx, v, dt * 0.45);
  }

  function onMatchEnd(m) {
    if (app.mode !== 'online' || !app.match || m.mid !== app.match.mid) return;
    app.ended = true;
    const spec = app.you < 0, p = m.players, win = !spec && m.winner === (p[app.you] ? p[app.you].side : app.you);
    if (!spec) R.sfx(win ? 'win' : 'lose');
    const reward = spec ? 0 : rewardMatch(win, 'online:' + m.mid);
    showEnd({
      win: win || spec, title: spec ? 'GANA ' + esc(cleanName(teamName(p, m.winner))) : '', sc: m.sc, info: p, stats: m.stats, football: m.sport === 'football', mode: m.mode, venue: app.match.venue, reward, you: app.you, h2h: app.h2h,
      note: m.forfeit ? 'Partido decidido por abandono.' : '',
      actions: m.kind !== 'quick' || spec ? '<button class="btn primary" data-act="back-party">Volver a la party</button>'
        : p.length === 2 ? '<button id="rmBtn" class="btn primary" data-act="rematch">Revancha</button><button class="btn" data-act="leave-match">Salir</button>' : '<button class="btn primary" data-act="leave-match">Salir al menú</button>',
    });
  }

  // ------------------------------------------------------------ durante el partido
  function beginMatch(count, what) {
    if (what) send(Object.assign({ t: 'played' }, what));
    app.tally = Sim.newTally(count); app.rec = Replay.recorder(); app.replay = null; app.endInfo = null; app.h2h = null;
    app.skipEnd = false; app.skipText = ''; app.introSeen = false; app.beatT = 0; app.hintT = 0; app.emoteAt = 0;
    Game.onLeave.forEach((f) => f()); app.tracker = null; R.quiet = 0; $('#gameControls').classList.add('faded'); $('#emoteWheel').classList.add('hidden');
  }
  function playEvent(e, sport, fc) {
    if (sport !== 'football') { R.onEvent(e, fc); return; }
    if (e.e === 'score') { R.sfx('score'); R.sfx('roar', 1.2); } else if (e.e === 'tackle' || e.e === 'steal') R.sfx('block'); else if (e.e === 'shot' || e.e === 'pass') R.sfx('shot'); else if (e.e === 'goal_save') R.sfx('smack');
    else if (e.e === 'skill') { R.sfx('super'); if (e.cine) R.say(R.powerPhrase(e.kind), { prio: 3, pitch: 1.12 }); }
  }
  // Latidos en los últimos 10 segundos: el doble de rápido en los 5 finales.
  function heartbeat(s, dt) {
    const left = s.sport === 'football' || s.tm !== undefined ? s.tm : s.t, on = Number.isFinite(left) && !s.tr && !s.ot && !s.overtime && left > 0 && left <= 10 && (s.ph === 'play' || s.ph === 'live') && !app.paused;
    if (!on) { app.beatT = 0; return; }
    app.beatT -= dt;
    if (app.beatT <= 0) { app.beatT = left <= 5 ? 0.5 : 1; R.sfx('heart'); }
  }
  function controlsHint(s, dt) {
    if (s.ph === 'countdown' || app.hintT < 0) return;
    if (!app.hintT) $('#gameControls').classList.remove('faded');
    app.hintT += dt; if (app.hintT > 8) { app.hintT = -1; $('#gameControls').classList.add('faded'); }
  }
  // --------------------------------------------------------------- partida local
  function randOpp(avoidTeam) {
    const names = ['Max', 'Luna', 'Rayo', 'Kira', 'Dani', 'Zeta', 'Toni', 'Nova', 'Biel', 'Ari', 'Leo', 'Mia', 'Hugo', 'Sol'];
    let team; do { team = Math.floor(Math.random() * TEAMS.length); } while (team === avoidTeam);
    return { name: names[(randOpp.n = ((randOpp.n || 0) + 1 + Math.floor(Math.random() * 3)) % names.length)] + ' (CPU)', char: Math.floor(Math.random() * CHARS.length), team };
  }

  // Deporte elegido en el selector de "Jugar" (si es mixto o no existe, el último deporte usado).
  function pickedSport() {
    const el = $('#localSport');
    const v = el && el.value;
    return v === 'football' || v === 'basketball' ? v : app.sport;
  }
  document.addEventListener('change', (e) => {
    if (!e.target || e.target.id !== 'localSport') return;
    if (e.target.value === 'football' || e.target.value === 'basketball') { app.sport = e.target.value; saveProfile(); renderMenu(); }
  });
  function startLocal(o) {
    hidePanel();
    const mode = Sim.resolveMode(o.mode), wanted = mode ? Sim.MODES[mode].sport || 'basketball' : o.sport === 'mixed' ? (Math.random() < 0.5 ? 'football' : 'basketball') : o.sport || app.sport;
    const sport = wanted === 'football' ? 'football' : 'basketball', venue = sport === 'football' ? 'arena' : Sim.resolveVenue(o.venue);
    const engine = sport === 'football' ? FootballSim : Sim;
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
    const intro = o.training || o.world ? 0 : Sim.introSeconds(info.length), countdown = o.countdown || (o.training ? 3 : intro + (sport === 'football' ? 3 : 0));
    const g = engine.createGame({ duration: o.time || 60, training: !!o.training, mode, rules: o.rules, world: o.world ? World.create(o.world) : null, noCine: !!o.world, players: info, countdown, intro: !o.training && !o.world, introSeconds: intro });
    if (o.setup) o.setup(g);
    if (o.boost && sport === 'basketball') g.players[1].stats = Object.fromEntries(Object.entries(g.players[1].stats).map(([k, v]) => [k, typeof v === 'number' ? v * o.boost : v]));
    if (o.kind === 'career') g.players[0].stats = Object.assign({}, g.players[0].stats, Career.skillStats(app.progress.career, g.players[0].stats));
    const ai = info.map((player, index) => index === 0 || o.noAi ? null : engine.newAI(o.training ? 0 : o.levels ? o.levels[index] : (o.diff || 2), o.style));
    beginMatch(info.length, { k: o.training ? 'training' : o.kind === 'quick' ? 'cpu' : o.kind, g: sport, x: mode });
    Courts.floorText = o.floor || '';
    app.local = { g, ai, engine, sport, mode, venue, acc: 0, info, kind: o.kind, diff: o.diff, training: !!o.training, endShown: false, opts: Object.assign({}, o, { size, sport }), matchKey: 'local:' + Date.now() };
    if (sport === 'basketball' && !mode && !o.training && info.length === 2 && !o.rules) app.tracker = League.tracker(0);
    app.matchStats = Pass.emptyStats(); app.mode = 'local'; app.match = null; app.you = 0; app.paused = false; app.ended = false; app.lastCd = null;
    updateGameControls(); updateTouch();
    R.resetFx(); resetInputs();
    showScreen('game');
    startLoop();
  }

  function stepLocal(dt) {
    const L = app.local;
    if (!L || app.paused || L.endShown) return;
    L.acc = Math.min(0.1, L.acc + dt);
    const fc = fxCtx();
    while (L.acc >= DT && !(R.fx.stop > 0)) {
      for (let i = 1; i < L.ai.length; i++) if (L.ai[i]) L.engine.aiStep(L.g, i, L.ai[i], DT);
      L.engine.step(L.g, DT);
      if (app.tracker) { const b = L.g.ball.held; app.tracker.frame({ sl: L.g.players[0].stealT > 0 }, b > 0, DT); }
      L.acc -= DT;
      const ev = L.g.ev; L.g.ev = [];
      for (const e of ev) {
        if (app.tracker) app.tracker.event(e, L.g.players[0].x, 0, (p) => p === 0);
        recordShopEvent(e); playEvent(e, L.sport, fc); Sim.tally(app.tally, e, L.info);
        if (e.e === 'score' && !L.training) aiReact(e.scorer);
      }
      if (L.opts.onStep) L.opts.onStep(L, DT, ev);
      if (L.g.phase !== 'countdown' && !L.training) Replay.record(app.rec, DT, ev, () => L.engine.snapshot(L.g));
    }
    if (L.g.phase === 'over' && (app.skipEnd || L.g.overT > (L.g.cine ? L.g.cine.d + 0.8 : 1.8))) { L.endShown = true; onLocalEnd(); }
  }

  function onLocalEnd() {
    const L = app.local, g = L.g, win = g.winner === 0;
    R.sfx(win ? 'win' : 'lose');
    const reward = L.training ? 0 : rewardMatch(win, 'local:' + (L.matchKey || L.g.t));
    const o = { win, sc: g.scores.slice(), info: L.info, stats: app.tally.p, football: L.sport === 'football', mode: L.mode, venue: L.venue, reward, you: 0,
      actions: '<button class="btn primary" data-act="local-rematch">Revancha</button><button class="btn" data-act="exit-local">Salir al menú</button>' };
    if (L.kind === 'tourney') { app.ltResult = { win, sc: g.scores.slice() }; o.actions = '<button class="btn primary" data-act="lt-continue">Ver el cuadro →</button>'; }
    if (L.kind === 'career') careerEnd(o);
    if (L.opts.onEnd) L.opts.onEnd(o, L);
    showEnd(o);
  }

  // ------------------------------------------------------- torneo local (vs CPU)
  const pairUp = (list) => { const r = []; for (let i = 0; i < list.length; i += 2) r.push({ a: list[i], b: list[i + 1] == null ? null : list[i + 1], w: null, sc: null }); return r; };
  function ltStart() {
    const sportControl = $('#localSport') || $('#ltSport');
    const diffControl = $('#localDiff') || $('#diffSel');
    const sizeControl = $('#localSize') || $('#cpuMode');
    const sport = sportControl && ['football', 'basketball', 'mixed', 'crazy'].includes(sportControl.value) ? sportControl.value : 'basketball';
    const diff = +(diffControl ? diffControl.value : 2);
    const size = +(sizeControl ? sizeControl.value : 1) === 2 ? 2 : 1;
    const pool = ['Max', 'Luna', 'Rayo', 'Kira', 'Dani', 'Zeta', 'Toni', 'Nova', 'Biel', 'Ari', 'Leo', 'Mia'];
    pool.sort(() => Math.random() - 0.5);
    const entrants = [];
    if (size === 2) {
      const teammate = Object.assign({}, randOpp(app.team), { team: app.team });
      entrants.push({ name: app.name + ' + ' + teammate.name, players: [myInfo(), teammate] });
      for (let i = 0; i < 6; i += 2) {
        const team = (app.team + 1 + i / 2) % TEAMS.length;
        const roster = [0, 1].map((j) => ({ name: pool[i + j] + ' (CPU)', char: Math.floor(Math.random() * CHARS.length), team }));
        entrants.push({ name: roster.map((player) => player.name).join(' + '), players: roster });
      }
    } else {
      entrants.push({ name: app.name, players: [myInfo()] });
      for (let i = 0; i < 7; i++) {
        const player = { name: pool[i] + ' (CPU)', char: Math.floor(Math.random() * CHARS.length), team: (app.team + 1 + i) % TEAMS.length };
        entrants.push({ name: player.name, players: [player] });
      }
    }
    const order = [0, ...entrants.slice(1).map((_, i) => i + 1).sort(() => Math.random() - 0.5)];
    const names = {}; entrants.forEach((entry, i) => { names[i] = entry.name; });
    const totalRounds = Math.ceil(Math.log2(Math.max(2, entrants.length)));
    const roundSports = [sport === 'mixed' ? FootballSim.tournamentRoundSport(0, totalRounds) : sport];
    app.lt = { entrants, diff, size, sport, mode: sport === 'crazy' ? $('#localCrazy').value : '', venue: $('#localVenue').value, totalRounds, tr: { fmt: 'elim', sport, totalRounds, roundSports, status: 'running', round: 0, champion: null, names, rounds: [pairUp(order)], nextIn: 0 } };
    ltShow();
  }
  function ltMySlot() { const tr = app.lt.tr; return tr.rounds[tr.round].find((s) => s.a === 0 || s.b === 0); }
  function ltShow(msg) {
    const lt = app.lt, tr = lt.tr;
    const alive = tr.status === 'running';
    let h = '<div class="panel tournament-panel" style="min-width:min(760px,94vw)"><h2>' + (lt.sport === 'crazy' ? 'Torneo loco 🤪' : lt.sport === 'mixed' ? 'Torneo mixto 🔀' : 'Torneo de ' + (lt.sport === 'football' ? 'fútbol ⚽' : 'baloncesto 🏀')) + '</h2>' +
      (tr.status === 'done' ? tournamentPodiumHTML(tr) : '') +
      (msg ? '<p>' + msg + '</p>' : '') + bracketHTML(tr);
    if (alive) h += '<button class="btn primary" data-act="lt-play">Jugar mi partido</button><button class="btn" data-act="lt-exit">Abandonar torneo</button>';
    else h += '<button class="btn primary" data-act="lt-exit">Volver al menú</button>';
    h += '</div>';
    app.screen === 'game' ? showScreen('menu') : null;
    showPanel(h);
  }
  function tournamentPodiumHTML(tr) {
    if (!tr || tr.status !== 'done' || tr.champion == null) return '';
    let runnerUp = null, third = null;
    if (tr.fmt === 'liga' && tr.table && tr.table.length) {
      const ranking = tr.table;
      runnerUp = ranking.find((row) => row.id !== tr.champion)?.id ?? null;
      third = ranking.find((row) => row.id !== tr.champion && row.id !== runnerUp)?.id ?? null;
    } else {
      const finalRound = tr.rounds[tr.rounds.length - 1] || [];
      const final = finalRound.find((slot) => slot.a === tr.champion || slot.b === tr.champion);
      if (final) runnerUp = final.a === tr.champion ? final.b : final.a;
      const semi = tr.rounds.length > 1 ? tr.rounds[tr.rounds.length - 2] : [];
      const thirdCandidates = semi.filter((slot) => slot.w != null && slot.a != null && slot.b != null)
        .map((slot) => {
          const loser = slot.w === slot.a ? slot.b : slot.a;
          const loserScore = slot.sc ? slot.sc[slot.a === loser ? 0 : 1] : 0;
          const winnerScore = slot.sc ? slot.sc[slot.w === slot.a ? 0 : 1] : 0;
          return { id: loser, score: loserScore, margin: winnerScore - loserScore };
        }).sort((a, b) => a.margin - b.margin || b.score - a.score);
      third = thirdCandidates.length ? thirdCandidates[0].id : null;
    }
    const playerLabel = (id) => id == null ? '—' : esc(tr.names[id] || 'Jugador');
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
    if (slot.b == null) { slot.w = slot.a; return; }
    const aw = Math.random() < 0.5;
    const hi = roundSport === 'football' ? 1 + Math.floor(Math.random() * 5) : 18 + Math.floor(Math.random() * 14);
    const lo = roundSport === 'football' ? Math.floor(Math.random() * Math.max(1, hi)) : Math.max(4, hi - 2 - Math.floor(Math.random() * 12));
    slot.w = aw ? slot.a : slot.b; slot.sc = aw ? [hi, lo] : [lo, hi];
  }
  function ltAdvance() {
    const lt = app.lt, tr = lt.tr, r = tr.rounds[tr.round];
    const roundSport = lt.sport === 'mixed' ? FootballSim.tournamentRoundSport(tr.round, lt.totalRounds) : lt.sport;
    tr.roundSports[tr.round] = roundSport;
    r.forEach((s) => { if (s.w == null) ltSim(s, roundSport); });
    const winners = r.map((s) => s.w);
    if (winners.length === 1) { tr.champion = winners[0]; tr.status = 'done'; } else {
      tr.rounds.push(pairUp(winners)); tr.round++;
      tr.roundSports[tr.round] = lt.sport === 'mixed' ? FootballSim.tournamentRoundSport(tr.round, lt.totalRounds) : lt.sport;
    }
  }
  function ltAfterMatch(win, sc) {
    const lt = app.lt, tr = lt.tr, slot = ltMySlot();
    slot.w = win ? 0 : (slot.a === 0 ? slot.b : slot.a);
    slot.sc = slot.a === 0 ? sc : [sc[1], sc[0]];
    ltAdvance();
    let msg;
    if (!win) {
      while (tr.status !== 'done') ltAdvance();
      msg = '<b>Has sido eliminado.</b>';
    } else if (tr.champion === 0) msg = '🏆 <b>¡Eres el campeón del torneo!</b>';
    else msg = '<b>¡Torneo terminado! Aquí tienes el podio final.</b>';
    if (win && tr.champion === 0) R.sfx('win');
    app.mode = null; app.local = null;
    ltShow(msg);
  }
  function ltPlay() {
    const lt = app.lt, slot = ltMySlot();
    const oppId = slot.a === 0 ? slot.b : slot.a;
    const players = [
      ...lt.entrants[0].players.map((player) => Object.assign({}, player, { side: 0 })),
      ...lt.entrants[oppId].players.map((player) => Object.assign({}, player, { side: 1 })),
    ];
    const sport = lt.sport === 'mixed' ? FootballSim.tournamentRoundSport(lt.tr.round, lt.totalRounds) : lt.sport;
    startLocal({ kind: 'tourney', size: lt.size, diff: lt.diff, players, sport, mode: lt.mode, venue: lt.venue });
  }

  // ----------------------------------------------------------------- bracket
  const nameOf = (tr, id) => (id == null ? '—' : esc(tr.names[id] != null ? tr.names[id] : 'J' + id));
  function slotHTML(tr, s) {
    const rowA = '<div class="' + (s.w != null ? (s.w === s.a ? 'win' : 'lose') : '') + '"><span>' + nameOf(tr, s.a) + '</span><b>' + (s.sc ? s.sc[0] : '') + '</b></div>';
    const rowB = s.b == null ? '<div class="tbd"><span>pasa directo</span></div>'
      : '<div class="' + (s.w != null ? (s.w === s.b ? 'win' : 'lose') : '') + '"><span>' + nameOf(tr, s.b) + '</span><b>' + (s.sc ? s.sc[1] : '') + '</b></div>';
    return '<div class="bm' + (s.live ? ' live' : '') + '">' + rowA + rowB + '</div>';
  }
  function bracketHTML(tr) {
    let h = tr.sport ? '<p class="tourney-sport">' + (tr.sport === 'crazy' ? '🤪 TORNEO DE MODOS LOCOS' : tr.sport === 'mixed' ? '🔀 TORNEO MIXTO · FINAL DE BALONCESTO' : tr.sport === 'football' ? '⚽ TORNEO DE FÚTBOL' : '🏀 TORNEO DE BALONCESTO') + '</p>' : '';
    if (tr.champion != null) h += '<div class="champ">🏆 ' + nameOf(tr, tr.champion) + '</div>';
    if (tr.fmt === 'elim') {
      h += '<div class="bracket">';
      tr.rounds.forEach((r, ri) => {
        const title = r.length === 1 ? 'Final' : r.length === 2 ? 'Semifinales' : r.length === 4 ? 'Cuartos' : 'Ronda ' + (ri + 1);
        const roundSport = tr.roundSports && tr.roundSports[ri] || (tr.sport === 'mixed' ? null : tr.sport);
        const sportTag = roundSport === 'football' ? ' · ⚽ Fútbol' : roundSport === 'basketball' ? ' · 🏀 Basket' : '';
        h += '<div class="bcol"><h4>' + title + sportTag + '</h4>' + r.map((s) => slotHTML(tr, s)).join('') + '</div>';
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
  function renderParty() {
    const p = app.party; if (!p) return;
    const me = p.you, isHost = p.host === me, tr = p.tourney, running = !!(tr && tr.status === 'running');
    $('#pCode').textContent = p.code;
    $('#pCount').textContent = '(' + p.members.length + '/32)';
    const meBusy = p.members.find((x) => x.id === me);
    const freeMembers = p.members.filter((member) => !member.busy).length;
    $('#pMembers').innerHTML = p.members.map((m) => {
      const canChal = m.id !== me && !running && !m.busy && !(meBusy && meBusy.busy);
      return '<div class="mcard' + (m.id === me ? ' me' : '') + '"><canvas class="mthumb" width="120" height="150" data-mid="' + m.id + '"></canvas><div class="mname">' + (m.id === p.host ? '👑 ' : '') + esc(m.name) + '</div><div class="mtags">' +
        (m.id === me ? '<span class="tag">(tú)</span>' : '') + (m.busy ? '<span class="tag busy">jugando</span>' : '') + '</div>' +
        (canChal ? '<button class="btn small" data-act="challenge" data-id="' + m.id + '">Retar</button>' : '') + '</div>';
    }).join('');
    app.partyMembers = p.members;
    const dur = $('#pDur'), fmt = $('#pFmt'), mode = $('#pMode'), sport = $('#pSport');
    if (document.activeElement !== dur) dur.value = String(p.settings.dur);
    if (document.activeElement !== fmt) fmt.value = p.settings.fmt;
    if (document.activeElement !== mode) mode.value = String(p.settings.mode || 1);
    if (document.activeElement !== sport) sport.value = p.settings.sport || 'basketball';
    const crazy = $('#pCrazy'), venue = $('#pVenue');
    if (document.activeElement !== crazy) crazy.value = p.settings.crazy;
    if (document.activeElement !== venue) venue.value = p.settings.venue;
    $('#pCrazyRow').classList.toggle('hidden', p.settings.sport !== 'crazy'); $('#pVenueRow').classList.toggle('hidden', p.settings.sport === 'football' || p.settings.sport === 'court');
    const track = $('#pTrack'), tr0 = p.settings.track; $('#pTrackRow').classList.toggle('hidden', p.settings.sport !== 'court');
    if (document.activeElement !== track) { const own = Maker.HOUSE.map((c) => [c.id, c.name]); if (tr0 && !own.some((c) => c[0] === tr0.id)) own.unshift([tr0.id, tr0.name]); track.innerHTML = own.map((c) => '<option value="' + esc(c[0]) + '">' + esc(c[1]) + '</option>').join('') + '<option value="?">Escribir un código…</option>'; if (tr0) track.value = tr0.id; }
    track.disabled = !isHost || running;
    $('#pCrazyHint').textContent = p.settings.sport === 'crazy' ? (Sim.MODES[p.settings.crazy] ? Sim.MODES[p.settings.crazy].text : 'Un modo distinto y al azar en cada partido.') : p.settings.sport === 'court' && p.settings.track ? Maker.tags(p.settings.track).join(' · ') : '';
    crazy.disabled = venue.disabled = !isHost || running;
    dur.disabled = mode.disabled = sport.disabled = !isHost || running;
    fmt.disabled = !isHost || running || p.settings.sport === 'mixed';
    $('#pStart').classList.toggle('hidden', !isHost || running);
    $('#pStart').disabled = p.members.length < (mode.value === '2' ? 4 : 2);
    $('#pStop').classList.toggle('hidden', !(isHost && running));
    $('#pParty2v2').disabled = running || freeMembers < 4;
    $('#pHostHint').textContent = !isHost ? 'Solo el anfitrión puede cambiar los ajustes e iniciar el torneo.' :
      p.members.length < (mode.value === '2' ? 4 : 2) ? 'Invita a tus amigos con el código o el enlace (2 jugadores para 1v1, 4 para 2v2).' : p.settings.sport === 'mixed' ? 'Torneo mixto: rondas alternas de fútbol y baloncesto; la final siempre es baloncesto.' : '';
    $('#pTourneyCard').classList.toggle('hidden', !tr);
    if (tr) $('#pTourney').innerHTML = (tr.status === 'done' ? tournamentPodiumHTML(tr) : '') + bracketHTML(tr);
    $('#pLive').innerHTML = p.live.length
      ? p.live.map((m) => '<div class="livem"><span>' + (m.sport === 'football' ? '⚽ ' : '🏀 ') + esc(m.a) + ' <b>' + m.sc[0] + '–' + m.sc[1] + '</b> ' + esc(m.b) + '<br><small class="dim">' + esc(m.label) + '</small></span><button class="btn" data-act="spectate" data-id="' + m.mid + '">Ver</button></div>').join('')
      : '<p class="hint">Ningún partido ahora mismo.</p>';
  }
  function addChat(name, text) {
    const log = $('#chatLog');
    const p = document.createElement('p');
    if (!name) { p.className = 'sys'; p.textContent = text; } else p.innerHTML = '<b>' + esc(name) + ':</b> ' + esc(text);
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
  $('#pCrazy').addEventListener('change', (e) => send({ t: 'party_set', crazy: e.target.value }));
  $('#pVenue').addEventListener('change', (e) => send({ t: 'party_set', venue: e.target.value }));
  $('#pSport').addEventListener('change', (e) => send(e.target.value === 'court' ? { t: 'party_set', track: (app.party && app.party.settings.track || Maker.HOUSE[0]).id } : { t: 'party_set', sport: e.target.value }));
  $('#pTrack').addEventListener('change', (e) => {
    if (e.target.value !== '?') return send({ t: 'party_set', track: e.target.value });
    e.target.blur(); showPanel('<div class="panel"><h2>Código de la pista</h2><p>Son 6 letras o números. Lo ves al abrir una pista.</p><form id="trackForm"><input id="trackIn" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC234"><button class="btn primary">Usar esta pista</button></form><button class="btn ghost" data-act="ct-close">Cancelar</button></div>');
    $('#trackForm').addEventListener('submit', (ev) => { ev.preventDefault(); send({ t: 'party_set', track: $('#trackIn').value }); hidePanel(); }); $('#trackIn').focus();
  });
  // ---- ajustes reales (se guardan aparte del perfil)
  const settings = { volume: 80, music: 50, vib: true, narrator: true, cb: 'none', subs: true, shake: true, flash: true, fps: false, narRate: 1 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('hoopstars.settings') || '{}')); } catch (e) { /* ignore */ }
  if (!settings.narratorV2) { settings.narrator = true; settings.narratorV2 = true; try { localStorage.setItem('hoopstars.settings', JSON.stringify(settings)); } catch (e) { /* ignore */ } } // el comentarista con voz nace activado
  function applySettings(save) {
    R.setVolume(settings.volume / 100); Music.setVolume(settings.music / 100); $('#musicRange').value = settings.music; $('#musicOut').textContent = settings.music + '%'; R.setNarrator(settings.narrator);
    Object.assign(R.opts, { subs: settings.subs !== false, shake: settings.shake !== false, flash: settings.flash !== false, fps: !!settings.fps, narRate: +settings.narRate || 1 });
    for (const [id, k] of [['subsChk', 'subs'], ['shakeChk', 'shake'], ['flashChk', 'flash'], ['vibChk', 'vib'], ['fpsChk', 'fps']]) { const el = $('#' + id); if (el) el.checked = k === 'fps' ? !!settings.fps : settings[k] !== false; }
    const nr = $('#narRate'), nro = $('#narRateOut'); if (nr) nr.value = settings.narRate; if (nro) nro.textContent = (+settings.narRate).toFixed(2).replace(/0$/, '') + '×';
    const fb = $('#fpsBadge'); if (fb && !settings.fps) fb.classList.add('hidden');
    document.documentElement.style.filter = settings.cb === 'none' ? '' : 'url(#cb-' + settings.cb + ')';
    const v = $('#volumeRange'), o = $('#volumeOut'), n = $('#narratorChk'), c = $('#cbMode');
    if (v) v.value = settings.volume; if (o) o.textContent = settings.volume + '%';
    if (n) n.checked = settings.narrator; if (c) c.value = settings.cb;
    if (save) try { localStorage.setItem('hoopstars.settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }
  $('#volumeRange').addEventListener('input', (e) => { settings.volume = +e.target.value; applySettings(true); R.unlock(); R.sfx('score'); });
  $('#musicRange').addEventListener('input', (e) => { settings.music = +e.target.value; applySettings(true); R.unlock(); });
  $('#narratorChk').addEventListener('change', (e) => { settings.narrator = e.target.checked; applySettings(true); });
  for (const [id, k] of [['subsChk', 'subs'], ['shakeChk', 'shake'], ['flashChk', 'flash'], ['vibChk', 'vib'], ['fpsChk', 'fps']]) $('#' + id).addEventListener('change', (e) => { settings[k] = e.target.checked; applySettings(true); });
  $('#narRate').addEventListener('input', (e) => { settings.narRate = +e.target.value; applySettings(true); });
  $('#narTest').addEventListener('click', () => { R.unlock(); R.say('And that is how you play the game!', { prio: 3, shout: true }); });
  $('#cbMode').addEventListener('change', (e) => { settings.cb = e.target.value; applySettings(true); });
  applySettings(false);

  // ---------------------------------------------------------------- controles
  function resetInputs() { for (const k in held) delete held[k]; for (const k in touch) touch[k] = false; $$('#touch button').forEach((b) => b.classList.remove('on')); app.lastIn = ''; pushInput(); }
  function curInput() {
    const s = { l: false, r: false, u: false, d: false, x: false, z: false, c: false, pass: false, keeperUp: false, keeperDown: false };
    for (const c in held) { const a = KEYMAP[c]; if (!a) continue; if (a === 'w') s[activeSport() === 'football' ? 'keeperUp' : 'u'] = true; else if (a === 's') s[activeSport() === 'football' ? 'keeperDown' : 'd'] = true; else s[a] = true; }
    for (const k in touch) if (touch[k]) s[k] = true;
    return s;
  }
  function pushInput(dash) {
    const s = curInput(); if (dash) s.dash = dash;
    if (app.mode === 'local' && app.local && !app.paused) app.local.engine.setInput(app.local.g.players[0].inp, s);
    else if (app.mode === 'online' && app.you >= 0) {
      const k = JSON.stringify(s);
      if (dash || k !== app.lastIn) { app.lastIn = k; send(Object.assign({ t: 'in' }, s)); }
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
    if (e.code === 'KeyR' && app.mode === 'local' && app.local && app.local.training && !e.repeat) { if (!app.local.opts.onStep) startLocal(app.local.opts); return; }
    if (!e.repeat && /^(Digit|Numpad)[1-6]$/.test(e.code)) { e.preventDefault(); doEmote(+e.code.slice(-1) - 1); return; }
    if (e.code === 'Space' || e.code === 'Enter') { if (e.target.closest && e.target.closest('#overlay')) return; e.preventDefault(); if (!e.repeat) skipNow(); return; }
    const code = e.code || ({ ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown' }[e.key]);
    const a = KEYMAP[code] || KEYMAP[e.key];
    if (!a) return;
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
    if (!KEYMAP[code]) return;
    delete held[code];
    if (app.screen === 'game') { e.preventDefault(); pushInput(); }
  }, true);
  window.addEventListener('blur', () => { resetInputs(); });
  window.addEventListener('pointerdown', () => R.unlock(), { once: false });

  // táctil
  function activeSport() { return app.mode === 'local' && app.local ? app.local.sport : app.sport; }
  function updateGameControls() {
    const football = activeSport() === 'football';
    $('#footballControls').classList.toggle('hidden', !football);
    $('#basketballControls').classList.toggle('hidden', football);
  }
  function updateTouch() { const football = activeSport() === 'football'; $('#touch').classList.toggle('hidden', !(isTouch && app.screen === 'game')); $('#touch').classList.toggle('football', football); }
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
  const vibrate = (ms) => { if (settings.vib !== false && isTouch && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* ignore */ } };
  {
    const pad = $('#pad'), knob = $('#pad .knob'); let id = null, tapDir = 0, tapAt = 0;
    const move = (e) => {
      const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, m = r.width * 0.32, football = activeSport() === 'football';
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
    const end = (e) => { if (e.pointerId !== id) return; id = null; pad.classList.remove('on'); knob.style.transform = ''; touch.l = touch.r = false; if (activeSport() === 'football') touch.u = touch.d = false; pushInput(); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, end);
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const ICONS = {
    shot: '<path d="M12 21V5M5.500 11.500 12 5l6.500 6.500"/>', dunk: '<path d="M4 6h16M7 6l2 9h6l2-9M12 11v10"/>', jump: '<path d="M6 14l6-6 6 6M6 20l6-6 6 6"/>', fake: '<path d="M4 8c5-5 11 5 16 0M4 16c5-5 11 5 16 0"/>',
    guard: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/>', steal: '<path d="M7 12V6.500a1.500 1.500 0 013 0V11V5a1.500 1.500 0 013 0v6-4.500a1.500 1.500 0 013 0V12v-2a1.500 1.500 0 013 0v5c0 4-2.500 6-6 6-4 0-5-2-8-6.500 1-1.500 2-1 3 .5"/>', run: '<path d="M4 7h7M3 12h6M4 17h7M13 5l7 7-7 7"/>', sup: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>', kick: '<circle cx="12" cy="12" r="9"/><path d="M12 7.500l4 3-1.500 4.500h-5L8 10.500z"/>', pass: '<path d="M3 12h15M12 6l6 6-6 6"/>',
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>';
  $$('#touch .football-only').forEach((b) => { b.querySelector('.ti').innerHTML = icon({ x: 'steal', c: 'kick', pass: 'pass', z: 'sup' }[b.dataset.k]); });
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
  // Botes y chirridos de zapatilla: detalles pequeños que hacen que la pista parezca de verdad.
  function footSounds(v) {
    const s = v.s, me = s.p[Math.max(0, v.you)]; if (s.ph !== 'play' || app.paused || s.sp) return;
    if (Math.abs(me.vx) > 120 && Math.abs(foot.vx) > 120 && me.vx * foot.vx < 0 && me.y >= Sim.FLOOR - 1) R.sfx('squeak');
    if (Math.abs(me.vx) > 60) foot.vx = me.vx;
    const h = s.b.h, p = h >= 0 && s.p[h], beat = Math.floor((s.gt * 9) / Math.PI);
    if (p && beat !== foot.beat && !p.sh && !p.du && !p.fk) R.sfx('dribble', h === v.you ? 1 : 0.5); foot.beat = beat;
  }
  function soundtrack() {
    let want = { song: 'menu', duck: false, level: 1 };
    if (app.screen === 'game') {
      const s = lastView && lastView.s, L = app.mode === 'local' && app.local, playing = !!s && app.mode;
      const left = s && Number.isFinite(s.t) ? s.t : 99, hot = playing && !s.tr && s.ph !== 'over' && (s.ot || (left > 0 && left <= 15));
      want = { song: (L && L.opts.song) || 'match', heat: hot ? 1 : 0, duck: R.speaking() || app.ended, level: app.paused ? 0.35 : 1, crowd: app.paused || (L && L.training) ? 0 : 0.25 + (R.fx.hype || 0) * 0.75 };
    } else if (Game.pages[app.menuPage] && Game.pages[app.menuPage].song) want.song = Game.pages[app.menuPage].song;
    Music.update(want);
  }
  document.addEventListener('pointerdown', (e) => { if (app.screen !== 'game' && e.target.closest && e.target.closest('button, .btn, select')) R.sfx(e.target.closest('[data-menu-page],[data-menu-subpage]') ? 'open' : 'ui'); });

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
    if (L && !L.training && Math.random() < 0.5) setTimeout(() => { if (app.local === L && !L.endShown) R.emote(L.info.length === 4 ? 2 : 1, R.EMOTES[Math.floor(Math.random() * R.EMOTES.length)]); }, 700 + Math.random() * 700);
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
  function searchToCpu() { stopSearch(); send({ t: 'unqueue' }); send({ t: 'alone' }); startLocal({ kind: 'quick', diff: 2, size: 1, sport: pickedSport(), venue: 'random' }); }
  function onLobby(m) {
    app.lobby = m;
    for (const id of ['onlineNow', 'searchOnline']) { const el = $('#' + id); if (el) el.textContent = onlineText(); }
    const call = $('#lobbyCall'), show = m.looking > 0 && !app.looking && app.screen === 'menu';
    call.classList.toggle('hidden', !show);
    if (show) call.querySelector('span').textContent = '🔔 ' + (m.name || 'Alguien') + ' busca rival ahora mismo';
  }
  // ---- selectores de modo loco y pista
  function buildPickers() {
    const modes = '<option value="random">🎲 Sorpresa</option>' + Object.entries(Sim.MODES).map(([id, m]) => '<option value="' + id + '">' + m.icon + ' ' + m.name + '</option>').join('');
    const venues = Object.entries(Sim.VENUES).map(([id, name]) => '<option value="' + id + '">' + name + '</option>').join('') + '<option value="random">🎲 Al azar</option>';
    $('#localCrazy').innerHTML = $('#pCrazy').innerHTML = modes; $('#localVenue').innerHTML = $('#pVenue').innerHTML = venues;
    const sync = () => {
      const sport = $('#localSport').value, crazy = $('#localCrazy').value;
      $('#localCrazyRow').classList.toggle('hidden', sport !== 'crazy'); $('#localVenueRow').classList.toggle('hidden', sport === 'football');
      $('#localModeHint').textContent = sport === 'crazy' ? (Sim.MODES[crazy] ? Sim.MODES[crazy].text : 'Un modo loco distinto y al azar cada vez.') : $('#localMode').value === 'tourney' ? 'Compite en un cuadro de torneo contra la CPU.' : sport === 'mixed' ? 'Cada partido puede ser de fútbol o de baloncesto.' : 'Partido individual contra la CPU.';
    };
    for (const id of ['localSport', 'localCrazy', 'localMode']) $('#' + id).addEventListener('change', sync);
    sync();
    $('#emoteWheel').innerHTML = R.EMOTES.map((e, i) => '<button data-act="emote" data-i="' + i + '" aria-label="Emote ' + (i + 1) + '">' + e + '<small>' + (i + 1) + '</small></button>').join('');
    if (!document.documentElement.requestFullscreen) $('#fullBtn').classList.add('hidden');
  }
  // ---- portada viva: un partido de verdad entre CPUs, con tu jugador
  function drawDemo(dt, t) {
    const canvas = $('#bgCv'), on = (app.menuPage || 'play') === 'play' && (app.menuSub || 'home') === 'home';
    document.body.classList.toggle('live-home', on);
    if (!on) return;
    const me = myInfo(), look = JSON.stringify(me);
    let D = app.demo;
    if (!D || D.look !== look || D.age > 75) {
      const info = Sim.separateTeams([me, randOpp(app.team)]);
      D = app.demo = { look, age: 0, acc: 0, info, venue: Sim.resolveVenue('random'), ai: [Sim.newAI(3, { dunk: 0.5 }), Sim.newAI(2, { dunk: 0.4 })], g: Sim.createGame({ duration: 9999, players: info, countdown: 0.05 }) };
      R.resetFx();
    }
    D.age += dt; D.acc = Math.min(0.1, D.acc + dt); R.quiet = 2;
    const fc = fxCtx();
    while (D.acc >= DT && !(calm && D.age > 3)) { D.acc -= DT; D.ai.forEach((a, i) => Sim.aiStep(D.g, i, a, DT)); Sim.step(D.g, DT); const ev = D.g.ev; D.g.ev = []; for (const e of ev) R.onEvent(e, fc); }
    R.fx.stop = 0;
    const s = Sim.snapshot(D.g); s.cn = null; s.sp = null; s.ot = 0;
    R.drawScene(canvas.getContext('2d'), { s, info: D.info, you: 0, venue: D.venue, demo: true, t }, dt);
    R.quiet = 0;
  }
  // -------------------------------------------------------------------- pausa
  function controlsHTML(backAct) {
    if (activeSport() === 'football') return '<div class="panel"><h2>Controles de fútbol</h2><table class="keys">' +
      '<tr><td><kbd>←</kbd> <kbd>→</kbd> · <kbd>A</kbd> <kbd>D</kbd></td><td>Mover al jugador por el campo</td></tr>' +
      '<tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>Subir y bajar con el jugador</td></tr>' +
      '<tr><td><kbd>W</kbd> <kbd>S</kbd></td><td>Mover el portero arriba y abajo</td></tr>' +
      '<tr><td><kbd>X</kbd></td><td>Robar con entrada</td></tr>' +
      '<tr><td><kbd>C</kbd></td><td>Chutar a portería</td></tr>' +
      '<tr><td><kbd>V</kbd></td><td>Pasar al compañero</td></tr>' +
      '<tr><td><kbd>Z</kbd> · <kbd>K</kbd></td><td>SUPER con la barra llena: gol garantizado</td></tr>' +
      '<tr><td><kbd>1</kbd> – <kbd>6</kbd></td><td>Emotes</td></tr><tr><td><kbd>Esc</kbd></td><td>Pausa</td></tr></table><button class="btn primary" data-act="' + backAct + '">Volver</button></div>';
    return '<div class="panel"><h2>Controles</h2><table class="keys">' +
      '<tr><td><kbd>←</kbd> <kbd>→</kbd> · <kbd>A</kbd> <kbd>D</kbd></td><td>Moverte</td></tr>' +
      '<tr><td><kbd>↑</kbd> · <kbd>W</kbd></td><td>Mantén para cargar el tiro y suelta para fijar la precisión. Sin balón: saltar para bloquear.</td></tr>' +
      '<tr><td><kbd>↓</kbd> · <kbd>S</kbd></td><td>Amagar (con balón). Sin balón: brazos arriba para defender y bloquear.</td></tr>' +
      '<tr><td><kbd>X</kbd> · <kbd>L</kbd></td><td>Robar el balón</td></tr>' +
      '<tr><td><kbd>Z</kbd> · <kbd>K</kbd></td><td>Supertirada (con la barra SUPER llena)</td></tr>' +
      '<tr><td>2× <kbd>←</kbd> / <kbd>→</kbd></td><td>Correr (dash)</td></tr>' +
      '<tr><td><kbd>1</kbd> – <kbd>6</kbd></td><td>Emotes: ' + R.EMOTES.join(' ') + '</td></tr>' +
      '<tr><td><kbd>Esc</kbd></td><td>Menú de pausa</td></tr></table>' +
      '<p style="text-align:left">Canasta de 2 puntos dentro de la línea discontinua y de 3 detrás. Gana quien más puntos tenga al acabar el tiempo; si hay empate, canasta de oro: el primero que meta gana. ' +
      'Para bloquear, salta justo cuando el rival salta a tirar. En móvil usa los botones de pantalla (doble toque en ◀ ▶ para correr).</p>' +
      '<button class="btn primary" data-act="' + backAct + '">Volver</button></div>';
  }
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
    Game.onLeave.forEach((f) => f()); hidePanel(); app.mode = null; app.local = null; app.match = null; app.paused = false;
    showScreen(app.party ? 'party' : 'menu');
    if (app.party) renderParty();
  }

  function act(a, el) {
    // El sonido nunca debe bloquear una acción de juego o de red.
    if (window.R && typeof window.R.unlock === 'function') {
      try { window.R.unlock(); } catch (error) { console.warn('Audio unlock failed:', error); }
    }
    switch (a) {
      case 'char-': app.char = (app.char + CHARS.length - 1) % CHARS.length; saveProfile(); renderMenu(); break;
      case 'char+': app.char = (app.char + 1) % CHARS.length; saveProfile(); renderMenu(); break;
      case 'build-toggle': app.buildMode = app.buildMode === 'custom' ? 'preset' : 'custom'; saveProfile(); renderMenu(); break;
      case 'build-point': adjustBuild(el.dataset.stat, +el.dataset.delta); break;
      case 'shop': app.tryOn = null; openShop(); break;
      case 'party-shop': app.tryOn = null; app.shopCategory = app.shopCategory || 'uniforms'; openShop(); break;
      case 'party-shop-close': app.tryOn = null; hidePanel(); break;
      case 'shop-code': toggleUnlockCode(); break;
      case 'account-register': openAccount('register'); break;
      case 'account-login': openAccount('login'); break;
      case 'account-sync': syncAccountProfile(); toast('Perfil sincronizado con la cuenta.'); break;
      case 'account-logout': logoutHere(); break;
      case 'account-logout-all': logoutEverywhere(); break;
      case 'account-password': openPasswordChange(); break;
      case 'account-open': setMenuPage('options'); break;
      case 'career-play': playCareer(); break;
      case 'career-train': if (Career.train(app.progress.career, el.dataset.skill)) { R.sfx('score'); saveProfile(); renderCareer(); } break;
      case 'career-sponsor': app.progress.career.sponsor = el.dataset.id; saveProfile(); renderCareer(); break;
      case 'career-season': Career.nextSeason(app.progress.career); saveProfile(); renderCareer(); break;
      case 'career-open': exitToMenu(); setMenuPage('career'); break;
      case 'rank-tab': app.rankTab = el.dataset.tab; renderGoals(); break;
      case 'rank-prize': claimPrize(); break;
      case 'hint-close': app.hintClosed = true; renderHomeHint(); break;
      case 'stats-refresh': openStats(); break;
      case 'stats-tab': app.statsTab = el.dataset.tab; renderStats(); break;
      case 'emotes': $('#emoteWheel').classList.toggle('hidden'); break;
      case 'emote': doEmote(+el.dataset.i); $('#emoteWheel').classList.add('hidden'); break;
      case 'fullscreen': toggleFullscreen(); break;
      case 'share-card': shareCard(el); break;
      case 'quick-match': quickMatch(); break;
      case 'search-cpu': searchToCpu(); break;
      case 'lt-continue': { const r = app.ltResult; ltAfterMatch(r.win, r.sc); break; }
      case 'ranking-refresh': refreshRanking(); break;
      case 'mute': app.muted = !app.muted; R.setMuted(app.muted); saveProfile(); renderMenu(); if (app.screen === 'game' && !$('#overlay').classList.contains('hidden')) openPause(); break;
      case 'controls': showPanel(controlsHTML('close-modal')); break;
      case 'controls-game': showPanel(controlsHTML('pause-open')); break;
      case 'close-modal': app.tryOn = null; hidePanel(); break;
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
      case 'party-2v2': send({ t: 'party_match' }); break;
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

      case 'local-start': {
        const sport = $('#localSport').value;
        if ($('#localMode').value === 'tourney') { ltStart(); break; }
        if (sport === 'football' || sport === 'basketball') { app.sport = sport; saveProfile(); }
        startLocal({ kind: 'quick', diff: +$('#localDiff').value, size: +$('#localSize').value, sport, mode: sport === 'crazy' ? $('#localCrazy').value : '', venue: $('#localVenue').value });
        break;
      }
      case 'quick-cpu': startLocal({ kind: 'quick', diff: $('#diffSel') ? +$('#diffSel').value : 2, size: $('#cpuMode') ? +$('#cpuMode').value : 1, sport: pickedSport() }); break;
      case 'training': showPanel('<div class="panel train-pick"><h2>Entrenar</h2><button class="btn primary" data-act="tuto-start">🎓 Tutorial<small>Aprende todo en dos minutos</small></button><button class="btn" data-act="free-training">🏀 Pista libre<small>Practica sin reloj ni rival</small></button><button class="btn ghost" data-act="close">Cerrar</button></div>'); break;
      case 'free-training': hidePanel(); startLocal({ kind: 'training', training: true, sport: pickedSport() }); break;
      case 'local-rematch': startLocal(app.local ? app.local.opts : { kind: 'quick', diff: 2 }); break;
      case 'exit-local': exitToMenu(); break;
      case 'tourney-cpu': ltStart(); break;
      case 'lt-play': ltPlay(); break;
      case 'lt-exit': app.lt = null; hidePanel(); showScreen('menu'); break;
      default: if (Game.acts[a]) Game.acts[a](el); break;
    }
  }
  function setMenuSubpage(page) {
    const isHome = page === 'home';
    const hub = $('.mode-hub');
    const heading = $('[data-menu-section="play"] > .page-heading');
    if (hub) hub.classList.toggle('hidden', !isHome);
    const hc = $('#homeCard'); if (hc) hc.classList.toggle('hidden', !isHome);
    app.menuSub = page;
    void heading;
    document.querySelectorAll('[data-menu-subsection]').forEach((section) => {
      section.classList.toggle('hidden', section.dataset.menuSubsection !== page);
    });
    const menu = $('#menu');
    if (menu) menu.scrollTop = 0;
  }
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
    if (page === 'play') setMenuSubpage('home');
    app.menuPage = page;
    if (page === 'career') renderCareer();
    if (page === 'pass') renderPass();
    if (page === 'goals') { renderGoals(); refreshRanking(); }
    if (page === 'options') renderAccount();
    if (Game.pages[page]) Game.pages[page].render();
    const menu = $('#menu');
    if (menu) menu.scrollTop = 0;
  }



  // ------------------------------------------------------------ bucle principal
  function startLoop() { if (!rafOn) { rafOn = true; last = performance.now(); requestAnimationFrame(frame); } }

  function getView(t) {
    if (app.mode === 'local' && app.local) {
      const L = app.local;
      return { s: L.engine.snapshot(L.g), info: L.info, you: 0, sport: L.sport, venue: L.venue, h2h: L.kind === 'career' ? careerRecord(L.opts.rival) : null, skipHint: SKIP, t, cdSub: L.training ? L.opts.label || 'Entrenamiento' : (L.opts.label || (L.kind === 'tourney' ? 'Torneo' : '¡Suerte!')) };
    }
    if (app.mode === 'online' && app.disp && app.match) {
      return { s: app.disp, info: app.match.players, you: app.you, sport: app.sport, venue: app.match.venue, h2h: app.h2h, skipHint: app.you < 0 ? ' ' : app.skipText || SKIP, t, cdSub: app.you < 0 ? 'Espectador' : app.match.label };
    }
    return null;
  }

  function frame(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    const t = ts / 1000;
    if (app.screen === 'game') watchSpeed(dt);
    soundtrack();
    if (app.screen === 'game' && app.replay) drawReplay(dt, t);
    else if (app.screen === 'game') {
      if (R.fx.stop > 0) R.fx.stop -= dt; // golpe: todo se congela un instante
      if (app.mode === 'local') stepLocal(dt);
      else if (app.mode === 'online' && !(R.fx.stop > 0)) updateDisp(dt);
      const v = getView(t);
      if (v) {
        $('#touch').classList.toggle('intro-active', !!v.s.intro);
        if (v.sport === 'football') FootballSim.drawScene(ctx, v, dt); else R.drawScene(ctx, v, dt);
        if (app.local && app.mode === 'local' && app.local.opts.drawWorld && !v.s.sp) { R.worldIn(ctx); app.local.opts.drawWorld(ctx, t); }
        if (v.sport !== 'football') { touchLabels(v); footSounds(v, dt); }
        const s = v.s, W = R.view.VW, H = R.view.VH;
        heartbeat(s, dt); controlsHint(s, dt); R.viewIn(ctx);
        if (s.intro && !app.introSeen) { app.introSeen = true; R.sfx('door'); R.sfx('roar', 0.8); }
        if (!s.intro && app.introSeen === true) { app.introSeen = 1; if (app.local && app.local.opts.says) R.emote(1, app.local.opts.says[0]); }
        if (s.ph === 'countdown' && s.tp && !s.intro) {
          const n = Math.ceil(s.pt);
          if (n !== app.lastCd) { app.lastCd = n; if (n > 0) R.sfx('beep'); }
        } else app.lastCd = null;
        if (app.mode === 'online' && app.you < 0) {
          ctx.save(); ctx.font = '700 14px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.6)'; R.rr(ctx, W / 2 - 60, 70, 120, 22, 10); ctx.fill();
          ctx.fillStyle = '#ffd34d'; ctx.fillText('👁 ESPECTADOR', W / 2, 86); ctx.restore();
        }
        if (app.mode === 'local' && app.local.training && !app.local.opts.onStep) {
          ctx.save(); ctx.font = '700 13px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.55)'; R.rr(ctx, W / 2 - 95, H - 30, 190, 22, 10); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText('ENTRENAMIENTO · R reiniciar', W / 2, H - 14); ctx.restore();
        }
      }
    } else if (app.screen === 'menu') {
      drawDemo(dt, t);
      const ccv = $('#careerCv'); if (ccv && ccv.offsetParent) drawCareerRival(ccv, t);
      drawPassPreview(t);
      const pg = Game.pages[app.menuPage]; if (pg && pg.draw) pg.draw(t, dt);
      const hcv = $('#homeCv');
      if (hcv && hcv.offsetParent) { const look = previewLook(); R.drawPreview(hcv, look.char, app.team, t, app.animations, look.cust, { angle: 0.55 + Math.sin(t * 0.7) * 0.4 }); }
      const cv = $('#prevCv');
      if (cv) { const look = previewLook(); R.drawPreview(cv, look.char, app.team, t, app.animations, look.cust, pv); }
      const sp2 = $('#standsPv');
      if (sp2) { const look = previewLook(); R.drawStandsPreview(sp2, { team: app.team, name: app.name, customization: look.cust }, t); }
      const fp = $('#fxPv');
      if (fp) { const look = previewLook(); R.drawEffectPreview(fp, look.cust.packPreview || app.animations.pack, look.cust.fxColor, t); }
    }
    if (app.screen === 'party' && app.partyMembers) {
      for (const cv of $$('.mthumb')) {
        const m = app.partyMembers.find((x) => String(x.id) === cv.dataset.mid);
        if (m) R.drawPreview(cv, m.char || 0, m.team || 0, t, m.animations, m.customization, { angle: 0.5 + Math.sin(t * 0.8) * 0.35 });
      }
    }
    if (pv.auto && !pv.drag) pv.angle += 0.012;
    const sp = $('#shopPv');
    if (sp && !$('#modal').classList.contains('hidden')) { const look = previewLook(); R.drawPreview(sp, look.char, app.team, t, app.animations, look.cust, pv); }
    if (R.opts.fps) { fpsN++; if (t - fpsT >= 0.5) { const fb = $('#fpsBadge'); if (fb) { fb.textContent = Math.round(fpsN / (t - fpsT)) + ' FPS'; fb.classList.remove('hidden'); } fpsN = 0; fpsT = t; } }
    requestAnimationFrame(frame);
  }
  let fpsN = 0, fpsT = 0;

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
  const Game = window.Game = { onLeave: [() => { Courts.floorText = ''; }], app, $, esc, toast, api, R, showPanel, hidePanel, startLocal, exitToMenu, setMenuPage, saveProfile, renderMenu, myInfo, giveGoalReward, randOpp, acts: {}, pages: {} };
  // ------------------------------------------------------------------- inicio
  bindHub();
  loadProfile();
  renderMenu();
  restoreAccount();
  fit();
  updateTouch();
  buildPickers();
  startLoop();

  // enlace de invitación ?party=CODE
  const q = new URLSearchParams(location.search).get('party');
  // Conectar desde el principio permite avisarte cuando alguien busca partido.
  if (!q) connect().catch(() => { /* se puede jugar sin conexión */ });
  if (q) {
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
