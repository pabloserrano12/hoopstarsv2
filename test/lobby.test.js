// Página principal: el jugador en 3D tiene modelo para todo el catálogo y desde la portada se llega a todas partes.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const pub = (f) => path.join(__dirname, '..', 'public', f), S = require(pub('sculpt.js')), F = require(pub('figures.js')), Shop = require(pub('shop.js')), Sim = require(pub('sim.js'));
const look = Sim.normalizeCustomization({}), plan = (l, x) => F.plan(Object.assign({ look: Object.assign({}, look, l), skin: '#f1c27d', hair: '#2b1b0e', c1: '#e8552b', c2: '#ffffff', trim: '#36c9ff', shorts: '#36c9ff', football: false, form: '', stage: '#1b86ff', glow: '#25f4ff' }, x));
const ids = (cat) => Shop.items(cat).map((i) => i.id).filter(Boolean), html = fs.readFileSync(pub('index.html'), 'utf8');

test('cada prenda, gorro, mascota y balón del catálogo tiene su modelo 3D', () => {
  for (const id of ids('hat')) assert.ok(F.HATS[id], 'falta el gorro ' + id);
  for (const id of ids('pet')) assert.ok(F.PETS[id], 'falta la mascota ' + id);
  for (const id of ids('hair')) assert.ok(F.HAIRS[id] || id === 'shaved', 'falta el peinado ' + id);
  for (const id of ids('shoes')) assert.ok(F.SHOE[id], 'faltan las zapatillas ' + id);
  for (const id of ids('back')) assert.ok(F.back(id).length, 'falta la espalda ' + id);
  const painted = ['clean', 'paint', 'freckles', 'eyeblack', 'scar', 'blush']; // estas van pintadas en la piel
  for (const id of ids('faces')) assert.ok(painted.includes(id) || F.face(id, '#000000', '#ffffff').length, 'falta la cara ' + id);
  for (const c of Sim.CHARS) if (c.form) assert.ok(F.HEROES[c.form], 'falta el personaje ' + c.form);
});

test('las piezas básicas salen cerradas, mirando hacia fuera y con huesos válidos', () => {
  for (const item of plan({ hat: 'cap' }).filter((p) => /^(torso|hands|head|eyes|hat|ball)\|?/.test(p.key))) {
    const g = F.make(item).solid; if (!g) continue;
    const edges = new Map(); let wrong = 0;
    for (let i = 0; i < g.idx.length; i += 3) {
      const t = [g.idx[i], g.idx[i + 1], g.idx[i + 2]], p = t.map((v) => [g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2]]), u = p[1].map((v, k) => v - p[0][k]), w = p[2].map((v, k) => v - p[0][k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (n[0] * g.nrm[t[0] * 3] + n[1] * g.nrm[t[0] * 3 + 1] + n[2] * g.nrm[t[0] * 3 + 2] < 0) wrong++;
      for (let k = 0; k < 3; k++) { const a = Math.min(t[k], t[(k + 1) % 3]), b = Math.max(t[k], t[(k + 1) % 3]), key = a * 1e6 + b; edges.set(key, (edges.get(key) || 0) + 1); }
    }
    let open = 0; for (const n of edges.values()) if (n === 1) open++;
    assert.equal(open, 0, item.key + ' tiene agujeros'); assert.ok(wrong < g.idx.length / 3 * 0.02, item.key + ' tiene caras del revés: ' + wrong);
    for (let i = 0; i < g.bone.length; i += 4) assert.ok(g.bone[i] < F.COUNT && g.bone[i + 1] < F.COUNT, item.key + ' usa un hueso que no existe');
  }
});

test('lo que no cambia conserva su clave: cambiar de gorro no vuelve a modelar el cuerpo', () => {
  const a = plan({ hat: 'halo' }).map((p) => p.key), b = plan({ hat: 'ufo' }).map((p) => p.key);
  assert.deepEqual(a.filter((k) => !b.includes(k)), ['hat|halo']);
  assert.ok(plan({}, { football: true }).some((p) => p.key === 'ball|soccer'), 'en fútbol lleva un balón de fútbol');
  assert.ok(plan({ hat: 'cap' }).find((p) => p.key.startsWith('hair|')).key !== plan({ hat: 'helmet' }).find((p) => p.key.startsWith('hair|')).key, 'con la escafandra se ve el pelo entero');
});

test('desde la portada se llega a todo', () => {
  const home = html.slice(html.indexOf('id="homeCard"'), html.indexOf('data-menu-subsection="local"'));
  for (const page of ['player', 'pass', 'career', 'bosses', 'club', 'league', 'goals', 'courts']) assert.ok(home.includes('data-menu-page="' + page + '"'), 'falta ' + page);
  for (const act of ['quick-match', 'sport-pick', 'intro-open', 'plus', 'home-title', 'lobby-me', 'lobby-event', 'lobby-modes', 'lobby-look']) assert.ok(home.includes('data-act="' + act + '"'), 'falta ' + act);
  assert.ok(home.includes('data-menu-subpage="online"'), 'faltan los amigos');
  for (const id of ['onlineNow', 'homeName', 'homeTitle', 'homeHint', 'homeStats', 'sportPick', 'playSub', 'lbCoins', 'lbXp', 'lbAccount']) assert.ok(home.includes('id="' + id + '"'), 'falta #' + id);
  const all = html.match(/ id="[^"]+"/g); assert.equal(new Set(all).size, all.length, 'hay identificadores repetidos');
});
void S;
