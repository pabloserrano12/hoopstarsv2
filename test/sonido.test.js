'use strict';
// SoundFX: cada aviso del juego tiene su sonido, y sin audio (o antes del primer toque) no falla nada.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
require('../public/soundfx.js'); const FX = globalThis.SoundFX, dir = path.join(__dirname, '..', 'public');
test('todos los sonidos que pide el juego existen', () => {
  const missing = []; let n = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/(?:R\.sfx|SoundFX\.play)\(([^;]*?)\)/g)) for (const s of m[1].split(',')[0].replace(/^[^?]*\?/, '').matchAll(/'([\w-]+)'/g)) { n++; if (!FX.has(s[1])) missing.push(f + ': ' + s[1]); }
  for (const m of fs.readFileSync(path.join(dir, 'render.js'), 'utf8').matchAll(/sound: '([\w-]+)'/g)) { n++; if (!FX.has(m[1])) missing.push(m[1]); }
  assert.ok(n > 60, 'solo ' + n); assert.deepEqual(missing, []);
});
test('sin audio en el navegador no se rompe nada', () => { assert.equal(FX.play('kick', { force: 1 }), false); FX.crowd(1); FX.updateEngine(1, true, true); FX.stopEngine(); FX.setVolume(0.3); FX.setMusicVolume(2); assert.equal(FX.unlock(), false); assert.equal(FX.state.volume, 0.3); assert.equal(FX.state.musicVolume, 1); });
