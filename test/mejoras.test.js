'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const Sim = require('../public/sim.js');
const Football = require('../public/football.js');
const Career = require('../public/career.js');
const Goals = require('../public/goals.js');
const Pass = require('../public/pass.js');
const Replay = require('../public/replay.js');

function simulate(mode, each) {
  const E = Sim.MODES[mode] && Sim.MODES[mode].sport === 'football' ? Football : Sim;
  const g = E.createGame({ mode, countdown: 0.1, duration: 30, players: [{}, {}] }), ai = [E.newAI(3), E.newAI(2)];
  for (let n = 0; n < 60 * 300 && g.phase !== 'over'; n++) {
    ai.forEach((a, i) => E.aiStep(g, i, a, 1 / 60)); E.step(g, 1 / 60);
    const ev = g.ev; g.ev = []; each(g, ev, E);
  }
  return g;
}

test('todos los modos locos acaban y las estadísticas cuadran con el marcador', () => {
  for (const mode of ['', ...Object.keys(Sim.MODES)]) {
    const T = Sim.newTally(2);
    const g = simulate(mode, (_, ev) => { for (const e of ev) Sim.tally(T, e, [{}, {}]); });
    assert.equal(g.phase, 'over', mode);
    assert.ok(g.players.every((p) => Number.isFinite(p.x + p.y)), mode);
    const football = Sim.MODES[mode] && Sim.MODES[mode].sport === 'football';
    if (!football) assert.deepEqual(T.p.map((s) => s.pts), g.scores, mode || 'normal');
  }
  assert.equal(Sim.resolveMode('no-existe'), ''); assert.ok(Sim.MODES[Sim.resolveMode('random')]);
  assert.equal(Sim.resolveVenue('__proto__'), 'arena');
});

test('las repeticiones guardan las mejores jugadas y la última', () => {
  const rec = Replay.recorder();
  const g = simulate('', (game, ev) => Replay.record(rec, 1 / 60, ev, () => Sim.snapshot(game)));
  assert.ok(g.scores[0] + g.scores[1] > 0);
  const clips = Replay.finish(rec);
  assert.ok(clips.length >= 1 && clips.length <= 3);
  assert.ok(clips.every((c, i) => !i || c.at > clips[i - 1].at), 'van en orden');
  const pl = Replay.player(clips); let cuts = 0;
  for (let i = 0; i < 60 * 60; i++) { const f = Replay.play(pl, 1 / 60); assert.ok(Number.isFinite(f.s.b.x) && f.s.p.length === 2); if (f.cut) cuts++; }
  assert.ok(cuts >= clips.length, 'da la vuelta');
  assert.equal(Replay.player([]), null);
});

test('las misiones cambian cada día y no se repiten hasta acabar el grupo', () => {
  const day = (n) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);
  const start = (8 - Math.floor(Date.parse(day(0)) / 86400000) % 8) % 8;
  for (let tier = 0; tier < 3; tier++) assert.equal(new Set(Array.from({ length: 8 }, (_, i) => Pass.missionsFor(day(start + i))[tier].id)).size, 8);
  for (let i = 0; i < 400; i++) for (let k = 0; k < 3; k++) assert.notEqual(Pass.missionsFor(day(i))[k].id, Pass.missionsFor(day(i + 1))[k].id);
  const pass = Pass.normalize(), all = { win: true, sport: 'football', crazy: true, career: true, online: true, stats: Object.fromEntries(['baskets', 'threes', 'dunks', 'blocks', 'goals', 'points', 'steals'].map((k) => [k, 99])) };
  let bonus = 0; for (let i = 0; i < 8; i++) if (Pass.applyMatch(pass, all, day(0)).bonus) bonus++;
  assert.equal(bonus, 1, 'el premio por las tres se da una vez');
});

test('carrera: liga, ascenso, entrenamiento y progreso antiguo', () => {
  assert.equal(Goals.normalize({ career: 6 }).career.div, 1);
  const c = Career.normalize(null);
  assert.equal(Career.train(c, 'shoot'), false, 'sin puntos no se entrena');
  c.sponsor = 'zapas';
  let out; for (let d = 0; d < Career.DAYS; d++) out = Career.play(c, { win: true, sc: [20, 10], name: 'Ana', stats: { pts: 20 } });
  assert.ok(out.end.champion && out.end.up); assert.equal(out.sponsor, 110);
  const table = Career.table(c); assert.ok(table.every((r) => r.pj === 5)); assert.equal(table[0].id, 0);
  assert.equal(Career.play(c, { win: true, sc: [1, 0], stats: {} }), null);
  assert.ok(Career.train(c, 'shoot')); assert.ok(Career.skillStats(c, { shoot: 1 }).shoot > 1);
  assert.deepEqual(Career.normalize(JSON.parse(JSON.stringify(c))), c);
  Career.nextSeason(c); assert.equal(c.div, 1); assert.equal(Career.day(c), 0);
  for (let d = 0; d < Career.DAYS; d++) out = Career.play(c, { win: false, sc: [5, 20], name: 'Ana', stats: {} });
  assert.equal(out.end.up, false); Career.nextSeason(c); assert.equal(c.div, 1);
  for (const r of Career.RIVALS) { assert.ok(Sim.VENUES[r.venue], r.name); assert.equal(r.says.length, 3); }
});

