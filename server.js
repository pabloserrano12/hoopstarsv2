/* HoopStars V2 - static HTTP and WebSocket server */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Sim = require('./public/sim.js');
const Football = require('./public/football.js');
const Turbo = require('./public/turbo.js');
const Volley = require('./public/volley.js');
const Sports = require('./public/sports.js');
const { createVotes } = require('./vote.js');
const { createBets } = require('./bets.js');
const ENGINES = { basketball: Sim, football: Football, volley: Volley, turbo: Turbo }; // las carreras van aparte (startRace)
const Cars = require('./public/cars.js');
const World = require('./public/world.js');
const Maker = require('./public/maker.js');
const Circuit = require('./public/circuit.js');
const { createAccounts } = require('./accounts.js');

const PORT = process.env.PORT || 3000;
const DUR_OVERRIDE = +process.env.DUR_OVERRIDE || 0; // solo para pruebas
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const accounts = createAccounts({ dataDir: DATA_DIR, notify: (user, msg) => { for (const o of online(user)) o.send(msg); }, tellId: (id, msg) => { for (const o of conns.values()) if (o.alive && (o.user ? 'u:' + o.user === id : false) || (o.gid && 'd:' + crypto.createHash('sha256').update(o.gid).digest('hex').slice(0, 24) === id)) o.send(msg); } });

// ------------------------------------------------------------------ HTTP
// La versión (?v=) de cada archivo sale de su contenido y la pone el servidor: el navegador puede guardarlo para siempre,
// porque si el archivo cambia también cambia su dirección.
const marks = new Map(), digest = (data) => crypto.createHash('sha1').update(data).digest('hex').slice(0, 10);
function mark(name) {
  try {
    const st = fs.statSync(path.join(PUBLIC, name)), was = marks.get(name); if (was && was.at === st.mtimeMs && was.size === st.size) return was.v;
    const v = digest(fs.readFileSync(path.join(PUBLIC, name))); marks.set(name, { at: st.mtimeMs, size: st.size, v }); return v;
  } catch (e) { return ''; }
}
// Enlaces directos a un deporte: es la misma página, que se abre con ese deporte elegido.
const LINKS = { '/baloncesto': 'Baloncesto', '/futbol': 'Fútbol', '/fútbol': 'Fútbol', '/voleibol': 'Voleibol', '/voley': 'Voleibol', '/turbogol': 'Turbogol', '/carreras': 'Carreras de coches', '/coches': 'Carreras de coches' };
// La página con la versión de cada archivo, y una versión de todo junto para saber si alguien tiene abierta una vieja.
function fullPage() {
  const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8').replace(/([\w-]+\.(?:js|css))\?v=[\w-]*/g, (all, name) => { const v = mark(name); return v ? name + '?v=' + v : all; }), v = digest(html);
  return { v, html: html.replace('<meta name="build" content="">', '<meta name="build" content="' + v + '">') };
}
let built = { v: '', at: 0 };
function build() { if (Date.now() - built.at > 10000) { try { built = { v: fullPage().v, at: Date.now() }; } catch (e) { /* se queda la de antes */ } } return built.v; }
function home(req, res, sport) {
  let html; try { html = fullPage().html; } catch (e) { res.writeHead(500); res.end('500'); return; }
  if (sport) html = html.replace(/(<title>|og:title" content=")/g, '$1' + sport + ' · ');
  const etag = 'W/"' + digest(html) + '"', head = { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache', ETag: etag, 'X-HoopStars': '1' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
  res.writeHead(200, head); res.end(html);
}
const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { url = null; }
  // Una URL mal formada (/%) o con un byte nulo (/%00) lanzaría una excepción y cerraría el servidor.
  if (url === null || url.includes('\0')) { res.writeHead(400); res.end('400'); return; }
  if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  if (/^\/(privacidad|privacy)\/?$/i.test(url)) { fs.readFile(path.join(PUBLIC, 'privacidad.html'), (bad, data) => { res.writeHead(bad ? 404 : 200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' }); res.end(bad ? '404' : data); }); return; }
  if (accounts.handle(req, res, url)) return;
  const link = url.toLowerCase().normalize('NFC').replace(/(.)\/$/, '$1');
  if (link === '/' || link === '/index.html' || LINKS[link]) {
    if (link !== '/' && url.endsWith('/')) { const q = req.url.indexOf('?'); res.writeHead(302, { Location: encodeURI(link) + (q < 0 ? '' : req.url.slice(q)) }); res.end(); return; } // con la barra final fallarían los archivos
    return home(req, res, LINKS[link]);
  }
  const file = path.normalize(path.join(PUBLIC, url));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end('403'); return; }
  // Si el navegador ya tiene la última versión, no se vuelve a mandar.
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('404'); return; }
    const etag = 'W/"' + st.size.toString(36) + '-' + Math.round(st.mtimeMs).toString(36) + '"', head = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag };
    const v = (/[?&]v=([\w-]+)/.exec(req.url) || [])[1]; if (v && v === mark(path.relative(PUBLIC, file))) head['Cache-Control'] = 'public, max-age=31536000, immutable';
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
    fs.readFile(file, (bad, data) => { if (bad) { res.writeHead(404); res.end('404'); return; } res.writeHead(200, head); res.end(data); });
  });
});

// ------------------------------------------------------------- WebSocket
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function frame(str, op) {
  const payload = Buffer.from(str);
  const len = payload.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | (op || 1), len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | (op || 1); head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | (op || 1); head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, payload]);
}

let nextConn = 1;
const conns = new Map();
// Corte de red: se guarda el sitio un rato por si vuelve. Si estaba jugando, el rival espera menos.
const HOLD = +process.env.HOLD_MS || 80000, HOLD_MATCH = Math.min(HOLD, 60000), FREEZE = +process.env.FREEZE_S || 6, SILENCE = 70000, QUIET = 7000;
const SLOW = 256 * 1024, STUCK = 4 * 1024 * 1024; // datos sin enviar: a partir de aquí se saltan fotogramas o se corta

class Conn {
  constructor(socket) {
    this.socket = socket; this.buf = Buffer.alloc(0); this.frag = []; this.alive = true;
    this.id = nextConn++;
    this.name = 'Jugador'; this.char = 0; this.team = 0; this.animations = Sim.normalizeAnimations();
    this.customBuild = false; this.build = Sim.normalizeBuild(); this.customization = Sim.normalizeCustomization();
    this.user = ''; this.authSeq = 0; this.gid = ''; this.emoteAt = 0;
    this.away = false; this.asks = new Set(); this.wants = new Map(); this.rung = new Map(); this.askAt = 0;
    this.party = null; this.match = null; this.slot = -1; this.spec = null; this.queued = null;
    this.msgCount = 0; this.msgWin = Date.now(); this.chatN = 0; this.chatAt = 0;
    this.key = crypto.randomBytes(12).toString('hex'); this.lost = this.wasCut = false; this.timers = []; this.looksSeen = ''; this.look = null; this.said = false; this.lobbySeen = ''; this.pals = new Set(); this.knocks = new Map();
    conns.set(this.id, this); this.listen(socket);
  }
  listen(socket) {
    this.socket = socket; this.buf = Buffer.alloc(0); this.frag = []; this.fragLen = 0; this.heard = Date.now();
    const mine = (f) => (d) => { if (this.socket === socket) f(d); };
    socket.on('data', mine((d) => this.onData(d))); socket.on('close', mine(() => this.onLost())); socket.on('end', () => { if (this.socket === socket) this.onLost(); socket.destroy(); }); socket.on('error', mine(() => this.onLost()));
    socket.setNoDelay(true);
  }
  // Se ha cortado sin despedirse: se le espera si tenía grupo o partido.
  onLost() {
    if (!this.lost && this.match && !this.match.ended && this.slot >= 0) accounts.visits.dropped(this);
    if (!this.alive || this.lost) return;
    if (!this.party && !this.match) { this.onClose(); return; }
    this.lost = true; leaveQueue(this); try { this.socket.destroy(); } catch (e) { /* */ }
    if (this.match && !this.match.ended && this.slot >= 0) this.match.engine.setInput(this.match.g.players[this.slot].inp, {});
    this.pinged = false; this.timers = [setTimeout(() => { if (this.lost && this.match) leaveMatch(this); }, HOLD_MATCH), setTimeout(() => { if (this.lost) this.onClose(); }, HOLD)];
    if (this.match) missing(this, true);
    if (this.party) broadcastParty(this.party);
  }
  // Vuelve con otra conexión: sigue siendo la misma persona, en el mismo sitio.
  adopt(other) {
    const socket = other.socket, old = this.socket, rest = other.buf;
    this.timers.forEach(clearTimeout); this.timers = []; other.alive = false; conns.delete(other.id);
    this.lost = false; this.looksSeen = ''; this.lobbySeen = ''; this.listen(socket); if (old !== socket) try { old.destroy(); } catch (e) { /* */ }
    const now = this.match || this.spec, m = this.match, sub = m && !m.ended && ((m.stand && m.stand.delete(this.slot)) || (m.g.auto && m.g.auto.delete(this.slot))) ? 1 : 0; if (sub && m.sport !== 'race') m.engine.setInput(m.g.players[this.slot].inp, {}); accounts.visits.leave(other); if (m) missing(this, false);
    this.send({ t: 'resume', ok: 1, id: this.id, party: this.party ? 1 : 0, match: now && !now.ended ? now.id : 0, sub, ...(this.after && Date.now() - this.after.at < 90000 ? { end: this.after } : {}) }); this.after = null;
    if (this.party) broadcastParty(this.party);
    if (now && !now.ended) this.send(startMsg(now, this.match ? this.slot : -1, true));
    if (rest.length) this.onData(rest);
  }
  send(obj) {
    if (!this.alive || this.lost) return;
    if (this.socket.writableLength > STUCK) { this.onLost(); return; }
    try { this.socket.write(frame(typeof obj === 'string' ? obj : JSON.stringify(obj))); } catch (e) { /* ignore */ }
  }
  // Fotogramas: si su red va atascada, se le salta alguno en vez de acumularlos.
  sendSnap(str) { if (this.socket.writableLength < SLOW) this.send(str); }
  onData(chunk) {
    this.heard = Date.now(); const socket = this.socket;
    this.buf = Buffer.concat([this.buf, chunk]);
    while (this.alive && this.socket === socket) {
      const buf = this.buf;
      if (buf.length < 2) return;
      const fin = !!(buf[0] & 0x80), op = buf[0] & 0x0f, masked = !!(buf[1] & 0x80);
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 65536) { this.close(); return; }
      let mask = null;
      if (masked) { if (buf.length < off + 4) return; mask = buf.subarray(off, off + 4); off += 4; }
      if (buf.length < off + len) return;
      const payload = Buffer.from(buf.subarray(off, off + len));
      this.buf = buf.subarray(off + len);
      if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      if (op === 0x8) { this.onLost(); return; } // cerrar o recargar la página: quien no vuelve se despide con «bye»
      if (op === 0x9) { try { this.socket.write(frame(payload.toString(), 0xA)); } catch (e) { /* */ } continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) {
        if (op !== 0x0) { this.frag = []; this.fragLen = 0; }
        this.frag.push(payload); if ((this.fragLen += len) > 65536) { this.close(); return; }
        if (fin) { const text = Buffer.concat(this.frag).toString('utf8'); this.frag = []; this.onText(text); }
      }
    }
  }
  onText(text) {
    const now = Date.now();
    if (now - this.msgWin > 1000) { this.msgWin = now; this.msgCount = 0; }
    if (++this.msgCount > 200) return;
    let m;
    try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    try { handle(this, m); } catch (e) { console.error('handler error', e); }
  }
  close() {
    if (!this.alive) return;
    try { this.socket.end(); } catch (e) { /* */ }
    this.onClose();
  }
  onClose() {
    if (!this.alive) return;
    this.alive = false; this.timers.forEach(clearTimeout);
    conns.delete(this.id);
    disconnect(this);
  }
}

