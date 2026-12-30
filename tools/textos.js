// Saca los textos visibles del juego y dice cuáles no tienen traducción en public/en.js.
// Uso: node --expose-internals tools/textos.js [--todos]      ({} = hueco con un valor, # = número)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), acorn = require('internal/deps/acorn/acorn/dist/acorn');
const SKIP = new Set(['en.js', 'i18n.js', 'sw.js', 'race-gl.js', 'race-mesh.js', 'replay.js', 'lineup.js', 'hero-art.js', 'boss-art.js', 'season-art.js']);
const files = fs.readdirSync(path.join(root, 'public')).filter((f) => f.endsWith('.js') && !SKIP.has(f)).map((f) => 'public/' + f).concat(['server.js', 'accounts.js', 'clones.js', 'tracks.js', 'clips.js', 'ideas.js', 'laps.js', 'showcase.js', 'clans.js', 'gifts.js']);
const HOLE = '\u0001', found = new Map(), NOCALL = /^(\$|\$\$|querySelector|querySelectorAll|closest|matches|add|remove|toggle|contains|addEventListener|removeEventListener|getContext|createElement|matchMedia|setAttribute|getItem|setItem|removeItem|require|getExtension|RegExp|error|warn|log|createElementNS|getAttribute|setProperty|localeCompare|split|includes|startsWith|endsWith|indexOf|hasOwnProperty|event|dispatchEvent|sfx|store|run|getPropertyValue|Set)$/, NOPROP = /^(font|fillStyle|strokeStyle|className|cssText|key|code|id|type|href|src|transform|filter|lineCap|textAlign|cat|slot|kind|method|charset|color|d|cls)$/;
function put(s, file) {
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/\s+/g, ' ').trim().replace(/\u0001/g, '{}').replace(/(\{\})+/g, '{}').replace(/\d+/g, '#').trim(); const bare = s.replace(/\{\}/g, ' ').trim();
  if (!/[a-záéíóúñ]{2}/i.test(bare) || /^[a-z0-9_.:#\-/]+$/.test(bare) || /[{};]|=>|^[.#]\w|^--|https?:|\w=\w|rgba?\(|px\b|^[MLQCZ]\s?-?#/.test(bare) || /^[a-z]+([A-Z][a-z]*)+$/.test(bare) || /^[A-Z][a-z]+[A-Z]\w*$/.test(bare) || (/^[a-z][a-z0-9 _:-]*$/.test(bare) && !/ (de|la|el|en|con|por|a|al|y|los|las|del|que|un|una|tu|más|sin|para)\b/.test(' ' + bare) && !/[áéíóúñ]/.test(bare) && !(s.includes('{}') && / /.test(s)))) return;
  if (!found.has(s)) found.set(s, file);
}
function text(raw, file) {
  for (const m of raw.matchAll(/(?:title|aria-label|placeholder|alt|data-tip|label)="([^"<>]*)"/g)) put(m[1], file);
  for (const p of raw.replace(/^[^<>]*">|^[^<>]*"\s*>/, '').split(/<[^>]*>|<[^>]*$/)) for (const q of p.split('\n')) put(q, file);
}
function parts(n) { if (n.type === 'Literal') return typeof n.value === 'string' ? [n.value] : [HOLE]; if (n.type === 'TemplateLiteral') return n.quasis.flatMap((q, i) => (i < n.expressions.length ? [q.value.cooked, ...parts(n.expressions[i])] : [q.value.cooked])); if (n.type === 'BinaryExpression' && n.operator === '+') return [...parts(n.left), ...parts(n.right)]; return [n]; }
function walk(n, file) {
  if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach((x) => walk(x, file)); return; } if (!n.type) return;
  if (n.type === 'Literal' ? typeof n.value === 'string' : n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && n.operator === '+')) { const ps = parts(n); if (ps.some((p) => typeof p === 'string')) text(ps.map((p) => (typeof p === 'string' ? p : HOLE)).join(''), file); ps.forEach((p) => { if (typeof p !== 'string') { if (p === n) Object.values(p).forEach((v) => walk(v, file)); else walk(p, file); } }); return; }
  if (n.type === 'CallExpression' || n.type === 'NewExpression') { const c = n.callee, name = c.type === 'Identifier' ? c.name : c.property && c.property.name; walk(c, file); if (NOCALL.test(name || '')) n.arguments.forEach((a) => { if (a.type !== 'Literal' && a.type !== 'TemplateLiteral' && a.type !== 'BinaryExpression') walk(a, file); }); else walk(n.arguments, file); return; }
  if (n.type === 'Property') { if (n.computed) walk(n.key, file); if (!(NOPROP.test(n.key.name || n.key.value || '') && n.value.type !== 'ObjectExpression' && !/Function/.test(n.value.type))) walk(n.value, file); return; }
  if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && NOPROP.test(n.left.property.name || '')) return;
  if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) { for (const x of [n.left, n.right]) if (x.type !== 'Literal') walk(x, file); return; }
  if (n.type === 'SwitchCase') { walk(n.consequent, file); return; }
  if (n.type === 'MemberExpression') { walk(n.object, file); if (n.computed && n.property.type !== 'Literal') walk(n.property, file); return; }
  for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k], file);
}
for (const f of files) walk(acorn.parse(fs.readFileSync(path.join(root, f), 'utf8'), { ecmaVersion: 'latest', allowReturnOutsideFunction: true }), f);
text(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g, ' ').replace(/ (?:value|class|id)="[^"]*"/g, ''), 'index.html');
if (require.main === module) {
  let en = {}; try { en = require('../public/en.js').words; } catch (e) { /* todavía no hay */ }
  const list = [...found].filter(([s]) => process.argv.includes('--todos') || !(s in en)); let last = ''; for (const [s, f] of list) { if (f !== last) { console.log('=== ' + f); last = f; } console.log(s); } console.error(list.length + ' de ' + found.size + ', ' + list.reduce((n, x) => n + x[0].length, 0) + ' letras');
}
