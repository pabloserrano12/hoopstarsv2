/* Álbum de cromos: el tuyo, los que has ganado y los que te faltan. Las personas las guarda el servidor; los personajes del juego salen de lo que ya has superado. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, C = Cards;
  let data = null, state = 'idle', tab = 'people', sent = '';
  const clamp = (v) => Math.max(40, Math.min(99, Math.round(v)));
  const lookOf = () => Sim.normalizePlayer({ name: app.name, char: app.char, team: app.team, buildMode: app.buildMode, build: app.build, animations: app.animations, customization: app.customization });
  const myStats = () => { const s = app.shop.stats; return Object.assign({ m: s.matches, w: s.wins, t: s.threes, d: s.dunks, b: s.blocks, lv: Pass.level(app.pass) }, C.late(app.progress.form)); };
  const infoOf = (c) => ({ name: c.n, char: c.char, team: c.team, customBuild: c.custom, build: c.build, animations: Sim.normalizeAnimations(), customization: Sim.normalizeCustomization(c.look) });
  // ------------------------------------------------ personajes del juego
  // Otros ficheros pueden añadir los suyos: { group, list: () => [{ id, n, tag, rate, color, k, how, draw(cv) }] }
  const SETS = [
    { name: 'Copias de la casa', list: () => League.HOUSE.map((h) => { const s = h.style, q = (h.r - 860) / 1000; return { id: h.id, n: h.name, tag: 'Liga de Copias', rate: { shot: clamp(48 + s.acc * 45 + q * 10), dunk: clamp(46 + s.dunk * 50), wall: clamp(46 + s.block * 44 + q * 6), avg: clamp(50 + q * 42) }, info: infoOf({ n: h.name, char: h.char, team: h.team, look: h.look }), team: h.team, k: (data && data.house && data.house[h.id]) || 0, how: 'Gana a su copia en la Liga de Copias.', dare: h.id }; }) },
    { name: 'Jefes', list: () => Bosses.LIST.map((b, i) => ({ id: 'b:' + b.id, n: b.name, tag: 'Jefe ' + (i + 1), rate: { shot: clamp(60 + b.ai.acc * 70), dunk: clamp(58 + b.size * 16 + b.ai.dunk * 20), wall: clamp(64 + i * 3), avg: clamp(66 + i * 3.4) }, color: b.color, boss: b, k: [0, 1, 3, 8][app.progress.bosses[b.id] || 0], how: 'Vence a este jefe. Con 2 estrellas pasa a Brillante y con 3, a Leyenda.', page: 'bosses' })) },
  ];
  const cast = () => SETS.map((s) => ({ name: s.name, list: s.list() }));

  // ------------------------------------------------ el cromo
  const wrap = (c, extra) => Object.assign({ id: c.id, n: c.n, rate: C.rate(c.st), info: infoOf(c), team: c.team, k: c.k || 0 }, extra);
  function html(c, big, off) {
    const t = C.tierOf(c.rate.avg), f = C.finishOf(c.k), col = c.color || Sim.TEAMS[c.team || 0].c1, tag = big ? 'div' : 'button';
    return '<' + tag + (big ? '' : ' type="button" data-act="ck-open" data-id="' + esc(c.id) + '" aria-label="' + esc(c.n) + ', ' + t.name + ' ' + c.rate.avg + (off ? '. Te falta' : '') + '"') + ' class="ck ck-' + t.id + (big ? ' big' : '') + (off ? ' off' : '') + (f > 0 ? ' f' + f : '') + '" style="--tc:' + col + '"><span class="ck-in"><canvas data-card="' + esc(c.id) + '" width="' + (big ? 440 : 280) + '" height="' + (big ? 420 : 268) + '"></canvas><i class="ck-avg">' + c.rate.avg + '<small>' + t.name + '</small></i>' + (f > 0 ? '<u class="ck-fin">' + C.FINISH[f].name + '</u>' : '') + '<b class="ck-name" translate="no">' + esc(c.n) + '</b><span class="ck-st"><span><em>' + c.rate.shot + '</em>Tiro</span><span><em>' + c.rate.dunk + '</em>Mate</span><span><em>' + c.rate.wall + '</em>Defensa</span></span></span></' + tag + '>';
  }
  function draw(cv, c, off) { // se dibuja una vez y ya está: un álbum lleno no puede ir lento
    const x = cv.getContext('2d'), w = cv.width, h = cv.height; x.clearRect(0, 0, w, h); if (off) x.filter = 'brightness(0) opacity(.42)'; if (c.boss) Game.bossArt(cv, c.boss, 1, !off, 1.16); else R.drawFigure(x, w * 0.56, h * 1.3, h * 1.18, 0.32, c.info, 1.2, {}); x.filter = 'none';
  }
  let index = new Map(), queue = [];
  function sweep(box) { queue = [...box.querySelectorAll('canvas[data-card]')]; pump(); }
  function pump() { const end = performance.now() + 9; while (queue.length && performance.now() < end) { const cv = queue.shift(), c = index.get(cv.dataset.card); if (c && cv.isConnected) draw(cv, c, !!cv.closest('.off')); } if (queue.length) requestAnimationFrame(pump); }
  const keep = (c) => { index.set(c.id, c); return c; };

  // ------------------------------------------------ pantalla
  function mine() { return Object.assign(wrap({ id: 'me', n: app.name, char: app.char, team: app.team, custom: app.buildMode === 'custom', build: app.build, look: app.customization, st: myStats() })); }
  async function load() {
    state = 'loading'; try { const st = myStats(); data = await api('account/cards', { look: lookOf(), st }); sent = JSON.stringify(st); state = 'ok'; } catch (e) { state = 'bad'; } if (app.menuPage === 'cards') render(); door();
  }
  const people = () => (data ? data.got.map((c) => keep(wrap(c, { person: true }))).sort((a, b) => b.rate.avg - a.rate.avg) : []), missing = () => (data ? data.left.map((c) => keep(wrap(c, { person: true }))) : []);
  // El álbum se pasa por páginas: solo se dibuja la que se ve.
  const at = {}; let books = {};
  const perPage = () => { const w = Math.max(280, ($('#cardsBody').clientWidth || 900)), small = innerWidth <= 640, cols = Math.max(2, Math.floor((w + 12) / (small ? 114 : 160))); return cols * (small ? 3 : 2); };
  const sheet = (b, p) => b.list.slice(p * b.n, (p + 1) * b.n).map((c) => html(c, false, b.off || !c.k)).join('');
  function book(key, list, off) {
    const n = perPage(), pages = Math.ceil(list.length / n), b = books[key] = { list, off, n, pages }; at[key] = Math.min(at[key] || 0, Math.max(0, pages - 1)); const p = at[key];
    return '<div class="ck-book" data-book="' + key + '"><div class="ck-grid">' + sheet(b, p) + '</div>' + (pages > 1 ? '<div class="ck-pages"><button type="button" class="btn" data-act="ck-turn" data-d="-1" aria-label="Página anterior"' + (p ? '' : ' disabled') + '>‹</button><span>Página <b>' + (p + 1) + '</b> de ' + pages + '</span><button type="button" class="btn" data-act="ck-turn" data-d="1" aria-label="Página siguiente"' + (p < pages - 1 ? '' : ' disabled') + '>›</button></div>' : '') + '</div>';
  }
  function turn(el, d) {
    const key = el.dataset.book, b = books[key]; if (!b) return; const p = at[key] + d; if (p < 0 || p >= b.pages) return; at[key] = p; const grid = el.querySelector('.ck-grid'), J = window.Juice, old = J && J.rich ? grid.cloneNode(true) : null;
    if (old) { const a = grid.querySelectorAll('canvas'); old.querySelectorAll('canvas').forEach((c, i) => { try { c.getContext('2d').drawImage(a[i], 0, 0); } catch (e) { /* sin dibujo */ } }); old.classList.add('ck-leaf'); old.inert = true; old.setAttribute('aria-hidden', 'true'); old.style.height = grid.offsetHeight + 'px'; }
    if (el.offsetHeight > (+el.dataset.h || 0)) { el.dataset.h = grid.offsetHeight; grid.style.minHeight = grid.offsetHeight + 'px'; } grid.innerHTML = sheet(b, p); el.querySelector('.ck-pages b').textContent = p + 1; const bt = el.querySelectorAll('.ck-pages button'); bt[0].disabled = !p; bt[1].disabled = p === b.pages - 1; queue.push(...grid.querySelectorAll('canvas[data-card]')); pump(); R.sfx('whoosh', 0.5);
    if (old) { grid.before(old); const flip = d > 0 ? ['perspective(4200px) rotateY(0)', 'perspective(4200px) rotateY(-100deg)'] : ['perspective(4200px) rotateY(0)', 'perspective(4200px) rotateY(100deg)']; old.style.transformOrigin = d > 0 ? '0 50%' : '100% 50%'; const a = J.play(old, { transform: flip, opacity: [1, 0.85] }, { duration: 380, easing: 'ease-in', fill: 'forwards' }); a.onfinish = a.oncancel = () => old.remove(); setTimeout(() => old.remove(), 700); }
  }
  let sx = 0, sy = 0; $('#cardsBody').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  $('#cardsBody').addEventListener('touchend', (e) => { const el = e.target.closest('.ck-book'), t = e.changedTouches[0], dx = t.clientX - sx; if (el && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(t.clientY - sy) * 1.8) turn(el, dx < 0 ? 1 : -1); }, { passive: true });
  // Si desde la última vez has subido de categoría, tu cromo se transforma delante de ti.
  function rise(now) {
    const key = 'hoopstars.tier', rank = C.TIERS.findIndex((t) => t.id === now.id); let was = null; try { was = localStorage.getItem(key); localStorage.setItem(key, String(rank)); } catch (e) { return; } const el = $('#cardsBody .ck-me .ck'), J = window.Juice; if (was === null || rank <= +was || !C.TIERS[+was] || !el || !J || !J.on) return;
    const from = C.TIERS[+was], name = el.querySelector('.ck-avg small'); el.classList.remove('ck-' + now.id); el.classList.add('ck-' + from.id); name.textContent = from.name;
    setTimeout(() => { if (!el.isConnected) return; J.play(el, { rotate: ['0deg', '-2deg', '2deg', '-3deg', '3deg', '0deg'], scale: [1, 1.03, 1.05, 1.08] }, 520); R.sfx('whoosh'); }, 450);
    setTimeout(() => { if (!el.isConnected) return; el.classList.remove('ck-' + from.id); el.classList.add('ck-' + now.id, 'ck-flash'); name.textContent = now.name; J.play(el, { transform: ['perspective(900px) rotateY(0)', 'perspective(900px) rotateY(360deg)'], scale: [1.08, 1.16, 1] }, { duration: 760, easing: 'cubic-bezier(.3,.9,.4,1)' }); J.burst(el, ['#ffd34d', '#fff', '#ff7a12'], 20); R.sfx('level'); toast('¡Tu cromo ahora es ' + now.name + '!'); setTimeout(() => el.classList.remove('ck-flash'), 700); }, 980);
  }
  function render() {
    books = {}; const box = $('#cardsBody'); if (!box) return; index = new Map(); const me = keep(mine()), got = people(), left = missing(), sets = cast(); sets.forEach((s) => s.list.forEach(keep)); const special = sets.flatMap((s) => s.list), have = got.length + special.filter((c) => c.k).length, all = got.length + left.length + special.length;
    box.innerHTML = '<section class="ck-top"><div class="ck-me">' + html(me, true) + '</div><div class="ck-intro"><h2>Cromos</h2><p>Gana a alguien al baloncesto y te llevas su cromo: en línea o en un grupo. Su copia no vale.</p><div class="ck-count"><b>' + have + '</b><span>de ' + all + ' cromos</span></div><div class="ck-bar"><i style="width:' + (all ? Math.max(2, have / all * 100) : 0) + '%"></i></div>' + (data && data.held ? '<p class="ck-held">' + (data.held === 1 ? '1 persona tiene tu cromo' : data.held + ' personas tienen tu cromo') + '</p>' : '') + '<p class="ck-tip">Tu nota sale de tus <b>10 últimos partidos de baloncesto</b>: triples, mates, tapones y victorias. También cuenta tu nivel.</p><p class="ck-tip">Si alguien te gana <b>5 veces seguidas</b> en un 1 contra 1 de baloncesto, pierdes su cromo hasta que le ganes.</p><button type="button" class="ck-why" data-act="ck-why">¿Por qué tengo esta nota?</button></div></section>' +
      '<div class="ck-tabs" role="tablist"><button type="button" role="tab" aria-selected="' + (tab === 'people') + '" data-act="ck-tab" data-tab="people">Personas <small>' + got.length + ' / ' + (got.length + left.length) + '</small></button><button type="button" role="tab" aria-selected="' + (tab !== 'people') + '" data-act="ck-tab" data-tab="cast">Personajes <small>' + (have - got.length) + ' / ' + special.length + '</small></button></div>' +
      (tab === 'people' ? (state === 'bad' ? '<div class="hub-panel"><p>No se ha podido abrir el álbum.</p><button class="btn primary" data-act="ck-load">Reintentar</button></div>' : !data ? '<div class="hub-panel"><div class="spinner"></div></div>' : (got.length ? book('got', got) : '<p class="ck-none">Todavía no tienes ninguno. Gana a alguien al baloncesto, en línea o en tu grupo, y su cromo es tuyo.</p>') + (left.length ? '<h3 class="ck-h">Te faltan <small>Toca uno para ver cómo conseguirlo</small></h3>' + book('left', left, true) : '')) : sets.map((s) => '<h3 class="ck-h">' + s.name + ' <small>' + s.list.filter((c) => c.k).length + ' de ' + s.list.length + '</small></h3>' + book(s.name, s.list)).join(''));
    sweep(box); if (state === 'ok') rise(C.tierOf(me.rate.avg));
  }
  function open(id) {
    const c = index.get(id); if (!c) return; const me = index.get('me'), nx = C.nextOf(c.k), row = (name, k) => { const a = c.rate[k], b = me.rate[k]; return '<li><span>' + name + '</span><b>' + a + '</b><small class="' + (b >= a ? 'up' : 'down') + '">tú ' + b + '</small></li>'; };
    Game.showPanel('<div class="panel ck-panel"><div>' + html(c, true, !c.k) + '</div><div class="ck-side"><h2 translate="no">' + esc(c.n) + '</h2>' + (c.tag ? '<p class="ck-tag">' + c.tag + '</p>' : '') + '<ul class="ck-vs">' + row('Tiro', 'shot') + row('Mate', 'dunk') + row('Defensa', 'wall') + row('Media', 'avg') + '</ul><p>' + (c.k ? (c.boss ? '' : (c.k === 1 ? 'Le has ganado 1 vez.' : 'Le has ganado ' + c.k + ' veces.')) + (nx && !c.boss ? ' ' + (nx.n - c.k === 1 ? 'Te falta 1 victoria' : 'Te faltan ' + (nx.n - c.k) + ' victorias') + ' para que sea ' + nx.name + '.' : nx ? c.how : ' Es de los mejores que hay.') : c.person ? 'Gánale al baloncesto, en línea o en un grupo. Su copia no vale.' : c.how) + '</p><div class="end-actions">' + (c.dare ? '<button class="btn primary" data-act="ck-dare" data-id="' + esc(c.dare) + '">' + (c.k ? 'Revancha contra su copia' : 'Retar a su copia') + '</button>' : c.page ? '<button class="btn primary" data-act="ck-go" data-page="' + c.page + '">Ir a los jefes</button>' : '') + '<button class="btn" data-act="close-modal">Cerrar</button></div></div></div>');
    draw(document.querySelector('.ck-panel canvas'), c, !c.k); R.sfx('ui');
  }
  // ------------------------------------------------ ganar uno
  // Tu nota, explicada: qué haces por partido, qué te falta para la siguiente meta y los partidos que cuentan.
  const num = (n) => n.toLocaleString(document.documentElement.lang === 'en' ? 'en' : 'es', { maximumFractionDigits: 1 });
  const ROW = { shot: ['Tiro'], dunk: ['Mate'], wall: ['Defensa'] };
  function why() {
    const st = myStats(), e = C.explain(st), f = C.form(app.progress.form), left = C.LATE - f.h.length, t = C.tierOf(e.avg);
    const rows = e.rows.map((r) => '<li><b>' + r.score + '</b><div><h3>' + ROW[r.k][0] + '</h3><p>' + (r.k === 'shot' ? 'Haces ' + num(r.now) + ' triples por partido.' : r.k === 'dunk' ? 'Haces ' + num(r.now) + ' mates por partido.' : 'Haces ' + num(r.now) + ' tapones por partido.') + '</p><p class="go">' + (r.goal ? 'Con ' + num(r.need) + ' por partido llegas a ' + r.goal + '.' : '¡Al máximo!') + '</p><i style="--v:' + Math.max(3, (r.score - 40) / 59 * 100) + '%"></i></div></li>').join('');
    const head = '<tr><th></th>' + f.h.map((q, i) => '<th>' + (i + 1) + '</th>').join('') + '</tr>', line = (name, k) => '<tr><th>' + name + '</th>' + f.h.map((q) => '<td' + (q[k] ? ' class="on"' : '') + '>' + q[k] + '</td>').join('') + '</tr>';
    Game.showPanel('<div class="panel ck-whyp"><h2>Tu nota: ' + e.avg + '</h2><p class="top">' + t.name + (e.next ? ' · <span>' + (e.next.left === 1 ? 'Te falta 1 punto para ' + e.next.name : 'Te faltan ' + e.next.left + ' puntos para ' + e.next.name) + '</span>' : '') + '</p><ul>' + rows + '</ul>' +
      '<p class="also"><span>Victorias: ' + e.win + ' %</span><span>Nivel ' + e.lv + '</span><small>También suman a la nota grande.</small></p>' +
      '<h3>Partidos de baloncesto que cuentan</h3>' + (f.h.length ? '<div class="wide"><table>' + head + line('Triples', 0) + line('Mates', 1) + line('Tapones', 2) + '</table></div><p class="hint">' + (left > 0 ? (left === 1 ? 'Falta 1 partido para llenar los 10: hasta entonces cuenta también tu media de antes.' : 'Faltan ' + left + ' partidos para llenar los 10: hasta entonces cuenta también tu media de antes.') : 'El 1 es el más antiguo. Al jugar otro se va, y si haces más que en ese, tu nota sube.') + '</p>' : '<p class="hint">Aún no hay ninguno: juega un partido de baloncesto y aparecerá aquí. También valen los de contra la máquina.</p>') +
      '<div class="end-actions"><button class="btn primary" data-act="close-modal">Entendido</button></div></div>'); R.sfx('ui');
  }
  let hide = 0;
  function won(card) {
    if (!card) return; const house = String(card.id).startsWith('h:'); if (data) { if (house) data.house[card.id] = card.k; else { data.got = data.got.filter((c) => c.id !== card.id).concat(card); data.left = data.left.filter((c) => c.id !== card.id); } }
    const c = house ? Object.assign(SETS[0].list().find((q) => q.id === card.id) || {}, { k: card.k }) : wrap(card), f = card.back ? 0 : C.FINISH.findIndex((q) => q.n === card.k); if (!c.n || f < 0) return; // repetir solo se anuncia cuando el cromo mejora
    if (card.back && app.party) return toast('¡Recuperas el cromo de ' + c.n + '!'); if (card.k === 1 && !card.back) { app.shop.coins += C.PRIZE; Game.saveProfile(); if (app.screen === 'menu') Lobby.render(); } const text = f ? 'Tu cromo de ' + c.n + ' ahora es ' + C.FINISH[f].name : '¡Cromo de ' + c.n + '! +' + C.PRIZE + ' 🪙'; if (app.party) return toast(text);
    let el = $('#ckWon'); if (el) el.remove(); el = document.createElement('div'); el.id = 'ckWon'; el.setAttribute('role', 'status'); el.className = card.back ? 'back' : 'new'; el.innerHTML = '<div class="ck-flip">' + html(c, true) + '<i class="ck-rear" aria-hidden="true">★</i></div><p>' + (card.back ? '¡Cromo recuperado!' : f ? '¡Ahora es ' + C.FINISH[f].name + '!' : '¡Cromo nuevo!') + (f || card.back ? '' : '<small>+' + C.PRIZE + ' 🪙</small>') + '</p>'; document.body.appendChild(el); draw(el.querySelector('canvas'), c); if (window.Icons) Icons.sweep(el); R.sfx('level');
    clearTimeout(hide); hide = setTimeout(() => { el.classList.add('bye'); setTimeout(() => el.remove(), 400); }, 3800); el.addEventListener('click', () => { clearTimeout(hide); el.remove(); });
  }
  // Te han ganado varias veces seguidas: primero avisa y a la quinta el cromo se va (vuelve igual en cuanto le ganes).
  function risk(m) {
    const who = '<b translate="no">' + esc(m.name) + '</b>', left = m.of - m.n, text = m.lost ? 'Pierdes el cromo de ' + who + '. Gánale una vez al baloncesto y lo recuperas igual.' : left === 1 ? 'Si ' + who + ' te gana otra vez, pierdes su cromo.' : who + ' te ha ganado ' + m.n + ' veces seguidas. Si llega a ' + m.of + ', pierdes su cromo.';
    let away = null; if (m.lost && data) { const q = data.got.find((g) => g.id === m.id); if (q) away = keep(wrap(q, { person: true })); }
    if (m.lost && data) { const c = data.got.find((q) => q.id === m.id); data.got = data.got.filter((q) => q.id !== m.id); if (c) data.left.unshift(Object.assign({}, c, { k: 0 })); }
    // El cartel del final puede tardar (antes sale la repetición): se espera a que esté; si se ha ido al menú, sale arriba.
    let tries = 60; (function put() {
      const at = $('#overlay:not(.hidden) .end-actions') || $('#modal:not(.hidden) .end-actions'); if (!at) return tries-- && app.screen !== 'menu' ? setTimeout(put, 300) : toast(text.replace(/<[^>]+>/g, '')); if ($('#ckRisk')) $('#ckRisk').remove();
      const p = document.createElement('p'); p.id = 'ckRisk'; p.className = m.lost ? 'lost' : ''; p.setAttribute('role', 'status'); p.innerHTML = text; at.before(p); if (m.lost) R.sfx('lose'); if (away) leave(away);
    })();
  }
  // El cromo perdido se suelta y se va volando.
  function leave(c) {
    const J = window.Juice; if (!J || !J.on) return; const el = J.add('ck-bye', html(c, true)); draw(el.querySelector('canvas'), c); R.sfx('whoosh');
    const a = J.play(el, [{ transform: 'translate(0,40px) scale(.7)', opacity: 0 }, { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0.16 }, { transform: 'translate(0,0) rotate(-5deg)', opacity: 1, offset: 0.45 }, { transform: 'translate(-6vw,-8vh) rotate(12deg) scale(.95)', opacity: 1, offset: 0.62 }, { transform: 'translate(46vw,-90vh) rotate(70deg) scale(.4)', opacity: 0.8 }], { duration: 2100, easing: 'ease-in-out', fill: 'both' }); a.onfinish = a.oncancel = () => el.remove(); setTimeout(() => el.remove(), 2600);
  }
  // La puerta en Amigos: tres cromos en abanico.
  function door() {
    const cv = $('#ckDoor'); if (!cv) return; const x = cv.getContext('2d'), list = [wrap({ id: 'me', n: app.name, char: app.char, team: app.team, look: app.customization, custom: app.buildMode === 'custom', build: app.build, st: myStats() })].concat(people(), SETS[0].list().slice(3, 6)).slice(0, 3), order = [list[2], list[1], list[0]]; x.clearRect(0, 0, cv.width, cv.height);
    order.forEach((c, i) => { if (!c) return; x.save(); x.translate([395, 125, 260][i], 128); x.rotate([0.16, -0.16, 0][i]); const t = Sim.TEAMS[c.team || 0], g = x.createLinearGradient(0, -110, 0, 110); g.addColorStop(0, '#fff'); g.addColorStop(1, t.c1); x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.roundRect(-70, -104, 146, 226, 14); x.fill(); x.fillStyle = ['#d98a4a', '#cfd9e8', '#ffd34d'][i]; x.beginPath(); x.roundRect(-74, -110, 148, 226, 14); x.fill(); x.fillStyle = g; x.beginPath(); x.roundRect(-66, -102, 132, 210, 9); x.fill(); x.save(); x.clip(); R.drawFigure(x, 8, 168, 226, 0.32, c.info, 1.2, {}); x.restore(); x.fillStyle = '#10204d'; x.font = 'italic 800 38px "Barlow Condensed",Arial'; x.fillText(c.rate.avg, -60, -66); x.restore(); });
    if (data) $('#ckDoorText').textContent = data.got.length ? 'Tienes ' + data.got.length + ' de ' + data.of + (data.held ? ' · Tu cromo lo tienen ' + data.held : '') : 'Gana a alguien al baloncesto y quédate con su cromo';
  }
  Object.assign(Game.acts, { 'ck-why': why, 'ck-open': (el) => open(el.dataset.id), 'ck-tab': (el) => { tab = el.dataset.tab; render(); }, 'ck-load': load, 'ck-turn': (el) => turn(el.closest('.ck-book'), +el.dataset.d), 'ck-dare': (el) => { Game.hidePanel(); Game.dare(el.dataset.id); }, 'ck-go': (el) => { Game.hidePanel(); Game.setMenuPage(el.dataset.page); } });
  Game.pages.cards = { render() { render(); load(); } };
  // Al rato de entrar se manda tu cromo una vez, para que los demás puedan ganarlo aunque nunca abras el álbum.
  const push = () => { if (app.shop.stats.matches && app.screen === 'menu' && !document.hidden && JSON.stringify(myStats()) !== sent) load(); };
  setTimeout(push, 15000); Game.onLeave.push(() => setTimeout(push, 4000)); Game.onSign.push(() => { data = null; sent = ''; setTimeout(push, 3000); });
  Object.assign(Cards, { mine: () => C.rate(myStats()).avg, won, risk, SETS, html, door, load, infoOf, keep, album: () => data });

})();
