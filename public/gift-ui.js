/* Regalos entre amigos: elegir qué regalar y abrir lo que te mandan. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, SKIP = ['calls', 'builds'], CATS = Object.keys(Shop.CATS).filter((k) => !SKIP.includes(k) && Shop.items(k).some((it) => Shop.sellable(it) && it.price >= 50)), today = () => Pass.dayKey(new Date());
  let to = null, cat = 'hat', got = [], asked = '', wants = [];
  const list = () => cat === 'wish' ? wants.map((k) => Shop.BY_KEY[k]) : Shop.items(cat).filter((it) => Shop.sellable(it) && it.price > 0 && !it.need).sort((a, b) => a.price - b.price), cost = (it) => Shop.price(it, today());
  async function pick(user, name) {
    const same = to && to.user === user; to = { user, name }; if (!same) { wants = []; if (cat === 'wish') cat = 'hat'; }
    try { const l = (await api('account/gift-wishes', { user })).list.filter((k) => Shop.BY_KEY[k]); if (to.user !== user) return; if (!same && l.length) cat = 'wish'; wants = l; } catch (e) { /* sin lista se elige igual */ }
    if (cat === 'wish' && !wants.length) cat = 'hat';
    Game.showPanel('<div class="panel gf-pick"><h2>Un regalo para ' + esc(name) + '</h2><div class="gf-top"><label>Qué le regalas <select id="gfCat">' + (wants.length ? '<option value="wish"' + (cat === 'wish' ? ' selected' : '') + '>💙 Su lista de deseos (' + wants.length + ')</option>' : '') + CATS.map((k) => '<option value="' + k + '"' + (k === cat ? ' selected' : '') + '>' + Shop.CATS[k].name + '</option>').join('') + '</select></label><span class="lb-coins">🪙 <b>' + app.shop.coins + '</b></span></div><div class="gf-list" id="gfList"></div><button class="btn ghost" data-act="close-modal">Cancelar</button></div>');
    $('#gfCat').addEventListener('change', (e) => { cat = e.target.value; fill(); }); fill();
  }
  function fill() {
    const box = $('#gfList'); box.innerHTML = list().map((it) => '<button type="button" data-act="gift-item" data-key="' + it.key + '" class="' + (cost(it) > app.shop.coins ? 'far' : '') + '"><canvas width="150" height="150" data-art="' + it.key + '" aria-hidden="true"></canvas><b>' + esc(it.name) + '</b><span>🪙 ' + cost(it) + '</span></button>').join(''); box.scrollTop = 0; if (window.Icons) Icons.sweep($('#modal'));
    const wait = [...box.querySelectorAll('canvas')], step = () => { for (const cv of wait.splice(0, 6)) if (cv.isConnected) art(cv, cv.dataset.art); if (wait.length && wait[0].isConnected) requestAnimationFrame(step); }; step(); // de seis en seis para no dar tirones
  }
  const art = (cv, key) => { const it = Shop.BY_KEY[key]; if (it.cat === 'title') return Cosmetics.icon(cv, { slot: 'title', name: it.name, id: it.id, accent: '#ffd34d' }); try { Game.shop.thumb(cv); } catch (e) { Cosmetics.icon(cv, it); } };
  Object.assign(Game.acts, {
    'gift-pick': (el) => pick(el.dataset.user, el.dataset.name),
    'gift-item': (el) => {
      const it = Shop.BY_KEY[el.dataset.key], n = cost(it), short = n - app.shop.coins; if (short > 0) return toast('Te faltan ' + short + ' monedas.');
      Game.showPanel('<div class="panel gf-sure"><canvas id="gfArt" width="260" height="260" data-art="' + it.key + '" aria-hidden="true"></canvas><h2>' + esc(it.name) + '</h2><p>' + Shop.CATS[it.cat].one + ' para <b translate="no">' + esc(to.name) + '</b></p><button class="btn primary" data-act="gift-send" data-key="' + it.key + '">🎁 Regalar por ' + n + ' monedas</button><button class="btn ghost" data-act="gift-back">Elegir otra cosa</button></div>'); art($('#gfArt'), it.key); if (window.Icons) Icons.sweep($('#modal'));
    },
    'gift-back': () => pick(to.user, to.name),
    'gift-send': async (el) => {
      const it = Shop.BY_KEY[el.dataset.key], n = cost(it); if (el.disabled || app.shop.coins < n) return; el.disabled = true;
      try { await api('account/gift-send', { to: to.user, key: it.key }); const name = to.name; app.shop.coins -= n; to = null; Game.saveProfile(); Game.renderMenu(); R.sfx('win'); Game.showPanel('<div class="panel"><h2>¡Enviado!</h2><p>' + esc(name) + ' lo abrirá la próxima vez que entre.</p><button class="btn primary" data-act="close-modal">Vale</button></div>'); } catch (e) { el.disabled = false; toast(e.message); }
    },
    'gift-open': () => openAll(),
  });
  let again = 0;
  async function check() { clearTimeout(again); if (!app.account) return; try { got = (await api('account/gifts', {})).list || []; } catch (e) { again = setTimeout(check, 15000); return; } bar(); if (got.length && window.Lobby) Lobby.newAsk('gift', { name: got[0].name, n: got.length, from: 'gift' }); }
  // Aviso fijo en la página de amigos mientras quede alguno por abrir.
  function bar() { const dot = $('#lbPals'); dot.classList.toggle('hidden', !got.length); dot.textContent = '🎁 ' + got.length; dot.setAttribute('aria-label', got.length + (got.length === 1 ? ' regalo sin abrir' : ' regalos sin abrir')); let b = $('#gfBar'); const page = document.querySelector('[data-menu-section="friends"] .page-heading'); if (!got.length) { if (b) b.remove(); return; } if (!b && page) { b = document.createElement('button'); b.id = 'gfBar'; b.type = 'button'; b.dataset.act = 'gift-open'; page.after(b); } if (b) { b.innerHTML = '🎁 <b>' + (got.length === 1 ? 'Tienes un regalo sin abrir' : 'Tienes ' + got.length + ' regalos sin abrir') + '</b><span>Abrir</span>'; if (window.Icons) Icons.sweep(b); } }
  let opening = false;
  async function openAll() {
    if (opening) return; opening = true; const list = got.slice(); got = []; bar();
    for (const g of list) {
      try { await api('account/gift-open', { id: g.id }); } catch (e) { toast(e.message); if (!/abierto/.test(e.message)) got.push(g); continue; }
      const it = Shop.BY_KEY[g.key]; if (!it) { const n = Shop.refund([g.key]).coins; if (n) { app.shop.coins += n; Game.saveProfile(); toast('🎁 Ya no hay ambientes de pista en la tienda: te devolvemos ' + n + ' monedas.'); } continue; } const had = Shop.has({ shop: app.shop, pass: app.pass, progress: app.progress }, it), o = { skin: 'gift', title: 'Regalo de ' + g.name };
      if (had && !app.shop.unlockAll) { app.shop.coins += it.price; o.coins = it.price; o.note = 'Ya tenías «' + it.name + '»: te llevas su precio en monedas.'; } else { if (!app.shop.owned.includes(it.key)) app.shop.owned.push(it.key); o.item = it; if (Game.shop.wear) o.wear = () => { Game.shop.wear(it); }; }
      Shop.dropWish(app.shop, it.key); Game.saveProfile(); Chest.open(o);
    }
    opening = false; bar(); Game.renderMenu();
  }
  // Al entrar con la cuenta se mira el buzón una vez; después avisa el servidor.
  setInterval(() => { const u = app.account ? app.account.username : ''; if (u !== asked && app.screen === 'menu' && !app.introOpen) { asked = u; got = []; bar(); if (u) setTimeout(check, 1200); } }, 1500);
  Game.net.gift_new = (m) => { toast('🎁 ' + m.name + ' te ha enviado un regalo.'); check(); };
  Game.net.gift_opened = (m) => toast('🎁 ' + m.name + ' ha abierto tu regalo' + (m.item ? ': ' + I18n.t(m.item) : '') + '.');
  window.Gifts = { pick, check, openAll, get waiting() { return got.length; } };
})();
