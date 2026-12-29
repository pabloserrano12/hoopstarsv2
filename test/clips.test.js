'use strict';
// Clips: lo grabado vuelve igual, el recorte no manda de más, y el buzón solo acepta clips de amigos.
const test = require('node:test'), assert = require('node:assert/strict'), Clips = require('../public/clips.js'), Replay = require('../public/replay.js'), Sim = require('../public/sim.js'), Foot = require('../public/football.js'), Volley = require('../public/volley.js'), Goals = require('../public/goals.js');
const { createClips, MAX_DATA } = require('../clips.js');
function film(sport, seconds) {
  const E = { basketball: Sim, football: Foot, volley: Volley }[sport], g = E.createGame({ duration: 60, countdown: 0.1, players: [{ char: 0 }, { char: 1 }], noCine: true }), ai = [E.newAI(2), E.newAI(2)], r = Clips.recorder(), copy = [];
  for (let t = 0; t < seconds; t += E.DT || 1 / 60) { ai.forEach((a, i) => E.aiStep(g, i, a, E.DT || 1 / 60)); E.step(g, E.DT || 1 / 60); const ev = g.ev; g.ev = []; Clips.tap(r, E.DT || 1 / 60, ev, () => { const s = E.snapshot(g); copy.push(JSON.stringify(s)); return s; }); }
  return { r, copy, film: { sport, venue: 'arena', you: 0, info: [{ name: 'Ana', char: 0 }, { name: 'Leo', char: 1 }] } };
}
for (const sport of ['basketball', 'football', 'volley']) test('un clip de ' + sport + ' se guarda y vuelve igual, y pesa poco', async () => {
  const { r, copy, film: f } = film(sport, 16), n = r.frames.length; assert.ok(n > 290 && n < 305, 'diez segundos: ' + n);
  const bytes = await Clips.pack(f, r.frames), c = await Clips.unpack(Clips.b64.from(Clips.b64.to(bytes))); assert.ok(bytes.length < 90000, sport + ' ' + bytes.length); assert.equal(c.frames.length, n); assert.ok(Math.abs(c.dur - 10) < 0.1);
  const want = copy.slice(-n); c.frames.forEach((q, i) => { const w = JSON.parse(want[i]); delete w.ev; assert.deepEqual(q.s, w); }); assert.deepEqual(c.film.info, f.info);
  const cut = Clips.slice(c.frames, 2, 5), d = await Clips.unpack(await Clips.pack(f, cut)); assert.ok(Math.abs(d.dur - 3) < 0.1); assert.equal(d.frames.length, cut.length);
  const w = Clips.where(c.frames, 4.02), b = Replay.blend(c.frames[w.i].s, c.frames[w.i + 1].s, w.u); assert.ok(w.u >= 0 && w.u <= 1 && Number.isFinite(b.b.x)); assert.equal(Clips.where(c.frames, 99).u, 1); assert.equal(Clips.where(c.frames, -1).i, 0);
});
test('un clip preparado con mala idea no se abre ni toca nada', async () => {
  const enc = (o) => new TextEncoder().encode(JSON.stringify(o)), ok = { v: 1, sport: 'basketball', info: [{}], f: [[0, { p: [[{ x: 1, y: 1 }]], b: [{ x: 1, y: 1 }] }], [33, 0]] }; await Clips.unpack(enc(ok));
  const evil = JSON.parse(JSON.stringify(ok)); evil.f[1] = JSON.parse('[33,{"__proto__":{"polluted":[1]},"constructor":{"prototype":{"polluted":[1]}}}]'); await Clips.unpack(enc(evil)); assert.equal({}.polluted, undefined);
  for (const bad of [{}, null, { ...ok, sport: 'ajedrez' }, { ...ok, f: [[0, 0]] }, { ...ok, f: [[5, 0], [5, 0]] }, { ...ok, info: [{}, {}] }, { ...ok, sport: 'race' }]) await assert.rejects(Clips.unpack(enc(bad)));
  const bomb = new Uint8Array(await new Response(new Blob([new Uint8Array(12e6)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); await assert.rejects(Clips.unpack(bomb), /grande/);
});
test('los ajustes de un clip siempre caben en él', () => {
  assert.deepEqual(Clips.tidy({ name: ' <b>Mi  mate</b> ', in: -4, out: 99, key: 50, speed: 'x', cam: 'x' }, 10), { name: 'bMi mate/b', in: 0, out: 10, key: 10, speed: 'n', cam: 'wide' });
  const t = Clips.tidy({ in: 9.9, out: 2 }, 10); assert.ok(t.out - t.in >= Clips.MIN_CUT && t.out <= 10); assert.equal(Clips.pace({ speed: 'm', key: 5 }, 5) < 0.5, true); assert.equal(Clips.pace({ speed: 'm', key: 5 }, 1), 1);
  assert.equal(Clips.moment([{ t: 3, ev: [{ e: 'score', dunk: true, p: 0 }] }]).name, 'Mate'); assert.equal(Clips.moment([{ t: 1, ev: [] }]).t, null);
});
test('mandar clips: solo a amigos, con límite, y se pueden borrar', async () => {
  const h = {}, kv = {}, sent = [], store = { hset: async (k, f, v) => { (h[k] = h[k] || {})[f] = v; }, hread: async (k, f) => (h[k] || {})[f] || null, hvals: async (k) => Object.values(h[k] || {}), hdel: async (k, f) => { delete (h[k] || {})[f]; }, set: async (k, v) => { kv[k] = v; }, get: async (k) => kv[k] || null, del: async (k) => { delete kv[k]; } };
  const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); }, r = createClips({ store, need, allow: () => true, friends: async (u) => (u === 'ana' ? ['leo'] : []), notify: (to, m) => sent.push([to, m]) }).routes, ana = { username: 'ana' }, leo = { username: 'leo' }, data = 'QUJD'.repeat(30), clip = { to: 'Leo', name: 'Mate <b>', by: 'Ana', sport: 'basketball', dur: 4, key: 2, data };
  await assert.rejects(r['POST clip-send']({ body: clip }), /cuenta/); await assert.rejects(r['POST clip-send']({ user: leo, body: { ...clip, to: 'ana' } }), /amigos/); await assert.rejects(r['POST clip-send']({ user: ana, body: { ...clip, data: '<script>' + data } }), /estropeado/); await assert.rejects(r['POST clip-send']({ user: ana, body: { ...clip, data: 'A'.repeat(MAX_DATA + 4) } }), /pesa/);
  await r['POST clip-send']({ user: ana, body: clip }); assert.equal(sent[0][0], 'leo'); assert.equal(sent[0][1].t, 'clip_new'); const [c] = (await r['POST clip-box']({ user: leo })).list; assert.equal(c.name, 'Mate b'); assert.ok(!('data' in c));
  assert.equal((await r['POST clip-get']({ user: leo, body: { id: c.id } })).data, data); await assert.rejects(r['POST clip-get']({ user: ana, body: { id: c.id } }), /no existe/); await assert.rejects(r['POST clip-get']({ user: leo, body: { id: '__proto__' } }), /no existe/);
  await r['POST clip-drop']({ user: leo, body: { id: c.id } }); assert.deepEqual([Object.keys(h['clips:leo']).length, Object.keys(kv).length], [0, 0]);
  for (let i = 0; i < 25; i++) await r['POST clip-send']({ user: ana, body: clip }); assert.equal((await r['POST clip-box']({ user: leo })).list.length, 20); assert.equal(Object.keys(kv).length, 20, 'lo que no cabe se borra del todo');
});
test('la portada lleva a Clips y ya no hay Retos', () => {
  const fs = require('node:fs'), path = require('node:path'), html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'); assert.ok(html.includes('data-menu-page="clips"') && html.includes('id="clipsBody"') && html.includes('id="rankBody"') && !html.includes('"goals"')); assert.equal(Goals.ACHIEVEMENTS, undefined);
  assert.equal(html.match(/data-act="clip-save"/g).length, 2, 'botón en los partidos y en las carreras');
});
