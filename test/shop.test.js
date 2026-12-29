'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Shop = require('../public/shop.js');
const Sim = require('../public/sim.js');
const Pass = require('../public/pass.js');

const player = (coins, over) => ({ shop: Object.assign({ coins: coins || 0, owned: [], stats: { matches: 0, wins: 0, threes: 0, dunks: 0, blocks: 0 }, unlockAll: false, wish: '' }, over), pass: { owned: [] }, progress: { stats: {}, bosses: {}, club: null } });
const all = Object.values(Shop.BY_KEY);

test('no hay objetos repetidos y todos se pueden guardar en el perfil', () => {
  for (const cat of Object.keys(Shop.CATS)) { const ids = Shop.items(cat).map((x) => x.id); assert.equal(new Set(ids).size, ids.length, cat); assert.ok(ids.length, cat); }
  for (const it of all) {
    const slot = Shop.CATS[it.cat].slot;
    if (['char', 'pack', 'build', 'calls', 'accent', 'skin', 'hair'].includes(slot)) continue;
    assert.equal(Sim.normalizeCustomization({ [slot]: it.id })[slot], it.id, it.key + ' se pierde al guardar');
  }
  for (const cat of ['colors', 'haircolor']) for (const it of Shop.items(cat)) assert.match(it.accent, /^#[\da-f]{6}$/i, it.key);
});

test('las secciones cubren todas las categorías una sola vez', () => {
  const used = Shop.SECTIONS.flatMap((s) => s.cats).filter((c) => !c.startsWith('form:'));
  assert.deepEqual(used.slice().sort(), Object.keys(Shop.CATS).sort());
});

test('comprar cobra una vez, y sin monedas no cobra nada', () => {
  const it = Shop.find('hat', 'cap'), c = player(it.price);
  assert.equal(Shop.has(c, it), false);
  assert.equal(Shop.buy(c, it), ''); assert.equal(c.shop.coins, 0); assert.ok(Shop.has(c, it));
  assert.ok(Shop.buy(c, it)); assert.equal(c.shop.owned.length, 1);
  const poor = player(it.price - 1); assert.ok(Shop.buy(poor, it)); assert.equal(poor.shop.coins, it.price - 1); assert.deepEqual(poor.shop.owned, []);
});

test('los premios del pase no se venden ni salen con el código', () => {
  const c = player(1e6, { unlockAll: true });
  for (const x of Pass.ITEMS) { if (x.key === 'title:sniper') continue; const it = Shop.BY_KEY[x.key]; assert.ok(it.only, x.key); assert.equal(Shop.has(c, it), false); assert.ok(Shop.buy(c, it)); }
  c.pass.owned.push('ball:snow'); assert.ok(Shop.has(c, Shop.find('ball', 'snow')));
});

test('los títulos de jugar se ganan solos y no se compran', () => {
  const c = player(1e6), t = Shop.find('title', 'winner');
  assert.ok(Shop.has(c, Shop.find('title', 'rookie'))); assert.equal(Shop.has(c, t), false); assert.ok(Shop.buy(c, t));
  c.shop.stats.wins = 5; assert.ok(Shop.has(c, t)); assert.deepEqual(Shop.earned(c), ['winner']);
  c.progress.bosses = { a: 1, b: 1, c: 1 }; c.progress.club = { cups: 1, leagues: 0 };
  assert.deepEqual(Shop.earned(c).sort(), ['cupwinner', 'president', 'slayer', 'winner']);
  for (const x of Shop.items('title')) assert.ok(x.name.length <= 20, x.name);
});

test('Mi build pide 60 victorias y además cuesta monedas', () => {
  const c = player(1e6), it = Shop.find('builds', 'my-build');
  assert.ok(Shop.buy(c, it)); c.shop.stats.wins = 60; assert.equal(Shop.has(c, it), false); assert.equal(Shop.buy(c, it), ''); assert.ok(Shop.has(c, it));
});

test('cada día hay cuatro ofertas distintas, más baratas e iguales para todos', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), d = Shop.deals(day);
    assert.equal(d.length, 4); assert.equal(new Set(d.map((x) => x.cat)).size, 4, day);
    for (const it of d) { assert.ok(Shop.price(it, day) < it.price); assert.ok(Shop.sellable(it)); seen.add(it.key); }
  }
  assert.ok(seen.size > 60);
});

test('los conjuntos existen, descuentan y solo cobran lo que falta', () => {
  for (const b of Shop.BUNDLES) {
    const c = player(1e6), x = Shop.bundle(c, b);
    assert.ok(x.list.every((it) => it && Shop.sellable(it)), b.id); assert.ok(x.price < x.full);
    assert.equal(Shop.buy(c, x.list[0]), ''); const y = Shop.bundle(c, b), before = c.shop.coins;
    assert.equal(y.miss.length, x.miss.length - 1); assert.ok(y.price < x.price);
    assert.equal(Shop.buyBundle(c, b), ''); assert.equal(before - c.shop.coins, y.price); assert.ok(x.list.every((it) => Shop.has(c, it))); assert.ok(Shop.buyBundle(c, b));
  }
});

test('un jugador nuevo tiene cosas baratas y ropa básica', () => {
  const c = player(120);
  for (const cat of ['uniforms', 'shorts', 'shoes', 'hair', 'faces', 'colors', 'skin', 'haircolor', 'title', 'specials', 'characters', 'effects', 'crowd']) assert.ok(Shop.items(cat).some((it) => Shop.has(c, it)), cat);
  assert.ok(all.filter((it) => Shop.sellable(it) && !it.need && it.price <= 120 && it.cat !== 'calls').length >= 15);
});
