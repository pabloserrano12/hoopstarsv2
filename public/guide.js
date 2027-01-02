/* Boti, el balón que acompaña a quien empieza: explica el tutorial, presenta cada función cuando se desbloquea,
   enseña cada pantalla la primera vez que se abre y recomienda hacerse una cuenta. Todo se puede saltar. */
(function () {
  'use strict';
  const { app, $ } = Game, KEY = 'hoopstars.boti';
  // Dibujo: un balón con cara, brazos y piernas. `happy` le cierra los ojos y le sube los brazos.
  const face = (happy) => '<svg class="boti' + (happy ? ' happy' : '') + '" viewBox="0 0 120 132" aria-hidden="true">' +
    '<ellipse class="bt-shade" cx="60" cy="126" rx="30" ry="5" fill="#04102f" opacity=".28"/><g class="bt-body"><g fill="none" stroke="#0a2a5c" stroke-width="7" stroke-linecap="round"><path d="M46 98v20M74 98v20"/><path class="bt-l" d="' + (happy ? 'M20 60Q6 46 10 28' : 'M20 66Q8 78 14 92') + '"/><path class="bt-r" d="' + (happy ? 'M100 60Q114 46 110 28' : 'M100 60Q116 50 112 32') + '"/></g>' +
    '<path d="M34 124h16v-9H42q-8 0-8 9zM70 124h16q0-9-8-9h-8z" fill="#1b86ff" stroke="#0a2a5c" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="60" r="43" fill="#ff8a1a" stroke="#0a2a5c" stroke-width="5"/><path d="M60 18v84M18 60h84M30 30q20 30 0 60M90 30q-20 30 0 60" fill="none" stroke="#b9500a" stroke-width="3" opacity=".55"/><path d="M19 47q41-15 82 0l-2-10q-39-15-78 0z" fill="#1b86ff" stroke="#0a2a5c" stroke-width="3" stroke-linejoin="round"/>' +
    (happy ? '<path d="M37 64q7-10 14 0M69 64q7-10 14 0" fill="none" stroke="#0a2a5c" stroke-width="5" stroke-linecap="round"/><path d="M44 73h32q-3 17-16 17T44 73z" fill="#7a1420" stroke="#0a2a5c" stroke-width="3" stroke-linejoin="round"/>' : '<g class="bt-eyes"><ellipse cx="45" cy="62" rx="9" ry="11" fill="#fff" stroke="#0a2a5c" stroke-width="3"/><ellipse cx="75" cy="62" rx="9" ry="11" fill="#fff" stroke="#0a2a5c" stroke-width="3"/><circle cx="47" cy="63" r="4.5" fill="#0a2a5c"/><circle cx="77" cy="63" r="4.5" fill="#0a2a5c"/></g><path d="M46 80q14 11 28 0" fill="none" stroke="#0a2a5c" stroke-width="5" stroke-linecap="round"/>') + '</g></svg>';

  // Cada paso: título, texto y a qué señala (`at`). `acc`: recomienda hacerse una cuenta, y solo sale a quien no tiene.
  const acc = (title, text) => ({ title, text, acc: 1, at: '#accountBar .btn' });
  // En la portada, la primera vez que llegas a cada etapa (Game.stage).
  const NEWS = [
    [{ title: '¡Hola! Soy Boti', text: 'Te enseño esto en un momento. Aquí cambias de deporte: hay cinco.', at: '#lbSport' }, { title: '¡A jugar!', text: 'Cuando quieras, pulsa JUGAR y empieza el partido.', at: '.hero-play' }, { title: 'Con tus amigos', text: 'En Amigos haces un grupo, les pasas el código y jugáis juntos.', at: '.c-friends, #lbGroup' }, acc('Hazte una cuenta', 'Te la recomiendo mucho: es gratis, no pide correo y así no pierdes nada.')],
    [{ title: '¡Tienda abierta!', text: 'Gasta tus monedas en ropa, pelo y mucho más.', at: '.c-shop' }, { title: 'Tu nivel', text: 'Sube cada vez que juegas. Toca aquí para ver tu ficha.', at: '.lb-id' }, acc('¡No pierdas tus monedas!', 'Ahora solo están guardadas en este aparato. Con una cuenta no se pierden.')],
    [{ title: '¡Modos de juego!', text: 'Ahora puedes elegir cómo jugar: contra alguien conectado, contra la máquina o dos en la misma pantalla.', at: '.lb-mode' }],
    [{ title: '¡Hoop Pass!', text: 'Juega, sube de nivel y recoge premios. También tienes un regalo cada día.', at: '.lb-pass' }, { title: 'Clips', text: 'Aquí están las jugadas que guardes mientras juegas.', at: '.c-clips' }, { title: 'Novedades', text: 'Aquí te cuento lo último que ha llegado al juego.', at: '.c-news' }, acc('¿Y si cambias de móvil?', 'Con una cuenta sigues donde lo dejaste, en cualquier móvil u ordenador.')],
    [{ title: '¡Aventuras!', text: 'Ligas, jefes y mucho más para jugar a tu aire.', at: '.c-adv' }],
  ];
  // En cada pantalla del menú, la primera vez que se abre.
  const one = (title, text, at) => [{ title, text, at }];
  const TOURS = {
    player: [{ title: '¡Esto es la Tienda!', text: 'Cada pestaña tiene cosas distintas: aspecto, ropa, balones, coches, habilidades…', at: '#hubTabs' }, { title: 'Ofertas de hoy', text: 'Cada día hay cosas rebajadas. Mañana serán otras.', at: '#hubBody > .hub-panel:first-of-type, #hubBody > .hub-panel:nth-child(2)' }, { title: 'Tus monedas', text: 'Se ganan jugando, y ganando todavía más.', at: '#pgTop .lb-coins' }, acc('Guarda lo que compres', 'Sin cuenta, tu ropa solo está en este aparato. Hazte una y no la pierdes.')],
    friends: [{ title: 'Gente conectada', text: 'Estas personas están en el juego ahora mismo.', at: '.fr-grid > :first-child' }, { title: 'Crea un grupo', text: 'Te doy un código. Pásaselo a tus amigos y jugáis juntos.', at: '#frGroup' }, { title: '¿Te han dado un código?', text: 'Escríbelo aquí y entras en su grupo.', at: '.fr-grid > :has(#codeIn)' }, { title: 'Invita y gana', text: 'Te llevas monedas por cada amigo nuevo que entre con tu enlace y termine un partido.', at: '#brCard' }, acc('Guarda a tus amigos', 'Para tener lista de amigos y mandarles clips hace falta una cuenta. ¡Es gratis!')],
    modes: [{ title: 'Elige cómo jugar', text: 'Toca uno y luego pulsa JUGAR en la portada.', at: '#modesBody .md-list' }, { title: 'A tu gusto', text: 'Aquí abajo eliges la dificultad, las reglas o montas un torneo.', at: '#modesBody .md-group ~ .md-group' }],
    pass: [{ title: 'Tu regalo de hoy', text: 'Hay uno cada día. ¡No te olvides de recogerlo!', at: '.jr-today' }, { title: 'El camino', text: 'Jugando ganas XP, avanzas por el mapa y consigues premios.', at: '.jr' }, { title: 'La ruleta', text: 'Una tirada gratis cada día.', at: '#passBody .wh' }, { title: 'Misiones', text: 'Complétalas para avanzar más rápido. Mañana hay otras.', at: '#passBody .hub-panel:has(.mission)' }],
    clips: [{ title: 'Guarda tus jugadas', text: 'Mientras juegas, toca el botón del clip y se guardan los últimos 10 segundos.', at: '.cp-how' }, { title: 'Tus clips y los demás', text: 'Aquí ves los tuyos, los mejores de la semana y los de tus amigos.', at: '.cp-tabs' }],
    adventures: [{ title: 'Elige tu aventura', text: 'Son retos largos, para ir poco a poco. Para empezar, prueba los Jefes.', at: '[data-menu-section="adventures"] .md-list' }, acc('No empieces de cero', 'Las aventuras son largas. Con una cuenta no pierdes lo que lleves hecho.')],
    career: one('Modo Carrera', 'Una historia con cuatro finales. Lo que decides cambia lo que pasa.'),
    bosses: one('Jefes', 'Diez rivales gigantes. ¿Podrás con todos?'),
    league: one('Liga', 'Juegas contra copias de otros jugadores. Gana y sube de puesto.'),
    club: one('Mi club', 'Funda tu equipo, ficha jugadores y gana ligas.'),
    survival: one('Supervivencia', 'Cada rival es mejor que el anterior. ¿Hasta cuál llegas?'),
    clans: one('Clanes', 'Únete a otros jugadores y sumad puntos juntos.'),
    create: one('Crear', 'Aquí haces tu propia habilidad, tus pistas y tus circuitos.'),
    cards: one('Cromos', 'Gana a alguien al baloncesto y quédate con su cromo.'),
    group: one('Tu grupo', 'Aquí está tu grupo y cómo son los partidos. Lo elige quien lo creó.'),
    options: one('Ajustes', 'Cambia los controles, el sonido, el idioma y más.'),
  };
  const PAGES = 'hoopstars.botipaginas', VET = 15; // con más partidos que esto ya no hace falta explicar nada
  const read = () => { try { const v = localStorage.getItem(KEY); return v == null ? null : +v; } catch (e) { return NEWS.length; } }, save = (n) => { try { localStorage.setItem(KEY, n); } catch (e) { /* sin guardar */ } };
  const shown = () => { try { return JSON.parse(localStorage.getItem(PAGES)) || []; } catch (e) { return Object.keys(TOURS); } };
  const q = new URLSearchParams(location.search), off = q.has('e2e') && !q.has('intro'), member = () => !!(app.account || app.accountToken), page = () => app.menuPage || 'play', box = () => $('#boti');
  const visible = (at) => [...document.querySelectorAll(at)].filter((b) => b.getClientRects().length), fits = (s) => (!s.acc || !member()) && (s.acc || !s.at || visible(s.at).length > 0);
  let run = null; // { page, stage, list, i }
  const unmark = () => document.querySelectorAll('.bt-new').forEach((b) => b.classList.remove('bt-new'));
  function mark() { const s = run.list[run.i], on = s.at ? visible(s.at) : []; for (const b of document.querySelectorAll('.bt-new')) if (!on.includes(b)) b.classList.remove('bt-new'); on.forEach((b) => b.classList.add('bt-new')); return on[0]; } // se repasa a menudo: hay pantallas que se vuelven a pintar
  function hide() { if (!run) return; const pg = run.page !== 'play'; run = null; if (box()) box().remove(); unmark(); if (pg) document.body.classList.remove('boti-on'); }
  function start(where, list, stage) { run = { page: where, stage, list, i: -1 }; next(); }
  function next() {
    if (!run) return; const first = run.i < 0; do run.i++; while (run.list[run.i] && !fits(run.list[run.i])); const s = run.list[run.i];
    if (!s) { const pg = run.page !== 'play'; hide(); if (pg && !first) $('#menu').scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const rest = run.list.slice(run.i + 1).some(fits), many = run.list.length > 1, pg = run.page !== 'play'; let el = box(); if (!el) { el = document.createElement('div'); el.id = 'boti'; el.setAttribute('role', 'status'); (pg ? document.body : $('#homeCard')).appendChild(el); }
    el.className = pg ? 'pg' : ''; document.body.classList.toggle('boti-on', pg);
    el.innerHTML = face(s.acc || run.i > 0 || run.stage > 0) + '<div class="bt-say"><b>' + s.title + '</b><p>' + s.text + '</p></div><div class="bt-row">' + (s.acc ? '<button type="button" data-act="boti-next">Ahora no</button><button type="button" class="btn primary" data-act="account-register">Crear cuenta</button>'
      : (rest ? '<button type="button" data-act="boti-skip">Saltar explicación</button>' : '') + '<button type="button" class="btn primary" data-act="boti-next">' + (rest ? 'Siguiente' : many ? '¡Entendido!' : '¡Vale!') + '</button>') + '</div>';
    const b = mark(); if (pg && b && (!first || b.getBoundingClientRect().bottom > innerHeight - el.offsetHeight)) b.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (first && run.stage) Game.R.sfx('level');
  }
  function check() {
    if (off || !$('#homeCard')) return; if (app.screen !== 'menu' || (run && run.page !== page())) hide(); if (app.screen !== 'menu') return;
    const busy = !$('#modal').classList.contains('hidden') || !!app.introOpen; if (run) { if (run.page === 'play' && app.party) return hide(); box().classList.toggle('hidden', busy); if (busy) return; if (run.list[run.i].acc && member()) next(); else mark(); return; } // con una ventana abierta, espera
    if (busy) return; const at = page(), vet = (app.shop.stats.matches || 0) > VET;
    if (at !== 'play') { const was = shown(); if (vet || !TOURS[at] || was.includes(at)) return; try { localStorage.setItem(PAGES, JSON.stringify(was.concat(at))); } catch (e) { return; } start(at, TOURS[at], 0); return; }
    if (app.party || app.menuSub === 'local') return; const n = Game.stage(), seen = read(); if (seen != null && seen >= n) return;
    if (vet || (seen == null && n > 0)) { save(n); return; } // ya conocía el juego
    if (n === 0 && Intro.fresh() && !app.invited) return; // primero, el tutorial
    save(n); let list = NEWS.slice(seen == null ? 0 : seen + 1, n + 1).flat(); const asks = list.filter((s) => s.acc); if (asks.length > 1) list = list.filter((s) => !s.acc).concat(asks.pop()); start('play', list, n);
  }
  Object.assign(Game.acts, { 'boti-next': next, 'boti-skip': () => { // ni saltándoselo se libra de la cuenta, pero solo una vez y solo en la portada
    const ask = run && run.page === 'play' && run.list.slice(run.i + 1).find((s) => s.acc && fits(s)); if (!ask) return hide(); run.list = [ask]; run.i = -1; next(); } });
  document.addEventListener('click', (e) => { if (run && run.page === 'play' && !run.list[run.i].acc && e.target.closest('.bt-new')) next(); });
  setInterval(check, 400);
  window.Guide = { face, NEWS, TOURS, check, hide, busy: () => !!run, get run() { return run; } };
})();