// ------------------------------------------------------------- partido online
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
function client(port) {
  return new Promise((ok, no) => {
    const req = http.request({ port, host: '127.0.0.1', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGVzdA==', 'Sec-WebSocket-Version': '13' } });
    req.on('error', no);
    req.on('upgrade', (_, socket, head) => {
      const seen = [], waits = []; let buf = head;
      const read = () => {
        while (buf.length >= 2) {
          let len = buf[1] & 127, off = 2;
          if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
          if (buf.length < off + len) return;
          const op = buf[0] & 15, text = buf.subarray(off, off + len).toString(); buf = buf.subarray(off + len);
          if (op !== 1) continue;
          const m = JSON.parse(text); seen.push(m); for (const w of waits.slice()) if (w.f(m)) { waits.splice(waits.indexOf(w), 1); w.ok(m); }
        }
      };
      socket.on('data', (d) => { buf = Buffer.concat([buf, d]); read(); }); socket.on('error', () => {});
      ok({
        send(o) { const d = Buffer.from(JSON.stringify(o)), h = d.length < 126 ? Buffer.from([0x81, 0x80 | d.length]) : Buffer.from([0x81, 0xfe, d.length >> 8, d.length & 255]); socket.write(Buffer.concat([h, Buffer.alloc(4), d])); },
        wait: (f, ms = 15000) => new Promise((res, rej) => { const old = seen.find(f); if (old) return res(old); waits.push({ f, ok: res }); setTimeout(() => rej(new Error('no llegó: ' + f)), ms).unref(); }),
        close: () => socket.destroy(),
      });
      read();
    });
    req.end();
  });
}

test('online: empareja, salta la intro, manda emotes, estadísticas e historial', async (t) => {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, DUR_OVERRIDE: '1', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => child.stdout.once('data', ok));
  const [a, b, c] = await Promise.all([client(port), client(port), client(port)]);
  a.send({ t: 'hello', name: 'Ana', gid: 'a'.repeat(32) }); b.send({ t: 'hello', name: 'Beto', gid: 'b'.repeat(32) }); c.send({ t: 'hello', name: 'Ciro' });
  a.send({ t: 'queue', size: 2, sport: 'football', any: true });
  assert.equal((await c.wait((m) => m.t === 'lobby' && m.looking === 1)).name, 'Ana', 'los demás se enteran');
  b.send({ t: 'queue', size: 2, sport: 'basketball' });
  const start = await a.wait((m) => m.t === 'match_start');
  assert.equal(start.sport, 'basketball'); assert.ok(Sim.VENUES[start.venue]);
  assert.ok(!JSON.stringify(start).includes('a'.repeat(32)), 'el código secreto no se difunde');
  assert.deepEqual([(await a.wait((m) => m.t === 'h2h')).a, (await a.wait((m) => m.t === 'h2h')).b], [0, 0]);
  a.send({ t: 'skip' }); assert.equal((await b.wait((m) => m.t === 'skip')).n, 1);
  b.send({ t: 'skip' }); await a.wait((m) => m.t === 'snap' && m.s.ph === 'play', 3000);
  a.send({ t: 'emote', i: 1 }); a.send({ t: 'emote', i: 2 }); a.send({ t: 'emote', i: 99 });
  assert.equal((await b.wait((m) => m.t === 'emote')).i, 1);
  await assert.rejects(b.wait((m) => m.t === 'emote' && m.i !== 1, 400), 'los emotes tienen límite');
  a.send({ t: 'leave_match' });
  const end = await b.wait((m) => m.t === 'match_end'); assert.equal(end.stats.length, 2); assert.ok('three' in end.stats[0]);
  const h = await b.wait((m) => m.t === 'h2h' && m.end), beto = end.players.findIndex((p) => p.name === 'Beto');
  assert.deepEqual([h.a, h.b], beto === 0 ? [1, 0] : [0, 1]);
  for (const x of [a, b, c]) x.close();
});

test('party: los modos locos llegan a los dos jugadores', async (t) => {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => child.stdout.once('data', ok));
  const [a, b] = await Promise.all([client(port), client(port)]);
  a.send({ t: 'party_create' }); const p = await a.wait((m) => m.t === 'party');
  b.send({ t: 'party_join', code: p.code }); const pb = await b.wait((m) => m.t === 'party');
  a.send({ t: 'party_set', sport: 'crazy' }); a.send({ t: 'party_set', crazy: 'giant' }); a.send({ t: 'party_set', venue: 'beach' }); a.send({ t: 'party_set', crazy: 'trampa' });
  a.send({ t: 'party_challenge', to: pb.you }); const ch = await b.wait((m) => m.t === 'challenge'); assert.equal(ch.crazy, 'giant');
  b.send({ t: 'challenge_reply', from: ch.from, ok: true });
  for (const x of [a, b]) { const m = await x.wait((y) => y.t === 'match_start'); assert.equal(m.mode, 'giant'); assert.equal(m.venue, 'beach'); }
  assert.equal((await a.wait((m) => m.t === 'snap')).s.md, 'giant');
  a.close(); b.close();
});

test('party: se puede jugar en una pista creada', async (t) => {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => child.stdout.once('data', ok));
  const [a, b] = await Promise.all([client(port), client(port)]);
  a.send({ t: 'party_create' }); const p = await a.wait((m) => m.t === 'party');
  b.send({ t: 'party_join', code: p.code }); const pb = await b.wait((m) => m.t === 'party');
  a.send({ t: 'party_set', track: 'NOEXIS' }); await a.wait((m) => m.t === 'error');
  a.send({ t: 'party_set', track: 'CASA-3' }); await a.wait((m) => m.t === 'party' && m.settings.sport === 'court');
  a.send({ t: 'party_challenge', to: pb.you }); const ch = await b.wait((m) => m.t === 'challenge'); assert.equal(ch.track, 'Vendaval');
  b.send({ t: 'challenge_reply', from: ch.from, ok: true });
  const { s } = await b.wait((m) => m.t === 'snap'); assert.equal(s.rl.wind, 250); assert.equal(s.wd.it.length, 2);
  a.close(); b.close();
});
