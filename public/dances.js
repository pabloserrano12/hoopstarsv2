/* Bailes del lobby: con la B baila tu personaje, y si alguien ya está bailando te pones a su compás. Se compran en la tienda. */
(function () {
  'use strict';
  const { sin, cos, abs, min, max, floor, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (u) => u * u * (3 - 2 * u);
  const step = (b) => floor(b) + ease(clamp((b % 1) * 2.2, 0, 1)); // se mueve a golpes, uno por tiempo
  const saw = (b, n) => floor(b) % n, LONG = 24;
  // b: tiempos (dos por segundo). Manos [de cerca, de lejos], piernas, salto, inclinación y giro.
  const D = {
    palmas(b) { const c = abs(sin(b * PI)), s = sin(b * PI / 2); return { hands: [[6 + c * 24, -84], [-6 - c * 24 + 12, -84]], legs: [0.3 + s * 0.25, -0.3 + s * 0.25], bob: -abs(s) * 5, lean: s * 0.06 }; },
    pasito(b) { const s = sin(b * PI), q = sin(b * PI / 2); return { hands: [[27, -52 + s * 16], [-27, -52 - s * 16]], legs: [0.3 + s * 0.5, -0.3 + s * 0.5], bob: -abs(s) * 4, lean: q * 0.1, dx: q * 12 }; },
    ola(b) { const w = (k) => sin(b * PI - k); return { hands: [[32, -72 + w(0) * 34], [-32, -72 + w(1.9) * 34]], legs: [0.32, -0.32], bob: -abs(w(0.9)) * 4, lean: w(0.9) * 0.12, armsBack: w(0) < -0.7 }; },
    robot(b) { const i = saw(b, 4), P = [[[34, -72], [-30, -40]], [[34, -104], [-34, -72]], [[30, -40], [-34, -104]], [[34, -72], [-34, -72]]], k = ease(clamp((b % 1) * 4, 0, 1)), a = P[(i + 3) % 4], c = P[i], h = [0, 1].map((n) => [mix(a[n][0], c[n][0], k), mix(a[n][1], c[n][1], k)]); return { hands: h, legs: [0.22, -0.22], lean: (i % 2 ? 1 : -1) * 0.05 * k, bob: k < 1 ? -2 * sin(k * PI) : 0, armsBack: h[0][1] < -92 }; },
    molino(b) { const a = b * PI; return { hands: [[8 + cos(a) * 26, -78 + sin(a) * 30], [-8 + cos(a + PI) * 26, -78 + sin(a + PI) * 30]], legs: [0.35 + sin(a) * 0.2, -0.35 + sin(a) * 0.2], bob: -abs(sin(a)) * 6, lean: sin(a / 2) * 0.08, armsBack: sin(a) < -0.5 }; },
    disco(b) { const up = saw(b, 2) === 0, s = sin(b * PI); return { hands: up ? [[33, -116], [-22, -44]] : [[-14, -48], [-30, -50]], legs: [0.42, -0.25], bob: -abs(s) * 5, lean: up ? -0.08 : 0.08, armsBack: up }; },
    rana(b) { const u = b / 2 % 1, j = max(0, sin(u * PI * 2)), low = max(0, -sin(u * PI * 2)); return { hands: [[24 + j * 10, -50 - j * 66], [-24 - j * 10, -50 - j * 66]], legs: [0.35 + low * 0.45 + j * 0.3, -0.35 - low * 0.45 - j * 0.3], squat: low, bob: -j * 22, armsBack: j > 0.6 }; },
    peonza(b) { const q = b / 2, t = q % 4, spin = t > 2 ? ease((t - 2) / 2) * PI * 4 : 0, s = sin(b * PI); return { hands: spin ? [[34, -80], [-34, -80]] : [[20, -58 - abs(s) * 30], [-20, -58 - abs(s) * 30]], legs: [0.28, -0.28], bob: spin ? -6 : -abs(s) * 6, yaw: spin }; },
    marea(b) { const a = b * PI / 2, s = sin(a); return { hands: [[28, -66 - s * 40], [-28, -66 + s * 40]], legs: [0.4 + s * 0.25, -0.4 + s * 0.25], lean: s * 0.2, dx: s * 16, bob: -abs(cos(a)) * 5, armsBack: s > 0.6 }; },
    estrella(b) { const i = b % 8, s = sin(b * PI); if (i < 4) return { hands: [[24 + s * 8, -100 - abs(s) * 14], [-24 + s * 8, -100 - abs(s) * 14]], legs: [0.3 + s * 0.35, -0.3 + s * 0.35], bob: -abs(s) * 9, armsBack: true }; if (i < 6) { const u = (i - 4) / 2; return { hands: [[36, -112], [-36, -112]], legs: [0.7, -0.7], bob: -sin(u * PI) * 24, yaw: ease(u) * PI * 2, armsBack: true }; } const u = (i - 6) / 2; return { hands: [[30, -44], [-6, -112]], legs: [0.75, -0.3], squat: 0.5 * sin(u * PI), lean: -0.12, bob: 0 }; },
  };
  const pose = (k, u) => (D[k] ? D[k](max(0, u) * 2) : null);
  window.Dances = { IDS: Object.keys(D), pose, LONG };
  if (!window.Game) return;

  const { app, $, toast, R } = Game, now = () => performance.now() / 1000, on = new Map(); let told = '';
  const mine = () => (app.party ? app.party.you : 'me'), alive = (id) => { const d = on.get(id); if (d && now() - d.at > LONG + d.more) { on.delete(id); return null; } return d || null; };
  const at = (id) => { const d = alive(id); return d ? pose(d.k, now() - d.at) : null; };
  // Con quién se puede uno poner a bailar: el primero del grupo que esté bailando.
  const leader = () => (app.party ? app.party.members.find((m) => m.id !== app.party.you && alive(m.id)) : null);
  function start(id, k, lead) { const l = lead && alive(lead); on.set(id, { k, at: l ? l.at : now(), more: l ? now() - l.at : 0 }); }
  function toggle(id) { // id: con quién; sin él, con quien ya esté bailando
    const me = mine(); if (alive(me)) { on.delete(me); if (app.party) Game.send({ t: 'dance' }); return false; }
    const l = id ? app.party && app.party.members.find((m) => m.id === id && alive(m.id)) : leader(), k = l ? on.get(l.id).k : app.customization.dance;
    if (!k || !D[k]) { toast('Elige un baile en la tienda y pulsa B para bailar.'); Game.hidePanel(); Game.setMenuPage('player'); Game.shop.go('ball', 'dance'); return false; }
    start(me, k, l && l.id); R.sfx('ui'); if (app.party) Game.send({ t: 'dance', k, with: l ? l.id : 0 }); return true;
  }
  function net(m) {
    if (!app.party || m.id === app.party.you) return; if (!m.k || !D[m.k]) return void on.delete(m.id); start(m.id, m.k, m.with); const p = app.party.members.find((q) => q.id === m.id), key = app.party.code + m.id;
    if (p && !m.with && !alive(mine()) && told !== key && app.screen === 'menu') { told = key; toast('🕺 ' + p.name + ' ' + I18n.t('está bailando.') + ' ' + I18n.t(matchMedia('(pointer: coarse)').matches ? 'Toca a tu personaje y baila igual.' : 'Pulsa B para bailar igual.')); }
  }
  const home = () => app.screen === 'menu' && (app.menuPage || 'play') === 'play' && $('#modal').classList.contains('hidden') && !$('#reportBox');
  document.addEventListener('keydown', (e) => { if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !home() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; e.preventDefault(); toggle(); });
  Game.acts.dance = (el) => { Game.hidePanel(); toggle(el.dataset.id ? +el.dataset.id : 0); };
  Object.assign(window.Dances, { at, net, toggle, dancing: (id) => !!alive(id), own: () => !!alive(mine()) });
})();
