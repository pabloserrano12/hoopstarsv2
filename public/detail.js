/* Detalles que no cambian ninguna regla: la vida del personaje en la portada, el banquillo, el sudor, la red,
   los números que ruedan, la cortinilla de cada deporte y el último tiro. Todo se apaga si el aparato pide menos movimiento. */
(function () {
  'use strict';
  const R = window.R, calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), TAU = Math.PI * 2;
  const { sin, cos, abs, min, max, exp, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = (u) => u * u * (3 - 2 * u), lerp = (a, b, k) => a + (b - a) * k;

  // ------------------------------------------------ portada: tu personaje bota, se estira, bosteza y mira el puntero
  const REST = [[27, -40], [-27, -40]], mouse = { x: 0, y: 0, at: -99 }, me = { act: '', at: 0, next: 1.2, touch: 0, gx: 0, gy: 0, last: '', want: '', flip: false, rage: 0, turn: 0, hits: [] };
  const LAST = { dribble: 5.2, stretch: 3, yawn: 2.6, wave: 2.4, spin: 4.6, juggle: 5.4, shoes: 3.8, sit: 9, throw: 0.75, angry: 2.2, dizzy: 3.6, admire: 3, party: 3.2, dust: 2.8, runin: 1.5, keys: 3.4, set: 4.6, signal: 4 };
  const now = () => performance.now() / 1000;
  if (!calm) for (const n of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(n, (e) => { me.touch = now(); if (e.clientX != null) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = me.touch; } }, { passive: true });
  // `at`: dónde está la cara en la ventana. `busy`: lo están girando o celebra algo. Devuelve lo que hay que pedirle a drawFigure.
  function life(t, dt, at, o) {
    if (calm) return null; const n = now();
    const fresh = n - mouse.at < 5, dx = fresh ? clamp((mouse.x - at.x) / 260, -1, 1) : sin(t * 0.37) * 0.35, dy = fresh ? clamp((mouse.y - at.y) / 220, -1, 1) : 0, k = 1 - exp(-dt * 7); me.gx += (dx - me.gx) * k; me.gy += (dy - me.gy) * k;
    const out = { gaze: [me.gx, me.gy], blink: t % 3.7 < 0.13 || (t % 11.3 > 6 && t % 11.3 < 6.12) };
    if (o.lost && me.act !== 'signal') me.want = 'signal'; // sin conexión: busca cobertura
    if (o.busy) { me.act = ''; me.next = t + 2.5; return out; }
    if (me.want) { me.act = me.last = me.want; me.at = t; me.want = ''; }
    if (!me.act && t > me.next) { // el primero, siempre un saludo; si llevas un rato quieto, bosteza o se sienta
      const quiet = n - me.touch, list = ['stretch', 'yawn', 'wave', 'shoes'].concat(o.ball ? ['dribble', 'dribble', 'spin', 'spin'] : [], o.soccer ? ['juggle', 'juggle', 'juggle'] : [], o.sport === 'race' || o.sport === 'turbo' ? ['keys', 'keys', 'keys'] : [], o.sport === 'volley' ? ['set', 'set', 'set'] : [], quiet > 12 ? ['yawn', 'yawn'] : [], quiet > 25 && (o.ball || o.soccer) ? ['sit', 'sit', 'sit', 'sit', 'sit'] : []).filter((q) => q !== me.last);
      me.act = me.last ? list[Math.floor(Math.random() * list.length)] : 'wave'; me.last = me.act; me.at = t; me.flip = false;
    }
    if (!me.act) return out; const u = t - me.at, all = LAST[me.act]; if (u > all || u < 0) { me.act = ''; me.next = t + 2.5 + Math.random() * 3.5; return out; }
    const on = soft(clamp(min(u, all - u) / (me.act === 'throw' ? 0.16 : me.act === 'runin' ? 0.05 : 0.45), 0, 1)), mix = (a, b) => [0, 1].map((i) => [lerp(REST[i][0], [a, b][i][0], on), lerp(REST[i][1], [a, b][i][1], on)]), legs = (a, b) => { out.legs = [lerp(0.3, a, on), lerp(-0.3, b, on)]; }; out.kind = o.soccer ? 'soccer' : o.sport === 'volley' ? 'volley' : 'ball'; out.sport = o.sport;
    ACTS[me.act](out, u, on, mix, legs); return out;
  }
  // Cada gesto: manos [cercana, lejana], piernas, balón y cara. armsBack: el brazo de delante pasa por detrás de la cabeza y no la tapa.
  const ACTS = {
    dribble(o, u, on, mix) { const h = abs(cos(u * PI * 1.75)); o.hands = mix([30, -44 - h * 9], [-22, -44]); if (on > 0.96) o.ball = [33, -10 - h * 27]; },
    stretch(o, u, on, mix) { const s = sin(u * 2.1) * 5; o.hands = mix([20 + s, -119], [-20 + s, -117]); o.armsBack = on > 0.25; },
    yawn(o, u, on, mix) { const s = sin(u * 2.4) * 3; o.hands = mix([33, -58 - s], [-31, -62 - s]); o.yawn = on; o.blink = on > 0.5; },
    wave(o, u, on, mix) { o.hands = mix([28 + sin(u * 11) * 7, -104], [-25, -42]); o.armsBack = on > 0.25; },
    spin(o, u, on, mix) { o.hands = mix([33, -70], [-24, -44]); if (on > 0.96) { o.ball = [41, -88 + sin(u * 5) * 0.8]; o.turn = u * 13; o.gaze = [1, -0.6]; } },
    juggle(o, u, on, mix, legs) { const q = u * 1.55, h = abs(sin(q * PI)), near = Math.floor(q) % 2 === 0, kick = max(0, 1 - h * 2.2); o.hands = mix([28, -52], [-30, -54]); legs(near ? 0.35 + kick * 0.6 : 0.3, near ? -0.3 : -0.3 + kick * 1.1); if (on > 0.96) { o.ball = [25, -19 - h * 48]; o.turn = u * 4; } o.gaze = [0.8, 1 - h * 1.6]; },
    shoes(o, u, on, mix) { const s = sin(u * 13) * 2.2 * (u > 0.7 && u < 3 ? 1 : 0); o.squat = on; o.hands = mix([25 + s, -40], [19 - s, -38]); o.gaze = [0.7, 1]; },
    sit(o, u, on, mix, legs) { o.squat = on; legs(1.05, 0.7); o.hands = mix([22, -47], [8, -46]); if (on > 0.5) { o.ball = [-9, -11]; o.under = true; } o.bob = -abs(sin(u * 2.2)) * 1.2 * on; if (u > 4 && u < 6) { o.yawn = soft(clamp(min(u - 4, 6 - u) / 0.4, 0, 1)); o.blink = true; } },
    throw(o, u, on, mix) { const k = clamp(u / 0.28, 0, 1); o.flip = me.flip; o.hands = mix([lerp(-6, 33, k * k), lerp(-112, -72, k * k)], [-22, -56]); o.armsBack = k < 0.7; },
    angry(o, u, on, mix) { o.expression = 'angry'; o.hands = mix([19, -39], [-19, -39]); o.bob = -max(0, sin(u * 15)) * 2.5 * on; o.steam = u; },
    // Se mira la ropa nueva por delante y por detrás y acaba posando.
    admire(o, u, on, mix, legs) { const a = clamp(u / 0.9, 0, 1), turn = soft(clamp((u - 0.85) / 0.95, 0, 1)), end = soft(clamp((u - 1.85) / 0.25, 0, 1)); o.yaw = turn * TAU; o.hands = mix([lerp(30, 20, end), lerp(-50 - sin(u * 9) * 3 * (1 - a), -106, end)], [lerp(-30, -20, end), lerp(-50 + sin(u * 9) * 3 * (1 - a), -44, end)]); o.armsBack = end > 0.5; o.gaze = end > 0.5 ? [0.3, 0] : [sin(u * 6) * 0.8, 1]; legs(0.3 + end * 0.15, -0.3 - end * 0.15); },
    party(o, u, on, mix, legs) { const h = abs(sin(u * 7)); o.bob = -h * 9 * on; o.hands = mix([22 + sin(u * 14) * 4, -106], [-22 + sin(u * 14) * 4, -104]); o.armsBack = on > 0.25; legs(0.3 + h * 0.35, -0.3 - h * 0.35); o.gaze = [0, -0.4]; },
    dust(o, u, on, mix) { const s = sin(u * 15), low = u > 1.3 ? 1 : 0; o.lean = 0.06 * on; o.hands = mix([22 + s * 5, low ? -34 : -60], [-16 - s * 5, low ? -36 : -58]); o.gaze = [0.5, 1]; o.puff = u; },
    runin(o, u, on, mix, legs) { const go = clamp(u / 1.05, 0, 1), s = sin(u * 19), stop = clamp((u - 1.05) / 0.4, 0, 1); o.dx = -230 * (1 - go * (2 - go)); if (go < 1) { o.hands = [[-s * 24, -58], [s * 24, -58]]; o.legs = [s * 0.85, -s * 0.85]; o.bob = -abs(s) * 7; o.lean = 0.14; if (o.sport !== 'race' && o.sport !== 'turbo') o.ball = [36, -10 - abs(cos(u * 10)) * 27]; } else { o.squat = (1 - stop) * 0.5; o.lean = -0.08 * (1 - stop); o.hands = mix([28, -52], [-28, -52]); } },
    keys(o, u, on, mix) { o.hands = mix([30, -78], [-25, -42]); if (on > 0.9) o.keys = u; o.gaze = [0.8, -0.1]; },
    set(o, u, on, mix, legs) { const q = u * 1.35, h = abs(sin(q * PI)), give = max(0, 1 - h * 3); o.hands = mix([31, -50 - give * 7], [27, -49 - give * 7]); o.squat = (1 - give) * 0.25 * on; if (on > 0.96) { o.ball = [34, -66 - h * 42]; o.turn = u * 2; } o.gaze = [0.8, 0.3 - h]; legs(0.4, -0.4); },
    signal(o, u, on, mix) { const s = sin(u * 1.6); o.hands = mix([26 + s * 8, -112], [-24, -44]); o.armsBack = on > 0.25; o.dx = s * 16 * on; o.gaze = [0.5 + s * 0.3, -1]; o.phone = u; },
    dizzy(o, u, on, mix, legs) { const s = sin(u * 4.2); o.expression = 'dizzy'; o.lean = s * 0.13 * on; o.hands = mix([27, -50 + s * 9], [-27, -50 - s * 9]); legs(0.42, -0.42); o.stars = u; },
  };
  // Un gesto suelto en el segundo `u`, sin entrar ni salir: para dibujarlo fuera de la portada.
  function pose(act, u, sport) { const o = { kind: sport === 'football' ? 'soccer' : sport === 'volley' ? 'volley' : 'ball', sport }, mix = (a, b) => [a, b], legs = (a, b) => { o.legs = [a, b]; }; if (ACTS[act]) ACTS[act](o, u, 1, mix, legs); return o; }
  const floorOf = Math.floor;
  // Le tocas muchas veces seguidas: primero se enfada y, si sigues, se marea. También si lo giras como una peonza.
  function poke() { if (calm) return ''; const n = now(); me.hits = me.hits.filter((q) => n - q < 5).concat(n); const k = me.hits.length; if (k === 5) { me.want = 'angry'; R.sfx('growl'); } else if (k >= 10) { me.hits = []; me.want = 'dizzy'; R.sfx('boing'); } return me.want; }
  function whirl(rad, dt) { me.turn = max(0, me.turn + abs(rad) - dt * 2.2); if (me.turn > 24 && !calm) { me.turn = 0; me.want = 'dizzy'; R.sfx('boing'); } }
  // Estrellas alrededor de la cabeza o humo por las orejas.
  function over(x, q, o) {
    if (!o) return; const h = q.h, y = q.y - h * 0.86; if (o.stars != null) for (let i = 0; i < 5; i++) { const a = o.stars * 4 + i * TAU / 5, r = h * (0.028 + 0.008 * sin(a)); x.fillStyle = i % 2 ? '#ffd34d' : '#fff'; x.strokeStyle = 'rgba(10,20,60,.6)'; x.lineWidth = 1.2; x.beginPath(); for (let j = 0; j < 10; j++) { const b = j * PI / 5 - PI / 2, d = j % 2 ? r * 0.45 : r; x.lineTo(q.x + cos(a) * h * 0.17 + cos(b) * d, y + sin(a) * h * 0.045 + sin(b) * d); } x.closePath(); x.fill(); x.stroke(); }
    const k = q.h / 112, hand = o.hands && o.hands[0], hx = hand ? q.x + ((o.dx || 0) + hand[0] * 0.94) * k : 0, hy = hand ? q.y + hand[1] * k : 0;
    if (o.keys != null) { const a = o.keys * 15; x.save(); x.translate(hx + 3 * k, hy - 5 * k); x.lineCap = 'round'; x.strokeStyle = '#e8eefc'; x.lineWidth = 2 * k; x.beginPath(); x.arc(0, 0, 4.4 * k, 0, TAU); x.stroke(); x.rotate(a); x.fillStyle = '#20264a'; x.beginPath(); x.roundRect(4 * k, -4 * k, 13 * k, 8 * k, 3 * k); x.fill(); x.fillStyle = '#ff4d5e'; x.beginPath(); x.arc(9 * k, 0, 1.8 * k, 0, TAU); x.fill(); x.rotate(0.5); x.strokeStyle = '#ffd34d'; x.lineWidth = 2.6 * k; x.beginPath(); x.moveTo(4 * k, 0); x.lineTo(15 * k, 0); x.stroke(); x.restore(); }
    if (o.phone != null) { x.save(); x.translate(hx, hy - 9 * k); x.rotate(0.12); x.fillStyle = '#10183c'; x.beginPath(); x.roundRect(-6 * k, -11 * k, 12 * k, 20 * k, 2.6 * k); x.fill(); x.fillStyle = '#7fd6ff'; x.fillRect(-4.6 * k, -9 * k, 9.2 * k, 15 * k); x.strokeStyle = '#ff4d5e'; x.lineWidth = 1.8 * k; x.beginPath(); x.moveTo(-2.6 * k, -4.4 * k); x.lineTo(2.6 * k, 1.4 * k); x.moveTo(2.6 * k, -4.4 * k); x.lineTo(-2.6 * k, 1.4 * k); x.stroke(); x.rotate(-0.12); x.lineCap = 'round'; for (let i = 0; i < 3; i++) { x.globalAlpha = Math.floor(o.phone * 2.4) % 4 > i ? 0.95 : 0.25; x.strokeStyle = '#fff'; x.lineWidth = 2.6 * k; x.beginPath(); x.arc(0, -13 * k, (6 + i * 6) * k, -PI * 0.75, -PI * 0.25); x.stroke(); } x.restore(); }
    if (o.puff != null) for (let i = 0; i < 9; i++) { const u = (o.puff * 1.2 + i / 9) % 1, d = i % 2 ? 1 : -1; x.fillStyle = 'rgba(214,196,164,' + 0.6 * (1 - u) + ')'; x.beginPath(); x.arc(q.x + d * (14 + u * 30) * k, q.y - (64 - i * 5 - u * 16) * k, (2 + u * 5.5) * k, 0, TAU); x.fill(); }
    if (o.steam != null) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const u = (o.steam * 1.5 + i / 3) % 1; x.fillStyle = 'rgba(255,255,255,' + 0.75 * (1 - u) + ')'; x.beginPath(); x.arc(q.x + d * h * (0.1 + u * 0.12), y + h * 0.06 - u * h * 0.1, h * (0.014 + u * 0.026), 0, TAU); x.fill(); }
  }

  // ------------------------------------------------ banquillo: dos suplentes por equipo tras una valla, solo en el pabellón
  const seats = new Map(), PEOPLE = Sim.CHARS.map((c, i) => (c.form ? -1 : i)).filter((i) => i >= 0);
  function seat(side, info) {
    const tm = R.teamColors(info), key = [side, info.team, tm.c1].join(); let s = seats.get(key); if (s) return s; if (seats.size > 7) seats.clear();
    const Z = 1.7, shot = (o, up) => { const c = document.createElement('canvas'); c.width = 116 * Z; c.height = 96 * Z; const x = c.getContext('2d'); x.scale(Z, Z); for (let i = 0; i < 2; i++) R.drawFigure(x, 36 + i * 44, 118 - (i ? up[1] : up[0]), 74, side ? 0.2 : 0.2, { char: PEOPLE[((info.char || 0) + 2 + i * 2 + side) % PEOPLE.length], team: info.team, name: 'S' + i + side, customization: Sim.normalizeCustomization({}), animations: {} }, i * 1.7, Object.assign({ flip: !!side }, o)); x.fillStyle = tm.c1; x.beginPath(); x.roundRect(6, 74, 104, 22, [5, 5, 0, 0]); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(6, 74, 104, 3); x.fillStyle = 'rgba(6,10,34,.26)'; x.globalCompositeOperation = 'source-atop'; x.fillRect(0, 0, 116, 96); return c; };
    s = { sit: shot({ hands: [[16, -46], [-14, -46]] }, [0, 0]), up: [shot({ joy: true }, [26, 18]), shot({ joy: true }, [17, 27])], oh: shot({ hands: [[11, -106], [-13, -106]] }, [6, 4]) }; seats.set(key, s); return s;
  }
  let oops = null, pend = null, shooter = -1; // un tiro que da en el aro y no entra: manos a la cabeza
  function bench(x, s, v, floor) {
    const f = R.fx, n = v.info.length; if ((v.venue || 'arena') !== 'arena' || s.wd || s.tr || R.opts.group || s.ph === 'countdown' || (window.Light && !Light.level)) return;
    const n0 = now(); if (pend != null && n0 - pend > 0.5) { if (shooter >= 0 && !f.joy) oops = { side: shooter < n / 2 ? 0 : 1, t: n0 }; pend = null; } if (oops && n0 - oops.t > 1.1) oops = null;
    for (const side of [0, 1]) { const a = seat(side, v.info[side * (n >> 1)] || {}), won = s.ph === 'over' && s.w === side, glad = won || (f.joy && f.joy.side === side), c = glad ? a.up[calm ? 0 : Math.floor(v.t * 5) % 2] : (oops && oops.side === side) || (s.ph === 'over' && s.w != null) ? a.oh : a.sit; x.drawImage(c, (side ? 640 : 320) - 58, floor - 144, 116, 96); }
  }
  const shot = (i) => { shooter = i; pend = null; }, rim = () => { pend = now(); };

  // ------------------------------------------------ cansancio: en la recta final, sudor y respiración
  let tired = 0;
  function tire(s, n) { const left = s.tm !== undefined ? s.tm : s.t; tired = calm || s.tr || n > 8 || s.ph === 'countdown' ? 0 : s.ot || s.overtime ? 1 : Number.isFinite(left) ? clamp(1 - left / 25, 0, 1) : 0; }
  function sweat(x, t, id) { if (tired < 0.15) return; x.fillStyle = 'rgba(190,232,255,.95)'; for (let i = 0; i < 3; i++) { if (i / 3 > tired) break; const u = (t * 0.75 + i * 0.37 + id * 0.19) % 1, a = [-9, 12.5, 1][i], b = [-84, -86, -72][i] + u * (i === 2 ? 14 : 11); x.globalAlpha = tired * (u < 0.15 ? u / 0.15 : 1 - max(0, u - 0.7) / 0.3); x.beginPath(); x.moveTo(a, b - 5); x.quadraticCurveTo(a + 3.2, b + 0.8, a, b + 2.4); x.quadraticCurveTo(a - 3.2, b + 0.8, a, b - 5); x.fill(); } x.globalAlpha = 1; }

  // ------------------------------------------------ la red de baloncesto: cada canasta la mueve a su manera
  const nets = [0, 1].map(() => ({ s: 0, v: 0, t: -9, kind: '' }));
  function net(k, kind) { const n = nets[k]; pend = null; if (!n || calm) return; n.kind = kind; n.v += kind === 'dunk' ? 9 : kind === 'swish' ? -5.5 : 2.5; const r = R.fx.rim[k]; if (r && kind === 'board') r.nv += (k ? 1 : -1) * 90; }
  function netStep(dt) { for (const n of nets) for (let i = 0; i < 2; i++) { const h = min(dt, 0.05) / 2; n.v += (-n.s * 210 - n.v * 6.5) * h; n.s = clamp(n.s + n.v * h, -0.55, 0.6); } }
  // ------------------------------------------------ la red de la portería: se estira por donde entra el balón
  const bulge = { dir: 0, u: 0.5, h: 0.4, t: 9, p: 0 };
  const goalNet = (dir, u, h, p) => Object.assign(bulge, { dir, u: clamp(u, 0.08, 0.92), h: clamp(h, 0.1, 0.85), t: 0, p: calm ? 0 : clamp(p, 0.5, 1.4) });
  const goalPush = (dir, u, h) => { if (bulge.dir !== dir || bulge.t > 1.6) return 0; const k = exp(-bulge.t * 2.6) * (0.55 + 0.45 * cos(bulge.t * 13)) * min(1, bulge.t * 14); return 46 * bulge.p * k * exp(-((u - bulge.u) ** 2 * 11 + (h - bulge.h) ** 2 * 5)); };

  // ------------------------------------------------ el último tiro: se calla todo menos el corazón
  let last = 0, live = false, beat = 0;
  // ¿Va por el aire un balón que puede decidir el partido?
  function deciding(s, sport) {
    if (s.tr || !(s.ph === 'play' || s.ph === 'live') || s.sp || s.cn || !s.b || !s.sc) return false; const gap = abs(s.sc[0] - s.sc[1]);
    if (sport === 'basketball') return s.b.h < 0 && ((!!s.bt && s.bt.tag === 'shot') || !!s.b.fl) && (!!s.bt || !!s.ot || (s.t <= 1.3 && gap <= 3));
    if (sport === 'turbo') return !s.overtime && s.tm <= 0 && gap <= 1 && !(s.hold > 0);
    return false;
  }
  function final(s, sport, dt, paused) { live = !paused && deciding(s, sport); last += ((live ? 1 : 0) - last) * (1 - exp(-dt * (live ? 9 : 5))); if (last < 0.01) last = 0; if (live) { beat -= dt; if (beat <= 0) { beat = 0.42; R.sfx('heart', 1.25); } } else beat = 0; }
  function shade(x) { // oscurece los bordes, sin tapar la jugada
    if (last < 0.02) return; const V = R.view, r = Math.hypot(V.VW, V.VH) / 2, g = x.createRadialGradient(V.VW / 2, V.VH / 2, r * 0.38, V.VW / 2, V.VH / 2, r); g.addColorStop(0, 'rgba(2,4,20,0)'); g.addColorStop(1, 'rgba(2,4,20,' + 0.78 * last + ')'); x.save(); R.viewIn(x); x.fillStyle = g; x.fillRect(0, 0, V.VW, V.VH); x.restore();
  }

  // ------------------------------------------------ números que ruedan
  function roll(el, from, to, ms, form) {
    form = form || String; el._to = to; if (calm || document.hidden || from === to) { el.textContent = form(to); return; }
    const t0 = performance.now(), step = () => { if (el._to !== to || !el.isConnected) return; const u = min(1, (performance.now() - t0) / ms); el.textContent = form(Math.round(lerp(from, to, 1 - (1 - u) ** 3))); if (u < 1) requestAnimationFrame(step); }; el.textContent = form(from); requestAnimationFrame(step);
  }
  let purse = null;
  // Las monedas de la portada: si suben, vuelan hasta el contador.
  function coins(els, n) {
    const was = purse; purse = n; for (const el of els) { if (!el) continue; if (el._to === n) continue; const seen = el.offsetParent && was != null; if (seen && n !== was) roll(el, was, n, 800); else { el._to = n; el.textContent = String(n); } if (seen && n > was) fly(el, min(12, 4 + Math.floor((n - was) / 40))); }
  }
  function fly(el, n) {
    if (calm || document.hidden || !window.Icons || !el.animate) return; const b = el.getBoundingClientRect(), x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
    for (let i = 0; i < n; i++) { const c = document.createElement('i'); c.className = 'fly-coin'; c.innerHTML = Icons.svg('coin'); document.body.appendChild(c); const x0 = innerWidth / 2 + (Math.random() - 0.5) * 150, y0 = innerHeight * 0.55 + (Math.random() - 0.5) * 90, end = () => c.remove(); setTimeout(() => R.sfx('coin', { force: 0.8, step: i * 1.6 }), 560 + i * 60); const a = c.animate([{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(.3)', opacity: 0 }, { transform: 'translate(' + x0 + 'px,' + (y0 - 34) + 'px) scale(1.15)', opacity: 1, offset: 0.3 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(.55)', opacity: 1 }], { duration: 640 + i * 60, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' }); a.onfinish = end; a.oncancel = end; }
  }
  // La tarjeta del final: cuando por fin se ve, todo sube desde cero.
  function card(root) {
    if (calm || !root) return; const all = [...root.querySelectorAll('.end-reward b, .st-row b, .end-stats td')].filter((el) => /^\+?\d+$/.test(el.textContent.trim())).slice(0, 48).map((el) => ({ el, v: +el.textContent, plus: el.textContent.trim()[0] === '+' ? '+' : '' })); if (!all.length) return; for (const q of all) q.el.textContent = q.plus + '0';
    const go = (n) => { if (!root.isConnected) return; if (n < 160 && window.Ending && Ending.on) { setTimeout(go, 250, n + 1); return; } all.forEach((q) => roll(q.el, 0, q.v, 750, (v) => q.plus + v)); if (all[0].plus) setTimeout(() => root.isConnected && R.sfx('coin'), 650); }; setTimeout(go, 120, 0);
  }

  // ------------------------------------------------ cortinilla: el balón (o la rueda) del deporte cruza la pantalla
  const ART = { basketball: 'ball', football: 'soccer', volley: 'volley', turbo: 'soccer', race: 'wheel' };
  const WHEEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" stroke-width="3.500"/><circle cx="12" cy="12" r="2.200"/><path d="M12 3.500v6M12 14.500v6M3.900 9.400l5.800 1.800M14.300 12.900l5.800 1.800M6.900 19l3.600-5M13.500 10l3.600-5"/></svg>';
  const ball = (sport) => { const a = ART[sport] || 'ball'; return a === 'wheel' ? WHEEL : window.Icons ? Icons.svg(a) : ''; };
  function curtain(w, sport) { const id = ART[sport] ? sport : 'basketball', em = w.querySelector('em'); w.dataset.sport = id; if (em && window.Icons) em.innerHTML = ball(id); }

  window.Detail = { life, pose, poke, whirl, over, ACTS: Object.keys(ACTS), bench, shot, rim, tire, sweat, net, nets, netStep, goalNet, goalPush, goalStep: (dt) => { bulge.t += dt; }, deciding, final, shade, get last() { return last; }, get live() { return live; }, get tired() { return tired; }, coins, card, roll, curtain, ball, fly, do: (act, flip) => { if (!calm && ACTS[act]) { me.want = act; me.flip = !!flip; } } };
})();
