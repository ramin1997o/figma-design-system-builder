// COMPONENTS (writes). Run via use_figma after foundations.js. Every value is bound to a variable or style.
// Run in groups of 4-6 names. Components that already exist are skipped, so a run can be repeated.
const PAGE_ID = null;                  // page for the components; null = first page
const ONLY = ["Icon"];                 // names from LIBRARY below; Icon first, the others use it
const COLLECTIONS = ["Color", "Size"];
await figma.setCurrentPageAsync(PAGE_ID ? await figma.getNodeByIdAsync(PAGE_ID) : figma.root.children[0]);
const page = figma.currentPage;

const cols = (await figma.variables.getLocalVariableCollectionsAsync()).filter(c => COLLECTIONS.includes(c.name)).map(c => c.id), V = {};
for (const v of await figma.variables.getLocalVariablesAsync()) if (cols.includes(v.variableCollectionId)) V[v.name.replace(/^color\//, '')] = v;
const TS = Object.fromEntries((await figma.getLocalTextStylesAsync()).map(s => [s.name, s])), ES = Object.fromEntries((await figma.getLocalEffectStylesAsync()).map(s => [s.name, s]));
const need = (o, k, what) => { if (!o[k]) throw new Error(`${what} "${k}" is missing. Run foundations.js first.`); return o[k]; };
const fonts = new Set(); const font = async s => { const k = JSON.stringify(s.fontName); if (!fonts.has(k)) { await figma.loadFontAsync(s.fontName); fonts.add(k); } };
const paint = n => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: .5, g: .5, b: .5 } }, 'color', need(V, n, 'Color'));

const ICONS = { check: 'M5 12.5l4.5 4.5L19 7.5', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', 'chevron-down': 'M6 9l6 6 6-6', 'chevron-right': 'M9 6l6 6-6 6', 'chevron-left': 'M15 6l-6 6 6 6', 'arrow-right': 'M5 12h14M13 6l6 6-6 6',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01', warning: 'M12 4l9 16H3zM12 10v4M12 17v.01', error: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v5M12 16v.01', success: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 14.5-4 16 0', menu: 'M4 7h16M4 12h16M4 17h16', loader: 'M12 3a9 9 0 1 0 9 9' };
const made = {}; const findComp = n => made[n] || (made[n] = page.findOne(x => (x.type === 'COMPONENT_SET' || (x.type === 'COMPONENT' && x.parent.type !== 'COMPONENT_SET')) && x.name === n));

