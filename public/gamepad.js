/* Mandos (PlayStation, Xbox o Bluetooth). Cada botón pulsa la tecla que tengas puesta para esa acción: vale en todos los deportes y en los menús. */
(function () {
  'use strict';
  const { app, $, toast } = Game, KEY = 'hoopstars.mando', DEAD = 0.42; let on = true; try { on = localStorage.getItem(KEY) !== 'no'; } catch (e) { /* sin guardar */ }
  // Botón (orden estándar) -> acción. 0 abajo, 1 derecha, 2 izquierda, 3 arriba, 4/5 L1 R1, 6/7 L2 R2, 8 seleccionar, 11 palanca derecha
  const MAP = {
    basketball: { 0: 'u', 1: 'd', 2: 'x', 3: 'z', 4: 'run', 5: 'run', 6: 'pass', 7: 'run', 8: 'clip', 12: 'u', 13: 'd' },
    football: { 0: 'pass', 1: 'c', 2: 'x', 3: 'z', 7: 'c', 8: 'clip', 12: 'u', 13: 'd' },
    volley: { 0: 'u', 1: 'x', 2: 'c', 3: 'z', 5: 'run', 7: 'c', 8: 'clip', 12: 'u' },
    turbo: { 0: 'c', 1: 'x', 2: 'x', 3: 'c', 5: 'x', 7: 'x', 8: 'clip', 12: 'u', 13: 'd' },
    race: { 0: 'gas', 7: 'gas', 1: 'brake', 6: 'brake', 2: 'drift', 5: 'drift', 3: 'nitro', 4: 'back', 8: 'cam', 11: 'reset' },
  };
  const pads = () => (navigator.getGamepads ? [...navigator.getGamepads()].filter((g) => g && g.connected && g.buttons.length > 9) : []), down = [new Map(), new Map()], was = [{}, {}];
  let looping = false, seen = 0, menuAt = 0, menuDir = '';
  const fire = (type, code, key) => { const t = app.screen === 'menu' || code === 'Escape' ? document.activeElement || document.body : document.body; (t.isConnected ? t : document.body).dispatchEvent(new KeyboardEvent(type, { code, key: key || code, bubbles: true, cancelable: true })); };
  const sport = () => (app.screen === 'race' ? 'race' : app.mode === 'local' && app.local ? app.local.sport : app.sport), two = () => (app.screen === 'race' ? !!(window.Race && Race.two && Race.two()) : !!Game.duo());
  const setOf = (i) => (two() ? (pads().length < 2 ? 'p2' : i ? 'p2' : 'p1') : app.screen === 'race' ? 'race' : 'ball');
  const RACE2 = { gas: 'u', brake: 'd', left: 'l', right: 'r', drift: 'x', nitro: 'c' };
  function codeOf(i, a) { const set = setOf(i), k = set[0] === 'p' && app.screen === 'race' ? RACE2[a] : a; return k && Controls.SETS[set][k] ? Controls.keysOf(set, k)[0] : null; }
  function hold(i, id, a, yes) { const had = down[i].get(id); if (yes === !!had) return; if (yes) { const c = codeOf(i, a); if (!c) return; down[i].set(id, c); fire('keydown', c); } else { down[i].delete(id); if (![...down[i].values()].includes(had)) fire('keyup', had); } }
  function release() { for (const i of [0, 1]) { for (const c of new Set(down[i].values())) fire('keyup', c); down[i].clear(); } }

  // ---------------------------------------------- menús: se salta al botón más cercano en esa dirección
  const FOCUS = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea, [tabindex="0"]';
  const seenAt = (e) => { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return null; const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { const now = document.activeElement, box = e.closest('.panel, .menu-page'); return box && box.contains(now) && now !== document.body ? { x, y } : null; } const t = document.elementFromPoint(x, y); return t && (e.contains(t) || t.contains(e) && t.closest('label, .panel, .menu-page') && t !== document.body && !t.matches('section, #overlay, #modal') || (t.closest('label') && t.closest('label').contains(e))) ? { x, y } : null; };
  function move(dir) {
    const now = document.activeElement, all = [...document.querySelectorAll(FOCUS)].map((e) => [e, seenAt(e)]).filter((q) => q[1]); if (!all.length) return; let from = all.find((q) => q[0] === now);
    if (!from) { const first = all.find((q) => q[0].matches('.btn.primary, .lb-play')) || all[0]; first[0].focus(); return; }
    if ((dir === 'l' || dir === 'r') && now.matches('input[type=range], select')) { const s = dir === 'r' ? 1 : -1; if (now.tagName === 'SELECT') now.selectedIndex = Math.max(0, Math.min(now.options.length - 1, now.selectedIndex + s)); else now.value = +now.value + s * (+now.step || 1); now.dispatchEvent(new Event('input', { bubbles: true })); now.dispatchEvent(new Event('change', { bubbles: true })); return; }
    let best = null, low = 1e9; for (const [e, p] of all) { if (e === now) continue; const dx = p.x - from[1].x, dy = p.y - from[1].y, main = { l: -dx, r: dx, u: -dy, d: dy }[dir], side = Math.abs(dir === 'l' || dir === 'r' ? dy : dx); if (main < 6) continue; const n = main + side * 2.4; if (n < low) { low = n; best = e; } }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function back() { const b = [...document.querySelectorAll('[data-act="close-modal"], .pg-back, [data-act="ctl-done"]')].filter((e) => seenAt(e)); if (b.length) b[0].click(); else fire('keydown', 'Escape'); }
  const open = (id) => !$(id).classList.contains('hidden') && $(id).childElementCount > 0;
  const playing = () => (app.screen === 'game' ? !open('#overlay') && !open('#modal') && !app.replay : app.screen === 'race' && !open('#modal') && !app.ended);

  function read(g, i, t) {
    const old = was[i], now = { b: g.buttons.map((b) => b.pressed || b.value > 0.4), x: g.axes[0] || 0, y: g.axes[1] || 0, ry: g.axes[3] || 0 }; was[i] = now; const hit = (n) => now.b[n] && !(old.b && old.b[n]);
    if (hit(9)) { release(); if (window.Ending && Ending.on) return Ending.stop(); fire('keydown', 'Escape'); return; }
    if (window.Ending && Ending.on) { if (hit(0) || hit(1)) Ending.stop(); return; }
    const l = now.x < -DEAD || now.b[14], r = now.x > DEAD || now.b[15];
    if (playing()) {
      const m = MAP[sport()] || MAP.basketball, race = app.screen === 'race', ph = app.mode === 'local' && app.local ? app.local.g.phase : app.snap && app.snap.ph; if (hit(0) && (race || ph === 'countdown' || ph === 'over')) { fire('keydown', 'Space'); fire('keyup', 'Space'); }
      hold(i, 'l', race ? 'left' : 'l', l); hold(i, 'r', race ? 'right' : 'r', r); if (sport() === 'football' || sport() === 'turbo') { hold(i, 'su', 'u', now.y < -DEAD); hold(i, 'sd', 'd', now.y > DEAD); if (!two() && sport() === 'football') { hold(i, 'ku', 'w', now.ry < -DEAD); hold(i, 'kd', 's', now.ry > DEAD); } }
      for (const n in m) { if (m[n] !== 'run') { hold(i, 'b' + n, m[n], now.b[n]); continue; } if (hit(+n)) { const me = app.local && app.mode === 'local' ? app.local.g.players[two() && setOf(i) === 'p2' ? 1 : 0] : app.disp && app.disp.p[app.you], a = l ? 'l' : r ? 'r' : me && me.f < 0 ? 'l' : 'r', c = codeOf(i, a); if (c) { for (let q = 0; q < 2; q++) { fire('keyup', c); fire('keydown', c); } if (!down[i].has(a)) fire('keyup', c); } } }
      return;
    }
    if (down[i].size) release(); const dir = l ? 'l' : r ? 'r' : now.y < -DEAD || now.b[12] ? 'u' : now.y > DEAD || now.b[13] ? 'd' : ''; if (dir && (dir !== menuDir || t > menuAt)) { move(dir); menuAt = t + (dir !== menuDir ? 380 : 130); } if (!i || dir) menuDir = dir;
    if (hit(0)) { const e = document.activeElement; if (e && e !== document.body && e.matches(FOCUS)) { if (e.id === 'lbStage') Game.acts['lobby-me'](); else e.click(); } else move('d'); } if (hit(1)) back();
  }
  function loop(t) { const l = pads(); if (!l.length || !on) { release(); looping = false; document.body.classList.remove('pad'); return; } if (!document.hidden) l.slice(0, 2).forEach((g, i) => read(g, i, t)); requestAnimationFrame(loop); }
  function start() { if (looping || !on || !pads().length) return; looping = true; document.body.classList.add('pad'); requestAnimationFrame(loop); }
  window.addEventListener('gamepadconnected', () => { start(); if (on && Date.now() - seen > 4000) toast('🎮 Mando conectado'); seen = Date.now(); paint(); });
  window.addEventListener('gamepaddisconnected', () => { release(); if (on && app.screen !== 'menu' && !pads().length && playing()) fire('keydown', 'Escape'); if (on) toast('🎮 Mando desconectado'); paint(); });

  // ---------------------------------------------- Ajustes
  const HOW = { basketball: ['🏀 Baloncesto', [['✕ / A', 'Saltar o tirar'], ['○ / B', 'Amagar o defender'], ['□ / X', 'Robar o cambio de mano'], ['△ / Y', 'Superpoder'], ['L2 / LT', 'Auto alley-oop'], ['R1 / RB', 'Correr']]], football: ['⚽ Fútbol', [['✕ / A', 'Pasar'], ['○ / B', 'Chutar'], ['□ / X', 'Robar'], ['△ / Y', 'Superpoder'], ['Palanca derecha', 'Mover al portero']]], volley: ['🏐 Voleibol', [['✕ / A', 'Saltar'], ['□ / X', 'Rematar o sacar'], ['○ / B', 'Colocar'], ['△ / Y', 'Superpoder']]], turbo: ['🚙 Turbogol', [['✕ / A', 'Saltar y pirueta'], ['○ / B', 'Turbo'], ['R2 / RT', 'Turbo']]], race: ['🏎️ Carreras', [['R2 / RT', 'Acelerar'], ['L2 / LT', 'Frenar'], ['□ / X', 'Derrapar'], ['△ / Y', 'Nitro'], ['L1 / LB', 'Mirar atrás']]] };
  function paint() { const s = $('#padNow'); if (!s) return; const n = pads().length; s.textContent = n ? (n > 1 ? 'Hay dos mandos conectados: podéis jugar los dos.' : 'Mando conectado y listo.') : 'Conecta el mando por cable o Bluetooth y pulsa un botón.'; s.classList.toggle('ok', n > 0); }
  Game.acts['pad-open'] = () => {
    Game.showPanel('<div class="panel pad-panel"><h2>Jugar con mando</h2><p id="padNow" class="pad-now"></p><label class="switch-row"><span>Usar el mando</span><input type="checkbox" id="padChk"' + (on ? ' checked' : '') + '><i></i></label><div class="pad-list">' + Object.values(HOW).map(([n, l]) => '<section><h3>' + n + '</h3><ul>' + l.map(([b, a]) => '<li><kbd translate="no">' + b.replace('Palanca derecha', 'R3') + '</kbd><span>' + a + '</span></li>').join('') + '</ul></section>').join('') + '</div><p class="hint">Se mueve con la palanca izquierda o la cruceta. El botón de pausa abre el menú. También sirve para moverte por todo el juego.</p><div class="end-actions"><button class="btn primary" data-act="close-modal">Listo</button></div></div>'); paint(); if (window.Icons) Icons.sweep($('#modal'));
    $('#padChk').addEventListener('change', (e) => { on = e.target.checked; try { localStorage.setItem(KEY, on ? 'si' : 'no'); } catch (_) { /* sin guardar */ } if (on) start(); });
  };
  function rumble(ms) { if (!looping) return; const n = Array.isArray(ms) ? Math.max(...ms) : ms; for (const g of pads()) { const v = g.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: 60 + n * 2, strongMagnitude: Math.min(1, n / 50), weakMagnitude: Math.min(1, 0.3 + n / 60) }).catch(() => {}); } }
  window.Pad = { get on() { return looping; }, rumble, MAP, read }; start();
})();
