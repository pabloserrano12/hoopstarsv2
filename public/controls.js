/* Controles a tu gusto: qué hace cada tecla y dónde está y cuánto mide cada botón del móvil.
   Aquí solo está la lógica (se prueba sin navegador); la pantalla para cambiarlos está en controls-ui.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Controls = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SAVE = 'hoopstars.controls';
  // Cada juego de teclas: acción -> [texto, teclas de serie].
  const SETS = {
    ball: {
      l: ['Izquierda', ['ArrowLeft', 'KeyA']], r: ['Derecha', ['ArrowRight', 'KeyD']], u: ['Saltar o tirar', ['ArrowUp']], d: ['Amagar o defender', ['ArrowDown']],
      x: ['Robar, cambio de mano o colocar', ['KeyX']], z: ['Superpoder o turbo', ['KeyZ', 'KeyK']], c: ['Alley-oop, chutar o rematar', ['KeyC']], pass: ['Pasar', ['KeyV']], f: ['Chilena o saque por arriba', ['KeyF']],
      w: ['Portero arriba', ['KeyW']], s: ['Portero abajo', ['KeyS']], clip: ['Guardar un clip', ['KeyG']],
    },
    race: {
      gas: ['Acelerar', ['ArrowUp', 'KeyW']], brake: ['Frenar', ['ArrowDown', 'KeyS']], left: ['Izquierda', ['ArrowLeft', 'KeyA']], right: ['Derecha', ['ArrowRight', 'KeyD']],
      drift: ['Derrapar', ['Space']], nitro: ['Nitro', ['KeyZ', 'KeyX', 'ShiftLeft', 'ShiftRight']], back: ['Mirar atrás', ['KeyB']], cam: ['Cambiar cámara', ['KeyC']], reset: ['Volver a la pista', ['KeyR']], clip: ['Guardar un clip', ['KeyG']],
    },
    // Dos personas con el mismo teclado: una a cada lado.
    p1: { l: ['Izquierda', ['KeyA']], r: ['Derecha', ['KeyD']], u: ['Saltar o tirar', ['KeyW']], d: ['Amagar o defender', ['KeyS']], x: ['Robar, cambio de mano o colocar', ['KeyF']], c: ['Alley-oop, chutar o rematar', ['KeyR']], pass: ['Pasar', ['KeyE']], f: ['Chilena o saque por arriba', ['KeyT']], z: ['Superpoder o turbo', ['KeyQ']] },
    p2: { l: ['Izquierda', ['ArrowLeft']], r: ['Derecha', ['ArrowRight']], u: ['Saltar o tirar', ['ArrowUp']], d: ['Amagar o defender', ['ArrowDown']], x: ['Robar, cambio de mano o colocar', ['KeyK']], c: ['Alley-oop, chutar o rematar', ['KeyL']], pass: ['Pasar', ['KeyO']], f: ['Chilena o saque por arriba', ['KeyI']], z: ['Superpoder o turbo', ['KeyP']] },
  };
  const FAMILY = { ball: ['ball'], race: ['race'], p1: ['p1', 'p2'], p2: ['p1', 'p2'] }; // los que se usan a la vez no pueden repetir tecla
  // Teclas que hacen siempre lo mismo.
  const FIXED = /^(Escape|Enter|NumpadEnter|Tab|CapsLock|Meta\w+|OS\w+|ContextMenu|F\d+|(Digit|Numpad)[1-6]|Alt\w+|Control\w+|PrintScreen|Browser\w+|Audio\w+|Media\w+)$/;
  const NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Espacio', ShiftLeft: 'Mayús', ShiftRight: 'Mayús', Backspace: '⌫', Semicolon: 'Ñ', Comma: ',', Period: '.', Slash: '-', Minus: "'", Delete: 'Supr' };
  const BUTTONS = /^((basketball|football|volley|turbo):(pad|u|d|x|z|c|pass)|race:(left|right|nitro|drift|brake))$/, VIEWS = ['tall', 'wide'], MIN = 0.6, MAX = 1.7;

  // Zurdos: con el teclado te mueves con la izquierda (A y D) y los botones van a la derecha; en el móvil, todo al revés.
  const LEFTY = {
    ball: { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'], w: ['ArrowUp'], s: ['ArrowDown'], x: ['KeyJ'], c: ['KeyK'], z: ['KeyL'], pass: ['KeyO'], f: ['KeyI'] },
    race: { gas: ['KeyW'], brake: ['KeyS'], left: ['KeyA'], right: ['KeyD'], nitro: ['KeyL', 'KeyK'], drift: ['Space', 'KeyJ'], cam: ['KeyO'], back: ['KeyI'] },
  };
  const num = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
  const allowed = (code) => typeof code === 'string' && /^[A-Za-z]\w{0,24}$/.test(code) && !FIXED.test(code);
  function clean(raw) {
    const o = { keys: {}, names: {}, touch: { tall: {}, wide: {} }, solid: 1, lefty: false, was: null }; if (!raw || typeof raw !== 'object') return o;
    for (const set in SETS) for (const a in SETS[set]) { const l = raw.keys && raw.keys[set] && raw.keys[set][a]; if (Array.isArray(l) && l.length && l.every(allowed)) (o.keys[set] || (o.keys[set] = {}))[a] = [...new Set(l)].slice(0, 4); }
    for (const c in raw.names || {}) if (allowed(c) && typeof raw.names[c] === 'string' && raw.names[c].length === 1) o.names[c] = raw.names[c];
    for (const v of VIEWS) for (const b in (raw.touch && raw.touch[v]) || {}) { const p = raw.touch[v][b]; if (BUTTONS.test(b) && p) o.touch[v][b] = { x: num(p.x, -1, 1, 0), y: num(p.y, -1, 1, 0), s: num(p.s, MIN, MAX, 1) }; }
    o.solid = num(raw.solid, 0.25, 1, 1); if (raw.lefty === true) { o.lefty = true; o.was = raw.was ? clean({ keys: raw.was }).keys : null; } return o;
  }

  function create(store) {
    let now = clean(store && store.read()); const listeners = [];
    const changed = () => { if (store) store.write(now); listeners.forEach((f) => f()); };
    const keysOf = (set, a) => (now.keys[set] && now.keys[set][a]) || SETS[set][a][1];
    const map = (set) => { const m = {}; for (const a in SETS[set]) for (const k of keysOf(set, a)) if (!m[k]) m[k] = a; return m; };
    const cache = {}; listeners.push(() => { for (const k in cache) delete cache[k]; });
    const action = (set, code) => (cache[set] || (cache[set] = map(set)))[code];
    const name = (code) => now.names[code] || NAMES[code] || String(code).replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
    // Pone una tecla nueva. Si ya la usaba otra acción, esa se queda con la que se suelta: nunca queda nada sin tecla.
    function put(set, a, code, label) {
      if (!SETS[set] || !SETS[set][a]) return { ok: false, why: 'fixed' }; if (!allowed(code)) return { ok: false, why: 'fixed' };
      const mine = keysOf(set, a).slice(); let swap = null;
      for (const s of FAMILY[set]) for (const b in SETS[s]) {
        if ((s === set && b === a) || !keysOf(s, b).includes(code)) continue; const rest = keysOf(s, b).filter((k) => k !== code);
        (now.keys[s] || (now.keys[s] = {}))[b] = rest.length ? rest : mine.filter((k) => k !== code); if (!rest.length) swap = { set: s, a: b };
      }
      (now.keys[set] || (now.keys[set] = {}))[a] = [code]; if (typeof label === 'string' && label.length === 1 && label.trim()) now.names[code] = label.toUpperCase();
      changed(); return { ok: true, swap };
    }
    const resetKeys = (set) => { for (const s of set ? FAMILY[set] : Object.keys(SETS)) delete now.keys[s]; if (now.lefty) for (const s of set ? FAMILY[set] : Object.keys(LEFTY)) if (LEFTY[s]) now.keys[s] = JSON.parse(JSON.stringify(LEFTY[s])); changed(); };
    // Al quitarlo vuelven las teclas que hubiera antes.
    function setLefty(v) { v = !!v; if (v === now.lefty) return; if (v) { now.was = JSON.parse(JSON.stringify(now.keys)); for (const s in LEFTY) now.keys[s] = JSON.parse(JSON.stringify(LEFTY[s])); } else { const w = now.was || {}; for (const s in LEFTY) if (w[s]) now.keys[s] = w[s]; else delete now.keys[s]; now.was = null; } now.lefty = v; changed(); }
    const spot = (view, b) => now.touch[view][b] || { x: 0, y: 0, s: 1 };
    function place(view, b, p) { if (!VIEWS.includes(view) || !BUTTONS.test(b)) return; const o = Object.assign({}, spot(view, b), p), q = { x: num(o.x, -1, 1, 0), y: num(o.y, -1, 1, 0), s: num(o.s, MIN, MAX, 1) }; if (!q.x && !q.y && q.s === 1) delete now.touch[view][b]; else now.touch[view][b] = q; changed(); }
    return {
      put, resetKeys, setLefty, lefty: () => now.lefty, action, name, keysOf, spot, place, solid: () => now.solid, setSolid: (v) => { now.solid = num(v, 0.25, 1, 1); changed(); },
      resetTouch: (view, sport) => { for (const b in now.touch[view]) if (b.startsWith(sport + ':')) delete now.touch[view][b]; now.solid = 1; changed(); },
      onChange: (f) => listeners.push(f), touched: (set) => FAMILY[set].some((s) => now.keys[s] && Object.keys(now.keys[s]).length > 0),
      // Teclas de una acción para enseñarlas en pantalla.
      kbd: (set, ...list) => list.map((a) => [...new Set(keysOf(set, a).map(name))].map((n) => '<kbd translate="no">' + n.replace(/[&<>]/g, '') + '</kbd>').join(' ')).join(' '),
      first: (set, a) => name(keysOf(set, a)[0]),
    };
  }
  let api = { SETS, FAMILY, BUTTONS, MIN, MAX, clean, create, allowed };
  if (typeof window !== 'undefined' && window.localStorage) {
    const store = { read() { try { return JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) { return null; } }, write(v) { try { localStorage.setItem(SAVE, JSON.stringify(v)); } catch (e) { /* sin guardar */ } } };
    api = Object.assign(api, create(store));
  }
  return api;
});
