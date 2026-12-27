// FOUNDATIONS. Run via use_figma. PHASE "plan" computes and returns everything without writing. "create" writes after approval.
// Safe to repeat: existing variables and styles are found by name; their values change only with UPDATE = true.
const PHASE = "plan";
const UPDATE = false;
const BRAND = {                       // from the brand book; every value that is not in it goes into "derived"
  name: "Brand",
  colors: { primary: "#1F5F4A" },     // optional: secondary, neutral, success, warning, danger, info
  fonts: { heading: "Inter", body: "Inter", mono: "Roboto Mono" },
  fallbackFont: "Inter",              // used only when the brand font is not available in Figma; always reported
  corner: 8,                          // base radius: 0 sharp, 4-8 soft, 12+ round
  derived: [],                        // e.g. ["corner", "fonts.mono"]
};

// ---------- colour maths (OKLCH) ----------
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const toHex = c => '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const toLch = h => { const [r, g, b] = rgb(h).map(lin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return { L: .2104542553 * l + .793617785 * m - .0040720468 * s, C: Math.hypot(A, B), H: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 }; };
const fromLch = (L, C, H) => { for (;; C -= .004) { const a = Math.max(0, C) * Math.cos(H * Math.PI / 180), b = Math.max(0, C) * Math.sin(H * Math.PI / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  const c = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  if (C <= 0 || c.every(v => v > -.0005 && v < 1.0005)) return toHex(c.map(v => gam(Math.max(0, v)))); } };   // lower chroma until the colour exists in sRGB
const lum = h => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

// ---------- primitives ----------
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950], LIGHT = [.975, .945, .89, .82, .73, .64, .56, .48, .39, .29, .215];
const notes = [], P = {}, anchor = {};
for (const [k, v] of Object.entries(BRAND.colors)) if (!/^#[0-9a-f]{6}$/i.test(v)) return { error: `colors.${k} must be a #RRGGBB value, got "${v}"` };
if (!BRAND.colors.primary) return { error: 'colors.primary is required' };
const ramp = (name, hex, exact) => {
  const b = toLch(hex), at = exact ? LIGHT.reduce((m, l, i) => Math.abs(l - b.L) < Math.abs(LIGHT[m] - b.L) ? i : m, 0) : -1;
  STEPS.forEach((s, i) => { const L = LIGHT[i], c = L > b.L ? ((1 - L) / (1 - b.L)) ** .8 : (L / b.L) ** .6; const dim = !exact && L < .35 ? .5 : 1;   // derived ramps: calm dark ends, they become dark-mode backgrounds
    P[`${name}/${s}`] = i === at ? hex.toLowerCase() : fromLch(L, b.C * Math.min(1, c) * dim, b.H); });
  if (exact) anchor[name] = STEPS[at];   // the brand colour itself, unchanged
};
const main = toLch(BRAND.colors.primary), near = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
ramp('primary', BRAND.colors.primary, true);
if (BRAND.colors.secondary) ramp('secondary', BRAND.colors.secondary, true);
if (BRAND.colors.neutral) ramp('neutral', BRAND.colors.neutral, true); else { ramp('neutral', fromLch(.55, Math.min(.012, main.C), main.H), false); notes.push('neutral: derived, a grey with a trace of the primary hue'); }
for (const [k, L, C, H] of [['success', .56, .13, 152], ['warning', .73, .15, 75], ['danger', .56, .19, 27], ['info', .56, .13, 245]]) {
  if (BRAND.colors[k]) ramp(k, BRAND.colors[k], true); else { ramp(k, fromLch(L, C, H), false); notes.push(`${k}: derived, not in the brand book`); }
}
if (main.C > .08 && near(main.H, toLch(P['danger/600']).H) < 22) notes.push('The primary colour is close to the error red. Destructive actions need an icon and clear wording, not colour alone.');
Object.assign(P, { 'neutral/0': '#ffffff', 'neutral/1000': '#000000', 'alpha/black-50': '#00000080', 'alpha/black-12': '#0000001f' });

// ---------- semantic colours: chosen by contrast, not by feel ----------
const S = {}, checks = [], idx = s => STEPS.indexOf(s);
const pick = (name, from, dir, against, min) => { for (let i = idx(from); i >= 0 && i < STEPS.length; i += dir) if (against.every(a => ratio(P[`${name}/${STEPS[i]}`], P[a]) >= min)) return `${name}/${STEPS[i]}`; return `${name}/${dir > 0 ? 950 : 50}`; };
const set = (n, l, d, use) => { S[n] = { light: l, dark: d, use }; };
const BG = { light: ['neutral/0', 'neutral/50'], dark: ['neutral/950', 'neutral/900', 'neutral/800'] };
set('bg/page', 'neutral/0', 'neutral/950', 'Page background'); set('bg/subtle', 'neutral/50', 'neutral/900', 'Quiet areas'); set('bg/surface', 'neutral/0', 'neutral/900', 'Cards, inputs');
set('bg/raised', 'neutral/0', 'neutral/800', 'Menus, dialogs'); set('bg/hover', 'neutral/100', 'neutral/700', 'Hover on rows and quiet buttons'); set('bg/pressed', 'neutral/200', ratio(P['neutral/50'], P['neutral/600']) >= 4.5 ? 'neutral/600' : 'neutral/700', 'Pressed rows and quiet buttons');
set('bg/disabled', 'neutral/100', 'neutral/800', 'Disabled controls'); set('bg/inverse', 'neutral/900', 'neutral/100', 'Tooltips, toasts'); set('bg/scrim', 'alpha/black-50', 'alpha/black-50', 'Behind dialogs');
set('text/primary', 'neutral/900', 'neutral/50', 'Main text'); set('text/secondary', pick('neutral', 600, 1, [...BG.light, 'neutral/100'], 4.5), pick('neutral', 300, -1, [...BG.dark, 'neutral/700'], 4.5), 'Supporting text');
set('text/tertiary', pick('neutral', 500, 1, BG.light, 4.5), pick('neutral', 400, -1, BG.dark, 4.5), 'Placeholders, hints'); set('text/disabled', 'neutral/400', 'neutral/600', 'Disabled only, contrast exempt');
set('text/inverse', 'neutral/0', 'neutral/900', 'On bg/inverse'); set('text/link', pick('primary', anchor.primary, 1, BG.light, 4.5), pick('primary', anchor.primary, -1, BG.dark, 4.5), 'Links');
set('border/default', 'neutral/200', 'neutral/700', 'Dividers, cards'); set('border/control', pick('neutral', 400, 1, BG.light, 3), pick('neutral', 600, -1, BG.dark, 3), 'Inputs, checkboxes');
set('border/focus', pick('primary', anchor.primary, 1, BG.light, 3), pick('primary', anchor.primary, -1, BG.dark, 3), 'Focus ring');
const pairs = [['text/primary', 'bg/page'], ['text/primary', 'bg/raised'], ['text/primary', 'bg/hover'], ['text/primary', 'bg/pressed'], ['text/secondary', 'bg/surface'], ['text/secondary', 'bg/hover'], ['text/tertiary', 'bg/surface'], ['text/link', 'bg/page'], ['text/inverse', 'bg/inverse'], ['border/control', 'bg/surface', 3], ['border/focus', 'bg/page', 3]];
// Filled controls: the brand step where possible, text colour by contrast, hover and pressed must keep the same text readable
const solid = (role, name, start) => {
  const out = {};
  for (const [mode, page] of [['light', 'neutral/0'], ['dark', 'neutral/950']]) {
    let i = idx(start); const contrast = () => ratio(P[`${name}/${STEPS[i]}`], P[page]);
    if (mode === 'dark') while (i > 0 && contrast() < 3) i--;                   // brand books rarely define dark mode, so this step may move
    else if (contrast() < 3) notes.push(`${role}: the exact brand colour has only ${contrast().toFixed(1)}:1 against white. The label stays readable, but never use this colour for text or icons on white.`);
    if (STEPS[i] !== start && anchor[name]) notes.push(`${role} in dark mode uses ${name}/${STEPS[i]}: the exact brand colour is too dark on a dark page`);
    const bg = P[`${name}/${STEPS[i]}`], on = ratio(bg, '#ffffff') >= 4.5 ? 'neutral/0' : ratio(bg, P['neutral/950']) >= 4.5 ? 'neutral/950' : 'neutral/1000';
    const good = d => [1, 2].every(n => i + d * n >= 0 && i + d * n < STEPS.length && ratio(P[`${name}/${STEPS[i + d * n]}`], P[on]) >= 4.5), d = good(1) ? 1 : -1;   // darker if the label stays readable, else lighter
    const step = n => `${name}/${STEPS[Math.max(0, i + d * n)]}`;
    out[mode] = { bg: step(0), hover: step(1), pressed: step(2), on };
  }
  for (const [k, use] of [['bg', ''], ['hover', ' on hover'], ['pressed', ' pressed'], ['on', ': text and icons on it']]) set(`${role}/${k}`, out.light[k], out.dark[k], role.replace('/', ' ') + use);
  for (const k of ['bg', 'hover', 'pressed']) pairs.push([`${role}/on`, `${role}/${k}`]);
};
solid('action/primary', 'primary', anchor.primary); solid('action/danger', 'danger', anchor.danger || 600);
if (BRAND.colors.secondary) solid('action/accent', 'secondary', anchor.secondary);
for (const k of ['success', 'warning', 'danger', 'info']) {
  set(`status/${k}/bg`, `${k}/50`, `${k}/950`, `${k} background`); set(`status/${k}/border`, `${k}/300`, `${k}/800`, `${k} border`);
  set(`status/${k}/text`, pick(k, 700, 1, [`${k}/50`, 'neutral/0'], 4.5), pick(k, 300, -1, [`${k}/950`, 'neutral/900'], 4.5), `${k} text and icon`); pairs.push([`status/${k}/text`, `status/${k}/bg`], [`status/${k}/text`, 'bg/surface']);
}
for (const [fg, bg, min = 4.5] of pairs) for (const m of ['light', 'dark']) { const r = ratio(P[S[fg][m]], P[S[bg][m]]); checks.push({ fg, bg, mode: m, ratio: Math.round(r * 100) / 100, min, ok: r >= min }); }
const failed = checks.filter(c => !c.ok);

// ---------- sizes, type, effects ----------
const c = BRAND.corner, num = {};
[0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96].forEach(v => num[`space/${v}`] = [v, ['GAP', 'WIDTH_HEIGHT']]);
Object.entries({ none: 0, sm: Math.round(c / 2), md: c, lg: Math.round(c * 1.5), xl: c * 2, full: 999 }).forEach(([k, v]) => num[`radius/${k}`] = [v, ['CORNER_RADIUS']]);
Object.entries({ 'control/sm': 32, 'control/md': 40, 'control/lg': 48, 'icon/sm': 16, 'icon/md': 20, 'icon/lg': 24 }).forEach(([k, v]) => num[`size/${k}`] = [v, ['WIDTH_HEIGHT']]);
Object.entries({ 'border/thin': 1, 'border/thick': 2 }).forEach(([k, v]) => num[k] = [v, ['STROKE_FLOAT']]);
Object.entries({ 'duration/fast': 120, 'duration/base': 200, 'duration/slow': 320, 'breakpoint/tablet': 768, 'breakpoint/desktop': 1280 }).forEach(([k, v]) => num[k] = [v, []]);
// name: [desktop size, line, mobile size, line, weight, family role]
const TYPE = { display: [56, 64, 40, 48, 'bold', 'heading'], h1: [40, 48, 32, 40, 'bold', 'heading'], h2: [32, 40, 28, 36, 'bold', 'heading'], h3: [24, 32, 22, 28, 'semibold', 'heading'], h4: [20, 28, 18, 24, 'semibold', 'heading'],
  'body-lg': [18, 28, 18, 28, 'regular', 'body'], body: [16, 24, 16, 24, 'regular', 'body'], 'body-sm': [14, 20, 14, 20, 'regular', 'body'], label: [14, 20, 14, 20, 'medium', 'body'], 'label-lg': [16, 24, 16, 24, 'medium', 'body'], caption: [12, 16, 12, 16, 'regular', 'body'], code: [14, 20, 14, 20, 'regular', 'mono'] };
const avail = await figma.listAvailableFontsAsync(), fam = {}, face = {};
for (const role of ['heading', 'body', 'mono']) {
  const want = BRAND.fonts[role] || BRAND.fonts.body, has = f => avail.some(a => a.fontName.family === f);
  fam[role] = has(want) ? want : BRAND.fallbackFont; if (!has(want)) notes.push(`FONT MISSING: "${want}" (${role}) is not available in Figma. ${BRAND.fallbackFont} is used instead until the font is added.`);
  const st = avail.filter(a => a.fontName.family === fam[role]).map(a => a.fontName.style); if (!st.length) return { error: `Fallback font "${fam[role]}" is not available either` };
  const f = (...n) => n.find(x => st.includes(x)); face[role] = { regular: f('Regular', 'Book', 'Roman') || st[0] };
  face[role].medium = f('Medium', 'Semi Bold', 'SemiBold', 'Bold') || face[role].regular; face[role].semibold = f('Semi Bold', 'SemiBold', 'Semibold', 'Demi Bold', 'Bold', 'Medium') || face[role].regular; face[role].bold = f('Bold', 'Semi Bold', 'SemiBold', 'Heavy') || face[role].semibold;
}
const css = n => `var(--${n.replace(/\//g, '-')})`;
if (PHASE === 'plan') return { brand: BRAND.name, notes, derived: BRAND.derived, anchors: anchor, primitives: P, semantic: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, [v.light, v.dark, v.use]])),
  numbers: Object.fromEntries(Object.entries(num).map(([k, v]) => [k, v[0]])), type: TYPE, families: fam, faces: face, contrast: { checked: checks.length, failed, lowest: [...checks].sort((a, b) => a.ratio / a.min - b.ratio / b.min).slice(0, 6) } };
