/* Pantalla de la Liga de Copias. Usa el puente `Game` que ofrece client.js. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game;
  let data = null, state = 'idle', starting = false;
  const lookOf = () => Sim.normalizePlayer({ name: app.name, char: app.char, team: app.team, buildMode: app.buildMode, build: app.build, animations: app.animations, customization: app.customization });
  const body = (extra) => Object.assign({ look: lookOf(), style: app.progress.style }, extra);
  const infoOf = (c) => ({ name: c.name, char: c.char, team: c.team, customBuild: c.custom, build: c.build, animations: c.animations || Sim.normalizeAnimations(), customization: Sim.normalizeCustomization(c.look) });
  const ago = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : 'hace ' + Math.round(m / 1440) + (m < 2880 ? ' día' : ' días'); };

  // Escudo de división, dibujado para que se vea nítido a cualquier tamaño.
  function badge(div, size) {
    const d = League.DIVISIONS[div], stars = Array.from({ length: div + 1 }, (_, i) => { const n = div + 1, x = 32 + (i - (n - 1) / 2) * 8; return '<path transform="translate(' + x + ' 47) scale(.36)" d="M0-10 3-3 10-3 4.500 2 6.500 9 0 5-6.500 9-4.500 2-10-3-3-3z" fill="#fff"/>'; }).join('');
    return '<svg class="lg-badge" width="' + size + '" height="' + size + '" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3 57 11v21c0 15-11 24-25 29C18 56 7 47 7 32V11z" fill="#0a1f4d"/><path d="M32 7 53 14v18c0 13-9 20-21 25C20 52 11 45 11 32V14z" fill="' + d.color + '"/><path d="M32 7 53 14v18c0 3-.500 6-1.600 8.500L11 18v-4z" fill="#fff" opacity=".28"/><circle cx="32" cy="27" r="10.500" fill="#0a1f4d"/><path d="M21.500 27h21M32 16.500v21M25 19c4 4.500 4 11.500 0 16M39 19c-4 4.500-4 11.500 0 16" stroke="' + d.color + '" stroke-width="1.600" fill="none"/>' + stars + '</svg>';
  }
  Game.rankBadge = badge;
  // Subir o bajar de rango se ve a lo grande. Se cierra solo o al tocar.
  let moveT = 0;
  function rankMove(from, to) {
    const a = League.rankOf(from), b = League.rankOf(to); if (a.i === b.i) return false; const up = b.i > a.i, D = League.DIVISIONS[b.div], old = document.querySelector('.rk-move'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'rk-move ' + (up ? 'up' : 'down'); el.style.setProperty('--dv', D.color); el.setAttribute('role', 'status');
    el.innerHTML = '<div class="rk-rays"></div><div class="rk-crest"><span class="was">' + badge(a.div, 190) + '</span><span class="now">' + badge(b.div, 190) + '</span></div><p>' + (up ? '¡SUBES DE RANGO!' : 'Bajas de rango') + '</p><h2>' + b.name + '</h2>' + pips(b) + '<small>' + (up ? 'Antes estabas en ' + a.name : 'Gana el próximo y vuelves a ' + a.name) + '</small>';
    const close = () => { clearTimeout(moveT); el.classList.add('bye'); setTimeout(() => el.remove(), 260); }; el.addEventListener('click', close); document.body.appendChild(el); clearTimeout(moveT); moveT = setTimeout(close, up ? 3800 : 2600); R.sfx(up ? 'win' : 'lose'); return true;
  }
  const pips = (k) => '<div class="rk-pips" aria-hidden="true">' + [0, 1, 2].map((i) => '<i class="' + (i <= k.step ? 'on' : '') + '"></i>').join('') + '</div>';
  Game.rankMove = rankMove;
  const traits = (style) => '<ul class="lg-traits">' + League.describe(style).map((x) => '<li><i class="real-emoji">' + x[0] + '</i>' + x[1] + '</li>').join('') + '</ul>';

  async function load() {
    state = 'loading'; if (!data) render();
    try { data = await api('account/league', body()); state = 'ok'; if (window.Rank) Rank.set(data.me.r); } catch (e) { state = 'error'; data = null; }
    render();
  }
  function render() {
    const box = $('#leagueBody'); if (!box) return;
    const head = (inner) => inner;
    if (!data) {
      box.innerHTML = head('<div class="hub-panel lg-empty">' + (state === 'error' ? '<h3>La liga no responde</h3><p>Comprueba tu conexión y vuelve a intentarlo.</p><button class="btn primary" data-act="league-reload">Reintentar</button>' : '<div class="spinner"></div><p>Entrando en la liga…</p>') + '</div>');
      return;
    }
    const me = data.me, div = League.divisionOf(me.r), D = League.DIVISIONS[div], K = League.rankOf(me.r), next = K.next, from = Math.max(K.min, 800), pct = next ? Math.max(3, Math.min(100, (me.r - from) / (next.min - from) * 100)) : 100;
    const n = app.progress.style.n;
    const top = '<header class="lg-head" style="--dv:' + D.color + '">' + badge(div, 108) + '<div class="lg-title"><span>LIGA DE COPIAS · ' + data.daysLeft + (data.daysLeft === 1 ? ' DÍA' : ' DÍAS') + ' PARA EL PREMIO</span><h2>' + K.name + '</h2>' + pips(K) + '<div class="lg-bar"><i style="width:' + pct + '%"></i></div><small>' + (next ? 'Te faltan <b>' + (next.min - me.r) + '</b> puntos para subir a ' + next.name : 'Estás en lo más alto. Aguanta ahí.') + '</small></div>' +
      '<dl class="lg-nums"><div><dt>Puntos</dt><dd>' + me.r + '</dd></div><div><dt>Puesto</dt><dd>' + (me.pos ? me.pos + 'º' : '—') + '</dd></div><div><dt>Balance</dt><dd>' + me.w + '–' + me.l + '</dd></div></dl></header>' +
      (data.prize ? '<button class="btn primary lg-prize" data-act="league-prize">🎁 Premio de la semana: ' + data.prize.coins + ' monedas por acabar en ' + League.DIVISIONS[data.prize.div].name + '</button>' : '');
    const rivals = '<section class="lg-rivals"><div class="lg-sec"><h3>Elige rival</h3><button class="btn small ghost" data-act="league-reload">Cambiar rivales</button></div><div class="lg-cards">' + data.rivals.map((r, i) => {
      const dv = League.divisionOf(r.r), w = League.change(me.r, r.r, true, 0), l = League.change(me.r, r.r, false, 0);
      return '<article class="lg-card" style="--dv:' + League.DIVISIONS[dv].color + '"><span class="lg-diff">' + (r.r - me.r > 55 ? 'Difícil' : r.r - me.r < -55 ? 'Asequible' : 'Igualado') + '</span><canvas class="lg-cv" width="230" height="250" data-i="' + i + '"></canvas><h4>' + esc(r.name) + '</h4><p class="lg-rate">' + League.rankOf(r.r).name + ' · ' + r.r + (r.house ? ' · de la casa' : '') + '</p>' + (r.house || League.percent(r.style) === null ? '' : '<p class="lg-acc">🎯 Mete el <b>' + League.percent(r.style) + ' %</b> de sus tiros</p>') + traits(r.style) +
        '<button class="btn primary" data-act="league-play" data-id="' + esc(r.id) + '">RETAR</button><p class="lg-stake"><b class="up">+' + w + '</b> si ganas · <b class="down">' + l + '</b> si pierdes</p></article>';
    }).join('') + '</div></section>';
    const mine = '<section class="hub-panel lg-mine"><canvas class="lg-me" width="200" height="230"></canvas><div><h3>Tu copia</h3><p>' + (n ? 'Ha aprendido de ' + n + (n === 1 ? ' partido tuyo' : ' partidos tuyos') + '. Juega así:' : 'Todavía no te conoce. Juega un partido 1 contra 1 y empezará a imitarte.') + '</p>' + (n ? (League.percent(app.progress.style) === null ? '' : '<p class="lg-acc">🎯 Mete lo mismo que tú: el <b>' + League.percent(app.progress.style) + ' %</b> de los tiros</p>') + traits(app.progress.style) : '') +
      '<p class="acc-note">Los demás pueden retarla aunque no estés. Ha ganado ' + me.dw + ' y ha perdido ' + me.dl + '.</p></div></section>';
    const log = '<section class="hub-panel"><h3>Mientras no estabas</h3>' + (data.log.length ? '<ul class="lg-log">' + data.log.map((x) => '<li class="' + (x.win ? 'ok' : 'no') + '"><div><b>' + (x.win ? 'Tu copia ganó a ' : 'Tu copia cayó contra ') + esc(x.n) + '</b><small>' + x.sc[0] + '–' + x.sc[1] + ' · ' + ago(x.at) + ' · ' + (x.d > 0 ? '+' : '') + x.d + '</small></div><button class="btn small" data-act="league-play" data-id="' + esc(x.id) + '">' + (x.win ? 'Retar' : 'Revancha') + '</button></li>').join('') + '</ul>' : '<p class="acc-note">Nadie ha retado a tu copia todavía. Invita a un amigo y verás.</p>') + '</section>';
    const table = '<section class="hub-panel"><h3>Clasificación</h3><ol class="lg-table">' + data.table.map((r) => '<li class="' + (r.id === me.id ? 'me' : '') + (r.house ? ' house' : '') + '"><i>' + r.pos + '</i>' + badge(League.divisionOf(r.r), 24) + '<b>' + esc(r.name) + '</b>' + (r.house ? '<small>de la casa</small>' : '') + '<span>' + r.r + '</span></li>').join('') + (me.pos > 25 ? '<li class="me"><i>' + me.pos + '</i>' + badge(div, 24) + '<b>' + esc(me.name) + '</b><span>' + me.r + '</span></li>' : '') + '</ol></section>';
    const prizes = '<section class="hub-panel lg-prizes"><h3>Premios de cada lunes</h3><ul>' + League.DIVISIONS.map((x, i) => '<li class="' + (i === div ? 'on' : '') + '">' + badge(i, 38) + '<b>' + x.name + '</b><span>🪙 ' + x.coins + '</span></li>').join('') + '</ul><p class="acc-note">Juega al menos 3 partidos de liga en la semana para cobrar. Dentro de cada división hay tres rangos: III, II y I. Ganando subes y perdiendo bajas.</p></section>';
    box.innerHTML = head(top + rivals + '<div class="lg-grid">' + mine + log + table + prizes + '</div>');
  }
  function draw(t) {
    if (!data) return;
    document.querySelectorAll('.lg-cv').forEach((cv, i) => { const r = data.rivals[+cv.dataset.i]; if (r) { const p = infoOf(r); R.drawPreview(cv, p.char, p.team, t + i, p.animations, p.customization, { angle: 0.5 + Math.sin(t * 0.7 + i * 2) * 0.4 }); } });
    const cv = document.querySelector('.lg-me'); if (cv) { const p = Game.myInfo(); R.drawPreview(cv, p.char, p.team, t, p.animations, p.customization, { angle: 0.5 + Math.sin(t * 0.6) * 0.5 }); }
  }
  async function play(id) {
    if (starting) return; starting = true;
    try {
      const s = await api('account/league-start', body({ to: id }));
      if (s.lost) toast('Dejaste un partido a medias: ' + s.lost + ' puntos.');
      const ai = League.aiOf(s.rival.style, s.rival.r, !s.rival.house), rival = infoOf(s.rival);
      if (rival.team === app.team) rival.team = (rival.team + 1) % Sim.TEAMS.length;
      rival.tagline = s.rival.house ? 'Copia de la casa' : 'Copia de ' + rival.name;
      Game.startLocal({ kind: 'league', sport: 'basketball', size: 1, diff: 3, style: ai.style, boost: ai.boost, venue: 'random', opp: rival, label: 'Liga de Copias', leaveNote: 'Si te vas ahora, cuenta como derrota en la liga.', onEnd: (o) => finish(o, s) });
    } catch (e) { toast(e.message); }
    starting = false;
  }
  function finish(o, s) {
    o.extra = '<div class="lg-result" id="lgResult"><div class="spinner small"></div>Apuntando el resultado…</div>';
    o.actions = '<button class="btn primary" data-act="league-open">Volver a la liga →</button>';
    const send = async (left) => {
      try {
        const r = await api('account/league-end', { look: lookOf(), style: app.progress.style, ticket: s.ticket, sc: o.sc }), box = $('#lgResult'), div = League.divisionOf(r.r);
        if (window.Rank) Rank.set(r.r); if (r.card) Cards.won(r.card);
        const now = League.rankOf(r.r), was = League.rankOf(r.r - r.delta); rankMove(r.r - r.delta, r.r);
        if (box) box.innerHTML = badge(div, 64) + '<div><b class="' + (r.delta >= 0 ? 'up' : 'down') + '">' + (r.delta >= 0 ? '+' : '') + r.delta + ' puntos</b><small>' + (now.i > was.i ? '¡Asciendes a ' + now.name + '!' : now.i < was.i ? 'Bajas a ' + now.name : now.name + ' · ' + r.r) + '</small></div>';
      } catch (e) {
        if (!e.status && left) { setTimeout(() => send(left - 1), 2500); return; }
        const box = $('#lgResult'); if (box) box.textContent = 'No se pudo apuntar: ' + e.message;
      }
    };
    send(4);
  }
  Object.assign(Game.acts, {
    'league-reload': load, 'league-play': (el) => play(el.dataset.id),
    'league-open': () => { Game.exitToMenu(); Game.setMenuPage('league'); },
    'league-prize': async () => { try { const p = await api('account/league-prize', body()); app.shop.coins += p.coins; Game.saveProfile(); R.sfx('win'); toast('🎁 +' + p.coins + ' monedas'); load(); } catch (e) { toast(e.message); } },
  });
  Game.pages.league = { render: load, draw };
  Game.badge = badge; Game.dare = play;
})();
