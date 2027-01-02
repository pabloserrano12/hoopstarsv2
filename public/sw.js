/* App instalada: guarda el juego en el dispositivo para que abra al momento, también sin conexión o con el servidor dormido.
   La página se pide siempre a la red; si no contesta enseguida se usa la guardada. Los archivos llevan su versión en la
   dirección (?v=), así que el guardado vale siempre. Una versión nueva solo sustituye a la vieja cuando está entera. */
'use strict';
const FILES = 'juego', FONTS = 'letras', HOME = '/', PATIENCE = 1800;
const EXTRA = ['/favicon.svg', '/icon-192.png', '/manifest.webmanifest'];
const ours = (r) => r && r.ok && r.headers.get('X-HoopStars') === '1'; // Render enseña una página suya mientras despierta: esa no vale
let saving = null;

async function keep(res) {
  const html = await res.clone().text(), cache = await caches.open(FILES), refs = [...new Set([...html.matchAll(/[\w-]+\.(?:js|css|webp)\?v=[\w-]+/g)].map((m) => '/' + m[0]))];
  const has = new Set((await cache.keys()).map((r) => { const u = new URL(r.url); return u.pathname + u.search; }));
  await Promise.all(refs.concat(EXTRA).filter((u) => !has.has(u)).map(async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); await cache.put(u, r); }));
  const last = await cache.match(HOME), before = last ? [...(await last.text()).matchAll(/[\w-]+\.(?:js|css|webp)\?v=[\w-]+/g)].map((m) => '/' + m[0]) : []; // puede haber una página abierta con la anterior
  await cache.put(HOME, res); const good = new Set(refs.concat(before, EXTRA, HOME)); for (const u of has) if (!good.has(u)) await cache.delete(u);
}
// De una en una: dos pestañas a la vez no se pisan.
function save(res) { const job = () => keep(res).catch(() => { /* se queda la versión anterior */ }); saving = saving ? saving.then(job) : job(); return saving; }

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fetch(HOME, { cache: 'no-cache' }).then((r) => (ours(r) ? save(r) : null)).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function page(e) {
  const url = new URL(e.request.url), old = await (await caches.open(FILES)).match(HOME);
  const net = fetch(e.request).then((r) => { if (ours(r) && url.pathname === HOME) { const copy = r.clone(); e.waitUntil(save(copy)); } return r; });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  const slow = new Promise((ok) => setTimeout(ok, PATIENCE)); let r = null; try { r = await Promise.race([net, slow]); } catch (_) { /* sin conexión */ }
  return ours(r) ? r : old;
}
async function file(req) { const cache = await caches.open(FILES), u = new URL(req.url); return (await cache.match(u.pathname + u.search)) || fetch(req); }
async function font(req) { const cache = await caches.open(FONTS), hit = await cache.match(req); if (hit) return hit; const r = await fetch(req); if (r.ok || r.type === 'opaque') cache.put(req, r.clone()); return r; }

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url); if (req.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return e.respondWith(font(req));
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname === '/healthz') return;
  if (req.mode === 'navigate') { if (!/^\/privac/.test(url.pathname) && /^\/([a-zúÚ%0-9]*)$/i.test(url.pathname)) e.respondWith(page(e)); return; }
  if (/[?&]v=/.test(url.search) || EXTRA.includes(url.pathname)) e.respondWith(file(req));
});

// Avisos: solo se enseñan si el juego no está delante (dentro ya sale su propio cartel).
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (_) { /* aviso vacío */ }
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); if (open.some((c) => c.focused)) return;
    await self.registration.showNotification(String(d.title || 'HoopStars'), { body: String(d.body || ''), icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || 'aviso', renotify: true, vibrate: [80, 40, 80], data: { url: d.url } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); let to = new URL('/', self.location.origin); try { const u = new URL((e.notification.data || {}).url || '/', self.location.origin); if (u.origin === self.location.origin) to = u; } catch (_) { /* a la portada */ }
  e.waitUntil((async () => { const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = open[0]; if (!c) return self.clients.openWindow(to.href); await c.focus(); c.postMessage({ t: 'aviso', url: to.pathname + to.search }); })());
});
