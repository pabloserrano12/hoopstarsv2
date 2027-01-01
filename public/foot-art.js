/* El estadio de fútbol: césped, gradas, porterías, balón y los gestos que no cambian ninguna regla (estirada, entrada, celebración).
   Lo caro se pinta una vez y se guarda: el césped entero en una imagen y el público en unas pocas tiras. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const TAU = Math.PI * 2, W = 960, H = 540, TOP = 76, BOTTOM = 484, LEFT = 34, RIGHT = 926, MID = 280;
  const SIDE = 74, BACK = 34; // del campo a la valla: por los lados y al fondo
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

  // ------------------------------------------------ tres estadios: sale uno u otro según quién juega, igual para todos los del partido
  const LOOKS = [
    { id: 'noche', sky: ['#040a26', '#0e2c6e', '#2f6cc4'], far: '#177a3c', near: '#33ab55', seat: ['#141c3d', '#19224a'], dusk: 'rgba(3,6,36,.55)', lamp: 1, sun: 0, warm: 0.14, vig: 0.44, glow: '214,255,190' },
    { id: 'tarde', sky: ['#3b2a78', '#d0567a', '#ffb25e'], far: '#2b7a33', near: '#58a840', seat: ['#3a2350', '#472a5c'], dusk: 'rgba(50,10,60,.5)', lamp: 0.45, sun: 1, warm: 0.5, vig: 0.36, glow: '255,214,120' },
    { id: 'dia', sky: ['#2f8fe8', '#74c0f7', '#d6f0ff'], far: '#2f9a44', near: '#5cc45a', seat: ['#28468c', '#31549f'], dusk: 'rgba(8,24,84,.36)', lamp: 0, sun: 1, warm: 0.2, vig: 0.22, glow: '255,255,220' },
  ];
  function lookOf(info) { let h = 7; for (const p of info || []) for (const c of String((p && p.name) || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return LOOKS[h % 3]; }

  // ------------------------------------------------ césped: la misma perspectiva del partido, vista desde el centro
  const scale = (t) => 0.56 + 0.64 * t, depth = (t) => (0.56 * t + 0.32 * t * t) / 0.88 * H * 0.56, T0 = (TOP - 50 - TOP) / (BOTTOM - TOP), T1 = 1.62;
  let turf = null;
  function paintTurf(look, ice, q) {
    const wide = W + 2 * 330, cw = wide * scale(1.25) * q, ch = (depth(T1) - depth(T0)) * q, c = canvas(cw, ch), x = c.getContext('2d'), y0 = depth(T0);
    x.setTransform(q, 0, 0, q, cw / 2, -y0 * q); x.lineCap = 'round'; x.lineJoin = 'round';
    const at = (a, b) => { const t = (b - TOP) / (BOTTOM - TOP); return [(a - W / 2) * scale(t), depth(t), scale(t)]; };
    const poly = (pts, fill) => { x.fillStyle = fill; x.beginPath(); for (const [a, b] of pts) { const p = at(a, b); x.lineTo(p[0], p[1]); } x.fill(); };
    const box = (a, b, d, e, fill) => poly([[a, b], [d, b], [d, e], [a, e]], fill);
    const far = ice ? '#9fd3f0' : look.far, near = ice ? '#e4f6ff' : look.near, hw = cw / q, y1 = depth(T1);
    x.fillStyle = ice ? '#6fa9cf' : '#123b2a'; x.fillRect(-hw, y0, hw * 2, y1 - y0); // pista de fuera
    const g = x.createLinearGradient(0, y0, 0, depth(1.1)); g.addColorStop(0, far); g.addColorStop(1, near);
    box(LEFT - SIDE, TOP - BACK, RIGHT + SIDE, BOTTOM + 46, g);
    // Segado a cuadros: franjas a lo largo y a lo ancho.
    const n = 14, m = 6, cell = (RIGHT - LEFT) / n, tall = (BOTTOM - TOP) / m;
    for (let i = 0; i < n; i++) box(LEFT + cell * i, TOP, LEFT + cell * (i + 1), BOTTOM, i % 2 ? 'rgba(220,255,150,.13)' : 'rgba(0,40,14,.15)');
    for (let j = 0; j < m; j++) box(LEFT, TOP + tall * j, RIGHT, TOP + tall * (j + 1), j % 2 ? 'rgba(220,255,150,.05)' : 'rgba(0,40,14,.07)');
    box(LEFT - SIDE, TOP - BACK, RIGHT + SIDE, TOP, 'rgba(0,30,12,.2)'); box(LEFT - SIDE, BOTTOM, RIGHT + SIDE, BOTTOM + 46, 'rgba(0,30,12,.14)');
    const soft = (a, b, rx, ry, rgb, al) => { const p = at(a, b); x.save(); x.translate(p[0], p[1]); x.scale(rx * p[2], ry * p[2]); const r = x.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(' + rgb + ',' + al + ')'); r.addColorStop(1, 'rgba(' + rgb + ',0)'); x.fillStyle = r; x.fillRect(-1, -1, 2, 2); x.restore(); };
    if (!ice) { // zonas gastadas: delante de las porterías y en el centro
      for (const a of [LEFT + 24, RIGHT - 24]) { soft(a, MID, 46, 46, '150,120,60', 0.34); soft(a, MID, 26, 24, '140,105,55', 0.3); } soft(W / 2, MID, 62, 20, '150,130,60', 0.2);
      // Briznas: miles de trazos de tonos distintos, más grandes cuanto más cerca.
      for (const [col, seed] of [['rgba(205,255,150,.15)', 0], ['rgba(0,46,16,.18)', 1], ['rgba(255,255,190,.09)', 2], ['rgba(10,80,40,.2)', 3]]) {
        x.strokeStyle = col; for (let band = 0; band < 4; band++) { x.lineWidth = 0.8 + band * 0.25; x.beginPath(); for (let i = 0; i < 620; i++) { const k = i * 4 + seed + band * 9973, b = TOP - BACK + (BOTTOM + 46 - TOP + BACK) * (band + rnd(k)) / 4, p = at(LEFT - SIDE + rnd(k + 0.5) * (RIGHT - LEFT + SIDE * 2), b); x.moveTo(p[0], p[1]); x.lineTo(p[0] + (rnd(k + 0.3) - 0.5) * 3 * p[2], p[1] - (3 + rnd(k + 0.7) * 3.4) * p[2]); } x.stroke(); }
      }
    } else for (let i = 0; i < 60; i++) { const p = at(LEFT + rnd(i) * (RIGHT - LEFT), TOP + rnd(i + 0.4) * (BOTTOM - TOP)), a = rnd(i * 3) * 3; x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + Math.cos(a) * 46 * p[2], p[1] + Math.sin(a) * 12 * p[2]); x.stroke(); }
    x.save(); x.globalCompositeOperation = 'lighter'; for (const [a, b, r] of [[0.2, 0.32, 210], [0.8, 0.32, 210], [0.5, 0.6, 320]]) soft(LEFT + (RIGHT - LEFT) * a, TOP + (BOTTOM - TOP) * b, r, r * 0.42, look.glow, 0.2); x.restore();
    if (look.sun) poly([[LEFT - SIDE, TOP - BACK], [RIGHT + SIDE, TOP - BACK], [RIGHT + SIDE, TOP + 20], [RIGHT - 240, TOP + 46], [LEFT - SIDE, TOP + 26]], 'rgba(8,20,60,.2)'); // sombra de la tribuna
    // Líneas: cal blanca con un borde de hierba encima.
    const line = (pts) => { for (const [col, lw] of [['rgba(0,50,20,.24)', 5], [ice ? '#2b6fc4' : 'rgba(255,255,255,.93)', 3]]) { x.strokeStyle = col; for (let i = 1; i < pts.length; i++) { const p = at(...pts[i - 1]), r = at(...pts[i]), cut = Math.max(1, Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) / 60)); for (let j = 0; j < cut; j++) { const u = j / cut, v = (j + 1) / cut, e = at(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u), f = at(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * v, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * v); x.lineWidth = lw * (e[2] + f[2]) / 2; x.beginPath(); x.moveTo(e[0], e[1]); x.lineTo(f[0], f[1]); x.stroke(); } } } };
    const arc = (a, b, r, a0, a1, k) => { const pts = []; for (let i = 0; i <= k; i++) { const u = a0 + (a1 - a0) * i / k; pts.push([a + Math.cos(u) * r, b + Math.sin(u) * r]); } return pts; };
    line([[LEFT, TOP], [RIGHT, TOP], [RIGHT, BOTTOM], [LEFT, BOTTOM], [LEFT, TOP]]); line([[W / 2, TOP], [W / 2, BOTTOM]]); line(arc(W / 2, MID, 68, 0, TAU, 40));
    for (const [a, d] of [[LEFT, 1], [RIGHT, -1]]) { for (const [dx, dy] of [[134, 112], [54, 62]]) line([[a, MID - dy], [a + d * dx, MID - dy], [a + d * dx, MID + dy], [a, MID + dy]]); line(arc(a + d * 134, MID, 50, d > 0 ? -1 : Math.PI - 1, d > 0 ? 1 : Math.PI + 1, 12)); line(arc(a, TOP, 15, 0, d * Math.PI / 2, 6).map(([p, r]) => [d > 0 ? p : a - (p - a), TOP + Math.abs(r - TOP)])); line(arc(a, BOTTOM, 15, 0, Math.PI / 2, 6).map(([p, r]) => [a + d * (p - a), BOTTOM - (r - BOTTOM)])); }
    for (const a of [W / 2, LEFT + 100, RIGHT - 100]) { const p = at(a, MID); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(p[0], p[1], 4.4 * p[2], 2.4 * p[2], 0, 0, TAU); x.fill(); }
    // Delante, lo que se ve en el móvil: valla de espaldas y las cabezas de la primera fila.
    const f0 = at(0, BOTTOM + 46), f1 = at(0, BOTTOM + 62); x.fillStyle = '#0b1638'; x.fillRect(-hw, f0[1], hw * 2, y1 - f0[1]); x.fillStyle = '#1d3272'; x.fillRect(-hw, f0[1], hw * 2, f1[1] - f0[1]); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(-hw, f0[1], hw * 2, 2);
    for (let row = 0; row < 4; row++) { const y = f1[1] + 22 + row * 30; x.fillStyle = ['#16234f', '#111b40', '#0c1431', '#080e25'][row]; for (let i = 0; i < 76; i++) { const a = -hw / 2 + (i + (row % 2) / 2) * (hw / 74) + rnd(i + row * 99) * 5; x.beginPath(); x.arc(a, y, 10, 0, TAU); x.fill(); x.beginPath(); x.roundRect(a - 15, y + 8, 30, 40, 10); x.fill(); } }
    return { c, q, y0 };
  }
  function grass(ctx, o) {
    const k = ctx.getTransform ? Math.abs(ctx.getTransform().a) : 1, q = clamp(Math.ceil(o.K * k * 2) / 2, 1, 2), key = [o.look.id, o.ice, q].join(); if (!turf || turf.key !== key) { turf = paintTurf(o.look, o.ice, q); turf.key = key; }
    // La cámara se mueve de lado: cada franja se inclina lo justo, y juntas dan la perspectiva exacta.
    const { c, y0 } = turf, K = o.K, off = o.cv.cx - W / 2, rows = 26, cw = c.width / turf.q; ctx.save(); ctx.translate(o.VW / 2, o.yTop); const base = ctx.getTransform();
    for (let i = 0; i < rows; i++) {
      const ta = T0 + (T1 - T0) * i / rows, tb = T0 + (T1 - T0) * (i + 1) / rows, ya = depth(ta), yb = depth(tb), sa = -off * scale(ta), sb = -off * scale(tb), sh = (sb - sa) / (yb - ya); if (o.yTop + yb * K < 0 || o.yTop + ya * K > o.VH) continue;
      ctx.setTransform(base); ctx.transform(K, 0, sh * K, K, (sa - sh * ya) * K, 0); const sy = (ya - y0) * turf.q, hh = Math.min(c.height - sy, (yb - ya) * turf.q + 1.5); ctx.drawImage(c, 0, sy, c.width, hh, -cw / 2, ya, cw, hh / turf.q);
    }
    ctx.restore();
    const end = o.yTop + depth(T1) * K; if (end < o.VH) { ctx.fillStyle = '#080e25'; ctx.fillRect(0, end - 1, o.VW, o.VH - end + 1); }
  }

  // ------------------------------------------------ público: gente de verdad (camiseta, pelo, bufanda) guardada en tiras
  const SKIN = ['#f6d0ae', '#e0ac80', '#b97a4e', '#8a5734', '#5f3a22'], HAIR = ['#20140e', '#5a3419', '#c98a34', '#8b8f9c', '#111827', '#a63d1e'], PX = 2, CELL = 24, TALL = 34, MANY = 48;
  let fans = null;
  function fan(x, i, up, cols) {
    const r = rnd(i * 3.7), col = r < 0.38 ? cols[0] : r < 0.76 ? cols[1] : r < 0.86 ? '#eef2ff' : ['#ff8f4d', '#33405f', '#7fd0ff'][i % 3], skin = SKIN[Math.floor(rnd(i * 5.1) * 5)], hair = HAIR[Math.floor(rnd(i * 7.3) * 6)], y = up ? 15 : 18;
    x.lineCap = 'round'; x.strokeStyle = skin; x.lineWidth = 3.2; x.beginPath(); if (up) { x.moveTo(5, y + 7); x.lineTo(3.4, y - 8); x.moveTo(19, y + 7); x.lineTo(20.6, y - 8); } else { x.moveTo(5.2, y + 8); x.lineTo(7, y + 15); x.moveTo(18.8, y + 8); x.lineTo(17, y + 15); } x.stroke();
    x.fillStyle = col; x.beginPath(); x.roundRect(5, y + 3.6, 14, 20, 5); x.fill(); x.fillStyle = 'rgba(0,0,30,.2)'; x.fillRect(14, y + 5, 5, 18); if (i % 4 === 0) { x.fillStyle = '#fff'; x.fillRect(6, y + 4.6, 12, 2.6); x.fillStyle = cols[i % 8 ? 0 : 1]; x.fillRect(9, y + 4.6, 2.6, 9); }
    x.fillStyle = skin; x.beginPath(); x.arc(12, y - 1.4, 5.4, 0, TAU); x.fill(); x.fillStyle = hair; x.beginPath(); x.arc(12, y - 2.4, 5.7, Math.PI, TAU); x.fill(); if (i % 5 === 0) { x.fillStyle = cols[i % 2]; x.fillRect(5.6, y - 5, 13, 2.6); }
    x.fillStyle = '#1a1420'; x.fillRect(9.4, y - 1.6, 1.3, 1.5); x.fillRect(13.4, y - 1.6, 1.3, 1.5); if (up) { x.beginPath(); x.arc(12, y + 1.4, 1.5, 0, Math.PI); x.fill(); }
  }
  function crowdOf(cols) {
    const key = cols.join(); if (fans && fans.key === key) return fans; const c = canvas(CELL * MANY * PX, TALL * 4 * PX), x = c.getContext('2d');
    for (let row = 0; row < 4; row++) for (let i = 0; i < MANY; i++) { x.setTransform(PX, 0, 0, PX, i * CELL * PX, row * TALL * PX); const id = i + (row >> 1) * 61; fan(x, id, row % 2 === 1, cols); }
    return (fans = { c, key });
  }
  function stadium(ctx, o) {
    const { VW, VH, K, horizon, look, t, cheer, cols } = o, sky = ctx.createLinearGradient(0, 0, 0, horizon); look.sky.forEach((c, i) => sky.addColorStop([0, 0.55, 1][i], c)); ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);
    const crowd = crowdOf(cols), step = 17 * K, size = step / 20, rw = CELL * MANY * size * 0.86, rh = TALL * size, top = horizon - 30 * K, par = o.cv.cx - W / 2;
    const rows = Math.min(30, Math.ceil((top + 20) / step) + 1);
    for (let r = rows - 1; r >= 0; r--) { // de arriba abajo, para que cada fila tape los pies de la de atrás
      const y = top - r * step - (r > 5 ? 20 * K : 0), yy = y + 6 * K; ctx.fillStyle = look.seat[r % 2]; ctx.fillRect(0, yy - step * 0.55, VW, step * 1.1 + 1);
      const hop = calm ? 0 : Math.abs(Math.sin(t * (2.2 + cheer * 6) + r * 1.7)) * (0.9 + cheer * 7) * K, wild = cheer > 0.15 || rnd(r + Math.floor(t * 0.7) * 3) < 0.2, src = ((r % 2) * 2 + (wild && (calm || Math.sin(t * 7 + r) > -0.3) ? 1 : 0)) * TALL * PX;
      let x = -((par * (0.34 + 0.012 * r) * K + r * 37 * K) % rw); if (x > 0) x -= rw; for (; x < VW; x += rw) ctx.drawImage(crowd.c, 0, src, crowd.c.width, TALL * PX, x, yy - rh * 0.8 - hop, rw, rh);
      if (r === 6) { const fy = top - 5.55 * step - 20 * K; ctx.fillStyle = '#0a1742'; ctx.fillRect(0, fy - 4 * K, VW, 20 * K); ctx.fillStyle = cheer > 0.1 ? o.goalCol : '#7fd0ff'; ctx.fillRect(0, fy + 13 * K, VW, 2.4 * K); ctx.fillRect(0, fy - 4 * K, VW, 1.4 * K); }
    }
    const shade = ctx.createLinearGradient(0, 0, 0, horizon); shade.addColorStop(0, look.dusk); shade.addColorStop(1, 'rgba(3,6,36,0)'); ctx.fillStyle = shade; ctx.fillRect(0, 0, VW, horizon);
    // Banderas de los dos equipos.
    for (let i = 0; i < 4; i++) { const fx = VW / 2 + ((i - 1.5) * 250 - par * 0.4) * K, fy = top - (1.3 + (i % 2) * 1.2) * step, w = 46 * K, h = 26 * K, col = cols[i < 2 ? 0 : 1], sway = calm ? 0.2 : Math.sin(t * 2.4 + i) * 0.24; if (fx < -80 || fx > VW + 80) continue; ctx.save(); ctx.translate(fx, fy); ctx.rotate(sway); ctx.strokeStyle = '#d8deee'; ctx.lineWidth = 2 * K; ctx.beginPath(); ctx.moveTo(0, 10 * K); ctx.lineTo(0, -44 * K); ctx.stroke(); for (const [a, b, c] of [[0, 1, col], [0.36, 0.64, '#fff']]) { ctx.fillStyle = c; ctx.beginPath(); for (let j = 0; j <= 8; j++) ctx.lineTo(j / 8 * w, -44 * K + h * a + Math.sin(t * 7 + j * 0.9 + i) * 3 * K * j / 8); for (let j = 8; j >= 0; j--) ctx.lineTo(j / 8 * w, -44 * K + h * b + Math.sin(t * 7 + j * 0.9 + i) * 3 * K * j / 8); ctx.fill(); } ctx.restore(); }
    if (!calm && window.R && R.opts.flash) for (let i = 0; i < 10; i++) { const n = Math.floor(t * 1.6 + i * 0.37), u = (t * 1.6 + i * 0.37) % 1; if (u > 0.14 || rnd(n * 3 + i) > 0.3 + cheer) continue; ctx.fillStyle = 'rgba(255,255,255,' + (1 - u / 0.14) + ')'; ctx.beginPath(); ctx.arc(rnd(n + i * 13) * VW, top - rnd(n * 7 + i) * 90 * K, 4.5 * K, 0, TAU); ctx.fill(); }
  }
  // Vallas luminosas: al fondo el nombre va pasando; en los goles, todo se pone del color de quien marca.
  function boards(ctx, o) {
    const { proj, K, t, cheer } = o, a = proj(LEFT - SIDE, TOP - BACK), b = proj(RIGHT + SIDE, TOP - BACK), h = 25 * K, goal = cheer > 0.05, blink = goal && Math.sin(t * 22) > 0;
    const g = ctx.createLinearGradient(0, a.y - h, 0, a.y); g.addColorStop(0, goal ? o.goalCol : '#1246c4'); g.addColorStop(1, goal ? o.goalCol : '#071a56'); ctx.fillStyle = g; ctx.fillRect(a.x, a.y - h, b.x - a.x, h);
    ctx.save(); ctx.beginPath(); ctx.rect(a.x, a.y - h, b.x - a.x, h); ctx.clip(); ctx.font = 'italic 800 ' + Math.round(19 * K) + 'px "Barlow Condensed",Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const gap = 150 * K, roll = calm ? 0 : (t * 26 * K) % (gap * 2), word = goal ? '¡GOOOL!' : 'HOOPSTARS';
    for (let x = a.x - gap * 2 + roll, i = 0; x < b.x + gap; x += gap, i++) { if (x < -gap || x > o.VW + gap) continue; ctx.fillStyle = goal ? (blink ? '#fff' : '#ffe27a') : i % 2 ? '#ffe27a' : '#fff'; ctx.fillText(word, x, a.y - h * 0.48); } ctx.restore();
    ctx.fillStyle = goal ? '#fff' : '#9fe0ff'; ctx.fillRect(a.x, a.y - h, b.x - a.x, 1.6 * K); ctx.fillStyle = 'rgba(0,12,10,.3)'; ctx.fillRect(a.x, a.y, b.x - a.x, 3 * K);
  }
  function sides(ctx, o) {
    const { proj, VW, t, cheer, cols, look } = o, crowd = crowdOf(cols);
    for (const side of [-1, 1]) {
      const edge = side < 0 ? LEFT - SIDE : RIGHT + SIDE, a = proj(edge, TOP - BACK), b = proj(edge, BOTTOM + 46); if (side < 0 ? Math.max(a.x, b.x) < -10 : Math.min(a.x, b.x) > VW + 10) continue;
      const wall = (x0, z0, x1, z1, fill) => { const p = proj(x0, TOP - BACK), q = proj(x0, BOTTOM + 46), r = proj(x1, BOTTOM + 46), s = proj(x1, TOP - BACK); ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(p.x, p.y - z0 * p.sc); ctx.lineTo(q.x, q.y - z0 * q.sc); ctx.lineTo(r.x, r.y - z1 * r.sc); ctx.lineTo(s.x, s.y - z1 * s.sc); ctx.fill(); };
      const far = edge + side * 400; wall(edge, 0, far, 420, look.seat[0]); // cuerpo de la grada, sin huecos
      for (let tier = 7; tier >= 0; tier--) {
        const x = edge + side * (14 + tier * 27), z = 24 + tier * 23; wall(x, z - 11, x + side * 27, z - 11, look.seat[tier % 2]); wall(x, z - 34, x, z - 11, 'rgba(0,0,20,.34)');
        for (let gy = TOP - BACK + 6 + (tier % 2) * 9, i = 0; gy <= BOTTOM + 40; gy += 18, i++) {
          const p = proj(x + side * 10, gy), w = 21 * p.sc; if (p.x < -w || p.x > VW + w) continue; const id = (i * 7 + tier * 13 + (side + 1) * 5) % MANY, hop = calm ? 0 : Math.abs(Math.sin(t * (2.4 + cheer * 6) + i + tier)) * (0.8 + cheer * 8) * p.sc, up = cheer > 0.15 ? Math.sin(t * 8 + i * 2) > -0.5 : rnd(id + Math.floor(t * 0.6) * 5) < 0.1;
          ctx.drawImage(crowd.c, id * CELL * PX, (up ? 1 : 0) * TALL * PX, CELL * PX, TALL * PX, p.x - w / 2, p.y - z * p.sc - w * 0.72 - hop, w, w * TALL / CELL);
        }
      }
      // Valla del lateral: bloques de luz que corren hacia la portería.
      const n = 12, run = calm ? 0 : t * 1.6; for (let i = 0; i < n; i++) { const y0 = TOP - BACK + (BOTTOM + 46 - TOP + BACK) * i / n, y1 = TOP - BACK + (BOTTOM + 46 - TOP + BACK) * (i + 1) / n, p = proj(edge, y0), q = proj(edge, y1), on = Math.floor(i + run) % 4; ctx.fillStyle = cheer > 0.05 ? (on % 2 ? '#fff' : o.goalCol) : ['#0b2f9a', '#1551d6', '#0b2f9a', cols[side < 0 ? 0 : 1]][on]; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x + 0.5, q.y + 0.5); ctx.lineTo(q.x + 0.5, q.y - 21 * q.sc); ctx.lineTo(p.x, p.y - 21 * p.sc); ctx.fill(); }
      ctx.strokeStyle = 'rgba(190,235,255,.85)'; ctx.lineWidth = 1.5 * o.K; ctx.beginPath(); ctx.moveTo(a.x, a.y - 21 * a.sc); ctx.lineTo(b.x, b.y - 21 * b.sc); ctx.stroke();
    }
    for (const [x, y] of [[LEFT, TOP], [RIGHT, TOP], [LEFT, BOTTOM], [RIGHT, BOTTOM]]) { const p = proj(x, y), h = 42 * p.sc, w = 15 * p.sc; if (p.x < -40 || p.x > VW + 40) continue; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.2 * p.sc; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke(); const s = calm ? 0 : Math.sin(t * 5 + x) * 3 * p.sc; ctx.fillStyle = '#ff4d5e'; ctx.beginPath(); ctx.moveTo(p.x, p.y - h); ctx.quadraticCurveTo(p.x + w * 0.5, p.y - h + s, p.x + w, p.y - h + 5 * p.sc + s); ctx.lineTo(p.x, p.y - h + 11 * p.sc); ctx.fill(); }
  }
  // Focos en lo alto y su luz sobre el campo; de día, sol.
  function lamps(ctx, o) {
    const { VW, horizon, look } = o; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (look.lamp) for (const fx of [70, 250, VW - 250, VW - 70]) { const dir = fx < VW / 2 ? 1 : -1, g = ctx.createRadialGradient(fx, 18, 2, fx, 18, 58); g.addColorStop(0, 'rgba(255,252,230,' + 0.9 * look.lamp + ')'); g.addColorStop(1, 'rgba(255,252,230,0)'); ctx.fillStyle = g; ctx.fillRect(fx - 58, -40, 116, 116); const b = ctx.createLinearGradient(fx, 18, fx, horizon + 150); b.addColorStop(0, 'rgba(255,250,220,' + 0.2 * look.lamp + ')'); b.addColorStop(1, 'rgba(255,250,220,0)'); ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(fx - 8, 18); ctx.lineTo(fx + 8, 18); ctx.lineTo(fx + dir * 170, horizon + 150); ctx.lineTo(fx - dir * 40, horizon + 150); ctx.fill(); }
    if (look.sun) { const g = ctx.createRadialGradient(VW * 0.86, 0, 10, VW * 0.86, 0, VW * 0.62); g.addColorStop(0, look.id === 'tarde' ? 'rgba(255,190,110,.5)' : 'rgba(255,250,215,.34)'); g.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, o.VH * 0.8); }
    ctx.restore();
  }

  // ------------------------------------------------ portería: postes redondos y red de verdad, con fondo, techo y lados
  const GOAL = { h: 122, low: 50, top: 24 };
  function goal(ctx, o, dir, front) {
    const { proj, goalA, goalB } = o, gx = dir < 0 ? LEFT : RIGHT, D = window.Detail, P = (d, y, z) => { const p = proj(gx + dir * d, y); return [p.x, p.y - z * p.sc, p.sc]; }, near = P(0, goalB, 0), far = P(0, goalA, 0); if (Math.min(near[0], far[0]) > o.VW + 120 || Math.max(near[0], far[0]) < -120) return;
    const mesh = (f, nu, nv, sub) => { ctx.beginPath(); for (let i = 0; i <= nu; i++) for (let j = 0; j <= sub; j++) { const p = f(i / nu, j / sub); if (j) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } for (let i = 0; i <= nv; i++) for (let j = 0; j <= sub; j++) { const p = f(j / sub, i / nv); if (j) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } ctx.stroke(); };
    const deep = (v) => GOAL.low + (GOAL.top - GOAL.low) * v, side = (y) => (u, v) => P(deep(v) * u, y, GOAL.h * v), face = (f, fill) => { ctx.fillStyle = fill; ctx.beginPath(); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = f(u, v); ctx.lineTo(p[0], p[1]); } ctx.fill(); };
    const post = (a, b, w) => { for (const [c, k, dx] of [['#8f9bb8', 1, 0], ['#ffffff', 0.72, -0.1]]) { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(a[0] + w * dx, a[1]); ctx.lineTo(b[0] + w * dx, b[1]); ctx.stroke(); } };
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const w = 6.4;
    if (!front) {
      const push = (u, v) => (D ? D.goalPush(dir, u, v) : 0), bent = push(0.5, 0.4) || push(0.2, 0.4) || push(0.8, 0.4), back = (u, v) => P(deep(v) + push(u, v) * 0.9, goalA + (goalB - goalA) * u, GOAL.h * v), roof = (u, v) => P(GOAL.top * v, goalA + (goalB - goalA) * u, GOAL.h - Math.sin(Math.PI * v) * 2);
      ctx.fillStyle = 'rgba(0,16,24,.2)'; ctx.beginPath(); for (const p of [far, near, P(GOAL.low, goalB, 0), P(GOAL.low, goalA, 0)]) ctx.lineTo(p[0], p[1]); ctx.fill();
      face(side(goalA), 'rgba(226,240,255,.07)'); face(back, 'rgba(226,240,255,.1)'); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.34)'; mesh(side(goalA), 5, 9, 1); ctx.strokeStyle = 'rgba(255,255,255,.46)'; mesh(back, 14, 10, bent ? 8 : 1); ctx.strokeStyle = 'rgba(255,255,255,.3)'; mesh(roof, 14, 3, 1);
      ctx.strokeStyle = 'rgba(214,224,244,.9)'; ctx.lineWidth = 2.4 * far[2]; ctx.beginPath(); for (const y of [goalA, goalB]) { const p = P(GOAL.top, y, GOAL.h), q = P(GOAL.low, y, 0), r = P(0, y, GOAL.h); ctx.moveTo(r[0], r[1]); ctx.lineTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } const r0 = P(GOAL.top, goalA, GOAL.h), r1 = P(GOAL.top, goalB, GOAL.h), s0 = P(GOAL.low, goalA, 0), s1 = P(GOAL.low, goalB, 0); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      post(far, P(0, goalA, GOAL.h), w * far[2]);
    } else {
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.36)'; mesh(side(goalB), 5, 9, 1); post(P(0, goalA, GOAL.h), P(0, goalB, GOAL.h), w * (near[2] + far[2]) / 2); post(near, P(0, goalB, GOAL.h), w * near[2]);
    }
    ctx.restore();
  }

  // ------------------------------------------------ balón: los doce pentágonos de un balón de verdad, rodando de verdad
  const PHI = (1 + Math.sqrt(5)) / 2, SPOTS = []; for (const a of [-1, 1]) for (const b of [-PHI, PHI]) for (const p of [[0, a, b], [a, b, 0], [b, 0, a]]) { const l = Math.hypot(...p); SPOTS.push(p.map((v) => v / l)); }
  const spin = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], x: null, y: 0, kick: 0 };
  function roll(x, y, r) { // gira lo que avanza
    if (spin.x == null || Math.hypot(x - spin.x, y - spin.y) > 120) { spin.x = x; spin.y = y; return; } const dx = x - spin.x, dy = y - spin.y, d = Math.hypot(dx, dy); spin.x = x; spin.y = y; if (d < 0.02) return; const a = d / r * 0.62, ux = -dy / d, uy = dx / d, c = Math.cos(a), s = Math.sin(a), k = 1 - c, R0 = [c + ux * ux * k, ux * uy * k, uy * s, ux * uy * k, c + uy * uy * k, -ux * s, -uy * s, ux * s, c], m = spin.m, n = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n.push(R0[i * 3] * m[j] + R0[i * 3 + 1] * m[3 + j] + R0[i * 3 + 2] * m[6 + j]); spin.m = n;
  }
  function ball(ctx, x, y, r) {
    const m = spin.m; ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fbfdff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = '#1b2436'; ctx.strokeStyle = 'rgba(40,52,80,.55)'; ctx.lineWidth = Math.max(0.6, r * 0.09);
    for (const s of SPOTS) {
      const px = m[0] * s[0] + m[1] * s[1] + m[2] * s[2], py = m[3] * s[0] + m[4] * s[1] + m[5] * s[2], pz = m[6] * s[0] + m[7] * s[1] + m[8] * s[2]; if (pz < -0.25) continue; const a = Math.atan2(py, px), flat = Math.max(0.12, pz); ctx.save(); ctx.translate(px * r, py * r); ctx.rotate(a); ctx.scale(flat, 1); ctx.beginPath(); for (let i = 0; i < 5; i++) { const b = i * TAU / 5; ctx.lineTo(Math.cos(b) * r * 0.36, Math.sin(b) * r * 0.36); } ctx.closePath(); ctx.fill(); ctx.beginPath(); for (let i = 0; i < 5; i++) { const b = i * TAU / 5; ctx.moveTo(Math.cos(b) * r * 0.36, Math.sin(b) * r * 0.36); ctx.lineTo(Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62); } ctx.stroke(); ctx.restore();
    }
    ctx.restore(); const g = ctx.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(14,26,76,.46)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#1c2633'; ctx.lineWidth = 1.1; ctx.stroke(); ctx.restore();
  }

  // ------------------------------------------------ gestos y briznas que saltan
  const acts = new Map(), bits = [], wait = []; let clock = 0;
  const act = (id, kind, last, dir) => acts.set(id, { kind, at: clock, last, dir: dir || 1 });
  function doing(id, kind) { const a = acts.get(id); if (!a || a.kind !== kind) return null; const u = (clock - a.at) / a.last; return u >= 0 && u < 1 ? { u, dir: a.dir } : null; }
  // Los avisos del partido se guardan y se gastan al dibujar, que es cuando se sabe dónde está cada uno.
  function onEvent(e) { if (wait.length < 20) wait.push(e); }
  function spray(x, y, n, vx, mud) { if (calm || bits.length > 160) return; for (let i = 0; i < n; i++) bits.push({ x, y, z: 2, vx: vx * (0.2 + Math.random()) + (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 60, vz: 50 + Math.random() * 120, t: 0, life: 0.4 + Math.random() * 0.35, r: 1.6 + Math.random() * 2, c: i % 4 === 3 && mud ? '#7a5a30' : i % 2 ? '#8fe06a' : '#2c8c3c' }); }
  function update(s, dt) {
    if (s.t < clock - 0.5) { acts.clear(); bits.length = 0; } clock = s.t || 0; roll(s.b.x, s.b.y, 7.5);
    for (const e of wait.splice(0)) {
      const p = s.p[e.p], f = p ? p.f || 1 : 1;
      if (e.e === 'steal' && p) { act(e.p, 'slide', 0.42); act(e.target, 'trip', 0.45); spray(p.x + f * 16, p.y, 16, f * 130, true); }
      else if (e.e === 'shot' && p) spray(p.x + f * 14, p.y + 4, e.special ? 26 : 10, f * 120, true);
      else if (e.e === 'goal_save') { const k = (s.keepers || []).find((q) => q.side === e.side); if (k) { if (!doing('k' + e.side, 'dive')) act('k' + e.side, 'dive', 0.62, s.b.y > k.y ? 1 : -1); spray(k.x, k.y, 12, e.side ? -90 : 90, true); } }
      else if (e.e === 'score') { acts.set('goal', { kind: 'goal', at: clock, last: 2, dir: 1 }); }
    }
    // El portero se tira cuando el balón le llega con fuerza: es un gesto, parar o no lo sigue decidiendo el partido.
    if (s.ph === 'play' && !s.pn && s.b.owner < 0) for (const k of s.keepers || []) { const v = s.b.vx, to = k.side ? 1 : -1, gap = (k.x - s.b.x) * to; if (v * to > 300 && gap > 0 && gap / (v * to) < 0.24 && !doing('k' + k.side, 'dive')) { const y = s.b.y + s.b.vy * gap / (v * to); if (Math.abs(y - k.y) < 90) act('k' + k.side, 'dive', 0.62, y > k.y ? 1 : -1); } }
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.life) { bits.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(0, b.z + b.vz * dt); b.vz -= 420 * dt; }
    if (!s.pn && s.ph === 'play') for (const p of s.p.slice(0, 8)) if (Math.hypot(p.vx, p.vy) > 190 && Math.random() < dt * 9) spray(p.x - p.f * 8, p.y, 1, -p.f * 50);
  }
  function particles(ctx, proj) { for (const b of bits) { const p = proj(b.x, b.y); ctx.globalAlpha = 1 - b.t / b.life; ctx.fillStyle = b.c; ctx.fillRect(p.x - b.r * p.sc / 2, p.y - b.z * p.sc, b.r * p.sc, b.r * p.sc * 1.5); } ctx.globalAlpha = 1; }
  const ease = (u) => u * u * (3 - 2 * u);
  // Postura de cada jugador: devuelve lo que hay que pedirle al dibujo y cuánto girar o mover el muñeco.
  function gesture(s, e, sprite) {
    const o = { dx: 0, dy: 0, up: 0, rot: 0, opt: {} }, f = sprite.f, id = e.kind === 'keeper' ? 'k' + e.side : e.i;
    if (e.kind === 'keeper') {
      const d = doing(id, 'dive'); if (d) { const k = ease(Math.min(1, d.u / 0.4)), fall = ease(clamp((d.u - 0.45) / 0.3, 0, 1)), rise = d.u > 0.86 ? ease((d.u - 0.86) / 0.14) : 0; o.up = Math.sin(Math.min(1, d.u / 0.72) * Math.PI) * 30; o.rot = f * -d.dir * (d.dir > 0 ? 1.72 : 1.05) * k * (1 - rise); o.dy = d.dir * 32 * k * (1 - rise); o.up -= fall * 2; o.opt.hands = [[16, -116], [-6, -114]]; o.opt.legs = [0.5 * k, -0.35 * k]; o.pivot = 34; } else if (s.ph === 'play' && !s.pn) { const near = Math.abs(s.b.x - e.x) < 330; if (near) { o.opt.squat = 0.42; o.opt.hands = [[25, -62], [-23, -62]]; } }
      o.opt.gloves = true; if (s.ph === 'scored' && s.lg && s.p[s.lg.i] && !o.rot) o.opt.mood = s.p[s.lg.i].side === e.side ? 'joy' : 'sad'; return o;
    }
    const slide = doing(id, 'slide'), trip = doing(id, 'trip');
    if (slide) { const k = ease(Math.min(1, slide.u / 0.25)) * (1 - ease(clamp((slide.u - 0.68) / 0.32, 0, 1))); o.rot = -f * 1.02 * k; o.pivot = 10; o.dx = f * 12 * k; o.up = -3 * k; o.opt.legs = [0.3 + 0.55 * k, -0.3 - 0.35 * k]; o.opt.hands = [[18, -74], [-34, -60]]; sprite.vx = 0; sprite.ss = null; }
    else if (trip) { const k = Math.sin(trip.u * Math.PI); o.rot = f * 0.42 * k; o.up = k * 6; o.opt.hands = [[30, -70 - k * 20], [-26, -84]]; }
    else if (sprite.ss && e.p.kk !== 3) { const k = Math.sin(clamp(sprite.ss.t / 0.72, 0, 1) * Math.PI); o.rot = -f * 0.2 * k; o.opt.hands = [[-16 - 8 * k, -62], [30, -78 - 10 * k]]; }
    if (s.ph === 'scored' && s.lg && s.p[s.lg.i]) { // quien marca corre a la esquina con los brazos abiertos; los suyos saltan y los otros se lamentan
      const mine = s.p[s.lg.i].side === e.p.side, u = clamp(1.05 - (s.pt || 0), 0, 1.05);
      if (e.i === s.lg.i && !calm) { o.dx = (e.p.side === 0 ? 1 : -1) * 60 * u; o.dy = 74 * u; sprite.f = e.p.side === 0 ? 1 : -1; sprite.vx = sprite.f * 210; sprite.ss = null; o.rot = sprite.f * 0.06 + Math.sin(u * 9) * 0.07; o.opt.hands = [[36, -82], [-36, -82]]; } else if (!sprite.ss) { o.opt.mood = mine ? 'joy' : 'sad'; sprite.vx = 0; }
    }
    return o;
  }
  // Balón conducido: lo toca y lo persigue, en vez de llevarlo pegado al pie.
  function touch(s) { const p = s.p[s.b.owner]; if (!p || calm) return 0; const v = Math.hypot(p.vx, p.vy); return v < 50 ? 0 : (p.f || 1) * Math.abs(Math.sin((p.x + p.y * 0.7) * 0.055)) * 11 * Math.min(1, v / 190); }
  const streak = [];
  function shotTrail(ctx, s, p, r, K) { // estela blanca de un chut fuerte
    const fast = s.b.owner < 0 && !s.b.sp && Math.hypot(s.b.vx, s.b.vy) > 400; if (fast) { streak.push([p.x, p.y]); if (streak.length > 9) streak.shift(); } else streak.length = Math.max(0, streak.length - 2); if (streak.length < 3) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; for (let i = 1; i < streak.length; i++) { const u = i / streak.length; if (Math.hypot(streak[i][0] - streak[i - 1][0], streak[i][1] - streak[i - 1][1]) > 140 * K) continue; ctx.strokeStyle = 'rgba(220,240,255,' + 0.34 * u + ')'; ctx.lineWidth = r * 1.7 * u; ctx.beginPath(); ctx.moveTo(...streak[i - 1]); ctx.lineTo(...streak[i]); ctx.stroke(); } ctx.restore();
  }
  window.FootArt = { LOOKS, lookOf, grass, stadium, boards, sides, lamps, goal, ball, onEvent, update, particles, gesture, touch, shotTrail, SIDE, BACK };
})();
