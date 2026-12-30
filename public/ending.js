/* Final como en la tele: marcador, jugada del partido y jugador del partido antes de la tarjeta. Solo fuera de los grupos y se salta tocando.
   La tarjeta ya está puesta debajo: así los avisos del rival (revancha, se ha ido) funcionan igual. */
(function () {
  'use strict';
  const { app, $, esc, R } = Game, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let live = null;
  const colors = (o, side) => { const i = o.info.findIndex((p, k) => o.sideOf(k) === side); return R.teamColors(o.info[Math.max(0, i)]); };
  // Cómo fue el marcador: una línea por equipo.
  function graph(o) {
    const f = app.flow || []; if (f.length < 3) return ''; const w = 320, h = 84, end = Math.max(1, f[f.length - 1][0], app.flowT || 0), top = Math.max(1, ...o.sc), X = (t) => 6 + t / end * (w - 12), Y = (n) => h - 8 - n / top * (h - 18);
    const line = (k) => { let d = 'M' + X(0) + ' ' + Y(0), last = 0; for (const p of f) { d += 'H' + X(p[0]).toFixed(1); if (p[k] !== last) { d += 'V' + Y(p[k]).toFixed(1); last = p[k]; } } return d + 'H' + X(end); }, a = colors(o, 0).c1, b = colors(o, 1).c1;
    return '<div class="end-flow"><small>Así fue el marcador</small><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Así fue el marcador"><path d="M6 ' + (h - 8) + 'H' + (w - 6) + '" class="ax"/><path d="' + line(2) + '" class="ha"/><path d="' + line(2) + '" stroke="' + b + '" stroke-dasharray="7 4"/><path d="' + line(1) + '" class="ha"/><path d="' + line(1) + '" stroke="' + a + '"/></svg><div class="fl-key"><span><i style="background:' + a + '"></i>' + o.names[0] + '</span><span><i class="dash" style="color:' + b + '"></i>' + o.names[1] + '</span></div></div>';
  }
  function stop() { if (!live) return; clearTimeout(live.wait); live.el.remove(); live = null; }
  function play(o) {
    stop(); if (calm || app.party || !o.sc || !o.stats || !o.stats.length) return; const el = document.createElement('div'); el.className = 'tv'; $('#overlay').appendChild(el); const L = live = { el, wait: 0 }, a = colors(o, 0), b = colors(o, 1), win = o.sc[0] >= o.sc[1] ? 0 : 1, foot = '<em class="tv-skip">Toca para saltar</em>';
    const step = (ms, f) => { L.wait = setTimeout(() => { if (live !== L) return; if (!el.isConnected) { live = null; return; } f(); }, ms); };
    el.innerHTML = '<div class="tv-final"><span>FINAL</span><div><b class="' + (win ? '' : 'w') + '" style="--c:' + a.c1 + '"><i>' + o.names[0] + '</i><u>' + o.sc[0] + '</u></b><b class="' + (win ? 'w' : '') + '" style="--c:' + b.c1 + '"><i>' + o.names[1] + '</i><u>' + o.sc[1] + '</u></b></div></div>' + foot;
    const best = () => {
      const pl = app.replay; if (!pl || !pl.clips.length) return mvp(); let k = 0; pl.clips.forEach((c, i) => { if (c.value >= pl.clips[k].value) k = i; }); pl.i = k; pl.t = pl.clips[k].frames[0].t; pl.n = 0; const who = o.info[pl.clips[k].p];
      el.innerHTML = '<div class="tv-cut"></div><div class="tv-low"><small>Jugada del partido</small><b>' + esc(o.clean(who ? who.name : '')) + '</b></div>' + foot; R.sfx('whoosh', 0.7); step(3900, mvp);
    };
    const mvp = () => {
      if (o.mvp < 0) return stop(); const p = o.info[o.mvp], s = o.stats[o.mvp], rows = o.rows.map(([n, f]) => [n, f(s) || 0]).filter((r) => r[1] > 0).slice(0, 4);
      el.innerHTML = '<div class="tv-cut"></div><div class="tv-mvp" style="--c:' + colors(o, o.sideOf(o.mvp)).c1 + '"><canvas width="520" height="640"></canvas><div><small>Jugador del partido</small><b>' + esc(o.clean(p.name)) + '</b><ul>' + rows.map((r) => '<li><b>' + r[1] + '</b><span>' + r[0] + '</span></li>').join('') + '</ul></div></div>' + foot; R.sfx('score');
      const c = el.querySelector('canvas'), x = c.getContext('2d'), t0 = performance.now(), draw = () => { if (live !== L || !c.isConnected) return; const t = (performance.now() - t0) / 1000; x.clearRect(0, 0, 520, 640); R.drawFigure(x, 260, 610, 440, 0.35 + Math.sin(t * 0.9) * 0.18, p, t, { joy: true, football: o.sport === 'football' }); requestAnimationFrame(draw); }; draw(); step(3600, stop);
    };
    if (app.replay && app.replay.clips.length) best(); else step(1900, best); // con jugadas que enseñar, el marcador final ya se ha visto en la pista
  }
  window.addEventListener('keydown', (e) => { if (!live || !live.el.isConnected || /^(Shift|Control|Alt|Meta)/.test(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) stop(); }, true);
  document.addEventListener('pointerdown', (e) => { if (live && live.el.contains(e.target)) { e.preventDefault(); stop(); } });
  document.addEventListener('click', (e) => { if (live && live.el.contains(e.target)) e.stopPropagation(); }, true);
  window.Ending = { play, graph, stop, get on() { return !!(live && live.el.isConnected); } };
})();