server.on('upgrade', (req, socket, head) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const c = new Conn(socket);
  c.info = { ip: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || socket.remoteAddress || '', country: req.headers['cf-ipcountry'], agent: req.headers['user-agent'] };
  c.send({ t: 'welcome', id: c.id, key: c.key, v: build() });
  if (head && head.length) c.onData(head);
});

// keepalive (Render corta conexiones inactivas)
setInterval(() => {
  // Quien lleva mucho sin dar señales se ha ido aunque su red no lo haya dicho.
  for (const c of [...conns.values()]) { if (c.lost) continue; if (Date.now() - c.heard > SILENCE) { c.onLost(); continue; } try { c.socket.write(frame('', 0x9)); } catch (e) { /* */ } }
}, 25000);

// ------------------------------------------------------------- utilidades
const clean = (s, n) => (typeof s === 'string' ? s : typeof s === 'number' ? String(s) : '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DURS = [30, 60, 90, 120], LAPS = [1, 2, 3, 5], CUTS = ['ko', 'half', '0', '2', '4', '8', '16'];
const durOf = (d) => DUR_OVERRIDE || d;

function profile(c, m) {
  c.look = null; c.name = clean(m.name, 14) || 'Jugador';
  c.char = ((m.char | 0) % Sim.CHARS.length + Sim.CHARS.length) % Sim.CHARS.length;
  c.team = ((m.team | 0) % Sim.TEAMS.length + Sim.TEAMS.length) % Sim.TEAMS.length;
  c.animations = Sim.normalizeAnimations(m.animations);
  c.customBuild = m.customBuild === true;
  c.build = Sim.normalizeBuild(m.build);
  c.customization = Sim.normalizeCustomization(m.customization);
  const forge = c.customization.forge; if (forge) { if (Maker.rude(forge.n)) forge.n = 'Mi habilidad'; if (Maker.rude(forge.say)) forge.say = ''; for (const s of forge.steps) if (Maker.rude(s.w)) s.w = ''; } // sus textos los ve el rival
}

// ----------------------------------------------------------------- manejo
// Cola de partida rápida por tamaño. `any`: al jugador le vale cualquier deporte.
const queues = new Map([[2, []], [4, []]]);
// Personas, no conexiones: dos pestañas son la misma, y no cuenta quien se ha quedado sin red ni quien no ha llegado a presentarse.
const who = (c) => (c.user ? 'u:' + c.user : c.gid || c.id);
const people = () => new Set([...conns.values()].filter((c) => c.said && !c.lost).map(who)).size;
// La gente conectada que ve cada uno: sin nombres de cuenta ni códigos de grupo.
const ROSTER_MAX = 60;
function roster(c) {
  const all = new Map(), mine = who(c), busy = (o) => (o.match || o.spec || o.away ? 1 : 0), size = (o) => (o.party ? o.party.members.size : 0);
  for (const o of conns.values()) {
    if (!o.said || o.lost || who(o) === mine) continue;
    const had = all.get(who(o)); if (!had || busy(o) + size(o) > busy(had) + size(had)) all.set(who(o), o); // con varias pestañas, la que está usando
  }
  const list = [...all.values()].map((o) => ({ id: o.id, name: o.name, acc: o.user ? 1 : 0, busy: busy(o), grp: size(o) > 1 ? size(o) : 0, open: size(o) > 1 && o.party.settings.open ? 1 : 0, here: o.party && o.party === c.party ? 1 : 0, pal: o.user && c.pals.has(o.user) ? 1 : 0 }));
  return { t: 'people', n: list.length, list: list.sort((a, b) => b.pal - a.pal || a.busy - b.busy || a.name.localeCompare(b.name)).slice(0, ROSTER_MAX) };
}
// Pedir algo a otra persona: sin repetirlo cada poco, y si dice que no, se le deja tranquila un rato.
const ASK_AGAIN = 30000, ASK_NO = 300000;
function knock(c, to, kind) {
  const key = kind + '|' + who(c), now = Date.now();
  if ((to.knocks.get(key) || 0) > now) { c.send({ t: 'error', msg: 'Ya se lo has pedido a ' + to.name + '. Espera un poco.' }); return false; }
  if (to.knocks.size > 200) to.knocks.clear();
  to.knocks.set(key, now + ASK_AGAIN); return true;
}
const someone = (c, id) => { const o = conns.get(id | 0); if (o && o.said && !o.lost && o !== c) return o; c.send({ t: 'error', msg: 'Esa persona ya se ha ido.' }); return null; };
const hurry = (c) => { if (Date.now() - c.askAt < 1000) { c.send({ t: 'error', msg: 'Espera un momento antes de pedir otra cosa.' }); return true; } c.askAt = Date.now(); return false; };
const full = (p) => (p.members.size >= 32 ? 'El grupo está lleno (máximo 32).' : p.t && p.t.status === 'running' ? 'Hay un torneo en curso en ese grupo.' : '');
function joinParty(c, p) {
  leaveQueue(c); leaveParty(c);
  // Quien estaba solo buscando rival deja de buscar: ya tiene con quién jugar.
  for (const mem of p.members.values()) if (mem.queued) { leaveQueue(mem); mem.send({ t: 'queue', state: 'idle' }); }
  p.members.set(c.id, c); c.party = p; c.away = false; p.asks.delete(c.id);
  sys(p, c.name + ' se ha unido.');
  broadcastParty(p);
}
// Quién hay conectado y si alguien busca rival: se avisa a los que están en el menú, como mucho cada segundo.
setInterval(() => {
  const waiting = queues.get(2), first = waiting[0];
  const msg = JSON.stringify({ t: 'lobby', online: people(), looking: waiting.length, name: first ? first.name : '', sport: first ? first.queued.sport : '' });
  for (const c of conns.values()) if (c.said && !c.lost && !c.match && !c.spec && c.lobbySeen !== msg) { c.lobbySeen = msg; c.send(msg); }
}, 1000).unref();
// Identidad para el historial: la cuenta o, sin ella, el código secreto del dispositivo.
const identity = (c) => (c.user ? 'u:' + c.user : c.gid ? 'g:' + c.gid : '');
// Deporte y modo de un partido: 'crazy' usa el modo loco elegido (o uno al azar).
// Votación del deporte del grupo. `vote`: se vota; si no, el anfitrión ha elegido modos locos o una pista creada.
const bets = createBets({ changed: (p) => broadcastParty(p), matchOf: (id) => matches.get(id) });
const votes = createVotes({ free: (c) => isFree(c), changed: (p) => broadcastParty(p), ms: +process.env.VOTE_MS || 0 });
// Vota quien vaya a jugar o esté libre en el grupo; al acabar se juega lo que salga.
function decide(p, c, who, kind, go) {
  if (p.vote) return c.send({ t: 'error', msg: 'Ya hay una votación en marcha.' });
  if (!p.settings.vote) return go();
  const units = p.settings.mode === 2 ? who.length >> 1 : who.length, max = kind === 'tourney' ? new Set(Cars.plan(units, Sports.IDS, p.settings.cut).map((r) => r.s)).size : Sports.IDS.length;
  votes.start(p, { who: who.map((x) => x.id), kind, by: c.id, max, done: (list) => { if (list.length > 1) { p.settings.sport = 'mix'; p.settings.mix = list; } else p.settings.sport = list[0]; go(); } });
}
// Partido suelto del grupo. Si ha salido mixto, los mismos jugadores juegan un partido de cada deporte, uno detrás de otro.
function playGroup(p, c, kind, pair) {
  const mix = p.settings.sport === 'mix' && p.settings.vote, rules = mix ? null : rulesOf(p.settings), race = rules && rules.sport === 'race';
  const need = kind === 'doubles' && !race ? 4 : 2, free = pair || [...p.members.values()], ready = free.filter((x) => p.members.has(x.id) && isFree(x));
  if (ready.length < need) return c.send({ t: 'error', msg: pair ? 'Ese reto ya no vale. Pídele otro.' : 'Hacen falta ' + need + ' jugadores libres.' });
  if (race && !pair) return startMatch(shuffle(ready), null, Object.assign({ kind: 'friendly', label: 'Carrera', party: p }, rules)); // corre todo el que esté libre
  const conns = pair ? ready : shuffle(ready).slice(0, need), label = 'Partido amistoso' + (need === 4 ? ' 2v2' : '');
  if (!mix) return startMatch(conns, null, Object.assign({ kind: 'friendly', label, dur: durOf(p.settings.dur), party: p }, rules));
  p.series = { ids: conns.map((x) => x.id), names: [0, 1].map((s) => conns.filter((_, i) => (i < need / 2 ? 0 : 1) === s).map((x) => x.name).join(' / ')), list: p.settings.mix.slice(), i: 0, wins: [0, 0], nextAt: 0, timer: null }; playSeries(p);
}
const seriesBusy = (p) => !!p.series;
function stopSeries(p, why) { if (!p.series) return; clearTimeout(p.series.timer); p.series = null; if (why) sys(p, why); }
function playSeries(p) {
  const s = p.series, conns = s.ids.map((id) => p.members.get(id)), sport = s.list[s.i]; s.nextAt = 0;
  if (conns.some((c) => !c || !isFree(c))) { stopSeries(p, 'El mixto se para: falta algún jugador.'); return broadcastParty(p); }
  startMatch(conns, null, Object.assign({ kind: 'friendly', dur: durOf(p.settings.dur), party: p, label: 'Mixto ' + (s.i + 1) + ' de ' + s.list.length + ' · ' + Sports.LIST[sport].name, onEnd: (win, sc, m) => {
    if (p.series !== s) return; if (m.forfeit) return stopSeries(p, 'El mixto se para: alguien ha dejado el partido.');
    s.wins[m.sport === 'race' ? (m.order[0] < conns.length / 2 ? 0 : 1) : win]++; s.i++;
    if (s.i >= s.list.length) { const [a, b] = s.wins, text = a === b ? 'Mixto terminado: empate a ' + a + '.' : 'Mixto terminado: gana ' + s.names[a > b ? 0 : 1] + ' por ' + Math.max(a, b) + ' a ' + Math.min(a, b) + '.'; stopSeries(p, text); for (const c of p.members.values()) c.send({ t: 'toast', msg: '🏆 ' + text }); return broadcastParty(p); }
    s.nextAt = Date.now() + SERIES_MS; s.timer = setTimeout(() => { if (p.series !== s) return; try { playSeries(p); } catch (e) { console.error('Mixto:', e); stopSeries(p, 'El mixto se para.'); broadcastParty(p); } }, SERIES_MS); broadcastParty(p);
  } }, rulesOf(Object.assign({}, p.settings, { sport }))));
}
const SERIES_MS = +process.env.SERIES_MS || 8000;
function rulesOf(set) {
  const mode = set.sport === 'crazy' ? Sim.resolveMode(set.crazy) || Sim.resolveMode('random') : set.daily && ENGINES[set.sport] ? Sim.modeOfDay(set.sport) : '';
  const sport = mode ? Sim.MODES[mode].sport || 'basketball' : set.sport;
  if (set.sport === 'mix') return rulesOf(Object.assign({}, set, { sport: Sports.any(set.mix) })); // partido suelto: uno de los elegidos
  if (set.sport === 'race') return raceRules(set);
  if (set.sport === 'court' && set.track) return { sport: 'basketball', mode: '', venue: set.track.venue, track: set.track };
  return { sport: ENGINES[sport] ? sport : 'basketball', mode, venue: Sim.resolveVenue(set.venue) };
}
// Carrera: circuito, vueltas y tiempo. Lo que quede al azar se decide aquí para que todos vean lo mismo.
function raceRules(set) {
  if (set.circuit && set.circuit.id === set.map) Circuit.use(set.circuit, set.map); // de un jugador
  const map = Cars.MAPS[set.map] ? set.map : Cars.MAP_IDS[Math.floor(Math.random() * Cars.MAP_IDS.length)];
  return { sport: 'race', mode: set.daily ? Sim.modeOfDay('race') : '', venue: '', map, laps: LAPS.includes(set.laps) ? set.laps : 3, rain: set.sky === 'rain' || (set.sky !== 'dry' && Math.random() < Cars.MAPS[map].rain), circuit: set.circuit && set.circuit.id === map ? set.circuit : undefined };
}
const dailyOn = (set) => !!set.daily && set.sport !== 'crazy' && set.sport !== 'court'; // esos ya traen sus propias reglas
const elimOnly = (sport) => sport === 'mix' || sport === 'race';
const PARTY_SPORTS = [...Sports.IDS, 'mix', 'crazy'], squadMax = (sport) => (sport === 'football' ? Football.MAX_PLAYERS : sport === 'volley' ? Volley.MAX_PLAYERS : 0); // partidos por equipos
const parties = new Map();
// Las páginas abiertas desde antes de que el juego se actualizara solo no dicen su versión: se les avisa de vez en cuando.
// El reinicio le ha cortado un partido online: se le apunta la compensación. Una página de antes la recoge al recargarse sola.
function cut(c) { if (!c.wasCut || !c.gid) return; c.wasCut = false; accounts.sorry.owe(c.gid).then((o) => { if (o && c.alive) sorry(c, o); }).catch((e) => console.error('Compensación:', e.message)); }
function sorry(c, o) { if (c.v === build()) c.send({ t: 'sorry', id: o.id, coins: o.coins }); else c.send({ t: 'toast', msg: accounts.sorry.MSG }); }
function tellOld(c) { if (!c.old || !c.alive) return; if (isFree(c)) c.send({ t: 'toast', msg: '🔄 Hay una versión nueva. Recarga la página para ver tus regalos y las novedades.' }); setTimeout(tellOld, 60000, c).unref(); }
const isFree = (c) => !c.match && !c.spec && !c.away && c.alive && !c.lost;
const online = (user) => [...conns.values()].filter((o) => o.user === user && o.alive);
function sendFriends(c) {
  if (!c.user) return c.send({ t: 'friends', list: [] });
  const user = c.user;
  accounts.friends(user).then(async (mine) => {
    const bell = new Set(); await Promise.all(mine.filter((u) => !online(u).length).map(async (u) => { if (await accounts.canPush(u)) bell.add(u); }));
    if (c.user !== user) return;
    c.pals = new Set(mine);
    c.send({ t: 'friends', list: mine.map((u) => { const o = online(u)[0]; return { user: u, name: o ? o.name : u, on: o ? 1 : 0, busy: o && (o.match || o.away) ? 1 : 0, here: o && c.party && o.party === c.party ? 1 : 0, bell: bell.has(u) ? 1 : 0 }; }) });
  }).catch((e) => console.error('Amigos:', e.message));
}
const plain = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
function askFriend(o, from, user, name) { if (o.asks.size > 30) o.asks.clear(); o.asks.add(user); o.send({ t: 'friend_ask', from, user, name }); }
// Al entrar con la cuenta salen las peticiones que llegaron sin estar, y las de quien se lo pidió antes de tenerla.
async function oldAsks(c) {
  const user = c.user; for (const [u, n] of c.wants) if (u !== user) await accounts.friendAsks.add(user, u, n); c.wants.clear();
  const l = await accounts.friendAsks.list(user); if (!l.length) return; const mine = await accounts.friends(user);
  for (const q of l) { if (c.user !== user) return; if (mine.includes(q.u)) await accounts.friendAsks.drop(user, q.u); else askFriend(c, (online(q.u)[0] || {}).id || 0, q.u, q.n); }
}
const matches = new Map();
let nextMatch = 1;

function handle(c, m) {
  switch (m.t) {
    case 'hello': c.said = true; c.v = m.v; c.old = typeof m.v !== 'string'; if (c.old) setTimeout(tellOld, 4000, c).unref(); c.gid = /^[a-z0-9]{16,40}$/i.test(m.gid) ? m.gid : ''; if (c.gid) accounts.sorry.owed(c.gid).then((o) => { if (o) sorry(c, o); }).catch(() => {}); profile(c, m); accounts.visits.enter(c, Object.assign({ zone: m.zone, from: m.from }, c.info)); if (c.party) broadcastParty(c.party); break;
    case 'bye': c.close(); break; // cierra la página: el aviso de la red puede tardar
    case 'played': accounts.visits.played(c, m); if (c.user) accounts.clanPlay(c.user).catch((e) => console.error('Clanes:', e.message)); break;
    case 'at': accounts.visits.at(c, m.w); if (c.v !== build() && (m.w === 'partido' || m.w === 'carrera')) cut(c); c.wasCut = false; break; // una página de antes: dice dónde estaba justo al volver
    case 'cut': cut(c); break;
    case 'sorry_ok': if (c.gid) accounts.sorry.done(c.gid, String(m.id)).catch(() => {}); break;
    case 'alone': accounts.visits.alone(c); break;
    case 'plus': accounts.visits.plus(c); break;
    case 'ended': accounts.visits.ended(c, m); break;
    case 'did': accounts.visits.did(c, m.w); break;
    case 'bought': accounts.visits.bought(c, m); break;
    case 'oops': accounts.visits.oops(c, m); break;
    case 'profile': profile(c, m); accounts.visits.rename(c); if (c.party) broadcastParty(c.party); break;
    case 'ping': c.pinged = true; c.send({ t: 'pong', n: Number.isFinite(m.n) ? m.n : 0 }); break;
    case 'resume': {
      const old = conns.get(m.id | 0);
      if (old && old !== c && old.alive && !c.party && !c.match && typeof m.key === 'string' && old.key === m.key) old.adopt(c); else { c.wasCut = accounts.sorry.fresh(); c.send({ t: 'resume', ok: 0 }); }
      break;
    }
    case 'auth': { // vincula la conexión a una cuenta (para el ranking)
      const seq = ++c.authSeq;
      c.user = ''; c.pals = new Set();
      accounts.userOfToken(m.token).then((u) => { if (u && seq === c.authSeq) { c.user = u.username; accounts.visits.rename(c); sendFriends(c); if (c.party) broadcastParty(c.party); oldAsks(c).catch((e) => console.error('Amigos:', e.message)); } }).catch(() => {});
      break;
    }
    case 'in': {
      const mt = c.match;
      if (mt && !mt.ended && c.slot >= 0) {
        // Con retraso se juzga lo que veía al pulsar: `a` es el instante que tenía en pantalla y `h`, lo que mantuvo el tiro.
        const p = mt.g.players[c.slot]; if (Number.isInteger(m.a)) { p.back = Math.max(0, Math.min(Sim.BACK, tick - m.a)); if (p.back && !mt.g.past) mt.g.past = []; }
        mt.engine.setInput(p.inp, { hold: Number.isFinite(m.h) ? Math.max(0, Math.min(2, m.h / 1000)) : 0, l: m.l, r: m.r, u: m.u, d: m.d, x: m.x, z: m.z, c: m.c, pass: m.pass, f: m.f, keeperUp: m.keeperUp, keeperDown: m.keeperDown, dash: Math.sign(m.dash | 0) });
      }
      break;
    }
    case 'car': { // carrera: cada uno manda por dónde va su coche
      const mt = c.match; if (mt && !mt.ended && mt.sport === 'race' && c.slot >= 0) mt.engine.report(mt.g, c.slot, m);
      break;
    }
    case 'queue': {
      if (c.match || c.spec) return c.send({ t: 'error', msg: 'Termina la partida actual primero.' });
      if (c.party && c.party.members.size > 1) return c.send({ t: 'error', msg: 'Estás en un grupo: jugad entre vosotros o sal para buscar rival.' });
      const size = m.size === 4 ? 4 : 2;
      const sport = m.sport === 'race' && size !== 2 ? 'basketball' : Sports.of(m.sport);
      leaveQueue(c);
      c.queued = { sport, any: m.any === true && sport !== 'race' }; // quien quiere correr solo se junta con quien quiere correr
      queues.get(size).push(c);
      c.send({ t: 'queue', state: 'waiting', size, sport });
      tryPair(size);
      break;
    }
    case 'unqueue': leaveQueue(c); c.send({ t: 'queue', state: 'idle' }); break;
    case 'party_create': {
      if (c.match || c.spec) return c.send({ t: 'error', msg: 'Termina la partida actual primero.' });
      leaveQueue(c); leaveParty(c);
      createParty(c);
      break;
    }
    case 'party_join': {
      if (c.match || c.spec) return c.send({ t: 'error', msg: 'Termina la partida actual primero.' });
      const code = clean(m.code, 8).toUpperCase();
      const p = parties.get(code);
      if (p && c.party === p) return sendParty(p, c);
      if (!p) return c.send({ t: 'error', msg: 'No existe ningún grupo con ese código.', code: 'nojoin' });
      if (full(p)) return c.send({ t: 'error', msg: full(p), code: 'nojoin' });
      joinParty(c, p);
      break;
    }
    // Gente conectada: cualquiera puede ver quién hay, invitarle a su grupo o pedir entrar en el suyo.
    case 'people': c.send(roster(c)); break;
    case 'person_invite': {
      if (c.match || c.spec) return;
      const to = someone(c, m.id); if (!to || hurry(c)) return;
      if (c.party && to.party === c.party) return c.send({ t: 'toast', msg: to.name + ' ya está en tu grupo.' });
      if (to.match || to.spec || to.away) return c.send({ t: 'error', msg: to.name + ' está jugando. Prueba cuando termine.' });
      if (c.party && full(c.party)) return c.send({ t: 'error', msg: full(c.party) });
      if (!knock(c, to, 'invite')) return;
      if (!c.party) { leaveQueue(c); c.send({ t: 'queue', state: 'idle' }); createParty(c); }
      to.send({ t: 'invite', from: c.id, code: c.party.code, name: c.name, n: c.party.members.size, lose: to.party && to.party.members.size > 1 ? 1 : 0 });
      c.send({ t: 'toast', msg: 'Invitación enviada a ' + to.name + '.' });
      break;
    }
    case 'person_join': {
      if (c.match || c.spec) return;
      const to = someone(c, m.id); if (!to || hurry(c)) return;
      const p = to.party; if (!p || p.members.size < 2) return c.send({ t: 'error', msg: to.name + ' ya no está en un grupo.' });
      if (p === c.party) return c.send({ t: 'toast', msg: 'Ya estás en ese grupo.' });
      if (full(p)) return c.send({ t: 'error', msg: full(p) });
      if (p.settings.open) return joinParty(c, p);
      // Contesta el anfitrión; si está jugando, quien esté libre.
      const boss = p.members.get(p.host), judge = [boss, to, ...p.members.values()].find((x) => x && isFree(x));
      if (!judge) return c.send({ t: 'error', msg: 'Todo el grupo está jugando. Prueba cuando terminen.' });
      if (!knock(c, judge, 'join')) return;
      p.asks.set(c.id, Date.now() + 60000);
      judge.send({ t: 'join_ask', from: c.id, name: c.name });
      c.send({ t: 'toast', msg: 'Petición enviada. Falta que digan que sí.' });
      break;
    }
    case 'join_yes': {
      const p = c.party, exp = p && p.asks.get(m.from | 0), who2 = conns.get(m.from | 0);
      if (!exp) return c.send({ t: 'error', msg: 'Esa petición ya no vale.' });
      p.asks.delete(m.from | 0);
      if (Date.now() > exp || !who2 || who2.lost || who2.party === p) return c.send({ t: 'error', msg: 'Esa petición ya no vale.' });
      if (!isFree(who2)) return c.send({ t: 'error', msg: who2.name + ' se ha puesto a jugar.' });
      if (full(p)) return c.send({ t: 'error', msg: full(p) });
      joinParty(who2, p);
      break;
    }
    case 'ask_no': { // «Ahora no»: a esa persona no se le vuelve a preguntar en un rato
      if (m.kind === 'friend' && c.user && typeof m.user === 'string') { c.asks.delete(m.user); accounts.friendAsks.drop(c.user, m.user).catch(() => {}); }
      const o = conns.get(m.from | 0); if (!o || !['invite', 'join', 'friend'].includes(m.kind)) return;
      const key = m.kind + '|' + who(o); if (!c.knocks.has(key)) return;
      c.knocks.set(key, Date.now() + ASK_NO);
      if (m.kind === 'friend') c.asks.delete(o.user); if (m.kind === 'join' && c.party) c.party.asks.delete(o.id);
      o.send({ t: 'toast', msg: c.name + ' dice que ahora no.' });
      break;
    }
    // Está en una partida contra la máquina: sigue en el grupo, pero no se le puede llamar.
    case 'bet_new': case 'bet_take': case 'bet_drop': {
      const p = c.party; if (!p) break; const e = m.t === 'bet_new' ? bets.offer(p, c, Number(m.on), m.amt) : m.t === 'bet_take' ? bets.take(p, c, Number(m.id)) : bets.drop(p, c, Number(m.id)); if (e) c.send({ t: 'bet_no', msg: e }); break;
    }
    case 'dance': { // baile del lobby: lo ve todo el grupo; `with`, con quién se sincroniza
      const p = c.party, t = Date.now(); if (!p || c.match || t - (c.dancedAt || 0) < 250) break; c.dancedAt = t; const k = /^[a-z]{1,16}$/.test(m.k) ? m.k : '', w = p.members.has(m.with) && m.with !== c.id ? m.with : 0;
      for (const o of p.members.values()) if (o !== c) o.send({ t: 'dance', id: c.id, k, with: w }); break;
    }
    case 'report': { // a alguien del partido, de tu grupo o de la gente conectada
      const o = conns.get(m.id), i = Number(m.slot), l = c.match ? c.match.info.map((p, k) => ({ name: p.name, user: c.match.users[k] || '' })) : c.met, who = o && o !== c ? { name: o.name, user: o.user } : l && l[i] ? l[i] : null;
      accounts.report({ id: identity(c), user: c.user, name: c.name, ip: (c.info && c.info.ip) || '' }, who, { kind: m.kind, text: m.text, where: m.where }).then(() => c.send({ t: 'reported' }), (e) => c.send({ t: 'reported', error: e.status ? e.message : 'No se ha podido enviar. Prueba en un momento.' })); break;
    }
    case 'away': if (c.away !== !!m.on) { c.away = !!m.on; if (c.party) broadcastParty(c.party); } break;
    // El anfitrión pulsa JUGAR: partido entre los que estén libres o torneo.
    case 'party_go': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (m.kind === 'tourney') return handle(c, { t: 'party_tourney' });
      const need = m.kind === 'doubles' ? 4 : 2, free = [...p.members.values()].filter(isFree), kind = need === 4 ? 'doubles' : 'duel';
      if (seriesBusy(p)) return c.send({ t: 'error', msg: 'El mixto sigue en unos segundos.' });
      if (free.length < (p.settings.sport === 'race' && !p.settings.vote ? 2 : need)) return c.send({ t: 'error', msg: 'Hacen falta ' + need + ' jugadores libres.' });
      decide(p, c, free, kind, () => playGroup(p, c, kind));
      break;
    }
    case 'vote': if (c.party) votes.cast(c.party, c, m.step, m.v); break;
    case 'vote_stop': if (c.party && c.party.vote && c.party.vote.step !== 'done' && (c.party.host === c.id || c.party.vote.by === c.id)) { votes.stop(c.party); broadcastParty(c.party); } break;
    case 'party_kick': {
      const p = c.party, who = p && p.members.get(m.id | 0);
      if (!who || p.host !== c.id || who === c) return;
      if (who.match) return c.send({ t: 'error', msg: 'Está jugando. Espera a que termine.' });
      leaveParty(who); who.send({ t: 'party_left', msg: 'El anfitrión te ha sacado del grupo.' });
      break;
    }
    // Amigos: van con la cuenta y tienen que aceptar los dos. Solo un amigo ve si estás conectado o te invita.
    case 'friends': sendFriends(c); break;
    // La vitrina de alguien que está conectado o de un amigo. Quien no tiene cuenta no la tiene.
    case 'show': {
      if (Date.now() - (c.showAt || 0) < 300) return; c.showAt = Date.now();
      const pal = typeof m.user === 'string' && c.user && c.pals.has(m.user) ? m.user : '', o = pal ? null : someone(c, m.id), user = pal || (o && o.user); if (!pal && !o) return; const ref = pal || o.id;
      if (!user) return c.send({ t: 'show', ref, d: null });
      accounts.showcase(user).then((d) => c.send({ t: 'show', ref, d })).catch((e) => { console.error('Vitrina:', e.message); c.send({ t: 'show', ref, d: null }); }); break;
    }
    // A alguien de la lista (`id`) o por su nombre: vale el de la cuenta y el que se ve en el juego. Si no está, se le pregunta cuando entre.
    case 'friend_ask': {
      if (!c.user) return c.send({ t: 'error', msg: 'Entra con tu cuenta para tener amigos.' });
      if (Date.now() - (c.palAt || 0) < 700) return c.send({ t: 'error', msg: 'Espera un momento antes de pedir otra vez.' });
      c.palAt = Date.now(); let near = m.id ? someone(c, m.id) : null; if (m.id && !near) return;
      const name = clean(m.user, 24), me = c.user; if (!near && !name) return;
      (async () => {
        let user = near ? near.user : name.toLowerCase();
        if (!near && !online(user).length) { // no hay nadie conectado con ese usuario: ¿se llama así alguien en el juego?
          const same = new Map(); for (const o of conns.values()) if (o.said && !o.lost && who(o) !== who(c) && plain(o.name) === plain(name)) same.set(who(o), o);
          if (same.size > 1) return c.send({ t: 'error', msg: 'Hay varias personas con ese nombre. Usa el botón «Ser amigos» de la lista de gente conectada.' });
          if (same.size) { near = [...same.values()][0]; user = near.user; }
        }
        if (near && !user) { // sin cuenta no hay amigos guardados: se le propone hacérsela y, en cuanto la tenga, le sale la petición
          if (!knock(c, near, 'friend')) return; if (near.wants.size < 20) near.wants.set(me, c.name); near.send({ t: 'need_account', name: c.name });
          return c.send({ t: 'toast', msg: near.name + ' no tiene cuenta. Le hemos avisado: en cuanto se la haga, le saldrá tu petición.' });
        }
        if (user === me) return c.send({ t: 'error', msg: '¡Ese eres tú!' });
        if ((await accounts.friends(me)).includes(user)) return c.send({ t: 'toast', msg: 'Ya sois amigos.' });
        const there = online(user); if (!there.length && !(await accounts.friendAsks.exists(user))) return c.send({ t: 'error', msg: 'No hay nadie con ese nombre. Mira si está bien escrito.' });
        if (there.length && !knock(c, there[0], 'friend')) return;
        if (!(await accounts.friendAsks.add(user, me, c.name))) return c.send({ t: 'error', msg: 'Esa persona tiene demasiadas peticiones sin contestar.' });
        for (const o of there) { askFriend(o, c.id, me, c.name); o.knocks.set('friend|' + who(c), Date.now() + ASK_AGAIN); }
        c.send({ t: 'toast', msg: there.length ? 'Petición enviada. Falta que acepte.' : 'Petición enviada. Le saldrá cuando entre a jugar.' });
      })().catch((e) => console.error('Amigos:', e.message));
      break;
    }
    case 'friend_yes': {
      const user = clean(m.user, 24).toLowerCase();
      if (!c.user || !c.asks.delete(user)) return; accounts.friendAsks.drop(c.user, user).catch(() => {});
      accounts.befriend(c.user, user, true).then(() => { for (const o of [...online(c.user), ...online(user)]) { sendFriends(o); o.send({ t: 'toast', msg: '¡Nuevo amigo añadido!' }); } }).catch((e) => console.error('Amigos:', e.message));
      break;
    }
    case 'friend_del': {
      const user = clean(m.user, 24).toLowerCase();
      if (c.user && user) accounts.befriend(c.user, user, false).then(() => { for (const o of [...online(c.user), ...online(user)]) sendFriends(o); }).catch((e) => console.error('Amigos:', e.message));
      break;
    }
    case 'friend_invite': {
      const user = clean(m.user, 24).toLowerCase();
      if (!c.user || c.match || c.spec || Date.now() - c.askAt < 1500) return;
      c.askAt = Date.now();
      accounts.friends(c.user).then(async (mine) => {
        if (!mine.includes(user)) return;
        const bell = await accounts.canPush(user), there = online(user).filter((o) => !o.match && !o.lost);
        if (!there.length && (!bell || online(user).length)) return c.send({ t: 'error', msg: 'Ahora mismo no puede: está jugando o se ha ido.' });
        if (!c.alive || c.lost || c.match || c.spec) return;
        if (!c.party) createParty(c);
        for (const o of there) o.send({ t: 'invite', from: c.id, code: c.party.code, name: c.name, n: c.party.members.size, lose: o.party && o.party.members.size > 1 ? 1 : 0 });
        if (bell && (c.rung.get(user) || 0) < Date.now()) { if (c.rung.size > 50) c.rung.clear(); c.rung.set(user, Date.now() + 60000); accounts.push(user, 'invite', c.name, '/?party=' + c.party.code, 600); }
        c.send({ t: 'toast', msg: there.length ? 'Invitación enviada.' : 'Le ha llegado un aviso. Si entra, aparecerá en tu grupo.' });
      }).catch((e) => console.error('Amigos:', e.message));
      break;
    }
    // Si está jugando, primero abandona: el rival gana y nadie se queda colgado.
    case 'party_leave': leaveMatch(c); leaveParty(c); c.send({ t: 'party_left' }); break;
    case 'party_set': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (p.vote && typeof m.open !== 'boolean') return c.send({ t: 'error', msg: 'Espera a que acabe la votación.' });
      if (typeof m.open === 'boolean') p.settings.open = m.open;
      if (typeof m.daily === 'boolean') p.settings.daily = m.daily;
      if (DURS.includes(m.dur | 0)) p.settings.dur = m.dur | 0;
      if (m.fmt === 'elim' || m.fmt === 'liga') p.settings.fmt = m.fmt;
      if (m.foot === 'duel' || m.foot === 'teams') p.settings.foot = m.foot;
      if (m.mode === 1 || m.mode === 2) p.settings.mode = m.mode;
      if (Sports.mix(m.mix)) p.settings.mix = Sports.mix(m.mix);
      if (typeof m.sport === 'string' && Object.prototype.hasOwnProperty.call(Sports.OLD, m.sport)) { p.settings.vote = false; p.settings.sport = 'mix'; p.settings.mix = Sports.OLD[m.sport].slice(); } // páginas abiertas desde antes
      else if (m.sport === 'vote') { p.settings.vote = true; if (!Sports.IDS.includes(p.settings.sport)) p.settings.sport = 'basketball'; }
      else if (PARTY_SPORTS.includes(m.sport)) { p.settings.vote = false; p.settings.sport = m.sport; }
      if (m.map === 'random' || Cars.MAP_IDS.includes(m.map)) p.settings.map = m.map;
      if (typeof m.circuit === 'string') { // correr en el circuito de un jugador
        accounts.circuit(m.circuit.trim().toUpperCase().slice(0, 8)).then((ci) => {
          if (!ci) return c.send({ t: 'error', msg: 'No hay ningún circuito con ese código.' });
          if (p.t && p.t.status === 'running') return;
          p.settings.circuit = ci; p.settings.map = ci.id; if (!p.settings.vote) { p.settings.sport = 'race'; p.settings.fmt = 'elim'; } broadcastParty(p);
        }).catch((e) => console.error('Circuito:', e.message));
        return;
      }
      if (p.settings.circuit && m.map === p.settings.circuit.id) p.settings.map = m.map;
      if (LAPS.includes(m.laps)) p.settings.laps = m.laps;
      if (CUTS.includes(m.cut)) p.settings.cut = m.cut;
      if (['random', 'dry', 'rain'].includes(m.sky)) p.settings.sky = m.sky;
      if (typeof m.track === 'string') { // jugar en una pista creada
        accounts.track(m.track.trim().toUpperCase().slice(0, 8)).then((tr) => {
          if (!tr) return c.send({ t: 'error', msg: 'No hay ninguna pista con ese código.' });
          if (p.t && p.t.status === 'running') return;
          p.settings.track = tr; p.settings.vote = false; p.settings.sport = 'court'; broadcastParty(p);
        }).catch((e) => console.error('Pista:', e.message));
        return;
      }
      if (m.crazy === 'random' || (Sim.resolveMode(m.crazy) && !Sim.MODES[m.crazy].day)) p.settings.crazy = m.crazy;
      if (m.venue === 'random' || Object.prototype.hasOwnProperty.call(Sim.VENUES, m.venue)) p.settings.venue = m.venue;
      if (!p.settings.vote && elimOnly(p.settings.sport)) p.settings.fmt = 'elim';
      broadcastParty(p);
      break;
    }
    case 'party_match': {
      const p = c.party;
      if (!p || (p.t && p.t.status === 'running')) return;
      if (p.host === c.id) handle(c, { t: 'party_go', kind: 'doubles' });
      break;
    }
    case 'party_challenge': {
      const p = c.party;
      if (!p || (p.t && p.t.status === 'running') || c.match) return;
      const to = p.members.get(m.to | 0);
      if (!to || to === c || !isFree(to)) return c.send({ t: 'error', msg: 'Ese jugador no está disponible.' });
      p.chals.set(to.id, { from: c.id, exp: Date.now() + 20000 });
      to.send({ t: 'challenge', vote: p.settings.vote ? 1 : 0, from: c.id, name: c.name, dur: durOf(p.settings.dur), sport: p.settings.sport, mix: p.settings.sport === 'mix' ? p.settings.mix : undefined, crazy: p.settings.crazy, track: p.settings.sport === 'court' && p.settings.track ? p.settings.track.name : '', daily: dailyOn(p.settings) ? 1 : 0 });
      c.send({ t: 'toast', msg: 'Reto enviado a ' + to.name + '.' });
      break;
    }
    case 'challenge_reply': {
      const p = c.party;
      const chal = p && p.chals.get(c.id);
      if (!chal || chal.from !== (m.from | 0)) return;
      const from = p.members.get(chal.from);
      p.chals.delete(c.id);
      if (!from) return c.send({ t: 'error', msg: 'Quien te retaba ya no está.' });
      if (!m.ok) return from.send({ t: 'toast', msg: c.name + ' ha rechazado el reto.' });
      if (Date.now() > chal.exp || !isFree(from) || !isFree(c) || (p.t && p.t.status === 'running')) return c.send({ t: 'error', msg: 'Ese reto ya no vale. Pídele otro.' });
      if (seriesBusy(p)) return c.send({ t: 'error', msg: 'Hay un mixto en marcha. Espera a que termine.' });
      decide(p, c, [from, c], 'challenge', () => playGroup(p, c, 'duel', [from, c]));
      break;
    }
    case 'party_tourney': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (p.members.size < (p.settings.mode === 2 ? 4 : 2)) return c.send({ t: 'error', msg: p.settings.mode === 2 ? 'Hacen falta al menos 4 jugadores para el torneo 2v2.' : 'Hacen falta al menos 2 jugadores.' });
      for (const mem of p.members.values()) if (!isFree(mem)) return c.send({ t: 'error', msg: mem.name + (mem.lost ? ' ha perdido la conexión. Espera un momento.' : ' está en una partida. Espera a que termine.') });
      if (seriesBusy(p)) return c.send({ t: 'error', msg: 'El mixto sigue en unos segundos.' });
      decide(p, c, [...p.members.values()], 'tourney', () => { // en la votación alguien ha podido irse o ponerse a jugar
        const all = [...p.members.values()]; if (all.length < (p.settings.mode === 2 ? 4 : 2) || !all.every(isFree)) return c.send({ t: 'error', msg: 'Falta gente para empezar el torneo.' }); startTourney(p);
      });
      break;
    }
    case 'party_tourney_stop': {
      const p = c.party;
      if (!p || p.host !== c.id || !p.t || p.t.status !== 'running') return;
      stopTourney(p);
      break;
    }
    case 'chat': {
      const p = c.party;
      const text = clean(m.text, 140);
      if (!p || !text) return;
      if (Date.now() - c.chatAt > 5000) { c.chatAt = Date.now(); c.chatN = 0; }
      if (++c.chatN > 8) return c.send({ t: 'toast', msg: 'Vas muy rápido escribiendo. Espera un poco.' });
      for (const mem of p.members.values()) mem.send({ t: 'chat', id: c.id, name: c.name, text });
      break;
    }
    case 'spectate': {
      const p = c.party;
      const mt = matches.get(m.mid | 0);
      if (!p || !mt || mt.party !== p || mt.ended || c.match) return;
      stopSpectating(c); leaveQueue(c);
      mt.specs.add(c); c.spec = mt;
      c.send(startMsg(mt, -1));
      break;
    }
    case 'unspectate': stopSpectating(c); if (c.party) sendParty(c.party, c); break;
    case 'rematch': {
      const mt = c.match;
      if (!mt || !mt.ended || mt.kind !== 'quick' || mt.conns.length !== 2) return;
      const ask = Sports.IDS.includes(m.sport) ? m.sport : null; mt.want = mt.want || {};
      const other = mt.conns[1 - c.slot];
      if (!other || other.match !== mt || !other.alive) return c.send({ t: 'opp_left' });
      // Vale cambiar de deporte: se empieza cuando los dos han pedido el mismo. Quien no dice ninguno acepta el que le han propuesto.
      const sport = mt.want[c.slot] = ask || mt.want[1 - c.slot] || mt.sport;
      if (mt.want[1 - c.slot] === sport) {
        const a = mt.conns[0], b = mt.conns[1];
        a.match = null; b.match = null; a.slot = b.slot = -1;
        matches.delete(mt.id);
        startMatch(b, a, { kind: 'quick', label: 'Partida rápida', dur: durOf(60), sport, venue: Sim.resolveVenue('random'), ...(sport === 'race' ? raceRules({}) : {}) });
      } else other.send({ t: 'rematch_req', sport });
      break;
    }
    case 'leave_match': leaveMatch(c); break;
    case 'skip': { // saltar la presentación: hace falta que lo pidan todos
      const mt = c.match;
      if (!mt || mt.ended || mt.g.phase !== 'countdown') return;
      mt.skips.add(c.id);
      if (mt.skips.size >= mt.conns.length) mt.engine.skipIntro(mt.g);
      else toMatch(mt, { t: 'skip', n: mt.skips.size, of: mt.conns.length });
      break;
    }
    case 'emote': {
      const mt = c.match, now = Date.now();
      if (!mt || !Number.isInteger(m.i) || m.i < 0 || m.i > 5 || now - c.emoteAt < 1200) return;
      c.emoteAt = now;
      toMatch(mt, { t: 'emote', p: c.slot, i: m.i });
      break;
    }
    default: break;
  }
}

