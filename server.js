/* HoopStars V2 - static HTTP and WebSocket server */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Sim = require('./public/sim.js');

const PORT = process.env.PORT || 3000;
const DUR_OVERRIDE = +process.env.DUR_OVERRIDE || 0; // solo para pruebas
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.json': 'application/json',
};

// ------------------------------------------------------------------ HTTP
const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return; }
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
    this.name = 'Jugador'; this.char = 0; this.team = 0;
    this.party = null; this.match = null; this.slot = -1; this.spec = null; this.queued = false;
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
  c.send({ t: 'welcome', id: c.id, online: conns.size });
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
}

// ----------------------------------------------------------------- manejo
const queue = [];
const parties = new Map();
const matches = new Map();
let nextMatch = 1;

function handle(c, m) {
  switch (m.t) {
    case 'hello': profile(c, m); if (c.party) broadcastParty(c.party); break;
    case 'profile': profile(c, m); if (c.party) broadcastParty(c.party); break;
    case 'ping': break;
    case 'in': {
      const mt = c.match;
      if (mt && !mt.ended && c.slot >= 0) {
        Sim.setInput(mt.g.players[c.slot].inp, { l: m.l, r: m.r, u: m.u, d: m.d, x: m.x, z: m.z, dash: m.dash | 0 });
      }
      break;
    }
    case 'queue': {
      if (c.match || c.party || c.spec) return c.send({ t: 'error', msg: 'Sal primero de la partida o party actual.' });
      if (!queue.includes(c)) queue.push(c);
      c.queued = true;
      c.send({ t: 'queue', state: 'waiting' });
      tryPair();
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
      if (!p) return c.send({ t: 'error', msg: 'No existe ninguna party con ese código.', code: 'nojoin' });
      if (p.members.size >= 8) return c.send({ t: 'error', msg: 'La party está llena (máximo 8).', code: 'nojoin' });
      if (p.t && p.t.status === 'running') return c.send({ t: 'error', msg: 'Hay un torneo en curso en esa party.', code: 'nojoin' });
      leaveQueue(c); leaveParty(c);
      p.members.set(c.id, c); c.party = p;
      sys(p, c.name + ' se ha unido.');
      broadcastParty(p);
      break;
    }
    case 'party_leave': leaveParty(c); c.send({ t: 'party_left' }); break;
    case 'party_set': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (DURS.includes(m.dur | 0)) p.settings.dur = m.dur | 0;
      if (m.fmt === 'elim' || m.fmt === 'liga') p.settings.fmt = m.fmt;
      broadcastParty(p);
      break;
    }
    case 'party_challenge': {
      const p = c.party;
      if (!p || (p.t && p.t.status === 'running') || c.match) return;
      const to = p.members.get(m.to | 0);
      if (!to || to === c || to.match || to.spec) return c.send({ t: 'error', msg: 'Ese jugador no está disponible.' });
      p.chal = { from: c.id, to: to.id, exp: Date.now() + 20000 };
      to.send({ t: 'challenge', from: c.id, name: c.name, dur: durOf(p.settings.dur) });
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
      startMatch(from, c, { kind: 'friendly', label: 'Partido amistoso', dur: durOf(p.settings.dur), party: p });
      break;
    }
    case 'party_tourney': {
      const p = c.party;
      if (!p || p.host !== c.id || (p.t && p.t.status === 'running')) return;
      if (p.members.size < 2) return c.send({ t: 'error', msg: 'Hacen falta al menos 2 jugadores.' });
      for (const mem of p.members.values()) if (mem.match || mem.spec) return c.send({ t: 'error', msg: 'Alguien está en una partida. Espera a que termine.' });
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
      for (const mem of p.members.values()) mem.send({ t: 'chat', name: c.name, text });
      break;
    }
    case 'spectate': {
      const p = c.party;
      const mt = matches.get(m.mid | 0);
      if (!p || !mt || mt.party !== p || mt.ended || c.match) return;
      stopSpectating(c);
      mt.specs.add(c); c.spec = mt;
      c.send({ t: 'match_start', mid: mt.id, you: -1, players: mt.info, dur: mt.dur, kind: mt.kind, label: mt.label, spectator: true });
      break;
    }
    case 'unspectate': stopSpectating(c); if (c.party) sendParty(c.party, c); break;
    case 'rematch': {
      const mt = c.match;
      if (!mt || !mt.ended || mt.kind !== 'quick') return;
      mt.rematch.add(c.id);
      const other = mt.conns[1 - c.slot];
      if (!other || other.match !== mt || !other.alive) return c.send({ t: 'opp_left' });
      if (mt.rematch.size >= 2) {
        const a = mt.conns[0], b = mt.conns[1];
        a.match = null; b.match = null; a.slot = b.slot = -1;
        matches.delete(mt.id);
        startMatch(b, a, { kind: 'quick', label: 'Partida rápida', dur: durOf(60) });
      } else other.send({ t: 'rematch_req' });
      break;
    }
    case 'leave_match': leaveMatch(c); break;
    default: break;
  }
}

// ----------------------------------------------------------------- cola
function leaveQueue(c) {
  const i = queue.indexOf(c);
  if (i >= 0) queue.splice(i, 1);
  c.queued = false;
}

function tryPair() {
  while (queue.length >= 2) {
    let a = queue.shift(), b = queue.shift();
    a.queued = b.queued = false;
    if (Math.random() < 0.5) [a, b] = [b, a];
    startMatch(a, b, { kind: 'quick', label: 'Partida rápida', dur: durOf(60) });
  }
}

