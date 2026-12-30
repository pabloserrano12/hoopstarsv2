/* Supervivencia: rivales uno detrás de otro, cada vez mejores. Se acaba al perder. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game, SPORTS = ['basketball', 'football', 'volley'], ICON = { basketball: '🏀', football: '⚽', volley: '🏐' };
  // Cada cinco rivales sale uno especial, con nombre propio y mejor equipado.
  const ELITE = ['La Muralla', 'Torbellino', 'Sombra', 'El Imbatible', 'Titán', 'Leyenda'], TIME = 45;
  let sport = SPORTS.includes(app.sport) ? app.sport : 'basketball', run = null;
  const best = (s) => app.progress.survival[s] || 0, few = (n) => n + (n === 1 ? ' rival' : ' rivales');
  // Nivel de la máquina y cuánto mejores son sus habilidades en la ronda `n`.
  function hard(n) { return n < 3 ? { diff: 1, k: 0.94 + n * 0.04 } : n < 6 ? { diff: 2, k: 0.9 + (n - 3) * 0.05 } : { diff: 3, k: Math.min(1.45, 0.96 + (n - 6) * 0.035) }; }
  const coins = (n) => Math.min(200, 15 * n);
  function rival(n) {
    const o = Game.randOpp(app.team); if (n % 5) return o;
    const c = o.customization, any = (cat, lo, hi) => { const l = Shop.items(cat).filter((it) => !it.only && !it.need && it.price >= lo && it.price <= hi); return l.length ? l[Math.floor(Math.random() * l.length)].id : c[cat]; };
    for (const cat of ['hat', 'uniforms', 'shoes', 'back']) { const slot = Shop.CATS[cat].slot, id = any(cat, 400, 2500); if (id) c[slot] = id; }
    return Object.assign(o, { name: ELITE[Math.min(ELITE.length - 1, n / 5 - 1)] + ' (CPU)', customization: Sim.normalizeCustomization(c), tagline: 'Rival especial' });
  }
  function next() {
    const n = run.n, h = hard(n); Game.hidePanel();
    Game.startLocal({ kind: 'survival', sport: run.sport, size: 1, diff: h.diff, opp: rival(n), time: TIME, brisk: n > 1, countdown: n > 1 ? 3 : 0, label: 'Rival ' + n, leaveNote: 'Si sales ahora, tu racha termina aquí.',
      setup: (g) => { const s = g.players[1].stats; g.players[1].stats = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === 'number' ? v * h.k : v])); },
      onEnd: (o) => finish(o, n) });
  }
  function finish(o, n) {
    o.kicker = 'SUPERVIVENCIA · RIVAL ' + n; const open = '<button class="btn" data-act="sv-open">Salir</button>';
    if (o.win) {
      const extra = coins(n), top = best(run.sport), first = n > top; if (first) app.progress.survival[run.sport] = n; app.shop.coins += extra; o.reward += extra; run.n = n + 1; run.coins += o.reward;
      o.title = n % 5 ? '¡SIGUES VIVO!' : '¡' + ELITE[Math.min(ELITE.length - 1, n / 5 - 1)].toUpperCase() + ' CAE!';
      o.note = first && top ? '¡Récord! Has ganado a ' + few(n) + ' seguidos.' : (n === 1 ? 'Primer rival ganado.' : 'Llevas ' + few(n) + ' seguidos.') + (top > n ? ' Tu récord son ' + top + '.' : '');
      o.actions = '<button class="btn primary" data-act="sv-next">' + ((n + 1) % 5 ? 'Siguiente rival →' : 'Siguiente: rival especial →') + '</button>' + open; Game.saveProfile();
    } else {
      o.title = 'HASTA AQUÍ'; o.note = n === 1 ? 'Esta vez no ha podido ser. ¡Otra vez!' : 'Has ganado a ' + few(n - 1) + ' y ' + (run.coins + o.reward) + ' monedas.' + (best(run.sport) > n - 1 ? ' Tu récord son ' + best(run.sport) + '.' : ' ¡Es tu récord!');
      o.actions = '<button class="btn primary" data-act="sv-go">Otra vez</button>' + open; run = null;
    }
  }
  function render() {
    const box = $('#survivalBody'); if (!box) return; const top = best(sport);
    box.innerHTML = '<section class="su-hero"><canvas id="suCv" width="620" height="420" aria-hidden="true"></canvas><div class="su-info"><h2>Supervivencia</h2><p>Un rival detrás de otro, y cada uno juega mejor que el anterior. ¿Hasta dónde llegas?</p>' +
      '<div class="su-sports" role="group" aria-label="Deporte">' + SPORTS.map((s) => '<button type="button" data-act="sv-sport" data-sport="' + s + '" class="' + (s === sport ? 'on' : '') + '" aria-pressed="' + (s === sport) + '"><i>' + ICON[s] + '</i><b>' + Sports.LIST[s].name + '</b><small>' + (best(s) ? 'Récord: ' + best(s) : 'Sin récord') + '</small></button>').join('') + '</div>' +
      '<button type="button" class="btn primary bs-go" data-act="sv-go">¡EMPEZAR!</button><p class="su-tip">Cuanto más lejos, más monedas. Cada cinco rivales sale uno especial.' + (top < 10 ? ' Llega a 10 y te llevas el título «Superviviente».' : top < 20 ? ' Llega a 20 y te llevas el título «Inmortal».' : '') + '</p></div></section>';
    if (window.Icons) Icons.sweep(box);
  }
  // Una fila de rivales que se pierde en la oscuridad, y tú delante.
  const line = []; let made = 0;
  function draw(t) {
    const cv = $('#suCv'); if (!cv || !cv.offsetParent) return; if (!line.length) for (let i = 0; i < 6; i++) line.push(Game.randOpp(app.team));
    const x = cv.getContext('2d'), W = 620, H = 420, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, s = calm ? 1 : t; if (calm && made && t - made < 1) return; made = t;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#22061a'); g.addColorStop(0.7, '#8e1530'); g.addColorStop(1, '#2a0716'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 5; i >= 0; i--) { const k = 0.92 - i * 0.12, px = 400 + i * 26 + (i % 2 ? 58 : -34) * k, py = 372 - i * 21, h = 250 * k; x.save(); x.globalAlpha = 1; R.drawFigure(x, px, py, h, -0.5, line[i], s + i * 1.3, {}); x.restore(); const d = x.createLinearGradient(230, 0, 400, 0), a = Math.min(0.2, 0.05 + i * 0.03); d.addColorStop(0, 'rgba(34,6,26,0)'); d.addColorStop(1, 'rgba(34,6,26,' + a + ')'); x.fillStyle = d; x.fillRect(230, 0, W, H); }
    const r = x.createRadialGradient(170, 392, 5, 170, 392, 150); r.addColorStop(0, 'rgba(255,211,77,.75)'); r.addColorStop(1, 'rgba(255,211,77,0)'); x.save(); x.translate(0, 300); x.scale(1, 0.24); x.fillStyle = r; x.fillRect(0, 200, 400, 420); x.restore();
    R.drawFigure(x, 170, 396, 320, 0.45, Game.myInfo(), s, {});
  }
  Object.assign(Game.acts, { 'sv-sport': (el) => { sport = el.dataset.sport; render(); }, 'sv-go': () => { run = { sport, n: 1, coins: 0 }; next(); }, 'sv-next': () => { if (run) next(); }, 'sv-open': () => { run = null; Game.exitToMenu(); Game.setMenuPage('survival'); } });
  Game.pages.survival = { render, draw, song: 'boss' }; window.Survival = { hard, rival, get run() { return run; } };
})();
