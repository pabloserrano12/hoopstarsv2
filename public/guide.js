/* Boti, el balón que acompaña a quien empieza: explica el tutorial y, en la portada, presenta cada función cuando se desbloquea. */
(function () {
  'use strict';
  const { app, $ } = Game, KEY = 'hoopstars.boti';
  // Dibujo: un balón con cara, brazos y piernas. `happy` le cierra los ojos y le sube los brazos.
  const face = (happy) => '<svg class="boti' + (happy ? ' happy' : '') + '" viewBox="0 0 120 132" aria-hidden="true">' +
    '<ellipse class="bt-shade" cx="60" cy="126" rx="30" ry="5" fill="#04102f" opacity=".28"/><g class="bt-body"><g fill="none" stroke="#0a2a5c" stroke-width="7" stroke-linecap="round"><path d="M46 98v20M74 98v20"/><path class="bt-l" d="' + (happy ? 'M20 60Q6 46 10 28' : 'M20 66Q8 78 14 92') + '"/><path class="bt-r" d="' + (happy ? 'M100 60Q114 46 110 28' : 'M100 60Q116 50 112 32') + '"/></g>' +
    '<path d="M34 124h16v-9H42q-8 0-8 9zM70 124h16q0-9-8-9h-8z" fill="#1b86ff" stroke="#0a2a5c" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="60" r="43" fill="#ff8a1a" stroke="#0a2a5c" stroke-width="5"/><path d="M60 18v84M18 60h84M30 30q20 30 0 60M90 30q-20 30 0 60" fill="none" stroke="#b9500a" stroke-width="3" opacity=".55"/><path d="M19 47q41-15 82 0l-2-10q-39-15-78 0z" fill="#1b86ff" stroke="#0a2a5c" stroke-width="3" stroke-linejoin="round"/>' +
    (happy ? '<path d="M37 64q7-10 14 0M69 64q7-10 14 0" fill="none" stroke="#0a2a5c" stroke-width="5" stroke-linecap="round"/><path d="M44 73h32q-3 17-16 17T44 73z" fill="#7a1420" stroke="#0a2a5c" stroke-width="3" stroke-linejoin="round"/>' : '<g class="bt-eyes"><ellipse cx="45" cy="62" rx="9" ry="11" fill="#fff" stroke="#0a2a5c" stroke-width="3"/><ellipse cx="75" cy="62" rx="9" ry="11" fill="#fff" stroke="#0a2a5c" stroke-width="3"/><circle cx="47" cy="63" r="4.5" fill="#0a2a5c"/><circle cx="77" cy="63" r="4.5" fill="#0a2a5c"/></g><path d="M46 80q14 11 28 0" fill="none" stroke="#0a2a5c" stroke-width="5" stroke-linecap="round"/>') + '</g></svg>';

  // Lo que dice en la portada la primera vez que llegas a cada etapa (Game.stage) y a qué botones señala.
  const NEWS = [
    { title: '¡Hola! Soy Boti', text: 'Pulsa <b>JUGAR</b> para tu primer partido. ¿Vienes con gente? Toca <b>Amigos</b>.', at: '.hero-play, .c-friends' },
    { title: '¡Tienda abierta!', text: 'Gasta tus monedas en ropa, pelo y mucho más.', at: '.c-shop' },
    { title: '¡Modos de juego!', text: 'Ahora puedes elegir cómo jugar: contra alguien conectado, contra la máquina o dos en la misma pantalla.', at: '.lb-mode' },
    { title: '¡Tres cosas nuevas!', text: 'Premios por jugar en el Hoop Pass, tus mejores jugadas en Clips y lo último del juego en Novedades.', at: '.lb-pass, .c-clips, .c-news' },
    { title: '¡Aventuras!', text: 'Ligas, jefes y mucho más para jugar a tu aire.', at: '.c-adv' },
  ];
  const read = () => { try { const v = localStorage.getItem(KEY); return v == null ? null : +v; } catch (e) { return NEWS.length; } }, save = (n) => { try { localStorage.setItem(KEY, n); } catch (e) { /* sin guardar */ } };
  let up = -1;
  function hide() { if (up < 0) return; up = -1; const el = $('#boti'); if (el) el.remove(); document.querySelectorAll('.bt-new').forEach((b) => b.classList.remove('bt-new')); }
  function check() {
    const root = $('#homeCard'); if (!root) return; const ok = app.screen === 'menu' && !app.introOpen && !app.party && !app.invited && (app.menuPage || 'play') === 'play' && $('#modal').classList.contains('hidden');
    if (!ok) { hide(); return; } const n = Game.stage(); if (up >= 0) { if (up !== n) hide(); return; }
    const seen = read(); if (seen != null && seen >= n) return;
    if (app.account || app.accountToken || (seen == null && n > 0)) { save(n); return; } // ya conocía el juego
    if (n === 0 && Intro.fresh()) return; // primero, el tutorial
    up = n; save(n); const t = NEWS[n], el = document.createElement('div'); el.id = 'boti'; el.setAttribute('role', 'status');
    el.innerHTML = face(n > 0) + '<div><b>' + t.title + '</b><p>' + t.text + '</p></div><button type="button" class="btn primary" data-act="boti-ok">¡Vale!</button>'; root.appendChild(el); root.querySelectorAll(t.at).forEach((b) => b.classList.add('bt-new')); if (n) Game.R.sfx('level');
  }
  Game.acts['boti-ok'] = hide;
  document.addEventListener('click', (e) => { if (up >= 0 && e.target.closest('.bt-new')) hide(); });
  setInterval(check, 400);
  window.Guide = { face, NEWS, check, hide, get up() { return up; } };
})();
