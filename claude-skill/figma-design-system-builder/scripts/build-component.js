// BUILD COMPONENT (writes one new frame, originals are not touched). Run via use_figma after the plan was approved.
const PAGE_ID = null;              // page of the sources; null = first page
const NAME = "Button";
const DESCRIPTION = "";
// One entry per variant; the first is the default. "from" is a node ID from find-patterns.js.
const VARIANTS = [{ from: "REPLACE_ME", props: { Type: "Primary", State: "Default" } }];
// Paths come from find-patterns.js ("0", "1.0"). They must exist in every variant that uses them.
const TEXT_PROPS = [{ path: "0", name: "Label" }];
const BOOLEAN_PROPS = [];          // [{ path: "1", name: "Show icon" }]
const LAYER_NAMES = {};            // { "0": "Label" }
await figma.setCurrentPageAsync(PAGE_ID ? await figma.getNodeByIdAsync(PAGE_ID) : figma.root.children[0]);
const page = figma.currentPage;

// Check everything first, so a mistake creates nothing
const problems = [], sources = [], axes = Object.keys(VARIANTS[0].props || {}), seen = new Set();
const at = (n, path) => path === '' ? n : path.split('.').reduce((x, i) => x && x.children && x.children[+i], n);
const inside = n => { for (let p = n.parent; p; p = p.parent) if (['INSTANCE', 'COMPONENT', 'COMPONENT_SET'].includes(p.type)) return p.name; return null; };
for (const v of VARIANTS) {
  const n = await figma.getNodeByIdAsync(v.from); sources.push(n);
  if (!n) { problems.push(`${v.from}: not found`); continue; }
  if (!['FRAME', 'GROUP'].includes(n.type)) problems.push(`${v.from}: is ${n.type}, needs a frame or group`);
  if (inside(n)) problems.push(`${v.from}: is inside "${inside(n)}"`);
  const keys = Object.keys(v.props || {}), id = axes.map(a => (v.props || {})[a]).join('|');
  if (VARIANTS.length > 1 && (!axes.length || keys.length !== axes.length || axes.some(a => !v.props[a]))) problems.push(`${v.from}: every variant needs the same properties (${axes.join(', ') || 'none given'})`);
  if (VARIANTS.length > 1 && seen.has(id)) problems.push(`${v.from}: same property values as another variant`); seen.add(id);
}
for (const [list, type] of [[TEXT_PROPS, 'TEXT'], [BOOLEAN_PROPS, null]]) for (const p of list) {
  const hit = sources.filter(Boolean).map(n => at(n, p.path)).filter(x => x && (!type || x.type === type));
  if (!hit.length) problems.push(`Property "${p.name}": no ${type ? 'text' : 'layer'} at path ${p.path}`);
}
if (problems.length) return { error: 'Nothing was created', problems };
const fonts = new Map();
for (const n of sources) for (const t of n.findAllWithCriteria({ types: ['TEXT'] })) if (t.characters.length) for (const s of t.getStyledTextSegments(['fontName'])) fonts.set(JSON.stringify(s.fontName), s.fontName);
for (const f of fonts.values()) await figma.loadFontAsync(f);

const right = page.children.reduce((m, c) => Math.max(m, c.x + c.width), 0) + 200;
let y = 0; const comps = [];
VARIANTS.forEach((v, i) => {
  const copy = sources[i].clone(); page.appendChild(copy);
  const c = figma.createComponentFromNode(copy); if (c.parent !== page) page.appendChild(c);
  c.name = VARIANTS.length > 1 ? axes.map(a => `${a}=${v.props[a]}`).join(', ') : NAME;
  c.visible = true; c.x = right; c.y = y; y += c.height + 24;
  comps.push(c);
  for (const [path, name] of Object.entries(LAYER_NAMES)) { const l = at(c, path); if (l) l.name = name; }
});
// Links of the source screens do not belong in the component
let linksRemoved = 0;
for (const c of comps) for (const n of [c, ...c.findAll(x => 'reactions' in x && x.type !== 'INSTANCE')]) if (n.reactions && n.reactions.length) { linksRemoved += n.reactions.length; await n.setReactionsAsync([]); }
let owner = comps[0];
if (comps.length > 1) {
  owner = figma.combineAsVariants(comps, page); owner.name = NAME;
  let top = 24, w = 0; for (const c of comps) { c.x = 24; c.y = top; top += c.height + 24; w = Math.max(w, c.width); }
  owner.resizeWithoutConstraints(w + 48, top); owner.x = right; owner.y = 0;
}
if (DESCRIPTION) owner.description = DESCRIPTION;
const added = {}, unlinked = [];
const link = (p, type, field) => {
  const layers = comps.map(c => at(c, p.path)).filter(x => x && (type !== 'TEXT' || x.type === 'TEXT'));
  const key = owner.addComponentProperty(p.name, type, type === 'TEXT' ? layers[0].characters : layers[0].visible);
  for (const l of layers) l.componentPropertyReferences = { ...(l.componentPropertyReferences || {}), [field]: key };
  added[p.name] = key; if (layers.length < comps.length) unlinked.push(`${p.name}: linked in ${layers.length} of ${comps.length} variants`);
};
for (const p of TEXT_PROPS) link(p, 'TEXT', 'characters');
for (const p of BOOLEAN_PROPS) link(p, 'BOOLEAN', 'visible');
return { createdNodeIds: [...new Set([owner.id, ...comps.map(c => c.id)])], owner: owner.id, type: owner.type, properties: added, notes: unlinked, linksRemoved,
  variants: comps.map((c, i) => ({ id: c.id, name: c.name, from: VARIANTS[i].from, width: Math.round(c.width), height: Math.round(c.height) })) };
