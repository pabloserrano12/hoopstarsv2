'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const Sim = require('../public/sim.js');
const League = require('../public/league.js');

test('la copia aprende las costumbres de su dueño', () => {
  let style;
  for (let n = 0; n < 6; n++) {
    const t = League.tracker(0), mine = (p) => p === 0;
    for (let i = 0; i < 8; i++) { t.event({ e: 'shot', p: 0 }, Sim.HOOPS[0].cx - 400, 0, mine); if (i % 2) t.event({ e: 'score', scorer: 0 }, 0, 0, mine); }
    t.frame({ sl: true }, true, 10);
    style = League.learn(style, t);
  }
  assert.strictEqual(style.n, 6);
  assert.ok(style.dist > 380 && style.dunk < 0.02 && Math.abs(style.acc - 0.5) < 0.05, JSON.stringify(style));
  assert.ok(League.describe(style)[0][1].includes('lejos'));
  assert.deepStrictEqual(League.learn(style, League.tracker(0)), style, 'un partido sin tiros no enseña nada');
  assert.deepStrictEqual(League.normalizeStyle({ dist: 'x', acc: 99, n: -4 }).n, 0);
});

test('cuanto más alta la división, más fuerte la copia', () => {
  const style = { n: 9, dist: 280, spread: 90, dunk: 0.1, steal: 0.5, block: 0.5, fake: 0.2, dash: 0.4, acc: 0.5 };
  const diff = (rating) => {
    let d = 0;
    for (let i = 0; i < 50; i++) {
      const g = Sim.createGame({ duration: 60, countdown: 0.1, players: [{}, {}] }), c = League.aiOf(style, rating), ai = [Sim.newAI(3, c.style), Sim.newAI(2)];
      g.players[0].stats = Object.fromEntries(Object.entries(g.players[0].stats).map(([k, v]) => [k, typeof v === 'number' ? v * c.boost : v]));
      for (let n = 0; g.phase !== 'over' && n < 24000; n++) { for (const k of [0, 1]) Sim.aiStep(g, k, ai[k], Sim.DT); Sim.step(g, Sim.DT); g.ev = []; }
      d += g.scores[0] - g.scores[1];
    }
    return d / 50;
  };
  const hi = diff(1850), lo = diff(850);
  assert.ok(hi > lo + 5, lo + ' → ' + hi);
});

test('puntos y divisiones', () => {
  assert.ok(League.change(1000, 1300, true, 0) > League.change(1300, 1000, true, 0));
  assert.ok(League.change(1000, 1000, false, 0) < 0);
  assert.deepStrictEqual([999, 1100, 1699, 1700].map(League.divisionOf), [0, 1, 4, 5]);
  const r = League.pickRivals({ id: 'x', r: 1000 }, League.HOUSE);
  assert.strictEqual(new Set(r.map((x) => x.id)).size, 3);
});

test('servidor de la liga: retar, apuntar una sola vez y abandonar', async () => {
  Object.assign(process.env, { UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' });
  const { createAccounts } = require('../accounts.js');
  const accounts = createAccounts({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'hs-')), leagueMinMatch: 0 });
  const server = http.createServer((q, s) => { if (!accounts.handle(q, s, q.url)) { s.writeHead(404); s.end(); } });
  await new Promise((r) => server.listen(0, r));
  const call = async (p, body, device, token) => { const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/account/' + p, { method: 'POST', headers: Object.assign({ 'X-Device': device || '' }, token ? { Authorization: 'Bearer ' + token } : {}), body: JSON.stringify(body) }); return Object.assign(await r.json(), { http: r.status }); };
  const a = 'a'.repeat(32), b = 'b'.repeat(32), look = (name) => ({ look: { name }, style: { n: 3 } });
  try {
    assert.strictEqual((await call('league', look('X'), '')).http, 401);
    const A = await call('league', look('<Ana>'), a), B = await call('league', look('Beto'), b);
    assert.deepStrictEqual([A.me.name, A.me.r, B.people, B.rivals.length], ['Ana', 1000, 2, 3]);
    const s = await call('league-start', Object.assign({ to: A.me.id }, look('Beto')), b);
    assert.strictEqual(s.rival.name, 'Ana');
    assert.strictEqual((await call('league-end', Object.assign({ ticket: s.ticket, sc: [500, 0] }, look('Beto')), b)).http, 400);
    const end = await call('league-end', Object.assign({ ticket: s.ticket, sc: [20, 12] }, look('Beto')), b);
    assert.strictEqual(end.card, undefined, 'ganar a la copia de una persona no da su cromo');
    assert.ok(end.win && end.delta > 0);
    assert.strictEqual((await call('league-end', Object.assign({ ticket: s.ticket, sc: [20, 12] }, look('Beto')), b)).http, 409);
    const again = await call('league', look('Ana'), a);
    assert.ok(again.me.r < 1000 && again.log[0].n === 'Beto' && again.log[0].win === false);
    assert.deepStrictEqual(again.log[0].sc, [12, 20]);
    // Al crear cuenta se conserva lo jugado en este dispositivo.
    const reg = await call('register', { username: 'beto', password: 'secreto1' }), mine = await call('league', look('Beto'), b, reg.token);
    assert.strictEqual(mine.me.r, end.r); assert.strictEqual(mine.people, 2);
    // La copia de pruebas juega, pero no aparece en la tabla.
    const c = await call('league', look('claude'), 'c'.repeat(32)); assert.strictEqual(c.people, 2);
  } finally { server.closeAllConnections(); server.close(); }
});
