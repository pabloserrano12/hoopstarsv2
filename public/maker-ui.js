/* Creador de pistas: editor, galería y partidos en pistas de otros. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, W = Sim.W, H = Sim.H, FLOOR = Sim.FLOOR, KINDS = World.KINDS, STORE = 'hoopstars.courts', MAX_DRAFTS = 5;
  let group = 'move', part = 'look', tab = 'top', data = null, state = 'idle', edit = null, sel = -1, drag = null, undo = [], bg = null, seen = null;
  const read = () => { try { const v = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(v) ? v.slice(0, MAX_DRAFTS) : []; } catch (e) { return []; } };
  const write = (l) => { try { localStorage.setItem(STORE, JSON.stringify(l)); } catch (e) { /* sin espacio */ } };
  const store = () => { if (!edit) return; const l = read(), i = l.findIndex((c) => c.key === edit.key), v = { key: edit.key, ok: edit.ok, court: edit.court }; if (i < 0) l.unshift(v); else l[i] = v; write(l.slice(0, MAX_DRAFTS)); };
  const by = (c) => '<small>de ' + esc(c.by) + '</small>', back = (act, text) => '<button class="back-link" type="button" ' + act + '>← ' + text + '</button>';

  // ---------------------------------------------------------------- galería
  Social.onFollow.push(() => { state = 'idle'; if (!edit) load(); });
  async function load() { state = 'loading'; try { data = await api('account/courts', {}); state = 'ok'; } catch (e) { state = 'error'; } render(); }
  function card(c) { const t = Maker.tags(c); return '<article class="ct-card"><button type="button" class="ct-pic" data-act="ct-open" data-id="' + esc(c.id) + '" aria-label="Ver ' + esc(c.name) + '"><canvas width="400" height="225" data-court="' + esc(c.id) + '"></canvas></button><div class="ct-txt"><b>' + esc(c.name) + '</b>' + by(c) + '<p>' + t.map((x) => '<i>' + x + '</i>').join('') + '</p></div><div class="ct-foot">' + (c.house ? '<span>Pista oficial</span>' : '<span>❤️ ' + c.likes + '</span><span>' + c.plays + (c.plays === 1 ? ' partido' : ' partidos') + '</span>') + '<button class="btn small primary" data-act="ct-play" data-id="' + esc(c.id) + '">Jugar</button></div></article>'; }
  const find = (id) => Maker.HOUSE.find((c) => c.id === id) || (seen && seen.id === id ? seen : null) || (data ? data.top.concat(data.fresh, data.mine, data.follow || []).find((c) => c.id === id) : null);
  function render() {
    const box = $('#courtBody'); if (!box || edit) return edit && renderEditor(); const drafts = read(), lists = { top: data ? data.top : [], fresh: data ? data.fresh : [], mine: data ? data.mine : [], follow: (data && data.follow) || [], house: Maker.HOUSE }, list = lists[tab];
    const wait = tab !== 'house' && !data ? (state === 'error' ? '<div class="hub-panel ct-empty"><h3>No se pueden cargar</h3><p>Comprueba tu conexión.</p><button class="btn primary" data-act="ct-reload">Reintentar</button></div>' : '<div class="ct-empty"><div class="spinner"></div></div>') : '';
    box.innerHTML = '<header class="ct-head"><div><h2>Pistas</h2><p>Juega en las que ha hecho la gente o crea la tuya.</p></div><button class="btn primary ct-new" data-act="ct-new">＋ Crear pista</button></header>' +
      '<form class="ct-code" id="ctCode"><label>¿Tienes un código? <input id="ctCodeIn" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC234"></label><button class="btn small">Buscar</button></form>' +
      '<nav class="ct-tabs">' + [['top', 'Populares'], ['fresh', 'Nuevas'], ['follow', Social.followTab(data, 'ct')], ['house', 'Oficiales'], ['mine', 'Mías']].map((x) => '<button type="button" data-act="ct-tab" data-tab="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</nav>' +
      (tab === 'mine' && drafts.length ? '<h3 class="ct-sub">Borradores</h3><div class="ct-grid">' + drafts.map((d, i) => '<article class="ct-card"><button type="button" class="ct-pic" data-act="ct-edit" data-i="' + i + '"><canvas width="400" height="225" data-draft="' + i + '"></canvas></button><div class="ct-txt"><b>' + esc(d.court.name) + '</b></div><div class="ct-foot"><button class="btn small ghost" data-act="ct-drop" data-i="' + i + '">Borrar</button><button class="btn small primary" data-act="ct-edit" data-i="' + i + '">Seguir</button></div></article>').join('') + '</div><h3 class="ct-sub">Publicadas</h3>' : '') +
      (wait || (list.length ? '<div class="ct-grid">' + list.map(card).join('') + '</div>' : tab === 'follow' ? Social.noFollow(data) : '<div class="hub-panel ct-empty"><h3>' + (tab === 'mine' ? 'Aún no has publicado ninguna' : 'Todavía no hay pistas') + '</h3><p>' + (tab === 'mine' ? 'Crea una, pruébala y compártela con un enlace.' : 'Sé la primera persona en publicar una. Mientras, prueba las oficiales.') + '</p><button class="btn primary" data-act="ct-new">Crear pista</button></div>'));
    $('#ctCode').addEventListener('submit', (e) => { e.preventDefault(); const c = $('#ctCodeIn').value.trim().toUpperCase(); if (Maker.isCode(c)) open(c); else toast('El código tiene 6 letras o números.'); });
    if (state === 'idle') load();
  }
  const link = (c) => location.origin + '/?pista=' + c.id;
  async function open(id) {
    let c = find(id); if (!c || !c.house) try { c = await api('account/court-get', { id }); } catch (e) { return toast(e.message); }
    seen = c; const desc = Maker.tags(c), used = [...new Set(c.items.map((i) => i.k))];
    Game.showPanel('<div class="panel ct-view"><canvas id="ctView" width="960" height="540"></canvas><h2>' + esc(c.name) + '</h2><p class="ct-by">' + by(c) + (c.house ? '' : ' · código <b>' + c.id + '</b>') + '</p>' + (c.hidden ? '<p class="ct-warn">Varias personas la han denunciado. Solo la ves tú.</p>' : '') + (used.length ? '<ul class="ct-what">' + used.map((k) => '<li><b>' + KINDS[k].name + '.</b> ' + KINDS[k].text + '</li>').join('') + '</ul>' : '<p>' + desc.join(' · ') + '</p>') +
      '<div class="ct-diff" role="radiogroup" aria-label="Rival">' + [['1', 'Fácil'], ['2', 'Normal'], ['3', 'Difícil']].map((d) => '<label><input type="radio" name="ctd" value="' + d[0] + '"' + (d[0] === String(app.courtDiff || 2) ? ' checked' : '') + '><span>' + d[1] + '</span></label>').join('') + '</div><button class="btn primary bs-go" data-act="ct-play" data-id="' + esc(c.id) + '">JUGAR</button>' +
      '<div class="ct-acts">' + (c.house || c.mine ? '' : likeBtn(c) + Social.followBtn(c)) + (c.house ? '' : '<button class="btn small" data-act="ct-share" data-id="' + c.id + '">🔗 Compartir</button>') + (c.mine ? '<button class="btn small ghost" data-act="ct-del" data-id="' + c.id + '">Borrar</button>' : '') + '<button class="btn small" data-act="ct-remix" data-id="' + esc(c.id) + '">Hacer mi versión</button>' + (c.house || c.mine ? '' : '<button class="btn small ghost" data-act="ct-report" data-id="' + c.id + '">Denunciar</button>') + '<button class="btn small ghost" data-act="ct-close">Cerrar</button></div></div>');
    paint($('#ctView'), c, 1);
  }
  const likeBtn = (c) => '<button class="btn small ct-like' + (c.liked ? ' on' : '') + '" data-act="ct-like" data-id="' + c.id + '">' + (c.liked ? '❤️' : '🤍') + ' Me gusta · ' + (c.likes || 0) + '</button>';
  const paint = (cv, c, t) => { if (cv) R.drawStage(cv.getContext('2d'), Maker.spec(c), t, cv.width, cv.height); };
  function play(c, test) {
    const s = Maker.spec(c), d = $('input[name=ctd]:checked'); if (d) app.courtDiff = +d.value; Game.hidePanel(); let scored = 0;
    if (!test && !c.house) api('account/court-play', { id: c.id }).catch(() => { /* da igual */ });
    Game.startLocal({ kind: test ? 'training' : 'court', training: !!test, sport: 'basketball', size: 1, diff: test ? 1 : app.courtDiff || 2, rules: s.rules, world: s.world, venue: s.venue, countdown: 3, label: c.name,
      onStep: test ? (L, dt, ev) => { for (const e of ev) if (e.e === 'score' && L.g.scores[0] > scored) { scored = L.g.scores[0]; if (edit && !edit.ok) { edit.ok = 1; store(); toast('✅ ¡Canasta! Ya puedes publicar tu pista.'); } } } : null,
      onEnd: (o) => { o.kicker = 'PISTA · ' + c.name.toUpperCase(); o.actions = '<button class="btn primary" data-act="ct-play" data-id="' + esc(c.id) + '">Otra vez</button>' + (c.house || c.mine ? '' : likeBtn(c)) + '<button class="btn" data-act="ct-back">Más pistas</button>'; } });
  }
  async function share(c) { const url = link(c), text = I18n.t('Juega en mi pista «' + c.name + '» de HoopStars'); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: c.name, text, url }); await navigator.clipboard.writeText(url); toast('Enlace copiado. ¡Pégalo donde quieras!'); } catch (e) { if (e.name !== 'AbortError') toast('Enlace: ' + url); } }

  // ----------------------------------------------------------------- editor
  function start(court, key, ok) { edit = { court: Maker.normalize(court), key: key || 'b' + Date.now(), ok: ok ? 1 : 0 }; sel = -1; undo = []; bg = null; store(); renderEditor(); }
  const keep = () => { undo.push(JSON.stringify(edit.court)); if (undo.length > 40) undo.shift(); };
  function changed(quiet) { edit.court = Maker.normalize(Object.assign(edit.court, { name: edit.court.name })); edit.ok = 0; store(); if (!quiet) panel(); }
  function renderEditor() {
    const box = $('#courtBody'), c = edit.court; if (!box) return;
    box.innerHTML = '<div class="ed-top">' + back('data-act="ct-exit"', 'Pistas') + '<input id="edName" maxlength="24" value="' + esc(c.name) + '" aria-label="Nombre de la pista"><button class="btn" data-act="ed-test">▶ Probar</button><button class="btn primary" data-act="ed-publish">Publicar</button></div>' +
      '<div class="ed-main"><div class="ed-left"><div class="ed-stage"><canvas id="edCv" width="960" height="540" tabindex="0" aria-label="Pista. Arrastra los objetos para moverlos."></canvas><p id="edHint"></p></div>' +
      '<div class="ct-tabs ed-kinds" role="group" aria-label="Tipo de objeto">' + Object.entries(World.GROUPS).map(([k, n]) => '<button type="button" data-act="ed-group" data-k="' + k + '" class="' + (group === k ? 'on' : '') + '">' + n + '</button>').join('') + '</div><div class="ed-bar">' + Object.entries(KINDS).filter(([, d]) => d.g === group).map(([k, d]) => '<button type="button" data-act="ed-add" data-k="' + k + '" title="' + d.text + '"><canvas width="112" height="84" data-kind="' + k + '"></canvas><span>' + d.name + '</span></button>').join('') + '</div></div><div class="ed-side" id="edSide"></div></div>';
    $('#edName').addEventListener('input', (e) => { edit.court.name = e.target.value; store(); });
    const cv = $('#edCv'); cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { if (drag) { drag = null; changed(); } }); cv.addEventListener('keydown', key);
    document.querySelectorAll('.ed-bar canvas').forEach(icon); panel();
  }
  function icon(cv) { const k = cv.dataset.kind, x = cv.getContext('2d'), y = { spring: FLOOR, ice: FLOOR, mud: FLOOR, belt: FLOOR, turbo: FLOOR, fan: FLOOR, flame: FLOOR, laser: 260 }[k] || 300, z = { platform: 0.62, ice: 0.56, mud: 0.68, belt: 0.52, portal: 0.72, laser: 0.16, wall: 0.95, cloud: 0.7, bubble: 0.44, turbo: 0.72, fan: 0.55, flame: 0.8, gate: 0.95, magnet: 1.3, gold: 0.82, hammer: 0.8 }[k] || 1.15; x.save(); x.translate(56, 42); x.scale(z, z); x.translate(-100, k === 'laser' ? -270 : -(y === FLOOR ? FLOOR + (k === 'spring' ? -6 : k === 'fan' ? -46 : k === 'flame' ? -34 : 6) : y) - (k === 'hammer' ? 32 : 0)); WorldArt.item(x, { k, x: k === 'portal' ? 68 : 100, y: k === 'laser' ? FLOOR : y, x2: k === 'hammer' ? 112 : 132, y2: k === 'hammer' ? y + 50 : y, w: KINDS[k].w, dir: 1, on: 1, at: 0 }, 1); x.restore(); }
  const slider = (id, name, min, max, step, v, text) => '<label class="ed-row"><span>' + name + '</span><output>' + text + '</output><input type="range" data-ed="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '"></label>';
  function panel() {
    const box = $('#edSide'); if (!box) return; const c = edit.court, it = c.items[sel], hint = $('#edHint'); hint.textContent = c.items.length ? '' : 'Toca un objeto de abajo para añadirlo y arrástralo donde quieras.';
    if (it) {
      const D = KINDS[it.k], canMove = !!D.mv, m = it.mv || { dx: 0, dy: 0, sp: 1 };
      box.innerHTML = '<div class="hub-panel"><h3>' + D.name + '</h3><p>' + D.text + '</p>' + (D.min ? slider('w', 'Ancho', D.min, D.max, 10, it.w, it.w) : '') + (D.dir ? '<button class="btn small" data-act="ed-dir">Cambiar sentido ' + (it.dir > 0 ? '→' : '←') + '</button>' : '') +
        (canMove ? slider('mdx', 'Se mueve a los lados', 0, 220, 10, m.dx, m.dx ? m.dx : 'No') + (D.floor ? '' : slider('mdy', 'Se mueve arriba y abajo', 0, 120, 10, m.dy, m.dy ? m.dy : 'No')) + (m.dx || m.dy ? slider('msp', 'Velocidad', 0.3, 3, 0.1, m.sp, m.sp < 0.9 ? 'Lenta' : m.sp < 1.8 ? 'Normal' : 'Rápida') : '') : '') +
        '<div class="ed-btns"><button class="btn small" data-act="ed-copy">Duplicar</button><button class="btn small ghost" data-act="ed-del">Quitar</button><button class="btn small primary" data-act="ed-ok">Listo</button></div></div>';
    } else box.innerHTML = '<div class="hub-panel"><div class="ct-tabs ed-parts" role="group" aria-label="Qué cambiar">' + [['look', 'Aspecto'], ['rules', 'Reglas']].map(([k, n]) => '<button type="button" data-act="ed-part" data-k="' + k + '" class="' + (part === k ? 'on' : '') + '">' + n + '</button>').join('') + '</div>' + (part === 'look' ? '<label class="ed-row"><span>Escenario</span><select data-ed="venue">' + Object.entries(Sim.VENUES).map(([k, v]) => '<option value="' + k + '"' + (k === c.venue ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label>' + Object.entries(Maker.LOOKS).map(([k, d]) => '<label class="ed-row"><span>' + d.name + '</span><select data-ed="look-' + k + '">' + Object.entries(d.set).map(([v, n]) => '<option value="' + v + '"' + (c.look[k] === v ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>').join('') : Maker.PARAMS.map((p) => slider(p.id, p.name, p.min, p.max, p.step, c.params[p.id], p.show(c.params[p.id]))).join('') + Maker.SWITCHES.map((s) => '<label class="ed-check"><input type="checkbox" data-ed="' + s.id + '"' + (c.params[s.id] ? ' checked' : '') + '> ' + s.name + '</label>').join('')) +
      '<div class="ed-btns"><button class="btn small" data-act="ed-undo"' + (undo.length ? '' : ' disabled') + '>Deshacer</button><button class="btn small" data-act="ed-random">Sorpréndeme</button><button class="btn small ghost" data-act="ed-clear">Vaciar</button></div><p class="ed-count">' + c.items.length + ' de ' + World.MAX + ' objetos</p></div>';
    box.querySelectorAll('[data-ed]').forEach((el) => { el.addEventListener('pointerdown', keep); el.addEventListener('input', () => tweak(el)); el.addEventListener('change', () => changed()); });
  }
  function tweak(el) {
    const id = el.dataset.ed, c = edit.court, it = c.items[sel], v = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.type === 'range' ? +el.value : el.value, out = el.parentNode.querySelector('output');
    if (id === 'venue') { keep(); c.venue = v; bg = null; } else if (id.startsWith('look-')) { keep(); c.look[id.slice(5)] = v; store(); return; } else if (it) { if (id === 'w') it.w = v; else { it.mv = Object.assign({ dx: 0, dy: 0, sp: 1 }, it.mv); it.mv[id.slice(1)] = v; } } else { c.params[id] = v; bg = null; }
    const P = Maker.PARAMS.find((p) => p.id === id); if (out) out.textContent = !it && P ? P.show(v) : v; edit.ok = 0;
  }
  const at = (e) => { const r = $('#edCv').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const near = (it, x, y, pad) => { const hw = Math.max(26, it.w / 2) + pad, y0 = it.k === 'laser' ? FLOOR - 200 : it.y; return Math.abs(x - it.x) < hw && y > (it.k === 'laser' ? 60 : y0 - 46 - pad) && y < it.y + 40 + pad; };
  function down(e) {
    e.preventDefault(); const cv = $('#edCv'); cv.focus({ preventScroll: true }); const [x, y] = at(e), L = edit.court.items; let hit = -1, second = false;
    for (let i = L.length - 1; i >= 0 && hit < 0; i--) { if (L[i].x2 != null && Math.hypot(x - L[i].x2, y - L[i].y2) < 50) { hit = i; second = true; } else if (near(L[i], x, y, e.pointerType === 'touch' ? 12 : 2)) hit = i; }
    const was = sel; sel = hit; if (hit >= 0) { keep(); cv.setPointerCapture(e.pointerId); const it = L[hit]; drag = { second, dx: x - (second ? it.x2 : it.x), dy: y - (second ? it.y2 : it.y) }; } if (was !== sel) panel();
  }
  function move(e) { if (!drag || sel < 0) return; const [x, y] = at(e), it = edit.court.items[sel], snap = (v) => Math.round(v / 10) * 10, t = World.cleanItem(Object.assign({}, it, drag.second ? { x2: snap(x - drag.dx), y2: snap(y - drag.dy) } : { x: snap(x - drag.dx), y: snap(y - drag.dy) })); if (t) edit.court.items[sel] = t; }
  function key(e) { const it = edit.court.items[sel]; if (!it) return; const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; if (d) { e.preventDefault(); keep(); edit.court.items[sel] = World.cleanItem(Object.assign({}, it, { x: it.x + d[0], y: it.y + d[1] })); changed(true); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); Game.acts['ed-del'](); } }
  function add(k) {
    const L = edit.court.items; if (L.length >= World.MAX) return toast('Ya hay ' + World.MAX + ' objetos: es el máximo.'); keep(); const D = KINDS[k]; const y0 = { cloud: 340, bubble: 300, gate: 230, magnet: 300, gold: 180, hammer: 250, bolt: 260, flake: 260, platform: 350, bumper: 210, wall: 230, portal: 420, orb: 260 }[k] || FLOOR; let x = 480; for (const c of [480, 300, 660, 390, 570, 210, 750, 130, 830]) if (!L.some((i) => (Math.abs(i.x - c) < (i.w + D.w) / 2 && Math.abs(i.y - y0) < 90) || (i.x2 != null && Math.abs(i.x2 - c) < 70 && Math.abs(i.y2 - y0) < 90))) { x = c; break; }
    L.push(World.cleanItem({ k, x, y: y0, x2: W - x === x ? x + 260 : W - x, y2: 420, w: D.w, dir: 1 })); sel = L.length - 1; R.sfx('ui'); changed();
  }
  function random() {
    keep(); const c = edit.court, pick = (a) => a[Math.floor(Math.random() * a.length)], n = 3 + Math.floor(Math.random() * 4), chance = (p) => Math.random() < p; c.params = Object.assign({}, Maker.DEF, chance(0.4) ? { gravity: pick([0.55, 0.65, 0.75]) } : {}, chance(0.35) ? { ring: pick([0.8, 1.3, 1.6]) } : {}, chance(0.35) ? { sway: pick([25, 45, 60]) } : {}, chance(0.25) ? { slide: pick([80, 140]) } : {}, chance(0.25) ? { wind: pick([-250, -150, 150, 250]) } : {}, chance(0.12) ? { ice: 1 } : {}, chance(0.25) ? { speed: pick([0.85, 1.2, 1.4]) } : {}, chance(0.2) ? { head: pick([1.5, 2]) } : {}, chance(0.2) ? { charge: 8 } : {}, chance(0.15) ? { bounce: 1 } : {});
    c.look = {}; for (const k in Maker.LOOKS) c.look[k] = chance(0.6) ? pick(Object.keys(Maker.LOOKS[k].set)) : 'none';
    c.venue = pick(Object.keys(Sim.VENUES)); c.items = []; const kinds = Object.keys(KINDS); for (let i = 0; i < n; i++) { const k = pick(kinds), x = 180 + Math.random() * 600; if (KINDS[k].floor && c.items.some((o) => KINDS[o.k].floor && Math.abs(o.x - x) < (o.w + KINDS[k].w) / 2)) continue; c.items.push(World.cleanItem({ k, x, y: 170 + Math.random() * 200, x2: W - x, y2: 250 + Math.random() * 170, w: KINDS[k].w, dir: chance(0.5) ? 1 : -1, mv: chance(0.35) ? { dx: 60 + Math.random() * 100, dy: 0, sp: 1 } : null })); }
    sel = -1; bg = null; changed();
  }
  async function publish(el) {
    const c = edit.court; if (c.name.trim().length < 3 || c.name === 'Mi pista') { $('#edName').focus(); $('#edName').select(); return toast('Primero ponle un nombre.'); }
    if (!edit.ok) return Game.showPanel('<div class="panel"><h2>Falta un paso</h2><p>Mete una canasta en tu pista. Así sabemos que se puede jugar.</p><button class="btn primary" data-act="ed-test">▶ Probar ahora</button><button class="btn ghost" data-act="ct-close">Luego</button></div>');
    el.disabled = true;
    try { const p = await api('account/court-publish', { court: c, by: app.name }); write(read().filter((d) => d.key !== edit.key)); edit = null; tab = 'mine'; seen = p; await load(); R.sfx('win'); Game.showPanel('<div class="panel ct-view"><canvas id="ctView" width="960" height="540"></canvas><h2>¡Publicada!</h2><p>«' + esc(p.name) + '» ya la puede jugar cualquiera. Código <b>' + p.id + '</b></p><button class="btn primary" data-act="ct-share" data-id="' + p.id + '">🔗 Compartir el enlace</button><button class="btn ghost" data-act="ct-close">Cerrar</button></div>'); paint($('#ctView'), p, 1); }
    catch (e) { el.disabled = false; toast(e.message); }
  }
  let queue = 0;
  function draw(t) {
    if (edit) {
      const cv = $('#edCv'); if (!cv) return; const c = cv.getContext('2d'), s = Maker.spec(edit.court), k = edit.court.venue + JSON.stringify(edit.court.params);
      if (!bg || bg.k !== k) { bg = { k, c: document.createElement('canvas') }; bg.c.width = W; bg.c.height = H; R.drawStage(bg.c.getContext('2d'), { rules: {}, world: { items: [] }, venue: s.venue }, 0, W, H, 'court'); }
      c.drawImage(bg.c, 0, 0); R.drawStage(c, s, t, W, H, 'items'); const it = edit.court.items[sel];
      if (it) { c.save(); c.strokeStyle = '#ffd34d'; c.lineWidth = 3; c.setLineDash([9, 6]); c.lineDashOffset = -t * 24; const h = Math.max(28, it.w / 2 + 6), tall = it.k === 'bubble' || it.k === 'gold' ? it.w / 2 + 6 : 0; if (it.mv) { c.globalAlpha = 0.6; c.beginPath(); c.ellipse(it.x, it.y, Math.max(4, it.mv.dx), Math.max(4, it.mv.dy), 0, 0, 7); c.stroke(); c.globalAlpha = 1; } c.strokeRect(it.x - h, it.y - (tall || (it.k === 'portal' ? 48 : 38)), h * 2, tall ? tall * 2 : it.k === 'portal' ? 96 : 62); if (it.x2 != null) { c.strokeRect(it.x2 - 32, it.y2 - 48, 64, 96); c.globalAlpha = 0.6; c.beginPath(); c.moveTo(it.x, it.y); c.lineTo(it.x2, it.y2); c.stroke(); } c.restore(); }
      return;
    }
    // Las miniaturas se pintan de una en una para que la página no se atasque.
    if (++queue % 2) return; const cv = [...document.querySelectorAll('#courtBody canvas[data-court], #courtBody canvas[data-draft]')].find((x) => !x.done); if (!cv) return; cv.done = 1; const c = cv.dataset.draft != null ? (read()[+cv.dataset.draft] || {}).court : find(cv.dataset.court); if (c) paint(cv, Maker.normalize(c), 1);
  }
  const need = (fn) => async (el) => { const c = find(el.dataset.id); if (c) fn(c, el); };
  const visit = () => { Game.hidePanel(); if (app.mode) Game.exitToMenu(); Game.setMenuPage('courts'); };
  Object.assign(Game.acts, {
    'ct-tab': (el) => { tab = el.dataset.tab; if (tab === 'follow') Social.seen(data, 'ct'); render(); }, 'ct-reload': () => { state = 'idle'; render(); }, 'ct-open': (el) => open(el.dataset.id), 'ct-close': () => Game.hidePanel(), 'ct-play': need((c) => play(c)), 'ct-share': need(share),
    'ct-back': () => { edit = null; visit(); }, 'ct-new': () => { if (read().length >= MAX_DRAFTS) { tab = 'mine'; render(); return toast('Tienes ' + MAX_DRAFTS + ' borradores. Borra o publica alguno.'); } start({ name: 'Mi pista' }); }, 'ct-edit': (el) => { const d = read()[+el.dataset.i]; if (d) start(d.court, d.key, d.ok); },
    'ct-drop': (el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro?'; return; } const l = read(); l.splice(+el.dataset.i, 1); write(l); render(); }, 'ct-exit': () => { edit = null; tab = 'mine'; render(); if (state === 'idle') load(); },
    'ct-remix': need((c) => { Game.hidePanel(); if (read().length >= MAX_DRAFTS) return toast('Tienes ' + MAX_DRAFTS + ' borradores. Borra o publica alguno.'); visit(); start(Object.assign({}, c, { name: ('Otra ' + c.name).slice(0, 24) })); }),
    'ct-like': need(async (c, el) => { el.disabled = true; try { const r = await api('account/court-like', { id: c.id }); for (const x of data ? data.top.concat(data.fresh, seen || []) : [c]) if (x.id === c.id) Object.assign(x, r); Object.assign(c, r); el.outerHTML = likeBtn(c); R.sfx('coin'); } catch (e) { el.disabled = false; toast(e.message); } }),
    'ct-report': need(async (c, el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Denunciar?'; return; } el.disabled = true; try { await api('account/court-report', { id: c.id }); toast('Gracias. La revisaremos si más gente avisa.'); } catch (e) { toast(e.message); } }),
    'ct-del': need(async (c, el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Borrar para siempre?'; return; } try { await api('account/court-delete', { id: c.id }); Game.hidePanel(); toast('Pista borrada.'); load(); } catch (e) { toast(e.message); } }),
    'ed-group': (el) => { group = el.dataset.k; renderEditor(); }, 'ed-part': (el) => { part = el.dataset.k; panel(); },
    'ed-add': (el) => add(el.dataset.k), 'ed-ok': () => { sel = -1; panel(); }, 'ed-dir': () => { keep(); const it = edit.court.items[sel]; it.dir = -it.dir; changed(); }, 'ed-del': () => { keep(); edit.court.items.splice(sel, 1); sel = -1; changed(); },
    'ed-copy': () => { const it = edit.court.items[sel]; if (edit.court.items.length >= World.MAX) return toast('No caben más objetos.'); keep(); edit.court.items.push(World.cleanItem(Object.assign({}, it, { x: it.x + (it.x > 780 ? -70 : 70) }))); sel = edit.court.items.length - 1; changed(); },
    'ed-undo': () => { const v = undo.pop(); if (v) { edit.court = Maker.normalize(JSON.parse(v)); sel = -1; bg = null; store(); renderEditor(); } }, 'ed-clear': () => { keep(); edit.court.items = []; edit.court.params = Object.assign({}, Maker.DEF); edit.court.look = {}; sel = -1; bg = null; changed(); }, 'ed-random': random,
    'ed-test': () => { Game.hidePanel(); play(edit.court, true); }, 'ed-publish': publish,
  });
  Game.pages.courts = { render: () => { if (state !== 'loading' && !edit) state = state === 'ok' ? 'ok' : 'idle'; render(); }, draw, song: 'menu' };
  Game.openCourt = (code) => { Game.setMenuPage('courts'); open(code); };
  Game.editing = () => !!edit;
  const q = new URLSearchParams(location.search).get('pista'); if (q) { history.replaceState(null, '', location.pathname + (new URLSearchParams(location.search).has('claude') ? '?claude' : '')); setTimeout(() => Game.openCourt(q.trim().toUpperCase().slice(0, 6)), 300); }
})();
