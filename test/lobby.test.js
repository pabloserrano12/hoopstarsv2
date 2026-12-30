// La página principal es la sala del grupo: cabemos 32 y desde ella se llega a todo.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const pub = (f) => path.join(__dirname, '..', 'public', f), Lineup = require(pub('lineup.js')), html = fs.readFileSync(pub('index.html'), 'utf8'), lobby = fs.readFileSync(pub('lobby.js'), 'utf8');

test('de 1 a 32 personas: todas dentro de la sala, sin taparse los nombres y yo la primera y más grande', () => {
  for (const [W, H] of [[1120, 560], [760, 380], [390, 400], [360, 270], [600, 250]]) for (let n = 1; n <= 32; n++) {
    const all = Lineup.place(n, W, H); assert.equal(all.length, n);
    for (const q of all) {
      assert.ok(q.x > 0 && q.x < W && q.y <= H && q.y - q.h * 1.1 >= -1, [n, W, H, JSON.stringify(q)].join(' '));
      assert.ok(q.h <= all[0].h + 0.01, 'nadie es más grande que yo');
    }
    const mid = Math.abs(all[0].x - W / 2); assert.ok(mid <= all[0].room / 2 + 0.01, 'estoy en el centro');
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (all[i].row === all[j].row) assert.ok(Math.abs(all[i].x - all[j].x) >= all[i].room * 0.99, 'no comparten sitio');
  }
});

test('desde la portada se llega a todo, directamente o por su grupo', () => {
  const links = (text) => [...text.matchAll(/data-menu-(?:page|subpage)="([a-z]+)"/g)].map((m) => m[1]);
  const section = (id) => { const a = html.indexOf('data-menu-section="' + id + '"'), b = html.indexOf('data-menu-section="', a + 20); return html.slice(a, b < 0 ? undefined : b); };
  const home = html.slice(html.indexOf('id="homeCard"'), html.indexOf('data-menu-subsection="local"'));
  const direct = new Set(links(home)); for (const id of ['player', 'clips', 'friends', 'adventures', 'pass', 'modes', 'group']) assert.ok(direct.has(id), 'falta ' + id);
  assert.ok(direct.size <= 7, 'la portada tiene pocos botones');
  assert.deepEqual(links(section('adventures')).sort(), ['bosses', 'career', 'clans', 'club', 'create', 'league', 'survival']);
  assert.deepEqual(links(section('create')).sort(), ['circuits', 'courts', 'forge']);
  for (const id of ['local', 'courts']) assert.ok(links(lobby).includes(id), 'falta ' + id + ' en los modos');
  assert.ok(section('pass').includes('data-act="plus"'), 'el Plus se abre desde el pase');
  for (const act of ['quick-match', 'sport-pick', 'lobby-me']) assert.ok(home.includes('data-act="' + act + '"'), 'falta ' + act);
  const all = html.match(/ id="[^"]+"/g); assert.equal(new Set(all).size, all.length, 'hay identificadores repetidos');
  for (const m of fs.readFileSync(pub('client.js'), 'utf8').matchAll(/\$\('#(p[A-Z]\w+)'\)/g)) assert.ok(html.includes('id="' + m[1] + '"'), 'client.js usa #' + m[1] + ' y ya no existe');
});

test('el anuncio de las novedades y del Hoop Pass Plus: sus botones existen, está en inglés y las formas de conseguirlo las acepta el servidor', () => {
  const ad = fs.readFileSync(pub('plus-ad.js'), 'utf8'), plus = fs.readFileSync(pub('plus.js'), 'utf8'), en = fs.readFileSync(pub('en.js'), 'utf8');
  const ways = Object.keys(new Function('return ' + /WAYS = (\{[^}]+\})/.exec(plus)[1])());
  assert.deepEqual(ways.sort(), [...require('../ideas.js').WAYS].sort());
  for (const m of ad.matchAll(/data-pick="(\w+)"/g)) assert.ok(ways.includes(m[1]), m[1]);
  for (const m of ad.matchAll(/data-act="([\w-]+)"/g)) assert.ok(ad.includes("'" + m[1] + "':"), 'nadie atiende ' + m[1]);
  assert.ok(!plus.includes('plus-ad') && html.includes('data-act="news"'), 'se vuelve a ver desde la portada, no desde el Plus');
  for (const f of [ad, plus, en]) assert.ok(!/Pagando con|Paying with/.test(f), 'ya no se habla de pagar');
  for (const m of ad.matchAll(/\['(\w+)', '([^']+)', '#/g)) assert.ok(en.includes("'" + m[2] + "':"), 'sin inglés: ' + m[2]);
  assert.ok(!/\.(jpg|png|mp4|webm)/.test(ad), 'sin fotos ni archivos de vídeo: todo se dibuja en el momento'); assert.ok(html.indexOf('"ad-live.js') > html.indexOf('"volley.js') && html.indexOf('"ad-live.js') < html.indexOf('"plus-ad.js'));
  const live = fs.readFileSync(pub('ad-live.js'), 'utf8'), takes = [...live.slice(live.indexOf('const TAKES'), live.indexOf('const tapes')).matchAll(/^ {4}(\w+): \{ sport/gm)].map((m) => m[1]), used = [...ad.matchAll(/live: \[(.*?)\], inc/g)].flatMap((m) => [...m[1].matchAll(/(?:^|, )'(\w+)'(?!, \d)/g)].map((q) => q[1])); assert.ok(used.length > 5 && used.every((n) => takes.includes(n)), 'las tomas existen: ' + used);
  for (const m of ad.matchAll(/(?:title|text|name): '([^'<]+)'/g)) assert.ok(en.includes("'" + m[1].replace(/\d+/g, '#') + "':") || !/[a-z]/.test(m[1]) || m[1] === 'Hoop Pass Plus' || ad.includes("identity: { name: '" + m[1] + "'"), 'sin inglés: ' + m[1]);
  assert.ok(html.indexOf('plus-ad.js') > html.indexOf('"intro.js'), 'el anuncio va detrás de la intro');
});
