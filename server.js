/* HoopStars V2 - static HTTP and WebSocket server */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Sim = require('./public/sim.js');
const Football = require('./public/football.js');
const World = require('./public/world.js');
const Maker = require('./public/maker.js');
const { createAccounts } = require('./accounts.js');

const PORT = process.env.PORT || 3000;
const DUR_OVERRIDE = +process.env.DUR_OVERRIDE || 0; // solo para pruebas
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.json': 'application/json',
};

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const accounts = createAccounts({ dataDir: DATA_DIR });

// ------------------------------------------------------------------ HTTP
const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { url = null; }
  // Una URL mal formada (/%) o con un byte nulo (/%00) lanzaría una excepción y cerraría el servidor.
  if (url === null || url.includes('\0')) { res.writeHead(400); res.end('400'); return; }
  if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
  if (accounts.handle(req, res, url)) return;
  let file = path.normalize(path.join(PUBLIC, url === '/' ? 'index.html' : url));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end('403'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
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

class Conn {
  constructor(socket) {
    this.socket = socket; this.buf = Buffer.alloc(0); this.frag = []; this.alive = true;
    this.id = nextConn++;
    this.name = 'Jugador'; this.char = 0; this.team = 0; this.animations = Sim.normalizeAnimations();
    this.customBuild = false; this.build = Sim.normalizeBuild(); this.customization = Sim.normalizeCustomization();
    this.user = ''; this.authSeq = 0; this.gid = ''; this.emoteAt = 0;
    this.away = false; this.asks = new Set(); this.askAt = 0;
    this.party = null; this.match = null; this.slot = -1; this.spec = null; this.queued = null;
    this.msgCount = 0; this.msgWin = Date.now();
    conns.set(this.id, this);
    socket.on('data', (d) => this.onData(d));
    socket.on('close', () => this.onClose());
    socket.on('error', () => this.onClose());
    socket.setNoDelay(true);
  }
  send(obj) {
    if (!this.alive) return;
    try { this.socket.write(frame(typeof obj === 'string' ? obj : JSON.stringify(obj))); } catch (e) { /* ignore */ }
  }
  onData(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    for (;;) {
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
      if (op === 0x8) { this.close(); return; }
      if (op === 0x9) { try { this.socket.write(frame(payload.toString(), 0xA)); } catch (e) { /* */ } continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) {
        if (op !== 0x0) this.frag = [];
        this.frag.push(payload);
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
    this.alive = false;
    conns.delete(this.id);
    disconnect(this);
  }
}

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const c = new Conn(socket);
  c.info = { ip: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || socket.remoteAddress || '', country: req.headers['cf-ipcountry'], agent: req.headers['user-agent'] };
  c.send({ t: 'welcome', id: c.id, online: conns.size });
  lobbyDirty = true;
});

// keepalive (Render corta conexiones inactivas)
setInterval(() => {
  for (const c of conns.values()) { try { c.socket.write(frame('', 0x9)); } catch (e) { /* */ } }
}, 25000);

// ------------------------------------------------------------- utilidades
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DURS = [30, 60, 90, 120];
const durOf = (d) => DUR_OVERRIDE || d;

function profile(c, m) {
  c.name = clean(m.name, 14) || 'Jugador';
  c.char = ((m.char | 0) % Sim.CHARS.length + Sim.CHARS.length) % Sim.CHARS.length;
  c.team = ((m.team | 0) % Sim.TEAMS.length + Sim.TEAMS.length) % Sim.TEAMS.length;
  c.animations = Sim.normalizeAnimations(m.animations);
  c.customBuild = m.customBuild === true;
  c.build = Sim.normalizeBuild(m.build);
  c.customization = Sim.normalizeCustomization(m.customization);
}

// ----------------------------------------------------------------- manejo
// Cola de partida rápida por tamaño. `any`: al jugador le vale cualquier deporte.
const queues = new Map([[2, []], [4, []]]);
// Quién hay conectado y si alguien busca rival: se avisa a los que están en el menú, como mucho cada segundo.
let lobbyDirty = false;
setInterval(() => {
  if (!lobbyDirty) return;
  lobbyDirty = false;
  const waiting = queues.get(2), first = waiting[0];
  const msg = JSON.stringify({ t: 'lobby', online: conns.size, looking: waiting.length, name: first ? first.name : '', sport: first ? first.queued.sport : '' });
  for (const c of conns.values()) if (!c.match && !c.spec) c.send(msg);
}, 1000).unref();
// Identidad para el historial: la cuenta o, sin ella, el código secreto del dispositivo.
const identity = (c) => (c.user ? 'u:' + c.user : c.gid ? 'g:' + c.gid : '');
// Deporte y modo de un partido: 'crazy' usa el modo loco elegido (o uno al azar).
function rulesOf(set) {
  const mode = set.sport === 'crazy' ? Sim.resolveMode(set.crazy) || Sim.resolveMode('random') : '';
  const sport = mode ? Sim.MODES[mode].sport || 'basketball' : set.sport;
  if (set.sport === 'court' && set.track) return { sport: 'basketball', mode: '', venue: set.track.venue, track: set.track };
  return { sport: sport === 'football' ? 'football' : 'basketball', mode, venue: Sim.resolveVenue(set.venue) };
}
const parties = new Map();
const isFree = (c) => !c.match && !c.spec && !c.away && c.alive;
const online = (user) => [...conns.values()].filter((o) => o.user === user && o.alive);
function sendFriends(c) {
  if (!c.user) return c.send({ t: 'friends', list: [] });
  const user = c.user;
  accounts.friends(user).then((mine) => {
    if (c.user !== user) return;
    c.send({ t: 'friends', list: mine.map((u) => { const o = online(u)[0]; return { user: u, name: o ? o.name : u, on: o ? 1 : 0, busy: o && (o.match || o.away) ? 1 : 0, here: o && c.party && o.party === c.party ? 1 : 0 }; }) });
  }).catch((e) => console.error('Amigos:', e.message));
}
const matches = new Map();
let nextMatch = 1;

function handle(c, m) {
  switch (m.t) {
    case 'hello': c.gid = /^[a-z0-9]{16,40}$/i.test(m.gid) ? m.gid : ''; profile(c, m); accounts.visits.enter(c, Object.assign({ zone: m.zone, from: m.from }, c.info)); if (c.party) broadcastParty(c.party); break;
    case 'played': accounts.visits.played(c, m); break;
    case 'alone': accounts.visits.alone(c); break;
    case 'plus': accounts.visits.plus(c); break;
    case 'profile': profile(c, m); if (c.visit) c.visit.name = c.name; if (c.party) broadcastParty(c.party); break;
    case 'ping': break;
    case 'auth': { // vincula la conexión a una cuenta (para el ranking)
      const seq = ++c.authSeq;
      c.user = '';
      accounts.userOfToken(m.token).then((u) => { if (u && seq === c.authSeq) { c.user = u.username; if (c.visit) c.visit.user = c.user; sendFriends(c); if (c.party) broadcastParty(c.party); } }).catch(() => {});
      break;
    }
    case 'in': {
      const mt = c.match;
      if (mt && !mt.ended && c.slot >= 0) {
        mt.engine.setInput(mt.g.players[c.slot].inp, { l: m.l, r: m.r, u: m.u, d: m.d, x: m.x, z: m.z, c: m.c, pass: m.pass, keeperUp: m.keeperUp, keeperDown: m.keeperDown, dash: m.dash | 0 });
      }
      break;
    }
    case 'queue': {
      if (c.match || c.spec) return c.send({ t: 'error', msg: 'Termina la partida actual primero.' });
      if (c.party && c.party.members.size > 1) return c.send({ t: 'error', msg: 'Estás en un grupo: jugad entre vosotros o sal para buscar rival.' });
      const size = m.size === 4 ? 4 : 2;
      const sport = m.sport === 'football' ? 'football' : 'basketball';
      leaveQueue(c);
      c.queued = { sport, any: m.any === true };
      queues.get(size).push(c);
      lobbyDirty = true;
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
      if (!p) return c.send({ t: 'error', msg: 'No existe ningún grupo con ese código.', code: 'nojoin' });
      if (p.members.size >= 32) return c.send({ t: 'error', msg: 'El grupo está lleno (máximo 32).', code: 'nojoin' });
      if (p.t && p.t.status === 'running') return c.send({ t: 'error', msg: 'Hay un torneo en curso en ese grupo.', code: 'nojoin' });
      if (c.party === p) return sendParty(p, c);
      leaveQueue(c); leaveParty(c);
      // Quien estaba solo buscando rival deja de buscar: ya tiene con quién jugar.
      for (const mem of p.members.values()) if (mem.queued) { leaveQueue(mem); mem.send({ t: 'queue', state: 'idle' }); }
      p.members.set(c.id, c); c.party = p; c.away = false;
      sys(p, c.name + ' se ha unido.');
      broadcastParty(p);
      break;
    }
    // Está en una partida contra la máquina: sigue en el grupo, pero no se le puede llamar.
    case 'away': if (c.away !== !!m.on) { c.away = !!m.on; if (c.party) broadcastParty(c.party); } break;
    // El anfitrión pulsa JUGAR: partido entre los que estén libres o torneo.
    case 'party_go': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (m.kind === 'tourney') return handle(c, { t: 'party_tourney' });
      const need = m.kind === 'doubles' ? 4 : 2, free = [...p.members.values()].filter(isFree);
      if (free.length < need) return c.send({ t: 'error', msg: 'Hacen falta ' + need + ' jugadores libres.' });
      startMatch(shuffle(free).slice(0, need), null, Object.assign({ kind: 'friendly', label: 'Partido amistoso' + (need === 4 ? ' 2v2' : ''), dur: durOf(p.settings.dur), party: p }, rulesOf(p.settings)));
      break;
    }
    case 'party_kick': {
      const p = c.party, who = p && p.members.get(m.id | 0);
      if (!who || p.host !== c.id || who === c) return;
      if (who.match) return c.send({ t: 'error', msg: 'Está jugando. Espera a que termine.' });
      leaveParty(who); who.send({ t: 'party_left', msg: 'El anfitrión te ha sacado del grupo.' });
      break;
    }
    // Amigos: van con la cuenta y tienen que aceptar los dos. Solo un amigo ve si estás conectado o te invita.
    case 'friends': sendFriends(c); break;
    case 'friend_ask': {
      if (!c.user) return c.send({ t: 'error', msg: 'Entra con tu cuenta para tener amigos.' });
      if (Date.now() - c.askAt < 2000) return c.send({ t: 'error', msg: 'Espera un momento antes de pedir otra vez.' });
      c.askAt = Date.now();
      const near = c.party && m.id ? c.party.members.get(m.id | 0) : null, name = clean(m.user, 24).toLowerCase();
      if (near && !near.user) return c.send({ t: 'error', msg: near.name + ' no tiene cuenta todavía.' });
      const user = near ? near.user : name, there = user ? online(user) : [];
      if (user === c.user) return c.send({ t: 'error', msg: '¡Ese eres tú!' });
      if (!there.length) return c.send({ t: 'error', msg: 'No está conectado ahora mismo. Pídeselo cuando esté jugando.' });
      accounts.friends(c.user).then((mine) => {
        if (mine.includes(user)) return c.send({ t: 'toast', msg: 'Ya sois amigos.' });
        for (const o of there) { if (o.asks.size > 20) o.asks.clear(); o.asks.add(c.user); o.send({ t: 'friend_ask', user: c.user, name: c.name }); }
        c.send({ t: 'toast', msg: 'Petición enviada. Falta que acepte.' });
      }).catch((e) => console.error('Amigos:', e.message));
      break;
    }
    case 'friend_yes': {
      const user = clean(m.user, 24).toLowerCase();
      if (!c.user || !c.asks.delete(user)) return;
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
      accounts.friends(c.user).then((mine) => {
        if (!mine.includes(user)) return;
        const there = online(user).filter((o) => !o.match);
        if (!there.length) return c.send({ t: 'error', msg: 'Ahora mismo no puede: está jugando o se ha ido.' });
        if (!c.party) createParty(c);
        for (const o of there) o.send({ t: 'invite', code: c.party.code, name: c.name });
        c.send({ t: 'toast', msg: 'Invitación enviada.' });
      }).catch((e) => console.error('Amigos:', e.message));
      break;
    }
    case 'party_leave': leaveParty(c); c.send({ t: 'party_left' }); break;
    case 'party_set': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (DURS.includes(m.dur | 0)) p.settings.dur = m.dur | 0;
      if (m.fmt === 'elim' || m.fmt === 'liga') p.settings.fmt = m.fmt;
      if (m.mode === 1 || m.mode === 2) p.settings.mode = m.mode;
      if (['football', 'basketball', 'mixed', 'crazy'].includes(m.sport)) p.settings.sport = m.sport;
      if (typeof m.track === 'string') { // jugar en una pista creada
        accounts.track(m.track.trim().toUpperCase().slice(0, 8)).then((tr) => {
          if (!tr) return c.send({ t: 'error', msg: 'No hay ninguna pista con ese código.' });
          if (p.t && p.t.status === 'running') return;
          p.settings.track = tr; p.settings.sport = 'court'; broadcastParty(p);
        }).catch((e) => console.error('Pista:', e.message));
        return;
      }
      if (m.crazy === 'random' || Sim.resolveMode(m.crazy)) p.settings.crazy = m.crazy;
      if (m.venue === 'random' || Object.prototype.hasOwnProperty.call(Sim.VENUES, m.venue)) p.settings.venue = m.venue;
      if (p.settings.sport === 'mixed') p.settings.fmt = 'elim';
      broadcastParty(p);
      break;
    }
    case 'party_match': {
      const p = c.party;
      if (!p || (p.t && p.t.status === 'running')) return;
      const available = [...p.members.values()].filter(isFree);
      if (available.length < 4) return c.send({ t: 'error', msg: 'Hacen falta 4 jugadores disponibles para el 2v2.' });
      const players = shuffle(available).slice(0, 4);
      startMatch(players, null, Object.assign({ kind: 'friendly', label: 'Partido amistoso 2v2', dur: durOf(p.settings.dur), party: p }, rulesOf(p.settings)));
      break;
    }
    case 'party_challenge': {
      const p = c.party;
      if (!p || (p.t && p.t.status === 'running') || c.match) return;
      const to = p.members.get(m.to | 0);
      if (!to || to === c || to.match || to.spec || to.away) return c.send({ t: 'error', msg: 'Ese jugador no está disponible.' });
      p.chal = { from: c.id, to: to.id, exp: Date.now() + 20000 };
      to.send({ t: 'challenge', from: c.id, name: c.name, dur: durOf(p.settings.dur), sport: p.settings.sport, crazy: p.settings.crazy, track: p.settings.sport === 'court' && p.settings.track ? p.settings.track.name : '' });
      c.send({ t: 'toast', msg: 'Reto enviado a ' + to.name + '.' });
      break;
    }
    case 'challenge_reply': {
      const p = c.party;
      if (!p || !p.chal || p.chal.to !== c.id || p.chal.from !== (m.from | 0)) return;
      const from = p.members.get(p.chal.from);
      p.chal = null;
      if (!from) return;
      if (!m.ok) return from.send({ t: 'toast', msg: c.name + ' ha rechazado el reto.' });
      if (from.match || c.match || from.spec || c.spec) return;
      startMatch(from, c, Object.assign({ kind: 'friendly', label: 'Partido amistoso', dur: durOf(p.settings.dur), party: p }, rulesOf(p.settings)));
      break;
    }
    case 'party_tourney': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (p.members.size < (p.settings.mode === 2 ? 4 : 2)) return c.send({ t: 'error', msg: p.settings.mode === 2 ? 'Hacen falta al menos 4 jugadores para el torneo 2v2.' : 'Hacen falta al menos 2 jugadores.' });
      for (const mem of p.members.values()) if (mem.match || mem.spec || mem.away) return c.send({ t: 'error', msg: 'Alguien está en una partida. Espera a que termine.' });
      startTourney(p);
      break;
    }
    case 'party_tourney_stop': {
      const p = c.party;
      if (!p || p.host !== c.id || !p.t) return;
      stopTourney(p);
      break;
    }
    case 'chat': {
      const p = c.party;
      const text = clean(m.text, 140);
      if (!p || !text) return;
      for (const mem of p.members.values()) mem.send({ t: 'chat', id: c.id, name: c.name, text });
      break;
    }
    case 'spectate': {
      const p = c.party;
      const mt = matches.get(m.mid | 0);
      if (!p || !mt || mt.party !== p || mt.ended || c.match) return;
      stopSpectating(c);
      mt.specs.add(c); c.spec = mt;
      c.send({ t: 'match_start', mid: mt.id, you: -1, players: mt.info, dur: mt.dur, kind: mt.kind, label: mt.label, sport: mt.sport, mode: mt.mode, venue: mt.venue, spectator: true });
      break;
    }
    case 'unspectate': stopSpectating(c); if (c.party) sendParty(c.party, c); break;
    case 'rematch': {
      const mt = c.match;
      if (!mt || !mt.ended || mt.kind !== 'quick' || mt.conns.length !== 2) return;
      mt.rematch.add(c.id);
      const other = mt.conns[1 - c.slot];
      if (!other || other.match !== mt || !other.alive) return c.send({ t: 'opp_left' });
      if (mt.rematch.size >= 2) {
        const a = mt.conns[0], b = mt.conns[1];
        a.match = null; b.match = null; a.slot = b.slot = -1;
        matches.delete(mt.id);
        startMatch(b, a, { kind: 'quick', label: 'Partida rápida', dur: durOf(60), sport: mt.sport });
      } else other.send({ t: 'rematch_req' });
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
  if (c.queued) lobbyDirty = true;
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
      if (!c.queued.any && sport && c.queued.sport !== sport) continue;
      if (!c.queued.any) sport = c.queued.sport;
      group.push(c);
    }
    if (group.length < size) continue;
    sport = sport || group[0].queued.sport;
    for (const c of group) leaveQueue(c);
    startMatch(shuffle(group), null, { kind: 'quick', label: size === 4 ? 'Partida rápida 2v2' : 'Partida rápida', dur: durOf(60), sport, venue: Sim.resolveVenue('random') });
    return tryPair(size);
  }
}