// ---------- small builder: plain objects -> bound layers ----------
const box = (o, ...kids) => ({ k: 'box', ...o, kids: kids.filter(Boolean) }), text = (s, style, color, o = {}) => ({ k: 'text', s, style, color, ...o }), icon = (name, color, size = 'md', o = {}) => ({ k: 'icon', name, color, size, ...o }), use = (name, props = {}, texts = {}, o = {}) => ({ k: 'use', name, props, texts, ...o });
const bind = (n, f, v) => { if (v !== undefined && v !== null) n.setBoundVariable(f, need(V, v, 'Variable')); };
async function draw(d, parent) {
  let n;
  if (d.k === 'text') { const st = need(TS, 'type/' + d.style, 'Text style'); await font(st); n = figma.createText(); await n.setTextStyleIdAsync(st.id); n.characters = d.s; n.fills = [paint(d.color)]; n.name = d.name || 'Text'; }
  else if (d.k === 'icon') { const c = findComp('icon/' + d.name); if (!c) throw new Error('Create "Icon" first'); n = c.createInstance(); n.name = d.as || 'Icon'; bind(n, 'width', `size/icon/${d.size}`); bind(n, 'height', `size/icon/${d.size}`); for (const v of n.findAll(x => x.type === 'VECTOR')) v.strokes = [paint(d.color)]; }
  else if (d.k === 'use') { const c = findComp(d.name); if (!c) throw new Error(`Create "${d.name}" first`); const v = c.type === 'COMPONENT_SET' ? c.children.find(x => Object.entries(d.props).every(([k, y]) => x.variantProperties[k] === y)) : c; if (!v) throw new Error(`${d.name} has no variant ${JSON.stringify(d.props)}`); n = v.createInstance(); n.name = d.as || d.name;
    const set = {}; for (const [k, p] of Object.entries(n.componentProperties)) { const b = k.split('#')[0]; if (b in d.texts) { set[k] = d.texts[b]; } } for (const t of n.findAll(x => x.type === 'TEXT')) await font(t); if (Object.keys(set).length) n.setProperties(set); }
  else {
    n = figma.createAutoLayout(d.dir === 'v' ? 'VERTICAL' : 'HORIZONTAL', { name: d.name || 'Box' }); n.clipsContent = d.effect === 'focus/ring';   // Figma draws a ring only on a clipping frame with a fill; the frames around it must not clip
    const fill = d.fill || (d.effect === 'focus/ring' ? 'bg/page' : null); n.fills = fill ? [paint(fill)] : [];   // a ring needs a fill to be drawn
    if (d.pad) { const [t, r, b = t, l = r] = d.pad; bind(n, 'paddingTop', 'space/' + t); bind(n, 'paddingRight', 'space/' + r); bind(n, 'paddingBottom', 'space/' + b); bind(n, 'paddingLeft', 'space/' + l); }
    if (d.gap) bind(n, 'itemSpacing', 'space/' + d.gap);
    if (d.r) for (const f of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) bind(n, f, 'radius/' + d.r);
    if (d.stroke) { n.strokes = [paint(d.stroke)]; n.strokeAlign = 'INSIDE'; if (d.side) { for (const s of ['Top', 'Right', 'Bottom', 'Left']) { if (s === d.side) bind(n, `stroke${s}Weight`, d.thick ? 'border/thick' : 'border/thin'); else n[`stroke${s}Weight`] = 0; } } else bind(n, 'strokeWeight', d.thick ? 'border/thick' : 'border/thin'); }
    if (d.effect) await n.setEffectStyleIdAsync(need(ES, d.effect, 'Effect style').id);
    n.counterAxisAlignItems = d.align || (d.dir === 'v' ? 'MIN' : 'CENTER'); n.primaryAxisAlignItems = d.justify || 'MIN';
  }
  if (parent) parent.appendChild(n);
  if (d.k === 'box') for (const x of d.kids) await draw(x, n);
  if (d.k === 'box') { if (d.w || d.h) { n.resize(d.w || n.width, d.h || n.height); if (d.w) n.layoutSizingHorizontal = 'FIXED'; else n.layoutSizingHorizontal = 'HUG'; n.layoutSizingVertical = d.h ? 'FIXED' : 'HUG'; }
    if (d.hv) { bind(n, 'height', d.hv); } if (d.wv) bind(n, 'width', d.wv); }
  if (d.fillW && parent) { n.layoutSizingHorizontal = 'FILL'; if (d.k === 'text') n.textAutoResize = 'HEIGHT'; }
  if (d.hide) n.visible = false;
  return n;
}
const combos = ax => Object.entries(ax).reduce((a, [k, vs]) => a.flatMap(x => vs.map(v => ({ ...x, [k]: v }))), [{}]);
let cx = page.children.reduce((m, c) => Math.max(m, c.x + c.width), -160) + 160;
async function component(name, desc, axes, fn, columns = 4) {
  const list = combos(axes), comps = [], many = list.length > 1; if (list.length > 30) throw new Error(`${name}: ${list.length} variants, the limit is 30`);
  for (const p of list) { const f = await draw(fn(...Object.values(p))); page.appendChild(f); const c = figma.createComponentFromNode(f); c.name = many ? Object.entries(p).map(([k, v]) => `${k}=${v}`).join(', ') : name; comps.push(c); }
  let owner = comps[0];
  if (many) {
    owner = figma.combineAsVariants(comps, page); owner.name = name; const w = Math.max(...comps.map(c => c.width)), h = Math.max(...comps.map(c => c.height));
    comps.forEach((c, i) => { c.x = 32 + i % columns * (w + 32); c.y = 32 + Math.floor(i / columns) * (h + 32); }); owner.resizeWithoutConstraints(32 + Math.min(columns, comps.length) * (w + 32), 32 + Math.ceil(comps.length / columns) * (h + 32));
  }
  owner.x = cx; owner.y = 0; cx += owner.width + 120; owner.description = desc;
  // Layers named "{Label}" become text properties, "?Icon" booleans
  const slots = {};
  for (const c of comps) for (const l of c.findAll(() => true)) {
    const t = /^\{(.+)\}$/.exec(l.name), b = /^\?(.+)$/.exec(l.name); if (!t && !b) continue;
    let q = l.parent; while (q !== c && q.type !== 'INSTANCE') q = q.parent; if (q !== c) continue;   // belongs to a nested component
    const key = (t || b)[1]; (slots[key] = slots[key] || { bool: !!b, layers: [] }).layers.push(l); l.name = key;
  }
  // A text property has one default for all variants. Where variants say different things the text stays per variant and is edited on the layer
  const props = {}, perVariant = [];
  for (const [key, { bool, layers }] of Object.entries(slots)) {
    if (!bool && new Set(layers.map(l => l.characters)).size > 1) { perVariant.push(key); continue; }
    props[key] = owner.addComponentProperty(bool ? `Show ${key.toLowerCase()}` : key, bool ? 'BOOLEAN' : 'TEXT', bool ? layers[0].visible : layers[0].characters);
    for (const l of layers) l.componentPropertyReferences = bool ? { visible: props[key] } : { characters: props[key] };
  }
  made[name] = owner; return { id: owner.id, variants: comps.length, properties: Object.keys(props), ...(perVariant.length ? { textPerVariant: perVariant } : {}) };
}
const T = (n, s, st, c, o) => text(s, st, c, { name: `{${n}}`, ...o });
const FILL = { fillW: true };
const ring = s => s === 'Focus' ? 'focus/ring' : undefined;
const S5 = ['Default', 'Hover', 'Focus', 'Pressed', 'Disabled'];
const button = (h, pad, ts, ic) => (Type, State) => {
  const off = State === 'Disabled', role = { Primary: 'action/primary', Danger: 'action/danger' }[Type], st = State === 'Hover' ? 'hover' : State === 'Pressed' ? 'pressed' : 'bg';
  const fill = off ? (Type === 'Ghost' ? undefined : 'bg/disabled') : role ? `${role}/${st}` : st === 'bg' ? (Type === 'Secondary' ? 'bg/surface' : undefined) : `bg/${st}`;
  const fg = off ? 'text/disabled' : role ? `${role}/on` : 'text/primary';
  return box({ name: 'Button', pad: [0, pad], gap: 8, r: 'md', hv: `size/control/${h}`, h: 40, fill, stroke: Type === 'Secondary' && !off ? 'border/control' : undefined, effect: ring(State), justify: 'CENTER' }, State === 'Loading' ? icon('loader', fg, ic, { as: 'Loader' }) : icon('plus', fg, ic, { as: '?Icon', hide: true }), T('Label', 'Button', ts, fg));
};
const field = (tail, tall) => (State) => {
  const err = State === 'Error', off = State === 'Disabled', ro = State === 'Read-only', full = ['Filled', 'Error', 'Read-only'].includes(State);
  return box({ name: 'Field', dir: 'v', gap: 4, w: 320 }, T('Label', 'Label', 'label', off ? 'text/disabled' : 'text/primary'),
    box({ name: 'Control', fillW: true, pad: tall ? [8, 12] : [0, 12], gap: 8, r: 'md', ...(tall ? { h: 96, align: 'MIN' } : { hv: 'size/control/md', h: 40 }), fill: off ? 'bg/disabled' : ro ? 'bg/subtle' : 'bg/surface', stroke: err ? 'status/danger/text' : State === 'Focus' ? 'border/focus' : State === 'Hover' ? 'text/secondary' : off || ro ? 'border/default' : 'border/control', effect: ring(State) },
      T('Value', full ? 'Entered text' : 'Placeholder', 'body', off ? 'text/disabled' : full ? 'text/primary' : 'text/tertiary', FILL), tail && icon(tail, off ? 'text/disabled' : 'text/secondary', 'md')),
    box({ name: 'Help', gap: 4, fillW: true }, err && icon('error', 'status/danger/text', 'sm'), T('Help text', err ? 'Say what is wrong and how to fix it' : 'Help text', 'caption', err ? 'status/danger/text' : off ? 'text/disabled' : 'text/secondary', FILL)));
};
const choice = round => (Value, State) => {
  const on = Value !== 'Off', off = State === 'Disabled', err = State === 'Error';
  return box({ name: 'Choice', gap: 8 }, box({ name: 'Mark', wv: 'size/icon/md', hv: 'size/icon/md', w: 20, h: 20, justify: 'CENTER', r: round ? 'full' : 'sm', fill: off ? 'bg/disabled' : on ? 'action/primary/bg' : 'bg/surface', stroke: err ? 'status/danger/text' : off ? 'border/default' : on ? 'action/primary/bg' : 'border/control', effect: ring(State) },
    on && (round ? box({ name: 'Dot', w: 8, h: 8, r: 'full', fill: off ? 'text/disabled' : 'action/primary/on' }) : icon(Value === 'Mixed' ? 'minus' : 'check', off ? 'text/disabled' : 'action/primary/on', 'sm'))), T('Label', 'Option', 'body', off ? 'text/disabled' : 'text/primary'));
};
const tone = t => t === 'Neutral' ? { bg: 'bg/hover', fg: 'text/secondary', line: 'border/default', ic: 'info' } : { bg: `status/${t.toLowerCase()}/bg`, fg: `status/${t.toLowerCase()}/text`, line: `status/${t.toLowerCase()}/border`, ic: { Success: 'success', Warning: 'warning', Danger: 'error', Info: 'info' }[t] };
const TYPES = { Type: ['Primary', 'Secondary', 'Ghost', 'Danger'], State: [...S5, 'Loading'] }, FIELD = { State: ['Default', 'Hover', 'Focus', 'Filled', 'Error', 'Disabled', 'Read-only'] };
const row = (State, ...k) => box({ name: 'Item', pad: [8, 12], gap: 8, r: 'sm', w: 240, fill: State === 'Hover' ? 'bg/hover' : State === 'Selected' ? 'bg/pressed' : undefined, effect: ring(State) }, ...k);

