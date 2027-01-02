/* La tienda: se prueba, se compra y se pone todo desde aquí. También se abre dentro de una party.
   Pulsar algo tuyo lo pone. Pulsar algo que no tienes lo prueba y enseña la barra de compra. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game, $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const hub = $('.hub'), body = $('#hubBody'), place = hub.parentNode, pv = Game.pv, CHARS = Sim.CHARS;
  const me = () => ({ shop: app.shop, pass: app.pass, progress: app.progress }), day = () => Pass.dayKey(new Date());
  const coins = (n) => Math.round(n).toLocaleString('es') + ' 🪙', has = (it) => Shop.has(me(), it), look = () => app.customization;
  const SWATCHES = ['#ff4d4d', '#ff8a1a', '#ffd34d', '#4be07a', '#36c9ff', '#4d6bff', '#b67cff', '#ff5fb0', '#ffffff', '#1b1f3a'];
  const CALLS = { two: 'Canasta de 2', three: 'Triple', dunk: 'Mate', block: 'Tapón' };
  const isCar = (it) => !!it && it.cat.startsWith('car'), CARS = Object.keys(Shop.CATS).filter((k) => k.startsWith('car'));
  let sec = 'home', cat = '', call = 'two', tryOn = null, prev = '';

  // ---------------------------------------------------------------- poner y quitar
  const valueOf = (it) => (it.cat === 'colors' ? it.accent : it.cat === 'skin' ? it.value : it.cat === 'haircolor' ? it.accent : it.id);
  function isOn(it) {
    const c = look();
    if (it.cat === 'characters') return app.char === +it.id.slice(5);
    if (it.cat === 'effects') return app.animations.pack === it.id;
    if (it.cat === 'builds') return app.buildMode === 'custom';
    if (it.cat === 'calls') return (c.calls[it.callKind] || []).includes(it.callIndex);
    return c[Shop.CATS[it.cat].slot] === valueOf(it);
  }
  function wear(it) {
    const c = look(), k = Shop.CATS[it.cat];
    if (it.cat === 'characters') app.char = +it.id.slice(5);
    else if (it.cat === 'effects') app.animations = Sim.normalizeAnimations(Object.assign({}, app.animations, { pack: it.id }));
    else if (it.cat === 'builds') app.buildMode = 'custom';
    else if (it.cat === 'calls') { const l = c.calls[it.callKind] || []; c.calls[it.callKind] = l.includes(it.callIndex) ? l.filter((i) => i !== it.callIndex) : l.concat(it.callIndex); }
    else if (it.cat === 'specials') c.special = isOn(it) ? 'none' : it.id;
    else c[k.slot] = k.off && isOn(it) ? '' : valueOf(it);
  }
  let bare = null, bareT = 0, mirror = false;
  // Cómo se ve el jugador con una lista de objetos puestos, sin guardar nada.
  function lookWith(list) {
    const old = mirror && bare, c = JSON.parse(JSON.stringify(old ? old.cust : look())); let char = old ? old.char : app.char, pack = app.animations.pack;
    if (app.standsDraft) c.stands = Sim.normalizeStands(app.standsDraft);
    for (const it of list) { if (it.cat === 'characters') char = +it.id.slice(5); else if (it.cat === 'effects') pack = it.id; else if (!['builds', 'calls', 'specials'].includes(it.cat)) c[Shop.CATS[it.cat].slot] = valueOf(it); }
    if (list.length === 1 && list[0].cat === 'hair') c.hat = ''; // al probar un peinado se quita el gorro, para verlo entero
    return { char, cust: c, pack };
  }
  const trying = () => (!tryOn || tryOn.back ? [] : tryOn.bundle ? tryOn.bundle.keys.map((k) => Shop.BY_KEY[k]) : [tryOn.it]);
  const previewLook = () => lookWith(trying());
  const done = (sfx) => { R.sfx(sfx || 'ui'); Game.saveProfile(); Game.renderMenu(); };

  // ---------------------------------------------------------------- miniaturas: el objeto puesto de verdad
  const big = document.createElement('canvas'); big.width = 360; big.height = 500;
  const thumbs = new Map(), CROP = { hat: [83, 24, 200], hair: [98, 78, 170], haircolor: [98, 78, 170], faces: [122, 112, 124], skin: [98, 84, 170], characters: [98, 84, 170], uniforms: [98, 176, 170], arm: [75, 170, 220], back: [30, 95, 280], shorts: [106, 256, 150], socks: [102, 332, 152], shoes: [118, 346, 146], colors: [75, 170, 210] };
  // Una explosión de gol de Turbogol: portería a la izquierda, el balón entrando y lo que sale.
  function boomArt(cv, id, t) {
    const x = cv.getContext('2d'), w = cv.width, h = cv.height, z = w / 620, y = h * 0.52, g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1236'); g.addColorStop(1, '#24407e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.save(); x.translate(w * 0.13, y); x.scale(z, z); x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 3; x.beginPath(); for (let i = -4; i <= 4; i++) { x.moveTo(-90, i * 26); x.lineTo(0, i * 26); } for (let i = 0; i < 4; i++) { x.moveTo(-i * 26, -106); x.lineTo(-i * 26, 106); } x.stroke(); x.strokeStyle = '#ffd34d'; x.lineWidth = 11; x.beginPath(); x.moveTo(-90, -110); x.lineTo(0, -110); x.lineTo(0, 110); x.lineTo(-90, 110); x.stroke(); TurboArt.boom(x, id, t, 1); if (t < 0 || !id) { x.translate(id ? -t * 620 : 260, 0); x.rotate(-t * 9); x.drawImage(TurboArt.ballArt(), -40, -40, 80, 80); } x.restore();
  }
  // Un baile, con tu personaje bailándolo.
  function danceArt(cv, id, u, on) {
    const x = cv.getContext('2d'), w = cv.width, h = cv.height, L = lookWith(on || []), p = Dances.pose(id, u) || {}, big = h > 300, H = big ? 300 : h * 0.62; x.clearRect(0, 0, w, h);
    R.drawFigure(x, w / 2 + (p.dx || 0) * H / 112, big ? h - 50 : h * 0.93, H, 0.34 + (p.yaw || 0), { char: L.char, team: app.team, name: '', animations: app.animations, customization: L.cust }, 1, p);
  }
  function paint(cv) {
    const it = Shop.BY_KEY[cv.dataset.art]; if (!it) return; if (it.cat === 'carBoom') return boomArt(cv, it.id, it.id === 'nova' ? 0.75 : 0.5);
    if (it.cat === 'dance') return danceArt(cv, it.id, { palmas: 0.25, pasito: 0.25, ola: 0.3, robot: 0.9, molino: 0.35, disco: 0.2, rana: 0.25, peonza: 0.2, marea: 0.5, estrella: 2.5 }[it.id]);
    if (isCar(it)) { const c = Shop.carLook(lookWith([it]).cust), k = JSON.stringify(c); let im = thumbs.get(k); if (!im) { im = document.createElement('canvas'); im.width = im.height = 260; if (Race.studio(im, c, it.cat === 'carWing' ? 2.5 : it.cat === 'carWheels' || it.cat === 'carRim' ? 1.35 : 0.75, true, sec !== 'garage')) thumbs.set(k, im); } const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); return; }
    const x = cv.getContext('2d'), S = cv.width, crop = CROP[it.cat], base = JSON.parse(JSON.stringify(look())), t = 1;
    delete base[Shop.CATS[it.cat].slot]; delete base.calls; delete base.stands;
    const key = it.key + (crop || it.cat === 'celebration' ? JSON.stringify(base) + app.char + app.team : it.cat === 'ink' || it.cat === 'frame' ? app.name : '');
    let img = thumbs.get(key);
    if (!img) {
      if (thumbs.size > 500) thumbs.clear();
      img = document.createElement('canvas'); img.width = img.height = S; const g = img.getContext('2d');
      if (crop || it.cat === 'celebration') {
        const L = lookWith([it]), c = L.cust; if (it.cat === 'hair' || it.cat === 'haircolor' || it.cat === 'faces') c.hat = ''; if (it.cat === 'characters') c.hat = c.face = ''; if (it.cat !== 'back') c.back = ''; if (it.cat === 'faces') c.hairStyle = c.hairStyle === 'bowl' ? 'fade' : c.hairStyle;
        if (crop) { R.drawPreview(big, L.char, app.team, t, app.animations, c, { angle: it.cat === 'back' ? 0.2 : 0, bare: true }); g.drawImage(big, crop[0], crop[1], crop[2], crop[2], 0, 0, S, S); }
        else { g.save(); g.translate(S / 2, S * 0.92); g.scale(S / 190, S / 190); const u = 0.4, G = window.Gear, m = { id: it.id, u }; g.save(); if (it.id === 'croquette') { g.translate(20, -22); g.rotate(2.2); g.translate(0, 45); } else if (it.id === 'angel') { g.translate(45, -14); g.rotate(-Math.PI / 2); } else if (G.CEL_MOVE[it.id]) G.CEL_MOVE[it.id](g, it.id === 'spin' ? 0.02 : it.id === 'flip' ? 0.3 : it.id === 'giant' ? 0.5 : 0.12, 1); g.translate(0, -Sim.FLOOR); R.drawPlayer(g, { x: 0, y: Sim.FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 1, m: 0 }, { char: L.char, team: app.team, name: '', animations: app.animations, customization: c }, t, { noTag: true }); g.restore(); G.celAfter(g, m, 0, 0, 1); if (it.id === 'cash') for (let i = 0; i < 9; i++) { g.save(); g.translate((i * 41) % 120 - 60, -30 - (i * 29) % 130); g.rotate(i); g.fillStyle = '#3fbf6a'; g.fillRect(-9, -5, 18, 10); g.fillStyle = '#e9ffe9'; g.fillRect(-2, -2, 4, 4); g.restore(); } g.restore(); }
      } else if (it.cat === 'crowd') { const w = document.createElement('canvas'); w.width = 480; w.height = 150; R.drawStandsPreview(w, { team: app.team, name: '', customization: Sim.normalizeCustomization({ crowd: it.id, identity: look().identity }) }, t); g.drawImage(w, 165, 0, 150, 150, 0, 0, S, S); }
      else if (it.cat === 'ball') { g.translate(S / 2, S / 2); Cosmetics.ball(g, it.id, S * (it.id === 'planet' ? 0.24 : 0.33), t); }
      else if (it.cat === 'trail') { const p = Array.from({ length: 13 }, (_, i) => ({ x: S * (0.1 + i * 0.062), y: S * (0.8 - Math.sin(i / 12 * 1.7) * 0.55) })); Cosmetics.trail(g, it.id, p, S / 90); const e = p[12]; g.fillStyle = '#f58220'; g.strokeStyle = '#7a3300'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, S * 0.1, 0, 7); g.fill(); g.stroke(); }
      else if (it.cat === 'pet') Cosmetics.pet(g, it.id, S * 0.48, S * 0.9, 0, 1, S / 74);
      else if (it.cat === 'ink' || it.cat === 'frame') { g.fillStyle = '#1a2a5e'; g.fillRect(0, 0, S, S); Cosmetics.nameTag(g, (app.name || 'Jugador').slice(0, 8), S / 2, S * 0.54, { [it.cat]: it.id }, S / 88); }
      thumbs.set(key, img);
    }
    x.clearRect(0, 0, S, S); x.drawImage(img, 0, 0);
  }
  const art = (it) => {
    if (it.cat === 'title' || (it.cat === 'characters' && !it.only)) return '';
    if (it.cat === 'specials') return '<span class="sh-art">' + Game.powerArt(it) + '</span>';
    if (it.cat === 'effects') { const p = Sim.animationPack(it.id); return '<span class="sh-art fx" style="--c:' + p.accent + '">' + p.icon + '</span>'; }
    return '<span class="sh-art"><canvas width="150" height="150" data-art="' + it.key + '"></canvas></span>';
  };

  // ---------------------------------------------------------------- tarjetas
  const tag = (it) => {
    if (has(it)) return '<span class="sh-tag own">' + (isOn(it) ? 'Puesto' : it.price ? 'Tuyo' : it.only ? 'Tuyo' : it.need ? 'Ganado' : 'Gratis') + '</span>';
    if (it.only) return '<span class="sh-tag">' + it.only + '</span>';
    if (it.need) { const n = Math.min(it.need[1], Shop.count(me(), it.need[0])); return '<span class="sh-need"><i style="width:' + n / it.need[1] * 100 + '%"></i></span><span class="sh-tag">' + it.need[2] + (it.need[1] > 1 ? ' · ' + n + '/' + it.need[1] : '') + '</span>'; }
    const p = Shop.price(it, day());
    return '<span class="sh-tag price' + (app.shop.coins >= p ? ' can' : '') + '">' + (p < it.price ? '<s>' + it.price + '</s> ' : '') + coins(p) + '</span>';
  };
  function card(it, label) {
    const on = isOn(it), own = has(it), t = tryOn && tryOn.it === it, ch = it.cat === 'characters' ? CHARS[+it.id.slice(5)] : null;
    return '<button type="button" class="sh-card c-' + it.cat + (on ? ' on' : '') + (own ? '' : ' no') + (t ? ' try' : '') + (it.only && !own ? ' far' : '') + '" data-item="' + it.key + '" aria-pressed="' + on + '">' + art(it) +
      (label ? '<small>' + Shop.CATS[it.cat].one + '</small>' : '') + '<b>' + esc(it.name) + '</b>' + (it.desc && it.cat !== 'characters' ? '<em>' + esc(it.desc) + '</em>' : '') +
      (ch ? '<em>' + ch.desc + '</em><span class="sh-stats">' + Sim.BUILD_STATS.map((k) => '<i title="' + STAT[k][0] + '"><span>' + STAT[k][0] + '</span><u style="width:' + Math.round((ch[k] - 0.8) / 0.42 * 100) + '%"></u></i>').join('') + '</span>' + (own ? '<span class="sh-tag own">' + (on ? 'Puesto' : 'Tuyo') + '</span>' : it.only ? tag(it) : '<span class="sh-tag price' + (app.shop.coins >= it.price ? ' can' : '') + '">' + coins(it.price) + '</span>') : tag(it)) + '</button>';
  }
  const grid = (list, cls, label) => '<div class="sh-grid ' + (cls || '') + '">' + list.map((it) => card(it, label)).join('') + '</div>';
  const group = (name, list, cls, note) => (list.length ? '<h4 class="sh-h">' + name + '<small>' + (note || list.length) + '</small></h4>' + grid(list, cls) : '');
  // «Lo que puedo pagar»: de toda la sección, solo lo que alcanza con tus monedas.
  let afford = false; const within = (it) => !has(it) && Shop.sellable(it) && !it.need && Shop.price(it, day()) <= app.shop.coins;
  const affordBtn = () => '<button type="button" class="sh-afford" data-afford aria-pressed="' + afford + '">' + Icons.svg('coin') + (afford ? 'Ver todo' : 'Lo que puedo pagar') + '</button>';
  function affordHTML(s) {
    const html = s.cats.filter((x) => Shop.CATS[x] && x !== 'builds').map((x) => group(Shop.CATS[x].name, Shop.items(x).filter(within).sort((a, b) => Shop.price(a, day()) - Shop.price(b, day())), 'g-' + x)).join('');
    return '<div class="hub-panel sh-panel">' + affordBtn() + '<p class="hint">Tienes ' + coins(app.shop.coins) + '. Esto es lo que alcanza en ' + s.name + '.</p>' + (html || '<p class="sh-empty">Aquí no hay nada por ese precio. Cada partido da monedas, y ganar da más.</p>') + '</div>';
  }
  function catalog(id) {
    const all = Shop.items(id), k = Shop.CATS[id], cls = 'g-' + id, mine = all.filter(has), sale = all.filter((it) => !has(it) && Shop.sellable(it) && !it.need).sort((a, b) => a.price - b.price), goals = all.filter((it) => !has(it) && it.need), now = Pass.seasonAt(day()), far = all.filter((it) => !has(it) && it.only && it.only !== 'Ya no se consigue' && (it.only !== 'Hoop Pass' || Pass.seasonOf(it.key) === now)); // solo los de la temporada en marcha
    const none = k.off && look()[k.slot] ? '<button type="button" class="btn small ghost sh-off" data-off="' + k.slot + '">Quitar ' + k.one.toLowerCase() + '</button>' : '';
    let top = ''; if (id === 'specials') { const c = look(), mineOn = c.special === 'custom' && c.forge; top = '<button type="button" class="sh-forge' + (mineOn ? ' on' : '') + '" data-menu-page="forge"><i translate="no">✨</i><span><b>' + (mineOn ? '<span translate="no">' + esc(c.forge.n) + '</span>' : 'Crea la tuya') + '</b><small>' + (mineOn ? 'La llevas puesta. Toca para cambiarla.' : 'Movimientos, efectos, final y nombre a tu gusto.') + '</small></span></button>'; }
    if (['characters', 'specials', 'haircolor', 'skin', 'crowd', 'effects'].includes(id)) return top + grid(all.filter((it) => has(it) || !it.only || far.includes(it)).sort((a, b) => (id === 'characters' ? 0 : a.price - b.price)), cls);
    return none + group('Lo tuyo', mine, cls) + (!mine.length ? '<p class="sh-empty">Todavía no tienes nada aquí. Pulsa cualquiera para probarlo gratis.</p>' : '') +
      (id === 'title' ? group('Se ganan jugando', goals, cls) + group('Se compran', sale, cls) : group('En venta', sale, cls)) + group('Premios', far, cls, 'No se compran');
  }

  // ---------------------------------------------------------------- portada
  const bundleCard = (b) => { const x = Shop.bundle(me(), b, day()), t = tryOn && tryOn.bundle === b; return '<button type="button" class="sh-set' + (t ? ' try' : '') + '" data-set="' + b.id + '"><canvas width="240" height="300" data-setart="' + b.id + '"></canvas><b>' + b.name + '</b><small>' + x.list.map((it) => Shop.CATS[it.cat].one).join(' · ') + '</small>' + (x.miss.length ? '<span class="sh-tag price' + (app.shop.coins >= x.price ? ' can' : '') + '">' + (x.price < x.full ? '<s>' + x.full + '</s> ' : '') + coins(x.price) + '</span>' : '<span class="sh-tag own">Completo</span>') + '</button>'; };
  function homeHTML() {
    const d = day(), c = app.shop.coins, list = Shop.wishes(app.shop).map((k) => Shop.BY_KEY[k]).filter((it) => !has(it)), deals = Shop.deals(d).filter((it) => !has(it));
    const pool = Object.values(Shop.BY_KEY).filter((it) => !['calls', 'builds', 'characters'].includes(it.cat) && Shop.sellable(it) && !it.need && !has(it) && it.price <= c && it.price >= c * 0.1 && !deals.includes(it)), seed = Math.floor(Date.parse(d) / 864e5) || 0, reach = [];
    for (let i = 0; i < 40 && reach.length < 4 && pool.length; i++) { const it = pool[(seed * 31 + i * 97) % pool.length]; if (!reach.some((r) => r.cat === it.cat)) reach.push(it); }
    let html = '';
    if (list.length) { const w = list[0], p = Shop.price(w, d); html += '<div class="hub-panel"><h3>Tu lista de deseos <small>Tus amigos la ven y pueden regalarte algo</small></h3><div class="sh-wish" data-item="' + w.key + '" role="button" tabindex="0">' + art(w) + '<div><small>Estás ahorrando para</small><b>' + esc(w.name) + '</b><span class="sh-need"><i style="width:' + Math.min(100, c / p * 100) + '%"></i></span><small>' + (c >= p ? '¡Ya puedes comprarlo!' : 'Te faltan ' + coins(p - c)) + '</small></div></div>' + (list.length > 1 ? grid(list.slice(1), 'four', true) : '') + '</div>'; }
    if (deals.length) html += '<div class="hub-panel sh-deals"><h3>Ofertas de hoy <small>30 % menos · mañana hay otras</small></h3>' + grid(deals, 'four', true) + '</div>';
    html += '<div class="hub-panel"><h3>Con tus monedas <small>Tienes ' + coins(c) + '</small></h3>' + (reach.length ? grid(reach, 'four', true) : '<p class="sh-empty">' + (c >= 1000 ? 'Ya tienes casi todo lo que puedes pagar. ' : '') + 'Cada partido da 45 monedas, y 120 si ganas. El Hoop Pass da más.</p>') + '</div>';
    html += '<div class="hub-panel"><h3>Conjuntos <small>25 % menos. Solo pagas lo que te falta</small></h3><div class="sh-sets">' + Shop.BUNDLES.map(bundleCard).join('') + '</div></div>';
    html += '<div class="hub-panel"><h3>Tu colección <small>Toca una sección para entrar</small></h3><div class="sh-coll">' + Shop.SECTIONS.filter((s) => s.cats.some((x) => Shop.CATS[x])).map((s) => { let a = 0, b = 0; for (const x of s.cats) if (Shop.CATS[x]) { const p = Shop.progress(me(), x); a += p[0]; b += p[1]; } return '<button type="button" style="--c:' + s.color + '" data-sec="' + s.id + '">' + Scenes.scene('shop-' + s.id) + '<b>' + s.name + '</b><span class="sh-need"><i style="width:' + a / b * 100 + '%"></i></span><small>' + a + ' de ' + b + '</small></button>'; }).join('') + '</div></div>';
    return html + '<div class="hub-panel sh-tools"><button type="button" class="btn" data-shuffle>🔀 Look sorpresa con lo que tengo</button><div class="hub-code"><span class="hub-code-title">Códigos</span><input id="hubCode" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Escribe un código" aria-label="Código"><button class="btn small primary" type="button" data-act="shop-code">Canjear</button></div></div>';
  }

  // ---------------------------------------------------------------- pantallas propias: equipo, grada, frases y build
  const swatches = (attr, now, extra) => '<div class="swatches">' + (extra || '') + SWATCHES.map((c) => '<button type="button" class="swatch' + (now === c ? ' on' : '') + '" style="background:' + c + '" ' + attr + '="' + c + '" aria-label="Color ' + c + '"></button>').join('') + '</div>';
  const seg = (attr, now, opts) => '<div class="seg">' + opts.map(([v, l]) => '<button type="button" class="' + (now === v ? 'on' : '') + '" ' + attr + ' data-val="' + v + '">' + l + '</button>').join('') + '</div>';
  function teamHTML() {
    const c = look(), id = c.identity, eff = Sim.resolveTeam({ team: app.team, customization: c });
    return '<p class="hint">Salen en el marcador, la camiseta, la grada y las presentaciones.</p><label class="editor-field">Nombre del equipo<input id="identName" maxlength="14" value="' + esc(id.name || eff.name) + '" autocomplete="off"></label>' +
      '<label class="editor-field">Número de camiseta (0–99)<input id="identNum" type="number" min="0" max="99" value="' + (Number.isInteger(id.number) ? id.number : app.char + 1) + '"></label>' +
      '<div class="editor-field">Color principal' + swatches('data-ident-c1', eff.c1) + '<input class="color-in" type="color" id="identC1" value="' + eff.c1 + '" aria-label="Otro color principal"></div><div class="editor-field">Color secundario' + swatches('data-ident-c2', eff.c2) + '<input class="color-in" type="color" id="identC2" value="' + eff.c2 + '" aria-label="Otro color secundario"></div><button type="button" class="btn ghost small" data-ident-reset>Restablecer</button>';
  }
  const draft = () => app.standsDraft || look().stands, edit = () => app.standsDraft || (app.standsDraft = JSON.parse(JSON.stringify(look().stands)));
  function standsHTML() {
    const s = draft(), dirty = !!app.standsDraft, sw = (key, now, none) => swatches('data-stand-color="' + key + '" data-val', now, '<button type="button" class="swatch team' + (now === none[0] ? ' on' : '') + '" data-stand-color="' + key + '" data-val="' + none[0] + '">' + none[1] + '</button>');
    const cards = s.banners.map((b, i) => '<div class="banner-card"><div class="banner-head"><b>Cartel ' + (i + 1) + '</b><button type="button" class="btn ghost small" data-bn-del="' + i + '">Quitar</button></div><input class="bn-text" data-bn-text="' + i + '" maxlength="18" value="' + esc(b.text) + '" placeholder="TU MENSAJE" autocomplete="off">' +
      seg('data-bn="' + i + '" data-bn-key="shape"', b.shape, [['rect', '▭ Rectángulo'], ['round', '◯ Ovalado'], ['pennant', '▽ Banderín'], ['arrow', '➜ Flecha'], ['shield', '⛉ Escudo']]) + seg('data-bn="' + i + '" data-bn-key="size"', b.size, [['s', 'Pequeño'], ['m', 'Mediano'], ['l', 'Grande']]) + swatches('data-bn="' + i + '" data-bn-key="color" data-val', b.color) + '</div>').join('');
    return '<canvas id="standsPv" width="480" height="150"></canvas><div class="stand-save' + (dirty ? ' dirty' : '') + '"><span>' + (dirty ? '● Cambios sin guardar' : '✓ Todo guardado') + '</span><div>' + (dirty ? '<button type="button" class="btn ghost small" data-stands-discard>Descartar</button> ' : '') + '<button type="button" class="btn primary small" data-stands-save' + (dirty ? '' : ' disabled') + '>Guardar grada</button></div></div>' +
      '<div class="editor-field">Cantidad de público' + seg('data-stand="density"', s.density, [['low', 'Pocos'], ['mid', 'Normal'], ['high', 'Lleno']]) + '</div><div class="editor-field">Camisetas del público' + sw('shirts', s.shirts, ['team', 'Equipo']) + '</div><div class="editor-field">Banderas' + sw('flag', s.flag || '', ['', 'Ninguna']) + '</div>' +
      '<div class="editor-field">Carteles <small>(' + s.banners.length + ' de 5)</small>' + cards + (s.banners.length < 5 ? '<button type="button" class="btn ghost small" data-bn-add>+ Añadir cartel</button>' : '') + '</div><div class="editor-field">Luces' + sw('lights', s.lights, ['none', 'Apagadas']) + '</div><div class="editor-field">Reacciones' + seg('data-stand="cheer"', s.cheer, [['calm', 'Tranquilo'], ['normal', 'Normal'], ['wild', 'Eufórico']]) + '</div>';
  }
  function callsHTML() {
    const list = Shop.items('calls').filter((it) => it.callKind === call);
    return '<p class="hint">Es lo que grita el comentarista cuando anotas. Activa todas las que quieras: saldrá una al azar.</p>' + seg('data-call', call, Object.entries(CALLS)) + '<div class="sh-calls">' + list.map((it) => '<button type="button" class="sh-call' + (isOn(it) ? ' on' : '') + (tryOn && tryOn.it === it ? ' try' : '') + '" data-item="' + it.key + '" aria-pressed="' + isOn(it) + '"><b>' + esc(it.name) + '</b><span>' + (has(it) ? (isOn(it) ? '✓ Activada' : 'Activar') : coins(it.price)) + '</span></button>').join('') + '</div>';
  }
  const STAT = { speed: ['Velocidad', 'Corre y esprinta más rápido'], jump: ['Salto', 'Salta y tira más alto'], shoot: ['Tiro', 'Encesta con más facilidad'], steal: ['Robo', 'Roba más balones'], block: ['Defensa', 'Llega a más tapones'] };
  function buildHTML() {
    const it = Shop.find('builds', 'my-build'), own = has(it), on = app.buildMode === 'custom', c = CHARS[app.char], spent = Object.values(app.build).reduce((n, v) => n + v, 0);
    const rows = Sim.BUILD_STATS.map((k) => { const pts = on ? app.build[k] : Math.round((c[k] - 0.75) / 0.05), b = (d, off, s) => '<button class="stat-step" type="button" data-act="build-point" data-stat="' + k + '" data-delta="' + d + '"' + (off ? ' disabled' : '') + ' aria-label="' + (d > 0 ? 'Subir ' : 'Bajar ') + STAT[k][0] + '">' + s + '</button>'; return '<div class="skill-row"><div><span>' + STAT[k][0] + '</span><small>' + STAT[k][1] + '</small></div><div class="skill-bar"><i style="width:' + Math.min(100, pts / Sim.BUILD_MAX * 100) + '%"></i></div><div class="skill-ctl">' + (on ? b(-1, app.build[k] <= Sim.BUILD_MIN, '−') : '') + '<b>' + pts + '</b>' + (on ? b(1, spent >= Sim.BUILD_POINTS || app.build[k] >= Sim.BUILD_MAX, '+') : '') + '</div></div>'; }).join('');
    const n = Math.min(60, Shop.count(me(), 'wins'));
    return '<p class="hint">Reparte tus propios puntos en vez de usar los de un personaje.</p><div class="skills"><div class="build-budget">' + (on ? 'Mi build está activa · puntos <b>' + spent + ' de ' + Sim.BUILD_POINTS + '</b>' : 'Ahora usas los puntos de ' + esc(c.name)) + '</div>' + rows + '<div class="skills-foot">' +
      (own ? '<button type="button" class="btn small' + (on ? ' ghost' : ' primary') + '" data-act="build-toggle">' + (on ? 'Volver al personaje' : 'Activar Mi build') + '</button>' : n < 60 ? '<span class="sh-need"><i style="width:' + n / 60 * 100 + '%"></i></span><p class="hint">Gana 60 partidos para poder comprarla (llevas ' + n + '). Cuesta ' + coins(it.price) + '</p>' : '<button type="button" class="btn small primary" data-item="builds:my-build">Conseguir Mi build · ' + coins(it.price) + '</button>') + '</div></div>';
  }

  // ---------------------------------------------------------------- render
  const nameOf = (x) => (Shop.CATS[x] ? Shop.CATS[x].name : Shop.FORMS[x]);
  function pageHTML(s) {
    if (s.id === 'home') return homeHTML();
    if (cat === 'form:saved') return Game.slots.html();
    const sells = s.cats.some((x) => Shop.CATS[x] && Shop.items(x).some((it) => it.price && Shop.sellable(it))); if (afford && sells) return affordHTML(s);
    const chips = '<div class="sh-chips" role="group">' + s.cats.map((x) => '<button type="button" class="' + (x === cat ? 'on' : '') + '" data-cat="' + x + '">' + nameOf(x) + '</button>').join('') + '</div>';
    const fx = cat === 'effects' ? '<canvas id="fxPv" width="480" height="150"></canvas><div class="editor-field">Color del efecto' + swatches('data-fx-color', look().fxColor, '<button type="button" class="swatch team' + (!look().fxColor ? ' on' : '') + '" data-fx-color="">Auto</button>') + '</div>' : '';
    const note = { characters: 'Cada personaje juega distinto. Los de temporada salen en el Hoop Pass y traen su propia cara.', specials: 'Llena la barra SUPER en el partido y lánzalo. Todos son gratis.', title: 'Sale encima de tu nombre en los partidos.', effects: 'Sale en el aro cuando metes una canasta.', pet: 'Te acompaña al borde de la pista.', dance: 'Para bailar en el lobby, pulsa B. Si alguien de tu grupo ya baila, bailas igual y al mismo compás.', carBody: 'Solo cambia el aspecto: todos los coches corren lo mismo.', carBoom: 'Lo que sale de la portería cuando marcas en Turbogol. Lo ven todos.', carGlow: 'Luz de neón debajo del coche. De noche se ve muchísimo.' }[cat];
    return '<div class="hub-panel sh-panel">' + (sells ? affordBtn() : '') + chips + (note ? '<p class="hint">' + note + '</p>' : '') + (s.id === 'garage' ? '<button type="button" class="btn small ghost" data-shuffle>🔀 Mezclar con lo que tengo</button>' : '') + (cat === 'form:team' ? teamHTML() : cat === 'form:stands' ? standsHTML() : cat === 'calls' ? callsHTML() : cat === 'builds' ? buildHTML() : fx + catalog(cat)) + '</div>';
  }
  // Lo último que se ha comprado se puede devolver un rato: el botón de comprar pasa a ser el de devolver, en el mismo sitio.
  const BACK = 5 * 60000; let last = null;
  const canBack = (it) => (last && Date.now() < last.until && last.list.every((x) => app.shop.owned.includes(x.key)) && (!it || last.list.includes(it)) ? last : null);
  function barHTML() {
    if (!tryOn) return '';
    if (tryOn.back) { const b = canBack(); if (!b) return ''; return '<div><small>Recién comprado</small><b>' + esc(b.name) + '</b></div><button type="button" class="btn ghost" data-back>Devolver · +' + coins(b.paid) + '</button><button type="button" class="sh-x" data-cancel aria-label="Quedármelo">✕</button>'; }
    const d = day(), c = app.shop.coins, X = '<button type="button" class="sh-x" data-cancel aria-label="Dejar de probar">✕</button>', buy = (p, full) => '<button type="button" class="btn primary" data-buy' + (c < p ? ' aria-disabled="true"' : '') + '>' + (c < p ? 'Te faltan ' + coins(p - c) : 'Comprar · ' + (p < full ? '<s>' + full + '</s> ' : '') + coins(p)) + '</button>';
    if (tryOn.bundle) { const x = Shop.bundle(me(), tryOn.bundle, d); return '<div><small>Conjunto</small><b>' + tryOn.bundle.name + '</b></div>' + (x.miss.length ? buy(x.price, x.full) : '<button type="button" class="btn primary" data-wearset>Ponérmelo entero</button>') + X; }
    const it = tryOn.it, wish = Shop.wishes(app.shop).includes(it.key), name = '<div><small>' + Shop.CATS[it.cat].one + '</small><b>' + esc(it.name) + '</b></div>';
    if (it.only) return name + '<span class="sh-how">' + (it.only === 'Hoop Pass' ? 'Sale en el Hoop Pass' : it.only === 'Cofre del día 7' ? 'Sale en el cofre del día 7' : 'Se gana con jefes, logros o carrera') + '</span>' + X;
    if (!Shop.met(me(), it)) return name + '<span class="sh-how">' + it.need[2] + '</span>' + X;
    return name + buy(Shop.price(it, d), it.price) + (Shop.wishable(it) || wish ? '<button type="button" class="btn ghost sh-save" data-wish aria-pressed="' + wish + '">' + (wish ? '✓ En tu lista' : 'A mi lista de deseos') + '</button>' : '') + X;
  }
  function wornHTML() {
    const rows = (sec === 'garage' ? CARS : ['title', 'uniforms', 'shorts', 'shoes', 'hair', 'faces', 'hat', 'back', 'ball', 'trail', 'pet', 'celebration', 'dance', 'specials']).map((k) => { const it = Shop.items(k).find(isOn); return '<button type="button" data-goto="' + k + '"><span>' + Shop.CATS[k].one + '</span><b>' + (it ? esc(it.name) : k === 'specials' && look().special === 'custom' && look().forge ? esc(look().forge.n) : '—') + '</b></button>'; });
    return '<h3>Llevas puesto</h3><div class="sh-worn">' + rows.join('') + '</div>';
  }
  function render() {
    const s = Shop.SECTIONS.find((x) => x.id === sec) || Shop.SECTIONS[0]; if (!s.cats.includes(cat)) cat = s.cats[0] || '';
    $('#hubCoins').innerHTML = '🪙 <b>' + app.shop.coins.toLocaleString('es') + '</b> monedas';
    $('#hubTabs').innerHTML = Shop.SECTIONS.map((x) => '<button type="button" class="hub-tab' + (x === s ? ' active' : '') + '" style="--c:' + x.color + '" data-sec="' + x.id + '"><span>' + x.icon + '</span>' + x.name + '</button>').join('');
    const bn = $('#hubBanner'); hub.style.setProperty('--sec', s.color); bn.style.setProperty('--c', s.color); bn.querySelector('h2').textContent = s.id === 'home' ? 'Tienda' : s.name; bn.querySelector('p').textContent = s.text; bn.querySelector('canvas').dataset.scene = 'shop-' + s.id;
    const at = sec + cat + call, sets = $('.sh-sets', body), left = at === prev && sets ? sets.scrollLeft : 0; body.classList.toggle('still', at === prev); prev = at;
    body.innerHTML = '<div id="slotBar">' + Game.slots.bar() + '</div>' + pageHTML(s);
    const bar = $('#shopBar'), html = barHTML(); bar.innerHTML = html; bar.classList.toggle('on', !!html);
    $('#equipSummary').innerHTML = wornHTML(); const nm = $('#nameIn'); if (document.activeElement !== nm) nm.value = app.name;
    if (left) $('.sh-sets', body).scrollLeft = left;
    const chip = $('.sh-chips .on', body); if (chip) chip.parentNode.scrollLeft = chip.offsetLeft - chip.parentNode.offsetLeft - 60;
    if (hub.offsetParent) paintAll();
  }
  // Los coches en 3D son lo que más cuesta: uno por fotograma, para que la tienda se abra sin pararse.
  let slow = [], busy = false;
  function oneCar() { const q = slow.shift(); if (!q) { busy = false; return; } if (q[0].isConnected) q[1](); requestAnimationFrame(oneCar); }
  const later = (cv, f) => { slow.push([cv, f]); if (!busy) { busy = true; requestAnimationFrame(oneCar); } };
  function paintAll() { slow = [];
    if (window.Scenes) Scenes.refresh(hub);
    Game.slots.draw(); $$('canvas[data-art]', hub).forEach((cv) => { const it = Shop.BY_KEY[cv.dataset.art]; if (it && isCar(it) && it.cat !== 'carBoom') later(cv, () => paint(cv)); else paint(cv); });
    $$('canvas[data-setart]', hub).forEach((cv) => { const set = Shop.BUNDLES.find((b) => b.id === cv.dataset.setart).keys.map((k) => Shop.BY_KEY[k]); if (set.every(isCar)) return later(cv, () => Race.studio(cv, Shop.carLook(lookWith(set).cust), 0.75, false, sec !== 'garage')); const L = lookWith(Shop.BUNDLES.find((b) => b.id === cv.dataset.setart).keys.map((k) => Shop.BY_KEY[k])); R.drawPreview(cv, L.char, app.team, 1, app.animations, L.cust, { angle: 0, k: 0.78 }); extras(cv, L.cust, 1, true); });
  }
  document.addEventListener('race-ready', () => { if (hub.offsetParent) paintAll(); }); // ya se pueden pintar los coches en 3D
  // Lo que no va pegado al cuerpo: nombre, mascota, balón con estela.
  function extras(cv, c, t, still) {
    const x = cv.getContext('2d'), k = cv.width / 360; x.save(); x.scale(k, k); const H = cv.height / k;
    if (c.pet) Cosmetics.pet(x, c.pet, 304, H - 22, still ? 0 : t, -1, 1.7);
    if (c.ball || c.trail) { const p = Array.from({ length: 12 }, (_, i) => { const u = (still ? 2 : t * 2) - (11 - i) * 0.11; return { x: 50 + Math.sin(u) * 22, y: H * 0.42 + Math.cos(u * 1.3) * 66 }; }), e = p[11]; if (c.trail) Cosmetics.trail(x, c.trail, p, 1.5); x.translate(e.x, e.y); if (!Cosmetics.ball(x, c.ball, 20, t)) { x.fillStyle = '#f58220'; x.strokeStyle = '#7a3300'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 20, 0, 7); x.fill(); x.stroke(); } x.translate(-e.x, -e.y); }
    if (c.title || c.frame || c.ink || c.streak > 1) { const k = c.title && c.streak > 1 ? 1.25 : 1.55; Cosmetics.nameTag(x, app.name || 'Jugador', 180, Math.max(46, Cosmetics.tagRise(c, k) + 4), c, k); }
    x.restore();
  }
  let celAt = 0;
  // Pinta al jugador en un lienzo de 360×500 con esos objetos puestos; las celebraciones se repiten solas.
  function show(cv, on, t) {
    const L = lookWith(on), c = L.cust, x = cv.getContext('2d'), cel = on.find((it) => it.cat === 'celebration');
    let move = null; if (cel) { const u = (t % 2.4) / 1.6; if (u < 1) move = { id: cel.id, u }; celAt = t; }
    const kk = 0.9 * 3.48, base = cv.height - 36;
    if (move) { x.clearRect(0, 0, cv.width, cv.height); x.save(); x.translate(180, base); x.save(); const known = window.Gear.CEL_MOVE[move.id]; if (known) known(x, move.u, kk * 0.8); else if (move.id === 'croquette') { x.translate(Math.sin(move.u * 6.283) * 60, -70); x.rotate(move.u * 18.85); x.translate(0, 140); } else if (move.id === 'angel') { x.translate(130, -50); x.rotate(-Math.PI / 2); } x.scale(kk, kk); x.translate(0, -Sim.FLOOR); R.drawPlayer(x, { x: 0, y: Sim.FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 1, m: 0 }, { char: L.char, team: app.team, name: '', animations: app.animations, customization: c }, t, { noTag: true }); x.restore(); window.Gear.celAfter(x, move, 0, 0, 2); x.restore(); }
    else R.drawPreview(cv, L.char, app.team, t, app.animations, c, Object.assign({}, pv, { k: 0.9 }));
    extras(cv, c, t); return L;
  }
  // Los bailes de las tarjetas se mueven: unos pocos en cada fotograma, por turnos, y solo los que se ven.
  let turn = 0, freshT = 0;
  // Al entrar, las ofertas están tapadas y se destapan de una en una en cuanto la pantalla ya está pintada.
  function uncover() { const J = window.Juice; if (!J || !J.on) return; body.classList.remove('fresh'); body.classList.add('shut'); clearTimeout(freshT); let was = 0, n = 0; const look = (now) => { if (!body.classList.contains('shut')) return; if (n++ < 2 || (now - was > 70 && n < 40)) { was = now; return requestAnimationFrame(look); } body.classList.add('fresh'); clearTimeout(freshT); freshT = setTimeout(() => body.classList.remove('fresh', 'shut'), 1700); }; requestAnimationFrame(look); freshT = setTimeout(() => body.classList.remove('fresh', 'shut'), 6000); }
  function moving(t) {
    const J = window.Juice; if (!J || !J.rich) return; const all = $$('canvas[data-art^="dance:"]', body).filter((cv) => { const b = cv.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; }); for (let i = 0; i < Math.min(2, all.length); i++) { const cv = all[turn++ % all.length]; danceArt(cv, cv.dataset.art.slice(6), t % 24); }
  }
  function draw(t) { if (hub.offsetParent) { mirror = true; try { reflect(t); } finally { mirror = false; } } }
  function reflect(t) {
    const pc = $('#prevCv'), car = sec === 'garage' || (trying().length > 0 && trying().every(isCar)); if (hub.classList.contains('car') !== car) { hub.classList.toggle('car', car); pc.width = car ? 580 : 360; pc.height = car ? 1000 : 500; $('.player-preview-label', hub).textContent = car ? 'TU COCHE' : 'TU JUGADOR'; }
    if (car && cat === 'carBoom') return boomArt(pc, previewLook().cust.carBoom, (t % 2.8) - 0.55);
    if (cat === 'dance') moving(t); if (cat === 'dance' && previewLook().cust.dance) return danceArt(pc, previewLook().cust.dance, t % 24, trying());
    if (car) return Race.studio(pc, Shop.carLook(previewLook().cust), pv.angle + 0.4);
    const L = show(pc, trying(), t), c = L.cust;
    const st = $('#standsPv'); if (st) R.drawStandsPreview(st, { team: app.team, name: app.name, customization: c }, t);
    const fx = $('#fxPv'); if (fx) R.drawEffectPreview(fx, L.pack, c.fxColor, t);
  }

  // ---------------------------------------------------------------- acciones
  function go(s, c) { sec = s; cat = c || ''; tryOn = null; render(); const top = hub.closest('.sh-modal') || $('#menu'); if (top) top.scrollTop = Math.min(top.scrollTop, Math.max(0, hub.offsetTop - 90)); }
  function pick(it) {
    if (it.cat === 'builds' && has(it)) return;
    if (!has(it)) { tryOn = tryOn && tryOn.it === it ? null : { it }; R.sfx('ui'); render(); return; }
    if (!(tryOn && tryOn.back) && canBack(it) && isOn(it)) { tryOn = { back: true }; R.sfx('ui'); render(); return; }
    tryOn = null; const c = look(), was = Shop.CATS[it.cat].off && isOn(it); wear(it); done(was ? 'ui' : 'coin'); void c;
  }
  // Lo comprado vuela desde su tarjeta hasta el personaje: mientras llega, en el espejo sigue con lo de antes.
  function flyHome(from, old) {
    const J = window.Juice, pc = $('#prevCv'), b = pc.getBoundingClientRect(), a = from && from.getBoundingClientRect(); if (!J || !J.on || !a || !a.width || !b.width || b.bottom < 0 || b.top > innerHeight) return; bare = old; clearTimeout(bareT); const land = () => { if (!bare) return; bare = null; J.pop(pc, 1.07); J.burst(pc, ['#ffd34d', '#1b86ff', '#fff'], 16); R.sfx('smack', 0.8); }; bareT = setTimeout(land, 1000); J.fly(from, a, { left: b.left + b.width * 0.25, top: b.top + b.height * 0.25, width: b.width / 2, height: b.height / 2 }, land);
  }
  function buyNow() {
    const need = tryOn.bundle ? Shop.bundle(me(), tryOn.bundle, day()).price : Shop.price(tryOn.it, day()); if (app.shop.coins < need) { const J = window.Juice, el = $('#shopBar [data-buy]'); if (J) J.nope(el); return toast('Te faltan ' + coins(need - app.shop.coins)); }
    const src = tryOn.bundle ? $('canvas[data-setart="' + tryOn.bundle.id + '"]', body) : $('canvas[data-art="' + tryOn.it.key + '"]', body), before = { cust: JSON.parse(JSON.stringify(look())), char: app.char };
    const c = me(), d = day(), was = { coins: app.shop.coins, owned: app.shop.owned.slice(), look: JSON.stringify(look()), char: app.char, animations: app.animations, buildMode: app.buildMode }; let e;
    if (tryOn.bundle) { e = Shop.buyBundle(c, tryOn.bundle, d); if (!e) tryOn.bundle.keys.map((k) => Shop.BY_KEY[k]).forEach((it) => { if (!isOn(it)) wear(it); }); }
    else { e = Shop.buy(c, tryOn.it, d); if (!e && !isOn(tryOn.it)) wear(tryOn.it); }
    if (e) return toast(e);
    toast('¡Tuyo! Ya llevas: ' + (tryOn.bundle ? 'conjunto ' + tryOn.bundle.name : Shop.CATS[tryOn.it.cat].one.toLowerCase() + ' «' + tryOn.it.name + '»'));
    last = { until: Date.now() + BACK, paid: was.coins - app.shop.coins, list: app.shop.owned.filter((k) => !was.owned.includes(k)).map((k) => Shop.BY_KEY[k]), name: (tryOn.bundle || tryOn.it).name, was, now: JSON.stringify(look()) }; tryOn = { back: true }; flyHome(src, before); done('win');
    Game.send({ t: 'bought', i: last.list.map((x) => x.key), c: last.paid });
  }
  function giveBack() {
    const b = canBack(); tryOn = null; last = null; if (!b) { toast('Ya ha pasado el rato para devolverlo.'); return render(); }
    const keys = b.list.map((x) => x.key); app.shop.owned = app.shop.owned.filter((k) => !keys.includes(k)); app.shop.coins += b.paid;
    // Si no se ha cambiado nada más, vuelve lo que llevaba; si no, solo se quita lo devuelto.
    if (JSON.stringify(look()) === b.now) { const c = look(), old = JSON.parse(b.was.look); for (const k of Object.keys(c)) delete c[k]; Object.assign(c, old); app.char = b.was.char; app.animations = b.was.animations; app.buildMode = b.was.buildMode; }
    else for (const it of b.list) if (isOn(it)) { const K = Shop.CATS[it.cat], free = Shop.items(it.cat).find((x) => has(x) && x !== it); if (K.off || it.cat === 'calls') wear(it); else if (free) wear(free); }
    toast('Devuelto. Tienes otra vez tus monedas.'); done('coin');
  }
  function shuffle() {
    const c = look(), any = (l) => l[Math.floor(Math.random() * l.length)];
    for (const k of sec === 'garage' ? CARS : ['hair', 'haircolor', 'faces', 'uniforms', 'shorts', 'shoes', 'colors', 'hat', 'socks', 'arm', 'back', 'ball', 'trail', 'pet']) { const l = Shop.items(k).filter(has), K = Shop.CATS[k]; if (K.off && (!l.length || Math.random() < 0.35)) c[K.slot] = ''; else if (l.length) c[K.slot] = valueOf(any(l)); }
    tryOn = null; done('win');
  }
  hub.addEventListener('click', (e) => {
    body.classList.remove('fresh', 'shut');
    const q = (s) => e.target.closest(s), c = look(); let el;
    if ((el = q('[data-slot]'))) { if (el.dataset.slot === 'save-current') Game.slots.store(app.slot); else Game.slots.action(el.dataset.slot, +el.dataset.i); return; }
    if ((el = q('[data-sec]'))) return go(el.dataset.sec);
    if ((el = q('[data-goto]'))) return go(Shop.SECTIONS.find((s) => s.cats.includes(el.dataset.goto)).id, el.dataset.goto);
    if (q('[data-afford]')) { afford = !afford; tryOn = null; return render(); }
    if ((el = q('[data-cat]'))) { cat = el.dataset.cat; tryOn = null; return render(); }
    if ((el = q('[data-item]'))) return pick(Shop.BY_KEY[el.dataset.item]);
    if ((el = q('[data-set]'))) { const b = Shop.BUNDLES.find((x) => x.id === el.dataset.set); tryOn = tryOn && tryOn.bundle === b ? null : { bundle: b }; R.sfx('ui'); return render(); }
    if (q('[data-buy]')) return buyNow(); if (q('[data-back]')) return giveBack();
    if (q('[data-wearset]')) { tryOn.bundle.keys.map((k) => Shop.BY_KEY[k]).forEach((it) => { if (!isOn(it)) wear(it); }); tryOn = null; return done('coin'); }
    if (q('[data-cancel]')) { tryOn = null; return render(); }
    if (q('[data-wish]')) { const on = Shop.toggleWish(app.shop, tryOn.it.key); toast(on === null ? 'Tu lista está llena. Quita algo primero.' : on ? 'En tu lista. Tus amigos la verán, y te avisaremos cuando tengas las monedas.' : 'Quitado de tu lista.'); return done(); }
    if ((el = q('[data-off]'))) { c[el.dataset.off] = ''; tryOn = null; return done(); }
    if (q('[data-shuffle]')) return shuffle();
    if ((el = q('[data-call]'))) { call = el.dataset.val; tryOn = null; return render(); }
    if ((el = q('[data-fx-color]'))) { c.fxColor = el.dataset.fxColor || null; return done(); }
    if ((el = q('[data-ident-c1]'))) { c.identity.c1 = el.dataset.identC1; return done(); }
    if ((el = q('[data-ident-c2]'))) { c.identity.c2 = el.dataset.identC2; return done(); }
    if (q('[data-ident-reset]')) { c.identity = Sim.normalizeIdentity(); toast('Equipo restablecido.'); return done(); }
    if (q('[data-stands-save]')) { c.stands = Sim.normalizeStands(app.standsDraft); app.standsDraft = null; toast('Grada guardada.'); return done(); }
    if (q('[data-stands-discard]')) { app.standsDraft = null; return render(); }
    if (q('[data-bn-add]')) { const d = edit(); if (d.banners.length < 5) d.banners.push({ text: '', shape: 'rect', size: 'm', color: SWATCHES[2] }); return render(); }
    if ((el = q('[data-bn-del]'))) { const i = +el.dataset.bnDel, d = edit(); d.banners.splice(i, 1); if (i < c.stands.banners.length) c.stands.banners.splice(i, 1); if (JSON.stringify(Sim.normalizeStands(d)) === JSON.stringify(Sim.normalizeStands(c.stands))) app.standsDraft = null; toast('Cartel quitado.'); return done(); }
    if ((el = q('[data-bn]'))) { const b = edit().banners[+el.dataset.bn]; if (b) b[el.dataset.bnKey] = el.dataset.val; return render(); }
    if ((el = q('[data-stand-color]'))) { const k = el.dataset.standColor, v = el.dataset.val; edit()[k] = k === 'flag' && v === '' ? null : v; return render(); }
    if ((el = q('[data-stand]'))) { edit()[el.dataset.stand] = el.dataset.val; render(); }
  });
  hub.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.sh-wish')) { e.preventDefault(); e.target.click(); } });
  body.addEventListener('input', (e) => {
    const id = look().identity, k = e.target.id;
    if (k === 'identName') id.name = e.target.value.slice(0, 14);
    else if (k === 'identNum') { const n = parseInt(e.target.value, 10); id.number = Number.isInteger(n) && n >= 0 && n <= 99 ? n : null; }
    else if (k === 'identC1') id.c1 = e.target.value; else if (k === 'identC2') id.c2 = e.target.value;
    else if (e.target.dataset.bnText != null) { const b = edit().banners[+e.target.dataset.bnText]; if (b) { b.text = e.target.value.toUpperCase().slice(0, 18); e.target.value = b.text; } const bar = $('.stand-save', body); if (bar) { bar.classList.add('dirty'); bar.querySelector('span').textContent = '● Cambios sin guardar'; const s = bar.querySelector('[data-stands-save]'); if (s) s.disabled = false; } return; }
    else return;
    Game.saveProfile();
  });
  function home() { if (hub.parentNode !== place) place.appendChild(hub); }
  Game.shop = { thumb: paint, wear: (it) => { if (!isOn(it)) wear(it); Game.saveProfile(); Game.renderMenu(); }, dress: (cv, key, t) => show(cv, [Shop.BY_KEY[key]], t), render, draw, home, previewLook, go, shown: () => { tryOn = null; render(); uncover(); } };
  Game.acts['home-title'] = () => { Game.setMenuPage('player'); go('name', 'title'); };
  render();
})();
