/* Movimiento de la interfaz: botones que rebotan, tarjetas en cascada, ventanas que se encogen al cerrar, cosas que vuelan…
   Solo mueve, gira y cambia la opacidad (lo hace la gráfica), nunca bloquea un toque y se apaga si el aparato pide menos movimiento o va justo. */
(function () {
  'use strict';
  const R = window.R, calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), can = typeof Element !== 'undefined' && !!Element.prototype.animate;
  const on = () => !calm && can && !document.hidden, rich = () => on() && !(window.Light && Light.level === 0), $ = (s, el) => (el || document).querySelector(s), rnd = (a, b) => a + Math.random() * (b - a);
  const play = (el, frames, o) => { const a = el.animate(frames, typeof o === 'number' ? { duration: o, easing: 'ease-out' } : o); a.oncancel = () => {}; return a; };
  const add = (cls, html) => { const el = document.createElement('div'); el.className = cls; el.setAttribute('aria-hidden', 'true'); el.innerHTML = html || ''; document.body.appendChild(el); return el; };
  const gone = (el, a) => { const end = () => el.remove(); a.onfinish = a.oncancel = end; };

  // ---- botones: se hunden con el dedo (CSS) y al soltar rebotan
  const BTN = 'button, a.btn, [role="button"], [role="tab"]', FIXED = '#touch, #rcTouch, .cl-edit';
  document.addEventListener('pointerup', (e) => { const b = e.target.closest && e.target.closest(BTN); if (!b || !on() || b.disabled || b.closest(FIXED)) return; play(b, { scale: [0.95, 1.045, 0.985, 1] }, { duration: 300, easing: 'ease-out' }); }, { passive: true });
  // ---- interruptores: clic de subida o de bajada
  document.addEventListener('change', (e) => { if (e.target.type === 'checkbox' && e.target.closest('.switch-row')) R.sfx('switch', { up: e.target.checked }); });

  // ---- entrar en una pantalla: lo que se repite (tarjetas, filas) aparece en cascada
  function groups(root) { // las listas de la pantalla: lo primero que tenga tres o más piezas iguales de un buen tamaño
    const out = [], look = (el, deep) => { const kids = [...el.children].filter((c) => c.offsetWidth > 70 && c.offsetHeight > 34); if (kids.length >= 3 && kids.filter((c) => c.tagName === kids[0].tagName && c.classList[0] === kids[0].classList[0]).length >= 3) { out.push(kids); return; } if (deep < 5) for (const c of kids.slice(0, 8)) look(c, deep + 1); };
    look(root, 0); return out;
  }
  let last = 'play';
  function page(name) {
    const from = last, changed = name !== from; last = name; if (!changed || !on()) return; const root = $('[data-menu-section="' + name + '"]'); if (!root) return;
    document.documentElement.style.setProperty('--pg', name === 'play' ? '-34px' : '34px'); if (name === 'play') return;
    requestAnimationFrame(() => { if (last !== name || !rich()) return; let n = 0; for (const kids of groups(root)) for (const el of kids) { if (n > 15 || el.getBoundingClientRect().top > innerHeight) break; play(el, [{ opacity: 0, translate: '0 26px', scale: 0.94 }, { opacity: 1, translate: '0 -3px', scale: 1.01, offset: 0.7 }, { opacity: 1, translate: '0 0', scale: 1 }], { duration: 340, delay: Math.min(420, n++ * 34), easing: 'ease-out', fill: 'backwards' }); } count(root); });
  }
  // ---- números que suben contando. Si alguien cambia el texto mientras tanto, manda lo nuevo.
  function count(root) {
    if (!on()) return; const all = [...root.querySelectorAll('b, strong, [data-count]')].filter((el) => !el.children.length && /^\d{2,6}$/.test(el.textContent.trim()) && el.offsetParent && !el.closest('button, label, td, a, [translate="no"], .end-card, .lb-coins')).slice(0, 14);
    for (const el of all) { const to = +el.textContent, t0 = performance.now(); let mine = el.textContent; const step = () => { if (!el.isConnected || el.textContent !== mine) return; const u = Math.min(1, (performance.now() - t0) / 650); mine = el.textContent = String(Math.round(to * (1 - (1 - u) ** 3))); if (u < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  }

  // ---- ventanas: se abren con bote (CSS) y se cierran encogiéndose. Lo que se encoge es lo que había, ya sin servir para nada.
  function shut(modal) {
    const p = modal.querySelector(':scope > .panel'); if (!p || !on() || modal.classList.contains('hidden')) return; const old = $('.j-gone'); if (old) old.remove();
    const b = p.getBoundingClientRect(); if (!b.width) return; const box = add('j-gone'); box.inert = true; p.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id')); p.querySelectorAll('[aria-live], [role]').forEach((el) => { el.removeAttribute('aria-live'); el.removeAttribute('role'); });
    Object.assign(p.style, { position: 'fixed', left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', margin: 0, maxWidth: 'none', maxHeight: 'none', animation: 'none' }); box.appendChild(p); gone(box, play(p, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.82, translate: '0 14px' }], { duration: 150, easing: 'ease-in', fill: 'forwards' }));
  }

  // ---- portada: cada icono hace su gesto al pasar por encima y, de vez en cuando, uno solo
  let wink = 0; setInterval(() => { if (!rich() || !document.body.classList.contains('live-home')) return; const all = [...document.querySelectorAll('.lb-btn:not(.hidden)')].filter((b) => b.offsetParent); if (!all.length) return; const b = all[wink++ % all.length]; b.classList.add('wink'); setTimeout(() => b.classList.remove('wink'), 950); }, 5200);
  // ---- cambiar de deporte: la tarjeta da la vuelta y su balón cruza la pantalla
  function sport(id) {
    if (!rich()) return; const c = $('#lbSport canvas'); if (c) play(c, { transform: ['perspective(400px) rotateY(0)', 'perspective(400px) rotateY(360deg)'] }, { duration: 620, easing: 'cubic-bezier(.3,1.2,.5,1)' });
    const el = add('j-ball', window.Detail ? Detail.ball(id) : ''), w = innerWidth, y = innerHeight * 0.62, hop = Math.min(150, innerHeight * 0.2), f = [], N = 6; el.dataset.sport = id;
    for (let i = 0; i <= N; i++) { const low = i % 2 === 0, far = w * i / N, fast = id === 'race'; f.push({ transform: 'translate(' + (-90 + far * 1.15) + 'px,' + (fast ? y + hop * 0.3 : low ? y + hop * 0.3 : y - hop * (1 - i / N * 0.6)) + 'px) rotate(' + i * 170 + 'deg)', easing: fast ? 'linear' : low ? 'cubic-bezier(.2,.6,.5,1)' : 'cubic-bezier(.5,0,.8,.4)' }); }
    gone(el, play(el, f, { duration: 1050, fill: 'both' })); R.sfx('whoosh', 0.6);
  }

  // ---- cosas que vuelan de un sitio a otro. `from` y `to`: elementos o rectángulos; `what`: dibujo, lienzo o imagen.
  const rect = (q) => (q && q.getBoundingClientRect ? q.getBoundingClientRect() : q);
  function fly(what, from, to, done) {
    const a = rect(from), b = rect(to), end = () => { if (done) done(); }; if (!on() || !a || !b || !a.width || !b.width) return end();
    const el = add('j-fly', typeof what === 'string' ? what : ''), s = Math.max(46, Math.min(150, a.width)); if (typeof what !== 'string' && what) { const c = document.createElement('canvas'); c.width = what.width || 1; c.height = what.height || 1; try { c.getContext('2d').drawImage(what, 0, 0); } catch (e) { /* sin dibujo */ } el.appendChild(c); } el.style.width = el.style.height = s + 'px';
    const x0 = a.left + a.width / 2 - s / 2, y0 = a.top + a.height / 2 - s / 2, x1 = b.left + b.width / 2 - s / 2, y1 = b.top + b.height / 2 - s / 2, at = (x, y, k, r) => 'translate(' + x + 'px,' + y + 'px) scale(' + k + ') rotate(' + r + 'deg)'; let sent = false; const once = () => { if (sent) return; sent = true; el.remove(); end(); };
    const m = play(el, [{ transform: at(x0, y0, 1, 0), opacity: 1 }, { transform: at((x0 + x1) / 2, Math.min(y0, y1) - 70, 1.15, 200), opacity: 1, offset: 0.5 }, { transform: at(x1, y1, 0.45, 360), opacity: 0.9 }], { duration: 620, easing: 'cubic-bezier(.45,.05,.5,1)', fill: 'both' }); m.onfinish = m.oncancel = once; setTimeout(once, 900);
  }
  // Salta en trozos: para casillas que se rompen y barras que revientan.
  function burst(el, color, n) {
    const b = rect(el); if (!rich() || !b || !b.width) return; const x = b.left + b.width / 2, y = b.top + b.height / 2;
    for (let i = 0; i < (n || 12); i++) { const p = add('j-bit'), a = Math.PI * 2 * i / (n || 12) + rnd(-0.2, 0.2), r = rnd(50, 130), s = rnd(7, 15); p.style.cssText = 'width:' + s + 'px;height:' + s + 'px;background:' + (Array.isArray(color) ? color[i % color.length] : color || '#ffd34d'); gone(p, play(p, [{ transform: 'translate(' + x + 'px,' + y + 'px) rotate(0)', opacity: 1 }, { transform: 'translate(' + (x + Math.cos(a) * r) + 'px,' + (y + Math.sin(a) * r - 24) + 'px) rotate(' + rnd(90, 340) + 'deg)', opacity: 1, offset: 0.55 }, { transform: 'translate(' + (x + Math.cos(a) * r * 1.25) + 'px,' + (y + Math.sin(a) * r * 1.1 + 70) + 'px) rotate(' + rnd(300, 620) + 'deg)', opacity: 0 }], { duration: rnd(480, 760), easing: 'cubic-bezier(.2,.7,.5,1)', fill: 'both' })); }
  }
  const flame = (n) => '<i class="j-flame' + (n >= 10 ? ' blue' : n ? '' : ' off') + '" style="--s:' + Math.min(64, 22 + n * 3.4) + 'px" aria-hidden="true"></i>';
  const nope = (el) => { if (!el) return; R.sfx('warn', 0.7); if (on()) play(el, { translate: ['0', '-9px', '8px', '-6px', '4px', '0'] }, 360); };
  const pop = (el, k) => { if (el && on()) play(el, { scale: [1, k || 1.18, 1] }, 260); };

  // ---- cromos: se inclinan siguiendo el puntero, con el brillo al lado contrario
  let tilted = null;
  const flat = () => { if (!tilted) return; tilted.style.removeProperty('--rx'); tilted.style.removeProperty('--ry'); tilted.classList.remove('tilt'); tilted = null; };
  document.addEventListener('pointermove', (e) => { const c = e.target.closest && e.target.closest('.ck'); if (c !== tilted) flat(); if (!c || !rich()) return; tilted = c; const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; c.classList.add('tilt'); c.style.setProperty('--ry', ((x - 0.5) * 26).toFixed(1) + 'deg'); c.style.setProperty('--rx', ((0.5 - y) * 20).toFixed(1) + 'deg'); c.style.setProperty('--gx', (x * 100).toFixed(0) + '%'); c.style.setProperty('--gy', (y * 100).toFixed(0) + '%'); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(n, (e) => { if (e.pointerType !== 'mouse') flat(); }, { passive: true });

  window.Juice = { page, shut, count, sport, fly, burst, nope, pop, flame, play, add, groups, get on() { return on(); }, get rich() { return rich(); } };
})();