// -------------------------------------------------------------- partidos
function toMatch(m, msg) {
  const str = JSON.stringify(msg);
  for (const c of m.conns) if (c && c.alive && c.match === m) c.send(str);
  for (const c of m.specs) c.send(str);
}

// 
function matchTeamName(match, side) {
  return match.info.filter((player) => player.side === side).map((player) => player.name).join(' / ');
}

function startMatch(a, b, o) {
  const conns = Array.isArray(a) ? a : [a, b];
  if (conns.length !== 2 && conns.length !== 4) throw new RangeError('A match needs two or four players.');
  if (conns.some((c) => !c || !c.alive || c.match || c.spec)) throw new Error('All match players must be available.');
  const teamSize = conns.length / 2;
  let info = conns.map((c, i) => ({
    name: c.name, char: c.char, team: c.team, animations: c.animations, customization: c.customization,
    customBuild: c.customBuild, build: c.build, side: i < teamSize ? 0 : 1,
  }));
  for (let side = 0; side < 2; side++) {
    const sideInfo = info.filter((player) => player.side === side);
    if (sideInfo.length > 1) sideInfo.slice(1).forEach((player) => { player.team = sideInfo[0].team; });
  }
  if (info[1].team === info[0].team && teamSize === 1) info[1].team = (info[0].team + 1) % Sim.TEAMS.length;
  if (info[teamSize].team === info[0].team && teamSize === 2) {
    info.filter((player) => player.side === 1).forEach((player) => { player.team = (info[0].team + 1) % Sim.TEAMS.length; });
  }
  info = Sim.separateTeams(info);
  const sport = o.sport === 'football' ? 'football' : 'basketball';
  const engine = sport === 'football' ? Football : Sim;
  const m = {
    id: nextMatch++, sport, engine, kind: o.kind, label: o.label, dur: o.dur, party: o.party || null, onEnd: o.onEnd || null,
    mode: o.mode || '', venue: sport === 'football' ? 'arena' : o.venue || 'arena', skips: new Set(), ids: conns.map(identity),
    conns, users: conns.map((c) => c.user), stats: Sim.newTally(conns.length), specs: new Set(), ended: false, endSent: false, rematch: new Set(), teamSize,
    info,
  };
  m.g = engine.createGame({
    duration: o.dur, mode: m.mode, players: m.info, intro: true, ...(o.track ? { rules: Maker.rules(o.track), world: World.create(Maker.spec(o.track).world) } : {}),
    // El fútbol añade su cuenta atrás de 3 s a la presentación.
    countdown: Sim.introSeconds(conns.length) + (sport === 'football' ? 3 : 0), introSeconds: Sim.introSeconds(conns.length),
  });
  matches.set(m.id, m);
  conns.forEach((c, i) => { c.match = m; c.slot = i; });
  conns.forEach(stopSpectating);
  for (const c of conns) c.send({ t: 'match_start', mid: m.id, you: c.slot, players: m.info, dur: m.dur, kind: m.kind, label: m.label, sport: m.sport, mode: m.mode, venue: m.venue, spectator: false });
  if (conns.length === 2) accounts.history(m.ids[0], m.ids[1]).then((h) => { if (h && !m.endSent) toMatch(m, { t: 'h2h', mid: m.id, a: h[0], b: h[1] }); }).catch((e) => console.error('Historial:', e.message));
  lobbyDirty = true;
  if (m.party) { broadcastParty(m.party); }
  return m;
}

