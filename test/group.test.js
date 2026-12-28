'use strict';
// La sala de la portada: hasta 32 personas, el anfitrión empieza los partidos y los amigos se aceptan entre los dos.
const test = require('node:test'), assert = require('node:assert/strict'), net = require('node:net'), os = require('node:os'), fs = require('node:fs'), path = require('node:path');
const { spawn } = require('node:child_process'), client = require('./ws.js');
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
async function server(t) {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => child.stdout.once('data', ok)); return port;
}
async function group(port, n) {
  const all = await Promise.all(Array.from({ length: n }, () => client(port)));
  all.forEach((c, i) => c.send({ t: 'hello', name: 'J' + i })); all[0].send({ t: 'party_create' });
  const { code } = await all[0].wait((m) => m.t === 'party');
  for (const c of all.slice(1)) { c.send({ t: 'party_join', code }); c.me = (await c.wait((m) => m.t === 'party')).you; }
  await all[0].wait((m) => m.t === 'party' && m.members.length === n); return { all, code, host: all[0] };
}

test('en la sala caben 32 personas y la 33 se queda fuera', async (t) => {
  const port = await server(t), { all, code } = await group(port, 32), last = await client(port);
  last.send({ t: 'party_join', code }); assert.match((await last.wait((m) => m.t === 'error')).msg, /lleno/);
  for (const c of [...all, last]) c.close();
});

test('solo el anfitrión empieza; no entra quien está ocupado y puede sacar a alguien', async (t) => {
  const { all: [a, b, c] } = await group(await server(t), 3);
  b.send({ t: 'party_go', kind: 'duel' }); await assert.rejects(b.wait((m) => m.t === 'match_start', 300));
  b.send({ t: 'away', on: true }); await a.wait((m) => m.t === 'party' && m.members.some((x) => x.id === b.me && x.busy));
  a.send({ t: 'party_go', kind: 'doubles' }); assert.match((await a.wait((m) => m.t === 'error')).msg, /4 jugadores/);
  a.send({ t: 'party_go', kind: 'duel' });
  for (const x of [a, c]) assert.equal((await x.wait((m) => m.t === 'match_start')).players.length, 2);
  await assert.rejects(b.wait((m) => m.t === 'match_start', 300), 'el que está ocupado no juega');
  a.send({ t: 'party_kick', id: b.me }); await b.wait((m) => m.t === 'party_left');
  for (const x of [a, b, c]) x.close();
});

test('quien está solo en su grupo puede buscar rival, y al llegar un amigo deja de buscar', async (t) => {
  const port = await server(t), { host: a, code } = await group(port, 1), b = await client(port);
  a.send({ t: 'queue', size: 2, sport: 'basketball' }); await a.wait((m) => m.t === 'queue' && m.state === 'waiting');
  b.send({ t: 'party_join', code }); await a.wait((m) => m.t === 'queue' && m.state === 'idle');
  a.close(); b.close();
});

