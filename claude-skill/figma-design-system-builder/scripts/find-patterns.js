// FIND PATTERNS (read-only). Run via use_figma. Repeated elements that are not components yet.
const ROOT_IDS = ["REPLACE_ME"];   // screens or sections to scan
const PAGE_ID = null;              // set when they are not on the first page
const MIN_COUNT = 2;               // how often something must appear
const MAX_BYTES = 18000;           // use_figma output is capped at about 20 KB
await figma.setCurrentPageAsync(PAGE_ID ? await figma.getNodeByIdAsync(PAGE_ID) : figma.root.children[0]);
const SKIP = /mockup|status ?bar|logo|illustration|keyboard|home indicator|notch/i;
const BOXES = ['FRAME', 'GROUP'];
const plain = v => v === figma.mixed ? 'mixed' : v;
const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const paint = p => !Array.isArray(p) ? 'mixed' : p.filter(x => x.visible !== false).map(x => x.type !== 'SOLID' ? x.type
  : (x.boundVariables && x.boundVariables.color ? 'var:' + x.boundVariables.color.id : hex(x.color)) + (x.opacity !== undefined && x.opacity < 1 ? '@' + Math.round(x.opacity * 100) : '')).join('+') || 'none';

const shape = new Map();   // structure only: same shape = same kind of element
const shapeOf = n => { if (!shape.has(n.id)) shape.set(n.id, n.type === 'INSTANCE' ? 'I' : !('children' in n) ? n.type[0] + n.type.length
  : `${n.type}:${n.layoutMode || ''}(${n.children.map(shapeOf).join(',')})`); return shape.get(n.id); };
const size = n => 'children' in n && n.type !== 'INSTANCE' ? n.children.reduce((s, c) => s + size(c), 1) : 1;
const drawn = n => n.type !== 'INSTANCE' && 'children' in n ? n.children.some(drawn) : n.type === 'TEXT' || n.type === 'INSTANCE' || n.type === 'VECTOR' || n.type === 'BOOLEAN_OPERATION' || (Array.isArray(n.fills) && n.fills.some(f => f.type === 'IMAGE'));
// Look of an element, without texts, images and outer width: every difference here means another variant
const look = (n, path, out) => {
  const put = (k, v) => { if (v !== undefined && v !== null && v !== '' && v !== 0) out[`${path || 'root'} ${k}`] = v; };
  if (n.visible === false) put('hidden', true);
  if ('fills' in n) put(n.type === 'TEXT' ? 'text color' : 'fill', paint(n.fills)); if ('strokes' in n && n.strokes.length) { put('stroke', paint(n.strokes)); put('stroke width', plain(n.strokeWeight)); }
  if ('cornerRadius' in n) put('radius', plain(n.cornerRadius) === 'mixed' ? [n.topLeftRadius, n.topRightRadius, n.bottomRightRadius, n.bottomLeftRadius].join('/') : n.cornerRadius);
  if ('opacity' in n && n.opacity < 1) put('opacity', Math.round(n.opacity * 100));
  if (n.layoutMode && n.layoutMode !== 'NONE') { put('padding', [n.paddingTop, n.paddingRight, n.paddingBottom, n.paddingLeft].join('/')); put('gap', n.itemSpacing); }
  if (n.type === 'TEXT') put('font', [n.fontName === figma.mixed ? 'mixed' : n.fontName.family + ' ' + n.fontName.style, plain(n.fontSize)].join(' '));
  if (n.effects && n.effects.some(e => e.visible !== false)) put('effect', n.effects.filter(e => e.visible !== false).map(e => e.type).join('+'));
  if (n.type !== 'INSTANCE' && 'children' in n) n.children.forEach((c, i) => look(c, path ? path + '.' + i : '' + i, out));
  return out;
};
const slots = (n, path, out) => { if (n.type === 'TEXT') out.push([path, n.name, n.characters]); else if (n.type !== 'INSTANCE' && 'children' in n) n.children.forEach((c, i) => slots(c, path ? path + '.' + i : '' + i, out)); return out; };

