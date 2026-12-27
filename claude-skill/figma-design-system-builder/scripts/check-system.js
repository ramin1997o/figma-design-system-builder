// CHECK SYSTEM (read-only). Run via use_figma at the end, and again after changes.
const PAGE_ID = null;              // page with the components; null = first page
await figma.setCurrentPageAsync(PAGE_ID ? await figma.getNodeByIdAsync(PAGE_ID) : figma.root.children[0]);
const vars = await figma.variables.getLocalVariablesAsync(), cols = await figma.variables.getLocalVariableCollectionsAsync(), names = Object.fromEntries(cols.map(c => [c.id, c.name]));
const variables = { total: vars.length, allScopes: vars.filter(v => v.scopes.includes('ALL_SCOPES')).map(v => v.name).slice(0, 20), noWebName: vars.filter(v => !v.codeSyntax || !v.codeSyntax.WEB).length,
  rawSemantic: vars.filter(v => names[v.variableCollectionId] === 'Color' && Object.values(v.valuesByMode).some(x => !x || x.type !== 'VARIABLE_ALIAS')).map(v => v.name).slice(0, 20) };
const owners = figma.currentPage.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).filter(c => c.type === 'COMPONENT_SET' || c.parent.type !== 'COMPONENT_SET').filter(c => c.name !== 'Logo');
const issues = {}; const add = (o, w) => { (issues[o.name] = issues[o.name] || {})[w] = ((issues[o.name] || {})[w] || 0) + 1; };
for (const o of owners) { if (!o.description) add(o, 'no description'); if (o.type === 'COMPONENT_SET' && o.children.length > 30) add(o, 'more than 30 variants');
  const roots = o.type === 'COMPONENT_SET' ? o.children : [o]; if (roots.length > 1 && new Set(roots.map(r => r.x + ',' + r.y)).size < roots.length) add(o, 'variants on top of each other');
  const walk = n => { const b = n.boundVariables || {}; for (const k of ['fills', 'strokes']) if (Array.isArray(n[k])) for (const p of n[k]) if (p.visible !== false && p.type === 'SOLID' && !(p.boundVariables && p.boundVariables.color)) add(o, `raw ${k}`);
    if (n.layoutMode && n.layoutMode !== 'NONE') for (const k of ['itemSpacing', 'paddingTop', 'paddingLeft']) if (n[k] > 0 && !b[k]) add(o, `raw ${k}`); if (typeof n.cornerRadius === 'number' && n.cornerRadius > 0 && !b.topLeftRadius) add(o, 'raw radius');
    if (n.type === 'TEXT') { if (!n.textStyleId) add(o, 'text without style'); } if (n.width < 1 && n.visible) add(o, 'collapsed layer'); if ('children' in n && n.type !== 'INSTANCE') n.children.forEach(walk); }; roots.forEach(walk); }
return { collections: cols.map(c => ({ name: c.name, modes: c.modes.map(m => m.name), variables: c.variableIds.length })), variables, textStyles: (await figma.getLocalTextStylesAsync()).length, effectStyles: (await figma.getLocalEffectStylesAsync()).length, gridStyles: (await figma.getLocalGridStylesAsync()).length,
  components: owners.filter(o => !o.name.startsWith('icon/')).map(o => o.name), icons: owners.filter(o => o.name.startsWith('icon/')).length, issues };
