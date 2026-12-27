/* Trabajador: modela las figuras fuera del hilo del juego, para que el menú no se pare mientras tanto.
   Lo ya modelado se guarda en el navegador (IndexedDB): la próxima visita sale al momento. Al cambiar ?v= se empieza de cero. */
importScripts('sculpt.js' + self.location.search, 'figures.js' + self.location.search);
const VERSION = parseInt((self.location.search.match(/v=(\d+)/) || [])[1], 10) || 1, MAX = 140;
const base = new Promise((ok) => {
  try {
    const r = indexedDB.open('hoop3d', VERSION);
    r.onupgradeneeded = () => { const d = r.result; if (d.objectStoreNames.contains('piezas')) d.deleteObjectStore('piezas'); d.createObjectStore('piezas'); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = r.onblocked = () => ok(null); setTimeout(() => ok(null), 800);
  } catch (_) { ok(null); }
});
const read = (d, key) => new Promise((ok) => { if (!d) return ok(null); try { const q = d.transaction('piezas').objectStore('piezas').get(key); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (_) { ok(null); } });
// put() copia los datos en el acto: después se envían a la página y aquí quedan vacíos.
function write(d, key, out) { if (!d) return; try { const s = d.transaction('piezas', 'readwrite').objectStore('piezas'), n = s.count(); s.put(out, key); n.onsuccess = () => { if (n.result >= MAX) s.clear(); }; } catch (_) { /* sin sitio: se modelará otra vez */ } }
self.onmessage = async (e) => {
  const { key, options } = e.data;
  try {
    const d = await base; let out = await read(d, key);
    if (!out) { const item = Figures.plan(options).find((p) => p.key === key); out = item ? Figures.make(item) : {}; write(d, key, out); }
    const move = []; for (const g of Object.values(out)) for (const k of ['pos', 'nrm', 'col', 'mat', 'bone', 'idx']) move.push(g[k].buffer);
    self.postMessage({ key, out }, move);
  } catch (err) { self.postMessage({ key, out: {}, error: String(err) }); }
};