if (failed.length) return { error: 'Contrast checks failed, nothing was created', failed };

// ---------- create ----------
const log = { collections: {}, created: 0, updated: 0, kept: 0, styles: { created: [], kept: [] }, limits: [] };
const cols = await figma.variables.getLocalVariableCollectionsAsync(), all = await figma.variables.getLocalVariablesAsync();
const col = (name, modes) => {
  let k = cols.find(x => x.name === name); if (!k) { k = figma.variables.createVariableCollection(name); k.renameMode(k.modes[0].modeId, modes[0]); cols.push(k); }
  const ids = modes.map((m, i) => { const e = k.modes.find(x => x.name === m) || (i === 0 ? k.modes[0] : null); if (e) return e.modeId; try { return k.addMode(m); } catch (e2) { log.limits.push(`${name}: mode "${m}" could not be added (${e2.message})`); return null; } });
  log.collections[name] = k.id; return { k, ids };
};
const val = v => typeof v === 'string' && v[0] === '#' ? { r: parseInt(v.slice(1, 3), 16) / 255, g: parseInt(v.slice(3, 5), 16) / 255, b: parseInt(v.slice(5, 7), 16) / 255, a: v.length > 7 ? parseInt(v.slice(7, 9), 16) / 255 : 1 } : v;
const byName = {};
const put = (g, name, type, values, scopes, use, web) => {
  let v = all.find(x => x.name === name && x.variableCollectionId === g.k.id); const fresh = !v;
  if (!v) { v = figma.variables.createVariable(name, g.k, type); v.scopes = scopes; v.setVariableCodeSyntax('WEB', css(web || name)); if (use) v.description = use; }
  if (fresh || UPDATE) values.forEach((x, i) => { if (g.ids[i]) v.setValueForMode(g.ids[i], x && x.alias ? { type: 'VARIABLE_ALIAS', id: x.alias.id } : val(x)); });
  log[fresh ? 'created' : UPDATE ? 'updated' : 'kept']++; return byName[name] = v;
};
const prim = col('Primitives', ['Value']); for (const [k, v] of Object.entries(P)) put(prim, k, 'COLOR', [v], [], '');
const scope = n => /^text|\/text$|\/on$/.test(n) ? ['TEXT_FILL', 'SHAPE_FILL', 'STROKE_COLOR'] : /border/.test(n) ? ['STROKE_COLOR', 'EFFECT_COLOR'] : ['FRAME_FILL', 'SHAPE_FILL'];
const color = col('Color', ['Light', 'Dark']); for (const [k, v] of Object.entries(S)) put(color, `color/${k}`, 'COLOR', [{ alias: byName[v.light] }, { alias: byName[v.dark] }], scope(k), v.use);
if (!color.ids[1]) { const d = col('Color Dark', ['Dark']); for (const [k, v] of Object.entries(S)) { const keep = byName[`color/${k}`]; put(d, `color/${k}`, 'COLOR', [{ alias: byName[v.dark] }], scope(k), v.use); byName[`color/${k}`] = keep; } log.limits.push('Dark values are in a separate collection "Color Dark". A real switch needs a plan with several modes.'); }
const size = col('Size', ['Value']); for (const [k, [v, s]] of Object.entries(num)) put(size, k, 'FLOAT', [v], s, '');
const type = col('Type', ['Desktop', 'Mobile']);
for (const r of Object.keys(fam)) put(type, `font/${r}`, 'STRING', [fam[r], fam[r]], ['FONT_FAMILY'], '');
for (const [k, t] of Object.entries(TYPE)) { put(type, `type/${k}/size`, 'FLOAT', [t[0], t[2]], ['FONT_SIZE'], ''); put(type, `type/${k}/line`, 'FLOAT', [t[1], t[3]], ['LINE_HEIGHT'], ''); }
const texts = await figma.getLocalTextStylesAsync(), effects = await figma.getLocalEffectStylesAsync(), grids = await figma.getLocalGridStylesAsync();
const style = (list, name, make) => { if (list.some(s => s.name === name)) { log.styles.kept.push(name); return null; } const s = make(); s.name = name; log.styles.created.push(name); return s; };
for (const [k, t] of Object.entries(TYPE)) {
  const fn = { family: fam[t[5]], style: face[t[5]][t[4]] }; await figma.loadFontAsync(fn);
  const s = style(texts, `type/${k}`, () => figma.createTextStyle()); if (!s) continue;
  s.fontName = fn; s.fontSize = t[0]; s.lineHeight = { unit: 'PIXELS', value: t[1] };
  s.setBoundVariable('fontFamily', byName[`font/${t[5]}`]); s.setBoundVariable('fontSize', byName[`type/${k}/size`]); s.setBoundVariable('lineHeight', byName[`type/${k}/line`]);
}
const shadow = (y, blur, a, spread = 0) => ({ type: 'DROP_SHADOW', visible: true, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0, a }, offset: { x: 0, y }, radius: blur, spread });
for (const [n, e] of [['elevation/1', [shadow(1, 2, .1)]], ['elevation/2', [shadow(4, 12, .12)]], ['elevation/3', [shadow(12, 32, .18)]]]) { const s = style(effects, n, () => figma.createEffectStyle()); if (s) s.effects = e; }
const ring = style(effects, 'focus/ring', () => figma.createEffectStyle());
if (ring) ring.effects = [['color/border/focus', 4], ['color/bg/page', 2]].map(([v, w]) => figma.variables.setBoundVariableForEffect(shadow(0, 0, 1, w), 'color', byName[v]));
for (const [n, count, gutter, offset] of [['grid/desktop', 12, 24, 80], ['grid/tablet', 8, 24, 32], ['grid/mobile', 4, 16, 16]]) { const s = style(grids, n, () => figma.createGridStyle()); if (s) s.layoutGrids = [{ pattern: 'COLUMNS', alignment: 'STRETCH', count, gutterSize: gutter, offset, visible: true, color: { r: 1, g: 0, b: 0, a: .08 } }]; }
return { ...log, notes, contrast: `${checks.length} pairs checked, 0 failed` };