test('amigos: hacen falta los dos, se guardan y se pueden invitar', async (t) => {
  const port = await server(t), [a, b, c] = await Promise.all([client(port), client(port), client(port)]);
  const enter = async (x, username) => {
    const r = await fetch('http://127.0.0.1:' + port + '/api/account/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'clave-de-prueba-1' }) }).then((q) => q.json());
    assert.ok(r.token, JSON.stringify(r)); x.send({ t: 'hello', name: username }); x.send({ t: 'auth', token: r.token }); await x.wait((m) => m.t === 'friends');
  };
  await enter(a, 'ana'); await enter(b, 'beto'); await enter(c, 'ciro');
  b.send({ t: 'friend_yes', user: 'ana' }); a.send({ t: 'friends' }); // nadie se añade sin que se lo pidan
  await assert.rejects(a.wait((m) => m.t === 'friends' && m.list.length, 300));
  a.send({ t: 'friend_ask', user: 'Beto' }); assert.equal((await b.wait((m) => m.t === 'friend_ask')).user, 'ana');
  b.send({ t: 'friend_yes', user: 'ana' });
  const list = (await a.wait((m) => m.t === 'friends' && m.list.length)).list; assert.deepEqual([list[0].user, list[0].on], ['beto', 1]);
  c.send({ t: 'friend_invite', user: 'ana' }); await assert.rejects(a.wait((m) => m.t === 'invite', 300), 'solo invitan los amigos');
  await new Promise((r) => setTimeout(r, 1600)); a.send({ t: 'friend_invite', user: 'beto' });
  const inv = await b.wait((m) => m.t === 'invite'); b.send({ t: 'party_join', code: inv.code }); await a.wait((m) => m.t === 'party' && m.members.length === 2);
  let gone = false; const empty = b.wait((m) => gone && m.t === 'friends' && !m.list.length); gone = true; // solo cuenta la lista que llega después
  a.send({ t: 'friend_del', user: 'beto' }); await empty;
  for (const x of [a, b, c]) x.close();
});

test('gente conectada: se ve a todos, se invita, y para entrar en un grupo dicen que sí o está abierto', async (t) => {
  const port = await server(t), { all: [a, b], code } = await group(port, 2), c = await client(port), d = await client(port), mute = await client(port);
  const pause = (ms = 1100) => new Promise((r) => setTimeout(r, ms));
  c.send({ t: 'hello', name: 'Cira' }); d.send({ t: 'hello', name: 'Dani' }); await d.wait((m) => m.t === 'lobby' && m.online === 4);
  c.send({ t: 'people' }); const { n, list } = await c.wait((m) => m.t === 'people');
  assert.equal(n, 3, 'ni yo ni quien no se ha presentado'); const by = (name) => list.find((x) => x.name === name);
  assert.deepEqual([by('J0').grp, by('J0').open, by('Dani').grp], [2, 0, 0]); assert.ok(!JSON.stringify(list).includes(code), 'el código del grupo no se enseña');
  c.send({ t: 'person_join', id: by('J1').id }); const ask = await a.wait((m) => m.t === 'join_ask'); assert.equal(ask.name, 'Cira', 'contesta el anfitrión');
  await assert.rejects(c.wait((m) => m.t === 'party', 300), 'sin permiso no se entra');
  b.send({ t: 'join_yes', from: 9999 }); assert.match((await b.wait((m) => m.t === 'error')).msg, /ya no vale/);
  a.send({ t: 'join_yes', from: ask.from }); assert.equal((await c.wait((m) => m.t === 'party')).members.length, 3);
  d.send({ t: 'person_join', id: by('J0').id }); await pause(300); a.send({ t: 'ask_no', kind: 'join', from: by('Dani').id }); assert.match((await d.wait((m) => m.t === 'toast' && /ahora no/.test(m.msg))).msg, /J0/);
  await pause(); d.send({ t: 'person_join', id: by('J0').id }); assert.match((await d.wait((m) => m.t === 'error' && /Ya se lo/.test(m.msg))).msg, /Espera/, 'no se puede insistir');
  b.send({ t: 'party_set', open: true }); await pause(150); a.send({ t: 'party_set', open: true }); await a.wait((m) => m.t === 'party' && m.settings.open);
  await pause(); d.send({ t: 'person_join', id: by('J0').id }); assert.equal((await d.wait((m) => m.t === 'party')).members.length, 4, 'grupo abierto: entra directamente');
  const e = await client(port); e.send({ t: 'hello', name: 'Eva' }); await pause(200); e.send({ t: 'people' }); const seen = (await e.wait((m) => m.t === 'people')).list;
  d.send({ t: 'party_leave' }); await pause(200); e.send({ t: 'person_invite', id: seen.find((x) => x.name === 'Dani').id });
  const inv = await d.wait((m) => m.t === 'invite'); assert.equal(inv.name, 'Eva'); d.send({ t: 'party_join', code: inv.code }); await e.wait((m) => m.t === 'party' && m.members.length === 2);
  for (const x of [a, b, c, d, e, mute]) x.close();
});
