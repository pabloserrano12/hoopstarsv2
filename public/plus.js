/* Hoop Pass Plus: todavía cerrado. Enseña la tarjeta dorada con su candado y recoge ideas sobre cómo conseguirlo. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, TAU = Math.PI * 2, SAVED = 'hoopstars.plusIdea';
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WAYS = { play: 'Jugando mucho', online: 'Ganando partidos online', coins: 'Con monedas del juego', code: 'Con un código secreto', friends: 'Invitando a amigos', gems: 'Con gemas' };
  const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  let shake = -9, sending = false, asked = false;

  const gold = (x, x0, y0, x1, y1) => { const g = x.createLinearGradient(x0, y0, x1, y1); [[0, '#8a5a12'], [0.22, '#f6cf63'], [0.42, '#fff6cf'], [0.58, '#eab63e'], [0.8, '#a86f17'], [1, '#ffe08a']].forEach((s) => g.addColorStop(s[0], s[1])); return g; };
  function link(x, a, b, r, flat) { x.save(); x.translate(a, b); x.rotate(r); for (const [w, c] of [[6.5, '#3b2606'], [4, '#d9a637'], [1.3, '#fff0b8']]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); if (flat) { x.moveTo(-8, 0); x.lineTo(8, 0); } else x.ellipse(0, 0, 10, 6.4, 0, 0, TAU); x.stroke(); } x.restore(); }
  function chain(x, p, q, sag) {
    const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 13), at = (s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s + Math.sin(s * Math.PI) * sag];
    x.lineCap = 'round'; for (const odd of [0, 1]) for (let i = odd; i <= n; i += 2) { const a = at(i / n), b = at(Math.min(1, i / n + 0.02)), c = at(Math.max(0, i / n - 0.02)); link(x, a[0], a[1], Math.atan2(b[1] - c[1], b[0] - c[0]), odd); }
  }
  // La escena se dibuja alrededor de (0,0) y cabe en 380 × 230.
  function scene(x, w, h, t, free) { // `free`: sin cadenas ni candado (para el anuncio)
    const k = Math.min(w / 380, h / 230), W = w / k, H = h / k, since = t - shake, jolt = since >= 0 && since < 0.7 ? Math.sin(since * 44) * (0.7 - since) * 11 : 0;
    x.save(); x.scale(k, k); x.translate(W / 2, H / 2); x.lineJoin = 'round';
    let g = x.createRadialGradient(0, 0, 20, 0, 0, Math.max(W, H) * 0.62); g.addColorStop(0, '#6b4310'); g.addColorStop(0.45, '#2a1a10'); g.addColorStop(1, '#0d0910'); x.fillStyle = g; x.fillRect(-W / 2, -H / 2, W, H);
    for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + t * 0.09; x.fillStyle = i % 2 ? 'rgba(255,205,90,.09)' : 'rgba(255,205,90,.16)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a - 0.1) * W, Math.sin(a - 0.1) * W); x.lineTo(Math.cos(a + 0.1) * W, Math.sin(a + 0.1) * W); x.fill(); }
    for (let i = 0; i < 26; i++) { const s = (i * 0.618) % 1, q = (t * (0.035 + (i % 4) * 0.012) + i * 0.137) % 1; x.globalAlpha = Math.sin(q * Math.PI) * (0.5 + 0.5 * Math.sin(t * 3 + i)); x.fillStyle = '#ffe49a'; const r = 1 + i % 3 * 0.7, a = (s - 0.5) * W + Math.sin(t + i) * 7, b = H / 2 - q * H; x.beginPath(); x.moveTo(a, b - r * 2.2); x.lineTo(a + r * 0.6, b); x.lineTo(a, b + r * 2.2); x.lineTo(a - r * 0.6, b); x.fill(); } x.globalAlpha = 1;
    // La tarjeta
    x.save(); x.translate(0, Math.sin(t * 1.3) * 3 - 6); x.rotate(-0.055 + Math.sin(t * 0.9) * 0.018);
    x.shadowColor = 'rgba(255,190,60,.6)'; x.shadowBlur = 26 * k; x.fillStyle = gold(x, -140, -86, 140, 86); x.beginPath(); x.roundRect(-140, -84, 280, 168, 17); x.fill(); x.shadowBlur = 0; x.shadowColor = 'transparent';
    g = x.createLinearGradient(0, -76, 0, 76); g.addColorStop(0, '#2c2030'); g.addColorStop(1, '#0c0810'); x.fillStyle = g; x.beginPath(); x.roundRect(-132, -76, 264, 152, 11); x.fill();
    x.save(); x.beginPath(); x.roundRect(-132, -76, 264, 152, 11); x.clip();
    x.strokeStyle = 'rgba(246,207,99,.2)'; x.lineWidth = 3; x.beginPath(); x.arc(84, 2, 88, 0, TAU); x.moveTo(-4, 2); x.lineTo(172, 2); x.moveTo(84, -86); x.lineTo(84, 90); x.stroke(); x.beginPath(); x.arc(6, 2, 62, -1.1, 1.1); x.stroke(); x.beginPath(); x.arc(162, 2, 62, Math.PI - 1.1, Math.PI + 1.1); x.stroke();
    x.textAlign = 'center'; x.fillStyle = '#f6cf63'; x.font = 'italic 800 23px ' + FONT; x.fillText('HOOP PASS', 0, -42); x.font = 'italic 800 92px ' + FONT; x.lineWidth = 7; x.strokeStyle = '#1a0f05'; x.strokeText('PLUS', -3, 31); x.fillStyle = gold(x, -90, -36, 90, 34); x.fillText('PLUS', -3, 31);
    const m = ((t * 0.28) % 1.7) * 420 - 230; g = x.createLinearGradient(m, 0, m + 80, 26); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,250,225,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-140, -84, 280, 168); x.restore();
    x.restore();
    if (free) { x.restore(); return; }
    // Las cadenas y el candado
    chain(x, [-W / 2 - 8, 22 - W * 0.02], [jolt, 62], 9); chain(x, [W / 2 + 8, 18 - W * 0.02], [jolt, 62], 9);
    x.save(); x.translate(jolt, 56); x.rotate(jolt * 0.018 + Math.sin(t * 1.6) * 0.02); x.lineCap = 'butt';
    for (const [l, c] of [[13, '#3b2606'], [8.5, '#c8cfdb'], [2.6, '#fff']]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(-15, 8); x.lineTo(-15, -8); x.arc(0, -8, 15, Math.PI, TAU); x.lineTo(15, 8); x.stroke(); }
    x.fillStyle = '#3b2606'; x.beginPath(); x.roundRect(-29, -1, 58, 48, 11); x.fill(); x.fillStyle = gold(x, -26, 0, 26, 46); x.beginPath(); x.roundRect(-26, 2, 52, 42, 8); x.fill();
    x.fillStyle = '#2a1806'; x.beginPath(); x.arc(0, 18, 6.4, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-3, 20); x.lineTo(3, 20); x.lineTo(5, 34); x.lineTo(-5, 34); x.fill(); x.restore();
    x.restore();
  }
  function paint(cv, t) {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const k = Math.min(2, window.devicePixelRatio || 1), W = Math.round(w * k), H = Math.round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); scene(x, w, h, calm ? 1.35 : t);
  }

  const saved = () => { try { const v = JSON.parse(localStorage.getItem(SAVED)); return v && Array.isArray(v.ways) ? v : null; } catch (e) { return null; } };
  const html = () => '<button type="button" class="px-card" data-act="plus"><canvas aria-hidden="true"></canvas><span><small>MUY PRONTO</small><b>Hoop Pass Plus</b><em>El pase dorado, con recompensas que no salen en ningún otro sitio.</em><i>🔒 Intentar abrirlo</i></span></button>';

  function open(el) {
    const pick = el && el.dataset && el.dataset.pick, old = saved(), now = performance.now() / 1000; shake = now + 0.25; R.sfx('ui');
    if (!asked) { asked = true; Game.send({ t: 'plus' }); }
    Game.showPanel('<div class="panel px-box" role="dialog" aria-modal="true" aria-labelledby="pxTitle"><button type="button" class="px-x" data-act="close-modal" aria-label="Cerrar">✕</button><canvas class="px-art" aria-hidden="true"></canvas><div class="px-body"><h2 id="pxTitle">Todavía está cerrado</h2>' +
      '<p>Aún no hemos decidido cómo se consigue, y <b>puedes ayudar a que abra antes</b>. ¿Qué habría que hacer para ganarse sus recompensas?</p><form id="pxForm"><div class="px-ways" role="group" aria-label="Formas de conseguirlo">' +
      Object.entries(WAYS).map(([k, n]) => '<button type="button" data-act="plus-way" data-way="' + k + '" aria-pressed="' + !!((old && old.ways.includes(k)) || k === pick) + '">' + n + '</button>').join('') + '</div>' +
      '<label for="pxText">Tu comentario</label><textarea id="pxText" maxlength="300" rows="3" placeholder="Por ejemplo: que se abra al ganar 50 partidos">' + esc(old ? old.text : '') + '</textarea>' +
      '<p class="px-note">Lo lee el creador del juego junto a tu apodo. No pongas datos personales.</p><button type="submit" class="btn px-send">' + (old ? 'Cambiar mi idea' : 'Enviar mi idea') + '</button></form></div></div>');
    const cv = $('.px-art'), step = () => { if (!cv.isConnected) return; paint(cv, performance.now() / 1000); if (!calm) requestAnimationFrame(step); }; step();
    if (calm && document.fonts) document.fonts.ready.then(step);
  }
  async function submit() {
    const ways = [...document.querySelectorAll('.px-ways [aria-pressed="true"]')].map((b) => b.dataset.way), text = $('#pxText').value.trim(), btn = $('.px-send');
    if (sending) return; if (!ways.length && text.length < 3) { toast('Marca una opción o escribe tu idea.'); return; }
    sending = true; btn.disabled = true;
    try {
      await api('account/plus-idea', { ways, text, name: app.name });
      try { localStorage.setItem(SAVED, JSON.stringify({ ways, text })); } catch (e) { /* sin memoria en el navegador */ }
      R.sfx('win'); const body = $('.px-body'); if (body) body.innerHTML = '<h2>¡Idea recibida!</h2><p>Gracias por ayudar. Cuando el Hoop Pass Plus esté listo, lo verás aquí mismo.</p><button type="button" class="btn px-send" data-act="close-modal">Seguir jugando</button>';
    } catch (e) { toast(e.message); btn.disabled = false; }
    sending = false;
  }
  document.addEventListener('submit', (e) => { if (e.target.id === 'pxForm') { e.preventDefault(); submit(); } });
  Object.assign(Game.acts, { plus: open, 'plus-way': (el) => { el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true'); R.sfx('ui'); } });

  // Pestaña «Ideas» del panel de estadísticas.
  function report(d, tools) {
    const i = d.ideas || { total: 0, votes: {}, list: [] }, tries = d.total.plus || 0, votes = Object.entries(i.votes).filter(([k]) => WAYS[k]).sort((a, b) => b[1] - a[1]);
    const mail = (i.mail || []).length ? '<h3>Mensajes de contacto</h3><ul class="px-ideas">' + i.mail.map((v) => '<li><div><b translate="no">' + esc(v.n) + '</b><small>' + tools.when(v.at) + '</small></div><p>' + esc(v.t) + '</p></li>').join('') + '</ul>' : '';
    return mail + '<div class="sv-nums">' + tools.num(i.total, i.total === 1 ? 'persona ha dado su idea' : 'personas han dado su idea') + tools.num(tries, 'veces han intentado abrirlo') + '</div><h3>Cómo quieren conseguir el Hoop Pass Plus</h3>' + tools.list(votes, (k) => WAYS[k] || k) +
      '<h3>Comentarios</h3><ul class="px-ideas">' + (i.list.map((v) => '<li><div><b>' + tools.who(v) + '</b><small>' + tools.when(v.at) + '</small></div>' + (v.t ? '<p>' + esc(v.t) + '</p>' : '') + (v.w.some((w) => WAYS[w]) ? '<span>' + v.w.filter((w) => WAYS[w]).map((w) => '<mark>' + WAYS[w] + '</mark>').join('') + '</span>' : '') + '</li>').join('') || '<li>Todavía no hay ninguno. Aparecerán aquí en cuanto alguien envíe su idea.</li>') + '</ul>';
  }
  window.Plus = { html, paint, report, open, scene, gold };
  if (Game.pass) Game.pass.render();
})();
