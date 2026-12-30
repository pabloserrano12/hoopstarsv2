/* Reseñas: de 1 a 5 estrellas y qué mejorar. Se pueden dejar varias desde Ajustes. La ventana sale sola al volver a la portada tras jugar varios partidos; el dueño contesta desde sus estadísticas
   y la respuesta aparece al entrar. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, KEY = 'hoopstars.resena', WORDS = ['', 'No me gusta', 'Regular', 'Está bien', 'Me gusta', '¡Me encanta!'];
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.0 2.8L14.7 9.1L21.5 9.7L16.4 14.2L17.9 20.9L12.0 17.4L6.1 20.9L7.6 14.2L2.5 9.7L9.3 9.1z"/></svg>';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, keep = (o) => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(load(), o))); } catch (e) { /* sin guardar */ } };
  const matches = () => app.shop.stats.matches || 0, stars = (n) => '<span class="rv-mini" role="img" aria-label="' + n + ' de 5 estrellas">' + [1, 2, 3, 4, 5].map((i) => '<i class="' + (i <= n ? 'on' : '') + '">' + STAR + '</i>').join('') + '</span>';
  const free = () => app.screen === 'menu' && !app.party && !app.introOpen && !document.querySelector('#intro, #plusAd, #wrapped, #boot') && $('#modal').classList.contains('hidden');
  let score = 0, sending = false;

  const item = (r) => '<li>' + stars(r.s) + (r.t ? '<p translate="no">' + esc(r.t) + '</p>' : '') + (r.re ? '<p class="rv-re"><small>Su respuesta</small><span translate="no">' + esc(r.re) + '</span></p>' : '') + '</li>';
  function open() {
    score = 0; R.sfx('ui');
    Game.showPanel('<div class="panel rv" role="dialog" aria-modal="true" aria-labelledby="rvTitle"><h2 id="rvTitle">¿Qué te parece HoopStars?</h2><form id="rvForm"><div class="rv-stars" role="group" aria-label="Tu nota">' + [1, 2, 3, 4, 5].map((i) => '<button type="button" data-act="rv-star" data-n="' + i + '" aria-label="' + i + ' de 5: ' + WORDS[i] + '">' + STAR + '</button>').join('') + '</div><p class="rv-word" id="rvWord" role="status"></p>' +
      '<label for="rvText">¿Qué te gustaría que mejorásemos?</label><textarea id="rvText" rows="3" maxlength="400" placeholder="Cuéntanos lo que quieras (no hace falta)"></textarea><p class="hint">Lo lee el creador del juego y te puede contestar aquí. No pongas datos personales.</p><div class="end-actions"><button class="btn primary" id="rvSend">Enviar</button><button type="button" class="btn ghost" data-act="close-modal">Ahora no</button></div></form><div id="rvMine"></div></div>'); paint();
    if (load().sent || app.account) api('account/review-mine', {}).then((d) => { const b = $('#rvMine'); if (b && d.list.length) b.innerHTML = '<h3>Tus reseñas</h3><ul class="px-ideas">' + d.list.map(item).join('') + '</ul>'; }).catch(() => {});
  }
  function paint() { document.querySelectorAll('.rv-stars button').forEach((b) => { b.classList.toggle('on', +b.dataset.n <= score); b.setAttribute('aria-pressed', +b.dataset.n === score); }); const w = $('#rvWord'); if (w) w.textContent = WORDS[score] || 'Pulsa una estrella'; const s = $('#rvSend'); if (s) s.disabled = !score; }
  async function send() {
    if (sending || !score) return; sending = true; const b = $('#rvSend'), text = $('#rvText').value.trim(); b.disabled = true;
    try { await api('account/review', { s: score, text, name: app.name }); keep({ sent: 1 }); R.sfx('win'); const p = document.querySelector('.rv'); if (p) p.innerHTML = '<h2>¡Gracias!</h2>' + stars(score) + '<p>Tu opinión ya le ha llegado al creador del juego. Si te contesta, lo verás aquí al entrar.</p><div class="end-actions"><button class="btn primary" data-act="close-modal">Seguir jugando</button></div>'; } catch (e) { toast(e.message); b.disabled = false; }
    sending = false;
  }
  document.addEventListener('submit', (e) => { if (e.target.id === 'rvForm') { e.preventDefault(); send(); } else if (e.target.classList.contains('rv-answer')) { e.preventDefault(); answer(e.target); } });
  Object.assign(Game.acts, { 'rv-open': open, 'rv-star': (el) => { score = +el.dataset.n; R.sfx('ui'); paint(); } });

  // Al volver de un partido: desde el tercero, como mucho tres veces y con días de por medio.
  function ask() { const o = load(), n = o.n || 0; if (o.sent || n >= 3 || matches() < 3 || (n && (matches() - o.m < 6 || Date.now() - o.at < 2 * 86400e3)) || !free()) return; keep({ n: n + 1, m: matches(), at: Date.now() }); open(); }

  // Al entrar: si el creador ha contestado, se enseña una vez, cuando no haya otra ventana delante.
  async function look() {
    if (!load().sent && !app.account) return; let l; try { l = (await api('account/review-mine', {})).list; } catch (e) { return; } if (!l.length) return; keep({ sent: 1 }); l = l.filter((r) => r.re && !r.seen); if (!l.length) return;
    const show = () => { if (!free()) return setTimeout(show, 1500); R.sfx('ui'); Game.showPanel('<div class="panel rv" role="dialog" aria-modal="true" aria-labelledby="rvTitle"><h2 id="rvTitle">El creador te ha contestado</h2><ul class="px-ideas">' + l.map(item).join('') + '</ul><div class="end-actions"><button class="btn primary" data-act="close-modal">¡Vale!</button><button class="btn ghost" data-act="rv-open">Escribir otra</button></div></div>'); api('account/review-seen', { rat: Math.max(...l.map((r) => r.rat)) }).catch(() => {}); }; show();
  }
  setTimeout(look, 4000);

  // ------------------------------------------------ pestaña «Reseñas» de las estadísticas
  function report(d, tools) {
    const v = d.reviews || { total: 0, avg: 0, by: [0, 0, 0, 0, 0], list: [] }, wait = v.list.filter((r) => !r.re).length;
    return '<div class="sv-nums">' + tools.num(v.total ? v.avg.toFixed(1).replace('.', ',') : '—', 'nota media de 5') + tools.num(v.total, v.total === 1 ? 'reseña' : 'reseñas') + tools.num(wait, 'sin contestar') + '</div>' + (v.total ? '<div class="rv-by">' + [5, 4, 3, 2, 1].map((n) => '<div><span>' + n + ' ★</span><i><u style="width:' + v.by[n - 1] / (v.people || 1) * 100 + '%"></u></i><b>' + v.by[n - 1] + '</b></div>').join('') + '</div>' : '') +
      '<ul class="px-ideas">' + (v.list.map((r) => '<li><div><b>' + tools.who(r) + '</b><small>' + tools.when(r.at) + '</small></div>' + stars(r.s) + (r.t ? '<p translate="no">' + esc(r.t) + '</p>' : '<p class="rv-none">Sin comentario</p>') +
        '<form class="rv-answer" data-id="' + esc(r.id) + '"><textarea rows="2" maxlength="500" aria-label="Tu respuesta" placeholder="Escribe tu respuesta">' + esc(r.re || '') + '</textarea><div><small>' + (r.re ? (r.seen ? '✓ Ya la ha leído' : 'La verá cuando entre') : '') + '</small><button class="btn small primary">' + (r.re ? 'Cambiar respuesta' : 'Responder') + '</button></div></form></li>').join('') || '<li>Todavía no hay ninguna. Aparecerán aquí en cuanto alguien deje la suya.</li>') + '</ul>';
  }
  async function answer(f) {
    const b = f.querySelector('button'), text = f.querySelector('textarea').value.trim(); if (!text) return toast('Escribe tu respuesta.'); b.disabled = true;
    try { await api('account/review-reply', { id: f.dataset.id, text }); f.querySelector('small').textContent = 'La verá cuando entre'; b.textContent = 'Cambiar respuesta'; const r = app.statsData && app.statsData.reviews.list.find((q) => q.id === f.dataset.id); if (r) { r.re = text; r.seen = 0; } toast('Respuesta enviada.'); } catch (e) { toast(e.message); } b.disabled = false;
  }
  window.Review = { ask, open, report, look };
})();