// ----------------------------------------------------------------- cola
function leaveQueue(c) {
  for (const queue of queues.values()) {
    const i = queue.indexOf(c);
    if (i >= 0) queue.splice(i, 1);
  }
  c.queued = null;
}

function tryPair(size) {
  const queue = queues.get(size);
  // Manda quien más lleva esperando; se le junta con los primeros compatibles con su deporte.
  for (let i = 0; i < queue.length; i++) {
    let sport = queue[i].queued.any ? '' : queue[i].queued.sport;
    const group = [queue[i]];
    for (const c of queue.slice(i + 1)) {
      if (group.length === size) break;
      if ((c.queued.sport === 'race') !== (queue[i].queued.sport === 'race')) continue;
      if (!c.queued.any && sport && c.queued.sport !== sport) continue;
      if (!c.queued.any) sport = c.queued.sport;
      group.push(c);
    }
    if (group.length < size) continue;
    sport = sport || group[0].queued.sport;
    for (const c of group) leaveQueue(c);
    startMatch(shuffle(group), null, { kind: 'quick', label: size === 4 ? 'Partida rápida 2v2' : 'Partida rápida', dur: durOf(60), venue: Sim.resolveVenue('random'), sport, ...(sport === 'race' ? raceRules({}) : {}) });
    return tryPair(size);
  }
}

