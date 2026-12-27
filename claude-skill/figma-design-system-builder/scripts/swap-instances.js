// SWAP INSTANCES (writes). Run via use_figma. Replaces look-alikes with instances and keeps their texts, images and links.
const MODE = "copy";               // "copy" = work on duplicated screens. "original" = only after the user approved the copy
const PAGE_ID = null;
const ROOT_IDS = ["REPLACE_ME"];   // the screens that hold the elements
const SWAPS = [{ node: "REPLACE_NODE", component: "REPLACE_COMPONENT" }];   // component = the variant with the same look
await figma.setCurrentPageAsync(PAGE_ID ? await figma.getNodeByIdAsync(PAGE_ID) : figma.root.children[0]);
const page = figma.currentPage;

const roots = []; for (const id of ROOT_IDS) { const n = await figma.getNodeByIdAsync(id); if (!n) return { error: `Screen ${id} not found. Nothing was changed.` }; roots.push(n); }
const idMap = new Map(), copies = [];
const pair = (a, b) => { idMap.set(a.id, b.id); if ('children' in a) a.children.forEach((c, i) => pair(c, b.children[i])); };
if (MODE === 'copy') {
  let x = page.children.reduce((m, c) => Math.max(m, c.x + c.width), 0) + 200;
  for (const r of roots) { const c = r.clone(); if (c.parent !== page) page.appendChild(c); c.name = r.name + ' / with components'; c.x = x; c.y = 0; x += c.width + 80; pair(r, c); copies.push(c); }
}
const scope = MODE === 'copy' ? copies : roots;
// Elements that prototype links point at would lose those links
const targets = new Set();
for (const n of page.findAll(x => 'reactions' in x && x.reactions && x.reactions.length > 0)) for (const r of n.reactions) for (const a of r.actions || [r.action]) if (a && a.destinationId) targets.add(a.destinationId);

