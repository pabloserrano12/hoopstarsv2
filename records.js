'use strict';
// Récords mundiales de baloncesto en un solo partido: quién, cuántos y contra qué persona. Solo cuentan los partidos online entre personas.
const { isTester } = require('./visits.js');
const KEY = 'records:v1', KINDS = { dunks: 'dunk', threes: 'three', blocks: 'block' };

function createRecords({ store }) {
  let now = null, job = Promise.resolve();
  const load = async () => now || (now = (await store.get(KEY)) || {});
  // m: { info: [{name, side, bot}], users, stats, sc, dur }. Devuelve los récords que se han batido.
  async function check(m) {
    const all = await load(), out = [];
    m.info.forEach((p, i) => {
      if (p.bot || isTester(p.name, m.users[i])) return; const foes = m.info.filter((o, k) => o.side !== p.side && !o.bot && !isTester(o.name, m.users[k])); if (!foes.length) return;
      for (const k in KINDS) { const n = m.stats[i][KINDS[k]] || 0; if (n > (all[k] ? all[k].n : 0)) { all[k] = { n, who: p.name, u: m.users[i] || '', vs: foes.map((o) => o.name).slice(0, 5), sc: p.side ? [m.sc[1], m.sc[0]] : m.sc.slice(), dur: m.dur, at: Date.now() }; if (!out.includes(k)) out.push(k); } }
    });
    if (out.length) await store.set(KEY, all); return out.map((k) => Object.assign({ k }, all[k]));
  }
  return { routes: { 'GET records': async () => ({ records: await load() }) }, record: (m) => { const go = () => check(m); return (job = job.then(go, go)); } };
}
module.exports = { createRecords };
