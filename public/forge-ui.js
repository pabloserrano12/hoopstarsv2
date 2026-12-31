/* Editor de la habilidad personalizada: se ve en vivo mientras se cambia, porque la vista previa es un partido de verdad. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game, MAX = Forge.MAX_SKILLS, { MOVES, ENDS, FX, SKY, CAM, SND, FOE, BALL, GROUPS, TRAIL, FONT, IDEAS } = Forge;
  let cur = 0, sel = 0, tab = 'moves', group = 'run', pv = null, dead = 0, loud = false, keepCam = null;
  const box = () => (app.progress.forge = Forge.shelf(app.progress.forge)), list = () => box().list, skill = () => list()[cur];
  const worn = () => app.customization.special === 'custom' && app.customization.forge && JSON.stringify(app.customization.forge) === JSON.stringify(skill());
  const secs = (n) => n.toFixed(1).replace('.', ',');
  const FXI = { none: '🚫', fire: '🔥', bolt: '⚡', star: '⭐', smoke: '💨', snow: '❄️', heart: '❤️', note: '🎵', bubble: '🫧', pixel: '👾', leaf: '🍃', coin: '🪙', ice: '💎', petal: '🌸', confetti: '🎊', drop: '💧', moon: '🌙', crown: '👑', ghosty: '👻', smile: '😄', ring: '💍', feather: '🪶' };
  const ideas = () => '<div class="fg-ideas">' + IDEAS.map((f, i) => '<button type="button" data-act="fg-idea" data-i="' + i + '" style="--a:' + f.c1 + ';--b:' + f.c2 + '"><b>' + f.n + '</b><small translate="no">' + f.steps.map((s) => MOVES[s.k].icon).join(' ') + ' ' + ENDS[f.end].icon + '</small></button>').join('') + '</div>';

  function save(again) { list()[cur] = Forge.normalize(skill()); Game.saveProfile(); if (again !== false) { pv = null; } }
  const chips = (key, set, v, icons) => '<div class="fg-chips">' + Object.entries(set).map(([k, n]) => '<button type="button" data-act="fg-set" data-k="' + key + '" data-v="' + k + '" aria-pressed="' + (v === k) + '">' + (icons && icons[k] ? '<i translate="no">' + icons[k] + '</i>' : '') + (n.name || n) + '</button>').join('') + '</div>';
  const row = (name, html) => '<div class="fg-row"><h4>' + name + '</h4>' + html + '</div>', three = (key, names, v, from) => '<div class="fg-three">' + names.map((n, i) => '<button type="button" data-act="fg-step" data-k="' + key + '" data-v="' + (i + from) + '" aria-pressed="' + (v === i + from) + '">' + n + '</button>').join('') + '</div>';

  function render() {
    const el = $('#forgeBody'); if (!el) return; if (!list().length) { el.innerHTML = '<div class="hub-panel fg-hello"><i>✨</i><h2>Crea tu habilidad</h2><p>Junta movimientos, efectos y un final. Ponle nombre y úsala en los partidos de baloncesto con la barra SUPER llena.</p><button class="btn primary" data-act="fg-new">Empezar</button><button class="btn" data-act="fg-luck">Una al azar</button><p>O elige una ya hecha y cámbiala a tu gusto:</p>' + ideas() + '</div>'; return; }
    cur = Math.min(cur, list().length - 1); const f = skill();
    el.innerHTML = '<div class="fg-top"><div class="fg-mine" role="group" aria-label="Mis habilidades">' + list().map((x, i) => '<button type="button" data-act="fg-open" data-i="' + i + '" aria-pressed="' + (i === cur) + '" translate="no" style="--c:' + x.c1 + '">' + esc(x.n) + '</button>').join('') + (list().length < MAX ? '<button type="button" class="new" data-act="fg-new">＋ Nueva</button>' : '') + '</div><div class="fg-do"><button class="btn small" data-act="fg-try">▶ Probar</button><button class="btn small primary" data-act="fg-wear" id="fgWear"></button></div></div>' +
      '<div class="fg-main"><div class="fg-left"><canvas id="fgCv" width="960" height="540" aria-label="Vista previa de tu habilidad"></canvas><div class="fg-line" id="fgLine"></div><p class="fg-time" id="fgTime"></p></div>' +
      '<div class="fg-side"><nav class="ct-tabs fg-tabs">' + [['moves', 'Movimientos'], ['end', 'Final'], ['look', 'Estilo'], ['name', 'Nombre']].map(([k, n]) => '<button type="button" data-act="fg-tab" data-tab="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + n + '</button>').join('') + '</nav><div id="fgPanel"></div></div></div>'; void f; line(); panel(); wear();
  }
  function wear() { const b = $('#fgWear'); if (b) { const on = worn(); b.textContent = I18n.t(on ? '✓ La llevas puesta' : 'Usar en partidos'); b.classList.toggle('on', on); } }
  function line() {
    const f = skill(), el = $('#fgLine'); if (!el) return; el.innerHTML = f.steps.map((s, i) => '<button type="button" data-act="fg-pick" data-i="' + i + '" aria-pressed="' + (tab === 'moves' && sel === i) + '" style="flex:' + Forge.lasts(s) + ' 1 0"><i translate="no">' + MOVES[s.k].icon + '</i><small>' + MOVES[s.k].name + '</small></button>').join('') + '<button type="button" class="end" data-act="fg-tab" data-tab="end" aria-pressed="' + (tab === 'end') + '" style="flex:' + ENDS[f.end].d + ' 1 0"><i translate="no">' + ENDS[f.end].icon + '</i><small>' + ENDS[f.end].name + '</small></button><u id="fgHead"></u>';
    $('#fgTime').innerHTML = 'Has usado <b>' + secs(Forge.spent(f)) + '</b> de ' + Forge.BUDGET + ' segundos';
  }
  function panel() {
    const f = skill(), el = $('#fgPanel'); if (!el) return; let h = '';
    if (tab === 'moves') {
      const s = f.steps[sel]; if (s) h += '<div class="fg-step"><header><b><i translate="no">' + MOVES[s.k].icon + '</i> ' + MOVES[s.k].name + '</b><span><button type="button" data-act="fg-move" data-d="-1" aria-label="Mover antes"' + (sel ? '' : ' disabled') + '>◀</button><button type="button" data-act="fg-move" data-d="1" aria-label="Mover después"' + (sel < f.steps.length - 1 ? '' : ' disabled') + '>▶</button><button type="button" data-act="fg-del" aria-label="Quitar">✕</button></span></header>' + row('Velocidad', three('s', ['Rápido', 'Normal', 'Lento'], s.s, 0)) + row('Fuerza', three('p', ['Suave', 'Fuerte', 'A tope'], s.p, 1)) + row('Efecto', '<div class="fg-fx">' + Object.keys(FX).map((k) => '<button type="button" data-act="fg-step" data-k="fx" data-v="' + k + '" aria-pressed="' + (s.fx === k) + '" aria-label="' + FX[k] + '" title="' + FX[k] + '">' + FXI[k] + '</button>').join('') + '</div>') + row('Palabra gigante', '<input id="fgWord" maxlength="12" autocomplete="off" placeholder="¡BOOM!" value="' + esc(s.w) + '" aria-label="Palabra gigante">') + '</div>';
      h += row('Añadir un movimiento', '<div class="fg-chips fg-groups">' + Object.entries(GROUPS).map(([k, n]) => '<button type="button" data-act="fg-group" data-k="' + k + '" aria-pressed="' + (group === k) + '">' + n + '</button>').join('') + '</div><div class="fg-moves">' + Object.entries(MOVES).filter(([, m]) => m.g === group).map(([k, m]) => '<button type="button" data-act="fg-add" data-k="' + k + '"><i translate="no">' + m.icon + '</i><span>' + m.name + '</span></button>').join('') + '</div>');
    } else if (tab === 'end') h = row('Cómo acaba', '<div class="fg-moves">' + Object.entries(ENDS).map(([k, m]) => '<button type="button" data-act="fg-set" data-k="end" data-v="' + k + '" aria-pressed="' + (f.end === k) + '"><i translate="no">' + m.icon + '</i><span>' + m.name + '</span></button>').join('') + '</div>') + row('Explosión en el aro', chips('boom', FX, f.boom, FXI)) + row('El tablero', '<div class="fg-chips"><button type="button" data-act="fg-set" data-k="glass" data-v="0" aria-pressed="' + !f.glass + '">Aguanta</button><button type="button" data-act="fg-set" data-k="glass" data-v="1" aria-pressed="' + !!f.glass + '">Se rompe</button></div>') + row('Quien defiende', chips('foe', FOE, f.foe));
    else if (tab === 'look') h = row('Colores', '<div class="fg-cols"><label>Principal<input type="color" id="fgC1" value="' + f.c1 + '"></label><label>Segundo<input type="color" id="fgC2" value="' + f.c2 + '"></label></div>') + row('Fondo', chips('sky', SKY, f.sky)) + row('Aura', chips('aura', FX, f.aura, FXI)) + row('Estela', chips('trail', TRAIL, f.trail)) + row('Balón', chips('ball', BALL, f.ball)) + row('Letras gigantes', chips('font', FONT, f.font)) + row('Cámara', chips('cam', CAM, f.cam)) + row('Sonido', chips('snd', SND, f.snd));
    else h = row('Nombre', '<input id="fgName" maxlength="18" autocomplete="off" value="' + esc(f.n) + '" aria-label="Nombre de la habilidad">') + row('Frase al lanzarla', '<input id="fgSay" maxlength="48" autocomplete="off" placeholder="¡Preparaos para volar!" value="' + esc(f.say) + '" aria-label="Frase al lanzarla">') + row('Cambiarla por una ya hecha', ideas()) + '<p class="fg-note">Vale lo mismo que las demás habilidades: 2 puntos, o 3 si tiras desde lejos.</p><div class="fg-chips"><button type="button" data-act="fg-luck">🎲 Mezclar todo al azar</button><button type="button" data-act="fg-drop">🗑️ Borrar esta habilidad</button></div>';
    el.innerHTML = h; if (window.Icons) Icons.sweep(el);
    const on = (id, fn, again) => { const i = $(id); if (i) i.addEventListener('input', () => { fn(i.value); save(again); wear(); }); }; on('#fgWord', (v) => { const s = skill().steps[sel]; if (s) s.w = v; }); on('#fgC1', (v) => { skill().c1 = v; }); on('#fgC2', (v) => { skill().c2 = v; });
    // El nombre se guarda al salir de la casilla: mientras se escribe puede quedarse vacío.
    for (const [id, k] of [['#fgName', 'n'], ['#fgSay', 'say']]) { const i = $(id); if (i) i.addEventListener('change', () => { if (Maker.rude(i.value)) { toast('Ese texto no se puede usar.'); i.value = skill()[k]; return; } skill()[k] = i.value; save(); render(); }); }
  }
  const changed = () => { save(); line(); panel(); wear(); };

  // ------------------------------------------------ vista previa: un partido de verdad donde solo se lanza la habilidad, en bucle
  function start() {
    const me = Game.myInfo(), info = Sim.separateTeams([Object.assign({}, me, { customization: Object.assign({}, me.customization, { special: 'custom', forge: skill() }) }), { name: 'Rival', char: 3, team: 4, customization: {} }]).map((p, i) => Object.assign({}, me, p, i ? { customBuild: false } : {}));
    const g = Sim.createGame({ players: info, countdown: 0.01, noCine: true, duration: 999 }); for (let i = 0; i < 5; i++) Sim.step(g, 1 / 60); const p = g.players[0]; Sim.giveBall(g, 0); p.x = 330; g.players[1].x = 640; p.meter = 100; Sim.setInput(p.inp, { z: true }); Sim.step(g, 1 / 60); Sim.setInput(p.inp, {}); if (g.special) g.special.sayT = 0; Sim.snapshot(g); pv = { g, info, t: 0, last: 0, left: 0, sound: loud }; loud = false; dead = 0; R.resetFx();
  }
  function draw(t) {
    const cv = $('#fgCv'); if (!cv || !skill()) return; if (!pv) start(); const dt = Math.min(0.05, Math.max(0.001, t - (pv.last || t - 0.016))); pv.last = t; pv.left += dt; pv.t += dt;
    const V = R.view, was = R.quiet, keep = Object.assign({}, V), x = cv.getContext('2d'); R.quiet = pv.sound ? 1 : 2;
    try {
      while (pv.left >= Sim.DT) { Sim.step(pv.g, Sim.DT); pv.left -= Sim.DT; } const s = Sim.snapshot(pv.g); for (const e of s.ev) if (['forge', 'score', 'board_break', 'dunk'].includes(e.e)) R.onEvent(e, { color: (side) => R.teamColors(pv.info[side]).c1 });
      Object.assign(V, { pad: 0, right: 0, demo: false, hd: 1 }, keepCam || {}); R.setView(cv.width, cv.height, 1); x.save(); R.drawScene(x, { s, info: pv.info, you: -1, t: pv.t, venue: 'arena', clean: true, sport: 'basketball' }, dt); x.restore();
      if (!pv.g.special) { dead += dt; if (dead > 0.5) pv = null; } const T = pv && pv.g.players[0].special, h = $('#fgHead'), all = Forge.total(skill()); if (h) h.style.left = (T && T.phase === 'forge' ? Math.min(1, T.t / all) * 100 : 100) + '%';
    } finally { keepCam = { fx: V.fx }; Object.assign(V, keep); R.quiet = was; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; }
  }

  const number = (k, v) => (['s', 'p', 'glass'].includes(k) ? +v : v);
  Object.assign(Game.acts, {
    'fg-new': () => { if (list().length >= MAX) return toast('Puedes tener ' + MAX + ' habilidades. Borra alguna para crear otra.'); list().push(Forge.normalize(Forge.DEF)); cur = list().length - 1; sel = 0; tab = 'moves'; save(); render(); },
    'fg-luck': () => { const f = Forge.random(); if (list().length) { f.n = skill().n; f.say = skill().say; list()[cur] = f; } else { list().push(f); cur = 0; } sel = 0; loud = true; save(); render(); },
    'fg-group': (el) => { group = el.dataset.k; panel(); },
    'fg-idea': (el) => { const f = Forge.normalize(IDEAS[+el.dataset.i]), en = I18n.t(f.n); f.n = en.slice(0, 18); f.say = I18n.t(f.say).slice(0, 48); if (list().length) list()[cur] = f; else { list().push(f); cur = 0; } sel = 0; tab = 'moves'; loud = true; save(); render(); },
    'fg-open': (el) => { cur = +el.dataset.i; sel = 0; pv = null; render(); }, 'fg-tab': (el) => { tab = el.dataset.tab; render(); }, 'fg-pick': (el) => { sel = +el.dataset.i; tab = 'moves'; render(); },
    'fg-add': (el) => { const f = skill(), s = { k: el.dataset.k, s: 1, p: 2, fx: 'star', w: '' }; if (f.steps.length >= Forge.MAX_STEPS) return toast('Caben ' + Forge.MAX_STEPS + ' movimientos como mucho.'); if (Forge.spent(f) + Forge.lasts(s) > Forge.BUDGET) { s.s = 0; if (Forge.spent(f) + Forge.lasts(s) > Forge.BUDGET) return toast('No queda tiempo. Quita un movimiento o ponlo más rápido.'); } sel = f.steps.length ? Math.min(sel, f.steps.length - 1) + 1 : 0; f.steps.splice(sel, 0, s); R.sfx('ui'); changed(); },
    'fg-del': () => { skill().steps.splice(sel, 1); sel = Math.max(0, Math.min(sel, skill().steps.length - 1)); changed(); },
    'fg-move': (el) => { const l = skill().steps, to = sel + +el.dataset.d; if (to < 0 || to >= l.length) return; [l[sel], l[to]] = [l[to], l[sel]]; sel = to; changed(); },
    'fg-step': (el) => { const f = skill(), s = f.steps[sel], k = el.dataset.k, old = s[k]; s[k] = number(k, el.dataset.v); if (Forge.spent(f) > Forge.BUDGET + 0.001) { s[k] = old; return toast('No queda tiempo. Quita un movimiento o ponlo más rápido.'); } R.sfx('ui'); changed(); },
    'fg-set': (el) => { skill()[el.dataset.k] = number(el.dataset.k, el.dataset.v); if (['snd', 'end', 'boom'].includes(el.dataset.k)) loud = true; else R.sfx('ui'); changed(); },
    'fg-drop': (el) => { if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = I18n.t('¿Seguro?'); return; } if (worn()) app.customization.special = 'oop'; list().splice(cur, 1); cur = 0; sel = 0; pv = null; Game.saveProfile(); render(); },
    'fg-wear': () => { if (worn()) { app.customization.special = 'oop'; toast('Vuelves a llevar el alley-oop.'); } else { app.customization.forge = Forge.normalize(skill()); app.customization.special = 'custom'; R.sfx('win'); toast('¡Lista! Lánzala en baloncesto con la barra SUPER llena.'); } Game.saveProfile(); Game.renderMenu(); wear(); },
    'fg-try': () => { const f = Forge.normalize(skill()), me = Game.myInfo(); Game.startLocal({ kind: 'training', training: true, sport: 'basketball', size: 1, diff: 1, players: [Object.assign({}, me, { customization: Object.assign({}, me.customization, { special: 'custom', forge: f }) }), Game.randOpp(app.team)], onStep: (L) => { L.g.players[0].meter = 100; } }); toast('Barra SUPER siempre llena. Coge el balón y lánzala.'); },
  });
  Game.pages.forge = { render: () => { pv = null; render(); }, draw, song: 'menu' };
})();
