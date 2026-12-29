/* Tarjeta del partido en imagen (1080×1350) para compartir. */
(function () {
  'use strict';
  const W = 1080, H = 1350, F = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
  // o: { win, sc, players, names, sport, venue, stats:[mi equipo, rival] como [[nombre, a, b]...], tag }
  function draw(o) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'), second = o.players.length === 4 ? 2 : 1, c0 = Sim.resolveTeam(o.players[0]).c1, c1 = Sim.resolveTeam(o.players[second]).c1;
    const text = (s, x, y, size, color, align, w, weight) => { ctx.font = (weight || 'italic 900 ') + size + 'px ' + F; ctx.textAlign = align || 'center'; ctx.fillStyle = color; ctx.fillText(s, x, y, w); };
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b1438'); bg.addColorStop(1, '#050818'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.85; ctx.fillStyle = c0; ctx.beginPath(); ctx.moveTo(0, 250); ctx.lineTo(W / 2 + 60, 250); ctx.lineTo(W / 2 - 60, 900); ctx.lineTo(0, 900); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(W, 250); ctx.lineTo(W / 2 + 74, 250); ctx.lineTo(W / 2 - 46, 900); ctx.lineTo(W, 900); ctx.fill(); ctx.globalAlpha = 1;
    const sh = ctx.createLinearGradient(0, 560, 0, 900); sh.addColorStop(0, 'rgba(5,8,24,0)'); sh.addColorStop(1, 'rgba(5,8,24,.9)'); ctx.fillStyle = sh; ctx.fillRect(0, 560, W, 340);
    text('HOOPSTARS', W / 2, 96, 64, '#fff'); text(o.tag, W / 2, 140, 30, '#8fb8ff', 'center', 980, '700 ');
    text(o.title, W / 2, 228, 92, o.win ? '#ffd34d' : '#ff7a8a', 'center', 1000);
    const who = document.createElement('canvas'); who.width = 520; who.height = 620;
    for (const [i, x, angle] of [[0, 10, 0.35], [second, W - 530, Math.PI - 0.35]]) {
      const p = o.players[i]; R.drawPreview(who, p.char || 0, p.team || 0, 0.6, p.animations, Sim.normalizeCustomization(p.customization), { angle, football: o.sport === 'football' });
      ctx.drawImage(who, x, 262);
    }
    text(o.names[0].toUpperCase(), 270, 880, 46, '#fff', 'center', 480); text(o.names[1].toUpperCase(), W - 270, 880, 46, '#fff', 'center', 480);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(300, 912); ctx.lineTo(800, 912); ctx.lineTo(770, 1062); ctx.lineTo(270, 1062); ctx.fill();
    text(o.sc[0] + ' – ' + o.sc[1], W / 2, 1032, 130, '#0b1438', 'center', 460);
    o.stats.slice(0, 4).forEach(([label, a, b], i) => {
      const y = 1112 + i * 46; ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.09)'; ctx.fillRect(110, y - 34, W - 220, 46);
      text(String(a), 170, y, 36, '#fff', 'left'); text(label.toUpperCase(), W / 2, y - 2, 28, '#a9bde8', 'center', 500, '700 '); text(String(b), W - 170, y, 36, '#fff', 'right');
    });
    text('Juega gratis en ' + location.host, W / 2, 1326, 34, '#ffd34d', 'center', 980, '700 ');
    return cv;
  }
  // Comparte con el menú del móvil si existe; si no, descarga la imagen.
  async function share(o) {
    const blob = await new Promise((ok) => draw(o).toBlob(ok, 'image/png'));
    const file = new File([blob], 'hoopstars.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: I18n.t(o.title + ' ' + o.sc[0] + '-' + o.sc[1] + ' en HoopStars. ¿Me ganas? ' + location.origin) }); return ''; } catch (e) { if (e.name === 'AbortError') return ''; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hoopstars.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return 'Imagen guardada en tus descargas.';
  }
  window.Card = { draw, share };
})();
