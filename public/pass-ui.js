/* Pantalla del Hoop Pass: el camino de la temporada, el probador de premios, la recompensa diaria y las misiones. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game, today = () => Pass.dayKey(new Date());
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Cada mundo: color de cabecera, color vivo y color del camino.
  const LOOK = { winter: ['#1b2c70', '#ffd34d', '#ffffff'], neon: ['#3a1160', '#ff3dce', '#25f4ff'], jungle: ['#14532f', '#ffc83d', '#e3c283'], ocean: ['#07477e', '#7ff0e0', '#d9fbff'], space: ['#1d2460', '#ffb45a', '#aebcff'], haunted: ['#371a5c', '#ff9f3d', '#cdb8ee'] };
  const STEP = 124, LEFT = 96, HIGH = 118, LOW = 262, TALL = 392, WIDE = LEFT + Pass.LEVELS * STEP + 210;
  const X = (n) => LEFT + n * STEP, Y = (n) => (n % 2 ? HIGH : LOW);
  // Punto del camino a `s` (0-1) entre el nivel n y el siguiente.
  const on = (n, s) => [X(n) + STEP * (1.5 * s * (1 - s) + s * s * s), Y(n) + (Y(n + 1) - Y(n)) * (3 * s * s - 2 * s * s * s)];
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const when = (d) => +d.slice(8) + ' de ' + MONTHS[+d.slice(5, 7) - 1], plural = (n, s) => n + ' ' + s + (n === 1 ? '' : 's');
  const text = (r) => (r.box ? (r.box > 1 ? 'Cofre épico' : 'Cofre sorpresa') : r.boost ? 'XP doble: ' + r.boost + ' partidos' : r.coins ? r.coins + ' monedas' : r.xp ? '+' + r.xp + ' XP' : r.item.name);
  const reward = (s, n) => { const r = s.track[n - 1]; return typeof r === 'string' ? { item: Pass.BY_KEY[r] } : r; };
  const ico = (r) => '<canvas class="pass-ico" width="150" height="150" data-reward="' + (r.box ? 'box' + r.box : r.boost ? 'boost' : r.coins ? 'coins' : r.xp ? 'xp' : r.chest ? 'chest' : r.item.key) + '"></canvas>';
  // El personaje no va con la ropa: es con quién juegas.
  const wearing = (it) => (it.slot === 'characters' ? 'char-' + app.char === it.id : it.slot === 'haircolor' ? app.customization.hair === it.accent : app.customization[Shop.CATS[it.slot].slot] === it.id);
  const bar = (v, max) => '<div class="pass-bar"><i style="width:' + Math.min(100, v / max * 100) + '%"></i></div>';
  let pick = 0, shown = '', jump = true, last = 0, lastU = -1;

  function paintIcon(cv) {
    const key = cv.dataset.reward, it = Pass.BY_KEY[key];
    if (it && it.slot !== 'title') { cv.dataset.art = key; Game.shop.thumb(cv); } else Cosmetics.icon(cv, key === 'coins' ? { coins: 1 } : key === 'xp' ? { xp: 1 } : key === 'chest' || key === 'box1' ? { chest: 1 } : key === 'box2' ? { chest: 2 } : key === 'boost' ? { boost: 1 } : it);
  }
  function run() {
    const pass = app.pass;
    return { xp: pass.xp, claimed: pass.claimed, lvl: Pass.level(pass), pending: Pass.claimable(pass) };
  }

  function head(s, r, day) {
    const closed = !Pass.seasonOpen(day), left = Pass.daysLeft(day);
    const time = closed ? 'Terminó el ' + when(s.end) : left <= 7 ? '¡Últimos días! Queda' + (left === 1 ? ' solo hoy' : 'n ' + left + ' días') : 'Quedan ' + left + ' días';
    const max = r.lvl >= Pass.LEVELS, into = max ? Pass.LEVEL_XP : r.xp % Pass.LEVEL_XP;
    return '<header class="jr-head"><div><small>HOOP PASS · TEMPORADA ' + s.n + '</small><h2>' + s.name + '</h2><p>' + s.text + '</p></div><div class="jr-lvl">' +
      ('<b class="jr-num"><small>NIVEL</small>' + r.lvl + '</b><div><span>' + (max ? '¡Pase completado!' : into + ' / ' + Pass.LEVEL_XP + ' XP') + (app.pass.boost ? ' <em class="jr-x2">XP ×2 · ' + plural(app.pass.boost, 'partido') + '</em>' : '') + '</span>' + bar(into, Pass.LEVEL_XP) + '<p>' + time + '</p></div>') + '</div></header>';
  }
  function journey(s, r) {
    let d = 'M' + X(0) + ' ' + Y(0); for (let n = 0; n < Pass.LEVELS; n++) d += ' C' + (X(n) + STEP / 2) + ' ' + Y(n) + ' ' + (X(n) + STEP / 2) + ' ' + Y(n + 1) + ' ' + X(n + 1) + ' ' + Y(n + 1);
    const at = Math.min(Pass.LEVELS, r.xp / Pass.LEVEL_XP), nodes = [];
    for (let n = 1; n <= Pass.LEVELS; n++) {
      const w = reward(s, n), got = r.claimed.includes(n), can = r.pending.includes(n);
      nodes.push('<button type="button" class="jr-node' + (w.item ? ' item' : '') + (n % 10 ? '' : ' big') + (got ? ' got' : can ? ' can' : '') + (n === pick ? ' on' : '') + '" style="left:' + X(n) + 'px;top:' + Y(n) + 'px" data-pass="pick" data-n="' + n + '" aria-label="Nivel ' + n + ': ' + esc(text(w)) + (got ? ', recogido' : can ? ', listo para recoger' : '') + '"><span class="jr-disc">' + ico(w) + '</span><i class="real-emoji">' + (got ? '✓' : n) + '</i><b>' + (can ? '¡Recoger!' : text(w)) + '</b></button>');
    }
    const zones = s.zones.map((z, i) => '<span class="jr-zone" style="left:' + (i ? X(Math.round(i * Pass.LEVELS / 3)) + STEP / 2 : 18) + 'px">' + z + '</span>').join('');
    return '<div class="jr-world"><canvas class="jr-sky" aria-hidden="true"></canvas><div class="jr-scroll" tabindex="-1"><div class="jr-path" style="width:' + WIDE + 'px;height:' + TALL + 'px"><svg width="' + WIDE + '" height="' + TALL + '" aria-hidden="true"><path class="edge" d="' + d + '"/><path class="road" d="' + d + '"/>' + (at ? '<path class="done" pathLength="' + Pass.LEVELS + '" stroke-dasharray="' + at + ' 999" d="' + d + '"/>' : '') + '</svg>' + zones + nodes.join('') + '<canvas class="jr-me" width="240" height="260" aria-hidden="true"></canvas>' + '</div></div>' +
      '<button type="button" class="jr-arrow l" data-pass="scroll" data-d="-1" aria-label="Ver premios anteriores">‹</button><button type="button" class="jr-arrow r" data-pass="scroll" data-d="1" aria-label="Ver más premios">›</button></div>';
  }
  function detail(s, r) {
    const w = reward(s, pick), got = r.claimed.includes(pick), can = r.pending.includes(pick), it = w.item, wear = it && app.pass.owned.includes(it.key), worn = it && wearing(it), hero = it && it.slot === 'characters' && Sim.CHARS[+it.id.slice(5)];
    const need = pick * Pass.LEVEL_XP - r.xp;
    const act = can ? '<button type="button" class="btn primary" data-pass="level" data-n="' + pick + '">🎁 Recoger</button>' : wear ? '<button type="button" class="btn' + (worn ? ' ghost' : ' primary') + '" data-pass="equip" data-key="' + it.key + '">' + (hero ? (worn ? 'Volver a Rex' : 'Jugar con ' + esc(it.name)) : worn ? 'Quitármelo' : 'Ponérmelo') + '</button>' : '';
    return '<div class="jr-pick">' + (it ? '<canvas id="jrTry" width="360" height="500" aria-hidden="true"></canvas>' : '<div class="jr-coin">' + ico(w) + '</div>') + '<div><small>NIVEL ' + pick + (it ? ' · ' + Shop.CATS[it.slot].one.toUpperCase() : '') + '</small><h3>' + esc(text(w)) + '</h3><p>' +
      (can ? '¡Lo has conseguido!' : got || wear ? 'Ya es tuyo.' : 'Te faltan ' + need + ' XP. Cada partido da entre 100 y 300.') + (hero ? ' ' + hero.desc + ': un personaje nuevo, con su propia forma de jugar.' : w.box ? ' Trae algo de la tienda que no tengas. Si ya lo tienes todo, monedas.' : w.boost ? ' En tus próximos partidos ganas el doble de XP.' : it && !wear ? ' Así te queda puesto.' : '') + '</p><div class="jr-acts">' + act +
      (r.pending.length > 1 ? '<button type="button" class="btn" data-pass="all">Recoger todo (' + r.pending.length + ')</button>' : '') + '</div></div></div>';
  }
  // Lo que viene es secreto: solo una silueta, la cuenta atrás y dos pistas (la segunda, en las dos últimas semanas).
  const CLUE = 14;
  function teaser(day) {
    const q = Pass.nextSeason(day); if (!q) return '';
    const left = Pass.daysTo(day, q), more = left <= CLUE;
    return '<section class="jr-next"><canvas aria-hidden="true"></canvas><div><small>PRÓXIMA TEMPORADA</small><h3>Algo se acerca…</h3><p>«' + q.hints[0] + '»</p>' + (more ? '<p>«' + q.hints[1] + '»</p>' : '<p class="lock">🔒 Otra pista dentro de ' + plural(left - CLUE, 'día') + '</p>') + '</div><div class="jr-count"><b>' + left + '</b><span>' + (left === 1 ? 'día' : 'días') + '</span></div></section>';
  }
  function shade(cv, t) {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const k = Math.min(1.5, window.devicePixelRatio || 1), W = Math.round(w * k), H = Math.round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const x = cv.getContext('2d'), z = h / 170, m = w / z / 2, TAU = Math.PI * 2; x.setTransform(k * z, 0, 0, k * z, 0, 0);
    const g = x.createRadialGradient(m, 84, 6, m, 84, 130); g.addColorStop(0, '#6a66a8'); g.addColorStop(0.55, '#2b2952'); g.addColorStop(1, '#12112a'); x.fillStyle = g; x.fillRect(0, 0, m * 2, 170);
    // Una figura cualquiera, igual para todas las temporadas: no da pistas de quién es.
    x.fillStyle = '#0a0918'; x.beginPath(); x.arc(m, 70, 27, 0, TAU); x.fill(); x.beginPath(); x.moveTo(m - 56, 172); x.quadraticCurveTo(m - 52, 104, m - 12, 101); x.lineTo(m + 12, 101); x.quadraticCurveTo(m + 52, 104, m + 56, 172); x.fill();
    x.fillStyle = '#ffd34d'; x.font = 'italic 800 44px "Barlow Condensed", Arial'; x.textAlign = 'center'; x.globalAlpha = 0.75 + 0.25 * Math.sin(t * 2.2); x.fillText('?', m - 1, 85); x.globalAlpha = 1;
    for (let i = 0; i < 7; i++) { x.fillStyle = 'rgba(150,146,210,.17)'; x.beginPath(); x.ellipse(((i * 0.618 + t * 0.02) % 1.3 - 0.15) * m * 2, 142 + (i % 3) * 13, 76, 17, 0, 0, TAU); x.fill(); }
  }

  function render() {
    const body = $('#passBody'); if (!body || app.menuPage !== 'pass' || !Game.shop) return;
    const pass = app.pass, day = today(), now = Pass.seasonAt(day), s = now, r = run(), key = s.id;
    if (shown !== key) { shown = key; pick = 0; jump = true; }
    // Al entrar se enseña lo que hay para recoger o, si no, el próximo objeto.
    if (!pick) { pick = r.pending[0] || r.lvl + 1; while (pick < Pass.LEVELS && !r.pending[0] && !reward(s, pick).item) pick++; pick = Math.min(Pass.LEVELS, pick); }
    const ready = Pass.canClaimDaily(pass, day), pos = (ready ? pass.streak : pass.streak - 1) % 7, news = app.passNews && app.passNews.to === now.id ? app.passNews : null;
    const note = news ? '<div class="jr-news"><b>¡Empieza ' + Pass.BY_ID[news.to].name + '!</b><span>' + (news.level ? 'En ' + Pass.BY_ID[news.from].name + ' llegaste al nivel ' + news.level + '. ' : '') + (news.coins || news.items.length ? 'Te hemos guardado lo que no recogiste: ' + news.items.map((i) => i.name).concat(news.coins ? [news.coins + ' monedas'] : []).join(', ') + '.' : 'Tus premios siguen siendo tuyos.') + '</span><button type="button" class="btn small" data-pass="news">Vale</button></div>' : '';
    const gift = Pass.CALENDAR[pass.streak % 7], today1 = ready ? '<div class="jr-today">' + ico(gift) + '<div><b>Tu regalo de hoy</b><span>' + (gift.chest ? 'Cofre del día 7' : text(gift)) + '</span></div><button type="button" class="btn primary" data-pass="daily">🎁 Recoger</button></div>' : '';
    const world = '<section class="jr w-' + s.world + '" style="--c:' + LOOK[s.world][0] + ';--a:' + LOOK[s.world][1] + ';--road:' + LOOK[s.world][2] + '">' + head(s, r, day) + journey(s, r) + detail(s, r) + '</section>';
    const days = Pass.CALENDAR.map((q, i) => '<div class="day' + (i < pos || (!ready && i === pos) ? ' done' : '') + (ready && i === pos ? ' today' : '') + (q.chest ? ' chest' : '') + '"><small>DÍA ' + (i + 1) + '</small>' + ico(q) + '<b>' + (q.chest ? 'Cofre' : q.coins ? q.coins : q.xp + ' XP') + '</b></div>').join('');
    const daily = '<div class="hub-panel"><h3>Recompensa diaria</h3>' + (pass.streak && window.Juice ? '<p class="jr-streak">' + Juice.flame(pass.streak) + '<b>' + pass.streak + '</b><span>' + (pass.streak === 1 ? 'día recogido' : 'días recogidos') + '</span></p>' : '') + '<div class="days">' + days + '</div><button type="button" class="btn primary" data-pass="daily"' + (ready ? '' : ' disabled') + '>' + (ready ? '🎁 Reclamar' : '✓ Vuelve mañana') + '</button><p class="hint">Si fallas un día no pierdes el progreso. El cofre del día 7 trae un objeto que solo sale ahí.</p></div>';
    const missions = '<div class="hub-panel"><h3>Misiones de hoy</h3>' + Pass.missionState(pass, day).map((m) => '<div class="mission' + (m.value >= m.goal ? ' done' : '') + '">' + Scenes.badge(m.stat) + '<div><b>' + m.text + '</b><span>' + (m.value >= m.goal ? '✓ Completada' : m.value + '/' + m.goal + ' · +' + Pass.MISSION_XP + ' XP') + '</span></div>' + bar(m.value, m.goal) + '</div>').join('') + '<p class="hint">Primera victoria del día: XP doble en ese partido. El entrenamiento no da XP.</p></div>';
    const mine = Object.entries(Pass.SLOTS).map(([slot, label]) => {
      const list = Pass.ITEMS.filter((it) => it.slot === slot && pass.owned.includes(it.key));
      return list.length ? '<h4>' + label + '</h4><div class="mine">' + list.map((it) => '<button type="button" class="mine-item' + (wearing(it) ? ' on' : '') + '" data-pass="equip" data-key="' + it.key + '">' + ico({ item: it }) + '<b>' + it.name + '</b><span>' + (wearing(it) ? '✓ Puesto' : 'Usar') + '</span></button>').join('') + '</div>' : '';
    }).join('');
    const total = Pass.ITEMS.filter((it) => { const q = Pass.seasonOf(it.key); return !q || q.n <= now.n; }).length;
    const own = '<div class="hub-panel"><h3>Mis exclusivos <small>(' + pass.owned.length + '/' + total + ')</small></h3>' + (mine || '<p class="hint">Aún no tienes ninguno. Reclama tu recompensa diaria y juega para subir de nivel.</p>') + '</div>';
    const before = body.querySelector('.jr-scroll'), x0 = before ? before.scrollLeft : 0;
    body.innerHTML = note + today1 + world + (window.Plus ? Plus.html() : '') + teaser(day) + wheelHTML(day) + daily + missions + own;
    body.querySelectorAll('.pass-ico').forEach(paintIcon); wheelDraw(body.querySelector('#whCv'));
    const sc = body.querySelector('.jr-scroll'), me = body.querySelector('.jr-me');
    if (me) { const n = Math.min(Pass.LEVELS, r.lvl), p = n >= Pass.LEVELS ? [X(n) + 96, Y(n) + 30] : on(n, 0.34 + 0.32 * (r.xp % Pass.LEVEL_XP) / Pass.LEVEL_XP); me.style.left = p[0] + 'px'; me.style.top = p[1] + 'px'; }
    sc.scrollLeft = jump ? Math.max(0, X(r.pending[0] || r.lvl) - sc.clientWidth * 0.36) : x0; if (sc.clientWidth) jump = false;
    lastU = -1; draw(performance.now() / 1000, true); Scenes.refresh(body);
  }

  function sky(cv, id, u, t) {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const k = Math.min(1.5, window.devicePixelRatio || 1), W = Math.round(w * k), H = Math.round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const x = cv.getContext('2d'), z = h / TALL; x.setTransform(k * z, 0, 0, k * z, 0, 0); Worlds.paint(x, w / z, h / z, id, u, t);
  }
  // Se llama en cada fotograma: el paisaje sigue al desplazamiento al momento y, parado, va más despacio.
  function draw(t, force) {
    const jr = $('#passBody .jr'); if (!jr || !jr.offsetParent || (app.introOpen && !force)) return;
    const sc = jr.querySelector('.jr-scroll'), top = jr.getBoundingClientRect(), u = sc.scrollLeft / Math.max(1, sc.scrollWidth - sc.clientWidth), moved = Math.abs(u - lastU) > 0.0004;
    if (!force && !moved && (t - last < 0.04 || (calm && lastU >= 0))) return;
    const next = $('#passBody .jr-next canvas'); if (next && (force || t - last >= 0.04)) shade(next, calm ? 1.3 : t);
    const plus = $('#passBody .px-card canvas'); if (plus && (force || t - last >= 0.04) && plus.getBoundingClientRect().top < innerHeight) Plus.paint(plus, t);
    if (!force && (top.bottom < 0 || top.top > innerHeight)) return;
    const s = Pass.seasonAt(today()), time = calm ? 1.3 : t; last = t; lastU = u;
    sky(jr.querySelector('.jr-sky'), s.world, u, time);
    const me = jr.querySelector('.jr-me');
    if (me) { const x = me.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 240, 260); x.setTransform(1.9, 0, 0, 1.9, 120, 246); x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(0, 0, 22, 5, 0, 0, 7); x.fill(); x.translate(0, -Sim.FLOOR); R.drawPlayer(x, { x: 0, y: Sim.FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0, sm: -1 }, Game.myInfo(), time, { noTag: true }); }
    const cv = jr.querySelector('#jrTry'), it = cv && reward(s, pick).item; if (it) Game.shop.dress(cv, it.key, time);
  }

  // ------------------------------------------------ ruleta de hoy: el premio se guarda al tirar; el giro solo lo enseña
  let turning = 0, angle = 0; const SLICE = 360 / Pass.WHEEL.length, HUES = ['#1b86ff', '#e0243d', '#16a65a', '#ffb02e', '#8b5cf6', '#e2620e', '#0a8f97', '#ffd34d'];
  const label = (q) => (q.coins ? String(q.coins) : q.xp ? q.xp + ' XP' : I18n.t('Cofre'));
  function wheelHTML(day) {
    const can = Pass.canSpin(app.pass, day) && !turning;
    return '<div class="hub-panel wh"><div class="wh-box"><canvas id="whCv" width="520" height="520" style="transform:rotate(' + angle + 'deg)" role="img" aria-label="Ruleta de premios"></canvas><i class="wh-pin" aria-hidden="true"></i></div><div><h3>Ruleta de hoy</h3><p>Una tirada gratis cada día. Pueden salir monedas, XP, un cofre o el premio gordo de 1000 monedas.</p><button type="button" class="btn primary" data-pass="spin"' + (can ? '' : ' disabled') + '>' + (turning ? 'Girando…' : can ? '🎡 Girar gratis' : '✓ Vuelve mañana') + '</button></div></div>';
  }
  function wheelDraw(cv) {
    if (!cv) return; const x = cv.getContext('2d'), n = Pass.WHEEL.length, a = Math.PI * 2 / n; x.translate(260, 260); x.fillStyle = '#0c1f56'; x.beginPath(); x.arc(0, 0, 256, 0, 7); x.fill();
    Pass.WHEEL.forEach((q, i) => {
      x.save(); x.rotate(i * a - Math.PI / 2); x.fillStyle = HUES[i]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 236, -a / 2, a / 2); x.closePath(); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(); x.fillStyle = HUES[i] === '#ffd34d' || HUES[i] === '#ffb02e' ? '#3a1a00' : '#fff'; x.font = 'italic 800 ' + (q.coins === 1000 ? 54 : 44) + 'px "Barlow Condensed", Arial'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(label(q), 222, 2); if (q.coins && window.Icons) Icons.draw(x, '🪙', 102, 2, 40, '#ffd34d'); x.restore();
      x.save(); x.rotate((i + 0.5) * a); x.fillStyle = i % 2 ? '#ffd34d' : '#fff'; x.beginPath(); x.arc(0, -246, 6, 0, 7); x.fill(); x.restore();
    });
    x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 46, 0, 7); x.fill(); x.fillStyle = '#0c1f56'; x.beginPath(); x.arc(0, 0, 36, 0, 7); x.fill(); x.setTransform(1, 0, 0, 1, 0, 0);
  }
  function spin() {
    if (turning) return; const r = Pass.spin(app.pass, today()); if (!r) return; const q = r.prize, got = q.box ? Shop.openBox({ shop: app.shop, pass: app.pass, progress: app.progress }, q.box) : q; if (q.coins) app.shop.coins += q.coins; Game.saveProfile();
    const secs = calm ? 0 : 4.2, goal = 360 * 6 - r.i * SLICE + (Math.random() - 0.5) * SLICE * 0.6; turning = 1; angle = angle % 360; const cv = $('#whCv'), b = $('#passBody [data-pass="spin"]'); b.disabled = true; b.textContent = 'Girando…'; void cv.offsetWidth; angle = goal; cv.style.transition = secs ? 'transform ' + secs + 's cubic-bezier(.12,.72,.14,1)' : ''; cv.style.transform = 'rotate(' + goal + 'deg)';
    if (secs) for (let i = 0; i < 18; i++) setTimeout(() => { if ($('#whCv') === cv && cv.offsetParent) R.sfx('ui'); }, secs * 1000 * Math.pow(i / 18, 2.1));
    setTimeout(() => { turning = 0; Game.renderMenu(); if (q.box) return Chest.open({ skin: 'small', title: 'Ruleta de hoy', item: got.item, coins: got.coins, wear: got.item && wearing2(got.item) }); R.sfx(q.coins >= 300 ? 'win' : 'coin'); toast('🎡 ' + (q.coins ? '+' + q.coins + ' monedas' : '+' + q.xp + ' XP') + (q.coins === 1000 ? '. ¡El premio gordo!' : '')); }, secs * 1000 + 250);
  }

  // Abre los cofres y suma las monedas. Devuelve lo que ha tocado.
  function open(r) {
    if (r.box) { const b = Shop.openBox({ shop: app.shop, pass: app.pass, progress: app.progress }, r.box); return Object.assign(b, { from: text(r) }); }
    if (r.coins) app.shop.coins += r.coins;
    return r;
  }
  const wearing2 = (it) => (it.cat && Game.shop.wear ? () => Game.shop.wear(it) : null);
  const show = (r, was) => Chest.open({ skin: was.box > 1 ? 'epic' : was.box ? 'small' : 'day', title: r.from, item: r.item, coins: r.coins, wear: r.item && wearing2(r.item) });
  function take(r, day) {
    if (!r) return; const was = r; r = open(r); if (r.from) return show(r, was);
    if (day && r.item) return Chest.open({ skin: 'day', title: 'Cofre del día 7', item: r.item });
    toast('🎁 ' + (r.coins ? '+' : '') + text(r) + (r.item ? ': ¡ya puedes usarlo!' : '')); R.sfx('win');
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('[data-pass]'); if (!el || el.disabled) return;
    const a = el.dataset.pass, pass = app.pass, n = +el.dataset.n;
    if (a === 'scroll') { const sc = $('#passBody .jr-scroll'); sc.scrollBy({ left: +el.dataset.d * sc.clientWidth * 0.7, behavior: calm ? 'auto' : 'smooth' }); return; }
    if (a === 'spin') return spin();
    if (a === 'news') { app.passNews = null; render(); return; }
    // Al recoger, la casilla se rompe y el premio vuela: las monedas al contador y lo demás a tu personaje.
    const prize = (k) => { const J = window.Juice, d = J && J.on && $('#passBody .jr-node[data-n="' + k + '"] .jr-disc'), b = d && d.getBoundingClientRect(); if (!b || !b.width || b.right < 0 || b.left > innerWidth) return; const r = reward(Pass.seasonAt(today()), k); J.burst(b, r.coins ? ['#ffd34d', '#ff9d1a', '#fff'] : ['#7fd0ff', '#fff', '#ffd34d'], 14); R.sfx('smack', 0.7); if (!r.box) J.fly(d.querySelector('canvas'), b, r.coins ? $('#pgCoins') : $('#passBody .jr-me'), () => J.pop(r.coins ? $('#pgCoins') : $('#passBody .jr-me'), 1.25)); };
    // Tocar un premio listo lo recoge; cualquier otro se prueba.
    if (a === 'pick') { pick = n; if (!Pass.claimable(pass).includes(n)) { R.sfx('ui'); render(); return; } prize(n); take(Pass.claimLevel(pass, n)); }
    else if (a === 'level') { prize(n); take(Pass.claimLevel(pass, n)); }
    else if (a === 'daily') take(Pass.claimDaily(pass, today()), true);
    else if (a === 'all') { const list = Pass.claimable(pass); for (const q of list.slice(0, 4)) prize(q); for (const q of list) { const w = Pass.claimLevel(pass, q), g = open(w); if (g.from) show(g, w); } toast('🎁 ' + list.length + ' premios recogidos.'); R.sfx('win'); pick = 0; jump = true; }
    else if (a === 'equip') { const it = Pass.BY_KEY[el.dataset.key]; if (it.slot === 'characters') app.char = wearing(it) ? 0 : +it.id.slice(5); else { const c = app.customization, k = Shop.CATS[it.slot].slot, base = Sim.normalizeCustomization(); c[k] = wearing(it) ? base[k] : it.slot === 'haircolor' ? it.accent : it.id; } R.sfx('ui'); }
    Game.saveProfile(); Game.renderMenu();
  });
  addEventListener('resize', () => { lastU = -1; });
  Game.pass = { render, draw, open: () => { pick = 0; jump = true; } };
  render();
})();
