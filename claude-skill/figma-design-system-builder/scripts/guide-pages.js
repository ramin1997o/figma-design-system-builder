// GUIDE PAGES (writes new frames only). Run via use_figma after foundations.js. One frame per section, bound to the system.
const PAGE_ID = null;
const SECTIONS = ["Cover", "Logo", "Colour", "Type", "Layout", "Rules"];
const BRAND = { name: "Brand", tagline: "Design system", version: "0.1.0", source: "Brand book, file name and date" };
const LOGO_ID = null;              // component or frame that holds the logo
const LOGO = { clearSpace: "", minWidth: 0, rules: [] };   // only what the brand book says; empty = shown as "not in the brand book"
const NOTES = [];                  // "derived" values and open questions from the plan
const SAMPLE = "Rəng və şrift, Design system, Дизайн";   // use the product's languages; missing letters show up here
const RULES = [                    // [heading, lines]; adjust to the project
  ["Accessibility", ["Text at least 4.5:1, large text and controls 3:1. Checked in both modes.", "Every control has a visible focus ring and works with the keyboard.", "Touch targets are 44 px or have that much space.", "Colour is never the only sign of a state."]],
  ["Using tokens", ["Use color/, space/, radius/ and type/ tokens. Primitives are only for building tokens.", "Missing something? Propose a token instead of a raw value."]],
  ["Changing the system", ["Propose, review with design and development, test in one product, release.", "Removing or renaming is a major version, adding is minor, fixing is patch.", "Mark old parts as deprecated for one release before removal."]],
];
await figma.setCurrentPageAsync(PAGE_ID ? await figma.getNodeByIdAsync(PAGE_ID) : figma.root.children[0]);
const page = figma.currentPage, cols = await figma.variables.getLocalVariableCollectionsAsync(), all = await figma.variables.getLocalVariablesAsync();
const of = n => { const c = cols.find(x => x.name === n); if (!c) throw new Error(`Collection "${n}" is missing. Run foundations.js first.`); return c; };
const prim = of('Primitives'), color = of('Color'), size = of('Size'), inCol = c => all.filter(v => v.variableCollectionId === c.id);
const C = Object.fromEntries(inCol(color).map(v => [v.name.replace('color/', ''), v])), Z = Object.fromEntries(inCol(size).map(v => [v.name, v]));
const styles = Object.fromEntries((await figma.getLocalTextStylesAsync()).map(s => [s.name, s])); for (const s of Object.values(styles)) await figma.loadFontAsync(s.fontName);
const effects = await figma.getLocalEffectStylesAsync();
const fill = v => [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: .5, g: .5, b: .5 } }, 'color', v)];
const W = 1280, IN = W - 160;
const box = (p, dir, name, gap = 0, pad = 0) => { const f = figma.createAutoLayout(dir, { name }); f.fills = []; f.clipsContent = false; if (gap) f.setBoundVariable('itemSpacing', Z[`space/${gap}`]); if (pad) for (const k of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']) f.setBoundVariable(k, Z[`space/${pad}`]); if (p) p.appendChild(f); return f; };
const round = (n, r) => ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'].forEach(k => n.setBoundVariable(k, Z[`radius/${r}`]));
const rect = (p, name, w, h, colour, line, r) => { const q = figma.createRectangle(); q.name = name; q.resize(w, h); q.fills = fill(colour); if (line) q.strokes = fill(C[line]); if (r) round(q, r); p.appendChild(q); return q; };
const text = async (p, s, st = 'body', c = 'text/primary', w = 0) => { const t = figma.createText(); await t.setTextStyleIdAsync(styles[`type/${st}`].id); t.characters = String(s); t.fills = fill(C[c]); p.appendChild(t); if (w) { t.resize(w, t.height); t.textAutoResize = 'HEIGHT'; } return t; };
const wrap = (p, name, gap = 16) => { const f = box(p, 'HORIZONTAL', name, gap); f.layoutWrap = 'WRAP'; f.setBoundVariable('counterAxisSpacing', Z[`space/${gap}`]); f.resize(IN, f.height); f.layoutSizingHorizontal = 'FIXED'; f.layoutSizingVertical = 'HUG'; return f; };
let x = page.children.reduce((m, c) => Math.max(m, c.x + c.width), -160) + 160;
const frame = async (name, title, intro) => { const f = box(null, 'VERTICAL', `Guide / ${name}`, 32, 80); f.fills = fill(C['bg/page']); f.x = x; f.y = 0; x += W + 120; await text(f, title, 'h1'); if (intro) await text(f, intro, 'body-lg', 'text/secondary', 760); return f; };
const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const byId = Object.fromEntries(all.map(v => [v.id, v])), raw = (v, m) => { let y = v.valuesByMode[m]; while (y && y.type === 'VARIABLE_ALIAS') { const a = byId[y.id]; y = a.valuesByMode[Object.keys(a.valuesByMode)[0]]; } return y; };
const lum = c => { const f = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); }, ratio = (a, b) => { const [p, q] = [lum(a), lum(b)].sort((m, n) => n - m); return (p + .05) / (q + .05); };
const logo = async (p, w) => { const n = LOGO_ID && await figma.getNodeByIdAsync(LOGO_ID); if (!n) return null; const v = n.type === 'COMPONENT_SET' ? n.defaultVariant : n, i = v.type === 'COMPONENT' ? v.createInstance() : v.clone(); p.appendChild(i); if (w) i.rescale(w / i.width); return i; };
const make = {
  Cover: async () => { const f = box(null, 'VERTICAL', 'Guide / Cover', 24, 80); f.fills = fill(C['action/primary/bg']); f.x = x; f.y = 0; x += W + 120; const on = 'action/primary/on';
    if (LOGO_ID) { const plate = box(f, 'HORIZONTAL', 'Logo', 0, 32); plate.fills = fill(C['bg/page']); round(plate, 'lg'); await logo(plate, 240); }
    await text(f, BRAND.name, 'display', on); await text(f, `${BRAND.tagline}, version ${BRAND.version}`, 'body-lg', on); await text(f, `Source: ${BRAND.source}`, 'body-sm', on); f.resize(W, Math.max(640, f.height)); f.layoutSizingHorizontal = 'FIXED'; f.layoutSizingVertical = 'FIXED'; f.primaryAxisAlignItems = 'MAX'; return f; },
  Logo: async () => { const f = await frame('Logo', 'Logo', LOGO_ID ? '' : 'No logo file was supplied yet.'); const r = wrap(f, 'Backgrounds', 24);
    if (LOGO_ID) for (const b of ['bg/page', 'bg/subtle']) { const p = box(r, 'HORIZONTAL', b, 0, 64); p.fills = fill(C[b]); p.strokes = fill(C['border/default']); await logo(p, 280); }
    await text(f, 'Clear space', 'h3'); await text(f, LOGO.clearSpace || 'Not in the brand book. Ask the brand owner.', 'body', 'text/secondary', 760);
    await text(f, 'Smallest size', 'h3'); await text(f, LOGO.minWidth ? `${LOGO.minWidth} px wide` : 'Not in the brand book. Ask the brand owner.', 'body', 'text/secondary', 760);
    if (LOGO.rules.length) { await text(f, 'Rules', 'h3'); for (const s of LOGO.rules) await text(f, s, 'body', 'text/primary', 760); } return f; },
  Colour: async () => { const f = await frame('Colour', 'Colour', 'Primitives hold the values. Semantic tokens say what a colour is for and are the only ones used in designs.'); const ramps = {}; for (const v of inCol(prim)) { const [n] = v.name.split('/'); if (n !== 'alpha') (ramps[n] = ramps[n] || []).push(v); }
    for (const [n, vs] of Object.entries(ramps)) { await text(f, n, 'h4'); const r = box(f, 'HORIZONTAL', n, 4); for (const v of vs.sort((a, b) => a.name.split('/')[1] - b.name.split('/')[1])) { const c = raw(v, prim.modes[0].modeId), s = box(r, 'VERTICAL', v.name, 4); rect(s, 'Swatch', 80, 56, v, 'border/default', 'sm'); await text(s, v.name.split('/')[1], 'label'); await text(s, hex(c), 'caption', 'text/secondary'); } }
    await text(f, 'Semantic', 'h3'); const t = box(f, 'VERTICAL', 'Semantic'); const dark = color.modes[1] || null, dc = !dark && cols.find(c => c.name === 'Color Dark');
    for (const [n, v] of Object.entries(C)) { const r = box(t, 'HORIZONTAL', n, 16); r.counterAxisAlignItems = 'CENTER'; r.setBoundVariable('paddingTop', Z['space/8']); r.setBoundVariable('paddingBottom', Z['space/8']); await text(r, `color/${n}`, 'code', 'text/primary', 320);
      for (const m of [color.modes[0].modeId, dark ? dark.modeId : null]) { const w = m ? v : dc && inCol(dc).find(z => z.name === v.name); if (!w) continue; const a = w.valuesByMode[m || dc.modes[0].modeId], pv = byId[a.id]; rect(r, 'Swatch', 32, 24, pv, 'border/default'); await text(r, pv.name, 'caption', 'text/secondary', 120); }
      await text(r, v.description || '', 'body-sm', 'text/secondary', 400); } return f; },
  Type: async () => { const f = await frame('Type', 'Type', ''); for (const [n, s] of Object.entries(styles).filter(([n]) => n.startsWith('type/')).sort((a, b) => b[1].fontSize - a[1].fontSize)) { const r = box(f, 'HORIZONTAL', n, 24); r.counterAxisAlignItems = 'CENTER'; const l = box(r, 'VERTICAL', 'Info', 2); await text(l, n, 'code', 'text/primary', 200); await text(l, `${s.fontName.family} ${s.fontName.style}, ${s.fontSize}/${s.lineHeight.value}`, 'caption', 'text/secondary', 200); await text(r, SAMPLE, n.slice(5), 'text/primary', 860); } return f; },
  Layout: async () => { const f = await frame('Layout', 'Space, shape and depth', ''); await text(f, 'Space', 'h3'); const a = wrap(f, 'Space');
    for (const [n, v] of Object.entries(Z).filter(([n]) => n.startsWith('space/') && n !== 'space/0')) { const s = box(a, 'VERTICAL', n, 8), q = rect(s, 'Size', 8, 8, C['action/primary/bg']); q.setBoundVariable('width', v); q.setBoundVariable('height', v); await text(s, n, 'caption', 'text/secondary'); }
    await text(f, 'Radius', 'h3'); const b = wrap(f, 'Radius', 24); for (const n of Object.keys(Z).filter(n => n.startsWith('radius/'))) { const s = box(b, 'VERTICAL', n, 8); rect(s, 'Shape', 96, 96, C['bg/hover'], 'border/control', n.slice(7)); await text(s, n, 'caption', 'text/secondary'); }
    await text(f, 'Depth and focus', 'h3'); const d = wrap(f, 'Depth', 48); for (const e of effects.filter(e => /^(elevation|focus)\//.test(e.name))) { const s = box(d, 'VERTICAL', e.name, 16), q = figma.createFrame(); q.name = 'Shape'; q.resize(160, 96); q.fills = fill(C['bg/raised']); round(q, 'md'); await q.setEffectStyleIdAsync(e.id); s.appendChild(q); await text(s, e.name, 'caption', 'text/secondary'); } return f; },
  Rules: async () => { const f = await frame('Rules', 'Rules', ''); const m = color.modes[0].modeId; for (const [h, ls] of [...RULES, ...(NOTES.length ? [['Derived values and open questions', NOTES]] : [])]) { await text(f, h, 'h3'); const b = box(f, 'VERTICAL', h, 8); for (const l of ls) await text(b, l, 'body', 'text/primary', 760); }
    await text(f, 'Contrast, light mode', 'h3'); const b = box(f, 'VERTICAL', 'Contrast', 8); for (const [a, g] of [['text/primary', 'bg/page'], ['text/secondary', 'bg/surface'], ['text/tertiary', 'bg/surface'], ['text/link', 'bg/page'], ['action/primary/on', 'action/primary/bg'], ['action/danger/on', 'action/danger/bg'], ['border/control', 'bg/surface'], ['border/focus', 'bg/page']]) await text(b, `${a} on ${g}: ${ratio(raw(C[a], m), raw(C[g], m)).toFixed(1)}:1`, 'body-sm', 'text/secondary'); return f; },
};
const ids = {}, skipped = [], errors = {};
for (const s of SECTIONS) { if (!make[s]) { errors[s] = 'unknown section'; continue; } if (page.children.some(c => c.name === `Guide / ${s}`)) { skipped.push(s); continue; } const before = new Set(page.children.map(c => c.id));
  try { ids[s] = (await make[s]()).id; } catch (e) { errors[s] = e.message; for (const c of [...page.children]) if (!before.has(c.id)) c.remove(); } }
return { createdNodeIds: Object.values(ids), sections: ids, skipped, errors };
