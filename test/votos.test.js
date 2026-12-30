'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const { spawn } = require('node:child_process'), client = require('./ws.js'), { createVotes, rank } = require('../vote.js'), Sim = require('../public/sim.js'), League = require('../public/league.js'), Shop = require('../public/shop.js');
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
async function group(t, n, env) {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-')), child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', SERIES_MS: '300', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }); await new Promise((ok) => child.stdout.once('data', ok));
  const all = await Promise.all(Array.from({ length: n }, () => client(port))); all.forEach((c, i) => c.send({ t: 'hello', name: 'J' + i, gid: String(i).repeat(20) })); all[0].send({ t: 'party_create' });
  const p = await all[0].wait((m) => m.t === 'party'); all[0].me = p.you; for (const c of all.slice(1)) { c.send({ t: 'party_join', code: p.code }); c.me = (await c.wait((m) => m.t === 'party')).you; }
  await all[0].wait((m) => m.t === 'party' && m.members.length === n); return all;
}
const step = (c, s) => c.wait((m) => m.t === 'party' && m.vote && m.vote.step === s);

test('los votos se cuentan bien y los empates van al azar entre los empatados', () => {
  assert.deepEqual(rank(['a', 'b', 'c'], [['b'], ['b', 'c']], () => 0).map((x) => [x.o, x.n]), [['b', 2], ['c', 1], ['a', 0]]);
  const won = new Set(); for (let i = 0; i < 200; i++) won.add(rank(['a', 'b', 'c'], [['b'], ['c']], Math.random)[0].o); assert.deepEqual([...won].sort(), ['b', 'c']);
});

test('votación completa: deporte, cuántos y cuáles, con tantos votos como deportes', () => {
  const p = { members: new Map([1, 2, 3].map((id) => [id, { id }])), vote: null }, V = createVotes({ free: () => true, changed() {}, ms: 60000 }); let got = null;
  const next = () => { p.vote.timer._onTimeout(); }; V.start(p, { who: [1, 2], max: 4, kind: 'duel', by: 1, done: (l) => { got = l; } });
  V.cast(p, { id: 3 }, 'sport', ['race']); assert.equal(p.vote.picks.size, 0, 'solo vota quien toca'); V.cast(p, { id: 1 }, 'sport', ['mix', 'race']); assert.deepEqual(p.vote.picks.get(1), ['mix'], 'un voto por persona');
  V.cast(p, { id: 2 }, 'sport', ['trampa']); assert.equal(p.vote.picks.size, 1); V.cast(p, { id: 2 }, 'sport', ['mix']); next();
  assert.deepEqual([p.vote.step, p.vote.opts], ['count', [2, 3, 4]]); V.cast(p, { id: 1 }, 'sport', ['race']); assert.equal(p.vote.picks.size, 0, 'un voto de la fase anterior no vale');
  V.cast(p, { id: 1 }, 'count', [3]); V.cast(p, { id: 2 }, 'count', [3]); next(); assert.deepEqual([p.vote.step, p.vote.n], ['which', 3]);
  V.cast(p, { id: 1 }, 'which', ['race', 'race', 'volley', 'football', 'basketball']); assert.deepEqual(p.vote.picks.get(1), ['race', 'volley', 'football'], 'tres votos distintos');
  V.cast(p, { id: 2 }, 'which', ['race', 'volley', 'football']); next(); assert.equal(p.vote.step, 'done'); next(); assert.deepEqual(got.slice().sort(), ['football', 'race', 'volley']); assert.equal(p.vote, null);
});

test('servidor: se vota al pulsar JUGAR, lo demás es del anfitrión y sale lo votado', async (t) => {
  const [a, b, c] = await group(t, 3); b.send({ t: 'party_go', kind: 'duel' }); a.send({ t: 'party_go', kind: 'duel' });
  const v = await step(c, 'sport'); assert.equal(v.vote.who.length, 3); assert.deepEqual(v.vote.opts, ['basketball', 'football', 'volley', 'turbo', 'race', 'mix']);
  a.send({ t: 'party_set', dur: 30 }); assert.match((await a.wait((m) => m.t === 'error')).msg, /votación/);
  a.send({ t: 'vote', step: 'sport', v: ['basketball'] }); for (const x of [b, c]) x.send({ t: 'vote', step: 'sport', v: ['volley'] });
  assert.deepEqual((await step(b, 'done')).vote.out, ['volley']); assert.equal((await Promise.any([a, b, c].map((x) => x.wait((m) => m.t === 'match_start')))).sport, 'volley');
});