// name: [description, variants, layout for one variant, columns]
const LIBRARY = {
  'Button': ['Starts an action. One Primary per view. Danger only for actions that delete or cannot be undone.', TYPES, button('md', 16, 'label', 'sm'), 6],
  'Button small': ['Button for dense areas such as tables. On touch keep 44 px between centres.', TYPES, button('sm', 12, 'label', 'sm'), 6],
  'Button large': ['Button for the main action on mobile and landing pages.', TYPES, button('lg', 24, 'label-lg', 'md'), 6],
  'Icon button': ['Action shown by an icon only. Needs an accessible name in code.', { Type: ['Primary', 'Secondary', 'Ghost'], State: S5 }, (Type, State) => { const d = button('md', 0, 'label', 'md')(Type, State); const fg = d.kids[1].color; return { ...d, name: 'Icon button', w: 40, wv: 'size/control/md', kids: [icon('plus', fg, 'md')] }; }, 5],
  'Link': ['Goes to another place. Underlined so colour is not the only sign.', { State: ['Default', 'Focus'] }, (State) => box({ r: 'sm', stroke: 'text/link', side: 'Bottom', effect: ring(State) }, T('Label', 'Link', 'body', 'text/link'))],
  'Input': ['One line of text. The label is always visible; the placeholder is only an example.', FIELD, field(), 4],
  'Textarea': ['Several lines of text.', FIELD, field(null, true), 4],
  'Select': ['Choice from a list. Use Radio for up to five options.', FIELD, field('chevron-down'), 4],
  'Checkbox': ['Zero or more options, or agreement.', { Value: ['Off', 'On', 'Mixed'], State: ['Default', 'Focus', 'Disabled', 'Error'] }, choice(false)],
  'Radio': ['Exactly one option from a group.', { Value: ['Off', 'On'], State: ['Default', 'Focus', 'Disabled', 'Error'] }, choice(true)],
  'Switch': ['Turns something on or off at once, without a save button.', { Value: ['Off', 'On'], State: ['Default', 'Focus', 'Disabled'] }, (Value, State) => { const on = Value === 'On', off = State === 'Disabled'; return box({ gap: 8 }, box({ name: 'Track', w: 40, h: 24, pad: [2, 2], r: 'full', justify: on ? 'MAX' : 'MIN', fill: off ? 'bg/disabled' : on ? 'action/primary/bg' : 'bg/surface', stroke: off ? 'border/default' : on ? 'action/primary/bg' : 'border/control', effect: ring(State) }, box({ name: 'Thumb', w: 16, h: 16, r: 'full', fill: off ? 'text/disabled' : on ? 'action/primary/on' : 'border/control' })), T('Label', 'Setting', 'body', off ? 'text/disabled' : 'text/primary')); }, 3],
  'Badge': ['Short status. The word carries the meaning, colour supports it.', { Tone: ['Neutral', 'Success', 'Warning', 'Danger', 'Info'] }, (Tone) => box({ pad: [2, 8], r: 'full', fill: tone(Tone).bg }, T('Label', Tone === 'Neutral' ? 'Draft' : Tone, 'caption', tone(Tone).fg)), 5],
  'Tag': ['Filter or chosen value that can be removed.', { State: ['Default', 'Hover', 'Focus', 'Selected', 'Disabled'] }, (State) => { const fg = State === 'Disabled' ? 'text/disabled' : 'text/primary'; return box({ pad: [4, 12], gap: 4, r: 'full', fill: State === 'Selected' ? 'bg/pressed' : State === 'Hover' ? 'bg/hover' : 'bg/surface', stroke: State === 'Disabled' ? 'border/default' : 'border/control', effect: ring(State) }, T('Label', 'Tag', 'label', fg), icon('close', fg, 'sm', { as: '?Remove' })); }, 5],
  'Alert': ['Message inside the page. Say what happened and what to do.', { Tone: ['Success', 'Warning', 'Danger', 'Info'] }, (Tone) => box({ pad: [12, 16], gap: 12, r: 'md', w: 400, align: 'MIN', fill: tone(Tone).bg, stroke: tone(Tone).line }, icon(tone(Tone).ic, tone(Tone).fg, 'md'), box({ name: 'Content', dir: 'v', gap: 4, fillW: true }, T('Title', 'Title', 'label-lg', 'text/primary', FILL), T('Message', 'What happened and what to do next.', 'body-sm', 'text/primary', FILL))), 2],
  'Toast': ['Short confirmation that disappears. Never for errors that need an action.', {}, () => box({ pad: [12, 16], gap: 12, r: 'md', w: 320, fill: 'bg/inverse', effect: 'elevation/2' }, icon('success', 'text/inverse', 'md'), T('Message', 'Saved', 'body-sm', 'text/inverse', FILL))],
  'Tooltip': ['Extra help on hover and focus. Never the only place for important information.', {}, () => box({ pad: [4, 8], r: 'sm', fill: 'bg/inverse' }, T('Text', 'Short explanation', 'caption', 'text/inverse'))],
  'Card': ['Groups related content.', { State: ['Default', 'Hover', 'Focus'] }, (State) => box({ dir: 'v', pad: [16, 16], gap: 8, r: 'lg', w: 320, fill: 'bg/surface', stroke: State === 'Hover' ? 'border/control' : 'border/default', effect: ring(State) }, T('Title', 'Card title', 'h4', 'text/primary', FILL), T('Text', 'Supporting text that explains the content of the card.', 'body-sm', 'text/secondary', FILL)), 3],
  'Tab': ['One tab. Place several in a row to switch between views of the same content.', { State: ['Default', 'Hover', 'Focus', 'Selected', 'Disabled'] }, (State) => box({ pad: [8, 12], hv: 'size/control/md', h: 40, stroke: State === 'Selected' ? 'action/primary/bg' : 'border/default', thick: State === 'Selected', side: 'Bottom', fill: State === 'Hover' ? 'bg/hover' : 'bg/page', effect: ring(State) }, T('Label', 'Tab', 'label', State === 'Disabled' ? 'text/disabled' : State === 'Selected' ? 'text/primary' : 'text/secondary')), 5],
  'Menu item': ['One line in a menu, select list or side navigation.', { State: ['Default', 'Hover', 'Focus', 'Selected', 'Disabled'] }, (State) => { const fg = State === 'Disabled' ? 'text/disabled' : 'text/primary'; return row(State, icon('user', fg, 'md', { as: '?Icon' }), T('Label', 'Menu item', 'body-sm', fg, FILL), State === 'Selected' && icon('check', fg, 'sm', { as: 'Check' })); }, 5],
  'Menu': ['List of actions or options. Arrow keys move, Escape closes.', {}, () => box({ dir: 'v', pad: [4, 4], r: 'md', fill: 'bg/raised', stroke: 'border/default', effect: 'elevation/2' }, ...['Default', 'Hover', 'Default'].map((s, i) => use('Menu item', { State: s }, { Label: `Option ${i + 1}` })))],
  'Dialog': ['Interrupts for a decision. Focus stays inside, Escape closes, focus returns afterwards.', {}, () => box({ dir: 'v', pad: [24, 24], gap: 16, r: 'lg', w: 480, fill: 'bg/raised', effect: 'elevation/3' }, T('Title', 'Dialog title', 'h4', 'text/primary', FILL), T('Text', 'Explain the decision and what happens next.', 'body', 'text/secondary', FILL), box({ name: 'Actions', gap: 8, fillW: true, justify: 'MAX' }, use('Button', { Type: 'Secondary', State: 'Default' }, { Label: 'Cancel' }), use('Button', { Type: 'Primary', State: 'Default' }, { Label: 'Confirm' })))],
  'Avatar': ['Person or company. Initials when there is no picture.', { Size: ['Small', 'Medium', 'Large'] }, (Size) => { const s = { Small: 'sm', Medium: 'md', Large: 'lg' }[Size], w = { sm: 32, md: 40, lg: 48 }[s]; return box({ name: 'Avatar', w, h: w, wv: `size/control/${s}`, hv: `size/control/${s}`, r: 'full', justify: 'CENTER', fill: 'bg/pressed' }, T('Initials', 'AB', s === 'sm' ? 'caption' : 'label', 'text/primary')); }, 3],
  'Table cell': ['Cell of a table. Numbers are right-aligned in code.', { Kind: ['Header', 'Body'], State: ['Default', 'Hover'] }, (Kind, State) => box({ pad: [12, 16], w: 200, stroke: 'border/default', side: 'Bottom', fill: State === 'Hover' ? 'bg/hover' : Kind === 'Header' ? 'bg/subtle' : 'bg/surface' }, T('Text', Kind === 'Header' ? 'Column' : 'Value', Kind === 'Header' ? 'label' : 'body-sm', Kind === 'Header' ? 'text/secondary' : 'text/primary', FILL)), 2],
  'Accordion': ['Shows and hides content under a heading.', { Open: ['No', 'Yes'], State: ['Default', 'Focus'] }, (Open, State) => box({ dir: 'v', w: 400, gap: 8, pad: [12, 8], stroke: 'border/default', side: 'Bottom', fill: 'bg/page', effect: ring(State) }, box({ name: 'Head', gap: 8, fillW: true }, T('Title', 'Question', 'label-lg', 'text/primary', FILL), icon(Open === 'Yes' ? 'minus' : 'plus', 'text/secondary', 'md')), Open === 'Yes' && T('Content', 'Answer text.', 'body-sm', 'text/secondary', FILL)), 2],
  'Breadcrumb': ['Shows where the page is. The last item is not a link.', {}, () => box({ gap: 4 }, text('Home', 'body-sm', 'text/link'), icon('chevron-right', 'text/tertiary', 'sm'), text('Section', 'body-sm', 'text/link'), icon('chevron-right', 'text/tertiary', 'sm'), T('Current page', 'Page', 'body-sm', 'text/primary'))],
  'Page number': ['One number of a pagination.', { State: ['Default', 'Hover', 'Focus', 'Selected', 'Disabled'] }, (State) => box({ w: 40, h: 40, wv: 'size/control/md', hv: 'size/control/md', r: 'md', justify: 'CENTER', fill: State === 'Selected' ? 'action/primary/bg' : State === 'Hover' ? 'bg/hover' : undefined, effect: ring(State) }, T('Number', '1', 'label', State === 'Selected' ? 'action/primary/on' : State === 'Disabled' ? 'text/disabled' : 'text/primary')), 5],
  'Progress': ['Known progress of a task. Say the value in text too.', { Value: ['25', '50', '100'] }, (Value) => box({ w: 320, h: 8, r: 'full', fill: 'bg/pressed' }, box({ name: 'Bar', w: 3.2 * Value, h: 8, r: 'full', fill: 'action/primary/bg' })), 1],
  'Skeleton': ['Placeholder while content loads. Same layout as the content.', {}, () => box({ dir: 'v', gap: 8 }, box({ name: 'Line', w: 200, h: 16, r: 'sm', fill: 'bg/pressed' }), box({ name: 'Line', w: 320, h: 16, r: 'sm', fill: 'bg/pressed' }))],
  'Divider': ['Separates groups when space is not enough.', {}, () => box({ w: 320, h: 1, fill: 'border/default' })],
  'Empty state': ['Shown when there is nothing yet: what belongs here and one way to start.', {}, () => box({ dir: 'v', align: 'CENTER', pad: [32, 24], gap: 16, w: 400 }, icon('search', 'text/tertiary', 'lg'), T('Title', 'Nothing here yet', 'h4', 'text/primary'), T('Text', 'Say what will appear here.', 'body-sm', 'text/secondary'), use('Button', { Type: 'Primary', State: 'Default' }, { Label: 'Add first item' }))],
  'Header': ['Top of every page. Replace the name with the logo component.', { Size: ['Desktop', 'Mobile'] }, (Size) => box({ pad: Size === 'Desktop' ? [16, 32] : [12, 16], gap: 24, w: Size === 'Desktop' ? 1280 : 375, fill: 'bg/page', stroke: 'border/default', side: 'Bottom' }, T('Brand', 'Brand', 'h4', 'text/primary', FILL), ...(Size === 'Desktop' ? [text('Products', 'label', 'text/secondary'), text('About', 'label', 'text/secondary'), text('Contact', 'label', 'text/secondary'), use('Button', { Type: 'Primary', State: 'Default' }, { Label: 'Sign in' })] : [icon('menu', 'text/primary', 'lg')])), 1],
};
const icons = async () => { let x = cx; const ids = []; for (const [n, p] of Object.entries(ICONS)) { if (findComp('icon/' + n)) continue; const f = figma.createNodeFromSvg(`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${p}" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`); page.appendChild(f); f.fills = []; const c = figma.createComponentFromNode(f); c.name = 'icon/' + n; c.x = x; c.y = 0; x += 48; for (const v of c.findAll(q => q.type === 'VECTOR')) { v.strokes = [paint('text/primary')]; v.constraints = { horizontal: 'SCALE', vertical: 'SCALE' }; } c.description = `Icon ${n}. Starter set: replace with the brand's icons if it has them.`; made['icon/' + n] = c; ids.push(c.id); } cx = x + 72; return { ids, count: ids.length }; };
const created = {}, skipped = [], unknown = ONLY.filter(n => n !== 'Icon' && !LIBRARY[n]), errors = {};
for (const n of ONLY) { if (unknown.includes(n)) continue; if (n !== 'Icon' && findComp(n)) { skipped.push(n); continue; } const before = new Set(page.children.map(c => c.id));
  try { created[n] = n === 'Icon' ? await icons() : await component(n, ...LIBRARY[n]); } catch (e) { errors[n] = e.message; for (const c of [...page.children]) if (!before.has(c.id)) c.remove(); } }
return { created, skipped, unknown, errors, available: ['Icon', ...Object.keys(LIBRARY)].length, notCreatedYet: Object.keys(LIBRARY).filter(n => !findComp(n)) };