// -------------------------------------------------------------- partidos
function toMatch(m, msg) {
  const str = JSON.stringify(msg);
  for (const c of m.conns) if (c && c.alive && c.match === m) c.send(str);
  for (const c of m.specs) c.send(str);
}

const startMsg = (m, slot, again) => ({ t: 'match_start', mid: m.id, you: slot, players: m.info, dur: m.dur, kind: m.kind, label: m.label, sport: m.sport, mode: m.mode, venue: m.venue, spectator: slot < 0, again: again ? 1 : 0, final: m.final && !again ? 1 : 0, squad: m.bots ? 1 : 0, ...(m.sport === 'race' ? { map: m.map, circuit: m.circuit, laps: m.laps, ko: m.ko, rain: m.rain, pass: m.pass || 0 } : {}) });

function matchTeamName(match, side) {
  if (match.info.length > 4) return 'Equipo de ' + match.info.find((player) => player.side === side).name;
  return match.info.filter((player) => player.side === side).map((player) => player.name).join(' / ');
}

function startMatch(a, b, o) {
  const conns = Array.isArray(a) ? a : [a, b];
  if (o.sport === 'race') return startRace(conns, o);
  if (conns.length !== 2 && conns.length !== 4 && !(o.squad && conns.length % 2 === 0 && conns.length > 1 && conns.length <= squadMax(o.sport))) throw new RangeError('A match needs two or four players.');
  if (conns.some((c) => !c || !c.alive || c.match || c.spec)) throw new Error('All match players must be available.');
  const teamSize = conns.length / 2;
  let info = conns.map((c, i) => ({
    name: c.name, char: c.char, team: c.team, animations: c.animations, customization: c.customization,
    customBuild: c.customBuild, build: c.build, side: i < teamSize ? 0 : 1, human: true,
  }));
  for (let side = 0; side < 2; side++) {
    const sideInfo = info.filter((player) => player.side === side);
    if (sideInfo.length > 1) sideInfo.slice(1).forEach((player) => { player.team = sideInfo[0].team; });
    if (o.squad) { // en los partidos por equipos todos llevan la camiseta del primero; el número, cada uno el suyo
      const kit = Sim.resolveTeam(sideInfo[0]);
      for (const player of sideInfo) player.customization = Object.assign({}, player.customization, { jersey: (sideInfo[0].customization || {}).jersey, identity: Object.assign({}, (player.customization || {}).identity, { name: kit.name, c1: kit.c1, c2: kit.c2 }) });
    }
  }
  if (info[1].team === info[0].team && teamSize === 1) info[1].team = (info[0].team + 1) % Sim.TEAMS.length;
  if (info[teamSize].team === info[0].team && teamSize > 1) {
    info.filter((player) => player.side === 1).forEach((player) => { player.team = (info[0].team + 1) % Sim.TEAMS.length; });
  }
  info = Sim.separateTeams(info);
  const sport = ENGINES[o.sport] ? o.sport : 'basketball';
  const engine = ENGINES[sport];
  const m = {
    id: nextMatch++, sport, engine, kind: o.kind, label: o.label, final: !!o.final, dur: o.dur, party: o.party || null, onEnd: o.onEnd || null,
    mode: o.mode || '', venue: sport === 'football' || sport === 'turbo' ? 'arena' : o.venue || 'arena', skips: new Set(), ids: conns.map(identity),
    conns, users: conns.map((c) => c.user), stats: Sim.newTally(conns.length), specs: new Set(), ended: false, endSent: false, teamSize,
    info, at: Date.now(), bots: o.squad ? new Map() : null, // por equipos: si alguien se va, su sitio lo ocupa la CPU
  };
  const intro = conns.length > 4 ? 0 : Sim.introSeconds(conns.length) + (o.final ? Sim.FINAL_SECONDS : 0); // con mucha gente no se presenta a cada uno
  m.g = engine.createGame({
    duration: o.dur, mode: m.mode, players: m.info, intro: true, ...(o.track ? { rules: Maker.rules(o.track), world: World.create(Maker.spec(o.track).world) } : {}),
    // El fútbol y el voleibol añaden su cuenta atrás de 3 s a la presentación.
    countdown: intro ? intro + (sport !== 'basketball' ? 3 : 0) : 5, introSeconds: intro,
  });
  matches.set(m.id, m);
  conns.forEach((c, i) => { c.match = m; c.slot = i; c.away = false; });
  conns.forEach(stopSpectating);
  for (const c of conns) c.send(startMsg(m, c.slot));
  if (conns.length === 2) accounts.history(m.ids[0], m.ids[1]).then((h) => { if (h && !m.endSent) toMatch(m, { t: 'h2h', mid: m.id, a: h[0], b: h[1] }); }).catch((e) => console.error('Historial:', e.message));
  if (m.party) { broadcastParty(m.party); }
  return m;
}