function endMatch(m, winSlot, forfeit) {
  if (m.ended) return;
  m.ended = true;
  const sc = m.g.scores.slice();
  // Ranking semanal: solo partidos online terminados (sin abandonos) entre cuentas distintas.
  if (!forfeit) {
    const played = m.info.map((p, i) => ({ user: m.users[i], side: p.side, threes: m.stats.p[i].three, dunks: m.stats.p[i].dunk, blocks: m.stats.p[i].block }));
    accounts.recordMatch(played, winSlot).catch((e) => console.error('Ranking:', e.message));
  }
  const msg = { t: 'match_end', mid: m.id, winner: winSlot, sc, forfeit: !!forfeit, kind: m.kind, label: m.label, sport: m.sport, mode: m.mode, players: m.info, stats: m.stats.p };
  m.endSent = true;
  // El historial llega aparte, cuando el almacén responde.
  if (m.conns.length === 2) {
    const both = m.conns.concat([...m.specs]);
    accounts.addHistory(m.ids[0], m.ids[1], winSlot).then((h) => { if (h) for (const c of both) c.send({ t: 'h2h', mid: m.id, a: h[0], b: h[1], end: 1 }); }).catch((e) => console.error('Historial:', e.message));
  }
  for (const c of m.conns) if (c && c.alive && c.match === m) c.send(msg);
  for (const c of m.specs) { c.send(msg); c.spec = null; }
  m.specs.clear();
  if (m.kind !== 'quick') {
    for (const c of m.conns) if (c && c.match === m) { c.match = null; c.slot = -1; }
    matches.delete(m.id);
  }
  if (m.onEnd) { try { m.onEnd(winSlot, sc); } catch (e) { console.error(e); } }
  if (m.party) broadcastParty(m.party);
}

