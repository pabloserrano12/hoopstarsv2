/* HoopStars V2 - menus, networking, controls and game loop */
(function () {
  'use strict';
  const { W, H, FLOOR, TEAMS, CHARS, DT } = Sim;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cv = $('#cv'), ctx = cv.getContext('2d');

  // ---------------------------------------------------------------- estado
  const app = {
    name: '', char: 0, team: 0, buildMode: 'preset', build: Sim.normalizeBuild(), animations: Sim.normalizeAnimations(),
    ws: null, myId: null, party: null, screen: 'menu', mode: null,
    match: null, you: -1, snap: null, disp: null, local: null, lt: null, paused: false, ended: false,
    lastIn: '', lastCd: null, muted: false, account: null, accountToken: '',
    shop: { coins: 0, owned: ['neon', 'uniforms:classic', 'colors:team', 'shoes:court', 'characters:char-0', 'commentators:classic', 'hair:fade', 'faces:clean', 'skin:skin-light', 'crowd:colors', 'shorts:classic'], stats: { matches: 0, wins: 0, threes: 0, dunks: 0, blocks: 0 } },
    customization: Sim.normalizeCustomization(),
    shopCategory: 'packs',
    rewardGuard: null,
  };

  function normalizeShop(value) {
    value = value && typeof value === 'object' ? value : {};
    const stats = value.stats && typeof value.stats === 'object' ? value.stats : {};
    const keys = ['matches', 'wins', 'threes', 'dunks', 'blocks'];
    const normalizedStats = {};
    for (const key of keys) normalizedStats[key] = Math.max(0, Math.floor(Number(stats[key]) || 0));
    const owned = Array.isArray(value.owned) ? value.owned.filter((id) => typeof id === 'string').slice(0, 500) : [];
    if (!owned.includes('neon')) owned.unshift('neon');
    for (const basic of ['uniforms:classic', 'colors:team', 'shoes:court', 'characters:char-0', 'commentators:classic', 'hair:fade', 'faces:clean', 'skin:skin-light', 'crowd:colors', 'shorts:classic']) if (!owned.includes(basic)) owned.push(basic);
    if (value.unlockAll === true) {
      for (const category of ['packs', 'uniforms', 'shorts', 'colors', 'shoes', 'characters', 'commentators', 'hair', 'faces', 'skin', 'crowd', 'builds']) {
        for (const item of Sim.SHOP_CATALOG[category]) {
          const key = category === 'packs' ? item.id : category + ':' + item.id;
          if (!owned.includes(key)) owned.push(key);
        }
      }
    }
    return { coins: Math.max(0, Math.floor(Number(value.coins) || 0)), owned, stats: normalizedStats, unlockAll: value.unlockAll === true };
  }
  function recordShopEvent(event) {
    if (!event) return;
    let changed = false;
    if (event.e === 'score' && event.three) { app.shop.stats.threes++; changed = true; }
    if (event.e === 'score' && event.dunk) { app.shop.stats.dunks++; changed = true; }
    if (event.e === 'block' || event.e === 'dunk_block') { app.shop.stats.blocks++; changed = true; }
    if (changed) saveProfile();
  }
  function rewardMatch(won, key) {
    if (app.rewardGuard === key) return 0;
    app.rewardGuard = key;
    app.shop.stats.matches++;
    if (won) app.shop.stats.wins++;
    app.shop.coins += won ? 120 : 45;
    saveProfile();
    return won ? 120 : 45;
  }

  function loadProfile() {
    try {
      const p = JSON.parse(localStorage.getItem('hoopstars.profile') || '{}');
      app.name = (p.name || '').slice(0, 14);
      app.char = (p.char | 0) % CHARS.length;
      app.team = (p.team | 0) % TEAMS.length;
      app.buildMode = p.buildMode === 'custom' ? 'custom' : 'preset';
      app.build = Sim.normalizeBuild(p.build);
      app.animations = Sim.normalizeAnimations(p.animations);
      app.muted = !!p.muted;
      app.customization = Sim.normalizeCustomization(p.customization);
      app.shop = normalizeShop(p.shop);
      if (app.buildMode === 'custom' && !app.shop.owned.includes('builds:my-build')) app.buildMode = 'preset';
    } catch (e) { /* ignore */ }
    if (!app.name) app.name = 'Jugador' + (100 + Math.floor(Math.random() * 900));
    R.setMuted(app.muted);
  }
  function saveProfile() {
    const customBuild = app.buildMode === 'custom';
    try { localStorage.setItem('hoopstars.profile', JSON.stringify({ name: app.name, char: app.char, team: app.team, buildMode: app.buildMode, build: app.build, animations: app.animations, muted: app.muted, shop: app.shop, customization: app.customization })); } catch (e) { /* ignore */ }
    send({ t: 'profile', name: app.name, char: app.char, team: app.team, customBuild, build: app.build, animations: app.animations, customization: app.customization });
    syncAccountProfile();
  }
  function accountProfileData() {
    return {
      name: app.name, char: app.char, team: app.team,
      buildMode: app.buildMode, build: app.build, animations: app.animations, muted: app.muted,
      shop: app.shop, customization: app.customization,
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
    }, 300);
  }
  function applyAccountProfile(profile) {
    if (!profile || typeof profile !== 'object') return;
    app.name = String(profile.name || app.account.username || 'Jugador').slice(0, 14);
    app.char = ((profile.char | 0) % CHARS.length + CHARS.length) % CHARS.length;
    app.team = ((profile.team | 0) % TEAMS.length + TEAMS.length) % TEAMS.length;
    app.buildMode = profile.buildMode === 'custom' ? 'custom' : 'preset';
    app.build = Sim.normalizeBuild(profile.build);
    app.animations = Sim.normalizeAnimations(profile.animations);
    app.muted = !!profile.muted;
    app.shop = normalizeShop(profile.shop);
    if (app.buildMode === 'custom' && !app.shop.owned.includes('builds:my-build')) app.buildMode = 'preset';
    app.customization = Sim.normalizeCustomization(profile.customization);
    R.setMuted(app.muted);
    try { localStorage.setItem('hoopstars.profile', JSON.stringify(accountProfileData())); } catch (e) { /* ignore */ }
  }
  async function restoreAccount() {
    app.accountToken = '';
    try { app.accountToken = localStorage.getItem('hoopstars.account.token') || ''; } catch (e) { /* ignore */ }
    if (!app.accountToken) return;
    try {
      const response = await fetch('/api/account/profile', { headers: { Authorization: 'Bearer ' + app.accountToken } });
      if (!response.ok) { logoutAccount(false); return; }
      const data = await response.json();
      app.account = { username: data.username };
      applyAccountProfile(data.profile);
      renderMenu();
    } catch (e) { /* Keep the local profile if the account server is unavailable. */ }
  }
  function logoutAccount(clearProfile) {
    app.account = null;
    app.accountToken = '';
    try { localStorage.removeItem('hoopstars.account.token'); } catch (e) { /* ignore */ }
    if (clearProfile) {
      try { localStorage.removeItem('hoopstars.profile'); } catch (e) { /* ignore */ }
      loadProfile();
    }
    renderMenu();
  }
  function openAccount(mode) {
    const register = mode === 'register';
    showPanel(
      '<div class="panel account-panel"><h2>' + (register ? 'Crear cuenta' : 'Iniciar sesión') + '</h2>' +
      '<p class="account-note">Recuerda tu contraseña: sin correo no se puede recuperar.</p>' +
      '<form id="accountForm">' +
      '<label>Nombre de usuario<input id="accountName" maxlength="24" autocomplete="username" required></label>' +
      '<label>Contraseña<input id="accountPassword" type="password" maxlength="100" autocomplete="' + (register ? 'new-password' : 'current-password') + '" required></label>' +
      '<button class="btn primary" type="submit">' + (register ? 'Crear cuenta' : 'Entrar') + '</button>' +
      '</form><button class="btn ghost" data-act="close-modal">Cancelar</button></div>'
    );
    setTimeout(() => {
      const form = $('#accountForm');
      if (!form) return;
      form.onsubmit = async (event) => {
        event.preventDefault();
        const username = $('#accountName').value.trim();
        const password = $('#accountPassword').value;
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const response = await fetch('/api/account/' + (register ? 'register' : 'login'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, profile: accountProfileData() }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'No se pudo acceder a la cuenta.');
          app.account = { username: data.username };
          app.accountToken = data.token;
          try { localStorage.setItem('hoopstars.account.token', app.accountToken); } catch (e) { /* ignore */ }
          applyAccountProfile(data.profile);
          hidePanel();
          toast(register ? 'Cuenta creada y perfil guardado.' : 'Sesión iniciada.');
          renderMenu();
        } catch (e) {
          toast(e.message);
          submit.disabled = false;
        }
      };
    }, 0);
  }
  const myInfo = () => ({ name: app.name || 'Jugador', char: app.char, team: app.team, customBuild: app.buildMode === 'custom', build: app.build, animations: app.animations, customization: app.customization });

  // -------------------------------------------------------------- pantallas
  function showScreen(name) {
    app.screen = name;
    for (const id of ['menu', 'party', 'game']) $('#' + id).classList.toggle('hidden', id !== name);
    updateTouch();
    if (name === 'game') fit();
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
  }

  function fit() {
    const sw = window.innerWidth, sh = window.innerHeight;
    let w = sw, h = sw * 9 / 16;
    if (h > sh) { h = sh; w = sh * 16 / 9; }
    cv.style.width = Math.floor(w) + 'px'; cv.style.height = Math.floor(h) + 'px';
  }
  window.addEventListener('resize', fit);

  // -------------------------------------------------------------------- menú
  function renderMenu() {
    $('#nameIn').value = app.name;
    const accountBar = $('#accountBar');
    if (accountBar) {
      accountBar.innerHTML = app.account
        ? '<span class="account-name">👤 ' + esc(app.account.username) + '</span><button class="btn small" data-act="account-sync">Sincronizar</button><button class="btn small ghost" data-act="account-logout">Cerrar sesión</button>'
        : '<button class="btn small" data-act="account-register">Crear cuenta</button><button class="btn small ghost" data-act="account-login">Iniciar sesión</button>';
    }
    const c = CHARS[app.char];
    const isCustom = app.buildMode === 'custom';
    const buildUnlocked = app.shop.owned.includes('builds:my-build') || app.shop.unlockAll;
    const buildOption = $('#buildMode').querySelector('option[value="custom"]');
    buildOption.disabled = !buildUnlocked;
    buildOption.textContent = buildUnlocked ? 'Crear mi build' : 'Mi build · desbloqueo final en tienda';
    $('#buildMode').value = isCustom && buildUnlocked ? 'custom' : 'preset';
    $('#charName').textContent = c.name;
    $('#charDesc').textContent = isCustom ? 'Build personalizado' : c.desc;
    const labels = { speed: 'Velocidad', jump: 'Salto', shoot: 'Tiro', steal: 'Robo', block: 'Bloqueo' };
    const values = isCustom ? app.build : c;
    $('#charStats').innerHTML = Sim.BUILD_STATS.map((key) => {
      const points = isCustom ? values[key] : Math.round((values[key] - 0.8) / 0.05);
      return '<div>' + labels[key] + '<i style="width:' + Math.round((isCustom ? points / Sim.BUILD_MAX : (values[key] - 0.8) / 0.4) * 60) + 'px"></i>' +
        (isCustom ? '<b>' + points + '</b>' : '') + '</div>';
    }).join('');
    $('#buildEditor').classList.toggle('hidden', !isCustom);
    if (isCustom) {
      const spent = Object.values(app.build).reduce((sum, points) => sum + points, 0);
      $('#buildEditor').innerHTML = '<div class="build-budget">Puntos usados <b>' + spent + ' / ' + Sim.BUILD_POINTS + '</b> · libres <b>' + (Sim.BUILD_POINTS - spent) + '</b></div>' +
        Sim.BUILD_STATS.map((key) => '<div class="build-row"><span>' + labels[key] + '</span>' +
          '<button class="stat-step" data-act="build-point" data-stat="' + key + '" data-delta="-1" aria-label="Quitar punto de ' + labels[key] + '"' + (app.build[key] <= Sim.BUILD_MIN ? ' disabled' : '') + '>−</button>' +
          '<b>' + app.build[key] + '</b>' +
          '<button class="stat-step" data-act="build-point" data-stat="' + key + '" data-delta="1" aria-label="Añadir punto a ' + labels[key] + '"' + (spent >= Sim.BUILD_POINTS || app.build[key] >= Sim.BUILD_MAX ? ' disabled' : '') + '>+</button></div>').join('');
    }
    const accent = Sim.animationPack(app.animations.pack).accent;
    $('#teamChips').innerHTML = TEAMS.map((t, i) => '<button class="chip' + (i === app.team ? ' sel' : '') + '" data-act="team" data-i="' + i + '" title="' + t.name + '" style="background:linear-gradient(135deg,' + t.c1 + ' 60%,' + accent + ' 60%)"></button>').join('');
    $('#teamName').textContent = 'Equipo: ' + TEAMS[app.team].name;
    if ($('#shopMenuBtn')) $('#shopMenuBtn').innerHTML = '🏪 <span>TIENDA DE PERSONALIZACIÓN</span><b>🪙 ' + app.shop.coins + '</b><small>Equipaciones · aspecto · público · narradores</small>';
    $('#muteBtn').textContent = app.muted ? '🔇 Sonido' : '🔊 Sonido';
    $('#onlineQueueBtn').textContent = +$('#onlineMode').value === 2 ? 'Partida rápida 2v2' : 'Partida rápida 1v1';
    $('#cpuQuickBtn').textContent = +$('#cpuMode').value === 2 ? 'Partida rápida 2v2 vs CPU' : 'Partida rápida vs CPU';
  }
  const animationIcons = {
    confetti: '🎊', arcade: '🕹️', starburst: '🌟', rainbow: '🌈',
    fireworks: '🎆', lightning: '⚡', prism: '🔮', comet: '☄️',
    shockwave: '💥', comic: '💢', meteor: '🌠', inferno: '🔥',
    coinrain: '🪙', golden: '✨', arctic: '❄️', bang: '💥',
  };
  function shopRequirementMet(pack) {
    const s = app.shop.stats;
    if (pack.id === 'ruby') return s.wins >= 5;
    if (pack.id === 'violet') return s.threes >= 10;
    if (pack.id === 'volt') return s.dunks >= 8;
    if (pack.id === 'gold') return s.wins >= 20;
    if (pack.id === 'ice') return s.blocks >= 25;
    return true;
  }
  function isShopItemEquipped(category, id) {
    if (category === 'packs') return app.animations.pack === id;
    if (category === 'uniforms') return app.customization.jersey === id;
    if (category === 'shorts') return app.customization.shorts === id;
    if (category === 'colors') return app.customization.accent === (Sim.SHOP_CATALOG.colors.find((item) => item.id === id) || {}).accent;
    if (category === 'shoes') return app.customization.shoes === id;
    if (category === 'characters') return app.char === Number(id.replace('char-', '') || 0);
    if (category === 'commentators') return app.customization.commentator === id;
    if (category === 'hair') return app.customization.hairStyle === id;
    if (category === 'faces') return app.customization.face === id;
    if (category === 'skin') return app.customization.skin === (Sim.SHOP_CATALOG.skin.find((item) => item.id === id) || {}).value;
    if (category === 'crowd') return app.customization.crowd === id;
    if (category === 'builds') return app.buildMode === 'custom';
    return false;
  }
  function shopItemRequirementMet(category, item) {
    if (item.price === 0 || item.requirement === 'Incluido') return true;
    const s = app.shop.stats, id = item.id;
    if (category === 'packs') return shopRequirementMet(item);
    if (category === 'uniforms') return id === 'striped' ? s.threes >= 0 : id === 'split' ? s.wins >= 5 : id === 'galaxy' ? s.dunks >= 10 : s.wins >= 20;
    if (category === 'colors') return id === 'cyan' ? s.wins >= 3 : id === 'pink' ? s.threes >= 5 : id === 'lime' ? s.blocks >= 8 : s.wins >= 15;
    if (category === 'shoes') return id === 'sky' ? s.dunks >= 5 : id === 'fire' ? s.wins >= 8 : s.dunks >= 12;
    if (category === 'characters') return id === 'char-0' || s.wins >= (Number(id.replace('char-', '') || 0) < 4 ? 3 : 12);
    if (category === 'commentators') return id === 'street' ? s.threes >= 6 : id === 'arena' ? s.wins >= 10 : s.dunks >= 12;
    if (category === 'hair') return id === 'afro' ? s.wins >= 3 : id === 'mohawk' ? s.wins >= 5 : id === 'curls' ? s.wins >= 8 : s.wins >= 12;
    if (category === 'faces') return id === 'shades' ? s.threes >= 5 : id === 'paint' ? s.wins >= 8 : id === 'beard' ? s.wins >= 10 : s.wins >= 15;
    if (category === 'skin') return s.wins >= ({ 'skin-sand': 2, 'skin-copper': 4, 'skin-umber': 6, 'skin-deep': 10 }[id] || 0);
    if (category === 'crowd') return id === 'ultras' ? s.wins >= 25 : s.wins >= 50;
    if (category === 'shorts') return id === 'striped' ? s.wins >= 5 : s.wins >= 12;
    if (category === 'builds') return s.wins >= 60;
    return true;
  }
  function openShop() {
    const labels = {
      packs: 'Packs', uniforms: 'Camisetas', shorts: 'Shorts', colors: 'Colores', shoes: 'Zapatillas',
      characters: 'Personajes', hair: 'Pelo', faces: 'Cara', skin: 'Piel', commentators: 'Narrador',
      crowd: 'Público', builds: 'Mi build',
    };
    const tabs = Object.keys(labels).map((key) => '<button type="button" class="shop-tab' + (app.shopCategory === key ? ' active' : '') + '" data-shop-category="' + key + '">' + labels[key] + '</button>').join('');
    const items = app.shopCategory === 'packs' ? Sim.SHOP_CATALOG.packs : Sim.SHOP_CATALOG[app.shopCategory] || [];
    const cards = items.map((item) => {
      const ownedKey = app.shopCategory === 'packs' ? item.id : app.shopCategory + ':' + item.id;
      const owned = app.shop.owned.includes(ownedKey);
      const equipped = isShopItemEquipped(app.shopCategory, item.id);
      const ready = shopItemRequirementMet(app.shopCategory, item);
      const status = owned ? (equipped ? 'Equipado' : 'Equipar') : (ready ? item.price + ' monedas' : item.requirement);
      return '<button type="button" class="pack-card shop-card' + (equipped ? ' selected' : '') + (owned ? '' : ' locked') +
        '" style="--pack-accent:' + item.accent + '" data-shop-category="' + app.shopCategory + '" data-shop-item="' + item.id + '">' +
        '<span class="pack-icon">' + item.icon + '</span><b>' + item.name + '</b>' +
        '<span class="pack-rarity" style="color:' + item.accent + '">' + (app.shopCategory === 'packs' ? 'ANIMACIÓN · PACK' : labels[app.shopCategory].toUpperCase()) + '</span>' +
        '<span class="pack-price">' + (owned ? '✓ ' : ready ? '🪙 ' : '🔒 ') + status + '</span></button>';
    }).join('');
    showPanel('<div class="panel shop"><h2>🏪 Tienda Hoops</h2><p class="shop-wallet">🪙 <b>' + app.shop.coins + '</b> monedas</p>' +
      '<div class="shop-tabs">' + tabs + '</div><div class="pack-grid shop-grid">' + cards + '</div>' +
      '<div class="shop-code"><label>Código de tienda<input id="shopCode" maxlength="12" autocomplete="off" placeholder="Escribe un código"></label><button class="btn small" data-act="shop-code">Aplicar</button></div>' +
      '<div class="shop-stats">Victorias: <b>' + app.shop.stats.wins + '</b> · Triples: <b>' + app.shop.stats.threes + '</b> · Mates: <b>' + app.shop.stats.dunks + '</b> · Bloqueos: <b>' + app.shop.stats.blocks + '</b></div>' +
      '<button class="btn primary" data-act="close-modal">Cerrar</button></div>');
  }
  function toggleUnlockCode() {
    const input = $('#shopCode');
    if (!input || input.value.toLowerCase().trim() !== 'pppp') { toast('Código incorrecto.'); return; }
    if (app.shop.unlockAll) {
      app.shop.unlockAll = false;
      app.shop.coins = 0;
      app.shop.stats = { matches: 0, wins: 0, threes: 0, dunks: 0, blocks: 0 };
      app.shop.owned = ['neon', 'uniforms:classic', 'colors:team', 'shoes:court', 'characters:char-0', 'commentators:classic', 'hair:fade', 'faces:clean', 'skin:skin-light', 'crowd:colors', 'shorts:classic'];
      app.animations = Sim.normalizeAnimations({ pack: 'neon' });
      app.char = 0;
      app.buildMode = 'preset';
      app.customization = Sim.normalizeCustomization();
      toast('Todo volvió a la configuración básica.');
    } else {
      app.shop.unlockAll = true;
      app.shop.coins = 99999;
      app.shop.owned = ['neon'];
      for (const category of ['packs', 'uniforms', 'shorts', 'colors', 'shoes', 'characters', 'commentators', 'hair', 'faces', 'skin', 'crowd', 'builds']) {
        for (const item of Sim.SHOP_CATALOG[category]) app.shop.owned.push(category === 'packs' ? item.id : category + ':' + item.id);
      }
      toast('¡Todo desbloqueado!');
    }
    input.value = '';
    saveProfile(); renderMenu(); openShop();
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
    const tab = e.target.closest('[data-shop-category][data-shop-category]:not([data-shop-item])');
    if (tab) { app.shopCategory = tab.dataset.shopCategory; openShop(); return; }
    const choice = e.target.closest('[data-shop-item]');
    if (!choice) return;
    const category = choice.dataset.shopCategory, id = choice.dataset.shopItem;
    const item = (category === 'packs' ? Sim.SHOP_CATALOG.packs : Sim.SHOP_CATALOG[category] || []).find((entry) => entry.id === id);
    if (!item) return;
    const ownedKey = category === 'packs' ? id : category + ':' + id;
    const owned = app.shop.owned.includes(ownedKey);
    if (owned) {
      if (category === 'packs') app.animations = Sim.normalizeAnimations(Object.assign({}, app.animations, { pack: id }));
      if (category === 'uniforms') app.customization.jersey = id;
      if (category === 'shorts') app.customization.shorts = id;
      if (category === 'colors') app.customization.accent = item.accent;
      if (category === 'shoes') app.customization.shoes = id;
      if (category === 'characters') { app.char = Number(id.replace('char-', '') || 0); }
      if (category === 'commentators') app.customization.commentator = id;
      if (category === 'hair') { app.customization.hairStyle = id; app.customization.hair = item.accent; }
      if (category === 'faces') app.customization.face = id;
      if (category === 'skin') app.customization.skin = item.value;
      if (category === 'crowd') app.customization.crowd = id;
      if (category === 'builds') app.buildMode = 'custom';
      saveProfile(); renderMenu(); openShop(); return;
    }
    if (!shopItemRequirementMet(category, item)) { toast('Aún no cumples el requisito: ' + item.requirement + '.'); return; }
    if (app.shop.coins < item.price) { toast('Necesitas ' + (item.price - app.shop.coins) + ' monedas más.'); return; }
    app.shop.coins -= item.price;
    app.shop.owned.push(ownedKey);
    if (category === 'packs') app.animations = Sim.normalizeAnimations(Object.assign({}, app.animations, { pack: id }));
    if (category === 'uniforms') app.customization.jersey = id;
    if (category === 'shorts') app.customization.shorts = id;
    if (category === 'colors') app.customization.accent = item.accent;
    if (category === 'shoes') app.customization.shoes = id;
    if (category === 'characters') app.char = Number(id.replace('char-', '') || 0);
    if (category === 'commentators') app.customization.commentator = id;
    if (category === 'hair') { app.customization.hairStyle = id; app.customization.hair = item.accent; }
    if (category === 'faces') app.customization.face = id;
    if (category === 'skin') app.customization.skin = item.value;
    if (category === 'crowd') app.customization.crowd = id;
    if (category === 'builds') app.buildMode = 'custom';
    saveProfile(); renderMenu();
    toast(item.name + ' desbloqueado y equipado.');
    openShop();
  });
  $('#nameIn').addEventListener('input', (e) => { app.name = e.target.value.slice(0, 14); saveProfile(); });
  $('#buildMode').addEventListener('change', (e) => {
    if (e.target.value === 'custom' && !app.shop.owned.includes('builds:my-build') && !app.shop.unlockAll) {
      app.buildMode = 'preset'; app.shopCategory = 'builds'; renderMenu(); openShop();
      toast('Desbloquea Mi build al final de la tienda.');
      return;
    }
    app.buildMode = e.target.value === 'custom' ? 'custom' : 'preset'; saveProfile(); renderMenu();
  });
  $('#onlineMode').addEventListener('change', renderMenu);
  $('#cpuMode').addEventListener('change', renderMenu);
  $('#codeIn').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });

  // -------------------------------------------------------------------- red
  let connP = null, pingT = null;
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
        send({ t: 'hello', name: app.name, char: app.char, team: app.team, customBuild: app.buildMode === 'custom', build: app.build, animations: app.animations });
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
      case 'error':
        toast(m.msg);
        if (m.code === 'nojoin') { hidePanel(); }
        break;
      case 'toast': toast(m.msg); break;
      case 'queue':
        if (m.state === 'waiting') showPanel('<div class="panel"><h2>Buscando rival…</h2><p>Esperando jugadores para ' + (m.size === 4 ? 'una partida 2v2' : 'un partido 1v1') + ' online.</p><p>⏳</p><button class="btn danger" data-act="queue-cancel">Cancelar</button></div>');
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
        showPanel('<div class="panel"><h2>¡Reto!</h2><p><b>' + esc(m.name) + '</b> te reta a un 1v1 de ' + m.dur + ' s.</p>' +
          '<button class="btn primary" data-act="chal-yes" data-id="' + m.from + '">Aceptar</button><button class="btn" data-act="chal-no" data-id="' + m.from + '">Rechazar</button></div>');
        break;
      case 'rematch_req': { const el = $('#rmInfo'); if (el) el.textContent = 'Tu rival quiere la revancha.'; else toast('Tu rival quiere la revancha.'); break; }
      case 'opp_left': { const el = $('#rmInfo'); if (el) el.textContent = 'Tu rival ha salido.'; const b = $('#rmBtn'); if (b) b.disabled = true; break; }
      default: break;
    }
  }

  // ----------------------------------------------------------- partida online
  function startOnlineMatch(m) {
    hidePanel();
    app.mode = 'online'; app.match = m; app.you = m.you; app.snap = null; app.disp = null; app.ended = false; app.paused = false;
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

  function fxCtx() {
    const info = currentInfo();
    const profile = (player) => info[player];
    const packFor = (player) => Sim.animationPack(profile(player) && profile(player).animations && profile(player).animations.pack);
    return { color: (side) => {
      const index = info.length === 4 ? side * 2 : side;
      return TEAMS[info[index].team % TEAMS.length].c1;
    }, animation: (player, kind, index) => {
      const owner = profile(player);
      return owner && owner.animations ? Sim.packAnimation(owner.animations.pack, kind, index, player) : null;
    }, moment: (player, kind, index) => {
      const owner = profile(player);
      return owner && owner.animations ? Sim.packMoment(owner.animations.pack, kind, index, player) : 0;
    }, accent: (player) => {
      const owner = profile(player);
      return packFor(player).accent;
    }, teamMark: (player) => {
      const owner = profile(player);
      return owner ? TEAMS[owner.team % TEAMS.length].name.slice(0, 1) : '★';
    }, commentator: (player) => {
      const owner = profile(player);
      return owner && owner.customization ? owner.customization.commentator : 'classic';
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
    for (const e of s.ev) { recordShopEvent(e); R.onEvent(e, fc); }
    app.snap = s;
    if (!app.disp) app.disp = JSON.parse(JSON.stringify(s));
  }

  function updateDisp(dt) {
    const s = app.snap, d = app.disp;
    if (!s || !d) return;
    d.t = s.t; d.ph = s.ph; d.pt = s.pt; d.ot = s.ot; d.sc = s.sc; d.w = s.w; d.tr = s.tr; d.tp = s.tp; d.intro = s.intro;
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

  function onMatchEnd(m) {
    if (app.mode !== 'online' || !app.match || m.mid !== app.match.mid) return;
    app.ended = true;
    const spec = app.you < 0;
    const p = m.players;
    const win = !spec && m.winner === (p[app.you] ? p[app.you].side : app.you);
    let title, cls = '';
    if (spec) title = '<h2>' + esc(teamName(p, m.winner)) + ' gana</h2>';
    else if (win) { title = '<h2 class="win">¡Victoria!</h2>'; cls = 'win'; R.sfx('win'); }
    else { title = '<h2 class="lose">Derrota</h2>'; R.sfx('lose'); }
    if (!spec) {
      const reward = rewardMatch(win, 'online:' + m.mid);
      if (reward) title += '<p class="match-reward">+🪙 ' + reward + ' monedas</p>';
    }
    let html = '<div class="panel">' + title + '<div class="score">' + m.sc[0] + ' – ' + m.sc[1] + '</div>' +
      '<p>' + esc(teamName(p, 0)) + ' vs ' + esc(teamName(p, 1)) + '</p>' + (m.forfeit ? '<p>Partido decidido por abandono.</p>' : '');
    if (m.kind === 'quick' && !spec && p.length === 2) {
      html += '<p id="rmInfo"></p><button id="rmBtn" class="btn primary" data-act="rematch">Revancha</button><button class="btn" data-act="leave-match">Salir</button>';
    } else if (m.kind === 'quick' && !spec) {
      html += '<button class="btn primary" data-act="leave-match">Salir al menú</button>';
    } else {
      html += '<button class="btn primary" data-act="back-party">Volver a la party</button>';
    }
    html += '</div>';
    showPanel(html);
    void cls;
  }

  // --------------------------------------------------------------- partida local
  function randOpp(avoidTeam) {
    const names = ['Max', 'Luna', 'Rayo', 'Kira', 'Dani', 'Zeta', 'Toni', 'Nova', 'Biel', 'Ari', 'Leo', 'Mia', 'Hugo', 'Sol'];
    let team; do { team = Math.floor(Math.random() * TEAMS.length); } while (team === avoidTeam);
    return { name: names[Math.floor(Math.random() * names.length)] + ' (CPU)', char: Math.floor(Math.random() * CHARS.length), team };
  }

  function startLocal(o) {
    hidePanel();
    const size = o.size === 2 || (o.players && o.players.length === 4) ? 2 : 1;
    let info = o.players ? o.players.map((player) => Object.assign({}, player)) : [myInfo(), o.opp || randOpp(app.team)];
    if (size === 2 && !o.players) {
      const teammate = Object.assign({}, randOpp(app.team), { team: app.team });
      let opponentTeam = Math.floor(Math.random() * TEAMS.length);
      if (opponentTeam === app.team) opponentTeam = (opponentTeam + 1) % TEAMS.length;
      const opponents = [randOpp(opponentTeam), randOpp(opponentTeam)].map((player) => Object.assign({}, player, { team: opponentTeam }));
      info = [myInfo(), teammate, ...opponents];
    }
    if (info.length === 2 && info[1].team === info[0].team) info[1] = Object.assign({}, info[1], { team: (info[1].team + 1) % TEAMS.length });
    if (info.length === 4) {
      info[0] = Object.assign({}, info[0], { side: 0 }); info[1] = Object.assign({}, info[1], { side: 0 });
      info[2] = Object.assign({}, info[2], { side: 1 }); info[3] = Object.assign({}, info[3], { side: 1 });
    }
    const countdown = o.training ? 3 : Sim.FIT_ENTRY_SECONDS + info.length * Sim.FIT_PLAYER_SECONDS;
    const g = Sim.createGame({ duration: o.training ? 60 : 60, training: !!o.training, players: info, countdown, intro: !o.training });
    const ai = info.map((player, index) => index === 0 ? null : Sim.newAI(o.training ? 0 : (o.diff || 2)));
    app.local = { g, ai, acc: 0, info, kind: o.kind, diff: o.diff, training: !!o.training, endShown: false, opts: Object.assign({}, o, { size }), matchKey: 'local:' + Date.now() };
    app.mode = 'local'; app.match = null; app.you = 0; app.paused = false; app.ended = false; app.lastCd = null;
    R.resetFx(); resetInputs();
    showScreen('game');
    startLoop();
  }

  function stepLocal(dt) {
    const L = app.local;
    if (!L || app.paused) return;
    L.acc = Math.min(0.1, L.acc + dt);
    const fc = fxCtx();
    while (L.acc >= DT) {
      for (let i = 1; i < L.ai.length; i++) Sim.aiStep(L.g, i, L.ai[i], DT);
      Sim.step(L.g, DT);
      L.acc -= DT;
      for (const e of L.g.ev) { recordShopEvent(e); R.onEvent(e, fc); }
      L.g.ev = [];
    }
    if (L.g.phase === 'over' && L.g.overT > 1.8 && !L.endShown) { L.endShown = true; onLocalEnd(); }
  }

  function onLocalEnd() {
    const L = app.local, g = L.g;
    const win = g.winner === 0;
    R.sfx(win ? 'win' : 'lose');
    const reward = L.training ? 0 : rewardMatch(win, 'local:' + (L.matchKey || L.g.t));
    const rewardHtml = reward ? '<p class="match-reward">+🪙 ' + reward + ' monedas</p>' : '';
    const sc = g.scores[0] + ' – ' + g.scores[1];
    if (L.kind === 'tourney') { ltAfterMatch(win, g.scores.slice()); return; }
    showPanel('<div class="panel"><h2 class="' + (win ? 'win' : 'lose') + '">' + (win ? '¡Victoria!' : 'Derrota') + '</h2><div class="score">' + sc + '</div>' +
      '<p>' + esc(teamName(L.info, 0)) + ' vs ' + esc(teamName(L.info, 1)) + '</p>' + rewardHtml +
      '<button class="btn primary" data-act="local-rematch">Revancha</button><button class="btn" data-act="exit-local">Salir al menú</button></div>');
  }

  // ------------------------------------------------------- torneo local (vs CPU)
  const pairUp = (list) => { const r = []; for (let i = 0; i < list.length; i += 2) r.push({ a: list[i], b: list[i + 1] == null ? null : list[i + 1], w: null, sc: null }); return r; };
  function ltStart() {
    const diff = +$('#diffSel').value;
    const size = +$('#cpuMode').value === 2 ? 2 : 1;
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
    app.lt = { entrants, diff, size, tr: { fmt: 'elim', status: 'running', round: 0, champion: null, names, rounds: [pairUp(order)], nextIn: 0 } };
    ltShow();
  }
  function ltMySlot() { const tr = app.lt.tr; return tr.rounds[tr.round].find((s) => s.a === 0 || s.b === 0); }
  function ltShow(msg) {
    const lt = app.lt, tr = lt.tr;
    const alive = tr.status === 'running';
    let h = '<div class="panel" style="min-width:min(760px,94vw)"><h2>Torneo</h2>' + (msg ? '<p>' + msg + '</p>' : '') + bracketHTML(tr);
    if (alive) h += '<button class="btn primary" data-act="lt-play">Jugar mi partido</button><button class="btn" data-act="lt-exit">Abandonar torneo</button>';
    else h += '<button class="btn primary" data-act="lt-exit">Volver al menú</button>';
    h += '</div>';
    app.screen === 'game' ? showScreen('menu') : null;
    showPanel(h);
  }
  function ltSim(slot) {
    if (slot.b == null) { slot.w = slot.a; return; }
    const aw = Math.random() < 0.5;
    const hi = 18 + Math.floor(Math.random() * 14), lo = Math.max(4, hi - 2 - Math.floor(Math.random() * 12));
    slot.w = aw ? slot.a : slot.b; slot.sc = aw ? [hi, lo] : [lo, hi];
  }
  function ltAdvance() {
    const tr = app.lt.tr, r = tr.rounds[tr.round];
    r.forEach((s) => { if (s.w == null) ltSim(s); });
    const winners = r.map((s) => s.w);
    if (winners.length === 1) { tr.champion = winners[0]; tr.status = 'done'; } else { tr.rounds.push(pairUp(winners)); tr.round++; }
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
    else msg = '<b>¡Pasas de ronda!</b>';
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
    startLocal({ kind: 'tourney', size: lt.size, diff: lt.diff, players });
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
    let h = '';
    if (tr.champion != null) h += '<div class="champ">🏆 ' + nameOf(tr, tr.champion) + '</div>';
    if (tr.fmt === 'elim') {
      h += '<div class="bracket">';
      tr.rounds.forEach((r, ri) => {
        const title = r.length === 1 ? 'Final' : r.length === 2 ? 'Semifinales' : r.length === 4 ? 'Cuartos' : 'Ronda ' + (ri + 1);
        h += '<div class="bcol"><h4>' + title + '</h4>' + r.map((s) => slotHTML(tr, s)).join('') + '</div>';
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
    $('#pCount').textContent = '(' + p.members.length + '/8)';
    const meBusy = p.members.find((x) => x.id === me);
    const freeMembers = p.members.filter((member) => !member.busy).length;
    $('#pMembers').innerHTML = p.members.map((m) => {
      const t = TEAMS[m.team % TEAMS.length];
      const canChal = m.id !== me && !running && !m.busy && !(meBusy && meBusy.busy);
      return '<div class="mem"><span class="dot" style="background:linear-gradient(135deg,' + t.c1 + ' 60%,' + t.c2 + ' 60%)"></span><span class="nm">' + esc(m.name) +
        '</span>' + (m.id === p.host ? '<span class="tag">👑</span>' : '') + (m.id === me ? '<span class="tag">(tú)</span>' : '') + (m.busy ? '<span class="tag busy">jugando</span>' : '') +
        (canChal ? '<button class="btn small" data-act="challenge" data-id="' + m.id + '">Retar</button>' : '') + '</div>';
    }).join('');
    const dur = $('#pDur'), fmt = $('#pFmt'), mode = $('#pMode');
    if (document.activeElement !== dur) dur.value = String(p.settings.dur);
    if (document.activeElement !== fmt) fmt.value = p.settings.fmt;
    if (document.activeElement !== mode) mode.value = String(p.settings.mode || 1);
    dur.disabled = fmt.disabled = mode.disabled = !isHost || running;
    $('#pStart').classList.toggle('hidden', !isHost || running);
    $('#pStart').disabled = p.members.length < (mode.value === '2' ? 4 : 2);
    $('#pStop').classList.toggle('hidden', !(isHost && running));
    $('#pParty2v2').disabled = running || freeMembers < 4;
    $('#pHostHint').textContent = !isHost ? 'Solo el anfitrión puede cambiar los ajustes e iniciar el torneo.' :
      p.members.length < (mode.value === '2' ? 4 : 2) ? 'Invita a tus amigos con el código o el enlace (2 jugadores para 1v1, 4 para 2v2).' : '';
    $('#pTourneyCard').classList.toggle('hidden', !tr);
    if (tr) $('#pTourney').innerHTML = bracketHTML(tr);
    $('#pLive').innerHTML = p.live.length
      ? p.live.map((m) => '<div class="livem"><span>' + esc(m.a) + ' <b>' + m.sc[0] + '–' + m.sc[1] + '</b> ' + esc(m.b) + '<br><small class="dim">' + esc(m.label) + '</small></span><button class="btn" data-act="spectate" data-id="' + m.mid + '">Ver</button></div>').join('')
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

  // ---------------------------------------------------------------- controles
  const KEYMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', KeyX: 'x', KeyL: 'x', KeyZ: 'z', KeyK: 'z' };
  const held = {}, touch = {}, lastTap = { l: 0, r: 0 };
  function resetInputs() { for (const k in held) delete held[k]; for (const k in touch) touch[k] = false; $$('#touch button').forEach((b) => b.classList.remove('on')); app.lastIn = ''; pushInput(); }
  function curInput() {
    const s = { l: false, r: false, u: false, d: false, x: false, z: false };
    for (const c in held) { const a = KEYMAP[c]; if (a) s[a] = true; }
    for (const k in touch) if (touch[k]) s[k] = true;
    return s;
  }
  function pushInput(dash) {
    const s = curInput(); if (dash) s.dash = dash;
    if (app.mode === 'local' && app.local && !app.paused) Sim.setInput(app.local.g.players[0].inp, s);
    else if (app.mode === 'online' && app.you >= 0) {
      const k = JSON.stringify(s);
      if (dash || k !== app.lastIn) { app.lastIn = k; send(Object.assign({ t: 'in' }, s)); }
    }
  }
  const inField = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');

  window.addEventListener('keydown', (e) => {
    R.unlock();
    if (inField(e)) return;
    if (app.screen !== 'game') return;
    if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) togglePause(); return; }
    if (e.code === 'KeyR' && app.mode === 'local' && app.local && app.local.training && !e.repeat) { startLocal(app.local.opts); return; }
    const a = KEYMAP[e.code];
    if (!a) return;
    e.preventDefault();
    if (e.repeat) return;
    held[e.code] = true;
    let dash = 0;
    if (a === 'l' || a === 'r') {
      const now = performance.now();
      if (now - lastTap[a] < 260) { dash = a === 'r' ? 1 : -1; lastTap[a] = 0; } else lastTap[a] = now;
    }
    pushInput(dash);
  });
  window.addEventListener('keyup', (e) => {
    if (!KEYMAP[e.code]) return;
    delete held[e.code];
    if (app.screen === 'game') { e.preventDefault(); pushInput(); }
  });
  window.addEventListener('blur', () => { resetInputs(); });
  window.addEventListener('pointerdown', () => R.unlock(), { once: false });

  // táctil
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  function updateTouch() { $('#touch').classList.toggle('hidden', !(isTouch && app.screen === 'game')); }
  $$('#touch button').forEach((b) => {
    const k = b.dataset.k;
    const down = (e) => {
      e.preventDefault(); R.unlock();
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      touch[k] = true; b.classList.add('on');
      let dash = 0;
      if (k === 'l' || k === 'r') { const now = performance.now(); if (now - lastTap[k] < 260) { dash = k === 'r' ? 1 : -1; lastTap[k] = 0; } else lastTap[k] = now; }
      pushInput(dash);
    };
    const up = (e) => { e.preventDefault(); touch[k] = false; b.classList.remove('on'); pushInput(); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // -------------------------------------------------------------------- pausa
  function controlsHTML(backAct) {
    return '<div class="panel"><h2>Controles</h2><table class="keys">' +
      '<tr><td><kbd>←</kbd> <kbd>→</kbd> · <kbd>A</kbd> <kbd>D</kbd></td><td>Moverte</td></tr>' +
      '<tr><td><kbd>↑</kbd> · <kbd>W</kbd></td><td>Saltar y tirar (con balón). Sin balón: saltar para bloquear.</td></tr>' +
      '<tr><td><kbd>↓</kbd> · <kbd>S</kbd></td><td>Amagar (con balón). Sin balón: brazos arriba para defender y bloquear.</td></tr>' +
      '<tr><td><kbd>X</kbd> · <kbd>L</kbd></td><td>Robar el balón</td></tr>' +
      '<tr><td><kbd>Z</kbd> · <kbd>K</kbd></td><td>Supertirada (con la barra SUPER llena)</td></tr>' +
      '<tr><td>2× <kbd>←</kbd> / <kbd>→</kbd></td><td>Correr (dash)</td></tr>' +
      '<tr><td><kbd>Esc</kbd></td><td>Menú de pausa</td></tr></table>' +
      '<p style="text-align:left">Canasta de 2 puntos dentro de la línea discontinua y de 3 detrás. Gana quien más puntos tenga al acabar el tiempo; si hay empate, prórroga a muerte súbita. ' +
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
    if (app.mode === 'local' && app.local && (app.local.kind === 'quick' || app.local.training)) h += '<button class="btn" data-act="local-rematch">Reiniciar</button>';
    h += '<button class="btn" data-act="controls-game">Controles</button>' +
      '<button class="btn" data-act="mute">' + (app.muted ? '🔇 Activar sonido' : '🔊 Silenciar') + '</button>';
    if (app.mode === 'online') h += '<button class="btn danger" data-act="' + (app.you < 0 ? 'unspec' : 'leave-confirm') + '">' + (app.you < 0 ? 'Dejar de ver' : 'Abandonar partida') + '</button>';
    else h += '<button class="btn danger" data-act="exit-local">Salir al menú</button>';
    h += '</div>';
    showPanel(h);
  }

  // ------------------------------------------------------------------ acciones
  function exitToMenu() {
    hidePanel(); app.mode = null; app.local = null; app.match = null; app.paused = false;
    showScreen(app.party ? 'party' : 'menu');
    if (app.party) renderParty();
  }

  function act(a, el) {
    R.unlock();
    switch (a) {
      case 'char-': app.char = (app.char + CHARS.length - 1) % CHARS.length; saveProfile(); renderMenu(); break;
      case 'char+': app.char = (app.char + 1) % CHARS.length; saveProfile(); renderMenu(); break;
      case 'team': app.team = +el.dataset.i; saveProfile(); renderMenu(); break;
      case 'build-point': adjustBuild(el.dataset.stat, +el.dataset.delta); break;
      case 'shop': openShop(); break;
      case 'shop-code': toggleUnlockCode(); break;
      case 'account-register': openAccount('register'); break;
      case 'account-login': openAccount('login'); break;
      case 'account-sync': syncAccountProfile(); toast('Perfil sincronizado con la cuenta.'); break;
      case 'account-logout': logoutAccount(false); toast('Sesión cerrada. Tu perfil local sigue disponible.'); break;
      case 'mute': app.muted = !app.muted; R.setMuted(app.muted); saveProfile(); renderMenu(); if (app.screen === 'game' && !$('#overlay').classList.contains('hidden')) openPause(); break;
      case 'controls': showPanel(controlsHTML('close-modal')); break;
      case 'controls-game': showPanel(controlsHTML('pause-open')); break;
      case 'close-modal': hidePanel(); break;
      case 'pause-open': openPause(); break;
      case 'pause': togglePause(); break;
      case 'resume': hidePanel(); app.paused = false; resetInputs(); break;

      case 'quick-online': connect().then(() => send({ t: 'queue', size: +$('#onlineMode').value === 2 ? 4 : 2 })).catch(() => toast('No se pudo conectar con el servidor.')); break;
      case 'queue-cancel': send({ t: 'unqueue' }); hidePanel(); break;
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

      case 'quick-cpu': startLocal({ kind: 'quick', diff: +$('#diffSel').value, size: +$('#cpuMode').value }); break;
      case 'training': startLocal({ kind: 'training', training: true }); break;
      case 'local-rematch': startLocal(app.local ? app.local.opts : { kind: 'quick', diff: 2 }); break;
      case 'exit-local': exitToMenu(); break;
      case 'tourney-cpu': ltStart(); break;
      case 'lt-play': ltPlay(); break;
      case 'lt-exit': app.lt = null; hidePanel(); showScreen('menu'); break;
      default: break;
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el) act(el.dataset.act, el);
  });

  // ------------------------------------------------------------ bucle principal
  let rafOn = false, last = 0;
  function startLoop() { if (!rafOn) { rafOn = true; last = performance.now(); requestAnimationFrame(frame); } }

  function getView(t) {
    if (app.mode === 'local' && app.local) {
      const L = app.local;
      return { s: Sim.snapshot(L.g), info: L.info, you: 0, t, cdSub: L.training ? 'Entrenamiento' : (L.kind === 'tourney' ? 'Torneo' : '¡Suerte!') };
    }
    if (app.mode === 'online' && app.disp && app.match) {
      return { s: app.disp, info: app.match.players, you: app.you, t, cdSub: app.you < 0 ? 'Espectador' : app.match.label };
    }
    return null;
  }

  function frame(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    const t = ts / 1000;
    if (app.screen === 'game') {
      if (app.mode === 'local') stepLocal(dt);
      else if (app.mode === 'online') updateDisp(dt);
      const v = getView(t);
      if (v) {
        $('#touch').classList.toggle('intro-active', !!v.s.intro);
        R.drawScene(ctx, v, dt);
        const s = v.s;
        if (s.ph === 'countdown' && s.tp && !s.intro) {
          const n = Math.ceil(s.pt);
          if (n !== app.lastCd) { app.lastCd = n; if (n > 0) R.sfx('beep'); }
        } else app.lastCd = null;
        if (app.mode === 'online' && app.you < 0) {
          ctx.save(); ctx.font = '700 14px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.6)'; R.rr(ctx, W / 2 - 60, 70, 120, 22, 10); ctx.fill();
          ctx.fillStyle = '#ffd34d'; ctx.fillText('👁 ESPECTADOR', W / 2, 86); ctx.restore();
        }
        if (app.mode === 'local' && app.local.training) {
          ctx.save(); ctx.font = '700 13px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.55)'; R.rr(ctx, W / 2 - 330, H - 30, 660, 22, 10); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText('ENTRENAMIENTO · ↑ tirar · ↓ amago · X robar · Z supertirada (siempre lista) · R reiniciar', W / 2, H - 14); ctx.restore();
        }
      }
    } else if (app.screen === 'menu') {
      const pv = $('#prevCv'); if (pv) R.drawPreview(pv, app.char, app.team, t, app.animations, app.customization);
    }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------- inicio
  loadProfile();
  renderMenu();
  restoreAccount();
  fit();
  updateTouch();
  startLoop();

  // enlace de invitación ?party=CODE
  const q = new URLSearchParams(location.search).get('party');
  if (q) {
    const code = q.trim().toUpperCase().slice(0, 4);
    $('#codeIn').value = code;
    history.replaceState(null, '', location.pathname);
    if (code.length === 4) connect().then(() => send({ t: 'party_join', code })).catch(() => toast('No se pudo conectar con el servidor.'));
  }
})();