const found = new Map(), missing = []; let scanned = 0;
const visit = (n, screen, top) => {
  scanned++;
  if (n.visible === false || SKIP.test(n.name) || ['INSTANCE', 'COMPONENT', 'COMPONENT_SET'].includes(n.type) || !('children' in n)) return;
  if (!top && BOXES.includes(n.type) && n.children.length && drawn(n) && n.width >= 8 && n.height >= 8) {
    const k = shapeOf(n); if (!found.has(k)) found.set(k, []); found.get(k).push({ n, screen });
  }
  n.children.forEach(c => visit(c, screen, false));
};
for (const id of ROOT_IDS) { const n = await figma.getNodeByIdAsync(id); n ? visit(n, n, true) : missing.push(id); }

const local = new Map();   // components that already have this shape
for (const c of figma.currentPage.findAllWithCriteria({ types: ['COMPONENT'] })) { const k = `(${c.children.map(shapeOf).join(',')})`; if (!local.has(k)) local.set(k, { id: c.id, name: c.parent.type === 'COMPONENT_SET' ? c.parent.name : c.name }); }

const groups = [], member = new Map();
for (const [k, list] of found) if (list.length >= MIN_COUNT) { const g = { k, list }; groups.push(g); list.forEach(m => member.set(m.n.id, g)); }
const result = [];
for (const g of groups) {
  const nodes = g.list.map(m => m.n);
  // Every copy sits inside one other repeated element, once each: it is a part, not a component of its own
  const parents = nodes.map(n => { for (let p = n.parent; p; p = p.parent) if (member.has(p.id)) return p; return null; });
  const part = parents.every(Boolean) && new Set(parents.map(p => p.id)).size === nodes.length && new Set(parents.map(p => member.get(p.id))).size === 1;
  if (part) continue;
  const looks = new Map();
  for (const n of nodes) { const l = look(n, '', {}), s = JSON.stringify(l); if (!looks.has(s)) looks.set(s, { l, ids: [], w: new Set(), h: new Set() }); const e = looks.get(s); e.ids.push(n.id); e.w.add(Math.round(n.width)); e.h.add(Math.round(n.height)); }
  const byUse = [...looks.values()].sort((a, b) => b.ids.length - a.ids.length), main = byUse[0];
  const text = slots(nodes[0], '', []).map(([path, name]) => { const all = [...new Set(nodes.map(n => slots(n, '', []).find(s => s[0] === path)[2]))]; return { path, layer: name, varies: all.length > 1, samples: all.slice(0, 3).map(s => s.slice(0, 30)) }; });
  const names = {}; nodes.forEach(n => { names[n.name] = (names[n.name] || 0) + 1; });
  const tail = g.k.slice(g.k.indexOf('('));
  result.push({
    name: Object.entries(names).sort((a, b) => b[1] - a[1])[0][0], count: nodes.length, screens: new Set(g.list.map(m => m.screen.id)).size, layers: size(nodes[0]),
    autoLayout: !!nodes[0].layoutMode && nodes[0].layoutMode !== 'NONE', ...(local.has(tail) ? { alreadyExists: local.get(tail) } : {}),
    looks: byUse.slice(0, 8).map(e => ({ count: e.ids.length, ids: e.ids.slice(0, 40), width: [...e.w].slice(0, 5), height: [...e.h].slice(0, 5),
      ...(e === main ? {} : { differs: Object.fromEntries([...new Set([...Object.keys(main.l), ...Object.keys(e.l)])].filter(p => main.l[p] !== e.l[p]).slice(0, 8).map(p => [p, `${main.l[p] === undefined ? 'none' : main.l[p]} → ${e.l[p] === undefined ? 'none' : e.l[p]}`])) }) })),
    looksTotal: byUse.length, texts: text.slice(0, 12),
  });
}
result.sort((a, b) => b.count * b.layers - a.count * a.layers);
const out = { scanned, missing, groups: [], notShown: 0 };
for (const r of result) { out.groups.push(r); if (JSON.stringify(out).length > MAX_BYTES) { out.groups.pop(); out.notShown = result.length - out.groups.length; break; } }
return out;
