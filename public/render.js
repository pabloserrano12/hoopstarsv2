/* HoopStars V2 - canvas art, effects and sound */
(function () {
  'use strict';
  const { W, H, FLOOR, PH, CHARS } = Sim, DEF_HOOPS = Sim.HOOPS;
  // Los aros cambian con los modos locos: se actualizan con cada estado que se dibuja.
  let HOOPS = Sim.HOOPS, HOOP_Y = Sim.HOOP_Y;
  function setHoops(s) {
    if (!s.md && !s.rl) { HOOPS = Sim.HOOPS; HOOP_Y = Sim.HOOP_Y; return; }
    HOOPS = Sim.hoopsOf(s.rl || s.md, s.gt).hoops; HOOP_Y = s.hy || Sim.HOOP_Y;
  }
  // Lo que se ve: el lienzo ocupa toda la pantalla y la cancha (960×540) se coloca dentro.
  // En horizontal sobra escenario alrededor; en vertical la cámara sigue la jugada de cerca.
  const view = { pad: 0, right: 0, cw: W, ch: H, px: 1, s: 1, VW: W, VH: H, yo: 0, fx: W / 2, win: 620, portrait: false };
  const layoutView = () => {
    view.portrait = view.cw / view.ch < 1.1;
    view.s = view.portrait ? view.cw / view.win : Math.min(view.cw / W, view.ch / H);
    view.VW = view.cw / view.s; view.VH = view.ch / view.s;
    view.yo = view.portrait ? Math.max(0, Math.min(view.VH - H, view.VH * (view.demo ? 0.42 : 0.62) - H + 40)) : (view.VH - H) * 0.42;
    if (!view.portrait) view.fx = W / 2;
  };
  const viewIn = (ctx) => { const k = view.s * view.px; ctx.setTransform(k, 0, 0, k, 0, 0); };
  const worldIn = (ctx) => { viewIn(ctx); ctx.translate(view.VW / 2 - view.fx, view.yo); };
  // Rótulos pensados para 960×540, centrados sobre la cancha.
  const uiK = () => Math.min(1, view.VW / W), uiX = () => (view.VW - W * uiK()) / 2, uiY = () => view.yo + (H - H * uiK()) / 2;
  const uiIn = (ctx) => { viewIn(ctx); ctx.translate(uiX(), uiY()); ctx.scale(uiK(), uiK()); };
  const bounds = () => ({ X0: Math.min(-30, view.fx - view.VW / 2 - 30) - view.pad, X1: Math.max(W + 30, view.fx + view.VW / 2 + 30) + view.right, Y0: -view.yo - 30, Y1: Math.max(H + 30, view.VH - view.yo + 30) });
  const fillAll = (ctx) => ctx.fillRect(-1600, -1600, W + 3200, H + 3200);
  const R = {};
  R.view = view;
  R.viewIn = viewIn;
  R.worldIn = worldIn;
  // 0: todo suena · 1: sin comentarista (repeticiones) · 2: en silencio (portada).
  R.quiet = 0;
  R.setView = (cw, ch, px) => { view.cw = cw; view.ch = ch; view.px = px; layoutView(); };
  const TAU = Math.PI * 2;
  // ------------------------------------------------------------- sonido
  // Los sonidos los hace SoundFX (soundfx.js); aquí solo se le avisa.
  let muted = false, narratorOn = true; const FX = window.SoundFX || { play() {}, unlock() {}, setVolume() {}, setMuted() {} };
  R.setMuted = (m) => { muted = !!m; FX.setMuted(muted); };
  R.setVolume = (v) => FX.setVolume(v);
  R.setNarrator = (on) => { narratorOn = !!on; if (!on && window.speechSynthesis) try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } };
  R.isMuted = () => muted;
  R.speaking = () => Date.now() < say.busyUntil && !muted && narratorOn;
  R.unlock = () => FX.unlock();
  R.sfx = (name, v) => { if (R.quiet < 2) FX.play(name, v); }; // v: fuerza (número) u opciones ({ force, release… })
  const momentVisuals = {
    two: ['bucket', 'easy', 'butter', 'magic', 'cash', 'cooking', 'crown', 'gold', 'carpet', 'referee', 'magic'],
    three: ['downtown', 'bang', 'web', 'logo', 'meteor', 'splash', 'commentator', 'robot', 'ice', 'lights-out', 'logo'],
    dunk: ['poster', 'wings', 'boom', 'eject', 'rubber-rim', 'clouds', 'map', 'shoe-wipe', 'rim-crack', 'replay', 'poster'],
  };
  const narratorMoments = Object.fromEntries(Object.entries(momentVisuals).map(([kind, visuals]) => [
    kind, visuals.map((visual, index) => ({ line: Sim.COMMENTARY_CALLS[kind][index], visual })),
  ]));
  const narratorLines = { block: Sim.COMMENTARY_CALLS.block };
  R.narratorMoments = narratorMoments;
  // ---- Comentarista: voz + subtítulos. Prioridad 1 = detalle, 2 = jugada, 3 = canasta/poder (grita e interrumpe).
  const say = { busyUntil: 0, prio: 0, lastMinor: 0, lastMid: 0, timer: null };
  R.opts = { subs: true, shake: true, flash: true };
  R.onSubtitle = null; R.canSpeak = () => narratorOn;
  R.say = (text, o) => {
    o = o || {};
    const prio = o.prio || 2, now = Date.now();
    if (!narratorOn || !text || R.quiet) return false;
    if (now < say.busyUntil && prio < 3 && prio <= say.prio) return false;
    if (prio === 1 && now - say.lastMinor < 3500) return false;
    if (prio === 2 && now - say.lastMid < 1400) return false;
    if (prio === 1) say.lastMinor = now; else if (prio === 2) say.lastMid = now;
    const shout = !!o.shout, rate = shout ? 1.2 : 1.1, shown = shout ? String(text).toUpperCase() : String(text);
    const ms = Math.max(1100, shown.length * 70 / rate);
    say.busyUntil = now + ms; say.prio = prio;
    if (R.onSubtitle) R.onSubtitle(shown, { shout, prio });
    clearTimeout(say.timer);
    say.timer = setTimeout(() => { if (R.onSubtitle) R.onSubtitle(null); }, ms + 900);
    if (say.timer.unref) say.timer.unref();
    if (muted || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return true;
    const utterance = new window.SpeechSynthesisUtterance(shown);
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    // Voz SIEMPRE masculina: se busca una voz masculina conocida; si no, cualquiera que no sea femenina, y el tono se baja siempre.
    const FEM = /\b(female|woman|zira|samantha|victoria|karen|moira|tessa|fiona|susan|hazel|helena|linda|heather|catherine|allison|ava|serena|kate|jenny|aria|emma|michelle|sara|paulina|monica|marisol|lucia|laura|elena|google us english)\b/i;
    const MALE = /\b(male|david|daniel|alex|fred|guy|tom|james|lee|george|matthew|aaron|mark|ryan|eric|brian|christopher|roger|steffan|davis|jason|tony|arthur|oliver|rishi|jorge|diego|pablo|carlos|juan|enrique|andres)\b/i;
    const english = voices.filter((voice) => /^en([_-]|$)/i.test(voice.lang));
    const pool = english.length ? english : voices;
    const maleVoice = pool.find((voice) => voice.gender === 'male' || (MALE.test(voice.name) && !FEM.test(voice.name))) || pool.find((voice) => !FEM.test(voice.name));
    utterance.voice = maleVoice || pool[0] || null;
    utterance.lang = utterance.voice && utterance.voice.lang ? utterance.voice.lang : 'en-US';
    utterance.rate = rate;
    utterance.pitch = shout ? 0.82 : 0.72; // grave siempre, también para frases con tono alto pedido
    utterance.volume = 1;
    if (prio >= 2 || window.speechSynthesis.speaking) window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  };
  R.narrate = (kind, momentIndex) => {
    if (momentIndex === -1 || (!narratorMoments[kind] && !narratorLines[kind])) return;
    const lines = narratorMoments[kind] ? narratorMoments[kind].map((moment) => moment.line) : narratorLines[kind];
    const index = Number.isInteger(momentIndex) ? Math.abs(momentIndex) % lines.length : Math.floor(Math.random() * lines.length);
    R.say(lines[index], { prio: 3, shout: true });
  };

  // ---------------------------------------------------------- efectos
  R.fx = { texts: [], particles: [], hoopFx: [], powerIntro: null, celebration: null, block: null, boardBreak: null, shake: 0, flash: 0, flashCol: '#fff', netT: [0, 0], trail: [], butterTrail: [], rim: [{ a: 0, v: 0, net: 0, nv: 0 }, { a: 0, v: 0, net: 0, nv: 0 }], dust: [], emotes: {}, joy: null, stop: 0, hype: 0, golden: false };
  R.addText = (x, y, txt, col, size) => R.fx.texts.push({ x, y, t: 0, txt, col: col || '#fff', size: size || 28 });
  R.resetFx = () => { R.fx.hoopFx = []; R.fx.powerIntro = null; R.fx.texts = []; R.fx.particles = []; R.fx.celebration = null; R.fx.block = null; R.fx.boardBreak = null; R.fx.shake = 0; R.fx.flash = 0; R.fx.netT = [0, 0]; R.fx.trail = []; R.fx.butterTrail = []; R.fx.rim = [{ a: 0, v: 0, net: 0, nv: 0 }, { a: 0, v: 0, net: 0, nv: 0 }]; R.fx.dust = []; R.fx.emotes = {}; R.fx.joy = null; R.fx.stop = 0; R.fx.hype = 0; R.fx.golden = false; for (const k of Object.keys(poses)) delete poses[k]; cam.z = 1; cam.bars = 0; trailPts = []; };
  // Golpe al aro: `power` es el empujón; el muelle hace el resto.
  R.hitRim = (k, power) => { const r = R.fx.rim[k]; if (r) { r.v += power; r.nv += power * 26; } };
  R.puff = (x, y, n, power) => { for (let i = 0; i < n; i++) { const a = Math.PI + Math.random() * Math.PI; R.fx.dust.push({ x: x + (Math.random() - 0.5) * 16, y, vx: Math.cos(a) * 90 * power, vy: Math.sin(a) * 34 * power, t: 0, r: 3 + Math.random() * 5 * power }); } };
  R.EMOTES = ['😂', '🔥', '👏', '😭', '💪', '🫡'];
  R.emote = (player, what) => { R.fx.emotes[player] = { t: 0, what }; R.sfx('emote'); };
  const scoreStyles = {
    two: { title: '¡CANASTA!', points: '+2 PUNTOS', sound: 'score-two', colors: ['#ffe34d', '#ff8a1a', '#fff', '#5dd6ff'], particles: 38 },
    three: { title: '¡TRIPLE!', points: '+3 PUNTOS', sound: 'score-three', colors: ['#5dd6ff', '#b37bff', '#ff5fa2', '#fff'], particles: 64 },
    dunk: { title: '¡BOOM!', points: 'MATE · +2', sound: 'score-dunk', colors: ['#ff4f8b', '#ffe34d', '#ff8a1a', '#fff'], particles: 72 },
  };
  const scoreLooks = {
    confetti: { colors: ['#ffe34d', '#ff8a1a', '#fff', '#5dd6ff'], shape: 'confetti', rings: 1, particles: 42 },
    arcade: { colors: ['#00f5ff', '#ff3cf7', '#ffe600', '#fff'], shape: 'pixel', rings: 2, particles: 48 },
    starburst: { colors: ['#fff', '#ffe34d', '#ff8a1a', '#5dd6ff'], shape: 'star', rings: 3, particles: 54 },
    rainbow: { colors: ['#ff4664', '#ffb52e', '#f7ec4a', '#47e58b', '#42d4ff', '#b568ff'], shape: 'diamond', rings: 5, particles: 58 },
    fireworks: { colors: ['#5dd6ff', '#b37bff', '#ff5fa2', '#ffe34d', '#fff'], shape: 'star', rings: 4, particles: 74 },
    lightning: { colors: ['#dffaff', '#5dd6ff', '#477bff', '#fff'], shape: 'bolt', rings: 2, particles: 52 },
    prism: { colors: ['#ff5fa2', '#b37bff', '#5dd6ff', '#7be3a1', '#fff'], shape: 'diamond', rings: 5, particles: 68 },
    comet: { colors: ['#fff', '#8cf5ff', '#45a7ff', '#b37bff'], shape: 'streak', rings: 2, particles: 58 },
    shockwave: { colors: ['#ff4f8b', '#ffe34d', '#ff8a1a', '#fff'], shape: 'pixel', rings: 5, particles: 76 },
    comic: { colors: ['#ffe34d', '#ff4f8b', '#5dd6ff', '#fff'], shape: 'burst', rings: 2, particles: 60 },
    meteor: { colors: ['#fff', '#ff8a1a', '#ff4f8b', '#ffe34d'], shape: 'streak', rings: 3, particles: 72 },
    inferno: { colors: ['#fff49b', '#ffbd35', '#ff622e', '#e92765'], shape: 'flame', rings: 3, particles: 78 },
    coinrain: { colors: ['#fff49b', '#ffd34d', '#ff9d2e', '#fff'], shape: 'coin', rings: 4, particles: 82 },
    golden: { colors: ['#fff', '#ffd34d', '#ff9d2e', '#fff49b'], shape: 'star', rings: 5, particles: 88 },
    arctic: { colors: ['#effcff', '#78ecff', '#58aaff', '#fff'], shape: 'crystal', rings: 3, particles: 70 },
    bang: { colors: ['#fff', '#ff5268', '#ffd34d', '#5dd6ff'], shape: 'burst', rings: 4, particles: 80 },
  };
  R.scoreStyles = scoreStyles;
  R.scoreLooks = scoreLooks;
  // ---- Animaciones del aro: únicas para canastas normales de 2 y 3 (la misma función dibuja la tienda y el partido).
  const POWER_PHRASES = [
    'Now I will hereby use the power of my ancestor, {N}!',
    'Behold! The ancient technique of {N}!',
    '{N}, lend me your strength!',
    'Witness the legend of {N}!',
    'By the will of {N}, nothing can stop me!',
    'The spirit of {N} flows through me!',
    'I unleash the forbidden move of {N}!',
    'Ancestors of the court, hear me! {N}, now!',
  ];
  R.POWER_PHRASES = POWER_PHRASES;
  R.powerPhrase = (kind) => POWER_PHRASES[Math.floor(Math.random() * POWER_PHRASES.length)].replace('{N}', ({ stick: 'PALITO', bird: 'ANDRÉS', 'catapult-bomb': 'JOSE', guillermo: 'GUILLERMO', gonzalo: 'GONZALO', serrano: 'SERRANO', mikel: 'MIKEL', herrer: 'HERRER', alex: 'ALEX', nico: 'NICO', antman: 'GONZALÍN', soccer: 'HUGI' })[kind] || 'HUGI');
  const HOOP_DUR = { two: 0.35, three: 0.5, dunk: 0.5 };
  const HOOP_FALLBACK = { style: 'flash', accent: '#ffd34d' };
  function launchHoopFx(f, e, kind, momentIndex, accent, hoopStyle) {
    const hoop = HOOPS[e.p];
    f.hoopFx.push({ x: hoop.cx, y: HOOP_Y, t: 0, kind, style: hoopStyle || HOOP_FALLBACK.style, color: accent || HOOP_FALLBACK.accent, seed: (Math.random() * 1e6) | 0, dur: HOOP_DUR[kind] });
    if (f.hoopFx.length > 6) f.hoopFx.shift();
    R.sfx(scoreStyles[kind].sound);
    R.narrate(kind, momentIndex);
    f.netT[e.p] = kind === 'three' ? 0.8 : 0.55;
  }
  const hash01 = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; n = Math.imul(n ^ (n >>> 13), 3266489917) >>> 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  R.HOOP_DUR = HOOP_DUR;
  R.drawHoopFx = function (ctx, fx) {
    const u = Math.min(1, fx.t / fx.dur), three = fx.kind !== 'two', k = three ? 1.45 : 1, fade = 1 - u, col = fx.color;
    const x = fx.x, y = fx.y, rw = 26;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // capa común: brillo del aro, destello de la red y chispas (todo dentro de ~90 px del aro)
    ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = col; ctx.lineWidth = three ? 6 : 4.5; ctx.shadowColor = col; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.ellipse(x, y, rw, 7, 0, 0, TAU); ctx.stroke();
    ctx.shadowBlur = 0; ctx.globalAlpha = Math.max(0, 1 - u * 2.2) * 0.9; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 20 + u * 36 * k); ctx.stroke();
    const sparks = fx.kind === 'two' ? 9 : 15;
    for (let i = 0; i < sparks; i++) {
      const an = hash01(fx.seed + i * 17) * TAU, sp = (28 + hash01(fx.seed + i * 29) * 46) * k;
      ctx.globalAlpha = fade; ctx.fillStyle = i % 2 ? '#fff' : col;
      ctx.beginPath(); ctx.arc(x + Math.cos(an) * sp * Math.sqrt(u), y + Math.sin(an) * sp * 0.8 * Math.sqrt(u) + 34 * u * u, 2.4 * (1 - u * 0.5), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    switch (fx.style) {
      case 'electric': {
        const bolts = three ? 5 : 3;
        for (let b = 0; b < bolts; b++) {
          const flick = Math.floor(fx.t * 24) + b * 7 + fx.seed;
          ctx.strokeStyle = b % 2 ? '#ffffff' : col; ctx.lineWidth = three ? 2.4 : 1.8; ctx.globalAlpha = fade * 0.95; ctx.shadowColor = col; ctx.shadowBlur = 8;
          ctx.beginPath(); let px = x - rw, py = y;
          ctx.moveTo(px, py);
          for (let n = 1; n <= 6; n++) { px = x - rw + (n / 6) * rw * 2; py = y + (hash01(flick * 31 + n) - 0.5) * (14 + b * 4) * k; ctx.lineTo(px, py); }
          ctx.stroke();
        }
        break;
      }
      case 'flash': {
        const r = (three ? 64 : 46), g = ctx.createRadialGradient(x, y, 2, x, y, r * (0.6 + 0.4 * u));
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = fade * fade; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 1.2, r * 0.6, 0, 0, TAU); ctx.fill();
        if (three) { ctx.globalAlpha = fade * 0.8; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, rw + 6, 9, 0, 0, TAU); ctx.stroke(); }
        break;
      }
      case 'ripple': {
        const n = three ? 4 : 3;
        for (let i = 0; i < n; i++) {
          const rt = u * 1.5 - i * 0.18; if (rt < 0 || rt > 1) continue;
          ctx.globalAlpha = (1 - rt) * 0.9; ctx.strokeStyle = i % 2 ? '#fff' : col; ctx.lineWidth = 3 * (1 - rt) + 1;
          ctx.beginPath(); ctx.ellipse(x, y + 4, rw + rt * 52 * k, 7 + rt * 16 * k, 0, 0, TAU); ctx.stroke();
        }
        break;
      }
      case 'pulse': {
        const beat = three ? 2 : 1, pul = Math.abs(Math.sin(u * Math.PI * beat));
        ctx.globalAlpha = fade * 0.95; ctx.strokeStyle = col; ctx.lineWidth = 3 + pul * 5 * k; ctx.shadowColor = col; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.ellipse(x, y, rw, 7, 0, 0, TAU); ctx.stroke();
        const bh = (three ? 90 : 62) * Math.min(1, u * 3), g = ctx.createLinearGradient(0, y, 0, y + bh);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = fade * 0.8; ctx.fillStyle = g; ctx.fillRect(x - 9 * k, y, 18 * k, bh);
        break;
      }
      case 'halo': {
        const r = (three ? 78 : 56) * (0.7 + 0.5 * Math.sin(Math.min(1, u * 1.4) * Math.PI / 2)), a = Math.sin(Math.min(1, u) * Math.PI);
        const g = ctx.createRadialGradient(x, y, 4, x, y, r); g.addColorStop(0, col); g.addColorStop(0.5, col + '55'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a * 0.75; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        const n = three ? 10 : 6; ctx.fillStyle = '#fff';
        for (let i = 0; i < n; i++) { const an = (i / n) * TAU + u * 2, rr2 = r * 0.7 * u + 10; ctx.globalAlpha = fade; ctx.beginPath(); ctx.arc(x + Math.cos(an) * rr2, y + Math.sin(an) * rr2 * 0.6, 2, 0, TAU); ctx.fill(); }
        break;
      }
      case 'ring': {
        const rings = three ? 2 : 1;
        for (let i = 0; i < rings; i++) {
          const rt = u * 1.3 - i * 0.22; if (rt < 0 || rt > 1) continue;
          ctx.globalAlpha = (1 - rt); ctx.strokeStyle = i ? '#fff' : col; ctx.lineWidth = 5 * (1 - rt) + 1; ctx.shadowColor = col; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(x, y, 14 + rt * 58 * k, 0, TAU); ctx.stroke();
        }
        break;
      }
      default: break;
    }
    ctx.restore();
  };
  function launchScoreCelebration(f, e, kind, animation, momentIndex, accent, teamMark, hoopStyle) {
    // Canastas normales (2, 3 y mates, sin poder): solo animación pequeña en el aro. Lo grande queda para poderes y mates.
    if (!e.special) { launchHoopFx(f, e, kind, momentIndex, accent, hoopStyle); return; }
    const style = scoreStyles[kind], look = scoreLooks[animation] || scoreLooks[kind === 'dunk' ? 'shockwave' : kind === 'three' ? 'fireworks' : 'confetti'];
    const hoop = HOOPS[e.p], colors = accent ? [look.colors[0], accent].concat(look.colors.slice(1)) : look.colors;
    const moments = narratorMoments[kind], noCommentary = momentIndex === -1;
    const selected = noCommentary ? Math.floor(Math.random() * moments.length) : Number.isInteger(momentIndex) ? Math.abs(momentIndex) % moments.length : Math.floor(Math.random() * moments.length);
    const moment = moments[selected];
    f.celebration = {
      kind, animation, moment: moment.visual, momentIndex: selected, title: noCommentary ? '' : moment.line, points: style.points, t: 0,
      x: hoop.cx, y: HOOP_Y, colors, rings: look.rings, accent: accent || colors[1],
      scorer: e.scorer, defender: e.defender, scorerX: e.scorerX, scorerY: e.scorerY,
      targetX: e.targetX, targetY: e.targetY, teamMark,
    };
    for (let i = 0; i < look.particles; i++) {
      const angle = Math.random() * TAU, speed = 110 + Math.random() * (kind === 'dunk' ? 270 : 210);
      const sourceX = animation === 'fireworks' || animation === 'rainbow' ? hoop.cx + (Math.random() - 0.5) * 70 : hoop.cx;
      f.particles.push({
        x: sourceX, y: HOOP_Y, px: sourceX, py: HOOP_Y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - (kind === 'dunk' ? 85 : 35),
        age: 0, life: 0.8 + Math.random() * 0.55, size: 4 + Math.random() * 7,
        color: colors[i % colors.length], spin: (Math.random() - 0.5) * 12,
        rotation: Math.random() * TAU, shape: look.shape,
      });
    }
    R.sfx(style.sound);
    R.narrate(kind, noCommentary ? -1 : selected);
    f.shake = kind === 'dunk' ? 15 : kind === 'three' ? 8 : 5;
    f.flash = kind === 'dunk' ? 0.32 : 0.2;
    f.flashCol = kind === 'dunk' ? '#ff4f8b' : kind === 'three' ? '#5dd6ff' : '#ffe34d';
    f.netT[e.p] = 0.9;
  }
  function launchBlockEffect(f, e, animation, accent, momentIndex) {
    animation = scoreLooks[animation] ? animation : 'lightning';
    const look = scoreLooks[animation], colors = accent ? [look.colors[0], accent].concat(look.colors.slice(1)) : look.colors;
    f.block = { t: 0, x: e.x == null ? W / 2 : e.x, y: e.y == null ? 250 : e.y, animation, colors, accent: accent || colors[1] };
    for (let i = 0; i < 36; i++) {
      const angle = Math.random() * TAU, speed = 140 + Math.random() * 260;
      f.particles.push({
        x: f.block.x, y: f.block.y, px: f.block.x, py: f.block.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        age: 0, life: 0.35 + Math.random() * 0.35, size: 4 + Math.random() * 8,
        color: colors[i % colors.length], spin: (Math.random() - 0.5) * 14,
        rotation: Math.random() * TAU, shape: i % 2 ? 'bolt' : look.shape,
      });
    }
    R.sfx('block'); R.narrate('block', momentIndex);
    f.shake = 11; f.flash = 0.24; f.flashCol = colors[0];
  }
  function makeBoardBreak(e) {
    let seed = ((e.id || 1) * 2654435761) >>> 0;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const hoop = HOOPS[e.side];
    return {
      t: 0, side: e.side, shards: Array.from({ length: 48 }, (_, i) => ({
        x: (hoop.bx0 + hoop.bx1) / 2, y: 210 + random() * 65,
        vx: (random() - 0.5) * 560, vy: -150 - random() * 430,
        rotation: random() * TAU, spin: (random() - 0.5) * 14,
        size: 7 + random() * 17, color: i % 3 ? '#dffaff' : '#9deaff',
      })),
    };
  }
  R.updateFx = (dt) => {
    const f = R.fx;
    for (const t of f.texts) t.t += dt;
    f.texts = f.texts.filter((t) => t.t < 1.3);
    for (const p of f.particles) {
      p.px = p.x; p.py = p.y;
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 330 * dt; p.vx *= Math.max(0, 1 - dt * 0.35); p.rotation += p.spin * dt;
    }
    f.particles = f.particles.filter((p) => p.age < p.life);
    for (const p of f.butterTrail) p.age += dt;
    f.butterTrail = f.butterTrail.filter((p) => p.age < 0.6);
    for (const h of f.hoopFx) h.t += dt;
    f.hoopFx = f.hoopFx.filter((h) => h.t < h.dur);
    if (f.powerIntro) { f.powerIntro.t += dt; if (f.powerIntro.t > f.powerIntro.dur) f.powerIntro = null; }
    if (f.celebration) {
      f.celebration.t += dt * 2; // todo el festejo, al doble de velocidad: dura la mitad
      if (f.celebration.t > 1.55) f.celebration = null;
    }
    if (f.block) {
      f.block.t += dt;
      if (f.block.t > 0.75) f.block = null;
    }
    if (f.boardBreak) {
      f.boardBreak.t += dt;
      for (const shard of f.boardBreak.shards) {
        shard.x += shard.vx * dt; shard.y += shard.vy * dt;
        shard.vy += 520 * dt; shard.rotation += shard.spin * dt;
      }
      if (f.boardBreak.t > 1.7) f.boardBreak = null;
    }
    if (window.Detail) { Detail.netStep(dt); Detail.goalStep(dt); }
    // muelle amortiguado del aro y de la red
    for (const r of f.rim) for (let i = 0; i < 2; i++) { const h = dt / 2; r.v += (-r.a * 900 - r.v * 7) * h; r.a += r.v * h; r.nv += (-r.net * 170 - r.nv * 3.2) * h; r.net += r.nv * h; r.a = Math.max(-0.35, Math.min(0.35, r.a)); r.net = Math.max(-16, Math.min(16, r.net)); }
    for (const d of f.dust) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - dt * 4; }
    f.dust = f.dust.filter((d) => d.t < 0.5);
    for (const k of Object.keys(f.emotes)) { f.emotes[k].t += dt; if (f.emotes[k].t > 2.4) delete f.emotes[k]; }
    if (f.joy) { f.joy.t += dt; if (f.joy.t > 0.75) f.joy = null; }
    f.hype = Math.max(f.hypeMin || 0, f.hype - dt * 0.45);
    f.shake = Math.max(0, f.shake - dt * 30);
    f.flash = Math.max(0, f.flash - dt * 2.5);
    f.netT[0] = Math.max(0, f.netT[0] - dt); f.netT[1] = Math.max(0, f.netT[1] - dt);
  };

  function starPath(ctx, x, y, outer, inner, points) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / points, radius = i % 2 ? inner : outer;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
      else ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
    }
    ctx.closePath();
  }
  function drawScreenEffect(ctx, c) {
    const duration = c.duration || 1.55;
    const fade = Math.max(0, Math.min(1, c.t * 8, (duration - c.t) * 4));
    ctx.save();
    switch (c.animation) {
      case 'confetti':
        ctx.globalAlpha = fade * 0.68;
        for (let i = 0; i < 62; i++) {
          const x = (i * 157 + Math.sin(c.t * 3 + i) * 24 + W) % W;
          const y = (i * 83 + c.t * (110 + i % 5 * 28)) % H;
          ctx.save(); ctx.translate(x, y); ctx.rotate(c.t * 4 + i);
          ctx.fillStyle = c.colors[i % c.colors.length]; ctx.fillRect(-3, -7, 6, 14); ctx.restore();
        }
        break;
      case 'arcade':
        ctx.globalAlpha = fade * 0.18; ctx.fillStyle = '#171044'; fillAll(ctx);
        ctx.globalAlpha = fade * 0.48; ctx.strokeStyle = '#00f5ff'; ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        ctx.globalAlpha = fade * 0.35; ctx.fillStyle = '#ff3cf7'; ctx.fillRect(0, (c.t * 380) % H, W, 9);
        break;
      case 'starburst':
        ctx.globalAlpha = fade * 0.55; ctx.strokeStyle = '#ffe34d'; ctx.lineWidth = 4;
        for (let i = 0; i < 30; i++) {
          const a = i * TAU / 30 + c.t * 0.25;
          ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * 100, H / 2 + Math.sin(a) * 70);
          ctx.lineTo(W / 2 + Math.cos(a) * 720, H / 2 + Math.sin(a) * 520); ctx.stroke();
        }
        break;
      case 'rainbow': {
        ctx.globalAlpha = fade * 0.27;
        const gradient = ctx.createLinearGradient(0, 0, W, H);
        c.colors.forEach((color, i) => gradient.addColorStop(i / (c.colors.length - 1), color));
        ctx.fillStyle = gradient; fillAll(ctx);
        ctx.globalAlpha = fade * 0.72; ctx.lineWidth = 18;
        for (let i = 0; i < c.colors.length; i++) {
          ctx.strokeStyle = c.colors[i]; ctx.beginPath();
          ctx.arc(W / 2, H + 110, 180 + i * 27, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        }
        break;
      }
      case 'fireworks':
        for (let burst = 0; burst < 3; burst++) {
          const x = W * (0.18 + burst * 0.32), y = H * (0.23 + (burst % 2) * 0.2);
          const radius = 30 + ((c.t * 320 + burst * 95) % 180);
          ctx.globalAlpha = fade * (1 - (radius - 30) / 180) * 0.8;
          ctx.strokeStyle = c.colors[burst % c.colors.length]; ctx.lineWidth = 4;
          for (let ray = 0; ray < 14; ray++) {
            const a = ray * TAU / 14;
            ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * radius * 0.38, y + Math.sin(a) * radius * 0.38);
            ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius); ctx.stroke();
          }
        }
        break;
      case 'lightning':
        ctx.globalAlpha = fade * 0.13; ctx.fillStyle = '#3979ff'; fillAll(ctx);
        ctx.globalAlpha = fade * 0.86; ctx.strokeStyle = '#e8fdff'; ctx.lineWidth = 8; ctx.lineJoin = 'round';
        ctx.shadowColor = '#5dd6ff'; ctx.shadowBlur = 26;
        for (let bolt = 0; bolt < 3; bolt++) {
          ctx.beginPath(); ctx.moveTo(W * (0.12 + bolt * 0.37), -20);
          for (let i = 1; i <= 8; i++) {
            const x = W * (0.12 + bolt * 0.37) + Math.sin(c.t * 35 + bolt * 2 + i * 4) * 70;
            ctx.lineTo(x, i * (H + 40) / 8);
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        break;
      case 'prism':
        ctx.globalAlpha = fade * 0.24;
        for (let i = -4; i < 12; i++) {
          ctx.fillStyle = c.colors[(i + 4) % c.colors.length];
          const offset = (c.t * 170) % 130;
          ctx.beginPath(); ctx.moveTo(i * 120 + offset, 0); ctx.lineTo(i * 120 + 65 + offset, 0);
          ctx.lineTo(i * 120 - 200 + 65 + offset, H); ctx.lineTo(i * 120 - 200 + offset, H); ctx.closePath(); ctx.fill();
        }
        break;
      case 'comet': {
        ctx.globalAlpha = fade * 0.25; ctx.fillStyle = '#08233f'; fillAll(ctx);
        const x = -220 + (c.t / 1.55) * (W + 440), y = H * 0.35 + Math.sin(c.t * 4) * 35;
        const gradient = ctx.createLinearGradient(x - 300, y + 100, x + 20, y - 10);
        gradient.addColorStop(0, 'rgba(69,167,255,0)'); gradient.addColorStop(0.7, '#45a7ff'); gradient.addColorStop(1, '#fff');
        ctx.globalAlpha = fade * 0.82; ctx.fillStyle = gradient; ctx.beginPath();
        ctx.moveTo(x - 350, y + 85); ctx.lineTo(x + 24, y - 12); ctx.lineTo(x - 12, y + 22); ctx.closePath(); ctx.fill();
        break;
      }
      case 'shockwave':
        ctx.globalAlpha = fade * 0.14; ctx.fillStyle = '#a21c3d'; fillAll(ctx);
        for (let i = 0; i < 4; i++) {
          const progress = (c.t / 0.9 + i * 0.24) % 1;
          ctx.globalAlpha = fade * (1 - progress) * 0.86; ctx.strokeStyle = c.colors[i % c.colors.length]; ctx.lineWidth = 9 - progress * 6;
          ctx.beginPath(); ctx.arc(W / 2, H / 2, 45 + progress * 680, 0, TAU); ctx.stroke();
        }
        break;
      case 'comic':
        ctx.globalAlpha = fade * 0.38; ctx.fillStyle = '#ffe34d'; fillAll(ctx);
        ctx.globalAlpha = fade * 0.72; ctx.fillStyle = '#ff4f8b';
        starPath(ctx, W / 2, H / 2, 410, 250, 20); ctx.fill();
        ctx.globalAlpha = fade * 0.88; ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.stroke();
        break;
      case 'meteor':
        ctx.globalAlpha = fade * 0.14; ctx.fillStyle = '#4d102a'; fillAll(ctx);
        ctx.lineWidth = 8; ctx.lineCap = 'round';
        for (let i = 0; i < 15; i++) {
          const x = (i * 137 + c.t * 420) % (W + 200) - 100, y = (i * 71 + c.t * 210) % (H + 100) - 50;
          ctx.globalAlpha = fade * (0.35 + (i % 3) * 0.18); ctx.strokeStyle = c.colors[i % c.colors.length];
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 105, y - 75); ctx.stroke();
        }
        break;
      case 'inferno': {
        ctx.globalAlpha = fade; const wash = ctx.createLinearGradient(0, H, 0, 0);
        wash.addColorStop(0, 'rgba(255,45,0,.64)'); wash.addColorStop(0.42, 'rgba(255,105,0,.22)'); wash.addColorStop(1, 'rgba(255,205,20,.04)');
        ctx.fillStyle = wash; fillAll(ctx);
        for (let i = 0; i < 32; i++) {
          const x = (i + 0.5) * W / 32, flicker = Math.sin(c.t * 17 + i * 2.2);
          const height = 50 + (0.5 + 0.5 * flicker) * 150, width = W / 32 + 13;
          const fire = ctx.createLinearGradient(0, H, 0, H - height);
          fire.addColorStop(0, '#ff351b'); fire.addColorStop(0.52, '#ff8b22'); fire.addColorStop(1, '#fff29a');
          ctx.globalAlpha = fade * (0.58 + 0.2 * flicker); ctx.fillStyle = fire; ctx.beginPath();
          ctx.moveTo(x - width / 2, H); ctx.quadraticCurveTo(x - width * 0.28, H - height * 0.34, x - width * 0.16, H - height * 0.72);
          ctx.lineTo(x, H - height); ctx.lineTo(x + width * 0.18, H - height * 0.62);
          ctx.quadraticCurveTo(x + width * 0.53, H - height * 0.35, x + width / 2, H); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'coinrain': {
        ctx.globalAlpha = fade * 0.8;
        for (let i = 0; i < 55; i++) {
          const x = (i * 181 + c.t * 90) % (W + 60) - 30, y = (i * 97 + c.t * (220 + i % 4 * 35)) % (H + 80) - 40;
          ctx.save(); ctx.translate(x, y); ctx.rotate(c.t * 5 + i);
          ctx.fillStyle = c.colors[i % c.colors.length]; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
          ctx.fillStyle = '#9a6508'; ctx.fillRect(-2, -5, 4, 10); ctx.restore();
        }
        break;
      }
      case 'golden': {
        ctx.globalAlpha = fade * 0.22; ctx.fillStyle = '#ffd34d'; fillAll(ctx);
        ctx.globalAlpha = fade * 0.9;
        for (let i = 0; i < 18; i++) {
          const a = i * TAU / 18 + c.t * 0.35, x = W / 2 + Math.cos(a) * (180 + i % 3 * 35), y = H / 2 + Math.sin(a) * (130 + i % 4 * 28);
          ctx.fillStyle = c.colors[i % c.colors.length]; ctx.beginPath(); ctx.arc(x, y, 5 + i % 4 * 3, 0, TAU); ctx.fill();
        }
        break;
      }
      case 'arctic': {
        ctx.globalAlpha = fade * 0.25;
        const wash = ctx.createLinearGradient(0, 0, 0, H); wash.addColorStop(0, '#baf7ff'); wash.addColorStop(1, '#376fa8');
        ctx.fillStyle = wash; fillAll(ctx);
        ctx.globalAlpha = fade * 0.85; ctx.strokeStyle = '#effcff'; ctx.lineWidth = 2;
        for (let i = 0; i < 30; i++) {
          const x = (i * 83 + c.t * 55) % (W + 40), y = (i * 47 + c.t * 30) % H;
          ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, y + 12); ctx.moveTo(x - 10, y - 6); ctx.lineTo(x + 10, y + 6); ctx.moveTo(x - 10, y + 6); ctx.lineTo(x + 10, y - 6); ctx.stroke();
        }
        break;
      }
      case 'bang': {
        ctx.globalAlpha = fade * 0.36; ctx.fillStyle = '#ff5268'; fillAll(ctx);
        ctx.globalAlpha = fade; ctx.translate(W / 2, H / 2); ctx.fillStyle = '#ffe34d';
        ctx.beginPath();
        for (let i = 0; i < 32; i++) { const a = i * TAU / 32, r = i % 2 ? 120 : 260; if (!i) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill(); break;
      }
      default: break;
    }
    ctx.restore();
  }
  function drawMomentEffect(ctx, c) {
    const fade = Math.max(0, Math.min(1, c.t * 8, (1.55 - c.t) * 4));
    const x = Number.isFinite(c.scorerX) ? c.scorerX : W / 2;
    const y = Number.isFinite(c.scorerY) ? c.scorerY : 320;
    const tx = Number.isFinite(c.targetX) ? c.targetX : c.x;
    const ty = Number.isFinite(c.targetY) ? c.targetY : c.y;
    const accent = c.accent || '#36c9ff';
    const label = (text, px, py, size, color) => {
      if (window.Icons && Icons.draw(ctx, text, px, py, size, color || accent)) return;
      ctx.font = '900 ' + size + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, size / 8); ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(text, px, py);
      ctx.fillStyle = color || accent; ctx.fillText(text, px, py);
    };
    const card = (px, py, w, h, color) => {
      ctx.fillStyle = 'rgba(8,10,28,.78)'; rr(ctx, px - w / 2, py - h / 2, w, h, 14); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = color || accent; ctx.stroke();
    };
    ctx.save(); ctx.globalAlpha = fade;
    switch (c.moment) {
      case 'bucket':
        label('🪣', c.x, c.y - 78, 64); label('+2', c.x + 42, c.y - 122, 34, '#ffe34d');
        for (let i = 0; i < 3; i++) { ctx.fillStyle = '#ffe34d'; ctx.beginPath(); ctx.arc(c.x - 25 + i * 25, c.y - 48, 7, 0, TAU); ctx.fill(); }
        break;
      case 'easy':
        ctx.save(); ctx.translate(W / 2, 210); ctx.rotate(-0.09);
        card(0, 0, 260, 100, '#ff5268'); label('EASY', 0, 0, 54, '#fff');
        ctx.strokeStyle = '#ff5268'; ctx.lineWidth = 9; ctx.strokeRect(-148, -62, 296, 124); ctx.restore(); break;
      case 'butter':
        ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.shadowColor = '#fff08a'; ctx.shadowBlur = 22;
        ctx.beginPath(); ctx.moveTo(c.x - 220, 395); ctx.quadraticCurveTo(c.x, 330, c.x + 110, 388); ctx.stroke();
        ctx.shadowBlur = 0; label('🧈', c.x - 130, 365, 42); break;
      case 'magic':
        label('🪄', tx, ty - 28, 54);
        ctx.strokeStyle = accent; ctx.lineWidth = 4;
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + c.t; ctx.beginPath(); ctx.moveTo(tx + Math.cos(a) * 16, ty + Math.sin(a) * 16); ctx.lineTo(tx + Math.cos(a) * (34 + i % 2 * 8), ty + Math.sin(a) * (34 + i % 2 * 8)); ctx.stroke(); }
        break;
      case 'cash':
        ctx.fillStyle = '#303d4b'; rr(ctx, c.x - 62, c.y - 118, 124, 95, 10); ctx.fill();
        ctx.fillStyle = '#b8ee4b'; rr(ctx, c.x - 45, c.y - 103, 90, 43, 5); ctx.fill();
        label('$$$', c.x, c.y - 82, 28, '#12321a');
        ctx.fillStyle = '#d2d7df'; ctx.fillRect(c.x - 52, c.y - 48, 104, 8);
        for (let i = 0; i < 4; i++) { ctx.fillStyle = accent; ctx.fillRect(c.x - 40 + i * 22, c.y - 34, 12, 9); }
        ctx.fillStyle = '#202632'; ctx.fillRect(c.x - 58, c.y - 18, 116, 22); break;
      case 'cooking':
        label('🍳', x, y - 52, 62); label('🔥', x + 36, y - 94, 30, '#ff8a1a'); break;
      case 'crown':
        label('👑', x, y - 64, 54, '#ffe34d'); break;
      case 'gold':
        ctx.fillStyle = 'rgba(255,211,77,.18)'; ctx.beginPath(); ctx.arc(c.x, c.y, 100 + Math.sin(c.t * 12) * 15, 0, TAU); ctx.fill();
        ctx.shadowColor = '#ffe34d'; ctx.shadowBlur = 30; ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(c.x, c.y - 45, 28, 0, TAU); ctx.fill();
        ctx.shadowBlur = 0; label('✦', c.x + 42, c.y - 84, 26, '#fff49b'); break;
      case 'carpet':
        ctx.fillStyle = '#d92555'; ctx.beginPath(); ctx.moveTo(x - 48, FLOOR - 2); ctx.lineTo(x + 48, FLOOR - 2); ctx.lineTo(x + 112, FLOOR - 112); ctx.lineTo(x - 112, FLOOR - 112); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffe34d'; ctx.lineWidth = 4; ctx.stroke(); label('✨', x - 76, FLOOR - 90, 20, '#fff'); label('✨', x + 75, FLOOR - 90, 20, '#fff'); break;
      case 'referee':
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 11; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(W / 2, 162, 23, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W / 2, 188); ctx.lineTo(W / 2, 262); ctx.moveTo(W / 2, 202); ctx.lineTo(W / 2 - 48, 145); ctx.moveTo(W / 2, 202); ctx.lineTo(W / 2 + 48, 145); ctx.stroke();
        label('COUNT IT!', W / 2, 310, 29); break;
      case 'downtown':
        ctx.fillStyle = 'rgba(7,12,35,.52)'; fillAll(ctx);
        for (let i = 0; i < 12; i++) {
          const bw = 42 + (i % 3) * 15, bh = 105 + (i * 37 % 150), bx = i * 84 - 10;
          ctx.fillStyle = i % 2 ? '#202c63' : '#303d7a'; ctx.fillRect(bx, H - bh, bw, bh);
          ctx.fillStyle = accent; for (let wy = H - bh + 14; wy < H - 12; wy += 28) for (let wx = bx + 9; wx < bx + bw - 6; wx += 18) ctx.fillRect(wx, wy, 6, 9);
        }
        label('DOWNTOWN', W / 2, 86, 34, '#fff'); break;
      case 'bang':
      case 'boom':
        ctx.translate(c.x, c.y - 40); ctx.rotate(c.t * 0.5); ctx.fillStyle = accent; ctx.beginPath();
        for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = i % 2 ? 68 : 128; if (!i) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill(); label(c.moment === 'bang' ? 'BANG!' : 'BOOM!', 0, 0, 38, '#fff'); break;
      case 'web':
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(a) * 124, c.y + Math.sin(a) * 124); ctx.stroke(); }
        for (let r = 28; r < 130; r += 25) { ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.stroke(); }
        label('🕸️', c.x, c.y, 36, '#fff'); break;
      case 'logo':
        ctx.fillStyle = 'rgba(8,10,28,.7)'; ctx.beginPath(); ctx.ellipse(x, FLOOR - 8, 92, 26, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = 6; ctx.stroke(); label(c.teamMark || '★', x, FLOOR - 10, 28, '#fff'); break;
      case 'meteor':
        ctx.save(); ctx.translate(-c.t * 360, 0); ctx.rotate(-0.38);
        const mg = ctx.createLinearGradient(W * .52, 20, W * .7, H * .65);
        mg.addColorStop(0, 'rgba(255,255,255,0)'); mg.addColorStop(.68, accent); mg.addColorStop(1, '#fff');
        ctx.strokeStyle = mg; ctx.lineWidth = 28; ctx.shadowColor = accent; ctx.shadowBlur = 28;
        ctx.beginPath(); ctx.moveTo(W * .9, 20); ctx.lineTo(W * .67, H * .63); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W * .67, H * .63, 23, 0, TAU); ctx.fill(); ctx.restore(); break;
      case 'splash':
        ctx.fillStyle = 'rgba(40,170,235,.35)';
        for (let row = 0; row < 3; row++) { ctx.beginPath(); ctx.moveTo(0, 350 + row * 42);
          for (let px = 0; px <= W; px += 24) ctx.lineTo(px, 350 + row * 42 + Math.sin(px * .025 + c.t * 8 + row) * 22);
          ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill(); }
        label('💦', W / 2, 300, 58, '#8cf5ff'); break;
      case 'commentator':
        ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(W - 120, 115, 49, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; for (const ex of [-19, 19]) { ctx.beginPath(); ctx.ellipse(W - 120 + ex, 107, 17, 26, 0, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#111'; for (const ex of [-19, 19]) { ctx.beginPath(); ctx.arc(W - 120 + ex, 110, 6, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = '#7b2626'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(W - 120, 142, 17, 0, Math.PI); ctx.stroke(); break;
      case 'robot':
        label('🤖', W / 2, 190, 68); label('🏀', W / 2 + 65, 238, 27, '#ff8a1a'); break;
      case 'ice':
        ctx.fillStyle = 'rgba(92,207,255,.2)'; fillAll(ctx); label('❄️', x, y - 54, 60, '#dbfbff');
        ctx.strokeStyle = '#baf5ff'; ctx.lineWidth = 3;
        for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3.5; ctx.beginPath(); ctx.moveTo(x, y - 45); ctx.lineTo(x + Math.cos(a) * 90, y - 45 + Math.sin(a) * 90); ctx.stroke(); } break;
      case 'lights-out':
        ctx.fillStyle = 'rgba(3,5,20,.67)'; fillAll(ctx);
        const lamp = ctx.createRadialGradient(c.x, c.y - 30, 8, c.x, c.y - 30, 210);
        lamp.addColorStop(0, 'rgba(255,239,153,.65)'); lamp.addColorStop(1, 'rgba(255,239,153,0)');
        ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(c.x, c.y - 30, 210, 0, TAU); ctx.fill(); label('🌙', W / 2, 110, 46, '#fff'); break;
      case 'poster':
        card(W / 2, 210, 230, 250, accent); label('🏀', W / 2, 184, 70, '#fff'); label('POSTER', W / 2, 250, 28, '#fff');
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(150, 100); ctx.lineTo(280, 136); ctx.moveTo(680, 330); ctx.lineTo(810, 368); ctx.stroke(); break;
      case 'wings':
        label('🪽', x - 25, y - 50, 54, '#fff'); label('🪽', x + 34, y - 50, 54, '#fff'); break;
      case 'eject':
        ctx.save(); ctx.translate(tx + (tx < W / 2 ? -1 : 1) * c.t * 420, ty - c.t * 110); ctx.rotate(c.t * 8);
        label('🧍', 0, 0, 58, '#fff'); ctx.restore(); break;
      case 'rubber-rim':
        ctx.strokeStyle = accent; ctx.lineWidth = 13; ctx.shadowColor = accent; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, 62 + Math.sin(c.t * 20) * 20, 15 + Math.cos(c.t * 18) * 12, 0, 0, TAU); ctx.stroke(); break;
      case 'clouds':
        ctx.font = '58px Arial'; ctx.textAlign = 'center';
        for (let i = 0; i < 7; i++) Icons.draw(ctx, '☁', (i * 155 + c.t * 72) % (W + 100) - 40, 100 + i % 2 * 48, 54, 'rgba(255,255,255,.9)');
        label('⬆', x, y - 85, 44, '#fff'); break;
      case 'map':
        card(tx, ty - 70, 190, 138, '#ffe34d'); ctx.save(); ctx.translate(tx - 80, ty - 126); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        for (let i = 0; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32, 110); ctx.moveTo(0, i * 24); ctx.lineTo(160, i * 24); ctx.stroke(); }
        label('✕', 124, 84, 34, '#ff5268'); ctx.restore(); break;
      case 'shoe-wipe':
        label('👟', x, y - 25, 55, '#fff'); label('✨', x + 46, y - 58, 24, '#ffe34d'); break;
      case 'rim-crack':
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.shadowColor = accent; ctx.shadowBlur = 16;
        for (let side = -1; side <= 1; side += 2) { ctx.beginPath(); ctx.moveTo(c.x + side * 16, c.y - 13); ctx.lineTo(c.x + side * 29, c.y - 42); ctx.lineTo(c.x + side * 18, c.y - 57); ctx.lineTo(c.x + side * 42, c.y - 82); ctx.stroke(); } break;
      case 'replay':
        card(W - 138, 368, 230, 132, accent); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(W - 150, 334); ctx.lineTo(W - 114, 368); ctx.lineTo(W - 150, 402); ctx.closePath(); ctx.fill();
        label('REPLAY', W - 138, 420, 22, '#fff');
        for (let i = 0; i < 3; i++) {
          const fx = W - 206 + i * 54;
          ctx.fillStyle = i === 1 ? accent : '#f4f4f4'; ctx.fillRect(fx, 438, 42, 34);
          ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(fx + 19, 447 - i * 2, 4, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#202632'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(fx + 19, 451 - i * 2); ctx.lineTo(fx + 19, 464 - i * 3);
          ctx.lineTo(fx + 11, 468); ctx.moveTo(fx + 19, 455 - i * 2); ctx.lineTo(fx + 29, 446 - i * 2);
          ctx.stroke(); ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.arc(fx + 32, 443 - i * 2, 3.5, 0, TAU); ctx.fill();
        }
        break;
      default: break;
    }
    ctx.restore();
  }

  function drawBlockEffect(ctx, block) {
    const progress = Math.min(1, block.t / 0.75), alpha = Math.max(0, 1 - progress);
    ctx.save();
    ctx.globalAlpha = alpha * 0.18; ctx.fillStyle = block.colors[0]; fillAll(ctx);
    ctx.globalAlpha = alpha * 0.88; ctx.strokeStyle = block.colors[1]; ctx.lineWidth = 10 - progress * 6;
    ctx.shadowColor = block.colors[0]; ctx.shadowBlur = 28;
    ctx.beginPath(); ctx.arc(block.x, block.y, 25 + progress * 760, 0, TAU); ctx.stroke();
    ctx.globalAlpha = alpha * (1 - Math.min(1, block.t / 0.18));
    ctx.translate(W / 2, H / 2); ctx.rotate(-0.15); ctx.fillStyle = block.colors[0];
    ctx.fillRect(-W, -9, W * 2, 18);
    ctx.restore();
  }

  // handler común de eventos (los de la simulación)
  R.onEvent = (e, ctx) => {
    const f = R.fx;
    if (R.commentate) R.commentate(e, ctx);
    if (window.Moves) Moves.onEvent(e, ctx, ctx.mine && ctx.mine(e.p));
    switch (e.e) {
      case 'score': {
        const kind = e.dunk ? 'dunk' : e.three ? 'three' : 'two';
        const scorer = Number.isInteger(e.scorer) ? e.scorer : e.p;
        const animation = ctx.animation ? ctx.animation(scorer, kind, e.fxIndex) : null;
        const moment = ctx.moment ? ctx.moment(scorer, kind, e.fxIndex) : null;
        const accent = ctx.accent ? ctx.accent(scorer) : null;
        const teamMark = ctx.teamMark ? ctx.teamMark(scorer) : null;
        const hoopStyle = ctx.hoopStyle ? ctx.hoopStyle(scorer) : null;
        f.joy = { side: e.p, t: 0 }; f.hype = 1;
        R.hitRim(e.p, e.dunk ? 9 : 1.6); if (window.Detail) Detail.net(e.p, e.dunk ? 'dunk' : f.touched ? 'board' : 'swish');
        if (e.dunk) { f.stop = 0.11; f.shake = 14; f.flash = 0.3; f.flashCol = '#fff'; R.sfx('slam'); R.puff(e.scorerX == null ? e.x : e.scorerX, FLOOR + 4, 10, 1.4); }
        else if (!f.touched) R.sfx('swish'); // limpia: no ha tocado ni aro ni tablero
        launchScoreCelebration(f, e, kind, animation, moment, accent, teamMark, hoopStyle);
        R.addText(e.x + HOOPS[e.p].dir * 120, HOOP_Y - 50, e.three ? '+3' : '+2', ctx.color(e.p), 54);
        break;
      }
      case 'block': {
        const animation = ctx.animation ? ctx.animation(e.p, 'block', e.fxIndex) : null;
        const accent = ctx.accent ? ctx.accent(e.p) : null;
        const moment = ctx.moment ? ctx.moment(e.p, 'block', e.fxIndex) : 0;
        launchBlockEffect(f, e, animation, accent, moment); f.stop = 0.1; f.hype = 1; R.sfx('smack'); R.addText(e.x, e.y - 20, '¡TAPÓN!', '#74e9ff', 44); break;
      }
      case 'steal': R.sfx('steal'); R.addText(e.x, e.y, '¡ROBO!', '#5dd6ff', 30); break;
      case 'super': R.sfx('super'); R.addText(e.x, e.y, '¡SUPERTIRADA!', '#ffb02e', 32); f.flash = 0.25; f.flashCol = '#ffb02e'; break;
      case 'forge': if (window.ForgeArt) ForgeArt.onEvent(e, e); break;
      case 'special_start': {
        const labels = R.POWER_LABELS = { oop: 'ALLEY-OOP', stick: 'PALITO', bird: 'ANDRÉS', 'catapult-bomb': 'JOSE', guillermo: 'GUILLERMO', gonzalo: 'GONZALO', serrano: 'SERRANO', mikel: 'MIKEL', herrer: 'HERRER', alex: 'ALEX', nico: 'NICO', antman: 'GONZALÍN', soccer: 'HUGI' };
        const colors = { stick: '#8bff91', bird: '#8cf5ff', 'catapult-bomb': '#ff9b48', guillermo: '#c7d0d8', gonzalo: '#ffcf70', serrano: '#c69cff', mikel: '#79e6c1', herrer: '#ff83aa', alex: '#9aaeff', soccer: '#62e8a4' };
        const color = e.c || (e.kind === 'oop' && ctx.accent && ctx.accent(e.p)) || colors[e.kind] || '#fff';
        R.sfx('super_charge', { release: Sim.SPECIAL_SAY }); R.addText(e.x, e.y - 20, e.n ? e.n.toUpperCase() : labels[e.kind] || 'SUPER', color, 34);
        f.flash = 0.3; f.flashCol = color; f.shake = 9;
        const label = e.n ? e.n.toUpperCase() : labels[e.kind] || 'SUPER', phrase = e.say || POWER_PHRASES[Math.floor(Math.random() * POWER_PHRASES.length)].replace('{N}', label);
        f.powerIntro = { t: 0, dur: Sim.SPECIAL_SAY + 0.2, color, label, phrase, p: e.p };
        R.say(phrase, { prio: 3, pitch: 1.12 });
        break;
      }
      case 'board_break':
        f.boardBreak = makeBoardBreak(e);
        f.shake = 22; f.flash = 0.32; f.flashCol = '#baf7ff'; f.stop = 0.14; R.sfx('slam');
        R.sfx('board'); if (!e.oop) R.addText(e.x, e.y - 56, 'TABLERO ROTO', '#baf7ff', 30);
        break;
      case 'bounce': R.sfx('bounce', e.v); break;
      case 'rim': if (window.Detail) Detail.rim(); f.touched = true; R.sfx('rim_clank'); R.hitRim(e.x > W / 2 ? 0 : 1, 3.4); break;
      case 'board': f.touched = true; R.sfx('board'); R.hitRim(e.x > W / 2 ? 0 : 1, 2); break;
      case 'dash': R.sfx('dash'); break;
      case 'jump': R.sfx('jump'); break;
      case 'shot': if (window.Detail) Detail.shot(e.p); f.touched = false; R.sfx('shot'); break;
      case 'fake': R.sfx('fake'); break;
      case 'pick': R.sfx('pick'); break;
      case 'dunk': break;
      case 'dunk_block': {
        const blocker = Number.isInteger(e.blocker) ? e.blocker : e.p;
        const animation = ctx.animation ? ctx.animation(blocker, 'block', e.fxIndex) : null;
        const accent = ctx.accent ? ctx.accent(blocker) : null;
        const moment = ctx.moment ? ctx.moment(blocker, 'block', e.fxIndex) : 0;
        launchBlockEffect(f, e, animation, accent, moment); f.stop = 0.13; f.hype = 1; f.shake = 15; R.sfx('smack'); R.addText(e.x, e.y - 20, '¡TAPONAZO!', '#74e9ff', 48); break;
      }
      case 'dunk_miss': break;
      case 'buzz': R.sfx('buzzer'); break;
      case 'spring': R.sfx('boing'); R.puff(e.x, FLOOR + 4, 6, 1); break;
      case 'bumper': R.sfx('boing'); f.shake = Math.max(f.shake, 5); R.puff(e.x, e.y, 6, 1); break;
      case 'portal': R.sfx('emote'); R.puff(e.x, e.y, 10, 1); break;
      case 'poof': R.sfx('whoosh'); R.puff(e.x, e.y, 18, 1.6); break;
      case 'splat': R.sfx('smack'); R.puff(e.x, e.y, 9, 1.2); f.shake = Math.max(f.shake, e.look === 'meteor' ? 9 : 4); break;
      case 'orb': R.sfx('coin'); R.addText(e.x, e.y - 20, '+SUPER', '#ffd34d', 24); break;
      case 'hurt': R.sfx('smack'); R.sfx('zap'); f.shake = 12; f.stop = 0.07; f.flash = 0.25; f.flashCol = '#ff3b3b'; R.addText(e.x, e.y - 40, '¡AY!', '#ff6b6b', 34); break;
      case 'strike': if (e.k === 'beam') R.sfx('zap'); else if (e.k === 'zone' || e.k === 'floor') { R.sfx('boom'); f.shake = Math.max(f.shake, 9); } else if (e.k === 'wave') { R.sfx('slam'); f.shake = Math.max(f.shake, 7); } else R.sfx('whoosh'); break;
      case 'boss_cast': R.sfx('warn'); break;
      case 'boss_phase': R.sfx('growl'); f.shake = 20; f.flash = 0.4; f.flashCol = '#ff5a3d'; f.stop = 0.18; R.addText(W / 2, 210, '¡FASE ' + e.n + '!', '#ff7a5a', 62); break;
      case 'tip': R.sfx('go'); break;
      case 'ot': R.addText(W / 2, 200, '¡CANASTA DE ORO!', '#ffd34d', 54); R.sfx('buzz'); break;
      default: break;
    }
  };

  // --------------------------------------------------------------- pista
  let crowd = null, crowdSignature = '';
  const crowdSig = (roster) => (R.booMode ? 'boo|' : '') + roster.map((player, index) => {
    const side = player.side == null ? (roster.length === 4 ? Math.floor(index / 2) : index) : player.side;
    const custom = player.customization || {};
    return [side, player.team, custom.crowd || 'colors', player.name || '', JSON.stringify(Sim.normalizeCustomization(custom).stands), JSON.stringify(custom.identity || '')].join(':');
  }).join('|');
  function buildCrowd(roster, only) {
    const list = [];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let side = 0; side < 2; side++) {
      if (only != null && only !== side) continue;
      const teamIndex = roster.findIndex((player, i) => (player.side == null ? (roster.length === 4 ? Math.floor(i / 2) : i) : player.side) === side);
      const player = teamIndex >= 0 ? roster[teamIndex] : null;
      const custom = player && player.customization ? Sim.normalizeCustomization(player.customization) : Sim.normalizeCustomization();
      const style = custom.crowd, stands = custom.stands;
      const team = Sim.resolveTeam(player || { team: side });
      const rows = style === 'superfans' ? 8 : style === 'packed' ? 6 : 4;
      const baseSpacing = style === 'superfans' ? 12 : style === 'packed' ? 17 : 26;
      const spacing = Math.max(12, baseSpacing * (stands.density === 'low' ? 1.5 : stands.density === 'high' ? 0.78 : 1));
      let index = 0;
      for (let row = 0; row < rows; row++) {
        for (let x = side * (W / 2) + 8 + (row % 2) * 6; x < (side + 1) * (W / 2) - 6; x += spacing) {
          const base = stands.shirts !== 'team' ? stands.shirts : team.c1;
          const color = style === 'colors' ? (index % 5 === 0 ? team.c2 : base) : index % 3 ? (stands.shirts !== 'team' ? stands.shirts : team.c2) : base;
          const playerName = player && player.name ? player.name : team.name;
          let signText = ['packed', 'superfans'].includes(style) && index % (style === 'superfans' ? 13 : 17) === 0
            ? (index % 2 ? "C'MON " + String(playerName).toUpperCase().slice(0, 12) + '!' : "LET'S GO " + String(playerName).toUpperCase().slice(0, 12))
            : '';
          list.push({ x: x + rnd() * 4, y: 66 + row * (style === 'superfans' ? 17 : style === 'packed' ? 21 : 26) + rnd() * 4, c: color, a: rnd() * 6, side, index, style, team, playerName, signText, stands });
          index++;
        }
      }
    }
    list.banners = [];
    for (let side = 0; side < 2; side++) {
      if (only != null && only !== side) continue;
      const pl = roster.find((p, i) => (p.side == null ? (roster.length === 4 ? Math.floor(i / 2) : i) : p.side) === side);
      const st = (pl && pl.customization ? Sim.normalizeCustomization(pl.customization) : Sim.normalizeCustomization()).stands;
      placeBanners(st.banners, side, list.banners);
      if (R.booMode) placeBoo(side, list.banners);
    }
    return list;
  }
  const BANNER_DIM = { s: [72, 30], m: [112, 42], l: [158, 58] };
  // Reparte los carteles por la mitad de la grada en dos alturas alternas, con huecos iguales y desfase: nunca en fila.
  function placeBanners(banners, side, out) {
    const n = banners.length; if (!n) return;
    const x0 = side * (W / 2) + 10, span = W / 2 - 20, slot = span / n;
    const ys = [78, 138, 100, 150, 88];
    banners.forEach((b, i) => {
      const [bw, bh] = BANNER_DIM[b.size];
      const w = Math.min(bw, slot - 16), k = w / bw;
      const cx = x0 + slot * (i + 0.5) + (i % 2 ? 6 : -6);
      const cy = n === 1 ? 104 : ys[(i * 2) % ys.length] + (i % 2 ? 6 : 0);
      out.push({ b, x: cx, y: cy, w, h: bh * k, k, ph: i * 1.7 + side });
    });
  }
  // Código BOOO: la grada entera se cubre de carteles de colores con el lema.
  const BOO_TXT = ['GO BOOBIE!!', 'LETS GO BOOBIE!!'], BOO_COL = ['#ff3d71', '#ffd34d', '#35c46a', '#1b86ff', '#9a5cff', '#ff8a2a', '#ffffff'], BOO_SHAPE = ['rect', 'round', 'shield', 'rect', 'arrow'];
  function placeBoo(side, out, rect) {
    const R0 = rect || { x: side * (W / 2), y: 62, w: W / 2, h: 176 }, cols = 4, rows = 3;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, w = R0.w / cols - 6, h = Math.min(46, R0.h / rows - 10) ;
      const cx = R0.x + R0.w / cols * (c + 0.5) + (r % 2 ? 14 : -4), cy = R0.y + R0.h / rows * (r + 0.5) + h * 0.55;
      out.push({ b: { shape: BOO_SHAPE[(i + side) % 5], size: 'm', color: BOO_COL[(i * 3 + side) % 7], text: BOO_TXT[(i + r + side) % 2] }, x: cx, y: cy, w: Math.max(60, w), h, k: 1, ph: i * 1.3 + side });
    }
  }
  R.drawBoo = function (ctx, t, rect) {
    const out = []; placeBoo(0, out, rect); for (const p of out) drawBanner(ctx, p, t);
  };
  function drawBanner(ctx, p, t) {
    const { b, x, w, h } = p, sway = Math.sin(t * 1.6 + p.ph) * 0.05, y = p.y;
    ctx.save(); ctx.translate(x, y - h / 2 - 14); ctx.rotate(sway);
    ctx.strokeStyle = '#e8c4a0'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 14 + h + 16); ctx.stroke(); // palo
    ctx.translate(0, 14);
    const hw = w / 2;
    ctx.fillStyle = b.color; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2.2; ctx.beginPath();
    if (b.shape === 'round') ctx.ellipse(0, h / 2, hw, h / 2, 0, 0, TAU);
    else if (b.shape === 'pennant') { ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.lineTo(0, h * 1.25); ctx.closePath(); }
    else if (b.shape === 'arrow') { ctx.moveTo(-hw, h * 0.22); ctx.lineTo(hw * 0.4, h * 0.22); ctx.lineTo(hw * 0.4, 0); ctx.lineTo(hw, h / 2); ctx.lineTo(hw * 0.4, h); ctx.lineTo(hw * 0.4, h * 0.78); ctx.lineTo(-hw, h * 0.78); ctx.closePath(); }
    else if (b.shape === 'shield') { ctx.moveTo(-hw, 0); ctx.lineTo(hw, 0); ctx.lineTo(hw, h * 0.55); ctx.quadraticCurveTo(hw * 0.9, h * 0.95, 0, h * 1.15); ctx.quadraticCurveTo(-hw * 0.9, h * 0.95, -hw, h * 0.55); ctx.closePath(); }
    else { rr(ctx, -hw, 0, w, h, 5); }
    ctx.fill(); ctx.stroke();
    const hex = b.color.slice(1), lum = (parseInt(hex.slice(0, 2), 16) * 299 + parseInt(hex.slice(2, 4), 16) * 587 + parseInt(hex.slice(4, 6), 16) * 114) / 1000;
    ctx.fillStyle = lum > 150 ? '#111' : '#fff'; ctx.font = '900 ' + Math.round(Math.max(8, h * 0.34)) + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ty = b.shape === 'pennant' ? h * 0.3 : b.shape === 'shield' ? h * 0.45 : h / 2;
    if (!b.text) Icons.draw(ctx, '★', 0, ty, Math.max(8, h * 0.42), ctx.fillStyle); else ctx.fillText(b.text, b.shape === 'arrow' ? -hw * 0.15 : 0, ty, w * (b.shape === 'pennant' ? 0.6 : 0.82));
    ctx.restore();
  }
  function makeCrowd(info) {
    const roster = info || [];
    const signature = crowdSig(roster);
    if (crowd && crowdSignature === signature) return;
    crowdSignature = signature;
    crowd = buildCrowd(roster);
  }

  function drawFan(ctx, c, t) {
      const cheer = c.stands ? c.stands.cheer : 'normal';
      const hype = R.fx.hype;
      const bob = Math.sin(t * (cheer === 'wild' ? 7.5 : 5) + c.a) * (cheer === 'calm' ? 2 : cheer === 'wild' ? 6.5 : 4) - Math.abs(Math.sin(t * 8.5 + c.a * 2)) * hype * 9;
      const mascot = (c.style === 'mascots' && c.index % 10 === 0) || (c.style === 'packed' && c.index % 7 === 0) || (c.style === 'superfans' && c.index % 8 === 0);
      const skinTone = ['#f1c9a5', '#e0ac82', '#c98b5e', '#a8693f', '#7a4a2c', '#f6dcc2'][(c.index * 7 + (c.a * 10 | 0)) % 6];
      const hairCol = ['#1a120c', '#3b2414', '#6b4423', '#c9a45a', '#8a3a1c', '#222'][(c.index * 5 + 2) % 6];
      const wave = (Math.sin(t * 3 + c.a * 3) > 0.55 || hype > 0.35) && !mascot;
      if (wave) { ctx.strokeStyle = skinTone; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(c.x + 5, c.y + 9 + bob); ctx.lineTo(c.x + 10, c.y - 6 + bob - Math.sin(t * 9 + c.a) * 2); ctx.stroke(); ctx.fillStyle = skinTone; ctx.beginPath(); ctx.arc(c.x + 10, c.y - 8 + bob, 2.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = c.c; ctx.beginPath(); ctx.moveTo(c.x - (mascot ? 8 : 7), c.y + 21 + bob); ctx.lineTo(c.x - (mascot ? 8 : 7), c.y + 10 + bob);
      ctx.quadraticCurveTo(c.x, c.y + 5 + bob, c.x + (mascot ? 8 : 7), c.y + 10 + bob); ctx.lineTo(c.x + (mascot ? 8 : 7), c.y + 21 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,30,.18)'; ctx.fillRect(c.x + 1, c.y + 9 + bob, 6, 12);
      if (!mascot) { ctx.fillStyle = skinTone; ctx.fillRect(c.x - 2, c.y + 4 + bob, 4, 5); }
      ctx.fillStyle = mascot ? c.team.c1 : skinTone; ctx.beginPath(); ctx.arc(c.x, c.y + bob, mascot ? 8 : 6, 0, TAU); ctx.fill();
      if (!mascot) {
        ctx.fillStyle = hairCol; ctx.beginPath(); ctx.arc(c.x, c.y - 0.5 + bob, 6.2, Math.PI * 1.05, Math.PI * 1.98); ctx.fill();
        ctx.fillStyle = '#1a1a1a'; ctx.fillRect(c.x - 2.5, c.y - 0.5 + bob, 1.3, 1.3); ctx.fillRect(c.x + 1.5, c.y - 0.5 + bob, 1.3, 1.3);
        if ((c.index % 9) === 4) { ctx.fillStyle = c.team.c1; ctx.beginPath(); ctx.arc(c.x, c.y - 2.5 + bob, 6.3, Math.PI, TAU); ctx.fill(); ctx.fillRect(c.x - 6.5, c.y - 2.5 + bob, 13, 1.6); }
      }
      if (mascot) {
        ctx.fillStyle = c.team.c1;
        ctx.beginPath(); ctx.moveTo(c.x - 8, c.y - 3 + bob); ctx.lineTo(c.x - 7, c.y - 12 + bob); ctx.lineTo(c.x - 1, c.y - 6 + bob); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(c.x + 8, c.y - 3 + bob); ctx.lineTo(c.x + 7, c.y - 12 + bob); ctx.lineTo(c.x + 1, c.y - 6 + bob); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(c.x - 4, c.y - 1 + bob, 2, 2); ctx.fillRect(c.x + 2, c.y - 1 + bob, 2, 2);
        ctx.fillStyle = '#151a3d'; ctx.fillRect(c.x - 1, c.y + 3 + bob, 2, 2);
        ctx.strokeStyle = c.team.c2; ctx.lineWidth = 2;
        for (let stripe = -1; stripe <= 1; stripe++) { ctx.beginPath(); ctx.moveTo(c.x + stripe * 4, c.y + 7 + bob); ctx.lineTo(c.x + stripe * 4, c.y + 16 + bob); ctx.stroke(); }
      } else if (c.style === 'ultras') {
        ctx.strokeStyle = c.team.c2; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(c.x - 6, c.y + 12 + bob); ctx.lineTo(c.x - 11, c.y + 2 + bob);
        ctx.moveTo(c.x + 6, c.y + 12 + bob); ctx.lineTo(c.x + 11, c.y + 2 + bob); ctx.stroke();
        if (c.index % 8 === 0) {
          ctx.save(); ctx.translate(c.x + 12, c.y - 4 + bob); ctx.rotate(Math.sin(t * 4 + c.a) * 0.1);
          ctx.strokeStyle = '#d9e1ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -22); ctx.stroke();
          ctx.fillStyle = c.team.c1; ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(12, -17); ctx.lineTo(0, -12); ctx.closePath(); ctx.fill(); ctx.restore();
        }
      }
      if (!mascot && c.index % 3 === 1 && typeof window !== 'undefined' && window.Xmas && window.Xmas.active()) window.Xmas.santaHat(ctx, c.x, c.y - 4 + bob, 6);
      if (c.signText) {
        const signY = c.y - 36 + bob;
        ctx.save();
        ctx.strokeStyle = '#e8c4a0'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c.x - 4, c.y + 10 + bob); ctx.lineTo(c.x - 25, signY + 27);
        ctx.moveTo(c.x + 4, c.y + 10 + bob); ctx.lineTo(c.x + 25, signY + 27); ctx.stroke();
        ctx.fillStyle = c.team.c1; ctx.strokeStyle = c.team.c2; ctx.lineWidth = 2.5;
        rr(ctx, c.x - 58, signY, 116, 31, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowColor = '#000'; ctx.shadowBlur = 2; ctx.fillText(c.signText, c.x, signY + 16, 108); ctx.shadowBlur = 0;
        ctx.fillStyle = '#e8c4a0';
        ctx.beginPath(); ctx.arc(c.x - 25, signY + 27, 3.5, 0, TAU); ctx.arc(c.x + 25, signY + 27, 3.5, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (c.stands && c.stands.flag && c.index % 11 === 5 && !c.signText) {
        ctx.save(); ctx.translate(c.x + 9, c.y - 2 + bob);
        ctx.strokeStyle = '#d9e1ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke();
        ctx.fillStyle = c.stands.flag; ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(8, -26 + Math.sin(t * 6 + c.a) * 3, 15, -22); ctx.lineTo(15, -12); ctx.quadraticCurveTo(8, -13 + Math.sin(t * 6 + c.a) * 3, 0, -14); ctx.closePath(); ctx.fill(); ctx.restore();
      }
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  R.rr = rr;

  // Vista previa de la grada de un jugador (misma geometría y mismo dibujo que en el partido).
  let standPrevSig = '', standPrev = null;
  R.drawStandsPreview = function (cv, player, t) {
    const sig = crowdSig([player]);
    if (sig !== standPrevSig) { standPrevSig = sig; standPrev = buildCrowd([Object.assign({}, player, { side: 0 })], 0); }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    const k = cv.width / (W / 2);
    ctx.save(); ctx.scale(k, k);
    const bg = ctx.createLinearGradient(0, 0, 0, 200); bg.addColorStop(0, '#0e1230'); bg.addColorStop(1, '#2a2f66');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W / 2, 210);
    const f0 = standPrev[0], lights = f0 && f0.stands.lights !== 'none' ? f0.stands.lights : null;
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, 52, W / 2, 10);
    ctx.fillStyle = lights || (f0 ? f0.team.c1 : '#e8552b'); ctx.fillRect(0, 52, W / 2, 4);
    if (lights) { const gl = ctx.createLinearGradient(0, 56, 0, 190); gl.addColorStop(0, lights); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = 0.2; ctx.fillStyle = gl; ctx.fillRect(0, 56, W / 2, 134); ctx.globalAlpha = 1; }
    for (const c of standPrev) drawFan(ctx, c, t);
    for (const p of standPrev.banners) drawBanner(ctx, p, t);
    ctx.restore();
  };

  // Vista previa del efecto de anotación: ciclo corto de anillos y partículas con la paleta real del estilo.
  R.drawEffectPreview = function (cv, packId, color, t) {
    const ctx = cv.getContext('2d'), pack = Sim.animationPack(packId);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const bg = ctx.createLinearGradient(0, 0, 0, cv.height); bg.addColorStop(0, '#0e1230'); bg.addColorStop(1, '#2a2f66');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);
    // Ciclo: canasta de 2 y después triple, con el mismo dibujo que en el partido.
    const cycle = 1.5 + HOOP_DUR.two, cyc2 = 1.5 + HOOP_DUR.three, total = cycle + cyc2, tt = t % total;
    const three = tt >= cycle, local = three ? tt - cycle : tt, kind = three ? 'three' : 'two';
    const k = Math.min(cv.width / 300, cv.height / 150) * 1.1, cx = cv.width / 2, cy = cv.height * 0.45;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
    ctx.fillStyle = '#f4f6ff'; ctx.fillRect(-60, -34, 6, 60);
    ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 26, 7, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 8, 3); ctx.lineTo(i * 4, 30); ctx.stroke(); }
    if (local > 0.35 && local < 0.6) { ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.arc(0, (local - 0.35) * 180 - 10, 11, 0, TAU); ctx.fill(); }
    const lt = local - 0.6;
    if (lt >= 0 && lt < HOOP_DUR[kind]) R.drawHoopFx(ctx, { x: 0, y: 0, t: lt, kind, style: pack.hoopStyle, color: color || pack.accent, seed: 7, dur: HOOP_DUR[kind] });
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = '800 13px Arial'; ctx.textAlign = 'left';
    ctx.fillText(three ? 'TRIPLE' : 'CANASTA DE 2', 12, cv.height - 12);
    ctx.fillStyle = three ? '#5dd6ff' : '#ffd34d'; ctx.textAlign = 'right'; ctx.fillText(three ? '+3' : '+2', cv.width - 12, cv.height - 12);
  };
  // Primer plano de un poder: zoom suave hacia el atacante y bocadillo con su frase (nunca a pantalla completa).
  R.POWER_SAY = Sim.SPECIAL_SAY;
  // Zoom fuerte mientras dice la frase (sy > 0) y vuelta suave al plano normal justo antes de ejecutar la habilidad.
  R.powerCam = function (sp) {
    const sy = sp && sp.sy > 0 ? sp.sy : 0; if (!sy) return 1;
    const el = Sim.SPECIAL_SAY - sy, up = Math.min(1, el / 0.45), down = Math.min(1, sy / 0.5);
    const e = (x) => x * x * (3 - 2 * x);
    return 1 + 1.15 * e(Math.min(up, down));
  };
  R.drawPowerBubble = function (ctx, who, t) {
    const pi = R.fx.powerIntro; if (!pi || !who) return;
    const a = Math.min(1, pi.t / 0.15, (pi.dur - pi.t) / 0.25), u = pi.t / pi.dur;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = pi.color;
    for (let i = 0; i < 2; i++) { const rt = (u * 1.6 + i * 0.4) % 1; ctx.globalAlpha = Math.max(0, a * (1 - rt) * 0.7); ctx.lineWidth = 4 * (1 - rt) + 1; ctx.beginPath(); ctx.ellipse(who.x, who.y - 40, 24 + rt * 70, 36 + rt * 70, 0, 0, TAU); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.max(0, a);
    ctx.font = '800 13px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const words = pi.phrase.split(' '), lines = [''];
    for (const w of words) { const cur = lines[lines.length - 1]; if (ctx.measureText(cur + ' ' + w).width > 190 && cur) lines.push(w); else lines[lines.length - 1] = cur ? cur + ' ' + w : w; }
    const bw = Math.min(210, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18), bh = lines.length * 16 + 12;
    const bx = Math.max(bw / 2 + 6, Math.min(W - bw / 2 - 6, who.x)), by = Math.max(bh + 8, who.y - PH - 22);
    ctx.fillStyle = 'rgba(8,10,30,.88)'; ctx.strokeStyle = pi.color; ctx.lineWidth = 2;
    rr(ctx, bx - bw / 2, by - bh, bw, bh, 9); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(who.x - 6, by); ctx.lineTo(who.x + 6, by); ctx.lineTo(who.x, by + 11); ctx.closePath(); ctx.fillStyle = 'rgba(8,10,30,.88)'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; lines.forEach((l, i) => ctx.fillText(l, bx, by - bh + 14 + i * 16));
    ctx.restore();
  };

  // Público fuera de los 960 px de siempre: se refleja el de cada lado para que el equipo coincida.
  function mirrored(c) {
    if (!c.mirror) { c.mirror = Object.assign({}, c, { x: c.side ? 2 * W - c.x : -c.x, signText: '' }); }
    return c.mirror;
  }
  // El fondo (paisaje y público) se guarda en una imagen y cada fotograma solo renueva
  // una de sus franjas: el público se sigue moviendo y dibujarlo cuesta la sexta parte.
  const STRIPS = 6;
  let court = null;
  function courtLayer(ctx, t, info, venue, mode) { // `view.hd`: más detalle, para cuando la cámara se acerca
    makeCrowd(info);
    const need = bounds(), k = view.s * view.px * (view.hd || 1), key = [crowdSignature, venue, mode, k, view.pad, view.right, window.Xmas && window.Xmas.active()].join('/');
    if (!court || court.key !== key || need.X0 < court.b.X0 || need.X1 > court.b.X1 || need.Y0 < court.b.Y0 || need.Y1 > court.b.Y1) {
      const room = view.portrait ? 260 : 0, b = { X0: need.X0 - room, X1: need.X1 + room, Y0: need.Y0, Y1: need.Y1 };
      const c = (court && court.c) || document.createElement('canvas');
      c.width = Math.ceil((b.X1 - b.X0) * k); c.height = Math.ceil((b.Y1 - b.Y0) * k);
      court = { c, key, b, n: 0, g: c.getContext('2d', { alpha: false }), full: true };
    }
    const { b, g } = court, cut = (n) => b.X0 + Math.round(court.c.width / STRIPS * n) / k; // cortes en píxeles enteros: sin costuras
    g.save(); g.setTransform(k, 0, 0, k, -b.X0 * k, -b.Y0 * k);
    if (court.full) { crowdLayer(g, t, info, venue, b, b.X0, b.X1); court.full = false; }
    else {
      const x = cut(court.n), w = cut(court.n + 1) - x; court.n = (court.n + 1) % STRIPS;
      g.beginPath(); g.rect(x, b.Y0, w, b.Y1 - b.Y0); g.clip();
      crowdLayer(g, t, info, venue, b, x - 90, x + w + 90);
    }
    g.restore();
    ctx.drawImage(court.c, b.X0, b.Y0, court.c.width / k, court.c.height / k);
    groundLayer(ctx, t, venue, mode, bounds());
  }
  R.drawCourt = function (ctx, t, info, venue, mode) {
    const b = bounds(); makeCrowd(info);
    crowdLayer(ctx, t, info, venue, b, b.X0, b.X1); groundLayer(ctx, t, venue, mode, b);
  };
  function crowdLayer(ctx, t, info, venue, b, x0, x1) {
    venue = venue || 'arena';
    if (!window.Courts) return;
    window.Courts.back(ctx, t, venue, b);
    if (window.Cosmetics) for (const id of new Set((info || []).map((p) => p && p.customization && p.customization.court).filter(Boolean))) window.Cosmetics.court(ctx, id, t, W, 178, FLOOR - 120);
    const xmas = window.Xmas && window.Xmas.active() ? window.Xmas : null;
    if (!xmas && venue === 'arena') for (let i = Math.floor((b.X0 - 20) / 40); 20 + i * 40 < b.X1; i++) {
      const px = 20 + i * 40, sag = Math.abs(Math.sin(i / 23 * Math.PI)) * 14, sw = Math.sin(t * 2 + i) * 2;
      ctx.fillStyle = ['#ff3d71', '#ffd34d', '#ffffff', '#35c4ff'][((i % 4) + 4) % 4]; ctx.beginPath(); ctx.moveTo(px - 8, 10 + sag * 0.3); ctx.lineTo(px + 8, 10 + sag * 0.3); ctx.lineTo(px + sw, 28 + sag * 0.3); ctx.closePath(); ctx.fill();
    }
    // Gradas separadas por equipo, con accesorios ligeros para ultras y mascotas.
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(b.X0, 52, b.X1 - b.X0, 10);
    for (let sd = 0; sd < 2; sd++) {
      const f0 = crowd.find((fan) => fan.side === sd), x0 = sd ? W / 2 : b.X0, w = (sd ? b.X1 : W / 2) - x0;
      const lights = f0 && f0.stands && f0.stands.lights !== 'none' ? f0.stands.lights : null;
      ctx.fillStyle = lights || (f0 ? f0.team.c1 : (sd ? '#1f77d0' : '#e8552b')); ctx.fillRect(x0, 52, w, 4);
      if (lights) {
        const gl = ctx.createLinearGradient(0, 56, 0, 190); gl.addColorStop(0, lights); gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 3 + sd); ctx.fillStyle = gl; ctx.fillRect(x0, 56, w, 134); ctx.restore();
        for (let k = 0; k < 9; k++) { ctx.fillStyle = lights; ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 4 + k * 1.3); ctx.beginPath(); ctx.arc(sd * W / 2 + 36 + k * 66, 60, 3, 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    }
    // Público
    for (const c of crowd) {
      if (c.x > x0 && c.x < x1) drawFan(ctx, c, t);
      const m = mirrored(c); if (m.x > x0 && m.x < x1) drawFan(ctx, m, t);
    }
    // La grada se pierde en la penumbra hacia arriba.
    if (window.Light && Light.level) { const g = ctx.createLinearGradient(0, 50, 0, 190); g.addColorStop(0, 'rgba(4,7,44,.66)'); g.addColorStop(0.6, 'rgba(4,7,44,.2)'); g.addColorStop(1, 'rgba(4,7,44,0)'); ctx.fillStyle = g; ctx.fillRect(b.X0, 56, b.X1 - b.X0, 140); }
    for (const p of crowd.banners) drawBanner(ctx, p, t);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(W / 2 - 1, 58, 2, 118);
  }
  function groundLayer(ctx, t, venue, mode, b) {
    if (!window.Courts) return;
    venue = venue || 'arena'; const xmas = window.Xmas && window.Xmas.active() ? window.Xmas : null;
    window.Courts.wall(ctx, t, venue, b);
    window.Courts.floor(ctx, t, venue, b, mode, HOOPS);
    if (xmas) {
      // árboles y regalos al fondo de la pista, guirnalda arriba y nieve al borde
      xmas.court(ctx, t, b, view.s * view.px * (view.hd || 1), FLOOR, W / 2);
      if (b.Y1 < H + 40) { ctx.save(); ctx.translate(b.X0, 0); xmas.drift(ctx, b.X1 - b.X0, b.Y1 - 7, 10); ctx.restore(); }
    }
  };

  // El aro vibra como un muelle tras cada golpe: `rim` guarda su ángulo y velocidad.
  const rimOf = (k) => R.fx.rim[k];
  // Pista quieta para miniaturas y para el editor. `part`: 'court' (solo el fondo) o 'items' (aros y objetos).
  R.drawStage = function (ctx, spec, t, cw, ch, part) {
    const keep = Object.assign({}, view), hoops = HOOPS, hy = HOOP_Y, info = [{ team: 0 }, { team: 1 }];
    Object.assign(view, { pad: 0, right: 0, cw, ch, px: 1, s: cw / W, VW: W, VH: H, yo: 0, fx: W / 2, portrait: false });
    const h = Sim.hoopsOf(spec.rules, t); HOOPS = h.hoops; HOOP_Y = h.y;
    ctx.save(); ctx.setTransform(cw / W, 0, 0, ch / H, 0, 0);
    if (part !== 'items') { ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); R.drawCourt(ctx, t, info, spec.venue, ''); }
    if (part !== 'court') {
      const w = World.create(spec.world); for (const it of w.items) { if (it.mv) { it.x = it.ox + Math.sin(t * it.mv.sp) * it.mv.dx; it.y = it.oy + Math.sin(t * it.mv.sp + 0.9) * it.mv.dy; } if (it.k === 'laser') it.on = t % 4.2 > 3.1 || !part ? 1 : 0; }
      const s = { wd: w.view(), rl: spec.rules, p: [] };
      R.drawHoopBack(ctx, 0); R.drawHoopBack(ctx, 1); window.WorldArt.under(ctx, s, t); R.drawHoopFront(ctx, 0, 0); R.drawHoopFront(ctx, 1, 0); window.WorldArt.over(ctx, s, t);
      if (spec.rules.dark) { ctx.fillStyle = 'rgba(2,3,16,.55)'; ctx.fillRect(0, 0, W, H); }
    }
    ctx.restore(); Object.assign(view, keep); HOOPS = hoops; HOOP_Y = hy; if (part !== 'items') crowdSignature = '';
  };
  R.drawHoopBack = function (ctx, k, broken) {
    const h = HOOPS[k], big = h.ix !== DEF_HOOPS[k].ix && Math.abs(h.ix - h.ex) > 60, top = HOOP_Y - (big ? 140 : 90), bot = HOOP_Y + 40;
    // poste
    ctx.fillStyle = '#555c78';
    const px = h.dir > 0 ? 8 : W - 20;
    ctx.fillRect(px, bot, 12, FLOOR - bot - 40);
    { const a = h.dir > 0 ? 14 : W - 14, e = h.dir > 0 ? Math.max(40, h.bx0 + 4) : Math.min(W - 40, h.bx1 - 4); ctx.fillRect(Math.min(a, e), bot - 4, Math.abs(e - a), 8); }
    ctx.save(); ctx.translate(h.ex, bot); ctx.rotate(rimOf(k).a * 0.25); ctx.translate(-h.ex, -bot);
    // tablero
    if (!broken) {
      ctx.fillStyle = '#f4f6ff'; rr(ctx, h.bx0 - 2, top, h.bx1 - h.bx0 + 4, bot - top, 3); ctx.fill();
      ctx.strokeStyle = '#c0394a'; ctx.lineWidth = 2; ctx.strokeRect(h.bx0 - 2, HOOP_Y - 28, h.bx1 - h.bx0 + 4, 30);
    } else {
      ctx.strokeStyle = '#baf7ff'; ctx.lineWidth = 2; ctx.shadowColor = '#78ecff'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(h.bx0, top); ctx.lineTo(h.bx1, top + 10); ctx.moveTo(h.bx0, bot); ctx.lineTo(h.bx1, bot - 10); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // soporte del aro
    ctx.fillStyle = '#d65a1f'; ctx.fillRect(Math.min(h.bx0, h.bx1) - 1, HOOP_Y - 3, 8, 6);
    ctx.restore();
  };

  R.drawHoopFront = function (ctx, k, netT) {
    const h = HOOPS[k], rim = rimOf(k), gold = R.fx.golden;
    const x0 = Math.min(h.ex, h.ix), x1 = Math.max(h.ex, h.ix), w = x1 - x0, deep = 40 * Math.min(1.6, w / 52);
    ctx.save(); ctx.translate(h.ex, HOOP_Y); ctx.rotate(rim.a * h.dir); ctx.translate(-h.ex, -HOOP_Y);
    // Red de malla: se hincha al pasar el balón y luego se balancea con el aro.
    const pass = netT > 0 ? Math.sin(Math.min(1, (0.9 - netT) / 0.9) * Math.PI) : 0, sway = rim.net, give = window.Detail ? Detail.nets[k].s : 0, lift = pass * 9 + deep * give;
    const row = (j) => { const u = j / 4, inset = w * 0.17 * u - Math.sin(u * Math.PI) * pass * 7 + give * w * 0.16 * u; return { l: x0 + inset + sway * u * u, r: x1 - inset + sway * u * u, y: HOOP_Y + 1 + (deep + lift) * u }; };
    ctx.strokeStyle = gold ? 'rgba(255,226,130,.95)' : 'rgba(255,255,255,.82)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let j = 0; j < 4; j++) {
      const a = row(j), c = row(j + 1), n = Math.max(5, Math.round(w / 10));
      for (let i = 0; i <= n; i++) {
        const xa = a.l + (a.r - a.l) * i / n;
        if (i < n) { ctx.moveTo(xa, a.y); ctx.lineTo(c.l + (c.r - c.l) * (i + 0.5) / n, c.y); }
        if (i > 0) { ctx.moveTo(xa, a.y); ctx.lineTo(c.l + (c.r - c.l) * (i - 0.5) / n, c.y); }
      }
    }
    ctx.stroke();
    // aro
    if (gold) { ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 16; }
    ctx.strokeStyle = gold ? '#ffc21a' : '#ff6a1a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x0, HOOP_Y); ctx.lineTo(x1, HOOP_Y); ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x0, HOOP_Y - 1.4); ctx.lineTo(x1, HOOP_Y - 1.4); ctx.stroke();
    ctx.restore();
  };

  // ------------------------------------------------------------ jugador
  // Extremidad con forma: más ancha en el músculo y más fina en la muñeca/tobillo, con articulación suave
  // (codo/rodilla) y sombreado de volumen. Mantiene la misma firma que antes.
  function shade(col, k) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(col));
    if (!m) return col;
    const n = parseInt(m[1], 16), c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return 'rgb(' + c(n >> 16) + ',' + c((n >> 8) & 255) + ',' + c(n & 255) + ')';
  }
  // Contorno de una extremidad. La misma forma sirve para la piel, el calcetín y la manga: así encajan siempre.
  function limbShape(ctx, x0, y0, x1, y1, w) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, bow = Math.min(4, L * 0.07);
    const mx = (x0 + x1) / 2 + nx * bow, my = (y0 + y1) / 2 + ny * bow, w0 = w * 0.62, w1 = w * 0.46, wm = w * 0.58;   // codo / rodilla ligeramente flexionados
    ctx.beginPath(); ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.quadraticCurveTo(mx + nx * wm, my + ny * wm, x1 + nx * w1, y1 + ny * w1);
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1); ctx.quadraticCurveTo(mx - nx * wm, my - ny * wm, x0 - nx * w0, y0 - ny * w0); ctx.closePath();
    ctx.moveTo(x1 + w1, y1); ctx.arc(x1, y1, w1, 0, TAU, true); ctx.moveTo(x0 + w0, y0); ctx.arc(x0, y0, w0, 0, TAU, true);
    return { nx, ny, mx, my, w0, w1, wm };
  }
  function limb(ctx, x0, y0, x1, y1, w, col) {
    ctx.fillStyle = col; const g = limbShape(ctx, x0, y0, x1, y1, w); ctx.fill();
    // Volumen: una sombra suave por el lado de atrás, pegada al borde.
    ctx.fillStyle = 'rgba(40,10,30,.13)'; ctx.beginPath(); ctx.moveTo(x0 - g.nx * g.w0, y0 - g.ny * g.w0); ctx.quadraticCurveTo(g.mx - g.nx * g.wm, g.my - g.ny * g.wm, x1 - g.nx * g.w1, y1 - g.ny * g.w1);
    ctx.quadraticCurveTo(g.mx - g.nx * g.wm * 0.2, g.my - g.ny * g.wm * 0.2, x0 - g.nx * g.w0, y0 - g.ny * g.w0); ctx.fill();
  }

  R.teamColors = (info) => Sim.resolveTeam(info || {});
  // Si dos jugadores están pegados, sus nombres se apilan en vez de pisarse (el tuyo, arriba).
  function tagUp(s, i, you, info) {
    const tall = (k) => (info && info[k] && info[k].customization && info[k].customization.title ? 34 : 20), rank = (k) => (k === you ? 99 : k), base = (k) => s.p[k].y, placed = [];
    for (const k of s.p.map((_, j) => j).sort((a, b) => rank(a) - rank(b))) {
      let y = base(k), hit;
      while ((hit = placed.find((q) => Math.abs(q.x - s.p[k].x) < 124 && (q.y >= y ? q.y - y < q.h - 0.5 : y - q.y < tall(k) - 0.5)))) y = hit.y - hit.h;
      if (k === i) return base(k) - y;
      placed.push({ x: s.p[k].x, y, h: tall(k) });
    }
    return 0;
  }
  // Gorros que dejan ver el pelo y la frente; los demás los tapan.
  const OPEN_HATS = { headphones: 1, cat: 1, bunny: 1, duck: 1, flower: 1, ufo: 1, crown: 1, laurel: 1, halo: 1, antlers: 1, antennae: 1, orbit: 1, party: 1, neptune: 1, mohawk: 1, helmet: 1, candles: 1 };
  const TALL_HAIR = { afro: 1, mohawk: 1, curls: 1, bun: 1, spikes: 1, tupe: 1, flat: 1, side: 1 };
  // Lo que asoma de cada peinado por debajo de un gorro: círculos [x, y, radio].
  const PEEK = { afro: [[-11.5, -89, 6], [-13, -84, 5.4], [-10.4, -79.6, 4.2], [14.2, -89, 4.2]], curls: [[-10.6, -88, 3.8], [-11, -83.4, 3.4], [-8.8, -79.6, 2.8], [12.6, -88.6, 2.8]], bun: [[-12.6, -84, 5.4]], spikes: [], tupe: [[10.6, -87.8, 3], [13, -88.8, 2.4]], side: [[10.6, -87.8, 2.8], [12.6, -88.4, 2.2]] };
  R.drawPlayer = function (ctx, p, info, t, opt) {
    opt = opt || {};
    const chBase = CHARS[info.char % CHARS.length], tm = Sim.resolveTeam(info);
    const anim = Sim.normalizeAnimations(info.animations);
    const customization = Sim.normalizeCustomization(info.customization);
    const ch = Object.assign({}, chBase, { skin: opt.art ? opt.art.skin : chBase.form ? chBase.skin : customization.skin, hair: customization.hair });
    const accent = customization.accent === '#ffffff' ? Sim.animationPack(anim.pack).accent : customization.accent;
    const air = p.y < FLOOR - 6 && !p.gr, body = info.size || 1;
    const sh = body * Math.max(0.4, 1 - (FLOOR - p.y) / 240);
    ctx.save();
    if (p.sf && !p.sn && Math.floor(t * 14) % 2) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    if (!opt.noShadow) { ctx.beginPath(); ctx.ellipse(p.x, FLOOR + 1.5, 25 * sh, 5 * sh, 0, 0, TAU); ctx.fill(); }
    ctx.translate(p.x, p.y); ctx.scale((p.f < 0 ? -1 : 1) * body, body);
    if (p.ss && p.ss.k === 'antman') ctx.scale(p.ss.scale || 1, p.ss.scale || 1);
    if (p.ss && p.ss.k === 'guillermo' && p.ss.ph === 'turn') {
      ctx.scale(Math.cos(Math.min(1, p.ss.t / 0.16) * Math.PI * 2), 1);
    }
    // Caída: se desploma, rebota un poco y se levanta apoyándose; no pasa de golpe de pie a tumbado.
    const po = opt.pose, kdt = po ? Math.max(0, Math.min(0.05, t - (po.t == null ? t : po.t))) : 0;
    if (po && !R.opts.group) {
      if (p.kd && !po.kd) po.kdAt = t; po.kd = !!p.kd; const u = p.kd ? Math.min(1, (t - po.kdAt) / 0.3) : 0, goal = p.kd ? u * u + Math.sin(Math.min(1, Math.max(0, t - po.kdAt - 0.3) / 0.22) * Math.PI) * -0.07 : 0;
      po.down = p.kd ? goal : (po.down || 0) * Math.exp(-kdt * 9); if (po.down < 0.01) po.down = 0; if (po.down) { ctx.translate(-6 * po.down, -18 * po.down); ctx.rotate(-Math.PI / 2 * po.down); }
    } else if (p.kd) { ctx.translate(0, -18); ctx.rotate(Math.PI / 2); }
    const moving = !air && Math.abs(p.vx) > 25;
    const runRate = anim.general === 'flow' ? 10 : anim.general === 'arcade' ? 16 : 13;
    const runAmp = anim.run === 'bounce' ? 1.15 : anim.run === 'glide' ? 0.55 : 0.8;
    // `pose` recuerda la postura anterior de este jugador para pasar de una a otra sin saltos.
    const pose = opt.pose || null, frameDt = pose ? Math.max(0, Math.min(0.05, t - (pose.t == null ? t : pose.t))) : 0;
    if (pose) {
      pose.t = t; pose.run = (pose.run || 0) + Math.abs(p.vx) * frameDt * 0.056 * (runRate / 13);
      if (pose.air && !air) { pose.squash = Math.min(1, (pose.fall || 0) / 620); if (opt.dust && pose.squash > 0.35) R.puff(p.x, FLOOR + 5, 5, 0.8); }
      if (air) pose.fall = Math.max(0, p.vy); pose.air = air; pose.squash = (pose.squash || 0) * Math.exp(-frameDt * 9);
    }
    const ph = pose ? pose.run : t * (p.dh ? 22 : runRate) + info.char, pace = Math.min(1, Math.abs(p.vx) / 235);
    const joyful = opt.mood === 'joy' && !p.sh && !p.du && !p.ss, crushed = opt.mood === 'sad' && !p.sh && !p.du && !p.ss;
    // Cada cual celebra o se lamenta a su manera, y no siempre igual.
    if (pose && (joyful || crushed)) { if (!pose.moody) { pose.moody = 1; pose.style = (info.char * 3 + String(info.name || '').length + Math.floor(t)) % 4; pose.moodAt = t; } } else if (pose) pose.moody = 0;
    const style = pose && !R.opts.group && (joyful || crushed) ? pose.style : 0; // en los grupos, los gestos cortos de siempre
    // Inercia: cuánto está frenando (1 a tope), para echar el cuerpo atrás y clavar el pie.
    let brake = 0;
    if (pose && !p.ss && !R.opts.group) { const v = Math.abs(p.vx), drop = frameDt > 0 ? ((pose.v == null ? v : pose.v) - v) / frameDt : 0; if (frameDt > 0) pose.v = v; if (!air && drop > 520 && (pose.v0 || 0) > 120) { pose.brake = Math.min(1, (pose.brake || 0) + 0.55); if (opt.dust && pose.brake > 0.9 && !pose.skid) { pose.skid = 1; R.puff(p.x + p.f * 12, FLOOR + 5, 4, 0.6); } } pose.brake = (pose.brake || 0) * Math.exp(-frameDt * 7); if (pose.brake < 0.1) pose.skid = 0; pose.v0 = (pose.v0 || 0) + (v - (pose.v0 || 0)) * (1 - Math.exp(-frameDt * 10)); brake = air ? 0 : pose.brake; }
    if (pose) {
      const hop = joyful && !air ? Math.abs(Math.sin(t * (style === 3 ? 6 : 9) + p.x)) * (style === 0 ? 12 : style === 3 ? 6 : 2.5) : moving ? Math.abs(Math.cos(ph)) * 2.6 * pace : Math.sin(t * 2.4 + info.char) * 0.4 + (window.Detail && Detail.tired ? Math.sin(t * 6.4 + info.char) * 1.5 * Detail.tired : 0);
      const rise = air && p.vy < -260 ? 0.05 : 0, q = pose.squash;
      ctx.translate(0, -hop); ctx.scale(1 + q * 0.13 - rise * 0.7, 1 - q * 0.16 + rise);
    }
    // Postura de defensa: baja el culo, abre las piernas y echa el pecho adelante mientras se mantiene la tecla de abajo.
    const low = p.gd && !air && !p.ss && !p.kd && !p.sn && !joyful && !crushed ? 1 : 0; let squat = low; if (pose) { pose.low = (pose.low || 0) + (low - (pose.low || 0)) * (1 - Math.exp(-frameDt * 18)); if (pose.low < 0.01) pose.low = 0; squat = air || p.ss ? 0 : pose.low; }
    if (p.cr && p.b && !air && !p.ss) squat = Math.max(squat, 0.55 * Math.min(1, Math.min(p.cr, 1 - p.cr) * 6));
    let lean = 0;
    if (pose && !p.ss) lean = moving ? 0.11 * pace * (Math.sign(p.vx) === p.f ? 1 : -0.7) : crushed ? [0.16, 0.44, 0.1, 0.24][style] : joyful ? [0, -0.1, 0, Math.sin(t * 6 + p.x) * 0.12][style] : 0;
    if (brake > 0.05 && !crushed) lean -= 0.24 * brake;
    if (p.ss && p.ss.k === 'serrano') {
      if (p.ss.ph === 'serrano-hop') lean = -0.08 * Math.min(1, p.ss.t / 0.24);
      else if (p.ss.ph === 'serrano-fade') lean = -0.08 - 0.62 * Math.min(1, p.ss.t / 0.24);
      else if (p.ss.ph === 'launch') lean = -0.7 + Math.sin(p.ss.t * 13) * 0.025;
    } else if (p.ss && p.ss.k === 'gonzalo' && ['jump', 'turn', 'launch'].includes(p.ss.ph)) {
      const forward = p.ss.ph === 'launch' ? 0.16 : 0.11 + Math.min(0.05, p.ss.t * 0.12);
      lean = forward;
    }
    if (pose) { pose.lean = pose.lean == null ? lean : pose.lean + (lean - pose.lean) * (1 - Math.exp(-frameDt * 14)); lean = pose.lean; }
    if (squat) { lean *= 1 - squat; ctx.translate(-7 * squat, 15 * squat); }
    ctx.rotate(lean);

    const boss = info.boss && window.BossArt, Gear = window.Gear, hero = !boss && (opt.art || (chBase.form && window.HeroArt)); if (boss) boss.back(ctx, info.boss, t, p);
    else { if (hero) hero.back(ctx, chBase.form, t); if (Gear && customization.back && !opt.rear) Gear.back(ctx, customization.back, t, p); }
    // piernas
    let a1, a2; const act = window.Moves && (p.ao || (p.ss && p.ss.k === 'oop')) ? Moves.pose(p) : null, cross = window.Moves && p.cr && p.b && !air && !p.ss ? Moves.crossPose(p) : null;
    if (act) { a1 = act.a1; a2 = act.a2; } else if (p.ss && (p.ss.k === 'antman-victim' || p.ss.k === 'nico-victim')) { a1 = -0.82; a2 = 0.82; }
    else if (p.ss && p.ss.k === 'alex-victim') {
      a1 = Math.sin(t * 19 + p.x * 0.03) * 1.18;
      a2 = Math.cos(t * 16 + p.y * 0.02) * 1.02;
    } else if (p.ss && p.ss.k === 'serrano' && p.ss.ph === 'serrano-hop') {
      const hop = Math.min(1, p.ss.t / 0.24);
      a1 = -0.95 * (1 - hop * 0.35); a2 = 0.18;
    } else if (p.du) { a1 = 0.75; a2 = -0.4; }
    else if (p.ss && p.ss.k === 'soccer') {
      const raw = p.ss.ph === 'launch' ? 1 : Math.min(1, p.ss.t / 0.72);
      const kick = raw * raw * (3 - 2 * raw);
      a1 = -0.15 - kick * 1.65; a2 = 0.28;
    } else if (air) {
      a1 = anim.jump === 'scissor' ? 0.9 : anim.jump === 'float' ? 0.2 : 0.55;
      a2 = anim.jump === 'scissor' ? -0.8 : -0.25;
      if (p.sh) { a1 = 0.15; a2 = -0.1; }
    }
    else if (opt.cine) { a1 = opt.cine.a1; a2 = -opt.cine.a1; }
    else if (opt.apose) { a1 = 0.3; a2 = -0.3; }
    else if (opt.legs) { a1 = opt.legs[0]; a2 = opt.legs[1]; }
    else if (moving) { a1 = Math.sin(ph) * runAmp; a2 = -a1; } else if (brake > 0.2) { a1 = 0.7 * brake; a2 = -0.34 * brake; } else if (joyful && style === 3) { a1 = Math.sin(t * 6 + p.x) * 0.5; a2 = -a1; } else if (joyful && style) { a1 = 0.34; a2 = -0.34; } else if (crushed && style === 1) { a1 = 0.3; a2 = -0.24; } else if (crushed && style === 3) { a1 = 0.1 + Math.max(0, Math.sin(t * 3.4)) * 0.6; a2 = -0.1; } else if (opt.guard) { a1 = 0.5; a2 = -0.42; } else { a1 = 0.08; a2 = -0.08; }
    if (pose && !opt.cine && !p.ss && !moving) { const q = 1 - Math.exp(-frameDt * 18); pose.a1 = pose.a1 == null ? a1 : pose.a1 + (a1 - pose.a1) * q; pose.a2 = pose.a2 == null ? a2 : pose.a2 + (a2 - pose.a2) * q; a1 = pose.a1; a2 = pose.a2; } else if (pose) { pose.a1 = a1; pose.a2 = a2; }
    if (cross) { a1 += (0.92 - a1) * cross.open; a2 += (-0.8 - a2) * cross.open; }
    if (squat) { const step = moving ? Math.sin(ph) * 0.28 : 0; a1 += (0.78 + step - a1) * squat; a2 += (-0.62 + step - a2) * squat; }
    // Al correr, la pierna que avanza se dobla y levanta el pie.
    const liftOf = (near) => (moving && !p.ss && !opt.cine ? Math.max(0, Math.cos(near ? ph : ph + Math.PI)) * pace * 15 * (1 - squat * 0.7) : 0);
    const leg = (a, hx, shade) => {
      const soccerKick = p.ss && p.ss.k === 'soccer' && !shade;
      const rawKick = soccerKick ? (p.ss.ph === 'launch' ? 1 : Math.min(1, p.ss.t / 0.72)) : 0;
      // La pierna entera gira alrededor de la cadera y el pie apunta justo a la pelota en cada toque.
      let kickLen = 75, turn = 0;
      if (soccerKick) {
        let th;
        if (opt.football) {
          // Fútbol: contacto en el suelo delante del jugador (un solo golpe).
          if (p.ss.n) { const e = rawKick * rawKick * (3 - 2 * rawKick); th = 0.7 - 1.38 * e; }   // un solo golpe al final de la cinemática
          else th = -0.68 - Math.sin(Math.min(1, rawKick * 1.6) * Math.PI * 0.5) * 0.7 + Math.max(0, rawKick - 0.5) * 1.1;
        } else {
          const rel = Sim.soccerBallRel(p.ss.ph === 'launch' ? 1 : rawKick);
          const aim = Math.atan2(-48, rel - -38);
          kickLen = Math.max(46, Math.min(78, Math.hypot(48, rel + 38) - 6));
          const e = rawKick * rawKick * (3 - 2 * rawKick);
          th = p.ss.ph === 'launch' ? aim : 0.35 + (aim - 0.35) * e;
        }
        ctx.save();
        ctx.translate(hx, -38);
        ctx.rotate(th); turn = th;
      }
      const fx = soccerKick ? 0 : hx + Math.sin(a) * 26 + 7 * squat;
      const lift = soccerKick ? 0 : liftOf(!shade), fy = soccerKick ? (opt.football ? 40 : kickLen) : -4 - (1 - Math.cos(a)) * 12 * (1 - squat) - lift - 15 * squat;
      const ax = soccerKick ? 0 : hx, ay = soccerKick ? 0 : -38;
      const kx = (ax + fx) / 2 + (soccerKick ? 0 : 2.5 + Math.max(0, Math.sin(a)) * 6 + lift * 0.45 + (opt.guard && !moving && !squat ? 5 : 0) + 9 * squat), ky = (ay + fy) / 2 - lift * 0.2;
      limb(ctx, ax, ay, kx, ky, 11.8, ch.skin); limb(ctx, kx, ky, fx, fy, 9.9, ch.skin);
      const shoe = ({ sky: '#36c9ff', fire: '#ff6a38', void: '#b67cff', mint: '#35e0a8', gold: '#ffc83d', neon: '#c6ff3d' })[customization.shoes] || (Gear && Gear.shoe(customization.shoes, t)) || accent;
      // Calcetín: se recorta con la forma de la pantorrilla y gira con ella.
      ctx.save(); limbShape(ctx, kx, ky, fx, fy, 11.2); ctx.clip(); ctx.translate(fx, fy); ctx.rotate(Math.atan2(fy - ky, fx - kx) - Math.PI / 2);
      if (!(Gear && customization.socks && Gear.sock(ctx, customization.socks, 0, 0, shade, t))) { ctx.fillStyle = '#f2f4fb'; ctx.fillRect(-9, -11.5, 18, 14); ctx.fillStyle = accent; ctx.fillRect(-9, -11.5, 18, 2.2); }
      ctx.fillStyle = 'rgba(0,0,40,.12)'; ctx.fillRect(2, customization.socks === 'high' ? -19 : customization.socks ? -17 : -11.5, 8, 24);
      ctx.restore();
      // Zapatilla: gira con el tobillo cuando el pie no está apoyado.
      const tilt = soccerKick || !(moving || air) || opt.apose ? 0 : -Math.sin(a) * 0.32 + lift * 0.022;
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(tilt);
      ctx.fillStyle = '#18203e'; ctx.beginPath();
      ctx.moveTo(-7, 2); ctx.quadraticCurveTo(-7.4, -6, -4.6, -7); ctx.lineTo(4.4, -7); ctx.quadraticCurveTo(6.4, -3.6, 11, -3);
      ctx.quadraticCurveTo(16.6, -1.6, 15.6, 4); ctx.lineTo(-5.4, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f5f6ff'; ctx.beginPath();
      ctx.moveTo(-5.6, 1); ctx.quadraticCurveTo(-5.8, -4.8, -3.8, -5.8); ctx.lineTo(3.6, -5.8); ctx.quadraticCurveTo(6, -2.4, 10.6, -1.8);
      ctx.quadraticCurveTo(14.8, -0.8, 13.8, 2.6); ctx.lineTo(-4.6, 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shoe; ctx.beginPath();
      ctx.moveTo(-5.4, -1.2); ctx.quadraticCurveTo(-5.2, -5, -3.8, -5.8); ctx.lineTo(3.6, -5.8); ctx.quadraticCurveTo(6, -2.4, 9.8, -1.9); ctx.lineTo(8, 1); ctx.lineTo(-1, 0.6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(24,32,62,.85)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (let lace = 0; lace < 3; lace++) { ctx.beginPath(); ctx.moveTo(3 + lace * 1.9, -5 + lace * 1.3); ctx.lineTo(1.4 + lace * 2, -2.8 + lace * 1.2); ctx.stroke(); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-5, 3.4); ctx.lineTo(13.6, 3.2); ctx.stroke();
      if (Gear) Gear.shoeExtra(ctx, customization.shoes, 0, 0, t);
      ctx.restore();
      if (soccerKick) ctx.restore();
      return { hx, turn: soccerKick ? turn : Math.atan2(ky - ay, kx - ax) - Math.PI / 2, len: Math.hypot(kx - ax, ky - ay) };
    };
    const farLeg = leg(a2, -3, true), nearLeg = leg(a1, 3, false), chest = 0.24 * squat;
    if (squat) { ctx.translate(0, -38); ctx.rotate(chest); ctx.translate(0, 38); } // el tronco se inclina desde la cadera; los pies no se mueven

    // brazo lejano
    const sx = 0, sy = -66;
    let nh, fh;
    // Bote: el balón va de la mano al suelo y vuelve; la mano lo acompaña solo arriba.
    let bounce = null;
    if (p.b && !air && !p.sh && !p.du && !p.fk && !p.ss) {
      const high = opt.ball ? Math.max(0, Math.min(1, (p.y - 26 - opt.ball.y) / 20)) : 0.5, top = anim.dribble === 'low' ? 32 : 46;
      bounce = { x: 25 + pace * 5, y: -9 - (top - 9) * (1 - Math.pow(1 - high, 1.6)), top };
      if (cross) { bounce.x = cross.x; bounce.y = cross.y; }
    }
    if (act) { nh = act.nh.slice(); fh = act.fh.slice(); }
    else if (cross) { const at = [bounce.x, Math.min(bounce.y - 6, -34)]; nh = cross.x > 0 ? at : [20, -58]; fh = cross.x > 0 ? [-20, -56] : at; }
    else if (opt.cine) { nh = opt.cine.nh; fh = opt.cine.fh; }
    else if (opt.hands) { nh = opt.hands[0]; fh = opt.hands[1]; }
    else if (opt.apose) { nh = [27, -40]; fh = [-27, -40]; }
    else if (p.ss && p.ss.k === 'nico') {
      const push = p.ss.ph === 'elbow-push' ? Math.min(1, p.ss.t / 0.24) : 0.25;
      nh = [66 + push * 20, -72]; fh = [-12, -48];
    } else if (p.ss && p.ss.k === 'alex-victim') {
      const flail = t * 17 + p.x * 0.025;
      nh = [Math.sin(flail) * 48, -74 + Math.cos(flail * 1.13) * 24];
      fh = [Math.cos(flail * 0.91) * 42, -72 + Math.sin(flail * 1.21) * 26];
    } else if (p.ss && p.ss.k === 'serrano' && ['serrano-fade', 'launch'].includes(p.ss.ph)) {
      const raise = p.ss.ph === 'launch' ? 1 : Math.min(1, p.ss.t / 0.24);
      nh = [12, -112 - raise * 20]; fh = [-8, -110 - raise * 20];
    } else if (p.ss && p.ss.k === 'soccer' && !opt.football) {
      const kick = p.ss.ph === 'soccer-kick' ? Math.min(1, p.ss.t / 0.24) : p.ss.ph === 'launch' ? 1 : 0;
      nh = [20, -112 - kick * 8]; fh = [-8, -102];
    } else if (p.ss && p.ss.k === 'mikel') {
      const raise = p.ss.ph === 'swing' || p.ss.ph === 'flight' || p.ss.ph === 'recover' ? 1 : Math.min(1, p.ss.t / 0.46);
      const swing = p.ss.ph === 'swing' ? Math.min(1, p.ss.t / 0.32) : p.ss.ph === 'flight' || p.ss.ph === 'recover' ? 1 : 0;
      nh = [8 + swing * 27, -108 - raise * 27 + swing * 8];
      fh = [-8 + swing * 20, -108 - raise * 27 + swing * 8];
    } else if (p.du) {
      // La mano acaba justo en el aro (Sim lleva al jugador a esa distancia): molino completo al llegar y agarre al colgarse.
      const rim = HOOPS.reduce((a, b) => (Math.abs(b.cx - p.x) < Math.abs(a.cx - p.x) ? b : a)), gap = Math.max(0, (rim.cx - p.x) * (p.f < 0 ? -1 : 1) / body - 23), near = Math.min(1, gap / 80);
      const top = gap < 60 ? Math.max(-132, Math.min(-84, (HOOP_Y - p.y) / body + (p.b ? 1 : -1))) : -126, high = -126 + (top + 126) * (1 - Math.min(1, gap / 60));
      if (anim.dunk === 'twohand') { nh = [20, high]; fh = [15, high + 1]; }
      else if (anim.dunk === 'windmill') { const a = -1.24 - near * 4.6; nh = near < 0.02 ? [20, high] : [4 + Math.cos(a) * 52, -65 + Math.sin(a) * 52 + (high + 126)]; fh = [-9, -88]; }
      else { nh = [20, high]; fh = [-9, -88]; }
    } else if (p.sh) {
      const wob = Math.sin((p.st || 0) * 18) * 2;
      if (anim.shoot === 'onehand') { nh = [20, -116 + wob]; fh = [2, -96]; }
      else if (anim.shoot === 'fade') { nh = [18, -108 + wob]; fh = [-8, -103]; }
      else if (p.b) { nh = [12, -108 + wob]; fh = [4, -106]; } else { nh = [20, -110]; fh = [14, -104]; }
    } else if (low) { const w = Math.sin(t * 7) * 3; nh = [25, -88 + w]; fh = [-24, -64 - w]; }
    else if (p.sa) { nh = [6, -112]; fh = [-4, -108]; }
    else if (p.fk) { nh = [18, -80]; fh = [10, -84]; }
    else if (p.sl) { nh = [46, -64]; fh = [-14, -52]; }
    else if (bounce) { nh = [bounce.x - 3, Math.min(bounce.y - 7, -bounce.top * 0.72)]; fh = moving ? [-14 - Math.sin(ph) * 8, -50] : [-13, -48]; }
    else if (p.b && !air) { nh = [22, -46]; fh = [-8, -44]; }
    else if (joyful && style === 1) { const pump = Math.abs(Math.sin(t * 7)); nh = [20 - pump * 4, -104 - pump * 18]; fh = [-14, -50]; }
    else if (joyful && style === 2) { nh = [22, -88 + Math.sin(t * 5) * 2]; fh = [-22, -88 + Math.sin(t * 5) * 2]; }
    else if (joyful && style === 3) { const s = Math.sin(t * 6 + p.x); nh = [22 + s * 8, -84 - s * 26]; fh = [-20 + s * 8, -84 + s * 26]; }
    else if (joyful) { nh = [13 + Math.sin(t * 16) * 4, -118 + Math.sin(t * 9) * 5]; fh = [-12 - Math.sin(t * 16) * 4, -114]; }
    else if (opt.mood === 'flex') { nh = [21, -86]; fh = [-21, -86]; }
    else if (crushed) { nh = [[9, -88], [15, -33], [7, -38], [14, -46]][style].slice(); fh = [[-7, -88], [3, -32], [-9, -38], [-13, -46]][style].slice(); }
    else if (p.sn) { nh = [8, -38]; fh = [-8, -40]; }
    else if (air) { nh = [16, -96]; fh = [-8, -90]; }
    else if (opt.guard && !moving) { nh = [25, -62 + Math.sin(t * 7) * 3]; fh = [-23, -60 - Math.sin(t * 7) * 3]; }
    else if (moving) { const sw = Math.sin(ph + Math.PI) * (12 + 9 * pace); nh = [sw + 4, -46 - Math.max(0, sw) * 0.55]; fh = [-sw, -46 - Math.max(0, -sw) * 0.55]; }
    else { nh = [10, -42 + Math.sin(t * 2.4) * 0.8]; fh = [-8, -42 + Math.sin(t * 2.4) * 0.8]; }
    if (pose && !opt.cine && !p.ss) {
      // El robo y el bote van rápidos; el resto de gestos se mezclan.
      const q = 1 - Math.exp(-frameDt * (p.sl || bounce ? 40 : 20));
      for (const [key, to] of [['nh', nh], ['fh', fh]]) { const at = pose[key]; if (at) { at[0] += (to[0] - at[0]) * q; at[1] += (to[1] - at[1]) * q; } else pose[key] = to.slice(); }
      nh = pose.nh.slice(); fh = pose.fh.slice();
    } else if (pose) { pose.nh = nh.slice(); pose.fh = fh.slice(); }
    // Un brazo entero: hombro, codo, antebrazo, manga de fútbol, adorno y mano. Todo sale de los mismos puntos.
    const arm = (x0, hand, w, skin, far) => {
      const y0 = sy + 1, ex = (x0 + hand[0]) / 2 - 1.5, ey = (y0 + hand[1]) / 2 + 3.5, fore = Math.atan2(hand[1] - ey, hand[0] - ex);
      limb(ctx, x0, y0, ex, ey, w * 1.12, skin); limb(ctx, ex, ey, hand[0], hand[1], w * 0.94, skin);
      if (Gear && customization.arm) Gear.arm(ctx, customization.arm, { x0, y0, ex, ey, hx: hand[0], hy: hand[1], w, far, t, shape: limbShape });
      if (opt.football) {
        // Manga corta: la misma forma del brazo, algo más ancha, hasta encima del codo.
        const k = 0.74, mx = x0 + (ex - x0) * k, my = y0 + (ey - y0) * k, L = Math.hypot(ex - x0, ey - y0) || 1, ux = (ex - x0) / L, uy = (ey - y0) / L, a = w * 0.76, b = w * 0.92;
        const sleeve = () => { ctx.beginPath(); ctx.moveTo(x0 + uy * a, y0 - ux * a); ctx.lineTo(mx + uy * b, my - ux * b); ctx.lineTo(mx - uy * b, my + ux * b); ctx.lineTo(x0 - uy * a, y0 + ux * a); ctx.arc(x0, y0, a, Math.atan2(ux, -uy), Math.atan2(-ux, uy)); ctx.closePath(); };
        ctx.save(); sleeve(); ctx.fillStyle = jerseyFill; ctx.fill(); ctx.clip(); if (Gear) Gear.cloth(ctx, customization.jersey, -15, -75, 30, 36, tm, accent, t);
        if (far) { ctx.fillStyle = 'rgba(0,0,30,.2)'; ctx.fillRect(-60, -140, 120, 140); }
        ctx.restore(); ctx.strokeStyle = tm.c2; ctx.lineWidth = 2.2; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(mx + uy * b, my - ux * b); ctx.lineTo(mx - uy * b, my + ux * b); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,30,.22)'; ctx.lineWidth = 0.9; sleeve(); ctx.stroke();
      }
      return fore;
    };
    // Mano lejana: solo la palma y el pulgar, para que el brazo no acabe en un muñón.
    const mitt = (x, y, ang, skin) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(4, 0, 5.4, 3.7, 0, 0, TAU); ctx.fill();
      ctx.lineCap = 'round'; for (const [q, l] of [[-2, 11], [0.2, 12], [2.2, 10.6]]) { ctx.strokeStyle = skin; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(6, q); ctx.lineTo(l, q * 1.25); ctx.stroke(); }
      ctx.strokeStyle = shade(ch.skin, 0.74); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(8, -0.9); ctx.lineTo(11.4, -1.2); ctx.moveTo(8, 1.3); ctx.lineTo(11, 1.6); ctx.stroke();
      ctx.strokeStyle = skin; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(1.6, -2.8); ctx.quadraticCurveTo(4, -5.8, 7, -6); ctx.stroke(); ctx.restore();
    };
    const jerseyFill = customization.jersey === 'chrome'
      ? ctx.createLinearGradient(-13, 0, 13, 0)
      : customization.jersey === 'galaxy' ? '#10153a' : tm.c1;
    if (customization.jersey === 'chrome') {
      jerseyFill.addColorStop(0, '#9ca7b2'); jerseyFill.addColorStop(0.5, '#fff'); jerseyFill.addColorStop(1, '#8e9ba8');
    }
    const farSkin = shade(ch.skin, 0.88), farAng = arm(sx - 4, fh, 7.6, farSkin, true);
    mitt(fh[0], fh[1], farAng, farSkin);

    // cuerpo. El pantalón son tres piezas: pernera lejana, cadera y pernera cercana; cada pernera gira con su muslo.
    const shortColor = customization.shorts === 'chrome' ? '#dfeaff' : customization.shorts === 'striped' ? tm.c1 : accent;
    const paintShorts = (x0, x1, y0, y1, hem) => {
      const id = customization.shorts;
      ctx.fillStyle = shortColor; ctx.fillRect(-30, -50, 60, 60);
      if (Gear && Gear.shorts(ctx, id, tm, accent, t)) { /* tela de la tienda */ }
      else if (id === 'striped') { ctx.fillStyle = tm.c2; for (let q = -13; q < 14; q += 6) ctx.fillRect(q, -50, 2.4, 40); }
      else if (id === 'twotone') { ctx.fillStyle = tm.c2; ctx.fillRect(-30, -36, 60, 30); }
      else if (id === 'chrome') { const g = ctx.createLinearGradient(-12, 0, 12, 0); g.addColorStop(0, '#93a0b4'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(0.6, '#c3cfdf'); g.addColorStop(1, '#8594aa'); ctx.fillStyle = g; ctx.fillRect(-30, -50, 60, 60); }
      else if (id === 'sidebar' && hem) { ctx.fillStyle = '#fff'; ctx.fillRect(x0 + 1.2, y0, 3, y1 - y0); }
      if (hem) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x0 - 2, y1 - 2.6, x1 - x0 + 4, 1.3); }
    };
    const pernera = (q, far) => {
      const end = -38 + Math.max(9, q.len * 0.74), a = q.hx - 7.2, b = q.hx + 7.2;
      ctx.save(); ctx.translate(q.hx, -38); ctx.rotate(q.turn - chest); ctx.translate(-q.hx, 38);
      ctx.beginPath(); ctx.moveTo(a + 0.6, -43); ctx.lineTo(b - 0.6, -43); ctx.lineTo(b + 0.9, end); ctx.quadraticCurveTo(q.hx, end + 1.6, a - 0.9, end); ctx.closePath(); ctx.clip();
      paintShorts(a - 0.9, b + 0.9, -43, end, true);
      ctx.fillStyle = far ? 'rgba(0,0,30,.2)' : 'rgba(0,0,30,.1)'; if (far) ctx.fillRect(a - 3, -50, 24, 50); else ctx.fillRect(q.hx + 3.4, -50, 12, 50);
      ctx.restore();
    };
    pernera(farLeg, true);
    ctx.save(); ctx.beginPath(); ctx.moveTo(-11.4, -48); ctx.lineTo(11.4, -48); ctx.lineTo(11.6, -39); ctx.quadraticCurveTo(0, -31, -11.6, -39); ctx.closePath(); ctx.clip(); paintShorts(-11.6, 11.6, -48, -36, false); ctx.restore();
    pernera(nearLeg, false);
    ctx.fillStyle = jerseyFill;
    const jerseyPath = () => {
      ctx.beginPath(); ctx.moveTo(-5.4, -74.6); ctx.quadraticCurveTo(-12.4, -73.4, -13.6, -68.5); ctx.quadraticCurveTo(-13.2, -57, -11.9, -43.6);
      ctx.quadraticCurveTo(0, -39.4, 11.9, -43.6); ctx.quadraticCurveTo(13.4, -57, 13.8, -68.5); ctx.quadraticCurveTo(13, -73.4, 8, -74.6); ctx.quadraticCurveTo(1.5, -68, -5.4, -74.6); ctx.closePath();
    };
    jerseyPath(); ctx.fill();
    ctx.save(); jerseyPath(); ctx.clip();
    if (Gear && Gear.cloth(ctx, customization.jersey, -15, -75, 30, 36, tm, accent, t)) { /* tela de la tienda */ }
    else if (customization.jersey === 'striped') {
      ctx.fillStyle = tm.c2; for (let q = -12; q < 14; q += 7) ctx.fillRect(q, -76, 3, 38);
    } else if (customization.jersey === 'split') {
      ctx.fillStyle = tm.c2; ctx.fillRect(1, -76, 16, 38);
    } else if (customization.jersey === 'sash') {
      ctx.fillStyle = tm.c2; ctx.beginPath(); ctx.moveTo(-15, -74); ctx.lineTo(-7, -76); ctx.lineTo(15, -50); ctx.lineTo(15, -39); ctx.closePath(); ctx.fill();
    } else if (customization.jersey === 'hoops') {
      ctx.fillStyle = tm.c2; for (let hy = -69; hy < -44; hy += 8) { ctx.beginPath(); ctx.moveTo(-15, hy); ctx.quadraticCurveTo(0, hy + 3, 15, hy); ctx.lineTo(15, hy + 3.6); ctx.quadraticCurveTo(0, hy + 6.6, -15, hy + 3.6); ctx.fill(); }
    } else if (customization.jersey === 'galaxy') {
      ctx.fillStyle = 'rgba(150,90,255,.45)'; ctx.beginPath(); ctx.ellipse(-3, -58, 15, 4.4, -0.5, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(90,200,255,.35)'; ctx.beginPath(); ctx.ellipse(-2, -57, 11, 2, -0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = customization.accent;
      for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(-12 + (i * 7.3) % 25, -72 + (i * 11.7) % 30, i % 3 === 0 ? 1.1 : 0.6, 0, TAU); ctx.fill(); }
    } else if (customization.jersey === 'chrome') {
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(-9, -76); ctx.lineTo(-5, -76); ctx.lineTo(-8, -38); ctx.lineTo(-11, -38); ctx.fill();
    }
    // Ribetes: sisas y bajo, siguiendo la costura.
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(-11.9, -46); ctx.quadraticCurveTo(0, -41.8, 11.9, -46); ctx.stroke();
    if (!opt.football) { ctx.beginPath(); ctx.moveTo(-8.6, -75); ctx.quadraticCurveTo(-13.4, -72, -13.2, -61); ctx.moveTo(10.8, -75); ctx.quadraticCurveTo(13.9, -72, 13.5, -61); ctx.stroke(); }
    // volumen del tronco: luz a la izquierda, sombra a la derecha y un par de pliegues en la cintura
    const tg = ctx.createLinearGradient(-14, 0, 15, 0); tg.addColorStop(0, 'rgba(255,255,255,.18)'); tg.addColorStop(0.5, 'rgba(255,255,255,0)'); tg.addColorStop(1, 'rgba(0,0,30,.28)');
    ctx.fillStyle = tg; ctx.fillRect(-15, -76, 31, 38);
    ctx.strokeStyle = 'rgba(0,0,40,.14)'; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11.6, -50); ctx.quadraticCurveTo(-8, -48.4, -5, -48.6); ctx.moveTo(11.4, -52); ctx.quadraticCurveTo(8, -49.6, 5, -49.4); ctx.stroke();
    ctx.restore();
    if (!opt.rear) { // cuello: piel dentro del escote y ribete por el borde
      ctx.fillStyle = shade(ch.skin, 0.84); ctx.beginPath(); ctx.moveTo(-3.4, -78); ctx.lineTo(6.2, -78); ctx.lineTo(7.4, -74.4); ctx.quadraticCurveTo(1.5, -68.2, -4.8, -74.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = opt.football ? tm.c2 : accent; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5.4, -74.4); ctx.quadraticCurveTo(1.5, -67.6, 8, -74.4); ctx.stroke();
    } else { ctx.fillStyle = shade(ch.skin, 0.84); rr(ctx, -3.4, -78, 9.6, 5.6, 2); ctx.fill(); }
    if (Gear && Gear.strap && customization.back && !opt.rear && !boss) Gear.strap(ctx, customization.back);
    ctx.fillStyle = '#fff'; ctx.font = '900 12px Arial'; ctx.textAlign = 'center';
    if (opt.rear) { // de espaldas: dorsal grande y nombre, del derecho aunque el dibujo esté reflejado
      ctx.save(); if (opt.mirror !== false) ctx.scale(-1, 1); ctx.font = '900 16px Arial'; ctx.strokeStyle = 'rgba(10,16,44,.75)'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.strokeText(String(Sim.jerseyNumber(info)), 0, -47); ctx.fillText(String(Sim.jerseyNumber(info)), 0, -47);
      const tag = String(info.name || '').toUpperCase().slice(0, 10); if (tag) { ctx.font = '700 4.6px Arial'; ctx.fillText(tag, 0, -62.5, 20); }
      ctx.restore(); if (Gear && customization.back) Gear.back(ctx, customization.back, t, p, true);
    } else if (customization.jersey === 'suit') { // traje: solo lo lleva un personaje de la carrera
      const sh = (l, c) => { ctx.fillStyle = c; ctx.beginPath(); for (const q of l) ctx.lineTo(q[0], q[1]); ctx.fill(); }; sh([[-2.5, -75], [12, -75], [6.4, -51]], '#f4f6fb'); sh([[4.4, -72], [8.4, -72], [7.8, -67], [9, -57], [6.6, -52.5], [4.6, -57], [5.4, -67]], '#d81e3a'); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-2.5, -75); ctx.lineTo(6.4, -51); ctx.lineTo(6.4, -41); ctx.stroke();
    } else {
      const num = String(Sim.jerseyNumber(info)), off = num.length > 1 ? -5.4 : -4, flip = (p.f < 0) !== !!opt.mirror; ctx.save(); if (flip) ctx.scale(-1, 1); if (num.length > 1) ctx.font = '900 10px Arial'; ctx.strokeStyle = 'rgba(10,16,44,.7)'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.strokeText(num, flip ? -off : off, -53); ctx.fillText(num, flip ? -off : off, -53); ctx.restore();
    }

    if (boss) boss.body(ctx, info.boss, t, p); else if (opt.art && opt.art.body && !opt.rear) opt.art.body(ctx, t);
    // brazo cercano (de espaldas sale del borde del hombro, para no tapar el nombre)
    const nearArm = () => {
    const nx = sx + (opt.rear ? 13 : 4);
    const ang = arm(nx, nh, 8.2, ch.skin, false);
    ctx.fillStyle = ch.skin; ctx.beginPath(); ctx.ellipse(nh[0], nh[1] + 0.5, 3.4, 3.8, 0.15, 0, TAU); ctx.fill();
    {
      // mano natural: muñeca, palma, cuatro dedos largos algo curvados y pulgar aparte (dibujada en el eje del antebrazo)
      const skin = ch.skin, dark = shade(skin, 0.78);
      ctx.save(); ctx.translate(nh[0], nh[1]); ctx.rotate(ang);
      if (!customization.arm || customization.arm === 'tattoo') { ctx.fillStyle = '#fff'; rr(ctx, -4.4, -4.1, 3.6, 8.2, 1); ctx.fill(); }                        // muñequera
      ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(-1, -3.4); ctx.quadraticCurveTo(3.5, -4.4, 6.4, -3); ctx.lineTo(6.4, 3); ctx.quadraticCurveTo(3.5, 4.4, -1, 3.4); ctx.closePath(); ctx.fill();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const fl = [5.6, 6.6, 6.2, 4.8], fy = [-2.5, -0.85, 0.85, 2.5], sp = [-0.16, -0.05, 0.06, 0.18];
      for (let i = 0; i < 4; i++) {
        const x0 = 6, y0 = fy[i], x1 = x0 + fl[i] * Math.cos(sp[i]) * 0.7, y1 = y0 + fl[i] * Math.sin(sp[i]), x2 = x0 + fl[i] * Math.cos(sp[i] * 1.6) + 0.5, y2 = y1 + (i < 2 ? -0.7 : 0.8) + sp[i] * 2;
        ctx.strokeStyle = dark; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x1, y1, x2, y2); ctx.stroke();
        ctx.strokeStyle = skin; ctx.lineWidth = 1.9; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x1, y1, x2, y2); ctx.stroke();
      }
      ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(1.5, 3); ctx.quadraticCurveTo(4, 6.4, 7.4, 6.8); ctx.stroke();   // pulgar
      ctx.strokeStyle = skin; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(1.5, 3); ctx.quadraticCurveTo(4, 6.2, 7.2, 6.6); ctx.stroke();
      ctx.restore();
    }
    };
    if (opt.armsBack && !opt.rear) nearArm(); // al estirarse pasa por detrás de la cabeza y no tapa la cara
    // cabeza (proporción más natural: algo más pequeña)
    const headK = 0.9 * (opt.head || 1);
    ctx.save(); ctx.translate(1, -72); ctx.scale(headK, headK); ctx.translate(-1, 72);
    // cráneo con mandíbula, oreja y sombra bajo la barbilla
    // Los gorros que tapan la frente quitan la cinta y aplastan los peinados altos.
    const cover = !!customization.hat && !OPEN_HATS[customization.hat], hairId = cover && TALL_HAIR[customization.hairStyle] ? 'fade' : customization.hairStyle, peek = hairId !== customization.hairStyle && PEEK[customization.hairStyle];
    ctx.fillStyle = ch.skin; ctx.beginPath();
    ctx.moveTo(-9.5, -86); ctx.bezierCurveTo(-10, -97, 11, -98, 12, -87);
    ctx.bezierCurveTo(12.6, -79.5, 10.4, -73, 3, -72.3); ctx.bezierCurveTo(-4.6, -72.6, -9, -79, -9.5, -86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(ch.skin, 0.9); ctx.beginPath(); ctx.ellipse(-7.8, -82.8, 2.6, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.07)'; ctx.beginPath(); ctx.ellipse(1.6, -73.2, 6.4, 1.3, 0, 0, TAU); ctx.fill();
    if (!hero && !opt.rear) { ctx.strokeStyle = shade(ch.skin, 0.62); ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(1.4, -87.6); ctx.lineTo(6, -88.2); ctx.moveTo(8, -88.2); ctx.lineTo(11.2, -87.6); ctx.stroke(); }
    ctx.fillStyle = ch.hair;
    if (hero) { /* el personaje trae su propia cabeza */ }
    else if (cover && hairId === 'dreads') { ctx.save(); ctx.beginPath(); ctx.rect(-40, -94, 80, 60); ctx.clip(); Gear.hair(ctx, hairId, ch.hair, t); ctx.restore(); }
    else if (Gear && Gear.hair(ctx, hairId, ch.hair, t)) { /* peinado de la tienda */ }
    else if (hairId === 'afro') {
      ctx.beginPath(); ctx.arc(1, -89, 14, Math.PI, TAU); ctx.lineTo(13.6, -85.8); ctx.lineTo(-11.6, -85.8); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 7; i++) { ctx.beginPath(); const a = Math.PI * (1.06 + i * 0.147); ctx.arc(1 + Math.cos(a) * 12.4, -89.4 + Math.sin(a) * 12.4, 4.5, 0, TAU); ctx.fill(); }
    } else if (hairId === 'mohawk') {
      ctx.beginPath(); ctx.arc(1, -86, 11.5, Math.PI * 1.02, Math.PI * 1.99); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-4, -86); ctx.lineTo(-2, -104); ctx.lineTo(3, -109); ctx.lineTo(7, -86); ctx.closePath(); ctx.fill();
    } else if (hairId === 'curls') {
      ctx.beginPath(); ctx.arc(1, -86, 11.5, Math.PI * 1.02, Math.PI * 1.99); ctx.fill();
      for (let i = 0; i < 5; i++) { ctx.beginPath(); const a = Math.PI * (1.13 + i * 0.185); ctx.arc(1 + Math.cos(a) * 9.6, -87 + Math.sin(a) * 9.6 - (i % 2), 4, 0, TAU); ctx.fill(); }
    } else if (hairId === 'braids') {
      ctx.beginPath(); ctx.arc(1, -86, 11.5, Math.PI * 1.02, Math.PI * 1.99); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = ch.hair; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8 - i * 1.4, -88); ctx.quadraticCurveTo(-11.5 - i * 1.8, -80, -10 - i * 2.4, -70 + i * 2); ctx.stroke(); }
    } else if (hairId === 'buzz') {
      ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(1.1, -86.4, 10.7, Math.PI * 1.02, Math.PI * 1.98); ctx.fill(); ctx.globalAlpha = 1;
    } else if (hairId === 'bun') {
      ctx.beginPath(); ctx.arc(1, -86, 11.5, Math.PI * 1.02, Math.PI * 1.99); ctx.fill();
      ctx.beginPath(); ctx.arc(-7, -101, 6, 0, TAU); ctx.fill();
    } else if (hairId === 'long') {
      ctx.beginPath(); ctx.arc(1, -86, 11.5, Math.PI * 1.02, Math.PI * 1.99); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, -88); ctx.quadraticCurveTo(-18, -70, -12, -56); ctx.lineTo(-6, -58); ctx.quadraticCurveTo(-8, -72, -6, -82); ctx.closePath(); ctx.fill();
    } else if (hairId === 'spikes') {
      ctx.beginPath(); ctx.arc(1, -86, 11.5, Math.PI * 1.02, Math.PI * 1.99); ctx.fill();
      for (let i = 0; i < 5; i++) { const bx = -7 + i * 4, by = -84.5 - Math.sqrt(121 - (bx - 1) * (bx - 1)); ctx.beginPath(); ctx.moveTo(bx - 3, by + Math.max(0, 2 - i) * 2); ctx.lineTo(bx + (i - 2) * 1.2, by - 10 - (i % 2) * 3); ctx.lineTo(bx + 3, by + Math.max(0, i - 2) * 2); ctx.closePath(); ctx.fill(); }
    } else if (hairId !== 'shaved') {
      ctx.beginPath(); ctx.arc(1, -86, 11.5, Math.PI * 1.02, Math.PI * 1.99); ctx.fill();
    }
    if (peek && !hero) { ctx.fillStyle = ch.hair; ctx.beginPath(); for (const [a, b, r] of peek) { ctx.moveTo(a + r, b); ctx.arc(a, b, r, 0, TAU); } if (customization.hairStyle === 'spikes') for (let i = 0; i < 3; i++) { ctx.moveTo(-8, -91 + i * 3.4); ctx.lineTo(-16.5 + i, -88.6 + i * 4); ctx.lineTo(-7.4, -86.6 + i * 3.2); } ctx.fill(); }
    const band = (top, bottom) => { ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(-10.4, top); ctx.quadraticCurveTo(1, top + 0.5, 12.3, top); ctx.lineTo(12.4, bottom); ctx.quadraticCurveTo(1, bottom + 0.5, -10.4, bottom); ctx.closePath(); ctx.fill(); };
    const bandana = customization.face === 'bandana';
    if (hero) { /* sin cinta */ }
    else if (opt.rear) { // la nuca: el pelo tapa toda la cabeza y no se ve la cara
      const bald = hairId === 'shaved';
      ctx.save(); ctx.fillStyle = bald ? ch.skin : ch.hair; if (hairId === 'buzz') ctx.globalAlpha *= 0.72; ctx.beginPath(); ctx.moveTo(-10, -87); ctx.bezierCurveTo(-10, -99, 12, -99, 12.4, -87); ctx.quadraticCurveTo(12, -80, 8.5, -77.4); ctx.quadraticCurveTo(1, -75, -6.5, -77.4); ctx.quadraticCurveTo(-10, -80, -10, -87); ctx.closePath(); ctx.fill(); ctx.restore();
      if (!bald) { ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-5 + i * 4, -85.4); ctx.quadraticCurveTo(-5 + i * 4.1, -82, -4 + i * 3.6, -78.6); ctx.stroke(); } }
    }
    if (!hero && !cover && (bandana || hairId !== 'shaved')) band(bandana ? -91 : -88.4, bandana ? -86 : -85.4);
    if (!hero && bandana && !cover) { const w = Math.sin(t * 6); ctx.beginPath(); ctx.moveTo(-10, -89); ctx.lineTo(-18, -92 + w); ctx.lineTo(-16, -87.5 + w); ctx.lineTo(-19.5, -83 + w); ctx.closePath(); ctx.fill(); }
    const eyeY = opt.expression === 'shocked' ? -83.4 : -82.7, gz = opt.gaze ? [opt.gaze[0] * 0.75, opt.gaze[1] * 0.45] : null;
    if (hero || opt.rear) { /* de espaldas no hay cara; el personaje de temporada trae la suya */ }
    else {
      if (opt.expression === 'shocked') {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(3.4, eyeY, 3.2, 4, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(9.8, eyeY, 2.5, 3.7, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2b1a12'; ctx.beginPath(); ctx.arc(4, eyeY, 1.4, 0, TAU); ctx.arc(10.2, eyeY, 1.3, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = '#f4f1ee'; ctx.beginPath(); ctx.ellipse(3.4, eyeY, 2.4, 1.7, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(9.5, eyeY, 2, 1.6, 0, 0, TAU); ctx.fill();
        if (opt.blink) { ctx.fillStyle = shade(ch.skin, 0.93); ctx.beginPath(); ctx.ellipse(3.4, eyeY, 2.6, 1.9, 0, 0, TAU); ctx.ellipse(9.5, eyeY, 2.2, 1.8, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = shade(ch.skin, 0.55); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(1.2, eyeY + 0.4); ctx.quadraticCurveTo(3.4, eyeY + 1.4, 5.6, eyeY + 0.4); ctx.moveTo(7.7, eyeY + 0.4); ctx.quadraticCurveTo(9.5, eyeY + 1.3, 11.3, eyeY + 0.4); ctx.stroke(); }
        else {
        if (gz) { ctx.save(); ctx.translate(gz[0], gz[1]); }
        ctx.fillStyle = '#4a2f1d'; ctx.beginPath(); ctx.arc(4.2, eyeY, 1.25, 0, TAU); ctx.arc(10.1, eyeY, 1.15, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0b0b0b'; ctx.beginPath(); ctx.arc(4.3, eyeY, 0.65, 0, TAU); ctx.arc(10.2, eyeY, 0.6, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(4.7, eyeY - 0.9, 0.6, 0.6); ctx.fillRect(10.5, eyeY - 0.9, 0.5, 0.6);
        if (gz) ctx.restore(); }
        ctx.strokeStyle = shade(ch.skin, 0.55); ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(1, eyeY - 1.8); ctx.quadraticCurveTo(3.4, eyeY - 3, 5.8, eyeY - 1.8); ctx.moveTo(7.6, eyeY - 1.7); ctx.quadraticCurveTo(9.6, eyeY - 2.8, 11.5, eyeY - 1.8); ctx.stroke();
      }
      // Nariz: el mismo trazo fino de siempre, apoyado en el perfil de la cara.
      ctx.fillStyle = ch.skin; ctx.beginPath(); ctx.moveTo(11, -81.8); ctx.quadraticCurveTo(13.2, -80.2, 11.7, -79); ctx.lineTo(9.6, -79.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(ch.skin, 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(11.3, -81.7); ctx.quadraticCurveTo(13, -80.2, 11.7, -79.2); ctx.stroke();
      if (!opt.expression && customization.face !== 'beard') { ctx.strokeStyle = shade(ch.skin, 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(4.6, -76.2); ctx.quadraticCurveTo(7.4, -75.2, 9.8, -76.4); ctx.stroke(); }
    }
    if (hero || opt.rear) { /* ídem */ }
    else if (Gear && Gear.face(ctx, customization.face, ch.hair, t)) { /* cara de la tienda */ }
    else if (customization.face === 'shades') {
      ctx.strokeStyle = '#172234'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(1, -83.8); ctx.lineTo(-7, -83.6); ctx.stroke();
      ctx.fillStyle = '#172234'; rr(ctx, -0.2, -85.6, 13.6, 5.8, 2.4); ctx.fill();
      ctx.strokeStyle = '#baf7ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(1.8, -84); ctx.lineTo(5.4, -84); ctx.moveTo(8.8, -84); ctx.lineTo(10.4, -84); ctx.stroke();
    } else if (customization.face === 'paint') {
      ctx.strokeStyle = accent; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3.6, -80); ctx.lineTo(3.6, -79.2); ctx.moveTo(-3, -77.4); ctx.lineTo(2.8, -76.8); ctx.stroke();
    } else if (customization.face === 'freckles') {
      ctx.fillStyle = 'rgba(150,80,40,.7)'; for (const [a, b] of [[-0.6, -79.2], [1.6, -78], [3.6, -79.2], [0.4, -76.8], [5.6, -78.4], [9.2, -79.6]]) { ctx.beginPath(); ctx.arc(a, b, 0.62, 0, TAU); ctx.fill(); }
    } else if (customization.face === 'eyeblack') {
      ctx.strokeStyle = 'rgba(10,10,14,.88)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(1.2, -79.2); ctx.lineTo(5.4, -79); ctx.moveTo(8.4, -79.6); ctx.lineTo(10, -79.7); ctx.stroke();
    } else if (customization.face === 'scar') {
      ctx.strokeStyle = '#c4584a'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3.6, -81); ctx.lineTo(2, -76.6); ctx.stroke();
      ctx.lineWidth = 0.8; for (let i = 0; i < 3; i++) { const a = -2.4 + i * 1.7, b = -80.1 + i * 1.34; ctx.beginPath(); ctx.moveTo(a + 0.9, b - 1.2); ctx.lineTo(a - 0.9, b + 1.2); ctx.stroke(); }
    } else if (customization.face === 'beard') {
      // Barba completa: patilla, mandíbula, barbilla y bigote, pegada al contorno de la cara.
      ctx.fillStyle = ch.hair; ctx.beginPath(); ctx.moveTo(-6, -85.4); ctx.lineTo(-3.8, -85.4); ctx.quadraticCurveTo(-3.4, -79.6, 0.6, -78.2); ctx.quadraticCurveTo(3.4, -77.2, 5.4, -78); ctx.quadraticCurveTo(8, -78.8, 11, -77.4);
      ctx.quadraticCurveTo(11.6, -72.4, 6.4, -70.2); ctx.quadraticCurveTo(1.6, -69, -2.6, -72.6); ctx.quadraticCurveTo(-6.6, -76.4, -6, -85.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(ch.skin, 0.72); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(5, -75.4); ctx.quadraticCurveTo(7.2, -74.6, 9.2, -75.5); ctx.stroke();
    }
    if (opt.expression === 'shocked') {
      ctx.fillStyle = '#501527'; ctx.beginPath(); ctx.ellipse(7, -76, 3.8, 5.3, 0, 0, TAU); ctx.fill();
    } else if (opt.yawn > 0.2 && !opt.rear) {
      ctx.fillStyle = '#501527'; ctx.beginPath(); ctx.ellipse(7, -75, 3.5, 4.6 * opt.yawn, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8707a'; ctx.beginPath(); ctx.ellipse(7, -75 + 2.6 * opt.yawn, 2.1, 1.4 * opt.yawn, 0, 0, TAU); ctx.fill();
    } else if (opt.expression === 'smug') {
      ctx.strokeStyle = '#552b23'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(5, -77); ctx.quadraticCurveTo(10, -73, 15, -78); ctx.stroke();
    }
    if (hero) { (opt.rear ? hero.nape : hero.head)(ctx, chBase.form, t); }
    if (boss) boss.head(ctx, info.boss, t, p); else if (customization.hat && window.Cosmetics) window.Cosmetics.hat(ctx, customization.hat, t);
    if (pose && window.Detail && Detail.tired && !boss && !hero && !opt.rear) Detail.sweat(ctx, t, info.char || 0);

    ctx.restore();
    // La pelota solo la toca la mano: guardamos dónde está la mano (en coordenadas de mundo) para dibujarla ahí.
    if (opt.out && p.b && !(p.ss && p.ss.k === 'soccer')) opt.out[p.idx === undefined ? 'h' : p.idx] = bounce ? { x: p.x + (p.f < 0 ? -1 : 1) * bounce.x * body, y: p.y + bounce.y * body } : { x: p.x + (p.f < 0 ? -1 : 1) * (nh[0] + 3) * body, y: p.y + nh[1] * body - 7 };
    if (!opt.armsBack || opt.rear) nearArm();
    if (Number.isFinite(opt.floorSalute) && opt.floorSalute > 0.12) {
      ctx.strokeStyle = ch.skin; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
      for (let finger = 0; finger < 4; finger++) {
        const fx = nh[0] - 3.8 + finger * 2.5;
        const reach = 10 + Math.sin(opt.floorSalute * 11 + finger * 0.7) * 1.5;
        ctx.beginPath(); ctx.moveTo(fx, nh[1] + 4); ctx.quadraticCurveTo(fx - 0.5, nh[1] + 8, fx + (finger - 1.5) * 0.7, nh[1] + reach); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(nh[0] - 4, nh[1] + 1); ctx.quadraticCurveTo(nh[0] - 10, nh[1] + 5, nh[0] - 9, nh[1] + 10); ctx.stroke();
    }

    if (p.dh) {
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-18 - i * 10, -20 - i * 18); ctx.lineTo(-44 - i * 10, -20 - i * 18); ctx.stroke(); }
    }
    if (p.ss && p.ss.k === 'gonzalo') {
      ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffcf70'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-28 - i * 12, -30 - i * 12); ctx.lineTo(-54 - i * 12, -38 - i * 12); ctx.stroke(); }
      ctx.restore();
    } else if (p.ss && p.ss.k === 'serrano') {
      ctx.save(); ctx.strokeStyle = 'rgba(198,156,255,.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -57, 34, Math.PI * 1.08, Math.PI * 1.82); ctx.stroke();
      ctx.restore();
    } else if (p.ss && p.ss.k === 'mikel') {
      // Los brazos extendidos ya se dibujan desde sus hombros y articulaciones reales.
    } else if (p.ss && p.ss.k === 'herrer') {
      ctx.save(); ctx.globalAlpha = 0.42; ctx.strokeStyle = '#ff83aa'; ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(0, -60, 34 + i * 12, p.ss.t * 5 + i, p.ss.t * 5 + i + 1.15); ctx.stroke();
      }
      ctx.restore();
    } else if (p.ss && p.ss.k === 'alex') {
      ctx.save(); ctx.globalAlpha = p.ss.ph === 'spin' ? 0.68 : 0.38; ctx.strokeStyle = '#9aaeff'; ctx.lineWidth = 5;
      const spin = p.ss.ph === 'spin' ? p.ss.t * 18 : p.ss.t * 5;
      ctx.beginPath(); ctx.ellipse(0, -60, 38 + Math.sin(spin) * 9, 58, spin, 0, TAU); ctx.stroke();
      ctx.restore();
    } else if (p.ss && p.ss.k === 'stick') {
      const sway = Math.sin(t * 7 + p.ss.t * 4) * 4;
      ctx.save(); ctx.shadowColor = '#8bff91'; ctx.shadowBlur = 18;
      ctx.strokeStyle = '#70451f'; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(sway, -68, -2, -111); ctx.stroke();
      ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-1, -68); ctx.lineTo(-26 + sway, -93); ctx.lineTo(-34 + sway, -110);
      ctx.moveTo(0, -77); ctx.lineTo(25 + sway, -98); ctx.lineTo(34 + sway, -111);
      ctx.moveTo(-1, -38); ctx.lineTo(-15, -12); ctx.moveTo(0, -38); ctx.lineTo(16, -12); ctx.stroke();
      ctx.fillStyle = '#51c96d';
      for (let i = 0; i < 7; i++) {
        const x = -31 + (i % 3) * 29 + sway, y = -111 + Math.floor(i / 3) * 10;
        ctx.beginPath(); ctx.ellipse(x, y, 10, 5, (i % 2 ? 0.6 : -0.6), 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#b7ff8b'; ctx.beginPath(); ctx.arc(sway, -113, 6, 0, TAU); ctx.fill();
      ctx.restore();
    } else if (p.ss && p.ss.k === 'catapult-bomb') {
      const launch = p.ss.ph === 'launch';
      const armAngle = launch ? -0.9 + Math.min(1, p.ss.t / 0.14) * 0.75 : -0.2;
      ctx.save(); ctx.shadowColor = '#ff9b48'; ctx.shadowBlur = 20;
      ctx.strokeStyle = '#70431f'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-22, -9); ctx.lineTo(0, -56); ctx.lineTo(22, -9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(27, -8); ctx.stroke();
      const timber = ctx.createLinearGradient(-18, 0, 18, 0);
      timber.addColorStop(0, '#81451f'); timber.addColorStop(0.5, '#d58a3d'); timber.addColorStop(1, '#77401d');
      ctx.fillStyle = timber; ctx.strokeStyle = '#ffe0a2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-14, -99); ctx.lineTo(14, -99); ctx.lineTo(18, -38); ctx.lineTo(11, -28);
      ctx.lineTo(-12, -28); ctx.lineTo(-18, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#412b24'; ctx.beginPath(); ctx.arc(0, -88, 12, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffce75'; ctx.beginPath(); ctx.arc(0, -56, 9, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(0, -56); ctx.rotate(armAngle);
      ctx.strokeStyle = '#ad6930'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(48, 0); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(52, 1, 13, 8, 0, 0, TAU); ctx.fillStyle = '#ffe5ae'; ctx.fill();
      ctx.restore(); ctx.restore();
    } else if (p.ss && p.ss.k === 'bird' && (p.ss.ph === 'inhale' || p.ss.ph === 'exhale')) {
      const inhale = p.ss.ph === 'inhale';
      const flow = Math.min(1, p.ss.t / 0.62);
      const breathX = 20 + (inhale ? -flow * 30 : flow * 35);
      const breathY = -93 - Math.sin(flow * Math.PI) * 9;
      ctx.save(); ctx.globalAlpha = 0.75;
      const breath = ctx.createRadialGradient(breathX, breathY, 2, breathX, breathY, 20);
      breath.addColorStop(0, 'rgba(230,255,255,.9)'); breath.addColorStop(1, 'rgba(117,229,255,0)');
      ctx.fillStyle = breath; ctx.beginPath(); ctx.arc(breathX, breathY, 20, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (p.sn) {
      ctx.save(); ctx.fillStyle = '#ffe14d'; ctx.font = '14px Arial'; ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; Icons.draw(ctx, '★', p.x + Math.cos(a) * 16, p.y - 100 + Math.sin(a) * 5, 10, '#ffe34d'); }
      ctx.restore();
    }
    if (!opt.noTag) R.drawTag(ctx, p, info, opt);
  };
  // Nombre, título y flecha encima del jugador.
  R.drawTag = function (ctx, p, info, opt) {
    const customization = Sim.normalizeCustomization(info.customization);
    {
      ctx.save();
      ctx.font = '700 13px Arial'; ctx.textAlign = 'center';
      let ty = Math.max(24, p.y - PH * (info.size || 1) - 36 - (opt.head > 1 ? 30 : 0) - (opt.tagUp || 0));
      if (R.opts.big) { ctx.translate(p.x, ty); ctx.scale(1.4, 1.4); ctx.translate(-p.x, -ty); }
      if (window.Cosmetics && (customization.frame || customization.title || customization.ink || customization.streak > 1)) {
        ty = Math.max(customization.streak > 1 ? 53 : 36, ty); window.Cosmetics.nameTag(ctx, info.name, p.x, ty, customization);
        if (customization.title) ty -= 13; if (customization.streak > 1) ty -= 17;
      } else {
        ctx.fillStyle = 'rgba(0,0,0,.55)'; const tw = ctx.measureText(info.name).width + 12;
        rr(ctx, p.x - tw / 2, ty - 12, tw, 17, 8); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(info.name, p.x, ty + 1);
      }
      if (opt.you) {
        ctx.fillStyle = opt.you === 2 ? '#5dc8ff' : '#ffd34d'; ctx.beginPath(); ctx.moveTo(p.x, ty - 14); ctx.lineTo(p.x - 6, ty - 24); ctx.lineTo(p.x + 6, ty - 24); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  };

  // ---------------------------------------------------------------- balón
  // Si alguien lleva la pelota, se dibuja sobre su mano (nunca sobre codos ni brazos).
  const handOut = {};
  function heldAtHand(b, out) {
    const h = out.h;
    if (!(b.h >= 0) || !h) { out.h = null; return b; }
    out.h = null;
    return Object.assign({}, b, { x: h.x, y: h.y });
  }
  let trailOwner = -1, trailPts = [];
  // Balón y estela exclusivos: mandan los de quien la lleva o la ha lanzado.
  function passBall(ctx, b, t, info) {
    if (b.h >= 0) trailOwner = b.h;
    const look = info && info[trailOwner] && info[trailOwner].customization;
    if (!look || !window.Cosmetics) { trailPts = []; R.drawBall(ctx, b, t); return; }
    if (look.trail && !(b.h >= 0)) { trailPts.push({ x: b.x, y: b.y }); if (trailPts.length > 14) trailPts.shift(); } else trailPts.shift();
    if (trailPts.length > 1) window.Cosmetics.trail(ctx, look.trail, trailPts, 1);
    R.drawBall(ctx, b, t, look.ball);
  }
  let lastHot = -1;
  const poses = {};
  const poseOf = R.poseOf = (i) => poses[i] || (poses[i] = {});
  R.drawShotMeter = drawShotMeter;
  R.drawBall = function (ctx, b, t, skin) {
    const sh = Math.max(0.35, 1 - (FLOOR - b.y) / 420);
    const celebration = R.fx.celebration;
    const moment = celebration && celebration.t < 0.9 ? celebration.moment : null;
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath(); ctx.ellipse(b.x, FLOOR + 8, 11 * sh, 3.5 * sh, 0, 0, TAU); ctx.fill();
    if (b.sp) {
      const palette = b.sk === 'stick'
        ? ['rgba(190,255,158,.95)', 'rgba(50,201,109,0)']
        : b.sk === 'bird'
          ? ['rgba(219,253,255,.95)', 'rgba(68,190,255,0)']
          : b.sk === 'catapult-bomb'
            ? ['rgba(255,229,166,.98)', 'rgba(255,72,22,0)']
            : ['rgba(255,200,60,.9)', 'rgba(255,90,0,0)'];
      const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.sk === 'catapult-bomb' ? 48 : 36);
      g.addColorStop(0, palette[0]); g.addColorStop(1, palette[1]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.sk === 'catapult-bomb' ? 48 : 36, 0, TAU); ctx.fill();
      const tr = R.fx.trail;
      tr.push({ x: b.x, y: b.y, t: 0 });
      if (tr.length > 14) tr.shift();
      tr.forEach((q, i) => {
        ctx.globalAlpha = i / tr.length * 0.65; ctx.fillStyle = palette[0];
        ctx.beginPath(); ctx.arc(q.x, q.y, 5 + i * 0.5, 0, TAU); ctx.fill();
      });
      ctx.globalAlpha = 1;
    } else if (R.fx.trail.length) R.fx.trail = [];
    if (moment === 'butter') {
     R.fx.butterTrail.push({ x: b.x, y: b.y, age: 0 });
     if (R.fx.butterTrail.length > 18) R.fx.butterTrail.shift();
     for (const smear of R.fx.butterTrail) {
       ctx.globalAlpha = (1 - smear.age / 0.6) * 0.55; ctx.fillStyle = '#ffe27a';
       ctx.beginPath(); ctx.ellipse(smear.x, smear.y + 8, 9 + smear.age * 20, 4 + smear.age * 5, -0.2, 0, TAU); ctx.fill();
     }
     ctx.globalAlpha = 1;
    } else if (R.fx.butterTrail.length) R.fx.butterTrail = [];
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.x * 0.07 + (b.y < FLOOR - 30 ? t * 3 : 0));
    if (R.fx.golden && !b.sp) skin = 'gold';
    if (skin && !moment && !b.sp && window.Cosmetics && window.Cosmetics.ball(ctx, skin, 11, t)) { ctx.restore(); return; }
    if (moment === 'bucket') {
     ctx.fillStyle = celebration.accent; ctx.fillRect(-10, -10, 20, 20);
     ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 20);
     ctx.fillStyle = '#ffe34d'; ctx.font = '900 10px Arial'; ctx.textAlign = 'center'; ctx.fillText('+2', 0, 4);
    } else {
     if (moment === 'gold') {
       const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
       glow.addColorStop(0, '#fff5a8'); glow.addColorStop(1, 'rgba(255,211,77,0)');
       ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
     }
     ctx.fillStyle = moment === 'gold' ? '#ffd34d' : '#f58220'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill();
     const bg2 = ctx.createRadialGradient(-4, -4, 1, 0, 0, 12); bg2.addColorStop(0, 'rgba(255,255,255,.45)'); bg2.addColorStop(0.5, 'rgba(255,255,255,0)'); bg2.addColorStop(1, 'rgba(60,20,0,.45)');
     ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill();
     ctx.strokeStyle = moment === 'gold' ? '#fff1a8' : '#6b2f06'; ctx.lineWidth = 1.5;
    }
    if (moment !== 'bucket') {
      // Classic basketball seams: horizontal + vertical lines and two opposing curves.
      ctx.strokeStyle = '#17120f';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-10.5, 0); ctx.lineTo(10.5, 0);
      ctx.moveTo(0, -10.5); ctx.lineTo(0, 10.5);
      // Separate opposing side seams: ')' on the left and '(' on the right.
      ctx.moveTo(-6, -9.2);
      ctx.bezierCurveTo(-2.8, -5.2, -2.8, 5.2, -6, 9.2);
      ctx.moveTo(6, -9.2);
      ctx.bezierCurveTo(2.8, -5.2, 2.8, 5.2, 6, 9.2);
      ctx.stroke();
      ctx.strokeStyle = moment === 'gold' ? '#9a6508' : '#6b2f06';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  };

  // ------------------------------------------------------------------ HUD
  // Marcador para los dos deportes. En vertical usa una versión compacta de 480 px de ancho.
  // Las sombras del texto cuestan: se guarda dibujado y solo se repite cuando cambia algo, o seguido mientras late.
  const board = { c: null, key: '', n: 0 };
  R.drawHUD = function (ctx, s, info, opt) {
    const main = ctx.canvas; if (main.id !== 'cv' || !view.px) return paintHUD(ctx, s, info, opt);
    const beats = (!s.tr && !s.ot && s.t <= 10 && s.t > 0) || s.ot || s.p.some((p) => p.m >= 100), h = Math.min(main.height, Math.ceil(main.width * (view.VW < 760 ? 0.36 : 0.13)));
    const key = [main.width, main.height, view.VW, s.sc, Math.ceil(s.t), s.ot, s.ph, s.tr, opt && opt.gold, s.p.map((p) => Math.round(p.m))].join('|') + info.map((i) => i.name).join(); board.n++;
    if (!board.c) board.c = document.createElement('canvas'); const c = board.c;
    if (board.key !== key || board.info !== info || board.n > (beats ? 1 : 12)) {
      if (c.width !== main.width || c.height !== h) { c.width = main.width; c.height = h; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, h); g.setTransform(ctx.getTransform()); paintHUD(g, s, info, opt); board.key = key; board.info = info; board.n = 0;
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(c, 0, 0); ctx.restore();
  };
  function paintHUD(ctx, s, info, opt) {
    opt = opt || {};
    const second = Math.max(1, info.length / 2), compact = view.VW < 760, HW = compact ? 480 : W, k = compact ? view.VW / 480 : 1, mid = HW / 2;
    const teams = [Sim.resolveTeam(info[0]), Sim.resolveTeam(info[second])];
    const HF = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
    const clean = (p) => String((p && p.name) || '').replace(/\s*\(CPU\)/, '');
    const tense = !s.tr && !s.ot && s.t <= 10 && s.t > 0, gold = !!s.ot;
    ctx.save(); viewIn(ctx); ctx.translate((view.VW - HW * k) / 2, 0); ctx.scale(k, k);
    ctx.textBaseline = 'alphabetic';
    const para = (x, y, w, h, sk) => { ctx.beginPath(); ctx.moveTo(x + sk, y); ctx.lineTo(x + w + sk, y); ctx.lineTo(x + w - sk, y + h); ctx.lineTo(x - sk, y + h); ctx.closePath(); };
    const py = compact ? 66 : 8, pw = compact ? 206 : 250, by = py + 48;
    for (let side = 0; side < 2; side++) {
      // placa de equipo (estilo retransmisión): nombre del jugador y club en diagonal
      const tm = teams[side], nm = info.length > 4 ? 'Equipo de ' + clean(info[side * second]) : info.length === 4 ? clean(info[side * 2]) + ' / ' + clean(info[side * 2 + 1]) : clean(info[side]);
      const x = compact ? (side ? HW - pw - 16 : 16) : (side ? HW - 14 - pw : 62);
      ctx.save(); ctx.shadowColor = 'rgba(0,20,70,.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
      const g = ctx.createLinearGradient(0, py, 0, py + 44); g.addColorStop(0, tm.c1); g.addColorStop(1, shade(tm.c1, 0.62));
      ctx.fillStyle = g; para(x, py, pw, 44, 12); ctx.fill(); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; para(x, py, pw, 14, 12); ctx.fill();
      ctx.fillStyle = tm.c2 || '#fff'; para(side ? x + pw - 18 : x - 8, py, 14, 44, 12); ctx.fill();
      ctx.textAlign = side ? 'right' : 'left'; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 3;
      const tx = side ? x + pw - 24 : x + 22;
      ctx.font = 'italic 800 21px ' + HF; ctx.fillText(nm.toUpperCase(), tx, py + 23, pw - 50);
      ctx.font = '700 12px ' + HF; ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.fillText(opt.sport ? opt.sport : opt.football ? 'FÚTBOL' : String(tm.name).toUpperCase(), tx, py + 38, pw - 50);
      ctx.shadowBlur = 0;
      if (opt.nobar) continue;
      // barra de supertirada bajo la placa
      const mine = info.length > 4 && opt.you >= 0 && (opt.you >= second ? 1 : 0) === side ? opt.you : side * second, m = (s.p[mine] || {}).m || 0, full = m >= 100, bw = compact ? 160 : 180, bx = compact ? (side ? HW - bw - 26 : 26) : (side ? HW - 206 : 74), fw = Math.max(0, (bw - 6) * Math.min(1, m / 100));
      ctx.fillStyle = 'rgba(8,24,60,.62)'; para(bx, by, bw, 12, 5); ctx.fill();
      const mg = ctx.createLinearGradient(0, by + 2, 0, by + 10);
      if (full) { const on = Math.floor((opt.t || 0) * 6) % 2; mg.addColorStop(0, on ? '#fff3a0' : '#ffd34d'); mg.addColorStop(1, on ? '#ffb02e' : '#ff8a1a'); }
      else { mg.addColorStop(0, '#6fd0ff'); mg.addColorStop(1, '#1b86ff'); }
      ctx.fillStyle = mg; para(side ? bx + bw - 3 - fw : bx + 3, by + 2, fw, 8, 4); ctx.fill();
      ctx.font = '800 10px ' + HF; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 2;
      ctx.fillText(full ? 'SUPER LISTA' : 'SUPER', bx + bw / 2, by + 10); ctx.shadowBlur = 0;
    }
    // marcador central con reloj: rojo y latiendo en los últimos 10 s, dorado en la canasta de oro
    const beat = tense ? Math.pow(1 - (s.t % 1 === 0 ? 1 : 1 - s.t % 1), 2) : 0;
    ctx.save(); ctx.translate(mid, 33); ctx.scale(1 + beat * 0.07, 1 + beat * 0.07); ctx.translate(-mid, -33);
    ctx.save(); ctx.shadowColor = tense ? 'rgba(255,30,60,.95)' : gold ? 'rgba(255,200,40,.95)' : 'rgba(0,30,90,.4)'; ctx.shadowBlur = tense ? 14 + beat * 26 : gold ? 26 : 16; ctx.shadowOffsetY = tense || gold ? 0 : 4;
    const cg = ctx.createLinearGradient(0, 4, 0, 62); cg.addColorStop(0, gold ? '#fff6cf' : '#ffffff'); cg.addColorStop(1, gold ? '#ffcf4a' : tense ? '#ffd0d6' : '#cfe3fb');
    ctx.fillStyle = cg; para(mid - 112, 4, 224, 58, 14); ctx.fill(); ctx.restore();
    for (let side = 0; side < 2; side++) {
      const x = side ? mid + 30 : mid - 104, col = teams[side].c1, g = ctx.createLinearGradient(0, 8, 0, 58); g.addColorStop(0, col); g.addColorStop(1, shade(col, 0.66));
      ctx.fillStyle = g; para(x, 8, 74, 50, 11); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; para(x, 8, 74, 16, 11); ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'italic 800 40px ' + HF; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 4;
      ctx.fillText(String(s.sc[side]), side ? mid + 67 : mid - 67, 50); ctx.shadowBlur = 0;
    }
    const sec = Math.max(0, Math.ceil(s.t)), label = s.tr ? '∞' : gold ? 'ORO' : Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    ctx.textAlign = 'center'; ctx.fillStyle = tense ? '#e0243d' : gold ? '#8a5200' : '#0a2a5c'; ctx.font = 'italic 800 ' + (tense ? 33 : 30) + 'px ' + HF; ctx.fillText(label, mid, 46);
    ctx.restore();
    if (gold && s.ph !== 'over') {
      const y = compact ? 132 : 74; ctx.fillStyle = 'rgba(60,34,0,.88)'; rr(ctx, mid - 138, y, 276, 24, 12); ctx.fill(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffe48a'; ctx.font = 'italic 800 16px ' + HF; ctx.fillText(opt.gold ? opt.gold : opt.football ? 'GOL DE ORO · EL QUE MARQUE GANA' : 'CANASTA DE ORO · EL QUE META GANA', mid, y + 17);
    }
    ctx.restore();
  }
  // Viñeta roja que late en los últimos 10 segundos (dorada en la canasta de oro).
  R.setHype = (s) => { if (window.Detail) Detail.tire(s, s.p ? s.p.length : 2); R.fx.hypeMin = s.ph === 'over' || (Number.isFinite(s.tm) && s.tm <= 10) ? 1 : 0; };
  R.drawTension = function (ctx, s) {
    const tense = !s.tr && !s.ot && s.t <= 10 && s.t > 0; if ((!tense && !s.ot) || s.ph === 'over' || s.ph === 'countdown') return;
    const pulse = tense ? 0.3 + 0.45 * Math.pow(s.t % 1, 2) * (s.t <= 5 ? 1.25 : 1) : 0.3;
    ctx.save(); viewIn(ctx);
    const r = Math.hypot(view.VW, view.VH) / 2, g = ctx.createRadialGradient(view.VW / 2, view.VH / 2, r * 0.55, view.VW / 2, view.VH / 2, r), c = tense ? '225,20,50' : '255,190,30';
    g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(1, 'rgba(' + c + ',' + pulse + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.VW, view.VH);
    ctx.restore();
  };

  R.drawFx = function (ctx) {
    ctx.save();
    for (const p of R.fx.particles) {
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.translate(p.x, p.y); ctx.rotate(p.rotation); ctx.fillStyle = p.color;
      if (p.shape === 'bolt') {
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(2, p.size * 0.45); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-p.size, -p.size);
        for (let i = 1; i < 5; i++) ctx.lineTo((i % 2 ? 1 : -1) * p.size * 0.55, -p.size + i * p.size * 0.5);
        ctx.lineTo(p.size, p.size); ctx.stroke();
      } else if (p.shape === 'streak') {
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(2, p.size * 0.55); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-p.vx * 0.055, -p.vy * 0.055); ctx.stroke();
      } else if (p.shape === 'flame') {
        ctx.scale(0.7, 1.4); ctx.beginPath(); ctx.arc(0, 0, p.size * 0.65, 0, TAU); ctx.fill();
      } else if (p.shape === 'star' || p.shape === 'burst') {
        const points = p.shape === 'burst' ? 16 : 10;
        ctx.beginPath();
        for (let i = 0; i < points; i++) {
          const a = -Math.PI / 2 + i * Math.PI / (points / 2);
          const r = i % 2 ? p.size * (p.shape === 'burst' ? 0.72 : 0.42) : p.size;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill();
      } else if (p.shape === 'pixel' || p.shape === 'diamond') {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        rr(ctx, -p.size / 2, -p.size / 2, p.size, p.size * 0.62, 2); ctx.fill();
      }
      ctx.restore();
    }
    for (const h of R.fx.hoopFx) R.drawHoopFx(ctx, h);
    const c = R.fx.celebration;
    if (c) {
      drawScreenEffect(ctx, c);
      drawMomentEffect(ctx, c);
      const intro = Math.min(1, c.t / 0.14), fade = Math.max(0, Math.min(1, (1.55 - c.t) / 0.25));
      ctx.save(); ctx.globalAlpha = Math.max(0, fade);
      for (let i = 0; i < c.rings; i++) {
        const progress = (c.t / 0.85 + i / c.rings) % 1, radius = 20 + progress * 175;
        ctx.globalAlpha = Math.max(0, 1 - progress) * fade;
        ctx.strokeStyle = c.colors[i]; ctx.lineWidth = i ? 3 : 6;
        ctx.beginPath(); ctx.arc(c.x, c.y, radius, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = Math.max(0, fade);
      if (c.animation === 'lightning') {
        ctx.save(); ctx.strokeStyle = '#e8fdff'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.shadowColor = '#5dd6ff'; ctx.shadowBlur = 20;
        ctx.beginPath(); ctx.moveTo(c.x, c.y);
        for (let i = 1; i <= 7; i++) {
          const x = c.x + (W / 2 - c.x) * i / 7 + Math.sin(c.t * 25 + i * 2.4) * 22;
          const y = c.y + (150 - c.y) * i / 7;
          ctx.lineTo(x, y);
        }
        ctx.stroke(); ctx.restore();
      } else if (c.animation === 'comic') {
        ctx.save(); ctx.translate(W / 2, 174); ctx.fillStyle = 'rgba(255, 227, 77, .72)';
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 12, r = i % 2 ? 145 : 208;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.translate(view.fx, 174); ctx.scale(0.82 + intro * 0.18, 0.82 + intro * 0.18);
      ctx.shadowColor = c.accent; ctx.shadowBlur = 22;
      const gradient = ctx.createLinearGradient(-210, 0, 210, 0);
      gradient.addColorStop(0, c.colors[1]); gradient.addColorStop(0.5, c.colors[0]); gradient.addColorStop(1, c.accent);
      rr(ctx, -210, -44, 420, 88, 20); ctx.fillStyle = 'rgba(12, 15, 42, .94)'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = gradient; ctx.stroke();
      ctx.shadowBlur = 0; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const titleSize = c.title.length > 25 ? 22 : c.title.length > 17 ? 27 : 35;
      ctx.font = '900 ' + titleSize + 'px "Arial Black", Arial'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(c.title, 0, -8);
      ctx.fillStyle = gradient; ctx.fillText(c.title, 0, -8);
      ctx.font = '900 15px Arial'; ctx.fillStyle = '#fff'; ctx.fillText(c.points, 0, 23);
      ctx.restore();
    }
    if (R.fx.block) {
      drawScreenEffect(ctx, Object.assign({ duration: 0.75 }, R.fx.block));
      drawBlockEffect(ctx, R.fx.block);
    }
    ctx.textAlign = 'center';
    for (const t of R.fx.texts) {
      const a = Math.max(0, 1 - t.t / 1.3), y = t.y - t.t * 40;
      ctx.globalAlpha = a; ctx.font = '900 ' + t.size + 'px "Arial Black", Arial';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(t.txt, t.x, y);
      ctx.fillStyle = t.col; ctx.fillText(t.txt, t.x, y);
    }
    ctx.restore();
    if (R.fx.flash > 0 && R.opts.flash) { ctx.save(); ctx.globalAlpha = R.fx.flash * 0.35; ctx.fillStyle = R.fx.flashCol; fillAll(ctx); ctx.restore(); }
  };

  R.bigText = function (ctx, txt, sub, col) {
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = '900 84px "Arial Black", Arial'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.strokeText(txt, W / 2, 250); ctx.fillStyle = col || '#ffd34d'; ctx.fillText(txt, W / 2, 250);
    if (sub) { ctx.font = '700 22px Arial'; ctx.lineWidth = 4; ctx.strokeText(sub, W / 2, 290); ctx.fillStyle = '#fff'; ctx.fillText(sub, W / 2, 290); }
    ctx.restore();
  };

  // ------------------------------------------------- presentación por la puerta
  // Entran juntos por la puerta y la cámara sube por cada uno, de las zapatillas a la cabeza.
  R.getIntroState = function (s, playerCount, tail) {
    const count = Math.max(1, playerCount | 0), total = Sim.introSeconds(count);
    const elapsed = Math.max(0, Math.min(total - 0.001, total - (s.pt - (tail || 0))));
    const entering = elapsed < Sim.INTRO_ENTRY_SECONDS, shots = Math.max(0, elapsed - Sim.INTRO_ENTRY_SECONDS);
    const playerIndex = Math.min(count - 1, Math.floor(shots / Sim.INTRO_PLAYER_SECONDS));
    return { entering, elapsed, playerIndex, total, entryProgress: Math.min(1, elapsed / Sim.INTRO_ENTRY_SECONDS), pan: entering ? 0 : (shots - playerIndex * Sim.INTRO_PLAYER_SECONDS) / Sim.INTRO_PLAYER_SECONDS };
  };
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const introPoses = {}, still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  R.drawIntro = function (ctx, v, tail) {
    const s = v.s, info = v.info, t = v.t, st = R.getIntroState(s, info.length, tail), port = view.portrait;
    const sideOf = (i) => (info[i].side == null ? (info.length === 4 ? i >> 1 : i) : info[i].side);
    const spread = port ? 95 : 175, spots = info.map((_, i) => (info.length === 4 ? W / 2 + (sideOf(i) ? 1 : -1) * (spread * (port ? 0.55 : 0.7) + (i % 2) * spread * 0.8) : W / 2 + (sideOf(i) ? spread : -spread)));
    const open = smooth(st.elapsed / 0.55), who = st.playerIndex, base = port ? view.VW / 430 : 1.12;
    let cx = W / 2, cy = 330, z = base;
    if (!st.entering) {
      // un golpe de cámara a las zapatillas, subida suave y un respiro en la cara
      const u = smooth((st.pan - 0.12) / 0.62); z = base * (port ? 2.3 : 2.9) * (1 + 0.06 * st.pan); cx = spots[who] + (sideOf(who) ? -8 : 8); cy = FLOOR - 4 - u * 74;
      const snap = smooth(st.pan / 0.1); if (snap < 1) { const from = who === 0 ? { x: W / 2, y: 330, z: base } : { x: spots[who - 1], y: FLOOR - 78, z }; cx = from.x + (cx - from.x) * snap; cy = from.y + (cy - from.y) * snap; z = from.z + (z - from.z) * snap; }
    }
    ctx.save(); viewIn(ctx); ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, view.VW, view.VH);
    ctx.translate(view.VW / 2, view.VH * (port ? 0.45 : 0.5)); ctx.scale(z, z); ctx.translate(-cx, -cy);
    // túnel de vestuarios: pared, puerta y pasillo iluminado
    const wall = ctx.createLinearGradient(0, -200, 0, FLOOR); wall.addColorStop(0, '#0c1030'); wall.addColorStop(1, '#28305f');
    ctx.fillStyle = wall; ctx.fillRect(-900, -900, W + 1800, FLOOR + 900);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 60; y < FLOOR - 40; y += 34) for (let i = -8; i < 24; i++) ctx.fillRect(i * 74 + (y / 34 % 2) * 37, y, 70, 1.5);
    const c0 = Sim.resolveTeam(info[0]).c1, c1 = Sim.resolveTeam(info[info.length === 4 ? 2 : 1]).c1;
    ctx.fillStyle = c0; ctx.fillRect(-900, 300, W / 2 + 900 - 112, 12); ctx.fillStyle = c1; ctx.fillRect(W / 2 + 112, 300, W / 2 + 900, 12);
    const fl = ctx.createLinearGradient(0, FLOOR - 46, 0, H + 60); fl.addColorStop(0, '#4b5480'); fl.addColorStop(0.2, '#262d52'); fl.addColorStop(1, '#0e1228');
    ctx.fillStyle = fl; ctx.fillRect(-900, FLOOR - 46, W + 1800, 900);
    const dx0 = W / 2 - 96, dw = 192, dy = 168, dh = FLOOR - 46 - dy;
    ctx.fillStyle = '#0a0d22'; ctx.fillRect(dx0 - 16, dy - 16, dw + 32, dh + 16);
    const lg = ctx.createRadialGradient(W / 2, dy + dh * 0.6, 8, W / 2, dy + dh * 0.6, 170); lg.addColorStop(0, '#fffbe6'); lg.addColorStop(0.5, '#ffd98a'); lg.addColorStop(1, '#e07a2a');
    ctx.save(); ctx.beginPath(); ctx.rect(dx0, dy, dw, dh); ctx.clip(); ctx.fillStyle = lg; ctx.fillRect(dx0, dy, dw, dh);
    for (const d of [-1, 1]) { // hojas de la puerta
      const x = d < 0 ? dx0 - open * (dw / 2 + 2) : W / 2 + open * (dw / 2 + 2), g = ctx.createLinearGradient(x, 0, x + dw / 2, 0); g.addColorStop(0, '#6d779f'); g.addColorStop(0.5, '#aab4d8'); g.addColorStop(1, '#5a648c');
      ctx.fillStyle = g; ctx.fillRect(x, dy, dw / 2, dh); ctx.strokeStyle = '#2c3355'; ctx.lineWidth = 3; ctx.strokeRect(x + 8, dy + 12, dw / 2 - 16, dh * 0.4); ctx.strokeRect(x + 8, dy + dh * 0.5, dw / 2 - 16, dh * 0.42);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 5; ctx.strokeRect(dx0 - 5, dy - 5, dw + 10, dh + 8);
    ctx.fillStyle = '#10163c'; rr(ctx, W / 2 - 92, dy - 58, 184, 34, 6); ctx.fill(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd34d'; ctx.font = 'italic 900 21px "Barlow Condensed",Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('HOOPSTARS ARENA', W / 2, dy - 40); ctx.textBaseline = 'alphabetic';
    // luz que sale de la puerta
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const beam = ctx.createLinearGradient(0, FLOOR - 46, 0, H + 40); beam.addColorStop(0, 'rgba(255,214,130,' + 0.55 * open + ')'); beam.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(dx0, FLOOR - 46); ctx.lineTo(dx0 + dw, FLOOR - 46); ctx.lineTo(dx0 + dw + 190 * open, H + 40); ctx.lineTo(dx0 - 190 * open, H + 40); ctx.fill(); ctx.restore();
    // focos con los colores de cada uno, que barren la sala y se paran en quien se presenta
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const own = i % 2 ? c1 : c0, from = W / 2 + (i - 1.5) * 260, hit = st.entering ? W / 2 + Math.sin(st.elapsed * 3.2 + i * 1.7) * 330 * (1 - 0.6 * open) : spots[who] + (i - 1.5) * 26 + Math.sin(t * 1.6 + i) * 10, on = Math.max(0, Math.min(1, (st.elapsed - 0.12 - i * 0.09) * 9));
      const b = ctx.createLinearGradient(from, -60, hit, FLOOR + 20); b.addColorStop(0, own); b.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = 0.4 * on; ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(from - 9, -60); ctx.lineTo(from + 9, -60); ctx.lineTo(hit + 62, FLOOR + 26); ctx.lineTo(hit - 62, FLOOR + 26); ctx.fill();
      ctx.globalAlpha = 0.24 * on; ctx.fillStyle = own; ctx.beginPath(); ctx.ellipse(hit, FLOOR + 16, 74, 13, 0, 0, 7); ctx.fill();
    }
    ctx.restore();
    // El nombre en grande detrás de cada jugador, y los destellos de las cámaras
    if (!st.entering) {
      const big = String(info[who].name).replace(/\s*\(CPU\)/, '').toUpperCase(), a = smooth(st.pan / 0.25), tm = Sim.resolveTeam(info[who]); ctx.save(); ctx.font = 'italic 900 74px "Barlow Condensed",Arial'; ctx.textAlign = 'center'; const fit = Math.min(1, 300 / ctx.measureText(big).width), slide = (sideOf(who) ? -1 : 1) * (st.pan - 0.5) * 34;
      ctx.translate(spots[who] + slide, FLOOR - 62); ctx.scale(fit, 1); ctx.globalAlpha = 0.95 * a; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = tm.c1; ctx.strokeText(big, 0, 0); ctx.fillStyle = '#fff'; ctx.fillText(big, 0, 0); ctx.restore();
      if (!still) for (let i = 0; i < 5; i++) { const q = (t * 1.9 + i * 0.37) % 1, z = Math.floor(t * 1.9 + i * 0.37) * 7 + i * 13; if (q > 0.28) continue; const x = spots[who] + ((z * 53) % 260) - 130, y = FLOOR - 40 - ((z * 37) % 110), r = 9 * (1 - q / 0.28); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.2, y - r * 0.2); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.2, y + r * 0.2); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.2, y + r * 0.2); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.2, y - r * 0.2); ctx.fill(); }
    }
    // jugadores: salen del fondo de la puerta hacia su sitio
    const walk = st.entering ? (st.elapsed - 0.3) / (Sim.INTRO_ENTRY_SECONDS - 0.3) : 1;
    const order = info.map((_, i) => i).sort((a, b) => (b % 2) - (a % 2));
    for (const i of order) {
      const u = smooth(Math.max(0, walk - (i % 2 && info.length === 4 ? 0.12 : 0)) * 1.05); if (st.entering && walk <= 0) continue;
      const side = sideOf(i), sc = 0.62 + 0.38 * u, x = W / 2 + (side ? 26 : -26) * (1 - u) + (spots[i] - W / 2) * u, y = FLOOR - 40 + 40 * u, moving = st.entering && u < 0.97;
      const show = !st.entering && i === who && st.pan > 0.68;
      const p = { x: 0, y: FLOOR, vx: moving ? (side ? 170 : -170) : 0, vy: 0, f: moving ? (side ? 1 : -1) : (side ? -1 : 1), b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0 };
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(0, -FLOOR);
      R.drawPlayer(ctx, p, info[i], t, { noTag: true, pose: introPoses[i] || (introPoses[i] = {}), mood: show ? 'flex' : '', head: v.head });
      ctx.restore();
    }
    // humo a ras de suelo
    ctx.save(); for (let i = 0; i < 9; i++) { const a = 0.16 * Math.min(1, st.elapsed * 1.6), x = W / 2 + (i - 4) * 78 + Math.sin(t * 0.7 + i) * 26, g = ctx.createRadialGradient(x, FLOOR + 6, 2, x, FLOOR + 6, 70); g.addColorStop(0, 'rgba(220,228,255,' + a + ')'); g.addColorStop(1, 'rgba(220,228,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - 70, FLOOR - 64, 140, 140); } ctx.restore();
    ctx.restore();
    // La sala empieza a oscuras y se encienden las luces de golpe
    if (st.elapsed < 0.5) { ctx.save(); viewIn(ctx); ctx.fillStyle = 'rgba(3,4,12,' + (0.86 * (1 - smooth(st.elapsed / 0.5))) + ')'; ctx.fillRect(0, 0, view.VW, view.VH); ctx.restore(); }
    // rótulos, siempre legibles en móvil
    const k = port ? view.VW / 480 : Math.max(1, view.VH / 560), HF = 'italic 900 ';
    ctx.save(); viewIn(ctx); ctx.textBaseline = 'alphabetic';
    if (!st.entering) {
      const p = info[who], tm = Sim.resolveTeam(p), side = sideOf(who), a = smooth(st.pan / 0.22), w = 300 * k, y = view.VH - (port ? 250 : 128) * k, dir = side ? 1 : -1;
      const x = side ? view.VW - w - 18 * k + (1 - a) * w * 1.2 : 18 * k - (1 - a) * w * 1.2;
      ctx.fillStyle = tm.c1; ctx.beginPath(); ctx.moveTo(x + 16 * k, y); ctx.lineTo(x + w + 6 * k, y); ctx.lineTo(x + w - 14 * k, y + 78 * k); ctx.lineTo(x - 6 * k, y + 78 * k); ctx.fill();
      ctx.fillStyle = 'rgba(6,9,30,.5)'; ctx.beginPath(); ctx.moveTo(x + 4 * k, y + 50 * k); ctx.lineTo(x + w - 7 * k, y + 50 * k); ctx.lineTo(x + w - 14 * k, y + 78 * k); ctx.lineTo(x - 6 * k, y + 78 * k); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = side ? 'right' : 'left'; const tx = side ? x + w - 22 * k : x + 24 * k; void dir;
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 4;
      ctx.font = HF + 38 * k + 'px "Barlow Condensed",Arial'; ctx.fillText(String(p.name).replace(/\s*\(CPU\)/, '').toUpperCase(), tx, y + 38 * k, w - 46 * k);
      ctx.font = '700 ' + 16 * k + 'px "Barlow Condensed",Arial'; const hot = p.customization && p.customization.streak > 1 ? p.customization.streak + ' victorias seguidas' : ''; ctx.fillText((p.tagline || hot || String(tm.name)).toUpperCase(), tx, y + 69 * k, w - 46 * k); ctx.shadowBlur = 0;
    }
    const tags = [], duel = v.h2h && info.length === 2, first = duel && v.h2h.a + v.h2h.b === 0; if (first) tags.push('PRIMER DUELO');
    let ty = (port ? 90 : 26) * k;
    // Las victorias de cada uno contra el otro, en grande, con sus colores
    if (duel && !first) {
      const w = Math.min(view.VW - 24 * k, 430 * k), h = 62 * k, x = (view.VW - w) / 2, mid = view.VW / 2; ctx.save(); rr(ctx, x, ty, w, h, 14 * k); ctx.fillStyle = 'rgba(6,9,30,.9)'; ctx.fill(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
      ctx.fillStyle = c0; ctx.fillRect(x, ty, 9 * k, h); ctx.fillStyle = c1; ctx.fillRect(x + w - 9 * k, ty, 9 * k, h);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffe48a'; ctx.font = '700 ' + 13 * k + 'px "Barlow Condensed",Arial'; ctx.fillText('VICTORIAS ENTRE VOSOTROS', mid, ty + 16 * k);
      ctx.font = HF + 38 * k + 'px "Barlow Condensed",Arial'; ctx.fillStyle = '#fff'; ctx.fillText('–', mid, ty + 50 * k); ctx.textAlign = 'right'; ctx.fillStyle = v.h2h.a >= v.h2h.b ? '#ffd34d' : '#fff'; ctx.fillText(String(v.h2h.a), mid - 14 * k, ty + 51 * k); ctx.textAlign = 'left'; ctx.fillStyle = v.h2h.b >= v.h2h.a ? '#ffd34d' : '#fff'; ctx.fillText(String(v.h2h.b), mid + 14 * k, ty + 51 * k);
      ctx.font = HF + 20 * k + 'px "Barlow Condensed",Arial'; ctx.fillStyle = '#fff'; const nm = (i) => String(info[i].name).replace(/\s*\(CPU\)/, '').toUpperCase(), room = w / 2 - 88 * k; ctx.fillText(nm(0), x + 18 * k, ty + 45 * k, room); ctx.textAlign = 'right'; ctx.fillText(nm(1), x + w - 18 * k, ty + 45 * k, room); ctx.restore(); ty += h + 8 * k;
    }
    const mode = Sim.MODES[s.md]; if (mode) tags.push(mode.name.toUpperCase());
    if (v.venue && v.venue !== 'arena') tags.push(Sim.VENUES[v.venue].toUpperCase());
    if (v.place) tags.push(I18n.t(v.place).toUpperCase());
    for (const tag of tags) { ctx.font = HF + 22 * k + 'px "Barlow Condensed",Arial'; const w = ctx.measureText(tag).width + 34 * k; ctx.fillStyle = 'rgba(6,9,30,.82)'; rr(ctx, (view.VW - w) / 2, ty, w, 34 * k, 17 * k); ctx.fill(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ffe48a'; ctx.textAlign = 'center'; ctx.fillText(tag, view.VW / 2, ty + 24 * k); ty += 42 * k; }
    ctx.font = '700 ' + 14 * k + 'px "Barlow Condensed",Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText(v.skipHint || 'Pulsa para saltar', view.VW / 2, view.VH - 14 * k);
    ctx.restore();
  };

  function drawSpecialEnvironment(ctx, special) {
    if (!special) return;
    const palette = {
      stick: ['#9dff75', 'rgba(23,180,99,'],
      bird: ['#b2f6ff', 'rgba(54,184,255,'],
      'catapult-bomb': ['#ffbd70', 'rgba(255,103,34,'],
      guillermo: ['#e1e8ef', 'rgba(170,190,210,'],
      gonzalo: ['#ffcf70', 'rgba(255,174,75,'],
      serrano: ['#d3b5ff', 'rgba(166,112,255,'],
      mikel: ['#79e6c1', 'rgba(63,210,166,'],
      herrer: ['#ff83aa', 'rgba(255,90,145,'],
      alex: ['#9aaeff', 'rgba(105,135,255,'],
      soccer: ['#62e8a4', 'rgba(50,220,140,'],
    };
    const colors = palette[special.k] || palette.stick;
    const phaseFade = special.ph === 'recover' ? Math.max(0, 1 - special.t / 0.9) : 1;
    if (special.k === 'alex' && ['vortex', 'launch', 'flight', 'recover'].includes(special.ph)) {
      const vortexX = special.side === 0 ? 700 : 260;
      const topY = 82;
      const tipY = 452;
      const age = special.t || 0;
      ctx.save();
      ctx.globalAlpha = phaseFade;
      const haze = ctx.createRadialGradient(vortexX, 205, 24, vortexX, 205, 285);
      haze.addColorStop(0, 'rgba(177,196,255,.34)');
      haze.addColorStop(0.58, 'rgba(107,137,255,.2)');
      haze.addColorStop(1, 'rgba(83,111,255,0)');
      ctx.fillStyle = haze; ctx.fillRect(vortexX - 285, 35, 570, 455);

      // Side-on funnel: broad turbulent cloud at the top, tapering to a narrow point below.
      const sway = Math.sin(age * 3.2) * 13;
      const funnel = ctx.createLinearGradient(vortexX - 150, 0, vortexX + 115, 0);
      funnel.addColorStop(0, 'rgba(107,137,255,.08)');
      funnel.addColorStop(0.45, 'rgba(202,220,255,.5)');
      funnel.addColorStop(1, 'rgba(100,130,255,.12)');
      ctx.fillStyle = funnel;
      ctx.beginPath();
      ctx.moveTo(vortexX - 172, topY + 28);
      ctx.bezierCurveTo(vortexX - 126, topY - 8, vortexX + 116, topY - 8, vortexX + 172, topY + 28);
      ctx.bezierCurveTo(vortexX + 145, 178, vortexX + 42 + sway, 280, vortexX + sway, tipY);
      ctx.bezierCurveTo(vortexX - 42 + sway, 280, vortexX - 145, 178, vortexX - 172, topY + 28);
      ctx.closePath(); ctx.fill();

      // Dense, curved wind bands make the funnel read as a tornado from the side.
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 8; i++) {
        const y = topY + 42 + i * 39;
        const progress = (y - topY) / (tipY - topY);
        const half = 150 * Math.pow(1 - progress, 0.82) + 5;
        const drift = Math.sin(age * 3.5 - i * 0.8) * (12 + half * 0.12);
        ctx.strokeStyle = i % 2 ? 'rgba(132,166,255,.78)' : 'rgba(235,244,255,.88)';
        ctx.lineWidth = 5 + (i % 3) * 2;
        ctx.beginPath();
        ctx.moveTo(vortexX - half + drift, y);
        ctx.bezierCurveTo(vortexX - half * 0.45, y - 18, vortexX + half * 0.45, y + 18, vortexX + half - drift, y - 2);
        ctx.stroke();
      }
      ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const side = i % 2 ? 1 : -1;
        const phase = age * 2.8 + i * 1.1;
        ctx.strokeStyle = i % 2 ? 'rgba(111,157,255,.72)' : 'rgba(226,241,255,.78)';
        ctx.beginPath();
        ctx.moveTo(vortexX + side * (130 - i * 9), topY + 30 + i * 7);
        ctx.bezierCurveTo(vortexX + side * 190, 155 + Math.sin(phase) * 18, vortexX + side * 54, 300, vortexX + sway + Math.sin(phase) * 10, tipY - 12);
        ctx.stroke();
      }
      ctx.restore();
    }
    const pulse = 0.12 + Math.sin((special.t || 0) * 9) * 0.025;
    ctx.save();
    ctx.globalAlpha = phaseFade;
    const wash = ctx.createLinearGradient(0, 0, 0, FLOOR);
    wash.addColorStop(0, colors[1] + pulse + ')');
    wash.addColorStop(0.7, colors[1] + (pulse * 0.25) + ')');
    wash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, W, FLOOR);
    const focusX = special.side === 0 ? W - 170 : 170;
    const glow = ctx.createRadialGradient(focusX, 220, 12, focusX, 220, 290);
    glow.addColorStop(0, colors[1] + '0.34)');
    glow.addColorStop(1, colors[1] + '0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, FLOOR);
    ctx.strokeStyle = colors[0]; ctx.globalAlpha = phaseFade * (0.18 + pulse);
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const x = 70 + i * 205 + Math.sin((special.t || 0) * 2 + i) * 18;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (focusX - x) * 0.28, 190); ctx.stroke();
    }
    ctx.restore();
  }
  function drawBoardShards(ctx, boardBreak) {
    if (!boardBreak) return;
    const fade = Math.max(0, 1 - boardBreak.t / 1.7);
    ctx.save();
    ctx.shadowColor = '#87eaff'; ctx.shadowBlur = 18;
    for (const shard of boardBreak.shards) {
      ctx.save(); ctx.globalAlpha = fade * Math.max(0.35, 1 - Math.max(0, shard.y - 170) / 520);
      ctx.translate(shard.x, shard.y); ctx.rotate(shard.rotation);
      ctx.fillStyle = shard.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-shard.size, -shard.size * 0.6); ctx.lineTo(shard.size, -shard.size * 0.2);
      ctx.lineTo(shard.size * 0.25, shard.size); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Medidor vertical de precisión: verde arriba y marcador blanco móvil.
  function drawShotMeter(ctx, p) {
    if (!p || (p.sm < 0 && !p.du)) return;
    const w = 24, h = 120, x = p.x + 28 - w / 2, y = p.y - 90 - h - 12;
    const good = R.opts.cb ? '#3b9dff' : '#42d879', near = R.opts.cb ? '#ffffff' : '#f4c542', green = p.du ? 1 : Math.max(0, Math.min(1, p.sg || 0));
    ctx.save();
    ctx.fillStyle = 'rgba(12,16,27,.88)'; rr(ctx, x - 4, y - 4, w + 8, h + 8, 6); ctx.fill();
    ctx.fillStyle = '#777d87'; rr(ctx, x, y, w, h, 3); ctx.fill();
    if (p.du) {
      // Mate: la barra entera en verde, sin franjas amarillas.
      ctx.fillStyle = good; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    } else if (green > 0) {
      const trackH = h - 4;
      const bandH = trackH * green;
      const greenCenterY = y + 2 + trackH * (1 - 2 / 3);
      const greenY = greenCenterY - bandH / 2;
      // Amarillo arriba y abajo: ambas franjas tienen exactamente la altura del verde.
      ctx.fillStyle = near;
      ctx.fillRect(x + 2, greenY - bandH, w - 4, bandH);
      ctx.fillRect(x + 2, greenY + bandH, w - 4, bandH);
      ctx.fillStyle = good;
      ctx.fillRect(x + 2, greenY, w - 4, bandH);
    }
    if (!p.du && p.sm >= 0) {
      const markerY = y + h - 2 - Math.max(0, Math.min(1, p.sm)) * (h - 4);
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 3, markerY - 1.5, w + 6, 3);
      ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1; ctx.strokeRect(x - 3, markerY - 1.5, w + 6, 3);
    }
    ctx.restore();
  }

  // dibuja toda la escena desde un "view" = {s, info, you, t, ball}

  // ================================================================ CÁMARA Y CINEMÁTICAS
  const cam = { cx: W / 2, cy: H / 2, z: 1, bars: 0 };
  R.cam = cam;
  function cineTarget(s, v) {
    if (v && v.focus) return v.focus; // los vídeos del anuncio llevan su propia cámara
    const P = s.p, near = window.Detail && Detail.live && !(v && (v.replay || v.demo)), home = near ? { cx: s.b.x * 0.55 + (s.b.x > W / 2 ? W - 90 : 90) * 0.45, cy: 300, z: view.portrait ? 1.08 : 1.22 } : { cx: view.fx, cy: H / 2, z: 1 }; // el último tiro se ve de cerca
    if (v && v.replay) { const who = P[v.replay.p] || P[0]; return { cx: s.b.x * 0.5 + who.x * 0.5 + view.right * 0.4, cy: Math.min(s.b.y, who.y - 70) * 0.6 + 300 * 0.4, z: view.portrait ? 1.15 : 1.55 }; }
    if (v && v.demo) return { cx: s.b.x * 0.5 + W * 0.25 - view.pad * 0.62, cy: 300, z: 1.18 };
    if (s.cn) {
      const c = s.cn, a = P[c.a], b = P[c.b];
      if (!a || !b) return home;
      if (c.k === 'victory') {
        const near = Math.abs(a.x - b.x) < 300;
        return { cx: near ? a.x * 0.65 + b.x * 0.35 : a.x, cy: a.y - 70, z: near ? 1.9 : 2.2 };
      }
      if (c.k === 'dominance') return { cx: a.x * 0.8 + b.x * 0.2, cy: a.y - 70, z: 2.0 };
      const span = Math.abs(a.x - b.x) + 280;
      return { cx: (a.x + b.x) / 2, cy: Math.min(a.y, b.y) - 60, z: Math.max(1.35, Math.min(2.0, W / span)) };
    }
    if (s.bt && P[s.bt.p]) {
      const p = P[s.bt.p], bl = s.b;
      if (s.bt.tag === 'shot' || s.bt.tag === 'miss') return { cx: bl.x * 0.65 + p.x * 0.35, cy: Math.min(bl.y, p.y - 80) - 10, z: 1.5 };
      return { cx: p.x, cy: p.y - 80, z: 1.75 };
    }
    if (s.cp && P[s.cp.p] && s.cp.t < 1.8) return { cx: P[s.cp.p].x, cy: P[s.cp.p].y - 80, z: 1.45 };
    return home;
  }
  R.cineBegin = function (ctx, s, dt, v) {
    const tg = cineTarget(s, v);
    const k = 1 - Math.exp(-dt * (tg.z > 1 ? 4.5 : 3));
    cam.cx += (tg.cx - cam.cx) * k; cam.cy += (tg.cy - cam.cy) * k; cam.z += (tg.z - cam.z) * k;
    const want = s.cn ? 1 : s.bt ? 0.55 : 0;
    cam.bars += (want - cam.bars) * (1 - Math.exp(-dt * 6));
    if (cam.z < 1.005 && !s.cn && !s.bt && tg.z <= 1) { cam.z = 1; cam.ax = null; return false; }
    const z = cam.z, half = view.VW / 2 / z, lo = Math.min(0, W / 2 - view.VW / 2), left = lo - view.pad, up = (H / 2 + view.yo) / z, down = (view.VH - view.yo - H / 2) / z;
    const cx = Math.max(left + half, Math.min(W - lo + view.right - half, cam.cx));
    const cy = Math.max(-view.yo + up, Math.min(view.VH - view.yo - down, cam.cy));
    cam.ax = cx; cam.ay = cy;
    ctx.translate(view.fx, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy);
    return true;
  };
  const toScreen = (x, y) => {
    // de la cancha a los rótulos (uiIn)
    const on = cam.ax != null && cam.z > 1.005, z = on ? cam.z : 1, cx = on ? cam.ax : view.fx, cy = on ? cam.ay : H / 2;
    return [((x - cx) * z + view.VW / 2 - uiX()) / uiK(), ((y - cy) * z + H / 2 + view.yo - uiY()) / uiK()];
  };
  function bubble(ctx, text, x, y, col) {
    ctx.save();
    ctx.font = '800 22px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = Math.min(W - 30, ctx.measureText(text).width + 36), h = 44;
    const bx = Math.max(15 + w / 2, Math.min(W - 15 - w / 2, x)), by = Math.max(h, y);
    ctx.fillStyle = 'rgba(255,255,255,.97)'; ctx.strokeStyle = col; ctx.lineWidth = 4;
    R.rr(ctx, bx - w / 2, by - h, w, h, 16); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 9, by - 1); ctx.lineTo(x, by + 14); ctx.lineTo(x + 9, by - 1); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.97)'; ctx.fill();
    ctx.fillStyle = '#111a3b'; ctx.fillText(text, bx, by - h / 2 + 1);
    ctx.restore();
  }
  R.cineBars = function (ctx) {
    if (cam.bars < 0.01) return;
    if (view.portrait) return;
    const bh = view.VH * 0.045 * cam.bars;
    ctx.save(); viewIn(ctx); ctx.fillStyle = '#000'; ctx.fillRect(0, view.VH - bh, view.VW, bh);
    ctx.fillRect(0, 0, view.VW, bh * 0.4); ctx.restore();
  };
  R.drawCine = function (ctx, v) {
    const s = v.s, info = v.info || [];
    const col = (i) => { const inf = info[i]; return inf ? Sim.resolveTeam(inf).c1 : '#ff8a1a'; };
    if (s.cn) {
      const c = s.cn;
      for (const [pi, txt, at, d] of c.l) {
        if (c.t < at || c.t > at + d) continue;
        const p = s.p[pi]; if (!p) continue;
        const [sx, sy] = toScreen(p.x, p.y - 118);
        bubble(ctx, txt, sx, sy - 36, col(pi));
      }
      if (c.k !== 'victory' && c.t < 1.0) {
        ctx.save(); ctx.globalAlpha = Math.min(1, c.t / 0.3) * (1 - Math.max(0, (c.t - 0.7) / 0.3));
        ctx.font = '900 44px "Arial Black",Arial'; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = '#111a3b'; ctx.fillStyle = '#ffd34d';
        const lab = c.k === 'dominance' ? 'TOTAL CONTROL' : c.k === 'overtime' ? 'CANASTA DE ORO' : 'CLUTCH TIME';
        ctx.strokeText(lab, W / 2, H * 0.3); ctx.fillText(lab, W / 2, H * 0.3); ctx.restore();
      }
      if (c.k === 'victory' && c.t >= c.card) {
        const a = Math.min(1, (c.t - c.card) / 0.5);
        const label = { dominant: 'PALIZA', close: 'PARTIDAZO', comeback: 'REMONTADA', respect: 'BUEN PARTIDO', ot: 'CANASTA DE ORO' }[c.st] || 'FINAL';
        const wn = info[c.a] ? info[c.a].name : '', ln = info[c.b] ? info[c.b].name : '';
        ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 24);
        if (view.portrait) { ctx.translate(W / 2, H * 1.02); ctx.scale(1.75, 1.75); ctx.translate(-W / 2, -H * 0.64); } // en vertical: más grande y bajo los jugadores
        ctx.fillStyle = 'rgba(8,11,34,.9)'; R.rr(ctx, W / 2 - 230, H * 0.64, 460, 98, 16); ctx.fill();
        ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3; ctx.stroke();
        ctx.textAlign = 'center'; ctx.fillStyle = '#ffd34d'; ctx.font = '900 14px Arial'; ctx.fillText('FINAL · ' + label, W / 2, H * 0.64 + 24);
        ctx.fillStyle = '#fff'; ctx.font = '900 34px "Arial Black",Arial';
        const wi = s.w >= 0 ? s.w : 0;
        ctx.fillText(s.sc[wi] + ' – ' + s.sc[1 - wi], W / 2, H * 0.64 + 62);
        ctx.font = '700 14px Arial'; ctx.fillStyle = '#9aa3d6'; ctx.fillText(wn + '  gana a  ' + ln, W / 2, H * 0.64 + 85);
        ctx.restore();
      }
    }
    if (s.cp) {
      const cp = s.cp, a = Math.min(1, cp.t / 0.2) * (1 - Math.max(0, (cp.t - (cp.d - 0.5)) / 0.5));
      const pop = 1 + Math.max(0, 0.25 - cp.t) * 1.2;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, H * 0.27); ctx.scale(pop, pop);
      ctx.font = '900 56px "Arial Black",Arial'; ctx.textAlign = 'center'; ctx.lineWidth = 9; ctx.strokeStyle = '#111a3b'; ctx.fillStyle = '#ff8a1a';
      ctx.strokeText(cp.x, 0, 0); ctx.fillText(cp.x, 0, 0); ctx.restore();
      if (cp.q && cp.t > 0.35 && cp.t < cp.d - 0.3 && s.p[cp.p]) {
        const [sx, sy] = toScreen(s.p[cp.p].x, s.p[cp.p].y - 118);
        bubble(ctx, cp.q, sx, sy - 36, col(cp.p));
      }
    }
  };


  // ================================================================ ESCENA CINEMATOGRÁFICA (diálogos)
  const THEMES = {
    dominance: { a: '#ffd34d', b: '#ff8a1a', bg0: '#1b1233', bg1: '#4a2a08', title: 'TOTAL CONTROL' },
    clutch: { a: '#ff4d6a', b: '#4da3ff', bg0: '#0b0f2e', bg1: '#33102a', title: 'CLUTCH TIME' },
    overtime: { a: '#b67cff', b: '#36e8ff', bg0: '#0a0624', bg1: '#25094f', title: 'CANASTA DE ORO' },
  };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
  let stageFlash = 0;

  function stageCrowd(ctx, t, c1, c2, hype, ox) {
    for (let row = 0; row < 4; row++) {
      const y = H * 0.36 + row * 34, n = 22 + row * 2, rad = 13 + row * 2.5;
      ctx.fillStyle = row % 2 ? '#0d1030' : '#12163d';
      ctx.fillRect(-1600, y + rad, W + 3200, 60);
      for (let i = -9; i < n + 9; i++) {
        const x = (i + 0.5) * (W / n) + ox * (0.3 + row * 0.15) + (hash(i + row * 31) - 0.5) * 16;
        const bob = Math.sin(t * (4 + hype * 3) + i * 1.9 + row) * (3 + hype * 4);
        const yy = y + bob;
        const col = (i + row) % 3 === 0 ? c1 : (i + row) % 3 === 1 ? c2 : '#2a2f6b';
        ctx.fillStyle = col; ctx.globalAlpha = 0.55 + row * 0.1;
        ctx.beginPath(); ctx.ellipse(x, yy + rad * 1.9, rad * 1.25, rad * 1.1, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#e8b98d'; ctx.globalAlpha = 0.5 + row * 0.12;
        ctx.beginPath(); ctx.arc(x, yy + rad * 0.55, rad * 0.62, 0, TAU); ctx.fill();
        if ((i * 7 + row * 3) % 4 === 0) { // brazos arriba animando
          const wave = Math.sin(t * 7 + i) * 7;
          ctx.strokeStyle = '#e8b98d'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.globalAlpha = 0.6;
          ctx.beginPath(); ctx.moveTo(x - rad * 0.9, yy + rad * 1.6); ctx.lineTo(x - rad * 1.3 + wave, yy - rad * 0.8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x + rad * 0.9, yy + rad * 1.6); ctx.lineTo(x + rad * 1.3 - wave, yy - rad * 0.9); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    // flashes de cámara del público
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const k = Math.floor(t * 6 + i * 2.3), a = hash(k * 13 + i) > 0.82 ? 1 - ((t * 6 + i * 2.3) % 1) : 0;
      if (a <= 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,' + a * 0.9 + ')';
      ctx.beginPath(); ctx.arc(hash(k + i * 7) * W, H * 0.34 + hash(k * 3 + i) * 110, 4 + a * 7, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function stageHoop(ctx, x, col, t) {
    ctx.save(); ctx.translate(x, H * 0.04);
    ctx.fillStyle = '#5a6290'; ctx.fillRect(-7, 130, 14, 260); // poste
    ctx.fillStyle = 'rgba(210,230,255,.20)'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5;
    R.rr(ctx, -120, 0, 240, 150, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.strokeRect(-42, 62, 84, 62);
    ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(0, 128, 52, 12, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
    for (let i = -4; i <= 4; i++) {
      const sw = Math.sin(t * 3 + i) * 3;
      ctx.beginPath(); ctx.moveTo(i * 12, 130); ctx.quadraticCurveTo(i * 8 + sw, 165, i * 4 + sw, 198); ctx.stroke();
    }
    ctx.restore();
  }
  function stageFloor(ctx, t, col) {
    const y0 = H * 0.78;
    const g = ctx.createLinearGradient(0, y0, 0, H);
    g.addColorStop(0, '#6b4220'); g.addColorStop(1, '#2d1a0a');
    ctx.fillStyle = g; ctx.fillRect(-1600, y0, W + 3200, 1800);
    ctx.strokeStyle = 'rgba(255,220,170,.18)'; ctx.lineWidth = 2;
    for (let i = -10; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 38, y0); ctx.lineTo(W / 2 + i * 150, H); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-1600, y0 + 2); ctx.lineTo(W + 1600, y0 + 2); ctx.stroke();
    ctx.fillStyle = col; ctx.globalAlpha = 0.18;
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.93, 420, 46, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  function wrapLines(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return [text];
    const w = text.split(' '); let best = null;
    for (let i = 1; i < w.length; i++) {
      const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
      const m = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
      if (!best || m < best.m) best = { m, l: [a, b] };
    }
    return best ? best.l : [text];
  }

  R.drawCineStage = function (ctx, v, dt) {
    const s = v.s, c = s.cn, info = v.info || [], t = v.t;
    const th = THEMES[c.k] || THEMES.clutch;
    let li = 0;
    c.l.forEach((l, i) => { if (c.t >= l[2] - 0.2) li = i; });
    const [spk, txt, at, ld] = c.l[li];
    const lt = c.t - at;
    const isAtt = spk === c.a;
    const inf = info[spk] || { name: '', team: 0 }, team = Sim.resolveTeam(inf) || { c1: th.a, c2: th.b };
    const tint = team.c1 || th.a, tint2 = team.c2 || th.b;
    const speaking = lt >= 0 && lt <= ld;
    const env = speaking ? Math.sin(Math.PI * Math.min(1, lt / ld)) : 0;
    const whip = ease(1 - Math.min(1, Math.max(0, lt + 0.2) / 0.4)); // 1 → 0 al empezar cada plano
    const dir = isAtt ? -1 : 1;
    const ox = dir * whip * W * 0.35;
    const impact = lt >= 0 ? Math.max(0, 1 - lt / 0.4) : 0;
    const prog = Math.min(1, c.t / c.d);

    ctx.save();
    ctx.translate((Math.random() - 0.5) * impact * 16, (Math.random() - 0.5) * impact * 12);
    ctx.translate(W / 2, H / 2); ctx.rotate((isAtt ? -1 : 1) * 0.018 + Math.sin(t * 1.3) * 0.006); ctx.scale(1.04, 1.04); ctx.translate(-W / 2, -H / 2);
    // fondo
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, th.bg0); bg.addColorStop(1, th.bg1);
    ctx.fillStyle = bg; fillAll(ctx);
    // haces de luz giratorios
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.translate(W / 2 + ox * 0.4, H * 0.55);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + t * 0.25 * (isAtt ? 1 : -1);
      ctx.rotate(0); ctx.save(); ctx.rotate(a);
      ctx.fillStyle = i % 2 ? tint : th.a; ctx.globalAlpha = 0.05 + env * 0.09;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1500, -60); ctx.lineTo(1500, 60); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    stageCrowd(ctx, t, tint, tint2, 0.6 + env, ox);
    stageHoop(ctx, isAtt ? W * 0.72 + ox * 0.6 : W * 0.28 + ox * 0.6, tint, t);
    stageFloor(ctx, t, tint);

    // personaje (3/4 desde delante, cuerpo entero)
    const sc = H / 212 + prog * 0.22 + env * 0.05;
    const px = (isAtt ? W * 0.40 : W * 0.60) + ox;
    const u = t * 5.2;
    let cine, ballPos = null;
    if (isAtt) {
      const bx = Math.sin(u) * 36, by = -10 - 34 * Math.abs(Math.sin(u));
      cine = { a1: Math.sin(u) * 0.5, nh: [bx, by - 12], fh: [-bx * 0.3, -54] };
      ballPos = { x: bx + 6, y: by };
    } else {
      cine = { a1: 0.55 + Math.sin(t * 3) * 0.12, nh: [52 + Math.sin(t * 6) * 8, -84 + Math.cos(t * 6) * 5], fh: [-46 - Math.sin(t * 6) * 8, -84 + Math.sin(t * 6) * 5] };
    }
    const slide = isAtt ? Math.sin(u) * 18 : Math.sin(t * 3) * 34;
    ctx.save();
    ctx.translate(px + slide, H * 0.915);
    ctx.scale(sc * (isAtt ? 0.8 : 0.84), sc * (isAtt ? 1 : 0.955));
    ctx.translate(0, -FLOOR);
    const pose = { x: 0, y: FLOOR, vx: 0, vy: 0, f: isAtt ? 1 : -1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0 };
    R.drawPlayer(ctx, pose, { char: inf.char || 0, team: inf.team, name: '', animations: inf.animations, customization: inf.customization }, t, { noTag: true, cine });
    if (ballPos) {
      const bxw = ballPos.x * (isAtt ? 1 : -1), byw = FLOOR + ballPos.y;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(bxw, FLOOR + 6, 12, 3.5, 0, 0, TAU); ctx.fill();
      const bg2 = ctx.createRadialGradient(bxw - 3, byw - 3, 2, bxw, byw, 12);
      bg2.addColorStop(0, '#ffa447'); bg2.addColorStop(1, '#c2510d');
      ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(bxw, byw, 11, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4a1d06'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(bxw, byw, 11, 0, TAU); ctx.moveTo(bxw - 11, byw); ctx.lineTo(bxw + 11, byw);
      ctx.moveTo(bxw, byw - 11); ctx.lineTo(bxw, byw + 11); ctx.stroke();
    }
    ctx.restore();

    // ---------- efectos épicos al hablar
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const cx = px + slide, cy = H * 0.5;
    if (lt >= -0.1) {
      // rayos radiales
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.6);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU, len = 380 + 260 * hash(i + li * 9) + env * 220;
        ctx.strokeStyle = i % 2 ? th.a : tint; ctx.globalAlpha = (0.08 + env * 0.32) * (0.4 + hash(i * 5) * 0.6);
        ctx.lineWidth = 3 + hash(i) * 8;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 150, Math.sin(a) * 150); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
      }
      ctx.restore();
      // ondas de choque
      for (let k = 0; k < 3; k++) {
        const rt = lt - k * 0.16; if (rt < 0 || rt > 1) continue;
        ctx.strokeStyle = k % 2 ? th.a : tint; ctx.globalAlpha = (1 - rt) * 0.8; ctx.lineWidth = 10 * (1 - rt) + 2;
        ctx.beginPath(); ctx.ellipse(cx, cy + 30, 60 + rt * 760, 40 + rt * 520, 0, 0, TAU); ctx.stroke();
      }
      // chispas ascendentes
      for (let i = 0; i < 46; i++) {
        const born = hash(i + li * 50) * Math.max(0.2, ld), age = lt - born; if (age < 0 || age > 1.3) continue;
        const ang = -Math.PI / 2 + (hash(i * 3 + 1) - 0.5) * 2.2, sp = 180 + hash(i * 7) * 520;
        const x = cx + Math.cos(ang) * sp * age * 0.9 + (hash(i) - 0.5) * 120, y = cy + 90 + Math.sin(ang) * sp * age + 120 * age * age;
        ctx.globalAlpha = (1 - age / 1.3) * 0.95; ctx.fillStyle = i % 3 ? th.a : '#fff';
        ctx.beginPath(); ctx.arc(x, y, 2 + hash(i * 9) * 4, 0, TAU); ctx.fill();
      }
    }
    // destello al empezar cada plano
    if (lt >= -0.15 && lt < 0.35) { ctx.globalAlpha = Math.max(0, 0.75 - (lt + 0.15) * 1.6); ctx.fillStyle = '#fff'; fillAll(ctx); }
    // líneas de velocidad durante el barrido
    if (whip > 0.05) {
      for (let i = 0; i < 26; i++) {
        const y = hash(i + li * 17) * H, len = 260 + hash(i * 4) * 500;
        ctx.globalAlpha = whip * 0.55; ctx.fillStyle = i % 2 ? '#fff' : tint;
        ctx.fillRect(dir > 0 ? W - ((hash(i) * W + (1 - whip) * W * 1.5) % (W + len)) : ((hash(i) * W + (1 - whip) * W * 1.5) % (W + len)) - len, y, len, 3);
      }
    }
    ctx.restore();

    // viñeta con pulso (más fuerte en clutch/prórroga)
    const pulse = c.k === 'dominance' ? 0.35 : 0.45 + 0.18 * Math.sin(t * 6.5);
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + pulse + ')');
    ctx.fillStyle = vg; fillAll(ctx);
    ctx.restore();

    // ---------- capa 2D fija: barras, nombre, subtítulos
    const barIn = ease(c.t / 0.5), bh = H * 0.09 * barIn;
    if (view.VH < 580) { ctx.fillStyle = '#000'; ctx.fillRect(-1600, 0, W + 3200, bh * 0.6); ctx.fillRect(-1600, H - bh, W + 3200, bh); }
    if (speaking || lt > -0.2) {
      // placa del nombre en diagonal
      const a = ease((lt + 0.1) / 0.3);
      ctx.save(); ctx.translate(-(1 - a) * 420, 0);
      ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(30, H - bh - 96); ctx.lineTo(430, H - bh - 96); ctx.lineTo(400, H - bh - 40); ctx.lineTo(0, H - bh - 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = tint2; ctx.beginPath(); ctx.moveTo(430, H - bh - 96); ctx.lineTo(452, H - bh - 96); ctx.lineTo(422, H - bh - 40); ctx.lineTo(400, H - bh - 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'italic 900 34px "Arial Black",Arial'; ctx.textAlign = 'left'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 6;
      ctx.fillText((inf.name || '').toUpperCase().slice(0, 14), 48, H - bh - 55);
      ctx.restore();
    }
    // subtítulo cinético palabra a palabra
    if (lt > -0.05) {
      ctx.save(); ctx.font = '900 44px "Arial Black",Arial'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      const words = txt.split(' '), lines = wrapLines(ctx, txt, W * 0.82);
      let wi = 0, y = H * 0.23 - (lines.length - 1) * 20;
      for (const ln of lines) {
        const ws = ln.split(' '); let wTotal = ctx.measureText(ln).width; let x = W / 2 - wTotal / 2;
        for (const w of ws) {
          const wt = lt - (wi / Math.max(1, words.length)) * Math.min(ld * 0.6, 1.6);
          const aa = ease(wt / 0.18), pop = 1 + (1 - aa) * 0.7;
          const ww = ctx.measureText(w + ' ').width;
          if (wt > 0) {
            ctx.save(); ctx.translate(x + ww / 2, y); ctx.scale(pop, pop); ctx.globalAlpha = aa;
            ctx.lineWidth = 9; ctx.strokeStyle = '#0a0d26'; ctx.strokeText(w, 0, 0);
            ctx.fillStyle = wi % 2 ? '#fff' : '#ffe9a8'; ctx.fillText(w, 0, 0); ctx.restore();
          }
          x += ww; wi++;
        }
        y += 56;
      }
      ctx.restore();
    }
    // tarjeta de título + reloj congelado
    if (c.t < 1.15) {
      const a = ease(c.t / 0.25) * (1 - Math.max(0, (c.t - 0.85) / 0.3));
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, H * 0.4); ctx.scale(1 + (1 - ease(c.t / 0.3)) * 1.2, 1 + (1 - ease(c.t / 0.3)) * 1.2);
      ctx.font = 'italic 900 78px "Arial Black",Arial'; ctx.textAlign = 'center'; ctx.lineWidth = 12; ctx.strokeStyle = '#0a0d26'; ctx.fillStyle = th.a;
      ctx.strokeText(th.title, 0, 0); ctx.fillText(th.title, 0, 0); ctx.restore();
    }
    // flash de salida
    if (c.t > c.d - 0.3) { ctx.save(); ctx.globalAlpha = Math.min(1, (c.t - (c.d - 0.3)) / 0.3); ctx.fillStyle = '#fff'; fillAll(ctx); ctx.restore(); stageFlash = 1; }
    cam.z = 1; cam.cx = W / 2; cam.cy = H / 2; cam.bars = 0; cam.ax = null; cam.ay = null;
  };
  R.stageFlashLayer = function (ctx, dt) {
    if (stageFlash <= 0) return;
    ctx.save(); ctx.globalAlpha = stageFlash; ctx.fillStyle = '#fff'; fillAll(ctx); ctx.restore();
    stageFlash = Math.max(0, stageFlash - dt * 3.5);
  };

  // Encuadre del móvil en vertical: sigue a tu jugador y al balón, y se abre cuando se separan.
  function followPlay(s, v, dt) {
    if (!view.portrait) { layoutView(); return; }
    let me = s.p[v.replay ? v.replay.p : v.you >= 0 ? v.you : 0] || s.b; if (v.two && !v.replay) me = { x: (me.x + s.p[v.two].x) / 2 };
    const focus = me.x * 0.55 + s.b.x * 0.45, gap = v.two && !v.replay ? Math.abs(s.p[0].x - s.p[v.two].x) : Math.abs(me.x - s.b.x);
    const k = 1 - Math.exp(-dt * 4), win = Math.max(500, Math.min(760, gap + 330));
    view.win += (win - view.win) * k * 0.6; layoutView();
    const lo = view.VW / 2 - 70, hi = W - view.VW / 2 + 70;
    view.fx += (Math.max(lo, Math.min(hi, focus)) - view.fx) * k; view.fx = Math.max(lo, Math.min(hi, view.fx));
  }
  function camTo(ctx, x, y, z) {
    const half = view.VW / 2 / z, lo = Math.min(0, W / 2 - view.VW / 2);
    x = Math.max(lo + half, Math.min(W - lo - half, x)); y = Math.max(-view.yo + (H / 2 + view.yo) / z, Math.min(view.VH - view.yo - (view.VH - view.yo - H / 2) / z, y));
    ctx.translate(view.fx, H / 2); ctx.scale(z, z); ctx.translate(-x, -y);
  }
  // Bocadillo con el emote de un jugador.
  R.drawEmote = function (ctx, i, x, y, k) {
    const e = R.fx.emotes[i]; if (!e) return;
    const pop = Math.min(1, e.t / 0.16), out = Math.min(1, (2.4 - e.t) / 0.3), s = (k || 1) * (pop < 1 ? pop * 1.25 : 1 + Math.sin(e.t * 9) * 0.04), long = e.what.length > 3;
    ctx.save(); ctx.globalAlpha = out; ctx.translate(x, y - e.t * 6); ctx.scale(s, s); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = long ? '800 15px Arial' : '32px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",Arial';
    const w = long ? Math.min(300, ctx.measureText(e.what).width + 26) : 58, h = long ? 32 : 52;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#12204f'; ctx.lineWidth = 3; rr(ctx, -w / 2, -h, w, h, 15); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -1.5); ctx.lineTo(0, 11); ctx.lineTo(8, -1.5); ctx.fill(); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(0, 11); ctx.lineTo(8, 0); ctx.stroke();
    ctx.fillStyle = '#12204f'; ctx.fillText(e.what, 0, -h / 2 + 2, w - 14); ctx.restore();
  };
  // Apagón: todo negro salvo un foco sobre cada jugador, el balón y los aros.
  let night = null;
  function drawNight(ctx, s) {
    if (typeof document === 'undefined') return;
    const b = bounds(), q = 0.25, w = Math.ceil((b.X1 - b.X0) * q), h = Math.ceil((b.Y1 - b.Y0) * q);
    if (!night) night = document.createElement('canvas');
    if (night.width !== w || night.height !== h) { night.width = w; night.height = h; }
    const n = night.getContext('2d'); n.setTransform(1, 0, 0, 1, 0, 0); n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, w, h); n.fillStyle = 'rgba(1,2,10,.95)'; n.fillRect(0, 0, w, h);
    n.setTransform(q, 0, 0, q, -b.X0 * q, -b.Y0 * q); n.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { const g = n.createRadialGradient(x, y, r * 0.25, x, y, r); g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = g; n.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const p of s.p) hole(p.x, p.y - 50, 125, 1);
    hole(s.b.x, s.b.y, 95, 1); for (const hp of HOOPS) hole(hp.cx, HOOP_Y + 8, 62, 0.75);
    ctx.drawImage(night, b.X0, b.Y0, b.X1 - b.X0, b.Y1 - b.Y0);
  }

  R.drawScene = function (ctx, v, dt) {
    const s = v.s, f = R.fx, mode = s.rl || Sim.MODES[s.md] || {}, WA = s.wd && window.WorldArt;
    dt = dt == null ? 0.016 : dt; setHoops(s); const Li = window.Light; if (Li) Li.use(v.venue || 'arena', s.md);
    const tense = !s.tr && !s.ot && s.t <= 10 && s.t > 0 && s.ph !== 'countdown';
    f.golden = !!s.ot && s.ph !== 'over'; f.hypeMin = tense ? 0.75 : s.ot || s.ph === 'over' ? 1 : 0;
    if (view.demo !== !!v.demo) { view.demo = !!v.demo; layoutView(); }
    view.right = v.replay && v.replay.side ? 420 : 0; // en las repeticiones, la jugada va a la izquierda del panel
    view.pad = v.demo && !view.portrait ? 380 : 0; // en la portada la jugada va a la derecha, fuera de los botones
    if (window.Detail) Detail.tire(s, s.p.length); R.updateFx(dt); if (s.ph === 'play') R.endCelebrations(); followPlay(s, v, dt);
    v.head = mode.head || 1;
    if (s.ph === 'countdown' && s.intro && v.info && v.info.length && !v.demo) { R.drawIntro(ctx, v); return; }
    if (WA && s.wd.boss && s.ph === 'countdown' && s.tp && !v.replay && WA.intro(ctx, s, v.info, v.t)) return;
    worldIn(ctx);
    if (s.cn && s.cn.k !== 'victory' && s.ph === 'play' && s.cn.l.length) {
      uiIn(ctx); R.drawCineStage(ctx, v, dt || 0.016);
      R.drawHUD(ctx, s, v.info, { t: v.t });
      return;
    }
    if (s.sp && s.sp.k === 'oop' && window.Moves && s.p[s.sp.p] && Moves.scene(ctx, v, dt, { camTo, shards: drawBoardShards, bounds, power: R.powerCam(s.sp), top: (c) => c.cy - H / 2 / c.z, bars: (x, k) => { cam.bars = k * 0.8; R.cineBars(x); } })) return;
    if (s.sp && s.sp.k === 'custom' && window.ForgeArt && s.p[s.sp.p] && ForgeArt.scene(ctx, v, dt, { camTo, shards: drawBoardShards, bounds, power: R.powerCam(s.sp), bars: (x, k) => { cam.bars = k * 0.8; R.cineBars(x); } })) return;
    if (s.sp && s.sp.k !== 'oop' && s.sp.k !== 'custom') {
      const attackerIndex = s.sp.p, defenderIndex = Number.isInteger(s.sp.d) ? s.sp.d : -1;
      const attacker = s.p[attackerIndex], hoop = HOOPS[s.sp.side];
      if (attacker && hoop) {
        // Fixed camera: draw the court and hoop in their normal screen coordinates.
        // This prevents the background from sliding and exposing empty canvas at the edges.
        ctx.save();
        const zk = R.powerCam(s.sp);
        if (zk > 1.001) camTo(ctx, attacker.x, attacker.y - PH * 0.6, zk);
        R.drawCourt(ctx, v.t, v.info, v.venue, s.md);
        // Blue color blend preserves every original shape, texture and court marking.
        ctx.save();
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = '#176cff'; fillAll(ctx);
        ctx.globalCompositeOperation = 'source-over';
        const nightTint = ctx.createLinearGradient(0, 0, 0, H);
        nightTint.addColorStop(0, 'rgba(3,12,42,.48)');
        nightTint.addColorStop(0.62, 'rgba(4,22,62,.32)');
        nightTint.addColorStop(1, 'rgba(2,10,35,.48)');
        ctx.fillStyle = nightTint; fillAll(ctx);
        // Subtle neon treatment on the existing court edges, without moving them.
        ctx.strokeStyle = 'rgba(91,225,255,.82)'; ctx.lineWidth = 2.5;
        ctx.shadowColor = '#24cfff'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(-900, FLOOR - 61); ctx.lineTo(W + 900, FLOOR - 61); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
        drawSpecialEnvironment(ctx, s.sp);
        R.drawHoopBack(ctx, s.sp.side, f.boardBreak && f.boardBreak.side === s.sp.side && f.boardBreak.t < 1.05);
        const visible = [attackerIndex, defenderIndex].filter((i, n, a) => i >= 0 && s.p[i] && a.indexOf(i) === n);
        visible.sort((a, b) => s.p[b].y - s.p[a].y);
        for (const i of visible) R.drawPlayer(ctx, s.p[i], v.info[i], v.t, { you: v.you === i ? 1 : v.two === i ? 2 : 0, ball: s.b, out: handOut, head: v.head });
        R.drawBall(ctx, heldAtHand(s.b, handOut), v.t);
        R.drawHoopFront(ctx, s.sp.side, f.netT[s.sp.side] || 0);
        drawBoardShards(ctx, f.boardBreak);
        R.drawPowerBubble(ctx, attacker, v.t);
        ctx.restore();
        const pulse = 0.55 + Math.sin(v.t * 7) * 0.12, VW = view.VW, VH = view.VH;
        ctx.save(); viewIn(ctx);
        ctx.strokeStyle = 'rgba(71,220,255,' + pulse + ')'; ctx.lineWidth = 3;
        ctx.shadowColor = '#1fcfff'; ctx.shadowBlur = 17;
        ctx.strokeRect(12, 12, VW - 24, VH - 24);
        ctx.shadowBlur = 0; ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(180,245,255,.7)';
        const c = 28, x2 = VW - 28, y2 = VH - 28;
        for (const x of [c, x2]) for (const y of [c, y2]) {
          ctx.beginPath(); ctx.moveTo(x, y + (y === c ? 18 : -18)); ctx.lineTo(x, y); ctx.lineTo(x + (x === c ? 18 : -18), y); ctx.stroke();
        }
        if (!(s.sp.sy > 0)) {
        ctx.fillStyle = 'rgba(6,19,47,.82)'; ctx.fillRect(VW / 2 - 112, 22, 224, 30);
        ctx.font = '800 13px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = '#9ceeff';
        ctx.fillText('MOMENTO ESPECIAL', VW / 2, 42); }
        ctx.restore();
      }
      return;
    }
    ctx.save();
    R.cineBegin(ctx, s, dt || 0.016, v);
    if (f.shake > 0 && R.opts.shake) ctx.translate((Math.random() - 0.5) * f.shake, (Math.random() - 0.5) * f.shake);
    courtLayer(ctx, v.t, v.info, v.venue, s.md); if (Li) Li.air(ctx, v.t, v.venue, bounds(), Math.max(f.hypeMin, f.joy ? 1 : 0));
    if (!s.sp || (s.sp.k !== 'oop' && s.sp.k !== 'custom')) drawSpecialEnvironment(ctx, s.sp);
    R.drawHoopBack(ctx, 0, f.boardBreak && f.boardBreak.side === 0 && f.boardBreak.t < 1.05);
    R.drawHoopBack(ctx, 1, f.boardBreak && f.boardBreak.side === 1 && f.boardBreak.t < 1.05);
    if (WA) WA.under(ctx, s, v.t); if (window.Detail) Detail.bench(ctx, s, v, FLOOR);
    const order = s.p.map((p, i) => i).sort((a, b) => s.p[b].y - s.p[a].y);
    const sideOf = (i) => (s.p.length === 4 ? i >> 1 : i), carrier = s.p.findIndex((p) => p.b);
    for (const i of order) {
      const c = f.celebration, me = s.p[i];
      const mood = f.joy ? (f.joy.side === sideOf(i) ? 'joy' : 'sad') : s.ph === 'over' && s.w != null ? (s.w === sideOf(i) ? 'joy' : 'sad') : '';
      const guard = carrier >= 0 && sideOf(carrier) !== sideOf(i) && Math.abs(s.p[carrier].x - me.x) < 190 && me.y >= FLOOR - 1;
      if (c && c.defender === i && c.t < 0.72 && (c.moment === 'magic' || c.moment === 'eject')) continue;
      const Mv = window.Moves; if (Mv) Mv.hotBack(ctx, me, v.info[i], v.t);
      const C = window.Cosmetics, moved = C && C.celebrationBefore(ctx, i, s.p[i].x, s.p[i].y, 1);
      R.drawPlayer(ctx, s.p[i], v.info[i], v.t, { you: v.replay || v.demo ? 0 : v.you === i ? 1 : v.two === i ? 2 : 0, ball: s.b, out: handOut, noTag: !!moved || !!(v.info[i] && v.info[i].boss) || !!v.replay || !!v.demo || !!v.clean, tagUp: tagUp(s, i, v.you, v.info), pose: poseOf(i), mood, guard, head: v.head, dust: true });
      if (Mv) Mv.hotFront(ctx, me, v.info[i], v.t);
      if (C) C.celebrationAfter(ctx, i, s.p[i].x, s.p[i].y, 1, moved);
      if (!v.replay && !v.demo && !v.clean) drawShotMeter(ctx, s.p[i]);
    }
    if (window.Cosmetics) s.p.forEach((p, i) => {
      const look = v.info[i] && v.info[i].customization;
      if (!look || !look.pet) return;
      const side = i < s.p.length / 2 ? 0 : 1, mate = s.p.length === 4 ? i % 2 : 0;
      window.Cosmetics.pet(ctx, look.pet, side ? W - 46 - mate * 52 : 46 + mate * 52, H - 20, v.t + i, side ? -1 : 1, 1.15);
    });
    { const at = heldAtHand(s.b, handOut), Mv = window.Moves, who = s.b.h >= 0 ? s.b.h : lastHot; if (s.b.h >= 0) lastHot = s.b.h; const p = s.p[who];
      if (Mv) { Mv.crossTrail(ctx, at, s.b.h >= 0 && p && p.cr > 0, p ? Mv.colorOf(v.info[who]) : '#fff'); Mv.hotBall(ctx, at, p && (p.ho || p.ao) && (s.b.h >= 0 || s.b.fl) ? Mv.colorOf(v.info[who]) : '', v.t); }
      passBall(ctx, at, v.t, v.info); }
    R.drawHoopFront(ctx, 0, f.netT[0]); R.drawHoopFront(ctx, 1, f.netT[1]);
    if (WA) WA.over(ctx, s, v.t);
    if (window.Xmas && window.Xmas.active()) { const b = bounds(); ctx.save(); ctx.translate(b.X0, b.Y0); window.Xmas.snow(ctx, v.t, b.X1 - b.X0, b.Y1 - b.Y0, 90, 0.7); ctx.restore(); }
    for (const d of f.dust) { ctx.globalAlpha = (1 - d.t / 0.5) * 0.5; ctx.fillStyle = '#f3ead8'; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * (1 + d.t * 3), d.r * 0.6 * (1 + d.t * 2), 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    if (mode.dark > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, mode.dark); drawNight(ctx, s); ctx.restore(); }
    R.drawFx(ctx);
    drawBoardShards(ctx, f.boardBreak);
    s.p.forEach((p, i) => R.drawEmote(ctx, i, p.x, Math.max(90, p.y - PH - 58), 1));
    ctx.restore(); if (Li) Li.finish(ctx);
    if (v.demo || v.clean) return; // `clean`: solo la jugada, para los vídeos del anuncio
    if (v.replay) { R.replayTag(ctx, v.t); return; }
    R.drawTension(ctx, s); if (window.Detail) Detail.shade(ctx);
    R.cineBars(ctx);
    if (WA && s.wd.boss) WA.hud(ctx, s, v.info, v.t); else R.drawHUD(ctx, s, v.info, { t: v.t });
    uiIn(ctx);
    R.drawCine(ctx, v);
    R.stageFlashLayer(ctx, dt || 0.016);
    if (s.ph === 'countdown') {
      if (s.tp && s.pt > 0.01) R.bigText(ctx, String(Math.max(1, Math.ceil(s.pt))), v.cdSub || '¡Prepárate!', '#ffd34d');
      else if (!s.tr && !s.tp && s.pt < 0.6 && s.pt > 0) R.bigText(ctx, '¡YA!', '', '#7be3a1');
    } else if (s.ph === 'over' && !s.cn) {
      const wn = v.info[s.w];
      R.bigText(ctx, '¡FINAL!', wn ? wn.name + ' gana' : '', '#ffd34d');
    }
  };

  R.replayTag = function (ctx, t) {
    ctx.save(); viewIn(ctx); const x = 20, y = view.portrait ? 60 : 20;
    ctx.fillStyle = 'rgba(6,9,30,.8)'; rr(ctx, x, y, 158, 34, 8); ctx.fill();
    ctx.fillStyle = '#ff3355'; ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 6); ctx.beginPath(); ctx.arc(x + 19, y + 17, 7, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.font = 'italic 800 21px "Barlow Condensed",Arial'; ctx.textAlign = 'left'; ctx.fillText('REPETICIÓN', x + 36, y + 24); ctx.restore();
  };

  // Vista previa en posición anatómica (A-pose). `view.angle` gira el modelo
  // como una plataforma giratoria: 0 = perfil derecho, π = perfil izquierdo.
  R.drawPreview = function (cv, charIdx, teamIdx, t, animations, customization, view) {
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    const angle = view && view.angle != null ? view.angle : 0;
    let c = Math.cos(angle); const rear = c < 0;
    if (Math.abs(c) < 0.42) c = c < 0 ? -0.42 : 0.42;
    ctx.save();
    // plataforma
    const cx = cv.width / 2, base = cv.height - 36, bare = view && view.bare;
    if (view && view.court) window.Cosmetics.court(ctx, view.court, t, cv.width, 0, cv.height * 0.8);
    if (!bare) {
    const g = ctx.createRadialGradient(cx, base, 4, cx, base, cv.width * 0.42);
    g.addColorStop(0, 'rgba(27,134,255,.55)'); g.addColorStop(1, 'rgba(27,134,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, base + 8, cv.width * 0.42, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, base + 8, cv.width * 0.3, 14, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const k = Math.min(cv.width / 300, cv.height / 360) * 2.9 * (view && view.k || 1);
    ctx.translate(cx, base); ctx.scale(k * c, k);
    ctx.translate(0, -FLOOR);
    const p = { x: 0, y: FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0 };
    if (!bare) { ctx.fillStyle = 'rgba(8,20,60,.34)'; ctx.beginPath(); ctx.ellipse(0, FLOOR - 1, 28, 4.6, 0, 0, TAU); ctx.fill(); }
    R.drawPlayer(ctx, p, { char: charIdx, team: teamIdx, name: (view && view.name) || '', animations, customization }, t, { noTag: true, noShadow: true, apose: true, rear, football: !!(view && view.football) });
    if (view && view.football) {
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(34, FLOOR + 6, 11, 4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1c2633'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(34, FLOOR - 6, 9, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d2938'; ctx.beginPath(); ctx.arc(34, FLOOR - 6, 3.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };

  // Un jugador de pie en (x, y) con `h` píxeles de alto, girado `angle`. Se usa en la sala de la portada.
  // Con `o.flip` mira hacia la izquierda.
  R.drawFigure = function (ctx, x, y, h, angle, info, t, o) {
    o = o || {}; const k = h / 112, g = o.flip ? -1 : 1; let c = Math.cos(angle); const rear = c < 0; if (Math.abs(c) < 0.3) c = rear ? -0.3 : 0.3;
    ctx.save(); ctx.translate(x, y); ctx.scale(k * c * g, k); ctx.fillStyle = 'rgba(4,10,40,.36)'; ctx.beginPath(); ctx.ellipse(0, -1, 27, 5, 0, 0, TAU); ctx.fill(); ctx.translate(0, -FLOOR);
    R.drawPlayer(ctx, { x: 0, y: FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0 }, info, t, { noTag: true, noShadow: true, apose: !o.joy, rear, mirror: c * g < 0, art: o.art, football: !!o.football, mood: o.joy ? 'joy' : '', hands: o.hands, armsBack: o.armsBack, gaze: o.gaze && [o.gaze[0] * (c * g < 0 ? -1 : 1), o.gaze[1]], blink: o.blink, yawn: o.yawn });
    if (o.ball && !rear) R.drawBall(ctx, { x: o.ball[0], y: FLOOR + o.ball[1] }, 0, o.skin);
    ctx.restore();
  };
  // El balón vuelve a estar en juego: se acaba cualquier festejo.
  R.endCelebrations = function () { const f = R.fx; if (f.celebration && f.celebration.t > 0.5) f.celebration = null; if (f.joy && f.joy.t > 0.25) f.joy = null; if (window.Cosmetics) window.Cosmetics.endCelebrations(); };

  window.R = R;
})();