// Una carrera es un partido de 2 a 32 personas en el que cada una va por su lado.
function startRace(conns, o) {
  if (conns.length < 2 || conns.length > Cars.MAX) throw new RangeError('A race needs 2 to 32 players.');
  if (conns.some((c) => !c || !c.alive || c.match || c.spec)) throw new Error('All match players must be available.');
  const info = conns.map((c, i) => ({ name: c.name, char: c.char, team: c.team, customization: c.customization, side: i }));
  const m = {
    id: nextMatch++, sport: 'race', engine: Cars.Host, kind: o.kind, label: o.label, final: !!o.final, dur: o.laps * 90, party: o.party || null, onEnd: o.onEnd || null, mode: o.mode || '', venue: '', skips: new Set(), ids: conns.map(identity), map: o.map, circuit: o.circuit, laps: o.ko ? Cars.knock(conns.length).length : o.laps, ko: o.ko ? 1 : 0, rain: o.rain,
    conns, users: conns.map((c) => c.user), stats: { p: [] }, specs: new Set(), pass: o.pass || 0, ended: false, endSent: false, teamSize: 1, info, at: Date.now(),
  };
  m.g = Cars.Host.createGame({ mod: Sim.MODES[o.mode], map: o.map, laps: o.laps, ko: o.ko, rain: o.rain, players: info });
  matches.set(m.id, m);
  conns.forEach((c, i) => { stopSpectating(c); leaveQueue(c); c.match = m; c.slot = i; c.away = false; });
  for (const c of conns) c.send(startMsg(m, c.slot));
  if (m.party) broadcastParty(m.party);
  return m;
}

