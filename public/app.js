/* App instalable: guarda el juego en el dispositivo (sw.js) y ofrece instalarlo desde Ajustes. */
(function () {
  'use strict';
  const { $, toast } = Game, q = new URLSearchParams(location.search), inApp = () => matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let offer = null;
  function card() { const can = !!offer, how = apple && !can; $('#appCard').classList.toggle('hidden', inApp() || !(can || how)); $('#appBtn').classList.toggle('hidden', !can); $('#appHow').classList.toggle('hidden', !how); }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; card(); });
  window.addEventListener('appinstalled', () => { offer = null; card(); toast('¡Instalado! Búscalo entre tus apps.'); });
  Game.acts['app-install'] = () => { if (!offer) return; const o = offer; offer = null; o.prompt(); o.userChoice.then(card, card); };
  card();
  if ('serviceWorker' in navigator && !q.has('e2e')) { const go = () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => { /* sin guardar también se juega */ }); if (document.readyState === 'complete') go(); else window.addEventListener('load', go); }
})();
