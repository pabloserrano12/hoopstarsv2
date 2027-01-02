/* Luz: da volumen y reflejo a los jugadores, haces de foco, resplandor y color de cine. Lo usan los tres deportes y la portada.
   Light.level: 2 todo, 1 sin resplandor, 0 como antes. En automático baja solo si el dispositivo no llega. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || !window.R) return;
  const TAU = Math.PI * 2, FLOOR = Sim.FLOOR, H = Sim.H, W = Sim.W, make = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; return { c, x: c.getContext('2d') }; };
  // Ningún lienzo de trabajo baja de 256 de lado: los más pequeños los lleva el procesador y traerlos de la gráfica en cada fotograma lo frena todo.
  const sets = [], b1 = make(), b2 = make(), b3 = make(), rays = make(), hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // rim: contraluz; top: luz de arriba; low: sombra de abajo; shine: cuánto refleja el suelo; bloom, warm y vig: acabado de la imagen
  const MOODS = {
    menu: { rim: '#eaf6ff', top: 'rgba(255,250,232,.2)', low: 'rgba(14,16,86,.3)', shine: 0, bloom: 0.34, warm: 0.2, vig: 0.34 },
    arena: { rim: '#fff3d2', top: 'rgba(255,246,220,.24)', low: 'rgba(10,12,74,.36)', shine: 0.36, bloom: 0.6, warm: 0.3, vig: 0.46, beam: '255,246,214' },
    rooftop: { rim: '#ff8fd6', top: 'rgba(140,220,255,.2)', low: 'rgba(24,4,70,.42)', shine: 0.32, bloom: 0.8, warm: 0.12, vig: 0.5, beam: '160,130,255' },
    space: { rim: '#a8fff2', top: 'rgba(190,220,255,.2)', low: 'rgba(8,4,70,.42)', shine: 0.34, bloom: 0.8, warm: 0.08, vig: 0.5, beam: '130,220,255' },
    volcano: { rim: '#ffb45a', top: 'rgba(255,170,90,.18)', low: 'rgba(60,6,10,.42)', shine: 0.16, bloom: 0.75, warm: 0.36, vig: 0.52, beam: '255,130,50' },
    street: { rim: '#ffd9a0', top: 'rgba(255,226,170,.22)', low: 'rgba(30,10,80,.34)', shine: 0.12, bloom: 0.42, warm: 0.42, vig: 0.42, beam: '255,206,130' },
    beach: { rim: '#ffe0a0', top: 'rgba(255,214,140,.22)', low: 'rgba(90,20,60,.3)', shine: 0, bloom: 0.42, warm: 0.4, vig: 0.34 },
    volley: { rim: '#fff2c0', top: 'rgba(255,240,190,.24)', low: 'rgba(40,20,90,.28)', shine: 0, bloom: 0.3, warm: 0.34, vig: 0.24 },
    football: { rim: '#eaf6ff', top: 'rgba(240,250,255,.24)', low: 'rgba(4,20,60,.36)', shine: 0, bloom: 0.5, warm: 0.14, vig: 0.46 },
  };
  const api = { level: 2, auto: true, mood: MOODS.menu, use, finish, air, beams, weak: () => weak(), count: 0, was: 0, frame: 0, tick() { if (!api.frame && api.auto && api.level > 1 && weak()) api.level = 1; api.frame++; api.was = api.count; api.count = 0; api.mood = MOODS.menu; api.shine = 0; }, shine: 0 };
  // Si este aparato no llega, se recuerda unos días para no empezar cada vez a tirones.
  const SAVE = 'hoopstars.luz'; try { const q = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (q && Date.now() - q.at < 3 * 864e5) api.level = Math.max(0, Math.min(2, q.l | 0)); } catch (e) { /* de serie */ }
  api.drop = (l) => { api.level = l; try { localStorage.setItem(SAVE, JSON.stringify({ l, at: Date.now() })); } catch (e) { /* sin guardar */ } };
  let lit = -1;
  function use(id, mode) { const m = MOODS[id] || MOODS.arena; api.mood = m; api.shine = mode === 'ice' ? 0.5 : m.shine; return m; }
  const fit = (o, w, h) => { if (o.c.width < w || o.c.height < h) { const up = (v) => Math.ceil((v + 40) / 128) * 128; if (o.c.width < w) o.c.width = up(w); if (o.c.height < h) o.c.height = up(h); } o.x.setTransform(1, 0, 0, 1, 0, 0); o.x.globalCompositeOperation = 'source-over'; o.x.globalAlpha = 1; if (weak()) o.x.clearRect(0, 0, w + 2, h + 2); else o.x.clearRect(0, 0, o.c.width, o.c.height); }; // con gráfica, borrar el lienzo ENTERO evita que guarde una copia de lo anterior
  // Sin tarjeta gráfica todo lo pinta el procesador: ahí leer píxeles es gratis y pintar de más, carísimo (con gráfica es justo al revés).
  let slowGpu = null; function weak() { if (slowGpu === null) { try { const c = document.createElement('canvas'), g = c.getContext('webgl', { failIfMajorPerformanceCaveat: true }); slowGpu = !g; const e = g && g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (e) { slowGpu = false; } } return slowGpu; }
  function around(x, sw, sh, tx, ty, w, h) {
    const d = x.getImageData(0, 0, sw, sh).data; let x0 = sw, x1 = -1, y0 = sh, y1 = -1; for (let j = 0, i = 3; j < sh; j++) for (let q = 0; q < sw; q++, i += 4) if (d[i]) { if (q < x0) x0 = q; if (q > x1) x1 = q; if (j < y0) y0 = j; if (j > y1) y1 = j; } if (x1 < 0) return null;
    const l = Math.max(0, Math.floor((x0 - 2) * tx)), u = Math.max(0, Math.floor((y0 - 2) * ty)); return [l, u, Math.min(w, Math.ceil((x1 + 3) * tx)) - l, Math.min(h, Math.ceil((y1 + 3) * ty)) - u];
  }

  // El jugador se dibuja aparte, se ilumina siguiendo su silueta y se pone en su sitio.
  const paint = R.drawPlayer;
  R.drawPlayer = function (ctx, p, info, t, opt) {
    opt = opt || {}; api.count++;
    if (!api.level || api.was > 14 || !ctx.getTransform || (p.ss && p.ss.k !== 'soccer')) return paint(ctx, p, info, t, opt);
    const size = (info.boss ? 1.5 : 1) * (info.size || 1), m = ctx.getTransform(), bw = 118 * size, y0 = p.y - 205 * size, y1 = p.y + 30, pts = [[p.x - bw, y0], [p.x + bw, y0], [p.x - bw, y1], [p.x + bw, y1]].map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]);
    const X = Math.floor(Math.min(...pts.map((q) => q[0]))), Y = Math.floor(Math.min(...pts.map((q) => q[1]))), w = Math.ceil(Math.max(...pts.map((q) => q[0]))) - X, h = Math.ceil(Math.max(...pts.map((q) => q[1]))) - Y, k = Math.hypot(m.c, m.d);
    if (w < 24 || h < 24 || w > 1800 || h > 1800 || k < 0.32) return paint(ctx, p, info, t, opt);
    if (X > ctx.canvas.width || Y > ctx.canvas.height || X + w < 0 || Y + h < 0) return paint(ctx, p, info, t, opt);
    if (!opt.noShadow) { // sombra blanda en el suelo
      const far = Math.max(0, FLOOR - p.y), s = (info.size || 1) * Math.max(0.45, 1 - far / 260); ctx.save(); ctx.translate(p.x + 5 + far * 0.06, FLOOR + 2); ctx.scale(1, 0.2); const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 40 * s); g.addColorStop(0, 'rgba(3,4,26,' + 0.62 * s + ')'); g.addColorStop(0.5, 'rgba(3,4,26,' + 0.34 * s + ')'); g.addColorStop(1, 'rgba(3,4,26,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 40 * s, 0, TAU); ctx.fill(); ctx.restore();
    }
    // Cada jugador tiene sus lienzos y se escribe lo menos posible en cada uno: cambiar de lienzo es lo que más cuesta.
    const key = info.name + '|' + (info.number || '') + (opt.keeper || ''); let set = sets.find((q) => q.key === key && q.at !== api.frame); if (!set) { if (sets.length < 6) sets.push(set = { A: make(), B: make(), soft: make() }); else set = sets.reduce((q, r) => (r.at < q.at ? r : q)); set.key = key; set.w = 0; }
    const { A, B, soft } = set, L = api.mood, a = A.x, bx = B.x, fresh = weak() || set.w !== w || set.h !== h || set.f !== p.f || set.m !== L || api.frame - set.done > (lit === api.frame ? 2 : 1); if (fresh) lit = api.frame; set.at = api.frame; // el perfil de luz vale para dos o tres fotogramas, y así no se renuevan dos jugadores a la vez
    fit(A, w, h); a.save(); a.setTransform(m.a, m.b, m.c, m.d, m.e - X, m.f - Y); paint(a, p, info, t, Object.assign({}, opt, { noTag: true, noShadow: true })); a.restore(); a.setTransform(1, 0, 0, 1, 0, 0);
    const sh = a.createLinearGradient(0, h * 0.16, 0, h * 0.92); sh.addColorStop(0, L.top); sh.addColorStop(0.42, 'rgba(0,0,0,0)'); sh.addColorStop(1, L.low);
    // Silueta en pequeño: al estirarla queda difuminada y la sombra cae suave, sin escalones.
    const sw = Math.max(6, Math.round(w / (4.6 * k))), sh2 = Math.max(6, Math.round(h / (4.6 * k))), tx = w / sw, ty = h / sh2; if (fresh) { set.w = w; set.h = h; set.f = p.f; set.m = L; set.done = api.frame; fit(soft, sw + 2, sh2 * 2 + 8); for (let i = 0; i < 4; i++) { soft.x.globalAlpha = 1 / (i + 1); soft.x.drawImage(A.c, 0, 0, w, h, (i & 1 ? 0.5 : -0.5) * 0.6, (i & 2 ? 0.5 : -0.5) * 0.6, sw, sh2); } set.box = weak() ? around(soft.x, sw, sh2, tx, ty, w, h) : null; } // media de cuatro muestras: imageSmoothingQuality 'high' cuesta 20 veces más
    // Solo se trabaja en el recuadro que de verdad ocupa el muñeco.
    const [cx, cy, cw, ch] = set.box || [0, 0, w, h], fy = m.d * (FLOOR + 3) + m.f, mirror = api.shine && m.b === 0 && fy < ctx.canvas.height && p.y > FLOOR - 160, redo = fresh || (mirror && set.fy !== fy - Y), rx = w + 4, sx = rx + w + 4, top = fy - Y, my = Math.max(cy, Math.floor(top - 118 * k)), mh = cy + ch - my;
    // En B: todo lo que NO es el muñeco, del color de cada luz (el filo, nítido; las otras dos, en pequeño). Luego se pega dentro de su silueta.
    if (redo) {
      set.fy = mirror ? top : NaN; fit(B, sx + sw + 4, Math.max(h, sh2 * 2 + 10)); let o = Math.max(0.8, 0.62 * k), u = Math.max(0.8, 0.72 * k); if (weak()) { o = Math.round(o) || 1; u = Math.round(u) || 1; }
      const hole = (x, y, qw, qh, color, src, vw, vh, ax, ay) => { bx.save(); bx.beginPath(); bx.rect(x, y, qw, qh); bx.clip(); bx.globalCompositeOperation = 'copy'; bx.fillStyle = color; bx.fillRect(x, y, qw, qh); bx.globalCompositeOperation = 'destination-out'; bx.drawImage(src, 0, 0, vw, vh, ax, ay, vw, vh); bx.restore(); };
      hole(cx, cy, cw, ch, L.rim, A.c, w, h, o, u); hole(sx, 0, sw + 4, sh2 + 4, '#140a4a', soft.c, sw, sh2, sx + 2, 2); hole(sx, sh2 + 6, sw + 4, sh2 + 4, L.rim, soft.c, sw, sh2, sx + 2, sh2 + 8);
      // Las tres luces suaves (de arriba abajo, sombra y contraluz) se juntan aquí en pequeño: el resultado es el mismo y al muñeco va una sola capa.
      const q = soft.x, ly = sh2 + 6, g3 = q.createLinearGradient(0, ly + sh2 * 0.16, 0, ly + sh2 * 0.92); g3.addColorStop(0, L.top); g3.addColorStop(0.42, 'rgba(0,0,0,0)'); g3.addColorStop(1, L.low); q.save(); q.beginPath(); q.rect(0, ly - 1, sw + 2, sh2 + 2); q.clip(); q.clearRect(0, ly - 1, sw + 2, sh2 + 2); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.fillStyle = g3; q.fillRect(0, ly - 1, sw + 2, sh2 + 2);
      q.globalAlpha = 0.42; q.drawImage(B.c, sx, 0, sw + 4, sh2 + 4, -4 * k / tx - 2, ly - 2.6 * k / ty - 2, sw + 4, sh2 + 4); q.globalAlpha = 0.24; q.drawImage(B.c, sx, sh2 + 6, sw + 4, sh2 + 4, 3 * k / tx - 2, ly + 3.4 * k / ty - 2, sw + 4, sh2 + 4); q.restore();
      if (mirror && mh > 0 && (!weak() || set.my !== my || set.mw !== cw || api.frame - set.mt > 3)) {
        let r = bx, ax = rx + cx, ay = my; if (weak()) { set.M = set.M || make(); fit(set.M, cw, mh); r = set.M.x; ax = 0; ay = 0; set.my = my; set.mw = cw; set.mt = api.frame; } // sin gráfica, el reflejo va aparte y se renueva la cuarta parte de veces
        r.save(); r.beginPath(); r.rect(ax, ay, cw, mh); r.clip(); r.globalCompositeOperation = 'copy'; r.drawImage(A.c, cx, my, cw, mh, ax, ay, cw, mh); r.translate(0, ay - my); r.globalCompositeOperation = 'source-atop'; r.fillStyle = sh; r.fillRect(ax, my, cw, mh); r.globalCompositeOperation = 'destination-out'; const g = r.createLinearGradient(0, top, 0, top - 118 * k); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); r.fillStyle = g; r.fillRect(ax, my, cw, mh); r.restore();
      }
    }
    a.globalCompositeOperation = 'source-atop'; a.save(); a.beginPath(); a.rect(cx, cy, cw, ch); a.clip(); a.drawImage(soft.c, 0, sh2 + 6, sw, sh2, 0, 0, w, h);
    a.globalAlpha = 0.5; a.drawImage(B.c, cx, cy, cw, ch, cx, cy, cw, ch); a.restore();
    ctx.save(); const ga = ctx.globalAlpha; if (mirror && mh > 0) { ctx.setTransform(1, 0, 0, -1, 0, 2 * fy); ctx.globalAlpha = ga * api.shine * (1 - Math.min(0.8, Math.max(0, FLOOR - p.y) / 200)); if (weak() && set.M) ctx.drawImage(set.M.c, 0, 0, set.mw, mh, X + cx, Y + my, cw, mh); else ctx.drawImage(B.c, rx + cx, my, cw, mh, X + cx, Y + my, cw, mh); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = ga; ctx.drawImage(A.c, cx, cy, cw, ch, X + cx, Y + cy, cw, ch); ctx.restore();
    if (!opt.noTag) R.drawTag(ctx, p, info, opt);
  };

  // Haces de los focos. La pista los lleva ya puestos en su imagen guardada; en coordenadas de cancha.
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function beams(ctx, t, b, hype) {
    const L = api.mood; if (!api.level || !L.beam) return; const calm = still.matches ? 0 : 1; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // Los haces casi no se mueven: se guardan a media nitidez y se renuevan diez veces por segundo.
    const hot = Math.round(hype * 4) / 4, bw2 = b.X1 - b.X0, bh2 = FLOOR + 30 - b.Y0, key = [L.beam, b.X0, b.X1, b.Y0, hot].join(); if (rays.key !== key || t < rays.at || t - rays.at > 0.1) {
      const q = 0.5, w = Math.ceil(bw2 * q), h = Math.ceil(bh2 * q), c = rays.c, g2 = rays.x; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'source-over'; g2.clearRect(0, 0, w, h); g2.setTransform(q, 0, 0, q, -b.X0 * q, -b.Y0 * q); g2.globalCompositeOperation = 'lighter'; rays.key = key; rays.at = t;
      for (let i = 0; i < 6; i++) { const x = -60 + i * 216, aim = x + (W / 2 - x) * 0.34 + Math.sin(t * 0.35 * calm + i * 1.7) * 70, g = g2.createLinearGradient(x, b.Y0, aim, FLOOR + 30); g.addColorStop(0, 'rgba(' + L.beam + ',' + (0.2 + hot * 0.1) + ')'); g.addColorStop(0.7, 'rgba(' + L.beam + ',.05)'); g.addColorStop(1, 'rgba(' + L.beam + ',0)'); g2.fillStyle = g; g2.beginPath(); g2.moveTo(x - 9, b.Y0); g2.lineTo(x + 9, b.Y0); g2.lineTo(aim + 92, FLOOR + 30); g2.lineTo(aim - 92, FLOOR + 30); g2.fill(); }
    }
    ctx.drawImage(rays.c, b.X0, b.Y0, bw2, bh2);
    ctx.restore();
  }
  // Aire: polvo en la luz y móviles que brillan en la grada.
  function air(ctx, t, venue, b, hype) {
    const L = api.mood; if (!api.level || !L.beam) return; const calm = still.matches ? 0 : 1, bw2 = b.X1 - b.X0; if (!calm) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgb(' + L.beam + ')'; if (calm) for (let i = 0; i < 26; i++) { const x = b.X0 + ((hash(i) * bw2 + t * (3 + i % 4)) % bw2), y = 90 + ((hash(i * 3) * 330 - t * (4 + i % 5)) % 330 + 330) % 330, r = 0.8 + hash(i * 7) * 1.1; ctx.globalAlpha = 0.09 + 0.15 * Math.abs(Math.sin(t * 0.8 + i)); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    if (R.opts.flash && calm) for (let i = 0; i < 12; i++) { const step = Math.floor(t * 1.4 + i * 0.37), u = (t * 1.4 + i * 0.37) % 1; if (u > 0.16 || hash(step * 3 + i) > 0.3 + hype * 0.5) continue; const x = b.X0 + hash(step + i * 13) * (b.X1 - b.X0), y = 66 + hash(step * 7 + i) * 104, r = 20 * (1 - u / 0.16) + 4, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.25, 'rgba(215,232,255,.5)'); g.addColorStop(1, 'rgba(190,220,255,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    ctx.restore();
  }

  let bw = 0, done = null;
  function corners(x, w, h, vig) { x.translate(w / 2, h * 0.54); x.scale(w / 2, h / 2); const v = x.createRadialGradient(0, 0, 0.62, 0, 0, 1.5); v.addColorStop(0, 'rgba(4,5,34,0)'); v.addColorStop(1, 'rgba(4,5,34,' + vig * 1.5 + ')'); x.fillStyle = v; x.fillRect(-1.2, -1.2, 2.4, 2.4); }
  // Acabado: lo que brilla desprende luz, colores de cine y bordes más oscuros. Se llama antes de poner el marcador.
  function finish(ctx, o) {
    if (!api.level) return; const L = Object.assign({}, api.mood, o), c = ctx.canvas, w = c.width, h = c.height; if (w < 60 || h < 60) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (api.level > 1 && L.bloom) {
      const w1 = Math.max(16, w >> 2), h1 = Math.max(16, h >> 2), w2 = w1 >> 1, h2 = h1 >> 1, w3 = w1 >> 2, h3 = h1 >> 2, size = (q, a, b) => { a = Math.max(256, a); b = Math.max(256, b); if (q.c.width !== a || q.c.height !== b) { q.c.width = a; q.c.height = b; } q.x.globalCompositeOperation = 'copy'; };
      if (w1 !== bw || api.frame & 1) { bw = w1; size(b1, w1, h1); b1.x.drawImage(c, 0, 0, w1, h1); b1.x.globalCompositeOperation = 'multiply'; b1.x.drawImage(c, 0, 0, w1, h1); b1.x.drawImage(c, 0, 0, w1, h1); size(b2, w2, h2); b2.x.drawImage(b1.c, 0, 0, w1, h1, 0, 0, w2, h2); size(b3, w3, h3); b3.x.drawImage(b2.c, 0, 0, w2, h2, 0, 0, w3, h3);
        // Los dos halos se juntan en pequeño (el resultado es el mismo) y a la pantalla solo va uno.
        const x = b1.x; x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, w2, h2); x.globalAlpha = L.bloom * 0.6; x.drawImage(b2.c, 0, 0, w2, h2, 0, 0, w2, h2); x.globalCompositeOperation = 'screen'; x.globalAlpha = L.bloom; x.drawImage(b3.c, 0, 0, w3, h3, 0, 0, w2, h2); x.globalAlpha = 1; }
      ctx.globalCompositeOperation = 'screen'; ctx.imageSmoothingEnabled = true; ctx.drawImage(b1.c, 0, 0, w2, h2, 0, 0, w, h);
    }
    if (weak()) { // sin gráfica: el color y las esquinas oscuras, ya pintados a su tamaño (cuesta la quinta parte)
      const key = [w, h, L.warm, L.vig].join(); if (!done || done.key !== key) {
        const mk = () => { const q = document.createElement('canvas'); q.width = w; q.height = h; return q.getContext('2d'); }, a = (done && done.a) || mk(), b = (done && done.b) || mk(); for (const q of [a, b]) { if (q.canvas.width !== w || q.canvas.height !== h) { q.canvas.width = w; q.canvas.height = h; } q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, h); }
        const g = a.createLinearGradient(0, 0, 0, h), n = L.warm * 0.5; g.addColorStop(0, 'rgba(255,222,160,' + n + ')'); g.addColorStop(0.55, 'rgba(255,240,215,' + n * 0.7 + ')'); g.addColorStop(1, 'rgba(20,24,110,' + n + ')'); a.fillStyle = g; a.fillRect(0, 0, w, h); corners(b, w, h, L.vig); done = { key, a, b };
      }
      ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(done.a.canvas, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(done.b.canvas, 0, 0); ctx.restore(); return;
    }
    ctx.globalCompositeOperation = 'soft-light'; const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,222,160,' + L.warm + ')'); g.addColorStop(0.55, 'rgba(255,240,215,' + L.warm * 0.7 + ')'); g.addColorStop(1, 'rgba(20,24,110,' + L.warm + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over'; corners(ctx, w, h, L.vig); ctx.restore();
  }
  // Portada. Detrás de la pista: resplandor del horizonte, rayos y luces desenfocadas del color de la temporada.
  const DAWN = { winter: ['150,215,255', '110,180,255'], neon: ['150,215,255', '37,244,255'], jungle: ['150,215,255', '120,255,170'], ocean: ['150,215,255', '127,240,224'], space: ['150,215,255', '150,170,255'], haunted: ['150,215,255', '185,120,255'] };
  let dome = null;
  function sky(x, w, y0, world, t) {
    if (!api.level) return; if (!weak() || x.canvas === (dome && dome.a) || x.canvas === (dome && dome.b)) return paintSky(x, w, y0, world, t, 3);
    // Sin gráfica: el resplandor (quieto) se guarda a su tamaño y los rayos, que van muy despacio, en pequeño y unas pocas veces por segundo.
    const m = x.getTransform(), k = m.a, W1 = Math.ceil(w * k), H1 = Math.ceil(y0 * k), key = [W1, H1, world].join(), q = 0.25; if (!dome) dome = { a: document.createElement('canvas'), b: document.createElement('canvas') };
    if (dome.key !== key) { dome.key = key; dome.at = -9; dome.a.width = W1; dome.a.height = H1; const g = dome.a.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); paintSky(g, w, y0, world, t, 1); dome.b.width = Math.ceil(w * q); dome.b.height = Math.ceil(y0 * q); }
    if (t < dome.at || t - dome.at > 0.2) { dome.at = t; const g = dome.b.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, dome.b.width, dome.b.height); g.setTransform(q, 0, 0, q, 0, 0); paintSky(g, w, y0, world, t, 2); }
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(dome.a, 0, 0); x.globalCompositeOperation = 'screen'; x.drawImage(dome.b, 0, 0, w * q, y0 * q, 0, 0, W1, H1); x.restore();
  }
  function paintSky(x, w, y0, world, t, part) { // part: 1 el resplandor, 2 los rayos y las luces, 3 todo
    const [a, b] = DAWN[world] || DAWN.winter, R1 = Math.max(w, 700) * 0.62; x.save(); let g; if (part & 1) { g = x.createLinearGradient(0, 0, 0, y0); g.addColorStop(0, 'rgba(6,34,120,.62)'); g.addColorStop(0.5, 'rgba(24,96,220,.2)'); g.addColorStop(1, 'rgba(' + a + ',.3)'); x.fillStyle = g; x.fillRect(0, 0, w, y0);
    x.save(); x.translate(w / 2, y0); x.scale(1, 0.62); g = x.createRadialGradient(0, 0, 10, 0, 0, R1); g.addColorStop(0, 'rgba(240,250,255,.9)'); g.addColorStop(0.16, 'rgba(' + a + ',.66)'); g.addColorStop(0.5, 'rgba(' + a + ',.26)'); g.addColorStop(1, 'rgba(' + a + ',0)'); x.fillStyle = g; x.fillRect(-w, -R1, w * 2, R1); x.restore(); } if (!(part & 2)) { x.restore(); return; } x.globalCompositeOperation = 'screen';
    for (let i = 0; i < 7; i++) { const an = -Math.PI / 2 + (i - 3) * 0.34 + Math.sin(t * 0.16 + i * 2) * 0.05, l = R1 * 1.1, k = 0.045 + 0.02 * (i % 2); g = x.createRadialGradient(w / 2, y0, 20, w / 2, y0, l); g.addColorStop(0, 'rgba(' + a + ',.34)'); g.addColorStop(1, 'rgba(' + a + ',0)'); x.fillStyle = g; x.beginPath(); x.moveTo(w / 2, y0); x.lineTo(w / 2 + Math.cos(an - k) * l, y0 + Math.sin(an - k) * l); x.lineTo(w / 2 + Math.cos(an + k) * l, y0 + Math.sin(an + k) * l); x.fill(); }
    for (let i = 0; i < 16; i++) { const px = ((hash(i) + t * 0.004 * (1 + i % 3)) % 1.1) * w * 1.05 - w * 0.03, py = y0 * (0.2 + hash(i * 5) * 0.74), r = 5 + hash(i * 9) * 17; x.globalAlpha = 0.09 + 0.09 * Math.sin(t * 0.7 + i * 2.1); x.fillStyle = 'rgb(' + (i % 3 ? b : a) + ')'; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); } x.restore();
  }
  // Encima de la pista (se guarda dibujado): barniz con el reflejo de la valla y las canastas, focos con destello y esquinas oscuras.
  function stage(x, o, k) {
    if (!api.level) return; const { w, h, floor, horizon: y0, world } = o, [a, b] = DAWN[world] || DAWN.winter, c = x.canvas, deep = h - y0, wide = w > 700, tall = Math.min(o.tall * 0.34, y0 * 0.6), dry = o.volley || o.football || o.race; if (!dry) {
      const tmp = make(); tmp.c.width = c.width; tmp.c.height = Math.max(1, Math.round(tall * k)); tmp.x.translate(0, tmp.c.height); tmp.x.scale(1, -1); tmp.x.drawImage(c, 0, Math.round((y0 - tall) * k), c.width, tmp.c.height, 0, 0, c.width, tmp.c.height); tmp.x.setTransform(1, 0, 0, 1, 0, 0); tmp.x.globalCompositeOperation = 'destination-in'; const m = tmp.x.createLinearGradient(0, 0, 0, tmp.c.height); m.addColorStop(0, 'rgba(0,0,0,.36)'); m.addColorStop(1, 'rgba(0,0,0,0)'); tmp.x.fillStyle = m; tmp.x.fillRect(0, 0, c.width, tmp.c.height); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(tmp.c, 0, Math.round(y0 * k)); x.restore(); }
    x.save(); x.beginPath(); x.rect(0, y0, w, deep); x.clip(); x.globalCompositeOperation = 'lighter'; const pool = (px, py, r, sq, rgb, al) => { x.save(); x.translate(px, py); x.scale(1, sq); const g = x.createRadialGradient(0, 0, 4, 0, 0, r); g.addColorStop(0, 'rgba(' + rgb + ',' + al + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); x.restore(); };
    pool(w / 2, y0, w * 0.5, 0.36, a, dry ? 0.24 : 0.5); if (!dry) for (const u of [0.09, 0.3, 0.7, 0.91]) pool(w * u, y0 + deep * 0.36, w * 0.09, 1.7, '255,244,220', 0.24); x.restore();
    if (wide) { x.save(); x.globalCompositeOperation = 'lighter'; const top = Math.max(16, o.bulbs - 26); for (const u of [0.24, 0.4, 0.6, 0.76]) { const px = w * u, g = x.createLinearGradient(px, top, w / 2 + (px - w / 2) * 0.5, floor); g.addColorStop(0, 'rgba(255,250,232,.3)'); g.addColorStop(0.7, 'rgba(255,250,232,.05)'); g.addColorStop(1, 'rgba(255,250,232,0)'); x.fillStyle = g; const aim = w / 2 + (px - w / 2) * 0.5; x.beginPath(); x.moveTo(px - 5, top); x.lineTo(px + 5, top); x.lineTo(aim + w * 0.075, floor); x.lineTo(aim - w * 0.075, floor); x.fill(); pool(px, top, 46, 1, '255,250,230', 0.75); pool(px, top, 130, 0.09, b, 0.6); } x.restore(); }
    const v = x.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.42, w / 2, h * 0.52, Math.hypot(w, h) * 0.6); v.addColorStop(0, 'rgba(14,8,84,0)'); v.addColorStop(1, 'rgba(14,8,84,.46)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
  }
  // Sin gráfica, un degradado enorme se guarda ya pintado y se pega a píxel entero.
  let ring = null;
  function halo(x, x0, y0, w, h, id, fill) {
    const m = x.getTransform(), k = m.a, X = Math.floor(x0 * k + m.e), Y = Math.floor(y0 * k + m.f), W1 = Math.ceil(w * k) + 1, H1 = Math.ceil(h * k) + 1, key = [X, Y, W1, H1, id].join(); if (!ring || ring.key !== key) { const c = (ring && ring.c) || document.createElement('canvas'); c.width = W1; c.height = H1; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, m.e - X, m.f - Y); g.fillStyle = fill; g.fillRect(x0, y0, w, h); ring = { c, key }; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(ring.c, X, Y); x.setTransform(m);
  }
  // Chispas que suben alrededor del jugador y halo que lo separa del fondo.
  function aura(x, px, py, h, world, t) {
    if (!api.level) return; const [a, b] = DAWN[world] || DAWN.winter; x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(px, py - h * 0.55, h * 0.1, px, py - h * 0.55, h * 0.78); g.addColorStop(0, 'rgba(255,236,200,.26)'); g.addColorStop(0.5, 'rgba(' + a + ',.12)'); g.addColorStop(1, 'rgba(' + a + ',0)'); x.fillStyle = g; if (weak()) halo(x, px - h, py - h * 1.4, h * 2, h * 1.6, a + world, g); else x.fillRect(px - h, py - h * 1.4, h * 2, h * 1.6);
    for (let i = 0; i < 22; i++) { const u = (hash(i * 3) + t * (0.05 + hash(i) * 0.07)) % 1, s = Math.sin(i * 2.4 + t * 0.5), q = Math.sin(u * Math.PI); x.globalAlpha = q * 0.9; x.fillStyle = 'rgb(' + (i % 2 ? a : '255,250,225') + ')'; x.beginPath(); x.arc(px + s * h * (0.3 + hash(i * 7) * 0.26), py - u * h * 1.05, 1 + hash(i * 11) * 1.9, 0, TAU); x.fill(); } x.restore();
  }
  Object.assign(api, { sky, stage, aura });
  window.Light = api;
})();
