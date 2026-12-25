'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const freePort = () => new Promise((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

test('una URL mal formada responde 400 y no tumba el servidor', async (t) => {
  const port = await freePort(), base = 'http://127.0.0.1:' + port;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoopstars-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: 'ignore',
  });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  let up = false;
  for (let i = 0; i < 100 && !up; i++) {
    up = await fetch(base + '/healthz').then((r) => r.ok, () => false);
    if (!up) await new Promise((r) => setTimeout(r, 50));
  }
  assert.ok(up, 'el servidor arranca');
  for (const url of ['/%', '/%E0%A4%A', '/%00', '/api/account/%']) {
    assert.equal((await fetch(base + url)).status, 400, url);
    assert.equal((await fetch(base + '/healthz')).status, 200, 'sigue vivo tras ' + url);
  }
  assert.equal((await fetch(base + '/')).status, 200);
  assert.equal((await fetch(base + '/no-existe')).status, 404);
});
