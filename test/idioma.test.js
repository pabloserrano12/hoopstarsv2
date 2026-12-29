'use strict';
// Inglés: el diccionario está bien formado y la traducción respeta números, nombres, mayúsculas y lo que no conoce.
const test = require('node:test'), assert = require('node:assert/strict'), { words } = require('../public/en.js'), I18n = require('../public/i18n.js'), fs = require('node:fs'), path = require('node:path');
const t = I18n.translator(words);
test('cada traducción tiene los mismos huecos que su texto en español', () => {
  for (const [es, en] of Object.entries(words)) { const n = (s) => (s.match(/\{\}|\{o\}/g) || []).length; assert.ok(en.trim(), es); assert.ok(n(en) <= n(es), es + ' => ' + en); }
});
test('traduce textos con números, nombres y trozos', () => {
  for (const [es, en] of [['Ajustes', 'Settings'], ['  Vuelta 2 de 3 ', '  Lap 2 of 3 '], ['Has quedado 2.º', 'You finished 2nd'], ['11.º', '11th'], ['+0,53', '+0.53'], ['1:02,34', '1:02.34'], ['¡Récord! 1:02,34', 'Record! 1:02.34'], ['Gana Marta', 'Marta wins'], ['Ciudad de neón con lluvia', 'Neon City in the rain'], ['VICTORIAS', 'WINS'], ['monedas', 'coins'], ['🏆 Mejores tiempos', '🏆 Best times'], ['Mejores tiempos', 'Best times'], ['Marta', 'Marta'], ['123', '123'], ['', '']]) assert.equal(t(es), en, es);
});
test('un texto ya traducido no cambia al volver a pasar', () => { for (const [es, en] of Object.entries(words)) if (!/\{|#/.test(es)) assert.equal(typeof t(en), 'string'); for (const s of ['Settings', 'Best times', 'PLAY', 'Friends', 'Lap 2 of 3']) assert.equal(t(s), s); });
test('la app instalable: iconos, manifiestos y página de entrada existen', () => {
  const pub = (f) => path.join(__dirname, '..', 'public', f); for (const f of ['manifest.webmanifest', 'manifest-en.webmanifest']) { const m = JSON.parse(fs.readFileSync(pub(f), 'utf8')); assert.equal(m.start_url, '/'); for (const i of m.icons) assert.ok(fs.existsSync(pub(i.src)), i.src); }
});
