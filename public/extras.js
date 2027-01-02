/* Rango de la liga en las fichas, accesibilidad, calidad de los gráficos y avisos fuera del juego. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game, read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin guardar */ } };

  // ------------------------------------------------ rango: el mismo que en la Liga de Copias
  const RANK = 'hoopstars.rango';
  function rankHTML(r, own) { r = r || League.START; const d = League.divisionOf(r), D = League.DIVISIONS[d], K = League.rankOf(r), next = K.next; return '<' + (own ? 'button type="button" data-menu-page="league"' : 'div') + ' class="rk" style="--rk:' + D.color + '">' + (Game.rankBadge ? Game.rankBadge(d, 62) : '') + '<span><small>Rango</small><b>' + K.name + '</b><em>' + r + ' puntos' + (own && next ? ' · Te faltan ' + (next.min - r) + ' para ' + next.name : '') + '</em></span></' + (own ? 'button' : 'div') + '>'; }
  window.Rank = { html: rankHTML, mine: () => Math.max(0, Number(read(RANK)) || 0), set: (r) => { if (r > 0) write(RANK, String(Math.round(r))); } };

  // ------------------------------------------------ accesibilidad y gráficos
  const S = Object.assign({ cb: '', big: false, gfx: 'auto' }, (() => { try { return JSON.parse(read('hoopstars.vista')) || {}; } catch (e) { return {}; } })());
  // Colores que se distinguen con cualquier daltonismo de ese tipo: [los míos, los del rival].
  const SAFE = { rg: [['#1673e6', '#ffffff'], ['#ffa21a', '#2a1a05']], by: [['#e02440', '#ffffff'], ['#12b8a6', '#062b28']] }; let seen = new WeakMap();
  function info(list, you) {
    if (!SAFE[S.cb] || !list || !list.length) return list; const had = seen.get(list), me = you >= 0 ? you : 0; if (had && had.me === me) return had.out; const side = (i) => (list[i].side == null ? (list.length === 4 ? i >> 1 : i) : list[i].side), mine = side(me);
    const out = list.map((p, i) => { const [c1, c2] = SAFE[S.cb][side(i) === mine ? 0 : 1], c = p.customization || {}; return Object.assign({}, p, { customization: Object.assign({}, c, { jersey: undefined, shorts: undefined, accent: c1, identity: Object.assign({}, c.identity, { c1, c2 }) }) }); }); seen.set(list, { me, out }); return out;
  }
  function apply(save) {
    document.documentElement.classList.toggle('big-text', !!S.big); R.opts.big = !!S.big; R.opts.cb = S.cb; seen = new WeakMap(); if (window.Light) { Light.auto = S.gfx === 'auto'; if (S.gfx === 'high') Light.level = 2; else if (S.gfx === 'low') Light.level = 0; else if (save) Light.drop(2); }
    $('#cbSel').value = S.cb; $('#bigChk').checked = !!S.big; $('#gfxSel').value = S.gfx; if (save) write('hoopstars.vista', JSON.stringify(S));
  }
  $('#cbSel').addEventListener('change', (e) => { S.cb = e.target.value; apply(true); }); $('#bigChk').addEventListener('change', (e) => { S.big = e.target.checked; apply(true); }); $('#gfxSel').addEventListener('change', (e) => { S.gfx = e.target.value; apply(true); });
  window.Access = { info, get cb() { return S.cb; } }; apply(false);

  // ------------------------------------------------ avisos: encendidos de serie en cuanto se da permiso
  const OFF = 'hoopstars.avisos', apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), inApp = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, wanted = () => read(OFF) !== 'no', granted = () => can() && Notification.permission === 'granted';
  let who = null, active = false;
  const bytes = (s) => Uint8Array.from(atob((s + '==='.slice((s.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  async function join() {
    if (!granted() || !wanted() || !app.account) return false; const reg = await navigator.serviceWorker.ready, { key } = await api('account/push-key', {}); let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey) { const a = new Uint8Array(sub.options.applicationServerKey), b = bytes(key); if (a.length !== b.length || a.some((v, i) => v !== b[i])) { await sub.unsubscribe(); sub = null; } }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); await api('account/push-on', { sub: sub.toJSON(), lang: document.documentElement.lang === 'en' ? 'en' : 'es' }); active = true; draw(); return true;
  }
  async function leave() { active = false; if (!can()) return; const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription(); if (!sub) return; await api('account/push-off', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  // Lo que falta para que funcionen: '' si ya van.
  function state() { if (!can()) return apple && !inApp() ? 'install' : 'none'; if (Notification.permission === 'denied') return 'denied'; if (!wanted()) return 'off'; if (!app.account) return 'account'; return !granted() ? 'ask' : active ? '' : 'wait'; }
  const NOTE = { install: 'En iPhone y iPad solo llegan con la app instalada: pulsa Compartir y luego «Añadir a pantalla de inicio».', none: 'Este navegador no puede recibir avisos.', denied: 'Tienes los avisos bloqueados. Permítelos en los ajustes del navegador para esta página.', account: 'Entra con tu cuenta para recibirlos.', ask: 'Falta tu permiso.', off: 'Apagados.', wait: 'Conectando…', '': 'Encendidos en este aparato.' };
  function draw() {
    const s = state(), chk = $('#pushChk'), tip = $('#pushTip'); chk.checked = s === '' || s === 'wait'; chk.disabled = s === 'install' || s === 'none' || s === 'denied'; tip.textContent = NOTE[s]; const box = $('#pushAsk'); if (!box) return;
    const show = read('hoopstars.avisos.visto') !== 'si' && app.account && (s === 'ask' || s === 'install'); box.classList.toggle('hidden', !show);
    if (show) box.innerHTML = '<i class="real-emoji">🔔</i><p><b>Entérate aunque no estés jugando</b>' + (s === 'install' ? 'Instala la app y te avisamos cuando un amigo te invite o te mande un regalo. Pulsa Compartir y luego «Añadir a pantalla de inicio».' : 'Te avisamos cuando un amigo te invite o te mande un regalo.' + (inApp() ? '' : ' Con la app instalada llegan mejor.')) + '</p>' + (s === 'ask' ? '<button class="btn small primary" data-act="push-ask">Activar avisos</button>' : '') + '<button class="fr-del" data-act="push-hide" aria-label="Cerrar">✕</button>';
  }
  async function ask() {
    write(OFF, 'si'); if (!app.account) { draw(); return Game.askAccount('Para recibir avisos hace falta una cuenta.'); } if (!can()) return draw();
    try { if (Notification.permission === 'default') await Notification.requestPermission(); if (granted() && await join()) toast('Avisos encendidos.'); } catch (e) { toast('No se han podido encender los avisos. Prueba más tarde.'); } draw();
  }
  Object.assign(Game.acts, { 'push-ask': ask, 'push-hide'() { write('hoopstars.avisos.visto', 'si'); draw(); } });
  $('#pushChk').addEventListener('change', (e) => { if (e.target.checked) ask(); else { write(OFF, 'no'); leave().catch(() => {}).then(draw); draw(); } });
  // El navegador falla a veces la primera vez: se prueba un par de veces más.
  const again = (n) => join().catch((e) => { console.info('Avisos:', e.message); if (n > 1) setTimeout(() => { if (app.account && !active) again(n - 1); }, 6000); });
  // Al entrar con una cuenta se apunta este aparato; al salir, se borra.
  setInterval(() => { const u = app.account ? app.account.username : ''; if (u === who) return; const before = who; who = u; if (u) again(3); else if (before && active) leave().catch(() => {}); draw(); }, 1500);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (!e.data || e.data.t !== 'aviso') return; const code = new URL(e.data.url, location.origin).searchParams.get('party'); if (code && app.screen === 'menu' && !app.party) location.href = '/?party=' + encodeURIComponent(code); });
  Game.pushState = state; Game.pushDraw = draw; draw();

  // ------------------------------------------------ fin de la pantalla de carga
// Dura entre 3,6 y 5 segundos. Mientras, se adelanta trabajo: las letras, el motor de las carreras, los dibujos de los menús y el pabellón.
  // Lo que no llegue a tiempo sigue cargando por detrás.
  // Una muestra de cada material, casi invisible bajo la pantalla de carga: la gráfica tarda la primera vez que pinta cada tipo de brillo, y así no se nota al abrir los menús.
  function swatches() {
    const el = document.createElement('div'); el.inert = true; el.style.cssText = 'position:absolute;left:0;top:0;width:900px;opacity:.011;pointer-events:none;display:flex;flex-wrap:wrap;gap:6px';
    el.innerHTML = '<div class="panel"><h2>·</h2><button class="btn primary">·</button><button class="btn">·</button><button class="btn ghost">·</button><button class="btn danger">·</button><input></div><div class="hub-panel">·</div><div class="md-tile" style="width:200px;min-height:190px"><canvas width="40" height="40"></canvas></div><div class="md-tile on" style="width:200px;min-height:190px"></div><div class="sh-card"><div class="sh-art" style="width:90px"></div></div><div class="hub-tabs"><button class="hub-tab active">·</button><button class="hub-tab"><svg class="ico" viewBox="0 0 24 24" width="20" height="20"><path d="M5 8h14l-1 12H6z"/></svg></button></div><div class="jr-today">·</div><div class="pass-bar" style="width:90px"><i style="width:50%"></i></div><div class="lg-card">·</div><div class="jr-num">·</div>';
    boot.appendChild(el); return new Promise((ok) => setTimeout(() => { el.remove(); ok(); }, 700));
  }
  const boot = $('#boot'), q = new URLSearchParams(location.search), MIN = q.has('e2e') && !q.has('carga') ? 0 : 3600, MAX = MIN ? 5000 : 0;
  if (boot) {
    const net = navigator.connection || {}, thrifty = net.saveData || /2g/.test(net.effectiveType || ''), born = window.Boot ? Boot.at : 0, set = (v) => window.Boot && Boot.set(v), cv = document.createElement('canvas'); cv.width = 300; cv.height = 200;
    const paint = (f) => () => { const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 300, 200); f(x); };
    const jobs = MIN ? [() => Promise.all(['800 20px "Barlow Condensed"', 'italic 800 20px "Barlow Condensed"', '500 16px Barlow', '700 16px Barlow'].map((n) => document.fonts.load(n))),
      ...(thrifty ? [] : document.querySelector('meta[name="race-src"]').content.split(' ').map((u) => () => fetch(u).then((r) => r.arrayBuffer()))),
      ...['t-online', 't-cpu', 't-duo', 't-event', 't-free', 't-local', 't-courts', 't-tutorial', 't-career', 't-bosses', 't-league', 't-club', 't-survival', 't-clans', 't-create'].map((id) => paint((x) => Scenes.one(x, id, 300, 1))),
      paint((x) => Scenes.kit.court(x, 300, 'arena', 150, 170, 0.4, 480, 1))] : [];
    if (MIN) jobs.unshift(swatches);
    let done = 0, over = false; const total = jobs.length || 1;
    (async () => { for (const job of jobs) { try { await Promise.race([job(), new Promise((ok) => setTimeout(ok, 2500))]); } catch (e) { /* ya se cargará cuando haga falta */ } done++; await new Promise((ok) => setTimeout(ok, 16)); } })();
    const end = () => { over = true; set(1); setTimeout(() => { boot.classList.add('off'); document.dispatchEvent(new Event('boot-fin')); setTimeout(() => boot.remove(), 600); }, MIN ? 260 : 0); };
    const step = () => { const t = performance.now() - born; if (t >= MAX || (t >= MIN && done >= jobs.length)) return end(); set(Math.min(0.97, t / MIN, 0.4 + 0.57 * done / total)); setTimeout(step, 90); };
    requestAnimationFrame(() => requestAnimationFrame(step));
  }
})();