test('servidor: el mixto juega un partido de cada deporte y el anfitrión puede cancelar la votación', async (t) => {
  const [a, b] = await group(t, 2); a.send({ t: 'party_go', kind: 'duel' }); await step(b, 'sport'); b.send({ t: 'vote_stop' }); a.send({ t: 'vote_stop' }); await b.wait((m) => m.t === 'party' && m.settings && m.members.length === 2 && !m.vote);
  a.send({ t: 'party_challenge', to: b.me }); assert.equal((await b.wait((m) => m.t === 'challenge')).vote, 1); b.send({ t: 'challenge_reply', from: a.me, ok: true });
  await a.wait((m) => m.t === 'party' && m.vote && m.vote.kind === 'challenge'); for (const x of [a, b]) x.send({ t: 'vote', step: 'sport', v: ['mix'] }); await step(a, 'count'); for (const x of [a, b]) x.send({ t: 'vote', step: 'count', v: [2] });
  await step(a, 'which'); for (const x of [a, b]) x.send({ t: 'vote', step: 'which', v: ['football', 'basketball'] });
  const m1 = await a.wait((m) => m.t === 'match_start'); assert.match(m1.label, /^Mixto 1 de 2/); b.send({ t: 'leave_match' }); await a.wait((m) => m.t === 'chat' && /El mixto se para/.test(m.text));
});

test('servidor: si nadie vota, al acabar el tiempo sale un deporte al azar', async (t) => {
  const [a, b] = await group(t, 2, { VOTE_MS: '400' }); a.send({ t: 'party_go', kind: 'duel' }); const d = (await step(b, 'done')).vote; assert.equal(d.none, 1); assert.equal(d.out.length, 1); assert.notEqual(d.out[0], 'mix'); assert.equal((await b.wait((m) => m.t === 'match_start')).sport, d.out[0]);
});

test('la copia mete el mismo porcentaje que su dueño', () => {
  for (const [acc, dist, dunk] of [[0.25, 380, 0], [0.5, 140, 0.8], [0.75, 250, 0.2]]) {
    let made = 0, tries = 0; const style = { n: 20, t: 200, m: 200 * acc, dist, spread: 60, dunk, steal: 0.4, block: 0.5, fake: 0.2, dash: 0.4 }; assert.equal(League.percent(style), acc * 100);
    for (let k = 0; k < 260; k++) {
      const g = Sim.createGame({ duration: 60, countdown: 0.1, players: [{}, {}] }), ai = [Sim.newAI(3, League.aiOf(style, 1200, true).style), Sim.newAI(3)], w = League.tracker(0);
      for (let n = 0; g.phase !== 'over' && n < 24000; n++) { for (const i of [0, 1]) Sim.aiStep(g, i, ai[i], Sim.DT); Sim.step(g, Sim.DT); for (const e of g.ev) w.event(e, g.players[0].x, 0, (p) => p === 0); g.ev = []; } made += w.made; tries += w.tries;
    }
    assert.ok(Math.abs(made / tries - acc) < 0.06, acc + ' → ' + made / tries);
  }
  let s; for (let i = 0; i < 4; i++) { const w = League.tracker(0); for (let k = 0; k < 10; k++) { w.event({ e: 'shot', p: 0 }, 500, 0, (p) => p === 0); if (k < 3 + i) w.event({ e: 'score', scorer: 0 }, 0, 0, (p) => p === 0); } s = League.learn(s, w); } assert.equal(League.percent(s), 45, 'de verdad: 18 de 40');
});

test('lista de deseos: como mucho 12, sin repetir, y se quita al conseguirlo', () => {
  const shop = { wish: 'hat:cap' in Shop.BY_KEY ? 'hat:cap' : '' }, keys = Object.keys(Shop.BY_KEY).filter((k) => Shop.wishable(Shop.BY_KEY[k])).slice(0, 14); shop.wish = keys[0]; assert.deepEqual(Shop.wishes(shop), [keys[0]], 'el ahorro de antes pasa a la lista');
  for (const k of keys.slice(1, 12)) assert.equal(Shop.toggleWish(shop, k), true); assert.equal(Shop.toggleWish(shop, keys[12]), null); assert.equal(Shop.wishes(shop).length, 12); Shop.dropWish(shop, keys[0]); assert.equal(shop.wish, keys[1]); assert.equal(Shop.toggleWish(shop, 'constructor'), null); assert.deepEqual(Shop.wishes({ wishes: ['x', 5, null] }), []);
});