function leaveMatch(c) {
  const m = c.match;
  if (m) {
    const slot = c.slot;
    const side = m.g.players[slot].side;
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
  lobbyDirty = true;
  leaveQueue(c);
  leaveMatch(c);
  leaveParty(c);
}

// ------------------------------------------------------------- bucle 60Hz
const DT = Sim.DT;
let last = process.hrtime.bigint(), acc = 0, tick = 0;
setInterval(() => {
  const now = process.hrtime.bigint();
  acc += Number(now - last) / 1e9; last = now;
  if (acc > 0.25) acc = 0.25;
  while (acc >= DT) {
    acc -= DT; tick++;
    for (const m of matches.values()) {
      if (m.ended) continue;
      m.engine.step(m.g, DT);
      if (m.g.phase === 'over' && m.g.overT > (m.g.cine ? m.g.cine.d + 0.8 : 2.5)) endMatch(m, m.g.winner, false);
    }
    if (tick % 2 === 0) broadcastSnaps();
  }
}, 8);

function broadcastSnaps() {
  for (const m of matches.values()) {
    if (m.ended) continue;
    for (const e of m.g.ev) Sim.tally(m.stats, e, m.info);
    const s = m.engine.snapshot(m.g);
    s.t2 = 's';
    const str = JSON.stringify({ t: 'snap', mid: m.id, s });
    for (const c of m.conns) if (c && c.alive && c.match === m) c.send(str);
    for (const c of m.specs) c.send(str);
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
  const p = { code: genCode(), host: c.id, members: new Map(), settings: { dur: 60, fmt: 'elim', mode: 1, sport: 'basketball', crazy: 'random', venue: 'arena' }, t: null, chal: null, timers: [] };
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
  stopSpectating(c);
  p.members.delete(c.id);
  c.party = null;
  if (p.members.size === 0) {
    for (const t of p.timers) clearTimeout(t);
    for (const m of [...matches.values()]) if (m.party === p) { m.onEnd = null; m.ended = true; matches.delete(m.id); }
    parties.delete(p.code);
    return;
  }
  if (p.host === c.id) {
    p.host = p.members.keys().next().value;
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
      if (mt && !mt.ended) { o.live = 1; o.mid = mt.id; o.sc = mt.g.scores.slice(); }
      return o;
    };
    tr = {
      fmt: t.fmt, sport: t.sport, status: t.status, round: t.round, champion: t.champion, names: t.names,
      roundSports: t.roundSports.slice(), totalRounds: t.totalRounds,
      rounds: t.rounds.map((r) => r.map(slotOut)),
      table: t.table ? Object.values(t.table).sort(sortTable) : null,
      nextIn: t.nextAt ? Math.max(0, Math.ceil((t.nextAt - Date.now()) / 1000)) : 0,
    };
  }
  const live = [];
  for (const m of matches.values()) if (m.party === p && !m.ended) {
    live.push({ mid: m.id, a: matchTeamName(m, 0), b: matchTeamName(m, 1), sc: m.g.scores.slice(), label: m.label, sport: m.sport });
  }
  return {
    t: 'party', code: p.code, host: p.host, settings: p.settings,
    members: [...p.members.values()].map((x) => ({ id: x.id, name: x.name, char: x.char, team: x.team, animations: x.animations, customization: x.customization, busy: x.match || x.away ? 1 : 0, acc: x.user ? 1 : 0 })),
    tourney: tr, live,
  };
}

function sendParty(p, c) { const s = partyState(p); s.you = c.id; c.send(s); }
function broadcastParty(p) { for (const c of p.members.values()) sendParty(p, c); }

setInterval(() => {
  for (const p of parties.values()) {
    let any = false;
    for (const m of matches.values()) if (m.party === p && !m.ended) { any = true; break; }
    if (any || (p.t && p.t.nextAt)) broadcastParty(p);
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

function startTourney(p) {
  const members = shuffle([...p.members.values()]);
  const mode = p.settings.mode === 2 ? 2 : 1;
  const entries = [];
  const teams = {};
  const selectedSport = ['football', 'basketball', 'mixed', 'crazy', 'court'].includes(p.settings.sport) ? p.settings.sport : 'basketball';
  const t = { fmt: selectedSport === 'mixed' ? 'elim' : p.settings.fmt, mode, sport: selectedSport, teams, status: 'running', names: {}, rounds: [], round: -1, champion: null, dur: durOf(p.settings.dur), table: null, nextAt: 0, totalRounds: 0, roundSports: [] };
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
  if (t.fmt === 'elim') t.rounds.push(pairUp(entries));
  else {
    t.table = {};
    for (const id of entries) t.table[id] = { id, name: t.names[id], pj: 0, pg: 0, pp: 0, pf: 0, pc: 0, pts: 0 };
    t.rounds = roundRobin(entries).map((r) => r.map(([x, y]) => (x == null ? mkSlot(y, null) : mkSlot(x, y))));
  }
  t.totalRounds = t.fmt === 'elim' ? Math.ceil(Math.log2(Math.max(2, entries.length))) : t.rounds.length;
  p.settings.fmt = t.fmt;
  p.t = t;
  t.rules = { sport: selectedSport, crazy: p.settings.crazy, venue: p.settings.venue, track: p.settings.track };
  const sportLabel = t.sport === 'court' ? 'en la pista «' + p.settings.track.name + '»' : t.sport === 'crazy' ? 'de modos locos' : t.sport === 'mixed' ? 'mixto (rondas alternas y final de baloncesto)' : (t.sport === 'football' ? 'fútbol' : 'baloncesto');
  sys(p, '¡Empieza el torneo ' + (t.sport === 'crazy' || t.sport === 'mixed' || t.sport === 'court' ? '' : 'de ') + sportLabel + ' ' + (mode === 2 ? '2v2' : '1v1') + '! (' + (t.fmt === 'elim' ? 'eliminatoria' : 'liga') + ')');
  runRound(p, 0);
}

function stopTourney(p) {
  for (const tm of p.timers) clearTimeout(tm);
  p.timers = [];
  for (const m of [...matches.values()]) {
    if (m.party === p && !m.ended) { m.onEnd = null; endMatch(m, m.g.scores[0] >= m.g.scores[1] ? 0 : 1, true); }
  }
  if (p.t) p.t.status = 'cancelled';
  p.t.nextAt = 0;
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

function runRound(p, idx) {
  const t = p.t;
  if (!t || t.status !== 'running') return;
  t.round = idx; t.nextAt = 0;
  const slots = t.rounds[idx];
  // En los torneos locos, todos los partidos de una ronda comparten modo.
  const rules = rulesOf(t.sport === 'mixed' ? { sport: Football.tournamentRoundSport(idx, t.totalRounds), venue: t.rules.venue } : t.rules), roundSport = rules.sport;
  t.roundSports[idx] = roundSport;
  const sportLabel = rules.mode ? Sim.MODES[rules.mode].icon + ' ' + Sim.MODES[rules.mode].name : roundSport === 'football' ? '⚽ fútbol' : '🏀 baloncesto';
  sys(p, (t.fmt === 'elim' ? 'Ronda ' : 'Jornada ') + (idx + 1) + ' · ' + sportLabel + ' (' + slots.filter((s) => s.b != null).length + ' partidos)');
  for (const slot of slots) {
    if (slot.b == null) { slot.w = slot.a; continue; }
    const sideA = tournamentPlayers(p, t, slot.a), sideB = tournamentPlayers(p, t, slot.b);
    const teamSize = t.mode === 2 ? 2 : 1;
    const readyA = sideA.length === teamSize && sideA.every((player) => player.alive);
    const readyB = sideB.length === teamSize && sideB.every((player) => player.alive);
    if (!readyA || !readyB) {
      recordResult(p, t, slot, readyA ? 0 : readyB ? 1 : (Math.random() < 0.5 ? 0 : 1), [0, 0]);
      continue;
    }
    const m = startMatch([...sideA, ...sideB], null, {
      kind: 'tourney', party: p, dur: t.dur, sport: roundSport, mode: rules.mode, venue: rules.venue, track: rules.track,
      label: (t.fmt === 'elim' ? 'Ronda ' : 'Jornada ') + (idx + 1) + ' · ' + (rules.mode ? Sim.MODES[rules.mode].name : roundSport === 'football' ? 'Fútbol' : 'Baloncesto'),
      onEnd: (winSlot, sc) => { recordResult(p, t, slot, winSlot, sc); roundCheck(p, idx); },
    });
    slot.mid = m.id;
  }
  roundCheck(p, idx);
}

function tournamentPlayers(p, t, entry) {
  const ids = t.mode === 2 ? (t.teams[entry] || []) : [entry];
  return ids.map((id) => p.members.get(id)).filter(Boolean);
}

function roundCheck(p, idx) {
  const t = p.t;
  if (!t || t.status !== 'running' || t.round !== idx) return;
  const slots = t.rounds[idx];
  if (slots.some((s) => s.w == null)) { broadcastParty(p); return; }
  if (t.fmt === 'elim') {
    const winners = slots.map((s) => s.w);
    if (winners.length === 1) return finishTourney(p, winners[0]);
    t.rounds.push(pairUp(winners));
  } else if (idx + 1 >= t.rounds.length) {
    return finishTourney(p, Object.values(t.table).sort(sortTable)[0].id);
  }
  t.nextAt = Date.now() + 7000;
  broadcastParty(p);
  p.timers.push(setTimeout(() => runRound(p, idx + 1), 7000));
}

function finishTourney(p, champId) {
  const t = p.t;
  t.status = 'done'; t.champion = champId; t.nextAt = 0;
  sys(p, '🏆 ¡' + (t.names[champId] || 'Alguien') + ' gana el torneo!');
  broadcastParty(p);
}

// ---------------------------------------------------------------- inicio
if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => console.log('HoopStars V2 listening on port ' + PORT));
  // Render avisa antes de apagar: se guardan las visitas en curso.
  process.once('SIGTERM', () => { accounts.visits.flush().finally(() => process.exit(0)); });
}
module.exports = { server };
