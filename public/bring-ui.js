/* Tráete a un amigo: el aviso que sale de vez en cuando, la tarjeta de la página de Amigos y el cobro de las monedas. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, KEY = 'hoopstars.amigo', COINS = 1000, q = new URLSearchParams(location.search);
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, keep = (o) => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(load(), o))); } catch (e) { /* sin guardar */ } };
  const matches = () => app.shop.stats.matches || 0, free = () => app.restored && app.screen === 'menu' && !app.party && !app.introOpen && !document.querySelector('#intro, #plusAd, #wrapped, #boot') && $('#modal').classList.contains('hidden') && $('#askBox').classList.contains('hidden') && !(window.Chest && Chest.busy);
  let code = '', owner = null;

  // ------------------------------------------------ tu enlace
  const me = () => (app.account ? app.account.username || 'cuenta' : ''), url = () => location.origin + '/?amigo=' + code;
  async function link() { if (code && owner === me()) return url(); const who = me(); code = (await api('account/bring-link', {})).code; owner = who; document.querySelectorAll('.br-url').forEach((el) => { el.value = url(); }); return url(); }
  async function copy(el) {
    const text = I18n.t('¡Juega conmigo a HoopStars!'); el.disabled = true;
    try {
      const u = await link(); keep({ sent: 1 }); Game.did('share');
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: 'HoopStars', text, url: u }); return; }
      await navigator.clipboard.writeText(u); R.sfx('coin'); el.textContent = '✓ ¡Copiado! Pásaselo'; toast('Enlace copiado. ¡Pégalo donde quieras!');
    } catch (e) { if (e.name !== 'AbortError') toast(code ? 'Enlace: ' + url() : e.message); } finally { el.disabled = false; }
  }
  const row = () => '<div class="br-row"><input class="br-url" readonly aria-label="Tu enlace" value="' + (code && owner === me() ? url() : '…') + '"><button type="button" class="btn primary" data-act="br-copy">🔗 Copiar enlace</button></div><p class="hint">Las monedas te llegan cuando tu amigo entre por primera vez con tu enlace y termine un partido.</p>';
  function open() {
    R.sfx('ui'); Game.showPanel('<div class="panel br" role="dialog" aria-modal="true" aria-labelledby="brTitle"><h2 id="brTitle">¿Te está gustando HoopStars?</h2><p class="br-say">Tráete a un amigo y recibirás <b>🪙 ' + COINS + ' monedas</b>.</p>' + row() + '<button type="button" class="btn ghost" data-act="close-modal">Ahora no</button></div>'); link().catch(() => {});
  }
  function card() { const box = $('#brCard'); if (!box) return; if (!box.firstChild) box.innerHTML = '<h3>Tráete a un amigo</h3><p class="br-say">Recibirás <b>🪙 ' + COINS + ' monedas</b> por cada uno.</p>' + row(); if (window.Icons) Icons.sweep(box); link().catch(() => {}); }
  Object.assign(Game.acts, { 'br-copy': copy, 'br-open': open });
  // Al volver de un partido: desde el quinto, como mucho cuatro veces, con días de por medio y nunca pegado a la ventana de las reseñas.
  function ask() {
    const o = load(), n = o.n || 0; let rv = 0; try { rv = (JSON.parse(localStorage.getItem('hoopstars.resena')) || {}).at || 0; } catch (e) { /* nada */ }
    if (n >= 4 || matches() < 5 || (n && (matches() - o.m < 5 || Date.now() - o.at < 3 * 86400e3)) || Date.now() - rv < 600000 || !free()) return; keep({ n: n + 1, m: matches(), at: Date.now() }); open();
  }

  // ------------------------------------------------ cobrar
  let claiming = false;
  async function claim() {
    if (!app.restored) return setTimeout(claim, 1000); if (claiming) return; claiming = true;
    try {
      const d = await api('account/bring-claim', {}); if (d.names.length) {
        app.shop.coins += d.coins; Game.saveProfile(); Game.renderMenu();
        const show = () => { if (!free() && !(app.party && app.screen === 'menu' && $('#modal').classList.contains('hidden'))) return setTimeout(show, 1000); R.sfx('win'); Game.showPanel('<div class="panel br"><h2>¡Gracias por traer amigos!</h2><p class="br-say">' + (d.names.length > 1 ? 'Ya juegan' : 'Ya juega') + ': <b translate="no">' + d.names.map(esc).join(', ') + '</b></p><p class="br-coins">🪙 +' + d.coins + '</p><button class="btn primary" data-act="close-modal">¡Genial!</button></div>'); }; show();
      }
    } catch (e) { /* se prueba al volver a entrar */ } claiming = false;
  }
  if (load().sent || app.accountToken) setTimeout(claim, 3500);

  // ------------------------------------------------ has venido con el enlace de alguien
  const from = (q.get('amigo') || '').trim().toUpperCase().slice(0, 8);
  if (from) { history.replaceState(null, '', location.pathname + (q.has('claude') ? '?claude' : '')); if (!matches() && !app.accountToken && !load().come) api('account/bring-come', { code: from }).then((r) => { if (r.ok) keep({ come: 1, base: matches() }); }).catch(() => {}); }
  let busy = false;
  setInterval(async () => {
    const o = load(); if (busy || o.come !== 1 || matches() <= (o.base || 0)) return; busy = true;
    try { await api('account/bring-done', { name: app.name }); keep({ come: 2 }); } catch (e) { /* aún no: se repite */ } busy = false;
  }, 5000);
  window.Bring = { ask, open, card, claim };
})();
