/* La primera vez que juegas a cada deporte salen unas frases cortas, de una en una y en el momento en que sirven.
   En cuanto haces lo que dicen se van, y no vuelven a salir nunca en este aparato. */
(function () {
  'use strict';
  const { app, $ } = Game, KEY = 'hoopstars.primeravez', touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), WAIT = 9;
  let seen = {}; try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); if (v && typeof v === 'object') seen = v; } catch (e) { /* de cero */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* sin guardar */ } };
  const key = (k, word, set) => (touch ? '<b class="in-key">' + word + '</b>' : '<kbd class="in-key" translate="no">' + Controls.first(set || 'ball', k) + '</kbd>');
  const arrows = () => (touch ? key('', 'el mando') : ['l', 'r', 'u', 'd'].map((k) => key(k)).join(' '));
  // when: si ahora viene a cuento · done: ya lo ha hecho · btn: botón del móvil que se ilumina · pc: solo con teclado
  const mine = (q) => q.s.b && q.s.b.owner === q.you, LIST = {
    basketball: [
      { text: () => 'Mantén ' + key('u', 'TIRO') + ' y suelta en lo verde', btn: 'u', when: (q) => q.s.b.h === q.you, done: (q) => q.in.u },
      { text: () => 'Pégate a tu rival y pulsa ' + key('x', 'ROBAR'), btn: 'x', when: (q) => q.s.b.h >= 0 && q.s.b.h !== q.you, done: (q) => q.in.x },
    ],
    football: [
      { text: () => 'Muévete por todo el campo con ' + arrows(), btn: 'pad', when: () => true, done: (q) => q.moved > 1 },
      { text: () => 'Corre hacia la portería rival y pulsa ' + key('c', 'CHUTAR'), btn: 'c', when: mine, done: (q) => q.in.c },
      { text: () => 'Acércate a quien lleva el balón y pulsa ' + key('x', 'ROBAR'), btn: 'x', when: (q) => q.s.b.owner >= 0 && q.s.p[q.s.b.owner] && q.s.p[q.s.b.owner].side !== q.s.p[q.you].side, done: (q) => q.in.x },
      { text: () => 'Mueve a tu portero con ' + key('w') + ' y ' + key('s'), pc: 1, when: (q) => !mine(q), done: (q) => q.in.keeperUp || q.in.keeperDown },
    ],
    volley: [
      { text: () => 'Ponte debajo del balón y lo recibes sin pulsar nada', btn: 'pad', when: () => true, done: (q) => q.moved > 1.4 },
      { text: () => 'Cuando el balón esté alto, pulsa ' + key('c', 'REMATAR'), btn: 'c', when: () => true, done: (q) => q.in.c },
      { text: () => 'Con ' + key('x', 'COLOCAR') + ' la dejas alta junto a la red, para rematar después', btn: 'x', when: () => true, done: (q) => q.in.x },
    ],
    turbo: [
      { text: () => 'Empuja el balón hasta la portería del otro lado', btn: 'pad', when: () => true, done: (q) => q.moved > 1.4 },
      { text: () => 'Salta con ' + key('u', 'SALTAR') + '. Púlsalo otra vez en el aire para el segundo salto', btn: 'c', when: () => true, done: (q) => q.in.u || (touch && q.in.c) },
      { text: () => 'Mantén ' + key('z', 'TURBO') + ' para ir más rápido y volar', btn: 'x', when: () => true, done: (q) => q.in.z || (touch && q.in.x) },
    ],
    race: [
      { text: () => 'Frena un poco antes de las curvas cerradas: ' + key('brake', 'FRENO', 'race'), when: (q) => q.t > 5, done: (q) => q.in.brake },
      { text: () => 'Mantén ' + key('drift', 'DERRAPE', 'race') + ' mientras giras para derrapar y cargar nitro', when: (q) => q.t > 10, done: (q) => q.in.drift },
      { text: () => 'Suelta el nitro con ' + key('nitro', 'NITRO', 'race'), when: (q) => q.t > 15, done: (q) => q.in.nitro },
    ],
  };
  let now = null, up = 0, gap = 0, q = { moved: 0 }, was = '';
  const el = () => $('#firstTip');
  function show(tip) {
    now = tip; up = 0; document.querySelectorAll('#touch .hint').forEach((b) => b.classList.remove('hint')); let d = el(); if (!tip) { if (d) d.classList.add('hidden'); return; }
    const home = $(app.screen === 'race' ? '#race' : '#stage'); if (!d) { d = document.createElement('div'); d.id = 'firstTip'; d.setAttribute('role', 'status'); } if (d.parentNode !== home) home.appendChild(d); d.innerHTML = tip.text(); d.classList.remove('hidden');
    const sport = was === 'basketball' ? 'basketball' : was, b = !tip.btn || was === 'race' ? null : tip.btn === 'pad' ? $('#touch .pad') : document.querySelector('#touch .' + sport + '-only[data-k="' + tip.btn + '"]'); if (b) b.classList.add('hint');
  }
  // Se llama en cada fotograma. `s`: el partido que se ve, `input`: lo que está pulsado.
  function tick(sport, s, you, input, dt) {
    const list = LIST[sport]; let at = seen[sport] | 0; if (!list || at >= list.length || !(you >= 0)) return; if (sport === 'basketball' && (app.progress.tuto || app.shop.stats.matches > 2)) return;
    if (was !== sport) { was = sport; q = { moved: 0 }; gap = 1; now = null; } const live = sport === 'race' ? s.ph === 'go' : s.ph === 'play' && !s.pn && !s.sp && !s.su && !s.cn; if (!live) { if (now) show(null); return; }
    q.s = s; q.you = you; q.in = input; q.t = s.t || 0; if (input.l || input.r || input.u || input.d) q.moved += dt; const next = () => { seen[sport] = ++at; save(); if (now) show(null); gap = 1.4; };
    while (at < list.length && list[at].pc && touch) next(); const tip = list[at]; if (!tip) return;
    if (now !== tip) { gap -= dt; if (gap <= 0 && tip.when(q)) show(tip); return; }
    up += dt; if ((up > 0.6 && tip.done(q)) || up > WAIT) next(); else if (up > 2.5 && !tip.when(q)) show(null);
  }
  Game.onLeave.push(() => { now = null; was = ''; }); // el cartel lo quita intro.js, que usa el mismo
  window.Tips = { tick, LIST };
})();
