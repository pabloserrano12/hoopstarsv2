'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const { spawn } = require('node:child_process'), client = require('./ws.js');
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
test('el servidor dice su versión, la página lleva la misma y a las páginas viejas se les avisa', async (t) => {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-')), child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }); await new Promise((ok) => child.stdout.once('data', ok));
  const html = await (await fetch('http://127.0.0.1:' + port + '/futbol')).text(), page = /<meta name="build" content="(\w+)">/.exec(html)[1];
  const now = await client(port), old = await client(port); assert.equal((await now.wait((m) => m.t === 'welcome')).v, page);
  now.send({ t: 'hello', name: 'Nueva', gid: 'n'.repeat(20), v: page }); old.send({ t: 'hello', name: 'Vieja', gid: 'v'.repeat(20) });
  await old.wait((m) => m.t === 'toast' && /versión nueva/.test(m.msg)); await assert.rejects(now.wait((m) => m.t === 'toast' && /versión nueva/.test(m.msg), 500));
});