function endMatch(m, winSlot, forfeit) {
  if (m.ended) return;
  m.ended = true; m.forfeit = !!forfeit;
  const sc = m.g.scores.slice(), met = m.info.map((p, i) => ({ name: p.name, user: m.users[i] || '' }));
  for (const c of m.conns) if (c && c.match === m) c.met = met; // para poder denunciar a alguien después del partido
  // Ranking semanal: solo partidos online terminados (sin abandonos) entre cuentas distintas.
  if (!forfeit && m.sport !== 'race') {
    const played = m.info.map((p, i) => ({ user: m.users[i], side: p.side, threes: m.stats.p[i].three, dunks: m.stats.p[i].dunk, blocks: m.stats.p[i].block }));
    accounts.recordMatch(played, winSlot).catch((e) => console.error('Ranking:', e.message));
  }
  // Récords mundiales: un partido normal de baloncesto, terminado y contra al menos una persona. El que se bate se anuncia a todos.
  if (!forfeit && m.sport === 'basketball' && !m.mode) accounts.record({ info: m.info.map((p, i) => ({ name: p.name, side: p.side, bot: !!(m.bots && m.bots.has(i)) })), users: m.users, stats: m.stats.p, sc, dur: m.dur })
    .then((l) => { for (const r of l) for (const c of conns.values()) if (c.said && !c.lost) c.send({ t: 'record', k: r.k, n: r.n, who: r.who, vs: r.vs }); }).catch((e) => console.error('Récords:', e.message));
  // Quien gana se lleva el cromo de la persona a la que ha ganado.
  if (!forfeit) accounts.cards(m.ids, m.info, winSlot, m.sport === 'race' ? Cars.order(m.g) : null).then((l) => { for (const q of l) { const c = m.conns[q.slot]; if (c && c.alive) c.send({ t: 'card', card: q.card }); } return accounts.cardRow(m.ids, m.info, winSlot, m.sport === 'race' ? Cars.order(m.g) : null); }).then((q) => { const c = q && m.conns[q.slot]; if (c && c.alive) c.send(Object.assign({ t: 'card_row' }, q)); }).catch((e) => console.error('Cromos:', e.message));
  const msg = { t: 'match_end', mid: m.id, winner: winSlot, sc, forfeit: !!forfeit, kind: m.kind, label: m.label, sport: m.sport, mode: m.mode, players: m.info, stats: m.stats.p };
  m.endSent = true;
  if (m.sport === 'race') { m.order = Cars.order(m.g); msg.winner = m.order[0]; msg.order = m.order; msg.times = m.g.cars.map((x) => [x.fin, x.best, x.out ? 2 : x.gone ? 1 : 0]); }
  // El historial llega aparte, cuando el almacén responde.
  if (m.conns.length === 2 && m.sport !== 'race') {
    const both = m.conns.concat([...m.specs]);
    accounts.addHistory(m.ids[0], m.ids[1], winSlot).then((h) => { if (h) for (const c of both) c.send({ t: 'h2h', mid: m.id, a: h[0], b: h[1], end: 1 }); }).catch((e) => console.error('Historial:', e.message));
  }
  for (const c of m.conns) if (c && c.alive && c.match === m) { if (c.lost) c.after = { at: Date.now(), sc, won: m.sport === 'race' ? 0 : m.g.players[c.slot].side === winSlot ? 1 : 0, side: m.sport === 'race' ? 0 : m.g.players[c.slot].side, race: m.sport === 'race' ? m.order.indexOf(c.slot) + 1 : 0 }; else c.send(msg); }
  for (const c of m.specs) { c.send(msg); c.spec = null; }
  m.specs.clear();
  if (m.kind !== 'quick') {
    for (const c of m.conns) if (c && c.match === m) { c.match = null; c.slot = -1; }
    matches.delete(m.id);
  } else if (!m.conns.some((c) => c.match === m)) matches.delete(m.id);
  if (m.onEnd) { try { m.onEnd(winSlot, sc, m); } catch (e) { console.error(e); } }
  if (m.party) broadcastParty(m.party);
}

// Se le ha cortado a alguien en pleno partido: se avisa a los demás y, en un uno contra uno, el partido se para un poco para esperarle.
function missing(c, on) {
  const m = c.match; if (!m || m.ended) return;
  const s = m.conns.length === 2 && m.sport !== 'race' ? Math.ceil(m.freeze == null ? FREEZE : Math.max(0, m.freeze)) : 0; if (!on) m.backAt = tick + 75;
  for (const o of m.conns) if (o && o !== c && o.alive && o.match === m) o.send({ t: 'missing', mid: m.id, name: c.name, on: on ? 1 : 0, s });
}
// Unos segundos de espera por partido, en total: no sirve para parar el juego cuando uno quiera.
function frozen(m) {
  if (m.conns.length !== 2 || m.sport === 'race' || !(m.backAt > tick || m.conns.some((c) => c && c.lost))) return false;
  if (m.freeze == null) m.freeze = FREEZE; if (m.freeze <= 0) return m.conns.every((c) => c && c.lost); m.freeze -= DT; return true; // si no queda nadie, no tiene sentido seguir
}
// Mientras alguien vuelve, la máquina juega por él: nadie pierde el partido por un corte.
function cover(m) {
  if (m.sport === 'race') { m.conns.forEach((c, i) => { if (c && c.lost && c.match === m) (m.g.auto = m.g.auto || new Set()).add(i); }); return; }
  m.conns.forEach((c, i) => { if (c && c.lost && c.match === m && !(m.stand && m.stand.has(i)) && !(m.bots && m.bots.has(i))) (m.stand = m.stand || new Map()).set(i, m.engine.newAI(2)); });
  if (m.stand) for (const [i, ai] of m.stand) m.engine.aiStep(m.g, i, ai, DT);
}
function leaveMatch(c) {
  const m = c.match;
  if (m) {
    const slot = c.slot;
    const side = m.g.players[slot].side;
    if (!m.ended && m.sport === 'race') { m.engine.leave(m.g, slot); c.match = null; c.slot = -1; stopSpectating(c); if (c.party) broadcastParty(c.party); return; } // los demás siguen corriendo
    if (!m.ended && m.bots) {
      m.bots.set(slot, m.engine.newAI(2)); m.users[slot] = null; c.match = null; c.slot = -1;
      if (m.g.players.every((player) => player.side !== side || m.bots.has(player.i))) endMatch(m, 1 - side, true);
      stopSpectating(c); if (c.party) broadcastParty(c.party); return; // los demás siguen jugando
    }
    // Se le cortó y no ha vuelto, pero su equipo sigue ahí: la máquina se queda en su sitio hasta el final.
    if (!m.ended && c.lost && m.conns.some((o, i) => o && o !== c && o.match === m && !o.lost && m.g.players[i].side === side)) { (m.stand = m.stand || new Map()).set(slot, (m.stand.get(slot)) || m.engine.newAI(2)); m.users[slot] = null; c.match = null; c.slot = -1; stopSpectating(c); if (c.party) broadcastParty(c.party); return; }
    if (!m.ended) endMatch(m, 1 - side, true);
    if (m.kind === 'quick') {
      c.match = null; c.slot = -1;
      if (m.conns.length === 2) {
        const other = m.conns[1 - slot];
        if (other && other.alive && other.match === m) other.send({ t: 'opp_left' });
      }
      if (!m.conns.some((x) => x && x.alive && x.match === m)) matches.delete(m.id);
    }
    c.match = null; c.slot = -1;
  }
  stopSpectating(c);
  if (c.party) sendParty(c.party, c);
}

function stopSpectating(c) {
  if (c.spec) { c.spec.specs.delete(c); c.spec = null; }
}

function disconnect(c) {
  accounts.visits.leave(c);
  leaveQueue(c);
  leaveMatch(c);
  leaveParty(c);
}

// ------------------------------------------------------------- bucle 60Hz
const DT = Sim.DT, MATCH_EXTRA = 240;
// Un partido roto se cierra él solo, sin afectar a los demás.
function close(m, why) {
  console.error('Partido cerrado:', m.sport, m.mode, why); const [a, b] = m.g.scores;
  try { endMatch(m, a === b ? (Math.random() < 0.5 ? 0 : 1) : a > b ? 0 : 1, true); } catch (e) { console.error(e); m.ended = true; matches.delete(m.id); for (const c of m.conns) if (c.match === m) { c.match = null; c.slot = -1; } }
}
let last = process.hrtime.bigint(), acc = 0, tick = 0;
setInterval(() => {
  const now = process.hrtime.bigint();
  acc += Number(now - last) / 1e9; last = now;
  if (acc > 0.25) acc = 0.25;
  for (const m of matches.values()) {
    // Ningún partido dura para siempre: si algo se queda atascado, gana quien vaya por delante.
    if (!m.ended && Date.now() - m.at > (m.dur + MATCH_EXTRA) * 1000) close(m, 'demasiado largo');
  }
  while (acc >= DT) {
    acc -= DT; tick++;
    if (tick % 60 === 0) for (const c of [...conns.values()]) if (c.match && !c.match.ended && !c.lost && c.pinged && Date.now() - c.heard > QUIET) c.onLost(); // en pleno partido el navegador da señales cada segundo y medio
    for (const m of matches.values()) {
      if (m.ended || (m.still = frozen(m))) continue;
      try { cover(m); if (m.bots) for (const [i, ai] of m.bots) m.engine.aiStep(m.g, i, ai, DT); m.engine.step(m.g, DT); if (m.g.past) Sim.remember(m.g); if (m.party && m.g.ko && m.outs !== m.g.outs) { m.outs = m.g.outs; broadcastParty(m.party); } } catch (e) { close(m, e.stack); continue; }
      if (m.g.phase === 'over' && m.g.overT > (m.g.cine ? m.g.cine.d + 0.8 : 2.5)) endMatch(m, m.g.winner, false);
    }
    broadcastSnaps();
  }
}, 8);

