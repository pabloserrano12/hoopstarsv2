// Sistema de iconos propio (SVG de trazo, 24x24). Sustituye a los emojis de todo el juego:
// Icons.svg('ball') devuelve el dibujo; Icons.sweep(el) cambia cualquier emoji de la interfaz por su icono.
(function (root) {
  const P = {
    ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 2.6 3 10.2 0 12.8M18.4 5.6c-3 2.6-3 10.2 0 12.8"/>',
    buggy: '<circle cx="17.500" cy="6" r="3.800"/><g transform="rotate(-24 9 16)"><path d="M1.500 16.500V14l4-1 2-3h4l2 3 4 1v2.500z"/><circle cx="5.500" cy="18" r="2"/><circle cx="13.500" cy="18" r="2"/></g>',
    volley: '<circle cx="12" cy="12" r="9"/><path d="M12 12c0-4 2-7 5-8M12 12c3.500 2 7 1.800 9-.8M12 12c-3.500 2-5 5.200-4.200 8.200M8.500 3.700c-2 3-2 7 0 9.800M20.400 15.300c-3.600.5-7-1-8.700-4M5.500 18.200c1-3.600 3.500-6 6.800-6.200"/>',
    soccer: '<circle cx="12" cy="12" r="9"/><path d="M12 8.2l3.4 2.5-1.3 4h-4.2l-1.3-4zM12 8.2V3.2M15.4 10.7l4.6-1.5M14.1 14.7l2.9 3.9M9.9 14.7l-2.9 3.9M8.6 10.7L4 9.2"/>',
    racecar: '<path d="M3 16.500v-3.200l3-1.300 3-4.200h6.200l3 4.200 2.800 1.300v3.200M9.700 16.500h4.600M6 12h12"/><circle cx="7" cy="16.800" r="2.300"/><circle cx="17" cy="16.800" r="2.300"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3M12 15v2.4"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.6"/><path d="M12 9.2v5.6M10.2 10.6h2.9a1.2 1.2 0 010 2.4h-2.2"/>',
    trophy: '<path d="M7.5 4h9v5.2a4.5 4.5 0 01-9 0zM7.5 6H4.6c0 3 1.4 4.6 3.4 5M16.5 6h2.9c0 3-1.4 4.6-3.4 5M12 13.7V18M8.4 20.2h7.2M9.6 18h4.8"/>',
    medal: '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.6 9.7L6.2 3.5h3.9l1.9 4M15.4 9.7l2.4-6.2h-3.9L12 7.5M12 12v5"/>',
    crown: '<path d="M3.5 18.5l-1-11 5.2 4.2L12 5l4.3 6.7 5.2-4.2-1 11zM6 21h12"/>',
    star: '<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.6l6.1-.8z"/>',
    bolt: '<path d="M13.4 2.8L5.2 13.4h5.5l-1.1 7.8 8.2-10.6h-5.5z"/>',
    shield: '<path d="M12 3l7.5 2.7v5.9c0 4.6-3.1 8.3-7.5 9.9-4.4-1.6-7.5-5.3-7.5-9.9V5.7z"/><path d="M8.6 12l2.4 2.4 4.4-4.8"/>',
    shirt: '<path d="M8.2 3.5L3 6.4l2 4.4 2.2-1V20.5h9.6V9.8l2.2 1 2-4.4-5.2-2.9a4 4 0 01-7.6 0z"/>',
    shoe: '<path d="M3 16.5V8.2l4.4 1.4c.9 1.8 2.3 2.7 4.3 2.9l5.6 1c2.3.4 3.7 1.3 3.7 3z"/><path d="M3 16.5h18M8 11.2l1.2-1.8M10.8 12l1.2-1.8"/>',
    stadium: '<ellipse cx="12" cy="8.5" rx="8.5" ry="3.5"/><path d="M3.5 8.5v7c0 2 3.8 3.5 8.5 3.5s8.5-1.5 8.5-3.5v-7M8 11.5v7M16 11.5v7M12 12v7.2"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3.2M8.6 21.2h6.8"/>',
    soundOn: '<path d="M4 9.5h3.6L12.5 5v14l-4.9-4.5H4z"/><path d="M16 9.3a4 4 0 010 5.4M18.6 6.8a7.6 7.6 0 010 10.4"/>',
    soundOff: '<path d="M4 9.5h3.6L12.5 5v14l-4.9-4.5H4z"/><path d="M16.4 9.6l4.6 4.8M21 9.6l-4.6 4.8"/>',
    shuffle: '<path d="M3 7h3.2c3.6 0 5 10 8.8 10H21M3 17h3.2c1.7 0 2.9-2.2 3.9-4.4M13.2 8.4C14 7.6 14.8 7 15.2 7H21M18.4 4l2.8 3-2.8 3M18.4 14l2.8 3-2.8 3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.8 3 15.2 0 18M12 3c-3 2.8-3 15.2 0 18"/>',
    palette: '<path d="M12 3a9 9 0 100 18c1.5 0 2.1-1 1.6-2.2-.6-1.4.1-2.8 1.7-2.8H18a3 3 0 003-3C21 6.8 17 3 12 3z"/><circle cx="7.6" cy="11" r="1.1"/><circle cx="10.4" cy="7.2" r="1.1"/><circle cx="15" cy="7.8" r="1.1"/>',
    bag: '<path d="M5 8h14l-1 12.5H6zM8.6 8V6.6a3.4 3.4 0 016.8 0V8"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    person: '<circle cx="12" cy="7.6" r="4"/><path d="M4.2 20.5c.6-4.2 3.6-6.4 7.8-6.4s7.2 2.2 7.8 6.4"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    sparkle: '<path d="M12 3l1.9 6.1L20 11l-6.1 1.9L12 19l-1.9-6.1L4 11l6.1-1.9zM19 3.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    flame: '<path d="M12 21c-4 0-6.5-2.7-6.5-6.2 0-3 2-4.8 3.4-6.8.5 1.3 1.2 2 2 2.4C10.6 7.4 11.4 4.6 13 3c.3 3.4 5.5 5.6 5.5 11.4 0 3.8-2.6 6.6-6.5 6.6z"/><path d="M12 21c-1.8 0-2.9-1.2-2.9-2.8 0-1.6 1.2-2.4 2.9-4.2 1.7 1.8 2.9 2.6 2.9 4.2 0 1.6-1.1 2.8-2.9 2.8z"/>',
    snow: '<path d="M12 2.5v19M4 7.2l16 9.6M20 7.2L4 16.8M9.4 4.4L12 6.8l2.6-2.4M9.4 19.6L12 17.2l2.6 2.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>',
    cloud: '<path d="M7 18.5a4.2 4.2 0 01-.6-8.4A5.5 5.5 0 0117 9.2a4.7 4.7 0 01.3 9.3z"/>',
    gem: '<path d="M6.5 4h11l4 5.2L12 21 2.5 9.2zM2.5 9.2h19M9 4l-2 5.2L12 21M15 4l2 5.2L12 21"/>',
    ring: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4"/>',
    cap: '<path d="M4 15a8 8 0 0116 0zM2.8 15h18.4M8 7.6c1.2-2.7 6.8-2.7 8 0"/>',
    glasses: '<circle cx="7" cy="14" r="3.6"/><circle cx="17" cy="14" r="3.6"/><path d="M10.6 13.4a3 3 0 012.8 0M3.4 13.6L4.5 7M20.6 13.6L19.5 7"/>',
    beard: '<path d="M5 8c0-3 3-5 7-5s7 2 7 5v3c0 5.5-3 9-7 9s-7-3.5-7-9zM8.5 14.5c1.2 1 2.2 1.2 3.5 1.200s2.3-.2 3.5-1.2"/>',
    face: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".7"/><circle cx="15" cy="10" r=".7"/><path d="M8.5 14.5c2 2 5 2 7 0"/>',
    shorts: '<path d="M5 4h14l1.5 15.500h-6L12 11l-2.5 8.500h-6z"/><path d="M5 7.500h14"/>',
    flag: '<path d="M5.5 21V3.500M5.5 4.500h12.500l-2.6 4 2.6 4H5.5"/>',
    megaphone: '<path d="M4 10v4h3l8 4.500v-13L7 10zM18 9.500a4 4 0 010 5M7 14l1.2 5h2.500L10 15.5"/>',
    hands: '<path d="M7 13V6.500a1.5 1.5 0 013 0V11M10 11V5a1.5 1.5 0 013 0v6M13 11V6a1.5 1.5 0 013 0v6M16 12V9a1.5 1.5 0 013 0v5c0 4-2.5 7-6.5 7C9 21 7 19 5 15.500l-1-2a1.5 1.5 0 012.6-1.500z"/>',
    dna: '<path d="M7 3c0 6 10 6 10 12v6M17 3c0 6-10 6-10 12v6M8.2 6.500h7.600M8.2 17.500h7.600M7 12h10"/>',
    planet: '<circle cx="12" cy="12" r="5.5"/><path d="M3 15.500c-.8-2.6 3-6.6 9-8.200s10.3-.2 9 2.600c-1.3 2.6-5.5 5.3-10 6.4-4.5 1-7.3.8-8-.8z" transform="rotate(-12 12 12)"/>',
    spiral: '<path d="M12 12.500a1 1 0 112 0 3 3 0 11-4-3 5 5 0 117 4 7 7 0 11-9.5-6.5"/>',
    arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    close: '<path d="M5.5 5.500l13 13M18.5 5.500l-13 13"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    shoeSole: '<path d="M3 16.500V8.200l4.4 1.400c.9 1.8 2.3 2.7 4.3 2.900l5.6 1c2.3.4 3.7 1.3 3.7 3z"/>',
    arrowL: '<g transform="rotate(180 12 12)"><path d="M4 12h15M13 6l6 6-6 6"/></g>',
    arrowU: '<g transform="rotate(-90 12 12)"><path d="M4 12h15M13 6l6 6-6 6"/></g>',
    arrowD: '<g transform="rotate(90 12 12)"><path d="M4 12h15M13 6l6 6-6 6"/></g>',
    pad: '<path d="M7.500 7h9a5 5 0 014.900 4l.9 4.600a2.600 2.600 0 01-4.600 2L15.500 15h-7l-2.200 2.600a2.600 2.600 0 01-4.600-2L2.600 11a5 5 0 014.900-4zM8.200 9.500v3.400M6.500 11.200h3.400"/><circle cx="15" cy="12.300" r="1"/><circle cx="17.400" cy="10" r="1"/>',
    monster: '<path d="M5 20v-9a7 7 0 0114 0v9l-2.300-1.800L14.300 20 12 18.200 9.700 20l-2.400-1.800zM6.500 6L4 3M17.500 6L20 3M9 15h6"/><circle cx="9.300" cy="10.800" r="1.200"/><circle cx="14.700" cy="10.800" r="1.200"/>',
    tools: '<path d="M14.500 6.500a4.500 4.500 0 016-3.300l-2.700 2.700.4 2.300 2.300.4 2.300-2.300a4.500 4.500 0 01-6 5.200L8 20.300a2.500 2.500 0 01-3.600-3.600l8.800-8.800"/>',
    save: '<path d="M4 4h12.500L20 7.500V20H4zM8 4v5h7V4M7.500 20v-6h9v6"/>',
    hat: '<path d="M12 5L2 9.500 12 14l10-4.500zM6 11.500V16c3 2.600 9 2.600 12 0v-4.500M22 9.500V15"/>',
    gear: '<path d="M9.93 5.31L10.17 2.47L13.83 2.47L14.07 5.31L15.27 5.81L17.44 3.97L20.03 6.56L18.19 8.73L18.69 9.93L21.53 10.17L21.53 13.83L18.69 14.07L18.19 15.27L20.03 17.44L17.44 20.03L15.27 18.19L14.07 18.69L13.83 21.53L10.17 21.53L9.93 18.69L8.73 18.19L6.56 20.03L3.97 17.44L5.81 15.27L5.31 14.07L2.47 13.83L2.47 10.17L5.31 9.93L5.81 8.73L3.97 6.56L6.56 3.97L8.73 5.81z" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.100"/>',
    film: '<path d="M3.500 10.500h17V19a1.500 1.500 0 01-1.500 1.500H5A1.500 1.500 0 013.500 19zM3.500 10.500l-.7-3.400 16.600-3.600.7 3.400zM7.600 9.600l1.600-4.300M12.600 8.500l1.600-4.300M10.500 13.200l4 2.400-4 2.400z"/>',
    rewind: '<path d="M11.500 6v12L3.500 12zM20.500 6v12l-8-6z"/>',
    pencil: '<path d="M4 20l1-4.500L16.500 4a1.800 1.800 0 012.600 0l.9.9a1.800 1.800 0 010 2.600L8.500 19zM14 6.500l3.500 3.500"/>',
    gift: '<path d="M4.500 11.500h15V20h-15zM3 7.500h18v4H3zM12 7.500V20M12 7.500C9 7.500 6.800 6.600 7 4.800 7.300 2.800 10.800 3 12 7.500zM12 7.500c3 0 5.200-.9 5-2.700-.3-2-3.800-1.800-5 2.700z"/>',
    keys: '<rect x="2.500" y="6" width="19" height="12.500" rx="2.500"/><path d="M6 10h.1M10 10h.1M14 10h.1M18 10h.1M6 13h.1M18 13h.1M10 13h4M8 15.800h8"/>',
    camera: '<path d="M3 8.500A1.500 1.500 0 014.500 7H8l1.500-2.500h5L16 7h3.500A1.500 1.500 0 0121 8.500V18a1.500 1.500 0 01-1.500 1.500h-15A1.500 1.500 0 013 18z"/><circle cx="12" cy="13" r="3.800"/>',
    bell: '<path d="M6 16.500V11a6 6 0 0112 0v5.500l1.800 2H4.200zM10 21h4M12 5V3"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M8.500 8.500h.1M15.500 8.500h.1M12 12h.1M8.500 15.500h.1M15.500 15.500h.1" stroke-width="2.800"/>',
    warn: '<path d="M12 3.500L22 20H2zM12 10v4.500M12 17.300v.2"/>',
    phone: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M10.500 18.500h3"/>',
    search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M9.500 2.500h5"/>',
    heart: '<path d="M12 20.500C5 15.500 3 12 3 8.800A4.600 4.600 0 0112 7a4.600 4.600 0 019 1.800c0 3.200-2 6.700-9 11.700z"/>',
    again: '<path d="M4 12a8 8 0 0113.800-5.500L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 01-13.800 5.500L4 15.500M4 20v-4.500h4.500"/>',
    trash: '<path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500l1 14h10l1-14M10 10.500v6M14 10.500v6"/>',
    full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    dot: '<circle cx="12" cy="12" r="7" fill="currentColor" stroke="none"/>'
  };
  const DOT = { '🔵': '#3d7bff', '🟢': '#35c46a', '🟡': '#f6c23e', '🟤': '#8a5a3a', '🟠': '#ff8a2a', '🟫': '#7a4b2a', '🩷': '#ff7aa8', '🤍': '#f4f6fb', '🔴': '#ee4444', '🟣': '#9a5cff', '⭕': '#ff4d4d' };
  const MAP = {
    '🎁': 'gift', '⌨': 'keys', '📷': 'camera', '📸': 'camera', '🔔': 'bell', '🎲': 'dice', '⚠': 'warn', '📱': 'phone', '📲': 'phone', '🔎': 'search', '⏱': 'clock', '⏰': 'clock', '⏳': 'clock',
    '❤': 'heart', '🔁': 'again', '🔄': 'again', '🗑': 'trash', '⛶': 'full', '✅': 'check', '😀': 'face',
    '🎬': 'film', '🏀': 'ball', '⚽': 'soccer', '🏐': 'volley', '🚙': 'buggy', '🏎': 'racecar', '🏎️': 'racecar', '🔒': 'lock', '✓': 'check', '✔': 'check', '🪙': 'coin', '🏆': 'trophy', '🥇': 'medal', '🥈': 'medal', '🥉': 'medal',
    '👑': 'crown', '★': 'star', '⭐': 'star', '🌟': 'star', '⚡': 'bolt', '🛡': 'shield', '⛉': 'shield', '👕': 'shirt', '👟': 'shoe', '🏟': 'stadium',
    '🎙': 'mic', '🔊': 'soundOn', '🔇': 'soundOff', '🔀': 'shuffle', '🌐': 'globe', '🎮': 'pad', '🎨': 'palette', '🛍': 'bag', '🔗': 'link', '👤': 'person',
    '👁': 'eye', '✨': 'sparkle', '✦': 'sparkle', '🔥': 'flame', '❄': 'snow', '🌙': 'moon', '☁': 'cloud', '💎': 'gem', '💠': 'gem', '🔆': 'sparkle',
    '🧢': 'cap', '🕶': 'glasses', '🧔': 'beard', '🙂': 'face', '🩳': 'shorts', '🚩': 'flag', '📣': 'megaphone', '🙌': 'hands', '🧬': 'dna', '🪐': 'planet',
    '🌀': 'spiral', '🌌': 'planet', '🌃': 'stadium', '➜': 'arrow', '→': 'arrow', '←': 'arrowL', '↑': 'arrowU', '↓': 'arrowD', '⬇': 'arrowD', '▶': 'arrow', '✕': 'close', '☰': 'menu', '⬆': 'up', '🎚': 'sparkle', '💈': 'ring', '🐯': 'face',
    '🪣': 'bag', '🧈': 'ring', '🪄': 'sparkle', '🍳': 'ring', '🕸': 'ring', '💦': 'cloud', '🤖': 'face', '🪽': 'cloud', '🧍': 'person', '👾': 'monster', '🛠': 'tools', '💾': 'save', '🎓': 'hat', '👋': 'hands', '👥': 'person', '✋': 'hands', '🎯': 'ring', '⚙': 'gear'
  };
  function key(ch) { return ch.replace(/\uFE0F/g, ''); }
  function svg(name, o) {
    o = o || {};
    const body = P[name] || P.ring;
    return '<svg class="ico' + (o.cls ? ' ' + o.cls : '') + '" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"' + (o.style ? ' style="' + o.style + '"' : '') + ' aria-hidden="true">' + body + '</svg>';
  }
  function fromEmoji(ch) {
    const k = key(ch);
    if (DOT[k]) return '<svg class="ico" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="' + DOT[k] + '" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/></svg>';
    return MAP[k] ? svg(MAP[k]) : ch; // sin icono propio se queda el emoji
  }
  const RE = /[\u2190-\u21ff\u2600-\u27bf\u2b00-\u2bff\u2300-\u23ff\u{1F000}-\u{1FAFF}]\uFE0F?/gu;
  const HAS = new RegExp(RE.source, 'u');
  function stripText(s) { return String(s).replace(RE, '').replace(/\s{2,}/g, ' ').trim(); }
  function sweep(el) {
    if (!el) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    const hits = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const par = n.parentNode && n.parentNode.nodeName;
      if (par === 'SCRIPT' || par === 'STYLE' || par === 'TEXTAREA' || par === 'TITLE' || par === 'OPTION' || (n.parentNode && n.parentNode.closest('.ico-wrap, .real-emoji'))) continue;
      if (HAS.test(n.nodeValue)) hits.push(n);
    }
    for (const n of hits) {
      const span = document.createElement('span'); span.className = 'ico-wrap';
      span.innerHTML = n.nodeValue.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(RE, (m) => fromEmoji(m));
      n.parentNode.replaceChild(span, n);
    }
    if (el.querySelectorAll) {
      el.querySelectorAll('[placeholder],[title],[aria-label],option').forEach((x) => {
        for (const a of ['placeholder', 'title', 'aria-label']) { const v = x.getAttribute && x.getAttribute(a); if (v && HAS.test(v)) x.setAttribute(a, stripText(v)); }
        if (x.nodeName === 'OPTION' && HAS.test(x.textContent)) x.textContent = stripText(x.textContent);
      });
    }
  }
  // Dibujo en canvas: el icono se rasteriza una vez (SVG -> imagen) y se cachea por nombre y color.
  const cache = {};
  function img(name, color, w) {
    const k = name + '|' + color + '|' + w;
    if (cache[k]) return cache[k];
    const body = P[name] || P.ring;
    const s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 28 28" width="112" height="112" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round">' + body.replace(/fill="currentColor"/g, 'fill="' + color + '"') + '</svg>';
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    return (cache[k] = im);
  }
  function draw(ctx, text, x, y, size, color) {
    const k = key(String(text));
    const name = MAP[k] || (DOT[k] ? 'dot' : (k.length <= 2 && HAS.test(k) ? 'ring' : null));
    if (!name) return false;
    const col = DOT[k] || color || '#fff';
    const o = img(name, 'rgba(0,0,0,.72)', 3.8), f = img(name, col, 1.9), d = size * 1.16;
    if (o.complete && o.naturalWidth) ctx.drawImage(o, x - d / 2, y - d / 2, d, d);
    if (f.complete && f.naturalWidth) ctx.drawImage(f, x - d / 2, y - d / 2, d, d);
    return true;
  }
  let queued = false;
  function start() {
    sweep(document.body);
    new MutationObserver(() => {
      if (queued) return; queued = true;
      requestAnimationFrame(() => { queued = false; sweep(document.body); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  root.Icons = { draw, svg, fromEmoji, sweep, stripText, names: Object.keys(P) };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