// -------------------------------------------------------------- partidos
function startMatch(a, b, o) {
  const m = {
    id: nextMatch++, kind: o.kind, label: o.label, dur: o.dur, party: o.party || null, onEnd: o.onEnd || null,
    conns: [a, b], specs: new Set(), ended: false, endSent: false, rematch: new Set(),
    info: [a, b].map((c) => ({ name: c.name, char: c.char, team: c.team })),
  };
  if (m.info[1].team === m.info[0].team) m.info[1].team = (m.info[0].team + 1) % Sim.TEAMS.length;
  m.g = Sim.createGame({ duration: o.dur, countdown: 3, players: m.info });
  matches.set(m.id, m);
  a.match = m; a.slot = 0; b.match = m; b.slot = 1;
  stopSpectating(a); stopSpectating(b);
  for (const c of [a, b]) c.send({ t: 'match_start', mid: m.id, you: c.slot, players: m.info, dur: m.dur, kind: m.kind, label: m.label, spectator: false });
  if (m.party) { broadcastParty(m.party); }
  return m;
}

function endMatch(m, winSlot, forfeit) {
  if (m.ended) return;
  m.ended = true;
  const sc = [m.g.players[0].score, m.g.players[1].score];
  const msg = { t: 'match_end', mid: m.id, winner: winSlot, sc, forfeit: !!forfeit, kind: m.kind, label: m.label, players: m.info };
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
    if (!m.ended) endMatch(m, 1 - slot, true);
    if (m.kind === 'quick') {
      c.match = null; c.slot = -1;
      const other = m.conns[1 - slot];
      if (other && other.alive && other.match === m) other.send({ t: 'opp_left' });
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
      Sim.step(m.g, DT);
      if (m.g.phase === 'over' && m.g.overT > 2.5) endMatch(m, m.g.winner, false);
    }
    if (tick % 2 === 0) broadcastSnaps();
  }
}, 8);

function broadcastSnaps() {
  for (const m of matches.values()) {
    if (m.ended) continue;
    const s = Sim.snapshot(m.g);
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
  const p = { code: genCode(), host: c.id, members: new Map(), settings: { dur: 60, fmt: 'elim' }, t: null, chal: null, timers: [] };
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
      if (mt && !mt.ended) { o.live = 1; o.mid = mt.id; o.sc = [mt.g.players[0].score, mt.g.players[1].score]; }
      return o;
    };
    tr = {
      fmt: t.fmt, status: t.status, round: t.round, champion: t.champion, names: t.names,
      rounds: t.rounds.map((r) => r.map(slotOut)),
      table: t.table ? Object.values(t.table).sort(sortTable) : null,
      nextIn: t.nextAt ? Math.max(0, Math.ceil((t.nextAt - Date.now()) / 1000)) : 0,
    };
  }
  const live = [];
  for (const m of matches.values()) if (m.party === p && !m.ended) {
    live.push({ mid: m.id, a: m.info[0].name, b: m.info[1].name, sc: [m.g.players[0].score, m.g.players[1].score], label: m.label });
  }
  return {
    t: 'party', code: p.code, host: p.host, settings: p.settings,
    members: [...p.members.values()].map((x) => ({ id: x.id, name: x.name, char: x.char, team: x.team, busy: x.match ? 1 : 0 })),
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
  const ids = shuffle([...p.members.keys()]);
  const t = { fmt: p.settings.fmt, status: 'running', names: {}, rounds: [], round: -1, champion: null, dur: durOf(p.settings.dur), table: null, nextAt: 0 };
  for (const id of ids) t.names[id] = p.members.get(id).name;
  if (t.fmt === 'elim') t.rounds.push(pairUp(ids));
  else {
    t.table = {};
    for (const id of ids) t.table[id] = { id, name: t.names[id], pj: 0, pg: 0, pp: 0, pf: 0, pc: 0, pts: 0 };
    t.rounds = roundRobin(ids).map((r) => r.map(([x, y]) => (x == null ? mkSlot(y, null) : mkSlot(x, y))));
  }
  p.t = t;
  sys(p, '¡Empieza el torneo! (' + (t.fmt === 'elim' ? 'eliminatoria' : 'liga') + ')');
  runRound(p, 0);
}

function stopTourney(p) {
  for (const tm of p.timers) clearTimeout(tm);
  p.timers = [];
  for (const m of [...matches.values()]) {
    if (m.party === p && !m.ended) { m.onEnd = null; endMatch(m, m.g.players[0].score >= m.g.players[1].score ? 0 : 1, true); }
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
  sys(p, (t.fmt === 'elim' ? 'Ronda ' : 'Jornada ') + (idx + 1) + ' (' + slots.filter((s) => s.b != null).length + ' partidos)');
  for (const slot of slots) {
    if (slot.b == null) { slot.w = slot.a; continue; }
    const ca = p.members.get(slot.a), cb = p.members.get(slot.b);
    if (!ca || !cb || !ca.alive || !cb.alive) {
      recordResult(p, t, slot, ca && ca.alive ? 0 : 1, [0, 0]);
      continue;
    }
    const m = startMatch(ca, cb, {
      kind: 'tourney', party: p, dur: t.dur,
      label: (t.fmt === 'elim' ? 'Ronda ' : 'Jornada ') + (idx + 1),
      onEnd: (winSlot, sc) => { recordResult(p, t, slot, winSlot, sc); roundCheck(p, idx); },
    });
    slot.mid = m.id;
  }
  roundCheck(p, idx);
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
}
module.exports = { server };