// Cada partido manda su fotograma en un instante distinto, para no dar tirones. Con muchos a la vez, 20 por segundo en vez de 30.
function broadcastSnaps() {
  const every = matches.size > 5 ? 3 : 2;
  for (const m of matches.values()) {
    const gap = m.sport === 'race' ? (m.conns.length > 12 ? 6 : 4) : m.conns.length > 16 ? 5 : m.conns.length > 8 ? 4 : every; if (m.ended || (tick + m.id) % gap) continue;
    const k = Math.min(6, tick - (m.sent || tick - every)); m.sent = tick;
    let str;
    try {
      for (const e of m.g.ev) Sim.tally(m.stats, e, m.info);
      const s = m.engine.snapshot(m.g); s.t2 = 's'; if (m.still) s.hold = 1; str = JSON.stringify({ t: 'snap', mid: m.id, k, n: tick, s });
    } catch (e) { close(m, e.stack); continue; }
    for (const c of m.conns) if (c && c.alive && c.match === m) c.sendSnap(str);
    for (const c of m.specs) c.sendSnap(str);
  }
}

// ----------------------------------------------------------------- party
function genCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    let s = '';
    for (let i = 0; i < 4; i++) s += L[Math.floor(Math.random() * L.length)];
    if (!parties.has(s)) return s;
  }
}

function createParty(c) {
  const p = { code: genCode(), host: c.id, members: new Map(), settings: { dur: 60, fmt: 'elim', mode: 1, foot: 'duel', sport: 'basketball', vote: true, mix: Sports.IDS.slice(), crazy: 'random', venue: 'arena', map: 'random', laps: 3, sky: 'random', cut: 'ko', open: false, daily: false }, t: null, chals: new Map(), asks: new Map(), timers: [], looks: 0, dirty: null, tick: '', vote: null, series: null };
  p.members.set(c.id, c); c.party = p;
  parties.set(p.code, p);
  broadcastParty(p);
}

function sys(p, text) {
  for (const mem of p.members.values()) mem.send({ t: 'chat', name: '', text });
}

function leaveParty(c) {
  const p = c.party;
  if (!p) return;
  stopSpectating(c); bets.leave(p, c);
  p.members.delete(c.id); p.chals.delete(c.id); p.asks.delete(c.id);
  c.party = null; c.looksSeen = '';
  if (p.members.size === 0) {
    for (const t of p.timers) clearTimeout(t);
    clearTimeout(p.dirty); votes.stop(p); stopSeries(p);
    for (const m of [...matches.values()]) if (m.party === p) { m.onEnd = null; m.party = null; for (const x of m.conns) if (x.match === m) { x.match = null; x.slot = -1; } m.ended = true; matches.delete(m.id); }
    parties.delete(p.code);
    return;
  }
  if (p.host === c.id) {
    p.host = ([...p.members.values()].find((x) => !x.lost) || p.members.values().next().value).id;
    sys(p, p.members.get(p.host).name + ' es ahora el anfitrión.');
  }
  sys(p, c.name + ' ha salido.');
  broadcastParty(p);
}

function partyState(p) {
  const t = p.t;
  let tr = null;
  if (t) {
    const slotOut = (s) => {
      const o = { a: s.a, b: s.b, w: s.w, sc: s.sc, bye: s.b == null ? 1 : 0 };
      const mt = s.mid && matches.get(s.mid);
      if (s.race) { o.race = 1; o.ids = s.ids; o.q = s.q; o.order = s.order; o.bye = 0; }
      if (s.team) { o.team = 1; o.ids = s.ids; o.ga = s.ga; o.gb = s.gb; o.won = s.won; o.bye = 0; }
      if (mt && !mt.ended) { o.live = 1; o.mid = mt.id; o.sc = s.race ? null : mt.g.scores.slice(); }
      return o;
    };
    tr = {
      fmt: t.fmt, sport: t.sport, status: t.status, round: t.round, champion: t.champion, names: t.names,
      roundSports: t.roundSports.slice(), totalRounds: t.totalRounds,
      rounds: t.rounds.map((r) => r.map(slotOut)),
      table: t.table ? Object.values(t.table).sort(sortTable) : null,
      plan: t.plan || null, teams: t.mode === 2 ? t.teams : undefined,
      nextIn: t.nextAt ? Math.max(0, Math.ceil((t.nextAt - Date.now()) / 1000)) : 0,
    };
  }
  const live = [];
  for (const m of matches.values()) if (m.party === p && !m.ended) {
    if (m.sport === 'race') { const f = Cars.order(m.g)[0], x = m.g.cars[f]; live.push({ mid: m.id, race: m.conns.length, a: m.info[f].name, b: '', lap: Math.max(1, Math.min(m.laps, x.lap + 1)), laps: m.laps, sc: [0, 0], label: m.label, sport: 'race' }); continue; }
    live.push({ mid: m.id, a: matchTeamName(m, 0), b: matchTeamName(m, 1), sc: m.g.scores.slice(), label: m.label, sport: m.sport });
  }
  return {
    t: 'party', code: p.code, host: p.host, settings: p.settings,
    members: [...p.members.values()].map((x) => ({ id: x.id, name: x.name, busy: x.lost ? 2 : x.match || x.away ? 1 : 0, acc: x.user ? 1 : 0 })),
    tourney: tr, bets: bets.state(p), live, vote: votes.state(p), series: p.series ? { i: p.series.i, list: p.series.list, names: p.series.names, wins: p.series.wins, wait: p.series.nextAt ? 1 : 0 } : null,
  };
}

// El aspecto de cada uno pesa mucho y casi nunca cambia: a cada persona solo se le manda el que aún no tiene.
function sendTo(p, list) {
  const s = partyState(p), looks = {}; let sum = '';
  for (const x of p.members.values()) { if (!x.look) x.look = { v: ++lookV, char: x.char, team: x.team, customization: x.customization }; const { v, ...look } = x.look; looks[x.id] = look; sum += x.id + ':' + v + ' '; }
  const slim = JSON.stringify(s), full = JSON.stringify(Object.assign({}, s, { members: s.members.map((m) => Object.assign({}, m, looks[m.id])) }));
  for (const c of list) { const same = c.looksSeen === p.code + sum; if (!c.lost) c.looksSeen = p.code + sum; c.send((same ? slim : full).slice(0, -1) + ',"you":' + c.id + '}'); }
  return slim;
}
let lookV = 0;
const sendParty = (p, c) => sendTo(p, [c]);
// Varios cambios seguidos se mandan juntos: con 32 personas entrando o 16 partidos empezando a la vez se nota mucho.
function broadcastParty(p) {
  if (p.dirty || !p.members.size) return;
  p.dirty = setTimeout(() => { p.dirty = null; try { p.tick = sendTo(p, [...p.members.values()]); } catch (e) { console.error('Grupo:', e); } }, p.members.size > 8 ? 150 : 25);
}

setInterval(() => {
  for (const p of parties.values()) {
    let any = false;
    if (p.vote) votes.check(p);
    for (const m of matches.values()) if (m.party === p && !m.ended) { any = true; break; }
    if ((any || (p.t && p.t.nextAt)) && JSON.stringify(partyState(p)) !== p.tick) broadcastParty(p);
  }
}, 1500);

// --------------------------------------------------------------- torneos
const sortTable = (x, y) => y.pts - x.pts || (y.pf - y.pc) - (x.pf - x.pc) || y.pf - x.pf;

function roundRobin(ids) {
  const a = ids.slice();
  if (a.length % 2) a.push(null);
  const n = a.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) pairs.push([a[i], a[n - 1 - i]]);
    rounds.push(pairs);
    a.splice(1, 0, a.pop());
  }
  return rounds;
}

const mkSlot = (a, b) => ({ a, b: b == null ? null : b, w: null, sc: null, mid: null });
function pairUp(list) {
  const res = [];
  for (let i = 0; i < list.length; i += 2) res.push(mkSlot(list[i], list[i + 1]));
  return res;
}

// Fútbol o voleibol por equipos: un solo partido con todos; pasa el equipo que gana. Hace falta ser pares, al menos 4 y que quepan.
function squadSlot(list) {
  const mixed = shuffle(list.slice()), half = mixed.length / 2;
  return { team: 1, ids: mixed, ga: mixed.slice(0, half), gb: mixed.slice(half), won: null, through: null, a: null, b: null, w: null, sc: null, mid: null };
}
function roundOf(t, idx, list) {
  const step = t.plan && t.plan[idx], sport = step ? step.s : t.sport;
  if (sport === 'race') return raceSlot(step, list);
  return t.foot === 'teams' && list.length >= 4 && list.length % 2 === 0 && list.length * t.mode <= squadMax(sport) ? [squadSlot(list)] : pairUp(list);
}
const raceSlot = (step, list) => [{ race: 1, ids: list, q: Math.min(step.q, list.length), a: null, b: null, w: null, sc: null, order: null, mid: null }];

function startTourney(p) {
  const members = shuffle([...p.members.values()]);
  const mode = p.settings.mode === 2 ? 2 : 1;
  const entries = [];
  const teams = {};
  const selectedSport = [...PARTY_SPORTS, 'court'].includes(p.settings.sport) ? p.settings.sport : 'basketball', mix = p.settings.mix;
  const t = { fmt: elimOnly(selectedSport) ? 'elim' : p.settings.fmt, mode, foot: p.settings.foot, sport: selectedSport, mix, teams, status: 'running', names: {}, rounds: [], round: -1, champion: null, dur: durOf(p.settings.dur), table: null, nextAt: 0, totalRounds: 0, roundSports: [] };
  if (mode === 2) {
    for (let i = 0; i + 1 < members.length; i += 2) {
      const id = entries.length;
      teams[id] = [members[i].id, members[i + 1].id];
      t.names[id] = members[i].name + ' / ' + members[i + 1].name;
      entries.push(id);
    }
    if (members.length % 2) sys(p, members[members.length - 1].name + ' queda fuera del torneo 2v2 por falta de pareja.');
  } else {
    for (const member of members) { t.names[member.id] = member.name; entries.push(member.id); }
  }
  if (t.sport === 'race' || t.sport === 'mix') {
    t.plan = Cars.plan(entries.length, t.sport === 'mix' ? mix : 'race', p.settings.cut);
    // Con pocas personas no da tiempo a jugar a todo: el próximo torneo empieza por los que se han quedado fuera.
    if (t.sport === 'mix') { const seen = t.plan.map((r) => r.s); p.settings.mix = [...mix.filter((s) => !seen.includes(s)), ...mix.filter((s) => seen.includes(s))]; }
  }
  else if (t.fmt !== 'elim') {
    t.table = {};
    for (const id of entries) t.table[id] = { id, name: t.names[id], pj: 0, pg: 0, pp: 0, pf: 0, pc: 0, pts: 0 };
    t.rounds = roundRobin(entries).map((r) => r.map(([x, y]) => (x == null ? mkSlot(y, null) : mkSlot(x, y))));
  }
  t.totalRounds = t.plan ? t.plan.length : t.fmt === 'elim' ? Math.ceil(Math.log2(Math.max(2, entries.length))) : t.rounds.length;
  if (t.fmt === 'elim') t.rounds.push(roundOf(t, 0, entries));
  if (!p.settings.vote) p.settings.fmt = t.fmt; // votando se respeta lo que eligió el anfitrión para la próxima
  p.t = t;
  t.rules = { sport: selectedSport, crazy: p.settings.crazy, venue: p.settings.venue, track: p.settings.track, map: p.settings.map, circuit: p.settings.circuit, laps: p.settings.laps, sky: p.settings.sky, daily: p.settings.daily };
  if (t.plan) sys(p, '¡Empieza el torneo ' + (t.sport === 'race' ? 'de carreras' : 'mixto de ' + Sports.names(mix)) + '! (' + (t.plan.length === 1 ? (t.sport === 'race' ? 'una sola carrera' : 'una sola ronda') : t.plan.length + ' rondas') + ')');
  const sportLabel = t.sport === 'court' ? 'en la pista «' + p.settings.track.name + '»' : t.sport === 'crazy' ? 'de modos locos' : Sports.LIST[Sports.of(t.sport)].low;
  if (!t.plan) sys(p, '¡Empieza el torneo ' + (t.sport === 'crazy' || t.sport === 'court' ? '' : 'de ') + sportLabel + ' ' + (t.foot === 'teams' && t.rounds[0][0].team ? 'por equipos' : mode === 2 ? '2v2' : '1v1') + '! (' + (t.fmt === 'elim' ? 'eliminatoria' : 'liga') + ')');
  runRound(p, 0);
}

