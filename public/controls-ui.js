/* Pantallas para cambiar las teclas y para colocar los botones del móvil. La lógica está en controls.js. */
(function () {
  'use strict';
  const { app, $, esc, toast } = Game, C = Controls, touchy = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  const view = () => (innerHeight > innerWidth ? 'tall' : 'wide');

  // ------------------------------------------------ colocar los botones de verdad
  const idOf = (b, sport) => (b.dataset.rk ? 'race:' + b.dataset.rk : b.id === 'pad' || b.classList.contains('pad') ? sport + ':pad' : (b.classList.contains('football-only') ? 'football:' : b.classList.contains('volley-only') ? 'volley:' : b.classList.contains('turbo-only') ? 'turbo:' : 'basketball:') + b.dataset.k);
  function dress(root, sport) {
    if (!root) return; const L = C.lefty() ? -1 : 1; root.classList.toggle('lefty', L < 0); root.style.opacity = C.solid() < 1 ? C.solid() : ''; const v = view();
    for (const b of root.querySelectorAll('.pad, [data-k], [data-rk]')) { const p = C.spot(v, idOf(b, sport)); b.style.translate = p.x || p.y ? p.x * L * 100 + 'vw ' + p.y * 100 + 'vh' : ''; b.style.scale = p.s !== 1 ? p.s : ''; }
  }
  const sportNow = () => (app.mode === 'local' && app.local ? app.local.sport : app.sport === 'race' ? 'basketball' : app.sport);
  function apply() { dress($('#touch'), sportNow()); dress($('#rcTouch'), 'race'); }
  C.onChange(apply); window.addEventListener('resize', () => { apply(); if (edit) redraw(); }); apply();

  // ------------------------------------------------------------ teclas
  const TABS = [['ball', 'Partidos'], ['race', 'Carreras'], ['duo', 'Dos jugadores']]; let tab = 'ball', wait = null;
  const row = (set, a) => { const on = wait && wait.set === set && wait.a === a; return '<button type="button" class="ck-row' + (on ? ' on' : '') + '" data-act="ctl-pick" data-set="' + set + '" data-a="' + a + '"><span>' + C.SETS[set][a][0] + '</span><b>' + (on ? 'Pulsa una tecla…' : C.kbd(set, a)) + '</b></button>'; };
  function keys() {
    const list = (set) => '<div class="ck-list">' + Object.keys(C.SETS[set]).map((a) => row(set, a)).join('') + '</div>';
    const html = '<h2>Tus teclas</h2><div class="seg ck-tabs">' + TABS.map(([id, n]) => '<button type="button" class="' + (tab === id ? 'on' : '') + '" data-act="ctl-tab" data-id="' + id + '" aria-pressed="' + (tab === id) + '">' + n + '</button>').join('') + '</div><p class="ck-tip">Toca una acción y pulsa la tecla que quieras.</p>' +
      (tab === 'duo' ? '<div class="ck-two"><section><h3>Jugador 1</h3>' + list('p1') + '</section><section><h3>Jugador 2</h3>' + list('p2') + '</section></div>' : list(tab)) +
      '<div class="end-actions"><button class="btn primary" data-act="ctl-done">Listo</button><button class="btn ghost" data-act="ctl-reset">Volver a las de siempre</button></div>';
    const box = $('#modal .ck'); if (box) { const y = box.scrollTop; box.innerHTML = html; box.scrollTop = y; } else Game.showPanel('<div class="panel ck">' + html + '</div>');
  }
  // Mientras se espera una tecla, no llega a ningún otro sitio del juego.
  window.addEventListener('keydown', (e) => {
    if (!wait) return; if (!$('#modal .ck')) { wait = null; return; } e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (e.code === 'Escape') { wait = null; keys(); return; }
    const { set, a } = wait, r = C.put(set, a, e.code, e.key);
    if (!r.ok) { toast('Esa tecla no se puede usar. Prueba con otra.'); return; }
    wait = null; keys(); const b = $('#modal .ck-row[data-set="' + set + '"][data-a="' + a + '"]'); if (b) b.focus({ preventScroll: true });
    if (r.swap) toast('Esa tecla ya se usaba: se han intercambiado.');
  }, true);

  // ------------------------------------------------------------ botones del móvil
  const SPORTS = [['basketball', '🏀'], ['football', '⚽'], ['volley', '🏐'], ['turbo', '🚙'], ['race', '🏎️']]; let edit = null;
  function openEdit() {
    Game.hidePanel(); const el = document.createElement('div'); el.id = 'ctlEdit'; document.body.appendChild(el);
    edit = { el, sport: app.sport, pick: null }; redraw();
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, up); el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('input', (e) => {
      if (e.target.id === 'ceSolid') { C.setSolid(e.target.value / 100); dress(edit.el.querySelector('.ce-pad'), edit.sport); return; } if (e.target.id !== 'ceSize') return;
      for (const b of edit.pick ? [edit.pick] : buttons()) C.place(view(), idOf(b, edit.sport), { s: e.target.value / 100 }); refresh();
    });
  }
  const buttons = () => [...edit.el.querySelectorAll('.ce-pad .pad, .ce-pad [data-k], .ce-pad [data-rk]')].filter((b) => b.offsetWidth);
  function redraw() {
    const race = edit.sport === 'race', src = $(race ? '#rcTouch' : '#touch').cloneNode(true); src.classList.remove('hidden', 'intro-active', 'football', 'volley', 'turbo'); src.classList.add('ce-pad'); if (['football', 'volley', 'turbo'].includes(edit.sport)) src.classList.add(edit.sport);
    for (const b of src.querySelectorAll('.on, .low, .ready')) b.classList.remove('on', 'low', 'ready');
    edit.pick = null; edit.el.className = 's-' + edit.sport;
    edit.el.innerHTML = '<div class="ce-bar"><b>Coloca los botones</b><small id="ceTip"></small><div class="seg">' + SPORTS.map(([id, i]) => '<button type="button" class="' + (id === edit.sport ? 'on' : '') + '" data-act="ctl-sport" data-id="' + id + '" aria-label="' + Sports.LIST[id].name + '">' + i + '</button>').join('') + '</div><label><span id="ceWhat">Tamaño de todos</span><input type="range" id="ceSize" min="60" max="170" step="5"></label><label><span>Opacidad</span><input type="range" id="ceSolid" min="25" max="100" step="5" value="' + Math.round(C.solid() * 100) + '"></label><div class="ce-act"><button class="btn small ghost" data-act="ctl-touch-reset">Como estaban</button><button class="btn small primary" data-act="ctl-touch-done">Listo</button></div></div>';
    edit.el.appendChild(src); refresh(); if (window.Icons) Icons.sweep(edit.el);
  }
  function refresh() {
    dress(edit.el.querySelector('.ce-pad'), edit.sport); for (const b of buttons()) b.classList.toggle('ce-on', b === edit.pick);
    const s = C.spot(view(), idOf(edit.pick || buttons()[0], edit.sport)).s; $('#ceSize').value = Math.round(s * 100); $('#ceWhat').textContent = edit.pick ? 'Tamaño de este' : 'Tamaño de todos';
    $('#ceTip').textContent = edit.pick ? 'Toca fuera para elegirlos todos.' : 'Arrástralos. Toca uno para cambiar solo su tamaño.';
  }
  let drag = null;
  function down(e) {
    if (e.target.closest('.ce-bar')) return; const b = e.target.closest('.pad, [data-k], [data-rk]'); e.preventDefault(); if (!b || !edit.el.querySelector('.ce-pad').contains(b)) { edit.pick = null; refresh(); return; }
    edit.pick = b; refresh(); const r = b.getBoundingClientRect(), p = Object.assign({}, C.spot(view(), idOf(b, edit.sport))); if (C.lefty()) p.x *= -1; drag = { b, id: e.pointerId, x: e.clientX, y: e.clientY, r, p }; try { edit.el.setPointerCapture(e.pointerId); } catch (err) { /* da igual */ }
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return; const { r, p } = drag, m = 4;
    const dx = Math.max(m - r.left, Math.min(innerWidth - m - r.right, e.clientX - drag.x)), dy = Math.max(m - r.top, Math.min(innerHeight - m - r.bottom, e.clientY - drag.y));
    drag.b.style.translate = (p.x + dx / innerWidth) * 100 + 'vw ' + (p.y + dy / innerHeight) * 100 + 'vh'; drag.to = { x: p.x + dx / innerWidth, y: p.y + dy / innerHeight };
  }
  function up(e) { if (!drag || e.pointerId !== drag.id) return; const { b, to } = drag; drag = null; if (to && C.lefty()) to.x *= -1; if (to) C.place(view(), idOf(b, edit.sport), to); refresh(); }
  const closeEdit = () => { if (edit) { edit.el.remove(); edit = null; drag = null; } };
  window.addEventListener('keydown', (e) => { if (edit && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeEdit(); } }, true);

  Object.assign(Game.acts, {
    'ctl-keys'() { wait = null; if (app.sport === 'race' && tab === 'ball') tab = 'race'; keys(); }, 'ctl-tab'(el) { tab = el.dataset.id; wait = null; keys(); }, 'ctl-pick'(el) { wait = { set: el.dataset.set, a: el.dataset.a }; keys(); },
    'ctl-reset'() { wait = null; C.resetKeys(tab === 'duo' ? 'p1' : tab); keys(); toast('Teclas como al principio.'); }, 'ctl-done'() { wait = null; Game.hidePanel(); },
    'ctl-touch'() { openEdit(); }, 'ctl-sport'(el) { edit.sport = el.dataset.id; redraw(); }, 'ctl-touch-reset'() { C.resetTouch(view(), edit.sport); redraw(); }, 'ctl-touch-done'() { closeEdit(); toast('Botones guardados.'); },
  });
  const lefty = $('#leftyChk'); lefty.checked = C.lefty(); lefty.addEventListener('change', () => { C.setLefty(lefty.checked); toast(lefty.checked ? 'Modo para zurdos activado.' : 'Controles de siempre.'); });
  // Cada aparato enseña solo lo que puede usar.
  const phone = matchMedia('(pointer: coarse) and (hover: none)').matches;
  $('[data-act="ctl-touch"]').classList.toggle('hidden', !touchy); $('#vibRow').classList.toggle('hidden', !touchy || !navigator.vibrate); $('[data-act="ctl-keys"]').classList.toggle('hidden', phone);
  window.ControlsUI = { apply, dress, view };
})();
