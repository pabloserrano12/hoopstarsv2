/* Clanes: tu clan, su escudo, la guerra de la semana y la lista para unirse. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, TAU = Math.PI * 2;
  const COLORS = ['#e8483a', '#ff8a1f', '#ffd34d', '#2fb86a', '#1fb6c9', '#1b6fe0', '#6a3fd0', '#e0469a', '#14203f', '#ffffff'], INKS = ['Rojo', 'Naranja', 'Amarillo', 'Verde', 'Turquesa', 'Azul', 'Morado', 'Rosa', 'Negro', 'Blanco'], SHAPES = ['Clásico', 'Redondo', 'Rombo', 'Banderín'], MARKS = ['Estrella', 'Rayo', 'Corona', 'Llama', 'Balón', 'Corazón', 'Garra', 'Montaña', 'Alas', 'Diamante'];
  let data = null, state = 'idle', edit = null;
  // ------------------------------------------------ escudo
  const poly = (x, l) => { x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); };
  function shape(x, s, r) { x.beginPath(); if (s === 1) x.arc(0, 0, r * 0.94, 0, TAU); else if (s === 2) { x.moveTo(0, -r); x.lineTo(r * 0.92, 0); x.lineTo(0, r); x.lineTo(-r * 0.92, 0); } else if (s === 3) { x.moveTo(-r * 0.8, -r * 0.9); x.lineTo(r * 0.8, -r * 0.9); x.lineTo(r * 0.8, r * 0.95); x.lineTo(0, r * 0.55); x.lineTo(-r * 0.8, r * 0.95); } else { x.moveTo(0, -r); x.quadraticCurveTo(r * 0.5, -r * 0.72, r * 0.86, -r * 0.72); x.quadraticCurveTo(r * 0.95, r * 0.4, 0, r); x.quadraticCurveTo(-r * 0.95, r * 0.4, -r * 0.86, -r * 0.72); x.quadraticCurveTo(-r * 0.5, -r * 0.72, 0, -r); } x.closePath(); }
  const MARK = [
    (x) => { const l = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 1; l.push([Math.cos(a) * r, Math.sin(a) * r + 0.06]); } poly(x, l); x.fill(); },
    (x) => { poly(x, [[0.25, -1], [-0.6, 0.15], [-0.08, 0.15], [-0.25, 1], [0.6, -0.2], [0.08, -0.2]]); x.fill(); },
    (x) => { poly(x, [[-0.9, 0.6], [-0.95, -0.5], [-0.45, 0], [0, -0.8], [0.45, 0], [0.95, -0.5], [0.9, 0.6]]); x.fill(); x.fillRect(-0.9, 0.7, 1.8, 0.2); },
    (x) => { x.beginPath(); x.moveTo(0.05, -1); x.bezierCurveTo(0.2, -0.4, 0.8, -0.2, 0.7, 0.4); x.bezierCurveTo(0.6, 1.1, -0.6, 1.1, -0.7, 0.4); x.bezierCurveTo(-0.75, 0, -0.45, -0.2, -0.35, -0.5); x.bezierCurveTo(-0.2, -0.3, -0.2, -0.2, -0.12, -0.1); x.bezierCurveTo(0, -0.4, 0, -0.7, 0.05, -1); x.fill(); },
    (x, c) => { x.beginPath(); x.arc(0, 0, 0.85, 0, TAU); x.fill(); x.strokeStyle = c; x.lineWidth = 0.13; x.beginPath(); x.moveTo(-0.85, 0); x.lineTo(0.85, 0); x.moveTo(0, -0.85); x.lineTo(0, 0.85); x.stroke(); for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 1.05, 0, 0.72, s > 0 ? 2.2 : -0.94, s > 0 ? 4.08 : 0.94); x.stroke(); } },
    (x) => { x.beginPath(); x.moveTo(0, 0.85); x.bezierCurveTo(-1.4, -0.1, -0.75, -1.15, 0, -0.42); x.bezierCurveTo(0.75, -1.15, 1.4, -0.1, 0, 0.85); x.fill(); },
    (x) => { x.beginPath(); x.ellipse(0, 0.38, 0.5, 0.42, 0, 0, TAU); x.fill(); for (const [a, b, r] of [[-0.68, -0.08, 0.2], [-0.27, -0.52, 0.22], [0.27, -0.52, 0.22], [0.68, -0.08, 0.2]]) { x.beginPath(); x.ellipse(a, b, r, r * 1.35, a * 0.4, 0, TAU); x.fill(); } },
    (x, c) => { poly(x, [[-1, 0.7], [-0.3, -0.75], [0.12, 0.05], [0.4, -0.35], [1, 0.7]]); x.fill(); x.fillStyle = c; poly(x, [[-0.3, -0.45], [-0.5, -0.02], [-0.3, -0.14], [-0.1, 0.02]]); x.fill(); },
    (x) => { for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 0.1, 0.55); x.quadraticCurveTo(s * 0.25, -0.55, s * 1.05, -0.7); x.quadraticCurveTo(s * 1.02, -0.25, s * 0.78, -0.12); x.quadraticCurveTo(s * 0.8, 0.12, s * 0.55, 0.2); x.quadraticCurveTo(s * 0.5, 0.45, s * 0.1, 0.55); x.fill(); } },
    (x, c) => { poly(x, [[-0.55, -0.6], [0.55, -0.6], [0.95, -0.12], [0, 0.9], [-0.95, -0.12]]); x.fill(); x.strokeStyle = c; x.lineWidth = 0.09; x.beginPath(); x.moveTo(-0.95, -0.12); x.lineTo(0.95, -0.12); x.moveTo(-0.32, -0.12); x.lineTo(0, 0.85); x.lineTo(0.32, -0.12); x.stroke(); },
  ];
  function crest(cv, c) {
    const x = cv.getContext('2d'), w = cv.width, r = w * 0.45, A = COLORS[c.a] || COLORS[0], B = COLORS[c.b] || COLORS[9]; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, cv.height); x.translate(w / 2, cv.height / 2);
    shape(x, c.s, r); x.fillStyle = '#0a1a40'; x.fill(); x.lineWidth = w * 0.045; x.lineJoin = 'round'; x.strokeStyle = '#0a1a40'; x.stroke(); shape(x, c.s, r * 0.95); x.fillStyle = B; x.fill(); x.save(); shape(x, c.s, r * 0.8); x.fillStyle = A; x.fill(); x.clip(); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(-r, -r, r, r * 2); x.restore();
    x.save(); x.scale(r * 0.46, r * 0.46); x.fillStyle = c.a === c.b ? '#0a1a40' : B; MARK[c.i](x, A); x.restore();
  }
  const badge = (c, n) => '<canvas class="cl-crest" width="' + n * 2 + '" height="' + n * 2 + '" style="width:' + n + 'px;height:' + n + 'px" data-crest="' + [c.s, c.i, c.a, c.b].join() + '" aria-hidden="true"></canvas>';
  const paint = (root) => { for (const cv of root.querySelectorAll('[data-crest]')) { const [s, i, a, b] = cv.dataset.crest.split(',').map(Number); crest(cv, { s, i, a, b }); } if (window.Icons) Icons.sweep(root); };
  const people = (n) => (n === 1 ? '1 persona' : n + ' personas'), days = (n) => (n <= 1 ? 'Acaba hoy' : 'Quedan ' + n + ' días');
  // ------------------------------------------------ guerra
  function war(d) {
    const w = d.war; if (d.prize) { const p = d.prize; return '<article class="cl-war won"><h3>' + (p.res === 'win' ? '¡Habéis ganado la guerra!' : p.res === 'draw' ? 'La guerra acabó en empate' : 'Esta vez ganó el otro clan') + '</h3>' + sides(p.sides) + '<button class="btn primary" data-act="clan-prize">' + (p.res === 'lose' ? 'Recoger 150 monedas' : '🎁 Abrir el cofre') + '</button></article>'; }
    if (w.sides) return '<article class="cl-war"><h3>Guerra de clanes <small>' + days(d.days) + '</small></h3>' + sides(w.sides) + '<p>Cuentan los puntos de esta semana de las ' + w.best + ' mejores personas de cada clan. Quien gane se lleva un cofre épico para cada uno.</p></article>';
    if (w.have >= w.need) return '<article class="cl-war off"><h3>Guerra de clanes</h3><p>' + (d.mine ? d.mine.members.length < w.crew ? 'La guerra de esta semana ya ha empezado. Para la próxima tenéis que ser al menos ' + w.crew + '.' : 'La guerra de esta semana ya ha empezado. La vuestra empieza el lunes.' : 'Hay una en marcha. Únete a un clan para entrar en la próxima.') + '</p></article>';
    return '<article class="cl-war off"><h3>Guerra de clanes</h3><div class="cl-dots" aria-hidden="true">' + Array.from({ length: w.need }, (_, i) => '<i class="' + (i < w.have ? 'on' : '') + '"></i>').join('') + '</div><p>Empieza cuando haya ' + w.need + ' clanes con al menos ' + w.crew + ' personas. Ahora hay ' + w.have + '.</p></article>';
  }
  function sides(l) { const top = Math.max(1, ...l.map((s) => s.p)); return '<div class="cl-sides">' + l.map((s) => '<div class="' + (s.me ? 'me' : '') + '">' + badge(s.c, 76) + '<b translate="no">' + esc(s.n) + '</b><span class="cl-bar"><i style="width:' + Math.round(s.p / top * 100) + '%"></i></span><strong>' + s.p + '</strong></div>').join('<em>VS</em>') + '</div>'; }
  // ------------------------------------------------ página
  const list = (d) => (!d.list.length ? '<p class="fr-none">Aún no hay clanes. ¡Crea el primero!</p>' : d.list.map((c, i) => '<div class="cl-row' + (d.mine && d.mine.id === c.id ? ' me' : '') + '"><span>' + (i + 1) + '</span>' + badge(c.c, 46) + '<div><b translate="no">' + esc(c.n) + '</b><small>' + people(c.m) + ' · ' + c.p + ' puntos</small></div>' + (d.mine ? '' : c.m >= d.max ? '<em>Lleno</em>' : c.open ? '<button class="btn small primary" data-act="clan-join" data-id="' + c.id + '">Unirme</button>' : '<em>Con código</em>') + '</div>').join(''));
  function render() {
    const box = $('#clanBody'); if (!box) return; const head = '<h1 class="page-heading">Clanes</h1>';
    if (!data) { box.innerHTML = head + '<p class="fr-none">' + (state === 'bad' ? 'No se han podido cargar los clanes.' : 'Cargando…') + '</p>' + (state === 'bad' ? '<button class="btn" data-act="clan-reload">Reintentar</button>' : ''); return; }
    const d = data, m = d.mine;
    box.innerHTML = head + (m ? '<div class="cl-top"><article class="cl-card">' + badge(m.c, 120) + '<div><h2 translate="no">' + esc(m.n) + '</h2><p><b>' + m.p + '</b> puntos esta semana · Puesto ' + m.pos + '</p><p>Código: <b class="cl-code">' + m.key + '</b></p><div class="fr-row"><button class="btn primary cl-link" data-act="clan-link">🔗 Invitar con un enlace</button></div><div class="fr-row"><button class="btn small" data-act="clan-copy">Copiar código</button>' + (m.boss ? '<button class="btn small" data-act="clan-edit">Cambiar</button>' : '') + '<button class="btn small ghost" data-act="clan-leave">Salir</button></div></div></article>' + war(d) + '</div><div class="cl-cols"><section class="card"><h3>En tu clan <small>(' + m.members.length + '/' + d.max + ')</small></h3>' + m.members.map((q, i) => '<div class="cl-row' + (q.me ? ' me' : '') + '"><span>' + (i + 1) + '</span><div><b translate="no">' + esc(q.n) + '</b><small>' + (q.boss ? 'Manda en el clan · ' : '') + q.p + ' puntos</small></div>' + (m.boss && !q.me ? '<button class="fr-del" data-act="clan-kick" data-user="' + esc(q.u) + '" aria-label="Sacar a ' + esc(q.n) + '">✕</button>' : '') + '</div>').join('') + '<p class="hint">Cada partido suma 1 punto y ganar online, 2 más.</p></section><section class="card"><h3>Los mejores clanes</h3>' + list(d) + '</section></div>'
      : '<div class="cl-top"><article class="cl-card new"><div><h2>Juega en equipo</h2><p>Cada partido que juegas suma puntos para tu clan. Los clanes se enfrentan cada semana.</p>' + (app.account ? '<button class="btn primary" data-act="clan-new">Crear mi clan</button><form id="clForm" class="fr-row"><input id="clKey" maxlength="6" placeholder="Código de un clan" autocomplete="off" autocapitalize="characters" aria-label="Código de un clan"><button class="btn">Unirme</button></form>' : '<button class="btn primary" data-act="account-login">Entrar con mi cuenta</button><p class="hint">Para los clanes hace falta una cuenta.</p>') + '</div></article>' + war(d) + '</div><section class="card"><h3>Clanes</h3>' + list(d) + '</section>');
    paint(box);
  }
  let asking = 0;
  async function load() { const n = ++asking; state = 'loading'; try { const d = await api('account/clans', {}); if (n !== asking) return; data = d; state = 'ok'; } catch (e) { if (n !== asking) return; state = 'bad'; } if (app.menuPage === 'clans' && !(document.activeElement && document.activeElement.id === 'clKey' && document.activeElement.value)) render(); }
  async function call(route, body, el) { if (el) { if (el.disabled) return null; el.disabled = true; } try { const d = await api('account/' + route, body || {}); asking++; return d; } catch (e) { toast(e.message); if (el) el.disabled = false; return null; } }
  const act = async (route, body, el, then) => { const d = await call(route, body, el); if (!d) return; data = d; state = 'ok'; render(); if (then) then(); };
  // ------------------------------------------------ crear y cambiar
  function form(m) {
    const any = (n) => Math.floor(Math.random() * n); edit = m ? { is: true, c: Object.assign({}, m.c), open: m.open, name: m.n } : { is: false, c: { s: any(4), i: any(10), a: any(8), b: 9 }, open: true, name: '' };
    const row = (k, name, l, dots) => '<div class="cl-pick"><span>' + name + '</span><div>' + l.map((t, i) => '<button type="button" data-cl="' + k + '" data-v="' + i + '" aria-label="' + t + '"' + (dots ? ' class="dot" style="background:' + COLORS[i] + '"' : '') + '>' + (dots ? '' : '<canvas width="72" height="72" aria-hidden="true"></canvas>') + '</button>').join('') + '</div></div>';
    Game.showPanel('<div class="panel cl-form"><h2>' + (m ? 'Cambiar el clan' : 'Tu clan') + '</h2><div class="cl-head"><canvas id="clBig" width="240" height="240" aria-hidden="true"></canvas><div><label>Nombre<input id="clName" maxlength="18" value="' + esc(edit.name) + '" autocomplete="off"></label><label class="cl-open"><input type="checkbox" id="clOpen"' + (edit.open ? ' checked' : '') + '> Puede entrar cualquiera</label></div></div>' + row('s', 'Forma', SHAPES) + row('i', 'Dibujo', MARKS) + row('a', 'Color', INKS, 1) + row('b', 'Segundo color', INKS, 1) + '<button class="btn primary" data-act="clan-save">' + (m ? 'Guardar' : 'Crear clan') + '</button><button class="btn ghost" data-act="close-modal">Cancelar</button></div>');
    const box = $('#modal .cl-form'); box.addEventListener('click', (e) => { const b = e.target.closest('[data-cl]'); if (!b) return; edit.c[b.dataset.cl] = +b.dataset.v; R.sfx('ui'); show(box); }); show(box);
  }
  function show(box) { crest($('#clBig'), edit.c); for (const b of box.querySelectorAll('[data-cl]')) { const v = +b.dataset.v, k = b.dataset.cl; b.classList.toggle('on', edit.c[k] === v); b.setAttribute('aria-pressed', edit.c[k] === v); if (b.firstChild) crest(b.firstChild, Object.assign({}, edit.c, { [k]: v })); } }
  const sure = (el, text) => { if (el.dataset.sure) return true; el.dataset.sure = 1; el.textContent = text; return false; };
  Object.assign(Game.acts, {
    'clan-reload': load, 'clan-new': () => form(null), 'clan-edit': () => form(data.mine),
    'clan-save': (el) => act(edit.is ? 'clan-edit' : 'clan-create', { name: $('#clName').value, crest: edit.c, open: $('#clOpen').checked }, el, () => { Game.hidePanel(); R.sfx('win'); if (!edit.is) toast('¡Clan creado! Invita a tus amigos con un enlace.'); }),
    'clan-join': (el) => act('clan-join', { id: el.dataset.id }, el, () => { R.sfx('win'); toast('¡Ya estás en el clan!'); }),
    'clan-leave': (el) => { if (sure(el, '¿Seguro?')) act('clan-leave', {}, el); }, 'clan-kick': (el) => { if (sure(el, '¿Sacar?')) act('clan-kick', { user: el.dataset.user }, el); },
    'clan-copy': async () => { try { await navigator.clipboard.writeText(data.mine.key); toast('Código copiado.'); } catch (e) { toast('Código: ' + data.mine.key); } },
    'clan-link': async () => { const m = data.mine, url = location.origin + '/?clan=' + m.key, text = I18n.t('Únete a mi clan «' + m.n + '» en HoopStars'); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: m.n, text, url }); await navigator.clipboard.writeText(url); toast('Enlace copiado. ¡Pégalo donde quieras!'); } catch (e) { if (e.name !== 'AbortError') toast('Enlace: ' + url); } },
    'clan-yes': (el) => act('clan-join', { key: invite }, el, () => { keep(''); Game.hidePanel(); Game.setMenuPage('clans'); R.sfx('win'); toast('¡Ya estás en el clan!'); }), 'clan-no': () => { keep(''); Game.hidePanel(); },
    'clan-prize': async (el) => { const p = await call('clan-prize', {}, el); if (!p) return; data.prize = null; const c = { shop: app.shop, pass: app.pass, progress: app.progress }, got = p.box ? Shop.openBox(c, p.box) : (app.shop.coins += p.coins, { coins: p.coins }); Game.saveProfile(); Game.renderMenu(); render(); Chest.open({ skin: p.box > 1 ? 'epic' : 'small', title: 'Guerra de clanes', item: got.item, coins: got.coins, wear: got.item && (() => Game.shop.wear(got.item)) }); },
  });
  document.addEventListener('submit', (e) => { if (e.target.id !== 'clForm') return; e.preventDefault(); const v = $('#clKey').value.trim(); if (v) { document.activeElement.blur(); act('clan-join', { key: v }, null, () => { R.sfx('win'); toast('¡Ya estás en el clan!'); }); } });
  // ------------------------------------------------ invitación por enlace (?clan=CÓDIGO)
  // Se guarda mientras dure la pestaña: así sigue ahí después de crear la cuenta.
  let invite = ''; const KEEP = 'hoopstars.clan', keep = (v) => { invite = v; try { if (v) sessionStorage.setItem(KEEP, v); else sessionStorage.removeItem(KEEP); } catch (e) { /* sin guardar */ } };
  async function invited() {
    if (!invite) return; let c; try { c = await api('account/clan-peek', { key: invite }); } catch (e) { if (e.status) keep(''); toast(e.message); return; }
    if (!invite || app.screen !== 'menu') return; if (c.mine === 'same') { keep(''); Game.setMenuPage('clans'); toast('Ya estás en este clan.'); return; }
    const full = c.m >= c.max, no = (t) => '<button class="btn ghost" data-act="clan-no">' + t + '</button>';
    Game.showPanel('<div class="panel cl-inv">' + badge(c.c, 132) + '<p>Te invitan al clan</p><h2 translate="no">' + esc(c.n) + '</h2><p>' + people(c.m) + '</p>' + (full ? '<p>Ese clan está lleno.</p>' + no('Vale') : c.mine ? '<p>Ya estás en otro clan. Para entrar en este, sal primero del tuyo.</p>' + no('Vale')
      : app.account ? '<div class="end-actions"><button class="btn primary" data-act="clan-yes">Unirme</button>' + no('Ahora no') + '</div>' : '<p>Para los clanes hace falta una cuenta. Es gratis y no pide correo.</p><div class="end-actions"><button class="btn primary" data-act="account-register">Crear cuenta</button><button class="btn" data-act="account-login">Ya tengo una</button>' + no('Ahora no') + '</div>') + '</div>'); paint($('#modal'));
  }
  Game.onSign.push(invited);
  const q = new URLSearchParams(location.search), sent = (q.get('clan') || '').trim().toUpperCase().slice(0, 6);
  if (sent) { keep(sent); app.invited = true; history.replaceState(null, '', location.pathname + (q.has('claude') ? '?claude' : '')); } else try { invite = sessionStorage.getItem(KEEP) || ''; app.invited = app.invited || !!invite; } catch (e) { /* sin guardar */ }
  if (invite) { const id = setInterval(() => { if (app.restored) { clearInterval(id); invited(); } }, 100); }
  Game.pages.clans = { render() { render(); load(); }, song: 'menu' };
  window.Clans = { crest, badge, paint, load, COLORS };
})();
