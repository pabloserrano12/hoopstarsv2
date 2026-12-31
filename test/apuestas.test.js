'use strict';
// Apuestas entre eliminados, récords mundiales, denuncias, rangos de la liga y la final anunciada.
const test = require('node:test'), assert = require('node:assert/strict'), net = require('node:net'), os = require('node:os'), fs = require('node:fs'), path = require('node:path');
const { spawn } = require('node:child_process'), client = require('./ws.js'), { createBets } = require('../bets.js'), { createRecords } = require('../records.js'), { createReports } = require('../reports.js'), League = require('../public/league.js');
const memory = () => { const kv = new Map(), h = new Map(); return { async get(k) { return kv.has(k) ? JSON.parse(kv.get(k)) : null; }, async set(k, v) { kv.set(k, JSON.stringify(v)); return true; }, async hset(k, f, v) { if (!h.has(k)) h.set(k, new Map()); h.get(k).set(f, JSON.stringify(v)); }, async hread(k, f) { const m = h.get(k); return m && m.has(f) ? JSON.parse(m.get(f)) : null; }, async hvals(k) { return [...(h.get(k) || new Map()).values()].map((v) => JSON.parse(v)); } }; };

function table(matchOf) { // cuatro personas: 1 y 2 en la final; 3 y 4, eliminadas
  const log = [], members = new Map([1, 2, 3, 4].map((id) => [id, { id, name: 'J' + id, send: (m) => log.push([id, m]) }]));
  const slot = { a: 1, b: 2, w: null }, p = { members, t: { status: 'running', fmt: 'elim', mode: 1, names: { 1: 'J1', 2: 'J2', 3: 'J3', 4: 'J4' }, rounds: [[{ a: 1, b: 3, w: 1 }, { a: 2, b: 4, w: 2 }], [slot]] } };
  return { p, slot, log, bets: createBets({ changed() {}, matchOf: matchOf || (() => null) }), ends: () => log.filter(([, m]) => m.t === 'bet_end').map(([id, m]) => id + ':' + m.r) };
}

test('apuestan solo los eliminados, por quien sigue jugando y con topes', () => {
  const { p, bets } = table(), c = (id) => p.members.get(id);
  assert.match(bets.offer(p, c(1), 2, 100), /eliminados/); assert.match(bets.offer(p, c(3), 4, 100), /Ya no se puede/); assert.match(bets.offer(p, c(3), 1, 5), /entre 10 y 5000/); assert.match(bets.offer(p, c(3), 1, NaN), /entre/);
  assert.equal(bets.offer(p, c(3), 1, 300), ''); const b = bets.state(p); assert.deepEqual(b.can, [3, 4]); assert.deepEqual(b.on.map((x) => x.on), [1, 2]);
  assert.match(bets.take(p, c(3), b.l[0].id), /tuya/); assert.match(bets.take(p, c(2), b.l[0].id), /eliminados/); assert.equal(bets.take(p, c(4), b.l[0].id), ''); assert.match(bets.take(p, c(4), b.l[0].id), /ya no está/);
});

test('cada apuesta acaba una vez: gana uno, pierde el otro, y lo que nadie acepta se devuelve', () => {
  const { p, slot, bets, ends } = table(), c = (id) => p.members.get(id);
  bets.offer(p, c(3), 1, 300); bets.offer(p, c(4), 2, 50); bets.take(p, c(4), 1); slot.w = 2; bets.settle(p); bets.settle(p); bets.voidAll(p);
  assert.deepEqual(ends().sort(), ['3:lost', '4:void', '4:won']);
});

test('quien se va con una apuesta en marcha la pierde, y si se cancela el torneo se devuelve todo', () => {
  let g = table(); g.bets.offer(g.p, g.p.members.get(3), 1, 300); g.bets.take(g.p, g.p.members.get(4), 1); g.bets.leave(g.p, g.p.members.get(4)); assert.deepEqual(g.ends().sort(), ['3:won', '4:lost']);
  g = table(); g.bets.offer(g.p, g.p.members.get(3), 1, 300); g.bets.take(g.p, g.p.members.get(4), 1); g.bets.voidAll(g.p); assert.deepEqual(g.ends().sort(), ['3:void', '4:void']);
});

test('en la carrera de eliminación apuesta quien ya ha caído', () => {
  const m = { ended: false, conns: [1, 2, 3, 4].map((id) => ({ id })), g: { ko: [1, 1, 1], cars: [{}, {}, { gone: 1 }, { gone: 1 }] } }, { p, bets } = table(() => m);
  p.t.rounds = [[{ race: 1, ids: [1, 2, 3, 4], q: 1, w: null, mid: 9 }]]; const s = (bets.offer(p, p.members.get(3), 2, 20), bets.state(p)); assert.deepEqual(s.can, [3, 4]); assert.deepEqual(s.on.map((x) => x.on + x.k), ['1race', '2race']);
});

test('récords mundiales: contra personas, nunca contra la máquina ni en las pruebas', async () => {
  const r = createRecords({ store: memory() }), st = (dunk, three = 0, block = 0) => ({ dunk, three, block }), m = (info, stats) => ({ info, users: info.map((p) => p.u || ''), stats, sc: [20, 10], dur: 60 });
  assert.equal((await r.record(m([{ name: 'Ana', side: 0 }, { name: 'Bot', side: 1, bot: true }], [st(9), st(0)]))).length, 0);
  assert.equal((await r.record(m([{ name: 'claude', side: 0 }, { name: 'Ana', side: 1 }], [st(9), st(8)]))).length, 0);
  const [a] = await r.record(m([{ name: 'Ana', side: 0 }, { name: 'Beto', side: 1 }], [st(4), st(3)])); assert.deepEqual([a.k, a.n, a.who, a.vs, a.sc], ['dunks', 4, 'Ana', ['Beto'], [20, 10]]);
  assert.equal((await r.record(m([{ name: 'Beto', side: 0 }, { name: 'Ana', side: 1 }], [st(4), st(1)]))).length, 0, 'empatar no quita el récord'); assert.equal((await r.routes['GET records']()).records.dunks.who, 'Ana');
});

