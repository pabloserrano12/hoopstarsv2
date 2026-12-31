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
  all.forEach((c, i) => c.send({ t: 'hello', name: 'J' + i })); all[0].send({ t: 'party_create' }); all[0].send({ t: 'party_set', sport: 'basketball' });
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

test('fútbol por equipos: un solo partido, pasa el equipo que gana entero y la final es uno contra uno', async (t) => {
  const { all, host: a } = await group(await server(t), 8), [b] = all.slice(1);
  b.send({ t: 'party_set', foot: 'teams' }); a.send({ t: 'party_set', sport: 'football', foot: 'teams', dur: 30 });
  await a.wait((m) => m.t === 'party' && m.settings.foot === 'teams'); a.send({ t: 'party_go', kind: 'tourney' });
  const starts = await Promise.all(all.map((c) => c.wait((m) => m.t === 'match_start')));
  assert.equal(new Set(starts.map((m) => m.mid)).size, 1, 'todos en el mismo partido');
  assert.deepEqual(starts.map((m) => m.you).sort(), [0, 1, 2, 3, 4, 5, 6, 7]); assert.equal(starts[0].squad, 1);
  const kit = (side) => new Set(starts[0].players.filter((p) => p.side === side).map((p) => p.customization.identity.c1)); assert.equal(kit(0).size, 1); assert.equal(kit(1).size, 1); assert.notDeepEqual(kit(0), kit(1));
  // Se van tres de un equipo: el partido sigue. Al irse el cuarto, pasa el otro equipo entero.
  const side = (i) => starts[0].players[starts[i].you].side, losers = all.filter((c, i) => side(i) !== side(0)), winners = all.filter((c, i) => side(i) === side(0));
  for (const c of losers.slice(0, 3)) c.send({ t: 'leave_match' });
  await assert.rejects(a.wait((m) => m.t === 'match_end', 400), 'no se acaba porque se vaya uno');
  losers[3].send({ t: 'leave_match' }); await a.wait((m) => m.t === 'match_end');
  const next = await a.wait((m) => m.t === 'party' && m.tourney && m.tourney.rounds.length === 2), [r1, r2] = next.tourney.rounds;
  const ids = new Set(winners.map((c) => c.me || next.host)); assert.equal(r2.length, 1); assert.ok(r2[0].team); assert.deepEqual(new Set(r2[0].ids), ids); assert.equal(r1[0].won, side(0));
  // Uno de los cuatro se marcha antes de empezar: quedan tres, así que esa ronda pasa a ser uno contra uno.
  winners[3].send({ t: 'party_leave' });
  const odd = await a.wait((m) => m.t === 'party' && m.tourney && m.tourney.round === 1 && !m.tourney.rounds[1][0].team); assert.equal(odd.tourney.rounds[1].length, 2); assert.equal(odd.tourney.rounds[1].filter((s) => s.bye).length, 1);
  for (const c of all) c.close();
});

test('fútbol por equipos: con 32 personas se juega un 16 contra 16 y los mensajes no se disparan', async (t) => {
  const { all, host: a } = await group(await server(t), 32);
  a.send({ t: 'party_set', sport: 'football', foot: 'teams' }); a.send({ t: 'party_go', kind: 'tourney' });
  assert.equal((await a.wait((m) => m.t === 'match_start')).players.length, 32);
  const snap = await a.wait((m) => m.t === 'snap' && m.s.ph === 'play'); assert.equal(snap.s.p.length, 32);
  assert.ok(JSON.stringify(snap).length < 3200, 'fotograma de ' + JSON.stringify(snap).length); for (const c of all) c.close();
});

test('amigos por su nombre, sin estar conectado y antes de tener cuenta', async (t) => {
  const port = await server(t), [a, b, c] = await Promise.all([client(port), client(port), client(port)]), pause = () => new Promise((r) => setTimeout(r, 750));
  const reg = async (username) => (await fetch('http://127.0.0.1:' + port + '/api/account/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'clave-de-prueba-1' }) }).then((q) => q.json())).token;
  const enter = async (x, name, token) => { x.send({ t: 'hello', name }); if (token) { x.send({ t: 'auth', token }); await x.wait((m) => m.t === 'friends'); } };
  const tb = await reg('beto99'), td = await reg('dora'); await enter(a, 'Ana', await reg('ana')); await enter(b, 'Beto Pérez', tb); await enter(c, 'Ciro');
  a.send({ t: 'friend_ask', user: 'beto perez' }); assert.equal((await b.wait((m) => m.t === 'friend_ask')).user, 'ana'); b.send({ t: 'friend_yes', user: 'ana' }); await a.wait((m) => m.t === 'friends' && m.list.some((f) => f.user === 'beto99')); await pause();
  a.send({ t: 'friend_ask', user: 'nadie' }); assert.match((await a.wait((m) => m.t === 'error')).msg, /No hay nadie/); await pause();
  a.send({ t: 'friend_ask', user: 'Dora' }); await a.wait((m) => m.t === 'toast' && /cuando entre/.test(m.msg)); const d = await client(port); await enter(d, 'La Dora', td); assert.equal((await d.wait((m) => m.t === 'friend_ask')).user, 'ana'); d.send({ t: 'ask_no', kind: 'friend', from: 0, user: 'ana' }); await pause(); d.close();
  const again = await client(port); await enter(again, 'La Dora', td); await assert.rejects(again.wait((m) => m.t === 'friend_ask', 300), 'si dice que no, no vuelve a salir'); again.close();
  a.send({ t: 'friend_ask', user: 'ciro' }); await c.wait((m) => m.t === 'need_account'); c.send({ t: 'auth', token: await reg('ciro7') }); assert.equal((await c.wait((m) => m.t === 'friend_ask')).user, 'ana'); c.send({ t: 'friend_yes', user: 'ana' }); await a.wait((m) => m.t === 'friends' && m.list.some((f) => f.user === 'ciro7'));
  for (const x of [a, b, c]) x.close();
});
