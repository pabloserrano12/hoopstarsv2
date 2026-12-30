/* Luz: da volumen y reflejo a los jugadores, haces de foco, resplandor y color de cine. Lo usan los tres deportes y la portada.
   Light.level: 2 todo, 1 sin resplandor, 0 como antes. En automático baja solo si el dispositivo no llega. */
(function () {
  'use strict';
  if (typeof document === 'undefined' || !window.R) return;
  const TAU = Math.PI * 2, FLOOR = Sim.FLOOR, H = Sim.H, W = Sim.W, make = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; return { c, x: c.getContext('2d') }; };
  // Ningún lienzo de trabajo baja de 256 de lado: los más pequeños los lleva el procesador y traerlos de la gráfica en cada fotograma lo frena todo.
  const sets = [], b1 = make(), b2 = make(), b3 = make(), rays = make(), mote = make(), hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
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
  const api = { level: 2, auto: true, mood: MOODS.menu, use, finish, air, count: 0, was: 0, frame: 0, tick() { api.frame++; api.was = api.count; api.count = 0; api.mood = MOODS.menu; api.shine = 0; }, shine: 0 };
  // Si este aparato no llega, se recuerda unos días para no empezar cada vez a tirones.
  const SAVE = 'hoopstars.luz'; try { const q = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (q && Date.now() - q.at < 3 * 864e5) api.level = Math.max(0, Math.min(2, q.l | 0)); } catch (e) { /* de serie */ }
  api.drop = (l) => { api.level = l; try { localStorage.setItem(SAVE, JSON.stringify({ l, at: Date.now() })); } catch (e) { /* sin guardar */ } };
  let lit = -1;
  function use(id, mode) { const m = MOODS[id] || MOODS.arena; api.mood = m; api.shine = mode === 'ice' ? 0.5 : m.shine; return m; }
  const fit = (o, w, h) => { if (o.c.width < w || o.c.height < h) { o.c.width = Math.max(o.c.width, w); o.c.height = Math.max(o.c.height, h); } o.x.setTransform(1, 0, 0, 1, 0, 0); o.x.globalCompositeOperation = 'source-over'; o.x.globalAlpha = 1; o.x.clearRect(0, 0, o.c.width, o.c.height); };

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
    // Cada jugador tiene sus lienzos y se escribe una sola vez en cada uno: cambiar de lienzo es lo que más cuesta.
    const key = info.name + '|' + (info.number || '') + (opt.keeper || ''); let set = sets.find((q) => q.key === key && q.at !== api.frame); if (!set) { if (sets.length < 6) sets.push(set = { A: make(), B: make(), soft: make() }); else set = sets.reduce((q, r) => (r.at < q.at ? r : q)); set.key = key; set.w = 0; }
    const { A, B, soft } = set, L = api.mood, fresh = set.w !== w || set.h !== h || set.f !== p.f || set.m !== L || api.frame - set.done > (lit === api.frame ? 2 : 1); if (fresh) lit = api.frame; set.at = api.frame; // el perfil de luz vale para dos o tres fotogramas, y así no se renuevan dos jugadores a la vez
     fit(A, w, h); A.x.save(); A.x.setTransform(m.a, m.b, m.c, m.d, m.e - X, m.f - Y); paint(A.x, p, info, t, Object.assign({}, opt, { noTag: true, noShadow: true })); A.x.restore();
    const a = A.x, sh = a.createLinearGradient(0, h * 0.16, 0, h * 0.92); sh.addColorStop(0, L.top); sh.addColorStop(0.42, 'rgba(0,0,0,0)'); sh.addColorStop(1, L.low); a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-atop'; a.fillStyle = sh; a.fillRect(0, 0, w, h);
    // Silueta en pequeño: al estirarla queda difuminada y la sombra cae suave, sin escalones.
    const sw = Math.max(6, Math.round(w / (4.6 * k))), sh2 = Math.max(6, Math.round(h / (4.6 * k))); if (fresh) { set.w = w; set.h = h; set.f = p.f; set.m = L; set.done = api.frame; fit(soft, sw, sh2); for (let i = 0; i < 4; i++) { soft.x.globalAlpha = 1 / (i + 1); soft.x.drawImage(A.c, 0, 0, w, h, (i & 1 ? 0.5 : -0.5) * 0.6, (i & 2 ? 0.5 : -0.5) * 0.6, sw, sh2); } } // media de cuatro muestras: imageSmoothingQuality 'high' cuesta 20 veces más
    // En B, uno al lado de otro: sombra, luz de frente (a media nitidez), filo de luz y reflejo.
    const hw = w >> 1, hh = h >> 1, fy = m.d * (FLOOR + 3) + m.f, mirror = api.shine && m.b === 0 && fy < ctx.canvas.height && p.y > FLOOR - 160, bx = B.x, redo = fresh || (mirror && set.fy !== fy - Y), cells = [[0, 0, hw, hh, -2 * k, -1.3 * k, '#140a4a', 0.42, 1], [0, hh + 2, hw, hh, 1.5 * k, 1.7 * k, L.rim, 0.24, 1], [hw + 2, 0, w, h, Math.max(0.8, 0.62 * k), Math.max(0.8, 0.72 * k), L.rim, 0.5, 0]]; if (redo) { set.fy = mirror ? fy - Y : NaN; fit(B, hw + w * 2 + 4, h + 4);
    for (const [cx, cy, cw, ch, dx, dy, color, , blur] of cells) { bx.save(); bx.beginPath(); bx.rect(cx, cy, cw, ch); bx.clip(); bx.drawImage(A.c, 0, 0, w, h, cx, cy, cw, ch); bx.globalCompositeOperation = 'destination-out'; if (blur) bx.drawImage(soft.c, 0, 0, sw, sh2, cx + dx, cy + dy, cw, ch); else bx.drawImage(A.c, 0, 0, w, h, cx + dx, cy + dy, cw, ch); bx.globalCompositeOperation = 'source-atop'; bx.fillStyle = color; bx.fillRect(cx, cy, cw, ch); bx.restore(); } }
    const rx = hw + w + 4; if (redo && mirror) { bx.save(); bx.beginPath(); bx.rect(rx, 0, w, h); bx.clip(); bx.drawImage(A.c, 0, 0, w, h, rx, 0, w, h); bx.globalCompositeOperation = 'destination-out'; const top = fy - Y, g = bx.createLinearGradient(0, top, 0, top - 118 * k); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); bx.fillStyle = g; bx.fillRect(rx, 0, w, h); bx.restore(); }
    ctx.save(); const ga = ctx.globalAlpha; if (mirror) { ctx.setTransform(1, 0, 0, -1, 0, 2 * fy); ctx.globalAlpha = ga * api.shine * (1 - Math.min(0.8, Math.max(0, FLOOR - p.y) / 200)); ctx.drawImage(B.c, rx, 0, w, h, X, Y, w, h); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = ga; ctx.drawImage(A.c, 0, 0, w, h, X, Y, w, h); for (const [cx, cy, cw, ch, , , , al] of cells) { ctx.globalAlpha = ga * al; ctx.drawImage(B.c, cx, cy, cw, ch, X, Y, w, h); } ctx.restore();
    if (!opt.noTag) R.drawTag(ctx, p, info, opt);
  };

  // Aire: haces de foco, polvo en la luz y móviles que brillan en la grada. En coordenadas de cancha.
  function air(ctx, t, venue, b, hype) {
    const L = api.mood; if (!api.level || !L.beam) return; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // Los haces casi no se mueven: se guardan a media nitidez y se renuevan diez veces por segundo. El polvo es siempre el mismo punto estampado.
    const hot = Math.round(hype * 4) / 4, bw2 = b.X1 - b.X0, bh2 = FLOOR + 30 - b.Y0, key = [L.beam, b.X0, b.X1, b.Y0, hot].join(); if (rays.key !== key || t < rays.at || t - rays.at > 0.1) {
      const q = 0.5, w = Math.ceil(bw2 * q), h = Math.ceil(bh2 * q), c = rays.c, g2 = rays.x; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'source-over'; g2.clearRect(0, 0, w, h); g2.setTransform(q, 0, 0, q, -b.X0 * q, -b.Y0 * q); g2.globalCompositeOperation = 'lighter'; rays.key = key; rays.at = t;
      for (let i = 0; i < 6; i++) { const x = -60 + i * 216, aim = x + (W / 2 - x) * 0.34 + Math.sin(t * 0.35 * calm + i * 1.7) * 70, g = g2.createLinearGradient(x, b.Y0, aim, FLOOR + 30); g.addColorStop(0, 'rgba(' + L.beam + ',' + (0.2 + hot * 0.1) + ')'); g.addColorStop(0.7, 'rgba(' + L.beam + ',.05)'); g.addColorStop(1, 'rgba(' + L.beam + ',0)'); g2.fillStyle = g; g2.beginPath(); g2.moveTo(x - 9, b.Y0); g2.lineTo(x + 9, b.Y0); g2.lineTo(aim + 92, FLOOR + 30); g2.lineTo(aim - 92, FLOOR + 30); g2.fill(); }
      if (mote.key !== L.beam) { mote.key = L.beam; mote.x.clearRect(0, 0, 64, 64); mote.x.fillStyle = 'rgba(' + L.beam + ',.5)'; mote.x.beginPath(); mote.x.arc(32, 32, 28, 0, TAU); mote.x.fill(); }
    }
    ctx.drawImage(rays.c, b.X0, b.Y0, bw2, bh2);
    if (calm) for (let i = 0; i < 26; i++) { const x = b.X0 + ((hash(i) * bw2 + t * (3 + i % 4)) % bw2), y = 90 + ((hash(i * 3) * 330 - t * (4 + i % 5)) % 330 + 330) % 330, r = (0.8 + hash(i * 7) * 1.1) * 32 / 28; ctx.globalAlpha = 0.18 + 0.3 * Math.abs(Math.sin(t * 0.8 + i)); ctx.drawImage(mote.c, 0, 0, 64, 64, x - r, y - r, r * 2, r * 2); }
    if (R.opts.flash && calm) for (let i = 0; i < 12; i++) { const step = Math.floor(t * 1.4 + i * 0.37), u = (t * 1.4 + i * 0.37) % 1; if (u > 0.16 || hash(step * 3 + i) > 0.3 + hype * 0.5) continue; const x = b.X0 + hash(step + i * 13) * (b.X1 - b.X0), y = 66 + hash(step * 7 + i) * 104, r = 20 * (1 - u / 0.16) + 4, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.25, 'rgba(215,232,255,.5)'); g.addColorStop(1, 'rgba(190,220,255,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    ctx.restore();
  }

  let bw = 0;
  // Acabado: lo que brilla desprende luz, colores de cine y bordes más oscuros. Se llama antes de poner el marcador.
  function finish(ctx, o) {
    if (!api.level) return; const L = Object.assign({}, api.mood, o), c = ctx.canvas, w = c.width, h = c.height; if (w < 60 || h < 60) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (api.level > 1 && L.bloom) {
      const w1 = Math.max(16, w >> 2), h1 = Math.max(16, h >> 2), w2 = w1 >> 1, h2 = h1 >> 1, w3 = w1 >> 2, h3 = h1 >> 2, size = (q, a, b) => { a = Math.max(256, a); b = Math.max(256, b); if (q.c.width !== a || q.c.height !== b) { q.c.width = a; q.c.height = b; } q.x.globalCompositeOperation = 'copy'; };
      if (w1 !== bw || api.frame & 1) { bw = w1; size(b1, w1, h1); b1.x.drawImage(c, 0, 0, w1, h1); b1.x.globalCompositeOperation = 'multiply'; b1.x.drawImage(c, 0, 0, w1, h1); b1.x.drawImage(c, 0, 0, w1, h1); size(b2, w2, h2); b2.x.drawImage(b1.c, 0, 0, w1, h1, 0, 0, w2, h2); size(b3, w3, h3); b3.x.drawImage(b2.c, 0, 0, w2, h2, 0, 0, w3, h3); }
      ctx.globalCompositeOperation = 'screen'; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = L.bloom * 0.6; ctx.drawImage(b2.c, 0, 0, w2, h2, 0, 0, w, h); ctx.globalAlpha = L.bloom; ctx.drawImage(b3.c, 0, 0, w3, h3, 0, 0, w, h); ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'soft-light'; const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,222,160,' + L.warm + ')'); g.addColorStop(0.55, 'rgba(255,240,215,' + L.warm * 0.7 + ')'); g.addColorStop(1, 'rgba(20,24,110,' + L.warm + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over'; ctx.translate(w / 2, h * 0.54); ctx.scale(w / 2, h / 2); const v = ctx.createRadialGradient(0, 0, 0.62, 0, 0, 1.5); v.addColorStop(0, 'rgba(4,5,34,0)'); v.addColorStop(1, 'rgba(4,5,34,' + L.vig * 1.5 + ')'); ctx.fillStyle = v; ctx.fillRect(-1.2, -1.2, 2.4, 2.4); ctx.restore();
  }
  // Portada. Detrás de la pista: resplandor del horizonte, rayos y luces desenfocadas del color de la temporada.
  const DAWN = { winter: ['255,140,84', '110,180,255'], neon: ['255,61,206', '37,244,255'], jungle: ['255,206,96', '120,255,170'], ocean: ['255,176,150', '127,240,224'], space: ['255,150,80', '150,170,255'], haunted: ['255,140,60', '185,120,255'] };
  function sky(x, w, y0, world, t) {
    if (!api.level) return; const [a, b] = DAWN[world] || DAWN.winter, R1 = Math.max(w, 700) * 0.62; x.save(); let g = x.createLinearGradient(0, 0, 0, y0); g.addColorStop(0, 'rgba(24,14,120,.62)'); g.addColorStop(0.5, 'rgba(70,40,170,.2)'); g.addColorStop(1, 'rgba(' + a + ',.3)'); x.fillStyle = g; x.fillRect(0, 0, w, y0);
    x.save(); x.translate(w / 2, y0); x.scale(1, 0.62); g = x.createRadialGradient(0, 0, 10, 0, 0, R1); g.addColorStop(0, 'rgba(255,232,190,.9)'); g.addColorStop(0.16, 'rgba(' + a + ',.66)'); g.addColorStop(0.5, 'rgba(' + a + ',.26)'); g.addColorStop(1, 'rgba(' + a + ',0)'); x.fillStyle = g; x.fillRect(-w, -R1, w * 2, R1); x.restore(); x.globalCompositeOperation = 'screen';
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
  // Chispas que suben alrededor del jugador y halo que lo separa del fondo.
  function aura(x, px, py, h, world, t) {
    if (!api.level) return; const [a, b] = DAWN[world] || DAWN.winter; x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(px, py - h * 0.55, h * 0.1, px, py - h * 0.55, h * 0.78); g.addColorStop(0, 'rgba(255,236,200,.26)'); g.addColorStop(0.5, 'rgba(' + a + ',.12)'); g.addColorStop(1, 'rgba(' + a + ',0)'); x.fillStyle = g; x.fillRect(px - h, py - h * 1.4, h * 2, h * 1.6);
    for (let i = 0; i < 22; i++) { const u = (hash(i * 3) + t * (0.05 + hash(i) * 0.07)) % 1, s = Math.sin(i * 2.4 + t * 0.5), q = Math.sin(u * Math.PI); x.globalAlpha = q * 0.9; x.fillStyle = 'rgb(' + (i % 2 ? a : '255,250,225') + ')'; x.beginPath(); x.arc(px + s * h * (0.3 + hash(i * 7) * 0.26), py - u * h * 1.05, 1 + hash(i * 11) * 1.9, 0, TAU); x.fill(); } x.restore();
  }
  Object.assign(api, { sky, stage, aura });
  window.Light = api;
})();
