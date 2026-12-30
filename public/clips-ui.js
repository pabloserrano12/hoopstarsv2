/* Clips: se graba solo, se guarda con la tecla G o con el botón, y en «Clips» se ven, se editan, se borran, se mandan a los amigos y se presentan al clip de la semana.
   Con cuenta, cada clip tiene una copia en ella: así aparecen en cualquier aparato. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, send, R } = Game, KEY = () => Controls.first(app.screen === 'race' ? 'race' : 'ball', 'clip'), isTouch = matchMedia('(pointer: coarse)').matches;
  const engineOf = (sport) => (sport === 'football' ? FootballSim : sport === 'volley' ? VolleySim : sport === 'turbo' ? TurboSim : R), secs = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',') + ' s';
  const ICON = { basketball: '🏀', football: '⚽', volley: '🏐', turbo: '🚙', race: '🏎️' };

  // ---- almacén de este aparato: IndexedDB o, si el navegador no deja, la memoria (hasta cerrar)
  const spare = new Map(); let base = null;
  const db = () => base || (base = new Promise((yes) => { try { const q = indexedDB.open('hoopstars', 1); q.onupgradeneeded = () => q.result.createObjectStore('clips', { keyPath: 'id' }); q.onsuccess = () => yes(q.result); q.onerror = q.onblocked = () => yes(null); } catch (e) { yes(null); } }));
  async function store(mode, run, else_) { const d = await db(); if (!d) return else_(); return new Promise((yes, no) => { const t = d.transaction('clips', mode), q = run(t.objectStore('clips')); t.oncomplete = () => yes(q.result); t.onerror = t.onabort = () => no(t.error || new Error('Sin sitio')); }); }
  const all = () => store('readonly', (s) => s.getAll(), () => [...spare.values()]).then((l) => l.sort((a, b) => b.at - a.at));
  const put = (c) => store('readwrite', (s) => s.put(c), () => { spare.set(c.id, c); });
  const drop = (id) => store('readwrite', (s) => s.delete(id), () => { spare.delete(id); });

  // ---------------------------------------------------------------- grabar
  let rec = Clips.recorder(), busy = false, race = null;
  const reset = () => { rec = Clips.recorder(); };
  const tap = (dt, ev, snap) => Clips.tap(rec, dt, ev, snap);
  const r2 = (v) => Math.round(v * 100) / 100;
  // Carreras: de cada coche, dónde está, hacia dónde mira, su velocidad y si frena, corre con nitro o derrapa.
  function tapRace(S, dt) {
    if (race !== S) { race = S; reset(); } const g = S.g; if (g.phase === 'count' || app.paused || S.over) return;
    Clips.tap(rec, dt, [], () => ({ c: g.cars.map((c) => [r2(c.x), r2(c.z), r2(c.h), r2(Cars.speed(c)), r2(c.st), (c.inp.brake ? 1 : 0) + (c.boost ? 2 : 0) + (c.drift > 0.5 ? 4 : 0) + (c.gone && !c.fin ? 8 : 0)]) }));
  }
  const person = (p) => ({ name: String(p.name || '').slice(0, 24), char: p.char | 0, team: p.team | 0, side: p.side, size: p.size, customization: p.customization, animations: p.animations, customBuild: p.customBuild, boss: p.boss, color: p.color });
  function filming() {
    if (app.screen === 'race' && race) return { sport: 'race', map: race.g.map, circuit: race.circuit, wet: race.g.wet ? 1 : 0, you: race.focus | 0, info: race.names.map((name, i) => ({ name, look: race.look[i] })) };
    const L = app.mode === 'local' && app.local, m = app.mode === 'online' && app.match; if (app.screen !== 'game' || !(L || m)) return null;
    return { sport: L ? L.sport : app.sport, venue: L ? L.venue : m.venue, you: app.you, info: (L ? L.info : m.players).map(person) };
  }
  async function save() {
    const film = filming(), frames = rec.frames.slice(); if (!film || busy) return;
    if (frames.length < 30) return toast('Espera un poco: aún no ha pasado nada que guardar.');
    busy = true; flash();
    try {
      const n = (await all()).length + far.length; if (n >= Clips.MAX) return toast('Ya tienes ' + Clips.MAX + ' clips. Borra alguno para guardar más.');
      const t0 = frames[0].t, dur = frames[frames.length - 1].t - t0, top = Clips.moment(frames), bytes = await Clips.pack(film, frames);
      await put(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), sport: film.sport, dur, bytes, thumb: '' }, Clips.tidy({ name: film.sport === 'race' ? 'Carrera' : top.name, key: top.t == null ? dur / 2 : top.t - t0 }, dur)));
      toast('🎬 Clip guardado. Lo tienes en Clips.'); cloud();
    } catch (e) { console.error(e); toast('No se ha podido guardar el clip.'); } finally { busy = false; }
  }
  // ---- copia en la cuenta: sube lo que falte y apunta lo que haya en otros aparatos (`far`), que se baja al mirarlo
  let far = [], cloudAt = '', syncing = null; const info = (c) => ({ id: c.id, at: c.at, name: c.name, sport: c.sport, dur: c.dur, in: c.in, out: c.out, key: c.key, speed: c.speed, cam: c.cam });
  function cloud() { if (!app.account) { far = []; return Promise.resolve(); } return syncing || (syncing = sync().catch((e) => { if (!e.status) console.error(e); }).finally(() => { syncing = null; })); }
  async function sync() {
    const me = app.account.username, { list, max } = await api('account/clip-mine', {}), local = await all(), have = new Set(list.map((c) => c.id)), here = new Set(local.map((c) => c.id)); if (!app.account || app.account.username !== me) return;
    far = list.filter((c) => !here.has(c.id)); cloudAt = me; let left = max - list.length;
    for (const c of local) { if (have.has(c.id) || (c.own && c.own !== me) || left <= 0) continue; const data = Clips.b64.to(c.bytes); if (data.length > 255000) continue; await api('account/clip-put', Object.assign(info(c), { data })); left--; c.own = me; await put(c); }
    if (app.menuPage === 'clips') load();
  }
  const fetchFar = async (c) => { if (c.bytes) return c; const r = await api('account/clip-load', { id: c.id }); c.bytes = Clips.b64.from(r.data); c.own = app.account.username; await put(c); far = far.filter((q) => q.id !== c.id); return c; };
  function flash() { R.sfx('ui'); const d = document.createElement('div'); d.className = 'cp-flash'; document.body.appendChild(d); setTimeout(() => d.remove(), 450); }
  document.addEventListener('keydown', (e) => {
    if (Game.duo() && (Controls.action('p1', e.code) || Controls.action('p2', e.code))) return;
    if (Controls.action(app.screen === 'race' ? 'race' : 'ball', e.code) === 'clip' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && (app.screen === 'game' || app.screen === 'race') && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); save(); return; }
    if (e.key === 'Escape' && view && view.cv.isConnected) { e.preventDefault(); closeView(); }
  });

  // ---------------------------------------------------------------- proyector
  const look = (l) => { const o = {}; for (const k of Object.keys(l || {})) if (typeof l[k] === 'string' && /^[\w#-]{0,20}$/.test(l[k])) o[k] = l[k]; return Object.assign(Shop.carLook({}), o); };
  // Los clips que llegan de fuera se limpian igual que a la gente que juega online.
  function open(bytes) {
    return Clips.unpack(bytes).then((c) => { const f = c.film; f.info = f.info.map((p) => (f.sport === 'race' ? { name: String((p && p.name) || '').slice(0, 24), look: look(p && p.look) } : Object.assign({}, p, { name: String((p && p.name) || '').slice(0, 24), char: Math.max(0, p.char | 0) % Sim.CHARS.length, team: Math.max(0, p.team | 0) % Sim.TEAMS.length, customization: Sim.normalizeCustomization(p.customization), animations: Sim.normalizeAnimations(p.animations) }))); f.you = f.you | 0; return c; });
  }
  let shown = null; // qué clip y qué fotograma se pintó por última vez: de ahí salen los sonidos
  function sound(c, e) {
    if (c.film.sport !== 'basketball') { Game.playEvent(e, c.film.sport); return; } const info = c.film.info, who = (p) => info[p];
    R.onEvent(e, { color: (side) => R.teamColors(info[side * (info.length / 2)] || info[0]).c1, animation: (p, kind, i) => (who(p) && who(p).animations ? Sim.packAnimation(who(p).animations.pack, kind, i, p) : null) });
  }
  function project(cv, c, t, dt, close, still) {
    const { film, frames } = c, { i, u } = Clips.where(frames, t), a = frames[i], b = frames[Math.min(i + 1, frames.length - 1)];
    if (film.sport === 'race') return Race.film(cv, c, a.s, b.s, u, b.t - a.t, dt, close);
    const x = cv.getContext('2d'), V = R.view, keep = Object.assign({}, V), was = R.quiet, s = Replay.blend(a.s, b.s, u);
    if (!still && (!shown || shown.c !== c || i < shown.i || i > shown.i + 20)) { R.resetFx(); shown = { c, i }; }
    Object.assign(V, { pad: 0, right: 0, demo: false, hd: 1 }, c.cam || {}); R.quiet = still ? 2 : 1;
    try {
      R.setView(cv.width, cv.height, 1); if (!still) { for (let k = shown.i + 1; k <= i; k++) for (const e of frames[k].ev) sound(c, e); shown.i = i; R.fx.stop = 0; }
      const v = { s, info: film.info, you: -1, t, venue: film.venue, clean: true, sport: film.sport, close };
      if (close && film.sport === 'basketball' && !s.sp) { let near = s.p[0]; for (const p of s.p) if (Math.hypot(p.x - s.b.x, p.y - s.b.y) < Math.hypot(near.x - s.b.x, near.y - s.b.y)) near = p; v.focus = { cx: s.b.x * 0.6 + near.x * 0.4, cy: Math.max(250, Math.min(400, s.b.y * 0.35 + 250)), z: 1.5 }; V.hd = 1.5; }
      if (close && film.sport === 'volley') v.replay = { p: 0 };
      x.save(); engineOf(film.sport).drawScene(x, v, Math.max(0.001, dt)); x.restore(); return true;
    } finally { c.cam = { fx: V.fx }; Object.assign(V, keep); R.quiet = was; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; }
  }
  function waiting(cv, t) { const x = cv.getContext('2d'), w = cv.width, h = cv.height; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0d1a3f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffd34d'; x.lineWidth = Math.max(4, w * 0.008); x.lineCap = 'round'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) * 0.08, t * 5, t * 5 + 4.2); x.stroke(); }

  // ---------------------------------------------------------------- pantalla de clips
  let mine = [], inbox = null, week = null, tab = 'mine', view = null, jobs = [], working = false;
  const when = (at) => { const d = Math.floor((new Date().setHours(24, 0, 0, 0) - at) / 864e5); return d <= 0 ? 'Hoy' : d === 1 ? 'Ayer' : 'Hace ' + d + ' días'; };
  const HOW = () => '<div class="hub-panel cp-how"><h3>Cómo se hace un clip</h3><ol><li>' + (isTouch ? '<i>🎬</i><span><b>Toca el botón del clip</b>Está a la izquierda mientras juegas. En las carreras, arriba a la derecha.</span>' : '<kbd translate="no">' + KEY() + '</kbd><span><b>Pulsa esta tecla mientras juegas</b>Cuando pase algo bueno. También vale el botón del clip.</span>') + '</li><li><i>' + Icons.svg('rewind') + '</i><span><b>Se guardan los últimos 10 segundos</b>Lo que acabas de ver, aunque la jugada ya haya pasado.</span></li><li><i>' + Icons.svg('pencil') + '</i><span><b>Recórtalo y mándalo</b>Ponle nombre, cámara lenta o plano de cerca, y envíaselo a tus amigos.</span></li></ol></div>';
  function card(c, own) {
    return '<article class="cp-card"><button type="button" class="cp-pic s-' + c.sport + '" data-act="clip-open" data-id="' + c.id + '"' + (own ? '' : ' data-from="1"') + ' aria-label="Ver el clip">' + (c.thumb ? '<img src="' + c.thumb + '" alt="">' : '<i>' + ICON[c.sport] + '</i>') + '<u>▶</u><em>' + secs((c.out == null ? c.dur : c.out - c.in) || 0) + '</em></button><b class="cp-name">' + esc(c.name) + '</b><small>' + (own ? '' : '<span translate="no">' + esc(c.by) + '</span> · ') + when(c.at) + '</small></article>';
  }
  const tabs = (l) => '<div class="cp-tabs" role="group" aria-label="Qué clips ver">' + l.map(([k, n, x]) => '<button type="button" data-act="clip-tab" data-tab="' + k + '" aria-pressed="' + (tab === k) + '">' + n + (x || '') + '</button>').join('') + '</div>';
  const ends = (n) => (n <= 1 ? 'Acaba esta noche' : 'Quedan ' + n + ' días');
  function voteCard(c) {
    const on = week.voted.includes(c.id);
    return '<article class="cp-card"><button type="button" class="cp-pic s-' + c.sport + '" data-act="clip-open" data-id="' + c.id + '" data-from="w" aria-label="Ver el clip">' + (c.thumb ? '<img src="' + c.thumb + '" alt="">' : '<i>' + ICON[c.sport] + '</i>') + '<u>▶</u><em>' + secs(c.dur) + '</em></button><b class="cp-name">' + esc(c.name) + '</b><small translate="no">' + esc(c.by) + '</small><div class="cp-vote">' + (c.mine ? '<span>Es el tuyo · ' + votes(c.votes) + '</span>' : voteBtn(c, on)) + '</div></article>';
  }
  const votes = (n) => n + (n === 1 ? ' voto' : ' votos'), voteBtn = (c, on) => '<button type="button" class="cp-heart" data-act="clip-vote" data-id="' + c.id + '" aria-pressed="' + on + '"><i aria-hidden="true">♥</i>' + (on ? 'Votado' : 'Votar') + ' <b>' + c.votes + '</b></button>';
  function weekPage() {
    if (!week) return '<div class="cp-none"><p>Cargando…</p></div>'; const w = week.winner;
    return (w ? '<button type="button" class="cp-champ" data-act="clip-open" data-id="' + w.id + '" data-from="w"><i>🏆</i><span><small>Ganador de la semana pasada</small><b>' + esc(w.name) + '</b><em><span translate="no">' + esc(w.by) + '</span> · ' + votes(w.votes) + '</em></span><u>▶</u></button>' : '') +
      '<div class="cp-rule"><b>' + ends(week.days) + '</b><p>Vota las jugadas que más te gusten. El lunes, la más votada sale en la portada para todos.</p>' + (week.list.some((c) => c.mine) ? '' : '<button class="btn small" data-act="clip-tab" data-tab="mine">Presentar un clip mío</button>') + '</div>' +
      (week.list.length ? '<div class="cp-grid">' + week.list.map(voteCard).join('') + '</div>' : '<div class="cp-none"><b>Nadie se ha presentado todavía</b><p>Abre uno de tus clips y preséntalo: puedes ser el primero.</p></div>');
  }
  function render() {
    const box = $('#clipsBody'); if (!box) return; const fresh = news();
    box.innerHTML = Scenes.banner('clips', '#1b1240', 'Clips', '<p>Guarda tus mejores jugadas y enséñaselas a tus amigos</p>') + HOW() +
      tabs([['mine', 'Mis clips', mine.length ? ' <small>' + mine.length + '/' + Clips.MAX + '</small>' : ''], ['week', 'De la semana'], ['in', 'De amigos', fresh ? ' <u>' + fresh + '</u>' : '']]) +
      (tab === 'week' ? weekPage() : tab === 'mine' ? (mine.length ? '<div class="cp-grid">' + mine.map((c) => card(c, true)).join('') + '</div>' + (app.account ? '<p class="acc-note">Tus clips se guardan también en tu cuenta: los tendrás en cualquier aparato.</p>' : '<div class="cp-rule"><b>Estos clips solo están en este aparato</b><p>Entra con tu cuenta y no los perderás aunque cambies de móvil u ordenador.</p><button class="btn small primary" data-act="account-login">Entrar o crear cuenta</button></div>') : '<div class="cp-none"><b>Todavía no tienes clips</b><p>Juega un partido y guarda tu primera jugada.</p></div>')
        : !app.account ? '<div class="cp-none"><b>Entra con tu cuenta</b><p>Hace falta para mandar clips a tus amigos y recibir los suyos.</p><button class="btn primary" data-act="account-login">Entrar o crear cuenta</button></div>'
          : !inbox ? '<div class="cp-none"><p>Cargando…</p></div>' : inbox.length ? '<div class="cp-grid">' + inbox.map((c) => card(c, false)).join('') + '</div><p class="acc-note">Los clips recibidos se borran solos al mes. Si uno te gusta, guárdalo en los tuyos.</p>' : '<div class="cp-none"><b>Nadie te ha mandado un clip todavía</b><p>Cuando un amigo te mande uno, saldrá aquí.</p></div>');
    if (window.Icons) Icons.sweep(box); if (window.Scenes) Scenes.refresh(box);
    jobs = tab === 'mine' ? mine.filter((c) => !c.thumb && !c.bad) : tab === 'week' && week ? week.list.slice(0, 12).filter((c) => !c.thumb && !c.bad) : [];
  }
  const load = () => all().then((l) => { const here = new Set(l.map((c) => c.id)); mine = l.concat(far.filter((c) => !here.has(c.id))).sort((a, b) => b.at - a.at); if (app.menuPage === 'clips') render(); }).catch((e) => console.error(e));
  const seenAt = () => { try { return +localStorage.getItem('hoopstars.clipsvistos') || 0; } catch (e) { return 0; } };
  const news = () => (inbox || []).filter((c) => c.at > seenAt()).length;
  function badge() { const b = $('#lbClips'), n = news(); if (b) { b.textContent = n || ''; b.classList.toggle('hidden', !n); } }
  const markSeen = () => { if (inbox && inbox.length && inbox[0].at > seenAt()) try { localStorage.setItem('hoopstars.clipsvistos', inbox[0].at); } catch (e) { /* sin memoria */ } badge(); };
  async function mail() { if (!app.account) { inbox = null; badge(); return; } try { inbox = (await api('account/clip-box', {})).list; } catch (e) { if (!inbox) inbox = []; } badge(); if (app.menuPage === 'clips' && !view) render(); }
  async function weekly() { try { const had = new Map((week ? week.list : []).map((c) => [c.id, c])); week = await api('account/clip-week', {}); for (const c of week.list) { const o = had.get(c.id); if (o) { c.thumb = o.thumb; c.bytes = o.bytes; c.bad = o.bad; } } champ(); } catch (e) { if (!week) week = { days: 7, list: [], voted: [] }; } if (app.menuPage === 'clips' && tab === 'week' && !view) render(); }
  // El ganador, en la portada: una línea y el botón de verlo.
  function champ() { const b = $('#lbClip'), w = week && week.winner; if (!b) return; b.classList.toggle('hidden', !w || Game.isNew()); if (w) { b.innerHTML = '<i>🏆</i><span>Clip de la semana: <b>' + esc(w.name) + '</b></span><u aria-hidden="true">▶</u>'; if (window.Icons) Icons.sweep(b); } }
  // Las fotos de cada clip se hacen una vez, de una en una, y se guardan con él.
  async function picture() {
    const c = jobs[0], pub = c && c.votes != null; if (!c || working || view) return; working = true;
    try {
      if (pub && !c.bytes) c.bytes = Clips.b64.from((await api('account/clip-weekget', { id: c.id })).data);
      const o = await open((pub ? c : await fetchFar(c)).bytes), cv = document.createElement('canvas'); cv.width = 480; cv.height = 270; const at = Math.max(0, c.key - (c.sport === 'basketball' ? 0.12 : 0.05));
      if (c.sport === 'race' && !window.RaceGL) { await Race.load(); await new Promise((r) => setTimeout(r, 60)); }
      if (view) return; if (project(cv, o, at, 0.016, false, true)) { c.thumb = cv.toDataURL('image/jpeg', 0.75); if (!pub) await put(c); const b = document.querySelector('.cp-pic[data-id="' + c.id + '"]'); if (b) { const i = b.querySelector('i'); if (i) i.outerHTML = '<img src="' + c.thumb + '" alt="">'; } } else c.bad = 1;
      if (c.sport === 'race' && jobs.length < 2) Race.film(null);
    } catch (e) { console.error('Foto del clip', e); c.bad = 1; } finally { working = false; if (!view) jobs = jobs.filter((q) => q !== c); }
  }

  // ---------------------------------------------------------------- ver y editar
  async function openView(id, from, given) {
    const c = given || (from === 'w' ? week && (week.list.find((q) => q.id === id) || (week.winner && week.winner.id === id && week.winner)) : from ? (inbox || []).find((q) => q.id === id) : mine.find((q) => q.id === id)); if (!c) return;
    Game.showPanel('<div class="panel cp-view"><div class="cp-screen"><canvas id="cpCv" width="960" height="540" aria-label="Clip"></canvas></div><div class="cp-bar"><button type="button" id="cpPlay" data-act="clip-play" aria-label="Pausa">❚❚</button><input type="range" id="cpAt" min="0" max="1000" value="0" aria-label="Momento del clip"><span id="cpT">0,0 s</span></div><div id="cpMore"></div></div>');
    const w = view = { c, from, cv: $('#cpCv'), t: 0, playing: true, edit: null, o: null, m: null }; more();
    $('#cpAt').addEventListener('input', (e) => { if (view !== w || !w.o) return; const m = now(); w.playing = false; w.t = m.in + (m.out - m.in) * e.target.value / 1000; face(); });
    try {
      if (from && !c.bytes) { const r = await api(from === 'w' || from === 'p' ? 'account/clip-weekget' : 'account/clip-get', { id }); c.bytes = Clips.b64.from(r.data); } else if (!from) await fetchFar(c);
      const o = await open(c.bytes); if (from === 'w' || from === 'p') for (const p of o.film.info) if (Maker.rude(p.name)) p.name = 'Jugador'; /* lo ve todo el mundo */ if (o.film.sport === 'race') await Race.load(); if (view !== w) return; w.o = o; w.m = Clips.tidy(c, o.dur); w.t = w.m.in;
    } catch (e) { console.error(e); if (view === w) { closeView(); toast(e.status || /clip/i.test(e.message) ? e.message : 'No se ha podido abrir el clip.'); if (from === 'w') weekly(); else if (from) mail(); } }
  }
  const now = () => view.edit || view.m, face = () => { const b = $('#cpPlay'); if (b && view) { b.textContent = view.playing ? '❚❚' : '▶'; b.setAttribute('aria-label', view.playing ? 'Pausa' : 'Reproducir'); } };
  function closeView() { const had = view; view = null; shown = null; Game.hidePanel(); R.resetFx(); if (window.Race && Race.film) Race.film(null); if (had && app.menuPage === 'clips') render(); }
  const seg = (k, now, o) => '<div class="seg cp-seg" role="group">' + Object.entries(o).map(([v, n]) => '<button type="button" data-act="clip-set" data-k="' + k + '" data-v="' + v + '" class="' + (now === v ? 'on' : '') + '" aria-pressed="' + (now === v) + '">' + n + '</button>').join('') + '</div>';
  function more() {
    const w = view, c = w.c, box = $('#cpMore'), e = w.edit; if (!box) return;
    if (e) box.innerHTML = '<div class="cp-edit"><label>Nombre<input id="cpName" maxlength="' + Clips.NAME + '" value="' + esc(e.name) + '" autocomplete="off"></label><label>Empieza <b id="cpInT">' + secs(e.in) + '</b><input type="range" id="cpIn" min="0" max="' + Math.floor(w.o.dur * 10) + '" value="' + Math.round(e.in * 10) + '"></label><label>Acaba <b id="cpOutT">' + secs(e.out) + '</b><input type="range" id="cpOut" min="0" max="' + Math.floor(w.o.dur * 10) + '" value="' + Math.round(e.out * 10) + '"></label><div class="cp-line"><span>Velocidad</span>' + seg('speed', e.speed, c.sport === 'race' ? { n: Clips.SPEEDS.n, s: Clips.SPEEDS.s } : Clips.SPEEDS) + '</div><div class="cp-line"><span>Cámara</span>' + seg('cam', e.cam, Clips.CAMS) + '</div></div><div class="cp-acts"><button class="btn primary" data-act="clip-keep">Guardar cambios</button><button class="btn ghost" data-act="clip-back">Cancelar</button></div>';
    else if (w.from === 'p') box.innerHTML = '<h2 class="cp-title">' + esc(c.name) + '</h2><p class="cp-by">De <b translate="no">' + esc(c.by) + '</b></p><div class="cp-acts"><button class="btn ghost" data-act="clip-close">Cerrar</button></div>';
    else if (w.from === 'w') { const now = week.list.some((q) => q.id === c.id); box.innerHTML = '<h2 class="cp-title">' + esc(c.name) + '</h2><p class="cp-by">De <b translate="no">' + esc(c.by) + '</b> · ' + votes(c.votes) + '</p><div class="cp-acts">' + (now && !c.mine ? voteBtn(c, week.voted.includes(c.id)) : '') + (c.mine && now ? '<button class="btn danger" data-act="clip-leave">Retirarlo</button>' : week.boss ? '<button class="btn danger" data-act="clip-leave">Quitarlo (eres el dueño)</button>' : '') + '<button class="btn ghost" data-act="clip-close">Cerrar</button></div>'; }
    else box.innerHTML = '<h2 class="cp-title">' + esc(c.name) + '</h2>' + (w.from ? '<p class="cp-by">De <b translate="no">' + esc(c.by) + '</b></p>' : '') + '<div class="cp-acts">' + (w.from ? '<button class="btn primary" data-act="clip-copy">Guardar en mis clips</button>' : '<button class="btn primary" data-act="clip-share">Enviar a un amigo</button><button class="btn" data-act="clip-enter">Presentar a clip de la semana</button><button class="btn" data-act="clip-edit">Editar</button>') + '<button class="btn danger" data-act="clip-del">Borrar</button><button class="btn ghost" data-act="clip-close">Cerrar</button></div><div id="cpPals"></div>';
    if (window.Icons) Icons.sweep(box);
  }
  function pals() {
    const box = $('#cpPals'); if (!box) return; const l = app.account ? Lobby.pals() : [];
    box.innerHTML = !app.account ? '<div class="cp-none"><p>Para mandar clips hace falta una cuenta.</p><button class="btn primary" data-act="account-login">Entrar o crear cuenta</button></div>' : !l.length ? '<div class="cp-none"><p>Aún no tienes amigos guardados. Añádelos en la pantalla Amigos.</p></div>'
      : '<div class="cp-pals">' + l.map((f) => '<div class="fr-pal' + (f.on ? ' on' : '') + '"><i aria-hidden="true"></i><span><b translate="no">' + esc(f.name) + '</b><small>' + (f.on ? 'Conectado' : 'Lo verá cuando entre') + '</small></span><button class="btn small primary" data-act="clip-send" data-user="' + esc(f.user) + '">Enviar</button></div>').join('') + '</div>';
    box.scrollIntoView({ block: 'nearest' });
  }
  async function ship(el) {
    if (!view || !view.o) return; el.disabled = true; el.textContent = 'Enviando…';
    try {
      await api('account/clip-send', Object.assign({ to: el.dataset.user }, await parcel())); el.textContent = 'Enviado ✓'; R.sfx('ui');
    } catch (e) { el.disabled = false; el.textContent = 'Enviar'; toast(e.message); }
  }
  // Lo que se manda: solo el trozo elegido. Sirve lo abierto o, con `parcelOf`, cualquiera de los míos.
  async function parcelOf(id) { const c = mine.find((q) => q.id === id); if (!c) throw new Error('Ese clip ya no existe.'); const o = await open((await fetchFar(c)).bytes); return parcel({ c, o, m: Clips.tidy(c, o.dur) }); }
  async function parcel(w = view) {
    const m = w.m, key = Math.max(0, m.key - m.in), data = w.data || (w.data = Clips.b64.to(await Clips.pack(Object.assign({}, w.o.film), Clips.slice(w.o.frames, m.in, m.out))));
    return { name: m.name, by: app.name, sport: w.c.sport, dur: m.out - m.in, speed: m.speed, cam: m.cam, key, data };
  }
  document.addEventListener('input', (e) => {
    const w = view, m = w && w.edit; if (!m) return;
    if (e.target.id === 'cpName') { m.name = e.target.value; return; } const v = e.target.value / 10;
    if (e.target.id === 'cpIn') { m.in = Math.max(0, Math.min(v, m.out - Clips.MIN_CUT)); e.target.value = Math.round(m.in * 10); w.t = m.in; } else if (e.target.id === 'cpOut') { m.out = Math.min(w.o.dur, Math.max(v, m.in + Clips.MIN_CUT)); e.target.value = Math.round(m.out * 10); w.t = Math.max(m.in, m.out - 0.8); } else return;
    $('#cpInT').textContent = secs(m.in); $('#cpOutT').textContent = secs(m.out);
  });
  Object.assign(Game.acts, {
    'clip-save': () => save(),
    'clip-tab': (el) => { tab = el.dataset.tab; render(); if (tab === 'in') { mail().then(markSeen); } else if (tab === 'week') weekly(); },
    'clip-open': (el) => openView(el.dataset.id, el.dataset.from || ''),
    'clip-champ': () => { if (week && week.winner) openView(week.winner.id, 'w'); },
    'clip-vote': async (el) => {
      if (!app.account) return Game.askAccount('Para votar hace falta una cuenta. Así cada persona vota una vez.');
      const c = week && week.list.find((q) => q.id === el.dataset.id); if (!c) return; el.disabled = true;
      try { const r = await api('account/clip-vote', { id: c.id }); c.votes = r.votes; week.voted = week.voted.filter((id) => id !== c.id).concat(r.on ? c.id : []); R.sfx('ui'); } catch (e) { toast(e.message); }
      for (const b of document.querySelectorAll('.cp-heart[data-id="' + c.id + '"]')) b.outerHTML = voteBtn(c, week.voted.includes(c.id));
    },
    'clip-enter': async (el) => {
      if (!app.account) return Game.askAccount('Para presentar un clip hace falta una cuenta.'); if (!view || !view.o) return;
      if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Lo verá todo el mundo. ¿Presentar?'; return; } el.disabled = true; el.textContent = 'Enviando…';
      try { await api('account/clip-enter', await parcel()); toast('¡Presentado! Ahora, a por los votos.'); closeView(); tab = 'week'; week = null; render(); weekly(); } catch (e) { el.disabled = false; delete el.dataset.sure; el.textContent = 'Presentar a clip de la semana'; toast(e.message); }
    },
    'clip-leave': async (el) => { const w = view; if (!w) return; if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro?'; return; } el.disabled = true; try { await api('account/clip-leave', { id: w.c.id }); closeView(); toast('Clip retirado.'); weekly(); } catch (e) { el.disabled = false; toast(e.message); } },
    'clip-play': () => { if (view) { view.playing = !view.playing; face(); } },
    'clip-close': closeView,
    'clip-edit': () => { if (view && view.o) { view.edit = Object.assign({}, view.m); more(); } },
    'clip-back': () => { if (view) { view.edit = null; view.t = view.m.in; more(); } },
    'clip-set': (el) => { if (!view || !view.edit) return; view.edit[el.dataset.k] = el.dataset.v; for (const b of el.parentNode.children) { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } if (el.dataset.v === 'm') view.t = Math.max(view.edit.in, view.edit.key - 1); view.playing = true; face(); },
    'clip-keep': async () => { const w = view; if (!w || !w.edit) return; w.m = Clips.tidy(w.edit, w.o.dur); w.edit = null; w.data = null; Object.assign(w.c, w.m); w.t = w.m.in; more(); try { await put(w.c); toast('Clip guardado.'); if (app.account && w.c.own === app.account.username) api('account/clip-put', info(w.c)).catch((e) => toast(e.message)); } catch (e) { toast('No se ha podido guardar el clip.'); } },
    'clip-copy': async (el) => { const w = view; if (!w || !w.o) return; if (mine.length >= Clips.MAX) return toast('Ya tienes ' + Clips.MAX + ' clips. Borra alguno para guardar más.'); el.disabled = true; try { const c = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), sport: w.o.film.sport, dur: w.o.dur, bytes: w.c.bytes, thumb: '' }, w.m); await put(c); mine.unshift(c); el.textContent = 'Guardado ✓'; cloud(); } catch (e) { el.disabled = false; toast('No se ha podido guardar el clip.'); } },
    'clip-share': () => { send({ t: 'friends' }); pals(); },
    'clip-send': ship,
    'clip-del': async (el) => { const w = view; if (!w) return; if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = '¿Seguro?'; setTimeout(() => { if (el.isConnected) { delete el.dataset.sure; el.textContent = 'Borrar'; } }, 4000); return; } el.disabled = true; try { if (w.from) { await api('account/clip-drop', { id: w.c.id }); inbox = inbox.filter((q) => q !== w.c); } else { if (app.account && (w.c.own === app.account.username || !w.c.own)) await api('account/clip-rm', { id: w.c.id }); far = far.filter((q) => q.id !== w.c.id); await drop(w.c.id); mine = mine.filter((q) => q !== w.c); } if (view === w) closeView(); toast('Clip borrado.'); } catch (e) { el.disabled = false; toast(e.message || 'No se ha podido borrar.'); } },
  });
  function draw(t, dt) {
    const w = view; if (!w) { if (jobs.length) picture(); return; } if (!w.cv.isConnected) { view = null; shown = null; if (window.Race && Race.film) Race.film(null); return; }
    const W = Math.min(1280, Math.round(w.cv.clientWidth * Math.min(2, window.devicePixelRatio || 1))), H = Math.round(W * 9 / 16); if (W > 50 && w.cv.width !== W) { w.cv.width = W; w.cv.height = H; }
    if (!w.o) { waiting(w.cv, t); return; } const m = now(), step = w.playing ? dt * Clips.pace(m, w.t) : 0; w.t += step; if (w.t >= m.out) w.t = m.in; if (w.t < m.in) w.t = m.in;
    try { if (!project(w.cv, w.o, w.t, step, m.cam === 'close')) waiting(w.cv, t); } catch (e) { console.error('Clip', e); closeView(); toast('El clip está estropeado.'); return; }
    const at = $('#cpAt'); if (document.activeElement !== at || w.playing) at.value = Math.round((w.t - m.in) / (m.out - m.in) * 1000); const T = secs(w.t - m.in); if ($('#cpT').textContent !== T) $('#cpT').textContent = T;
  }
  Game.pages.clips = { render() { render(); load(); mail(); cloud(); if (tab === 'week') weekly(); }, draw, song: 'menu' };
  Game.onLeave.push(reset);
  let known = null; setInterval(() => { const u = app.account ? app.account.username : ''; if (u !== known && !document.hidden && app.screen === 'menu') { known = u; far = []; mail(); cloud(); weekly(); } }, 3000);
  window.ClipsUI = { tap, tapRace, save, reset, incoming(m) { toast('🎬 ' + m.name + ' te ha mandado un clip.'); mail(); }, pals: () => { if (view && $('#cpPals') && $('#cpPals').firstChild && !document.querySelector('#cpPals [data-act="clip-send"]')) pals(); }, get view() { return view; }, get list() { return mine; }, parcelOf, draw, show: (c) => openView(c.id, 'p', c), ready: () => load(), cloud, weekly, champ, get week() { return week; } };
})();