test('denuncias: llegan con su motivo y solo el dueño las marca', async () => {
  const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); }, r = createReports({ store: memory(), allow: () => true, need, isOwner: async (u) => u.username === 'jefe' }), ana = { id: 'u:ana', user: 'ana', name: 'Ana', ip: '1' };
  await assert.rejects(r.add(ana, null, { kind: 'trampas' }), /ya no está/); await assert.rejects(r.add(ana, { name: 'Malo' }, { kind: 'x' }), /motivo/); await assert.rejects(r.add(ana, { name: 'Malo' }, { kind: 'otro', text: '' }), /qué ha pasado/);
  await r.add(ana, { name: 'Malo', user: 'malo' }, { kind: 'insultos', text: 'Me ha\\ninsultado' }); const v = await r.report(); assert.deepEqual([v.open, v.list[0].n, v.list[0].k, v.list[0].bu], [1, 'Malo', 'insultos', 'ana']);
  await assert.rejects(r.routes['POST report-done']({ user: { username: 'ana' }, body: { id: v.list[0].id } }), /dueño/); await r.routes['POST report-done']({ user: { username: 'jefe' }, body: { id: v.list[0].id } }); assert.equal((await r.report()).open, 0);
});

test('la liga tiene rangos que suben y bajan', () => {
  assert.equal(League.RANKS.length, League.DIVISIONS.length * 3); for (let i = 1; i < League.RANKS.length; i++) assert.ok(League.RANKS[i].min > League.RANKS[i - 1].min);
  assert.equal(League.rankOf(800).name, 'Bronce III'); assert.equal(League.rankOf(1250).name, 'Oro III'); assert.equal(League.rankOf(1249).name, 'Plata I'); assert.equal(League.rankOf(9999).next, null);
  for (let r = 800; r < 2600; r += 7) assert.equal(League.rankOf(r).div, League.divisionOf(r));
});

test('en un torneo de verdad se anuncia la final y los eliminados apuestan', { timeout: 60000 }, async (t) => {
  const port = await new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: n } = s.address(); s.close(() => ok(n)); }); }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }); await new Promise((ok) => child.stdout.once('data', ok));
  const all = await Promise.all([0, 1, 2, 3].map(() => client(port))); all.forEach((c, i) => c.send({ t: 'hello', name: 'J' + i })); all[0].send({ t: 'party_create' }); const first = await all[0].wait((m) => m.t === 'party'); all[0].me = first.you;
  for (const c of all.slice(1)) { c.send({ t: 'party_join', code: first.code }); c.me = (await c.wait((m) => m.t === 'party')).you; } await all[0].wait((m) => m.t === 'party' && m.members.length === 4); all[0].send({ t: 'party_set', sport: 'basketball', fmt: 'elim' });
  // De paso, en el lobby: un baile a la vez y una denuncia.
  const sees = [0, 2, 3].map((i) => all[i].wait((m) => m.t === 'dance' && m.k === 'robot')); all[1].send({ t: 'dance', k: 'robot', with: all[0].me }); for (const m of await Promise.all(sees)) assert.deepEqual([m.id, m.with], [all[1].me, all[0].me]);
  const told = all[2].wait((m) => m.t === 'reported'); all[2].send({ t: 'report', id: all[3].me, kind: 'insultos', text: 'Me ha insultado en el chat', where: 'lobby' }); assert.ok(!(await told).error);
  const starts = all.map((c) => c.wait((m) => m.t === 'match_start')); all[0].send({ t: 'party_tourney' }); const got = await Promise.all(starts);
  const out = [], byMatch = new Map(); got.forEach((m, i) => { if (byMatch.has(m.mid)) out.push(all[i]); byMatch.set(m.mid, 1); }); const [x, y] = out, inn = all.filter((c) => !out.includes(c)), finals = out.map((c) => c.wait((m) => m.t === 'final', 20000)), last = inn.map((c) => c.wait((m) => m.t === 'match_start' && m.final, 20000)); for (const c of out) c.send({ t: 'leave_match' });
  const f = await Promise.all(finals); await Promise.all(last); assert.ok(f.every((m) => m.a && m.b && !m.mine));
  const open = x.wait((m) => m.t === 'bet_on'), seen = y.wait((m) => m.t === 'bet_new'); x.send({ t: 'bet_new', on: inn[0].me, amt: 300 }); const { id } = await open; assert.equal((await seen).amt, 300);
  const no = inn[1].wait((m) => m.t === 'bet_no'); inn[1].send({ t: 'bet_take', id }); await no; const taken = x.wait((m) => m.t === 'bet_taken'); y.send({ t: 'bet_take', id }); await taken;
  const ends = [x, y].map((c) => c.wait((m) => m.t === 'bet_end')); inn[1].send({ t: 'leave_match' }); assert.deepEqual((await Promise.all(ends)).map((m) => m.r), ['won', 'lost']); for (const c of all) c.close();
});
