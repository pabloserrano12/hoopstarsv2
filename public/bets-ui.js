/* Apuestas entre eliminados en los torneos de grupo: un botón flotante y su panel. Son monedas del juego. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game, KEY = 'hoopstars.apuestas', t = (s) => I18n.t(s);
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* sin guardar */ } };
  const pay = (n) => { app.shop.coins = Math.max(0, app.shop.coins + n); Game.saveProfile(); if (app.screen === 'menu') Game.renderMenu(); };
  let open = false, amt = 100, on = null, shown = '';
  const box = document.createElement('div'); box.id = 'betBox'; box.className = 'hidden'; document.body.appendChild(box);
  const WHAT = { win: 'gana su partido', pass: 'pasa la ronda', race: 'gana la carrera' }, NOT = { win: 'pierde', pass: 'no pasa', race: 'no gana' };
  const state = () => (app.party && app.party.bets) || null, me = () => app.party && app.party.you, can = (b) => !!b && b.can.includes(me());
  function row(b) {
    const mine = b.by === me(), taken = b.to === me(), n = '<b translate="no">' + esc(b.n) + '</b>', say = '<span><b translate="no">' + esc(b.byN) + '</b>: <strong>' + b.amt + '</strong> <span>monedas a que</span> ' + n + ' <span>' + WHAT[b.k] + '</span>' + (b.toN ? '<small><u translate="no">' + esc(b.toN) + '</u> <span>cree que no</span></small>' : '') + '</span>';
    const won = b.r === 'by' ? b.byN : b.toN;
    return '<li class="' + b.st + (mine || taken ? ' mine' : '') + '">' + say + (b.st === 'open' ? (mine ? '<button type="button" class="btn small" data-act="bet-drop" data-id="' + b.id + '">Retirar</button>' : '<button type="button" class="btn small primary" data-act="bet-take" data-id="' + b.id + '" data-amt="' + b.amt + '">Acepto: ' + NOT[b.k] + '</button>') : '<em>' + (b.st === 'on' ? 'En juego' : b.r === 'void' ? 'Devuelta' : '<span>Gana</span> <span translate="no">' + esc(won) + '</span>') + '</em>') + '</li>';
  }
  function render() {
    const b = state(), yes = can(b) || (b && b.l.some((x) => x.st === 'on' && (x.by === me() || x.to === me()))), wait = b ? b.l.filter((x) => x.st === 'open' && x.by !== me()).length : 0; box.classList.toggle('hidden', !yes); box.classList.toggle('play', app.screen !== 'menu'); if (!yes) { open = false; shown = ''; box.innerHTML = ''; return; }
    if (!b.on.some((x) => x.on === on)) on = b.on.length ? b.on[0].on : null; const typing = document.activeElement && document.activeElement.id === 'betAmt';
    const html = !open ? '<button type="button" class="bet-tab" data-act="bet-open">🪙 <span>Apuestas</span>' + (wait ? ' <mark>' + wait + '</mark>' : '') + '</button>'
      : '<section class="bet-card" aria-label="Apuestas"><header><h3>🪙 <span>Apuestas</span></h3><button type="button" class="bet-x" data-act="bet-open" aria-label="Cerrar">✕</button></header>' +
        (can(b) && on != null ? '<form id="betForm"><p>Estás eliminado, pero puedes ganar monedas. Di quién crees que gana: si alguien acepta, apuesta lo mismo a que no.</p><div class="bet-row"><input id="betAmt" type="number" inputmode="numeric" min="10" max="5000" step="10" value="' + amt + '" aria-label="Monedas que apuestas"><span>monedas a que</span><select id="betOn" aria-label="Por quién apuestas">' + b.on.map((x) => '<option translate="no" value="' + x.on + '"' + (x.on === on ? ' selected' : '') + '>' + esc(x.n) + '</option>').join('') + '</select><span>' + WHAT[b.on.find((x) => x.on === on).k] + '</span></div><button class="btn primary">Apostar</button></form>' : can(b) ? '<p>Cuando empiece la próxima ronda podrás apostar.</p>' : '') +
        (b.l.length ? '<ul>' + b.l.slice().reverse().map(row).join('') + '</ul>' : '') + '<small class="bet-note">Son monedas del juego. Si sales del grupo con una apuesta en marcha, la pierdes.</small></section>';
    if (html === shown || (typing && open)) return; shown = html; box.innerHTML = html; if (window.Icons) Icons.sweep(box);
  }
  document.addEventListener('input', (e) => { if (e.target.id === 'betAmt') amt = Math.max(0, Math.floor(+e.target.value || 0)); });
  document.addEventListener('change', (e) => { if (e.target.id === 'betOn') { on = +e.target.value; render(); } });
  box.addEventListener('keydown', (e) => e.stopPropagation()); box.addEventListener('keyup', (e) => e.stopPropagation());
  document.addEventListener('submit', (e) => { if (e.target.id !== 'betForm') return; e.preventDefault(); if (!(amt >= 10 && amt <= 5000)) return toast('Apuesta entre 10 y 5000 monedas.'); if (amt > app.shop.coins) return toast('No tienes tantas monedas.'); if (document.activeElement) document.activeElement.blur(); Game.send({ t: 'bet_new', on, amt }); });
  Object.assign(Game.acts, {
    'bet-open'() { open = !open; shown = ''; render(); }, 'bet-drop'(el) { el.disabled = true; Game.send({ t: 'bet_drop', id: +el.dataset.id }); },
    'bet-take'(el) { if (+el.dataset.amt > app.shop.coins) return toast('No tienes tantas monedas.'); el.disabled = true; Game.send({ t: 'bet_take', id: +el.dataset.id }); },
  });
  function net(m) {
    const o = read();
    if (m.t === 'bet_no') { shown = ''; render(); return toast(m.msg); }
    if (m.t === 'bet_new') { R.sfx('ui'); return toast('🪙 ' + m.by + ': ' + m.amt + ' ' + t('monedas a que') + ' ' + m.n + ' ' + t(WHAT[m.k])); }
    if (m.t === 'bet_on') { o[m.id] = { a: m.amt, open: m.open ? 1 : 0 }; write(o); pay(-m.amt); return toast(m.open ? 'Apuesta puesta. Espera a que alguien la acepte.' : 'Apuesta aceptada. ¡Suerte!'); }
    if (m.t === 'bet_taken') { if (o[m.id]) { o[m.id].open = 0; write(o); } R.sfx('ui'); return toast(m.n + ' ' + t('ha aceptado tu apuesta.')); }
    if (!o[m.id]) return; delete o[m.id]; write(o); // cada apuesta se cobra una sola vez
    if (m.r === 'void') { pay(m.amt); toast('Apuesta devuelta: +' + m.amt + ' monedas.'); } else if (m.r === 'won') { pay(m.amt * 2); R.sfx('win'); toast('🪙 ¡Ganas la apuesta! +' + m.amt * 2 + ' monedas.'); } else toast('Has perdido la apuesta de ' + m.amt + ' monedas.');
  }
  // Si se cerró la página con una oferta que nadie había aceptado, se devuelven las monedas.
  setTimeout(() => { const o = read(), back = Object.values(o).filter((x) => x.open).reduce((n, x) => n + x.a, 0); if (Object.keys(o).length) write({}); if (back) pay(back); }, 0);
  setInterval(() => { box.classList.toggle('play', app.screen !== 'menu'); if (!app.party && !box.classList.contains('hidden')) render(); }, 1000);
  window.Bets = { render, net };
})();