function stopTourney(p) {
  for (const tm of p.timers) clearTimeout(tm);
  p.timers = [];
  for (const m of [...matches.values()]) {
    if (m.party === p && !m.ended) { m.onEnd = null; endMatch(m, m.g.scores[0] >= m.g.scores[1] ? 0 : 1, true); }
  }
  p.t.status = 'cancelled'; p.t.nextAt = 0; bets.voidAll(p);
  sys(p, 'El anfitrión ha cancelado el torneo.');
  broadcastParty(p);
}

function recordResult(p, t, slot, winSlot, sc) {
  slot.w = winSlot === 0 ? slot.a : slot.b;
  slot.sc = sc; slot.mid = null;
  if (t.table) {
    const A = t.table[slot.a], B = t.table[slot.b];
    if (A && B) {
      A.pj++; B.pj++; A.pf += sc[0]; A.pc += sc[1]; B.pf += sc[1]; B.pc += sc[0];
      if (winSlot === 0) { A.pg++; A.pts += 3; B.pp++; } else { B.pg++; B.pts += 3; A.pp++; }
    }
  }
}

// ¿Es la última ronda, la que decide el torneo?
const isFinal = (t, idx) => t.fmt === 'elim' && (t.plan ? idx === t.plan.length - 1 : t.rounds[idx].length === 1 && !t.rounds[idx][0].team);
// Se anuncia a todo el grupo: a quien no juega, con un botón para verla.
function announceFinal(p, m) {
  const race = m.sport === 'race', a = race ? '' : matchTeamName(m, 0), b = race ? '' : matchTeamName(m, 1);
  sys(p, '🏆 ¡LA GRAN FINAL! ' + (race ? 'Gana quien cruce primero.' : a + ' contra ' + b));
  for (const c of p.members.values()) if (c.match === m ? race : !c.match) c.send({ t: 'final', mid: m.id, a, b, race: race ? 1 : 0, mine: c.match === m ? 1 : 0 });
}

function runRound(p, idx) {
  const t = p.t;
  if (!t || t.status !== 'running') return;
  t.round = idx; t.nextAt = 0;
  // Por equipos: si alguien se ha ido, se rehacen con los que quedan (si salen impares, esa ronda es uno contra uno).
  if (t.rounds[idx][0].team) {
    const { ids } = t.rounds[idx][0], here = ids.filter((id) => { const l = tournamentPlayers(p, t, id); return l.length === t.mode && l.every((c) => c.alive && !c.match); });
    if (here.length !== ids.length) t.rounds[idx] = here.length ? roundOf(t, idx, here) : pairUp(ids);
  }
  const slots = t.rounds[idx];
  // En los torneos locos, todos los partidos de una ronda comparten modo.
  const rules = t.plan ? (t.plan[idx].s === 'race' ? raceRules(t.rules) : rulesOf({ sport: t.plan[idx].s, venue: t.rules.venue, daily: t.rules.daily })) : rulesOf(t.rules), roundSport = rules.sport;
  t.roundSports[idx] = roundSport;
  if (roundSport === 'race') return raceRound(p, idx, rules);
  if (slots[0].team) return squadRound(p, idx, rules);
  const sportLabel = rules.mode ? Sim.MODES[rules.mode].icon + ' ' + Sim.MODES[rules.mode].name : Sports.LIST[roundSport].icon + ' ' + Sports.LIST[roundSport].low;
  sys(p, (t.fmt === 'elim' ? 'Ronda ' : 'Jornada ') + (idx + 1) + ' · ' + sportLabel + ' (' + slots.filter((s) => s.b != null).length + ' partidos)');
  const last = isFinal(t, idx);
  for (const slot of slots) {
    if (slot.b == null) { slot.w = slot.a; continue; }
    const sideA = tournamentPlayers(p, t, slot.a), sideB = tournamentPlayers(p, t, slot.b);
    const teamSize = t.mode === 2 ? 2 : 1;
    for (const c of [...sideA, ...sideB]) { stopSpectating(c); leaveQueue(c); }
    const ready = (side) => side.length === teamSize && side.every((player) => player.alive && !player.match), readyA = ready(sideA), readyB = ready(sideB);
    if (!readyA || !readyB) {
      recordResult(p, t, slot, readyA ? 0 : readyB ? 1 : (Math.random() < 0.5 ? 0 : 1), [0, 0]);
      continue;
    }
    const m = startMatch([...sideA, ...sideB], null, {
      kind: 'tourney', party: p, final: last, dur: t.dur, sport: roundSport, mode: rules.mode, venue: rules.venue, track: rules.track,
      label: (last ? 'Final' : (t.fmt === 'elim' ? 'Ronda ' : 'Jornada ') + (idx + 1)) + ' · ' + (rules.mode ? Sim.MODES[rules.mode].name : Sports.LIST[roundSport].name),
      onEnd: (winSlot, sc) => { recordResult(p, t, slot, winSlot, sc); roundCheck(p, idx); },
    });
    slot.mid = m.id; if (last) announceFinal(p, m);
  }
  roundCheck(p, idx);
}

// Ronda por equipos: quien abandona a mitad no pasa, aunque su equipo gane.
function squadRound(p, idx, rules) {
  const t = p.t, slot = t.rounds[idx][0], owner = [], seats = (list) => list.flatMap((id) => tournamentPlayers(p, t, id).map((c) => { owner.push(id); stopSpectating(c); leaveQueue(c); return c; }));
  const conns = [...seats(slot.ga), ...seats(slot.gb)], half = conns.length / 2;
  const { icon, low, name } = Sports.LIST[rules.sport]; sys(p, 'Ronda ' + (idx + 1) + ' · ' + icon + ' ' + low + ' por equipos: ' + half + ' contra ' + half + '. Pasa el equipo que gane.' + (rules.mode ? ' · ' + Sim.MODES[rules.mode].name : ''));
  const m = startMatch(conns, null, {
    kind: 'tourney', squad: true, party: p, dur: t.dur, sport: rules.sport, mode: rules.mode, venue: rules.venue, label: 'Ronda ' + (idx + 1) + ' · ' + name + ' por equipos',
    onEnd: (side, sc, mt) => {
      const won = side ? slot.gb : slot.ga, stay = won.filter((id) => owner.some((o, i) => o === id && !mt.bots.has(i)));
      slot.won = side; slot.through = stay.length ? stay : won; slot.w = slot.through[0]; slot.sc = sc; slot.mid = null; roundCheck(p, idx);
    },
  });
  slot.mid = m.id; broadcastParty(p);
}

// Ronda de carreras: corren todos los que quedan y pasan los primeros. En parejas cuenta el puesto medio.
function raceRound(p, idx, rules) {
  const t = p.t, slot = t.rounds[idx][0], last = idx === t.plan.length - 1, runners = [], ko = !!t.plan[idx].ko;
  sys(p, (ko ? 'Carrera de eliminación' : last ? 'Final' : 'Ronda ' + (idx + 1)) + ' · 🏎️ ' + Cars.MAPS[rules.map].name + (rules.rain ? ' con lluvia' : '') + (rules.mode ? ' · ' + Sim.MODES[rules.mode].name : '') + (ko ? ' (en cada vuelta caen los últimos)' : last ? ' (gana el primero)' : ' (pasan ' + slot.q + ' de ' + slot.ids.length + ')'));
  for (const id of slot.ids) for (const c of tournamentPlayers(p, t, id)) { stopSpectating(c); leaveQueue(c); if (c.alive && !c.match) runners.push({ c, id }); }
  const settle = (rank) => { // rank: entradas en el orden de llegada de sus coches
    const sum = new Map(); rank.forEach((id, i) => { const v = sum.get(id) || [0, 0]; v[0] += i; v[1]++; sum.set(id, v); }); const avg = (id) => (sum.has(id) ? sum.get(id)[0] / sum.get(id)[1] : 1e9);
    slot.order = slot.ids.slice().sort((a, b) => avg(a) - avg(b)); slot.w = slot.order[0]; slot.mid = null; roundCheck(p, idx);
  };
  if (new Set(runners.map((x) => x.id)).size < 2) return settle(runners.map((x) => x.id));
  const grid = shuffle(runners), m = startMatch(grid.map((x) => x.c), null, Object.assign({ kind: 'tourney', party: p, final: last && t.plan.length > 1, ko, pass: last ? 1 : slot.q, label: ko ? 'Carrera de eliminación' : (last ? 'Final' : 'Ronda ' + (idx + 1)) + ' · Carrera', onEnd: (w, sc, mt) => settle(mt.order.map((i) => grid[i].id)) }, rules));
  slot.mid = m.id; if (last && t.plan.length > 1) announceFinal(p, m); broadcastParty(p);
}

function tournamentPlayers(p, t, entry) {
  const ids = t.mode === 2 ? (t.teams[entry] || []) : [entry];
  return ids.map((id) => p.members.get(id)).filter(Boolean);
}

function roundCheck(p, idx) {
  const t = p.t;
  if (!t || t.status !== 'running' || t.round !== idx) return;
  const slots = t.rounds[idx]; bets.settle(p);
  if (slots.some((s) => s.w == null)) { broadcastParty(p); return; }
  if (t.fmt === 'elim') {
    const winners = slots.flatMap((s) => (s.race ? s.order.slice(0, s.q) : s.team ? s.through : [s.w]));
    if (winners.length === 1 || (t.plan && idx === t.plan.length - 1)) return finishTourney(p, winners[0]);
    t.rounds.push(roundOf(t, idx + 1, winners));
  } else if (idx + 1 >= t.rounds.length) {
    return finishTourney(p, Object.values(t.table).sort(sortTable)[0].id);
  }
  t.nextAt = Date.now() + 7000;
  broadcastParty(p);
  p.timers.push(setTimeout(() => { try { runRound(p, idx + 1); } catch (e) { console.error('Ronda:', e); stopTourney(p); } }, 7000));
}

function finishTourney(p, champId) {
  const t = p.t;
  t.status = 'done'; t.champion = champId; t.nextAt = 0; bets.settle(p); bets.voidAll(p);
  sys(p, '🏆 ¡' + (t.names[champId] || 'Alguien') + ' gana el torneo!');
  broadcastParty(p);
}

// ---------------------------------------------------------------- inicio
if (require.main === module) {
  server.on('error', (e) => { console.error(e); process.exit(1); });
  // Red de seguridad: un fallo suelto se apunta, pero no echa a todos los que están jugando.
  process.on('uncaughtException', (e) => console.error('Fallo inesperado:', e));
  process.on('unhandledRejection', (e) => console.error('Fallo inesperado:', e));
  server.listen(PORT, '0.0.0.0', () => console.log('HoopStars V2 listening on port ' + PORT));
  // Render avisa antes de apagar: se guardan las visitas en curso.
  process.once('SIGTERM', () => { accounts.visits.flush().finally(() => process.exit(0)); });
}
module.exports = { server };