const loaded = new Set();
const fontsOf = async t => { if (!t.characters.length) return; for (const s of t.getStyledTextSegments(['fontName'])) { const k = JSON.stringify(s.fontName); if (!loaded.has(k)) { await figma.loadFontAsync(s.fontName); loaded.add(k); } } };
const j = v => JSON.stringify(v === figma.mixed ? 'mixed' : v);
const visiblePaints = p => Array.isArray(p) ? p.filter(x => x.visible !== false) : p;
const refs = n => n.componentPropertyReferences || {};
const isImage = p => Array.isArray(p) && p.some(x => x.type === 'IMAGE');
async function carry(a, b, top, props, over) {   // a = original layer, b = the same layer in the instance
  if (a.type !== b.type && !top) throw new Error(`different layer at "${a.name}"`);
  if (!top && a.visible !== b.visible) { if (refs(b).visible) props[refs(b).visible] = a.visible; else b.visible = a.visible; }
  if (a.type === 'TEXT') {
    if (a.getStyledTextSegments(['fontName', 'fontSize', 'fills']).length > 1) throw new Error(`"${a.name}" has mixed text styling`);
    await fontsOf(a); await fontsOf(b);
    if (a.characters !== b.characters) { if (refs(b).characters) props[refs(b).characters] = a.characters; else b.characters = a.characters; }
  }
  if (a.type === 'INSTANCE') {
    const ma = await a.getMainComponentAsync(), mb = await b.getMainComponentAsync();
    if (ma && mb && ma.id !== mb.id) b.swapComponent(ma);
    const pa = a.componentProperties, pb = b.componentProperties, d = {};
    for (const k of Object.keys(pa)) if (pb[k] && pa[k].type !== 'VARIANT' && pa[k].value !== pb[k].value) d[k] = pa[k].value;
    if (Object.keys(d).length) b.setProperties(d);
  }
  if ('fills' in a && j(visiblePaints(a.fills)) !== j(visiblePaints(b.fills)) && a.fills !== figma.mixed) { b.fills = a.fills; if (!isImage(a.fills)) over.push(`fill of "${a.name}"`); }
  if ('children' in a) {
    if (a.children.length !== b.children.length) throw new Error(`"${a.name}" has ${a.children.length} layers, the component has ${b.children.length}`);
    for (let i = 0; i < a.children.length; i++) await carry(a.children[i], b.children[i], false, props, over);
  }
}
const CHECK = ['strokeWeight', 'cornerRadius', 'opacity', 'fontSize', 'fontName', 'itemSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];
const compare = (a, b, out, top) => {
  if (a.type === 'TEXT' && a.characters !== b.characters) out.push(`text of "${a.name}"`);
  if (!top && a.visible !== b.visible) out.push(`visibility of "${a.name}"`);
  for (const k of ['fills', 'strokes']) if (k in a && k in b && j(visiblePaints(a[k])) !== j(visiblePaints(b[k]))) out.push(`${k} of "${a.name}"`);
  for (const k of CHECK) if (k in a && k in b && !((k === 'strokeWeight') && !visiblePaints(a.strokes || []).length) && j(a[k]) !== j(b[k])) out.push(`${k} of "${a.name}"`);
  if ('children' in a) a.children.forEach((c, i) => b.children[i] && compare(c, b.children[i], out, false));
  return out;
};
const withLinks = n => [n, ...('findAll' in n ? n.findAll(() => true) : [])];
const swapped = [], kept = [];
for (const s of SWAPS) {
  const id = MODE === 'copy' ? idMap.get(s.node) : s.node;
  const old = id && await figma.getNodeByIdAsync(id), comp = await figma.getNodeByIdAsync(s.component);
  const keep = why => kept.push({ node: s.node, name: old ? old.name : undefined, why });
  if (!old || !scope.some(r => { for (let p = old.parent; p; p = p.parent) if (p === r || p.id === r.id) return true; return false; })) { keep('not inside the given screens'); continue; }
  if (!comp || comp.type !== 'COMPONENT') { keep('target is not a component or variant'); continue; }
  const source = await figma.getNodeByIdAsync(s.node);   // in a copy, links still point at the original
  if ([old, source].some(x => x && withLinks(x).some(n => targets.has(n.id)))) { keep('a prototype link points at it'); continue; }
  const parent = old.parent, index = parent.children.indexOf(old), auto = parent.layoutMode && parent.layoutMode !== 'NONE';
  const w = old.width, h = old.height, before = old.absoluteBoundingBox; let inst = null;
  try {
    inst = comp.createInstance(); parent.insertChild(index, inst); inst.name = old.name;
    const props = {}, over = []; await carry(old, inst, true, props, over); if (Object.keys(props).length) inst.setProperties(props);
    if (auto) {
      inst.layoutPositioning = old.layoutPositioning;
      if (old.layoutPositioning === 'ABSOLUTE') { inst.x = old.x; inst.y = old.y; }
    } else { inst.x = old.x; inst.y = old.y; }
    if ('constraints' in old && 'constraints' in inst && (!auto || old.layoutPositioning === 'ABSOLUTE')) inst.constraints = old.constraints;
    if (Math.abs(inst.width - w) > .5 || Math.abs(inst.height - h) > .5) inst.resize(w, h);
    for (const k of ['layoutSizingHorizontal', 'layoutSizingVertical']) if ('layoutMode' in old && old[k] && inst[k] !== old[k] && (auto || old[k] !== 'FILL')) inst[k] = old[k];
    old.visible = false;                         // measure as if it were gone
    const diff = compare(old, inst, [], true), after = inst.absoluteBoundingBox;
    if (Math.abs(inst.width - w) > 1 || Math.abs(inst.height - h) > 1) diff.push(`size ${Math.round(w)}x${Math.round(h)} → ${Math.round(inst.width)}x${Math.round(inst.height)}`);
    if (before && after && (Math.abs(before.x - after.x) > 1 || Math.abs(before.y - after.y) > 1)) diff.push('position');
    if (diff.length) throw new Error('would look different: ' + [...new Set(diff)].slice(0, 4).join(', '));
    const from = withLinks(old), to = withLinks(inst);
    for (let i = 0; i < from.length; i++) if (from[i].reactions && from[i].reactions.length && from[i].type !== 'INSTANCE') await to[i].setReactionsAsync(from[i].reactions.map(r => ({ trigger: r.trigger, actions: r.actions || [r.action] })));
    old.remove(); swapped.push({ node: s.node, instance: inst.id, ...(over.length ? { overrides: over } : {}) });
  } catch (e) { if (inst && !inst.removed) inst.remove(); old.visible = true; keep(e.message); }
}
return { mode: MODE, createdNodeIds: copies.map(c => c.id), copies: copies.map((c, i) => ({ id: c.id, name: c.name, of: roots[i].id })), swapped: swapped.length, withOverrides: swapped.filter(x => x.overrides).length, instances: swapped, kept };
