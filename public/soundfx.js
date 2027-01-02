/* SoundFX: todos los sonidos del juego, hechos en el momento con Web Audio (sin un solo archivo de audio).
   No sabe nada del resto del juego. Uso: SoundFX.play('kick', { force: 0.8 }) · SoundFX.updateEngine(0.6, false, true).
   Para añadir un sonido: una línea más en RECIPES. `t` es cuándo empieza, `F` la fuerza (0 a 1,5) y `o` el resto de opciones. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  let ctx = null, main = null, sfxBus = null, musicBus = null, kit = null, engine = null, volume = 0.8, musicVolume = 0.5, muted = false;
  const last = {};

  // ------------------------------------------------ los ruidos de base: cuatrocientos mil números. Se preparan a ratitos al abrir la página para que el primer toque no dé un parón
  const RATE = 48000, brew = (() => {
    const d = { w: new Float32Array(RATE * 2), p: new Float32Array(RATE * 4), l: new Float32Array(Math.floor(RATE * 1.1)), r: new Float32Array(Math.floor(RATE * 1.1)) }; let job = null, done = false;
    function* make() {
      const { w, p } = d; for (let i = 0; i < w.length; i++) { w[i] = Math.random() * 2 - 1; if (i % 6000 === 5999) yield; }
      let a = 0, b = 0, c = 0; for (let i = 0; i < p.length; i++) { const n = Math.random() * 2 - 1; a = 0.99765 * a + n * 0.099; b = 0.963 * b + n * 0.2965; c = 0.57 * c + n * 1.0527; p[i] = (a + b + c + n * 0.1848) * 0.14; if (i % 6000 === 5999) yield; }
      const fade = Math.floor(RATE * 0.05), n0 = p.length - fade; for (let i = 0; i < fade; i++) { const k = i / fade; p[n0 + i] = p[n0 + i] * (1 - k) + p[fade - 1 - i] * k; } // el final enlaza con el principio: no se nota el bucle
      for (const q of [d.l, d.r]) for (let i = 0; i < q.length; i++) { q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); if (i % 6000 === 5999) yield; } // eco de pabellón: una cola corta que se apaga
    }
    const step = () => { if (done) return true; job = job || make(); done = job.next().done; return done; };
    return { step, take() { while (!step()); return d; } };
  })();

  // ------------------------------------------------ herramientas: tono, ruido y sala (sirven también para un contexto sin altavoz)
  function makeKit(c, out) {
    const d = brew.take(), buf = (...ch) => { const q = c.createBuffer(ch.length, ch[0].length, RATE); ch.forEach((v, i) => q.copyToChannel(v, i)); return q; }, white = buf(d.w), pink = buf(d.p);
    // El eco es el único que tiene que ir a la misma frecuencia que el aparato (muchos van a 44100): si no, el navegador da error.
    const sr = c.sampleRate, ir = c.createBuffer(2, Math.floor(d.l.length * sr / RATE), sr); [d.l, d.r].forEach((v, k) => { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = v[Math.min(v.length - 1, Math.floor(i * RATE / sr))]; });
    const room = c.createConvolver(), roomGain = c.createGain(); room.buffer = ir; roomGain.gain.value = 0.5; room.connect(roomGain); roomGain.connect(out);
    // Volumen de una nota: sube en `a`, se mantiene hasta `hold` y cae hasta `d`.
    function shape(t, o) {
      const g = c.createGain(), at = o.a || 0.003, hold = Math.max(at, o.hold || 0), v = Math.max(0.0002, o.v);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + at); if (hold > at) g.gain.setValueAtTime(v, t + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(o.d, hold + 0.02));
      g.connect(o.dest || out); if (o.room) { const s = c.createGain(); s.gain.value = o.room; g.connect(s); s.connect(room); } return g;
    }
    function through(src, t, o, g) {
      if (!o.type) { src.connect(g); return; } const f = c.createBiquadFilter(); f.type = o.type; f.Q.value = o.q || 0.7; f.frequency.setValueAtTime(o.cut, t); if (o.cutTo) f.frequency.exponentialRampToValueAtTime(o.cutTo, t + (o.cutIn || o.d)); src.connect(f); f.connect(g);
    }
    // o: f, to (tono final), in (en cuánto llega), wave, v, a, hold, d, type/cut/cutTo/q (filtro), fm [relación, profundidad, caída], vib [Hz, profundidad], room
    function tone(t, o) {
      const s = c.createOscillator(), end = t + Math.max(o.d, o.hold || 0) + 0.05; s.type = o.wave || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.in || o.d)); if (o.tune) s.detune.value = o.tune;
      for (const m of [o.fm && { f: o.f * o.fm[0], v: o.f * o.fm[1], d: o.fm[2] || o.d }, o.vib && { f: o.vib[0], v: o.vib[1] }]) { if (!m) continue; const x = c.createOscillator(), g = c.createGain(); x.frequency.value = m.f; g.gain.setValueAtTime(m.v, t); if (m.d) g.gain.exponentialRampToValueAtTime(0.01, t + m.d); x.connect(g); g.connect(s.frequency); x.start(t); x.stop(end); }
      through(s, t, o, shape(t, o)); s.start(t); s.stop(end);
    }
    function noise(t, o) { const s = c.createBufferSource(); s.buffer = o.pink ? pink : white; s.loop = true; through(s, t, o, shape(t, o)); s.start(t, Math.random() * 1.5); s.stop(t + Math.max(o.d, o.hold || 0) + 0.05); }
    return { c, tone, noise, white, pink };
  }

  // ------------------------------------------------ recetas
  const run = (k, t, notes, gap, o) => notes.forEach((f, i) => k.tone(t + i * gap, Object.assign({ f }, o)));
  const crackle = (k, t, F, v) => k.noise(t, { type: 'bandpass', cut: 1900, q: 0.8, v: v * F, d: 0.025 });
  const RECIPES = {
    // ---- baloncesto
    bounce: (k, t, F) => { const f = rnd(0.95, 1.05); k.tone(t, { f: (120 + 60 * F) * f, to: 52, in: 0.07, v: 0.1 + 0.34 * F, d: 0.09 + 0.09 * F }); k.tone(t, { f: 310 * f, to: 190, wave: 'triangle', v: 0.05 * F, d: 0.05 }); k.noise(t, { type: 'lowpass', cut: 500 + 1500 * F, v: 0.03 + 0.15 * F * F, d: 0.035 }); },
    dribble: (k, t, F) => { const f = rnd(0.94, 1.06); k.tone(t, { f: 138 * f, to: 58, in: 0.06, v: 0.17 * F, d: 0.1 }); k.noise(t, { type: 'lowpass', cut: 1300, v: 0.05 * F, d: 0.025 }); },
    rim_clank: (k, t, F) => { const f = rnd(0.94, 1.06); k.tone(t, { f: 410 * f, fm: [2.76, 2.4, 0.16], v: 0.13 * F, d: 0.42, room: 0.35 }); k.tone(t + 0.012, { f: 967 * f, fm: [1.41, 1.1, 0.1], v: 0.055 * F, d: 0.26 }); for (const g of [0.055, 0.098, 0.13]) k.tone(t + g, { f: 520 * f, fm: [2.76, 1.8, 0.05], v: 0.05 * F * (1 - g * 4), d: 0.08 }); crackle(k, t, F, 0.14); },
    board: (k, t, F) => { k.tone(t, { f: 205, to: 118, wave: 'triangle', v: 0.26 * F, d: 0.13, room: 0.25 }); k.tone(t, { f: 610, fm: [1.7, 0.6, 0.06], v: 0.06 * F, d: 0.12 }); crackle(k, t, F, 0.16); },
    swish: (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 6200, cutTo: 2300, q: 0.9, v: 0.34 * F, a: 0.02, d: 0.3, room: 0.2 }); k.noise(t + 0.07, { type: 'highpass', cut: 5200, v: 0.1 * F, a: 0.03, d: 0.2 }); },
    sneaker_squeak: (k, t, F) => { const f = rnd(1750, 2500); k.tone(t, { f, to: f * rnd(1.15, 1.4), in: 0.05, wave: 'triangle', vib: [rnd(70, 110), 170], v: 0.045 * F, a: 0.008, d: rnd(0.07, 0.11), type: 'bandpass', cut: 2600, q: 1.6 }); },
    buzzer: (k, t, F) => { for (const [f, v] of [[174, 1], [176.5, 0.9], [349, 0.45], [523, 0.2]]) k.tone(t, { f, wave: 'sawtooth', v: 0.1 * v * F, a: 0.012, hold: 0.95, d: 1.15, type: 'lowpass', cut: 2100, room: 0.5 }); },
    // ---- fútbol
    kick: (k, t, F) => { k.tone(t, { f: 150 + 50 * F, to: 42, in: 0.1, v: 0.16 + 0.42 * F, d: 0.12 + 0.12 * F }); k.noise(t, { type: 'bandpass', cut: 1500 + 1700 * F, q: 0.7, v: 0.1 + 0.3 * F, d: 0.03 }); k.tone(t, { f: 420, to: 180, wave: 'triangle', v: 0.09 * F, d: 0.05 }); if (F > 0.7) k.noise(t + 0.03, { type: 'bandpass', cut: 900, cutTo: 2600, q: 0.8, v: 0.07 * F, a: 0.05, d: 0.25 }); },
    goal_horn: (k, t, F) => { for (const [at, len] of [[0, 0.42], [0.5, 1.45]]) for (const [f, tune, v] of [[116.5, -7, 1], [116.5, 8, 1], [174.6, 4, 0.8], [233.1, -5, 0.7], [293.7, 3, 0.4]]) k.tone(t + at, { f: f * 0.94, to: f, in: 0.07, tune, wave: 'sawtooth', v: 0.075 * v * F, a: 0.03, hold: len, d: len + 0.25, type: 'lowpass', cut: 900, cutTo: 2300, cutIn: 0.12, room: 0.6 }); },
    whistle: (k, t, F, o) => { for (const [at, len] of o.end ? [[0, 0.2], [0.32, 0.2], [0.64, 0.95]] : [[0, 0.42]]) { k.tone(t + at, { f: 2280, to: 2420, in: 0.05, wave: 'triangle', vib: [37, 190], v: 0.085 * F, a: 0.012, hold: len, d: len + 0.07, room: 0.4 }); k.tone(t + at, { f: 2790, vib: [37, 230], v: 0.04 * F, a: 0.012, hold: len, d: len + 0.07 }); k.noise(t + at, { type: 'bandpass', cut: 2600, q: 3, v: 0.06 * F, a: 0.01, hold: len, d: len + 0.06 }); } },
    tackle: (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 700, cutTo: 2600, q: 1, v: 0.16 * F, a: 0.05, d: 0.13 }); k.tone(t + 0.07, { f: 190, to: 60, v: 0.34 * F, d: 0.14 }); k.noise(t + 0.07, { type: 'lowpass', cut: 1500, v: 0.2 * F, d: 0.05 }); },
    // ---- robos, súper y golpes
    steal: (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 900, cutTo: 4200, q: 1.1, v: 0.2 * F, a: 0.04, d: 0.12 }); k.tone(t + 0.07, { f: 620, to: 1150, wave: 'triangle', v: 0.13 * F, d: 0.1 }); crackle(k, t + 0.07, F, 0.18); },
    super_charge: (k, t, F, o) => { const s = clamp(+o.release || 0.9, 0.3, 3), up = Math.min(s, 1.5), t0 = t + s - up; k.tone(t0, { f: 110, to: 880, in: up, wave: 'sawtooth', v: 0.075 * F, a: up * 0.8, d: up + 0.05, type: 'lowpass', cut: 400, cutTo: 5200, cutIn: up }); k.tone(t0, { f: 111, to: 1320, in: up, vib: [9, 14], v: 0.045 * F, a: up * 0.7, d: up + 0.05 }); k.noise(t0, { type: 'bandpass', cut: 500, cutTo: 6000, q: 2, v: 0.08 * F, a: up * 0.9, d: up + 0.04 }); k.tone(t, { f: 220, to: 330, wave: 'triangle', v: 0.13 * F, d: 0.3, room: 0.4 }); RECIPES.super_release(k, t + s, F, o); },
    super_release: (k, t, F) => { k.tone(t, { f: 190, to: 31, in: 0.4, v: 0.55 * F, d: 0.75 }); k.noise(t, { type: 'lowpass', cut: 3800, cutTo: 300, v: 0.24 * F, d: 0.4, room: 0.4 }); run(k, t + 0.05, [1047, 1319, 1568, 2093, 2637], 0.05, { wave: 'triangle', v: 0.06 * F, d: 0.24, room: 0.5 }); },
    block: (k, t, F) => { k.tone(t, { f: 210, to: 62, wave: 'triangle', v: 0.32 * F, d: 0.16 }); k.noise(t, { type: 'bandpass', cut: 1200, q: 0.6, v: 0.26 * F, d: 0.07, room: 0.3 }); },
    smack: (k, t, F) => { k.tone(t, { f: 150, to: 45, v: 0.42 * F, d: 0.17 }); k.noise(t, { type: 'bandpass', cut: 1700, q: 0.6, v: 0.34 * F, d: 0.06 }); },
    slam: (k, t, F) => { k.tone(t, { f: 105, to: 30, in: 0.25, v: 0.55 * F, d: 0.55 }); k.noise(t, { type: 'lowpass', cut: 1300, cutTo: 250, v: 0.34 * F, d: 0.26 }); RECIPES.rim_clank(k, t + 0.01, 0.8 * F); },
    crash: (k, t, F) => { k.tone(t, { f: 120, to: 38, v: 0.18 + 0.32 * F, d: 0.24 }); k.noise(t, { type: 'bandpass', cut: 2400, cutTo: 700, q: 0.6, v: 0.12 + 0.28 * F, d: 0.16 + 0.12 * F }); k.tone(t, { f: rnd(300, 380), fm: [3.13, 3, 0.12], v: 0.09 * F, d: 0.24 }); },
    dash: (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 700, cutTo: 2100, q: 0.9, v: 0.15 * F, a: 0.04, d: 0.18 }); RECIPES.sneaker_squeak(k, t, 0.7 * F); },
    jump: (k, t, F) => { k.tone(t, { f: 230, to: 400, v: 0.045 * F, d: 0.09 }); k.noise(t, { type: 'bandpass', cut: 1100, v: 0.04 * F, d: 0.05 }); },
    shot: (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 1500, cutTo: 3000, q: 1, v: 0.075 * F, a: 0.02, d: 0.13 }); k.tone(t, { f: 390, to: 560, v: 0.035 * F, d: 0.09 }); },
    fake: (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 1800, cutTo: 900, q: 1, v: 0.07 * F, d: 0.09 }); }, pick: (k, t, F) => { k.tone(t, { f: 190, to: 130, v: 0.09 * F, d: 0.06 }); k.noise(t, { type: 'lowpass', cut: 1400, v: 0.04 * F, d: 0.02 }); },
    whoosh: (k, t, F) => k.noise(t, { type: 'bandpass', cut: 500, cutTo: 2400, q: 0.9, v: 0.26 * F, a: 0.08, d: 0.3 }),
    fire: (k, t, F) => { k.noise(t, { type: 'lowpass', cut: 300, cutTo: 2600, v: 0.4 * F, a: 0.16, d: 0.55, room: 0.3 }); for (let i = 0; i < 7; i++) crackle(k, t + 0.12 + i * rnd(0.04, 0.08), F, 0.13); k.tone(t, { f: 92, to: 240, in: 0.4, v: 0.16 * F, d: 0.5 }); },
    // ---- marcador y avisos
    'score-two': (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 5200, cutTo: 2200, q: 0.9, v: 0.12 * F, a: 0.01, d: 0.22 }); k.tone(t, { f: 120, to: 52, v: 0.24 * F, d: 0.22 }); run(k, t + 0.03, [523, 784], 0.085, { wave: 'triangle', v: 0.11 * F, d: 0.26, room: 0.4 }); },
    'score-three': (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 6000, cutTo: 2400, q: 0.9, v: 0.14 * F, a: 0.01, d: 0.24 }); k.tone(t, { f: 130, to: 48, v: 0.28 * F, d: 0.26 }); run(k, t + 0.02, [659, 784, 988, 1319], 0.07, { wave: 'triangle', v: 0.1 * F, d: 0.3, room: 0.5 }); },
    'score-dunk': (k, t, F) => { k.tone(t, { f: 98, to: 36, wave: 'sawtooth', v: 0.2 * F, d: 0.35, type: 'lowpass', cut: 700 }); run(k, t + 0.08, [392, 587, 784], 0.045, { wave: 'sawtooth', v: 0.05 * F, d: 0.3, type: 'lowpass', cut: 2600, room: 0.5 }); },
    score: (k, t, F) => run(k, t, [659, 988], 0.09, { wave: 'triangle', v: 0.12 * F, d: 0.24, room: 0.3 }),
    beep: (k, t, F) => k.tone(t, { f: 587, wave: 'square', v: 0.075 * F, hold: 0.09, d: 0.16, type: 'lowpass', cut: 2400, room: 0.3 }),
    go: (k, t, F) => { for (const f of [1175, 587]) k.tone(t, { f, wave: 'square', v: 0.055 * F, hold: 0.28, d: 0.45, type: 'lowpass', cut: 3200, room: 0.4 }); },
    win: (k, t, F) => { run(k, t, [523, 659, 784, 1047], 0.12, { wave: 'sawtooth', v: 0.06 * F, d: 0.34, type: 'lowpass', cut: 2800, room: 0.5 }); for (const f of [523, 659, 784, 1047]) k.tone(t + 0.5, { f, wave: 'triangle', v: 0.065 * F, a: 0.01, hold: 0.35, d: 1, room: 0.5 }); },
    lose: (k, t, F) => run(k, t, [392, 349, 311, 262], 0.17, { wave: 'triangle', v: 0.12 * F, d: 0.36, room: 0.5 }),
    level: (k, t, F) => run(k, t, [523, 659, 784, 1047, 1319], 0.065, { wave: 'triangle', v: 0.11 * F, d: 0.26, room: 0.5 }),
    coin: (k, t, F, o) => { const up = 2 ** (Math.min(14, (o && o.step) || 0) / 12); k.tone(t, { f: 988 * up, wave: 'square', v: 0.045 * F, d: 0.08, type: 'lowpass', cut: 5000 }); k.tone(t + 0.07, { f: 1319 * up, wave: 'square', v: 0.045 * F, d: 0.26, type: 'lowpass', cut: 5000, room: 0.3 }); },
    heart: (k, t, F) => { k.tone(t, { f: 72, to: 40, v: 0.5 * F, d: 0.17 }); k.tone(t + 0.15, { f: 60, to: 34, v: 0.38 * F, d: 0.2 }); },
    door: (k, t, F) => { k.noise(t, { type: 'lowpass', cut: 200, cutTo: 900, v: 0.2 * F, a: 0.2, d: 0.7 }); k.tone(t, { f: 70, to: 50, wave: 'sawtooth', v: 0.08 * F, d: 0.6, type: 'lowpass', cut: 400 }); },
    emote: (k, t, F) => k.tone(t, { f: 660, to: 1050, v: 0.1 * F, d: 0.09 }),
    zap: (k, t, F) => { k.tone(t, { f: 1500, to: 140, wave: 'sawtooth', v: 0.09 * F, d: 0.24, type: 'lowpass', cut: 4200 }); k.noise(t, { type: 'highpass', cut: 3500, v: 0.12 * F, d: 0.13 }); },
    boing: (k, t, F) => k.tone(t, { f: 160, to: 560, vib: [24, 45], v: 0.24 * F, d: 0.32 }),
    boom: (k, t, F) => { k.tone(t, { f: 105, to: 28, in: 0.45, v: 0.58 * F, d: 0.8 }); k.noise(t, { type: 'lowpass', cut: 1100, cutTo: 150, v: 0.4 * F, d: 0.55, room: 0.4 }); },
    warn: (k, t, F) => { for (const g of [0, 0.15]) k.tone(t + g, { f: 740, wave: 'square', v: 0.055 * F, hold: 0.07, d: 0.12, type: 'lowpass', cut: 2600 }); },
    growl: (k, t, F) => { k.tone(t, { f: 95, to: 46, wave: 'sawtooth', vib: [27, 12], v: 0.24 * F, d: 0.85, type: 'lowpass', cut: 700 }); k.noise(t, { type: 'lowpass', cut: 500, v: 0.14 * F, d: 0.6 }); },
    // ---- carreras
    slipstream: (k, t, F) => { k.noise(t, { type: 'bandpass', cut: 1100, cutTo: 4800, cutIn: 0.5, q: 3, v: 0.12 * F, a: 0.25, d: 0.75 }); for (const f of [1319, 1976, 2637]) k.tone(t + 0.08, { f, to: f * 1.06, vib: [7, 14], v: 0.014 * F, a: 0.2, d: 0.7, room: 0.6 }); },
    wrong_way: (k, t, F) => { for (const g of [0, 0.24]) k.tone(t + g, { f: 494, wave: 'triangle', v: 0.13 * F, a: 0.01, hold: 0.1, d: 0.2 }); },
    // ---- menús
    ui_click: (k, t, F) => { k.tone(t, { f: 880, to: 560, wave: 'triangle', v: 0.085 * F, d: 0.05 }); k.noise(t, { type: 'highpass', cut: 3200, v: 0.045 * F, d: 0.014 }); },
    switch: (k, t, F, o) => { const [a, b] = o.up ? [520, 820] : [620, 400]; k.tone(t, { f: a, wave: 'triangle', v: 0.09 * F, d: 0.045 }); k.tone(t + 0.055, { f: b, wave: 'triangle', v: 0.1 * F, d: 0.08 }); },
    ui_hover: (k, t, F) => k.tone(t, { f: 1250, v: 0.014 * F, d: 0.035 }),
    open: (k, t, F) => { k.tone(t, { f: 440, to: 740, wave: 'triangle', v: 0.075 * F, d: 0.1 }); k.noise(t, { type: 'bandpass', cut: 1600, cutTo: 4000, v: 0.05 * F, a: 0.02, d: 0.13 }); },
  };
  const ALIAS = { rim: 'rim_clank', squeak: 'sneaker_squeak', buzz: 'buzzer', super: 'super_release', ui: 'ui_click' };
  const REST = { ui_hover: 0.05, sneaker_squeak: 0.12, slipstream: 1.6, rim_clank: 0.07, score: 0.09, whistle: 0.4 }; // segundos mínimos entre dos iguales

  // ------------------------------------------------ arranque: el navegador solo deja sonar tras el primer toque o tecla
  function unlock() {
    const AC = root.AudioContext || root.webkitAudioContext; if (!ctx) { if (!AC) return false; try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = null; return false; }
      main = ctx.createDynamicsCompressor(); main.threshold.value = -9; main.ratio.value = 8; main.attack.value = 0.004; main.release.value = 0.16; main.connect(ctx.destination); // tope: muchos sonidos a la vez no saturan
      sfxBus = ctx.createGain(); musicBus = ctx.createGain(); sfxBus.gain.value = musicBus.gain.value = 0; sfxBus.connect(main); musicBus.connect(main); kit = makeKit(ctx, sfxBus); levels(); }
    if (ctx.state !== 'running' && ctx.state !== 'closed' && !(root.document && root.document.hidden)) { const p = ctx.resume(); if (p && p.catch) p.catch(() => { /* se reintenta con el siguiente toque */ }); }
    return true;
  }
  function levels() { if (!ctx) return; for (const [bus, v] of [[sfxBus, volume], [musicBus, musicVolume]]) { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(muted ? 0 : v, ctx.currentTime, 0.015); } }
  const live = () => ctx && kit && ctx.state === 'running' && !muted && volume > 0;

  function play(name, o) {
    name = ALIAS[name] || name; const make = RECIPES[name]; if (!make || !live()) return false;
    o = typeof o === 'number' ? { force: o } : o || {}; const now = ctx.currentTime, F = clamp(o.force == null ? 1 : +o.force || 0, 0, 1.5); if (!F || now - (last[name] || -9) < (REST[name] || 0.02)) return false;
    last[name] = now; make(kit, now + 0.002, F, o); return true;
  }

  // ------------------------------------------------ motor de carreras: suena mientras se llame a updateEngine
  const GEARS = [[0, 0.16], [0.12, 0.31], [0.24, 0.47], [0.38, 0.65], [0.53, 1.04]];
  function makeEngine(c, k, dest) {
    const out = c.createGain(), cut = c.createBiquadFilter(), body = c.createGain(); out.gain.value = 0; out.connect(dest); cut.type = 'lowpass'; cut.frequency.value = 400; cut.Q.value = 1.6; body.gain.value = 0.2; cut.connect(body); body.connect(out); const all = [];
    const osc = [['sawtooth', 1, 0.45, 0], ['sawtooth', 1, 0.3, 9], ['square', 0.5, 0.34, 0], ['triangle', 2, 0.2, -5]].map(([w, r, v, tune]) => { const o = c.createOscillator(), g = c.createGain(); o.type = w; o.detune.value = tune; o.frequency.value = 48 * r; g.gain.value = v; o.connect(g); g.connect(cut); o.start(); all.push(o); return { o, r }; });
    const hiss = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = k.white; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(0, Math.random()); all.push(s); return { b, g }; };
    const jet = c.createOscillator(), jetG = c.createGain(); jet.type = 'sine'; jet.frequency.value = 320; jetG.gain.value = 0; jet.connect(jetG); jetG.connect(out); jet.start(); all.push(jet);
    return { c, out, cut, osc, all, jet, jetG, gear: 0, wind: hiss('bandpass', 700, 0.5), tyre: hiss('bandpass', 1350, 6), tyre2: hiss('bandpass', 2150, 9), rain: hiss('highpass', 2600, 0.4), turbo: hiss('bandpass', 500, 1.1) };
  }
  // speedRatio 0-1 (1 = tope con nitro) · isDrifting sí/no o cuánto (0-1) · isNitro sí/no · extra: { gas, wet, level }
  function drive(e, speedRatio, isDrifting, isNitro, extra) {
    const x = extra || {}, t = e.c.currentTime, set = (p, v, s) => p.setTargetAtTime(v, t, s || 0.05), r = clamp(speedRatio || 0, 0, 1.04), skid = clamp(+isDrifting || 0, 0, 1), gas = x.gas == null ? true : x.gas, fast = r * r;
    while (e.gear < 4 && r > GEARS[e.gear][1]) e.gear++; while (e.gear > 0 && r < GEARS[e.gear][0]) e.gear--; // sube y baja de marcha en puntos distintos: no tiembla entre dos
    const [lo, hi] = GEARS[e.gear], rev = clamp((r - lo) / (hi - lo), 0, 1), f = 44 + rev * 92 + e.gear * 7 + (isNitro ? 16 : 0);
    for (const o of e.osc) set(o.o.frequency, f * o.r); set(e.cut.frequency, 300 + rev * 900 + r * 700 + (gas ? 800 : 0) + (isNitro ? 1000 : 0));
    set(e.wind.g.gain, fast * 0.13); set(e.wind.b.frequency, 500 + r * 900); set(e.tyre.g.gain, skid * 0.34, 0.09); set(e.tyre2.g.gain, skid * 0.2, 0.09); set(e.tyre.b.frequency, 1150 + r * 500 + Math.sin(t * 23) * 60); set(e.rain.g.gain, x.wet ? 0.035 : 0, 0.3);
    set(e.turbo.g.gain, isNitro ? 0.2 : 0, isNitro ? 0.18 : 0.12); set(e.turbo.b.frequency, isNitro ? 3400 : 450, isNitro ? 0.55 : 0.2); set(e.jetG.gain, isNitro ? 0.028 : 0, isNitro ? 0.3 : 0.1); set(e.jet.frequency, isNitro ? 1700 : 320, isNitro ? 0.6 : 0.25);
    set(e.out.gain, (x.level == null ? 0.5 : x.level) * (gas ? 0.9 : 0.6), 0.06);
  }
  function updateEngine(speedRatio, isDrifting, isNitro, extra) { if (!ctx || !kit || ctx.state !== 'running') return; if (!engine) engine = makeEngine(ctx, kit, sfxBus); drive(engine, speedRatio, isDrifting, isNitro, extra); }
  function stopEngine() { const e = engine; engine = null; if (!e) return; const t = ctx.currentTime; e.out.gain.cancelScheduledValues(t); e.out.gain.setTargetAtTime(0, t, 0.05); for (const s of e.all) s.stop(t + 0.4); setTimeout(() => e.out.disconnect(), 600); }

  // Para medir y probar sin altavoz: devuelve el sonido ya hecho.
  async function render(name, o, secs) {
    const c = new root.OfflineAudioContext(1, Math.ceil(44100 * (secs || 2.5)), 44100), k = makeKit(c, c.destination);
    if (name === 'engine') { const e = makeEngine(c, k, c.destination); drive(e, o.speed, o.drift, o.nitro, { level: 0.5 }); } else RECIPES[ALIAS[name] || name](k, 0.01, o && o.force != null ? o.force : 1, o || {});
    return (await c.startRendering()).getChannelData(0);
  }

  const SoundFX = { play, unlock, updateEngine, stopEngine, render, names: Object.keys(RECIPES), has: (n) => !!RECIPES[ALIAS[n] || n],
    setVolume(v) { volume = clamp(+v || 0, 0, 1); levels(); }, setMusicVolume(v) { musicVolume = clamp(+v || 0, 0, 1); levels(); }, setMuted(m) { muted = !!m; levels(); },
    get context() { return ctx; }, get music() { return musicBus; }, get state() { return { ctx: ctx ? ctx.state : 'none', volume, musicVolume, muted, engine: !!engine }; } };
  if (root.document) {
    const later = () => { if (!brew.step()) (root.requestIdleCallback ? root.requestIdleCallback(later, { timeout: 300 }) : setTimeout(later, 20)); }; root.addEventListener('load', () => setTimeout(later, 600));
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) root.addEventListener(ev, () => { if (!ctx || ctx.state !== 'running') unlock(); }, { capture: true, passive: true });
    root.document.addEventListener('visibilitychange', () => { if (!ctx) return; if (root.document.hidden) ctx.suspend().catch(() => {}); else unlock(); }); // otra pestaña o el móvil bloqueado: silencio
  }
  root.SoundFX = SoundFX;
})(typeof window === 'undefined' ? globalThis : window);
