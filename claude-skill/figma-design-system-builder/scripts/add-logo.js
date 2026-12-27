// ADD LOGO (writes one component). Run via use_figma. The logo's shapes and colours are never changed.
const PAGE_ID = null;
const SVG = `REPLACE_ME`;          // the original SVG file as text. For PNG upload the image first and set NODE_ID
const NODE_ID = null;              // or: a frame/image/vector that is already in the file
const NAME = "Logo";
await figma.setCurrentPageAsync(PAGE_ID ? await figma.getNodeByIdAsync(PAGE_ID) : figma.root.children[0]);
const page = figma.currentPage; if (page.findOne(n => n.type === 'COMPONENT' && n.name === NAME)) return { skipped: `"${NAME}" already exists` };
let n; if (NODE_ID) { const s = await figma.getNodeByIdAsync(NODE_ID); if (!s) return { error: 'NODE_ID not found' }; n = s.clone(); page.appendChild(n); if (!('children' in n)) { const f = figma.createFrame(); f.resize(n.width, n.height); f.fills = []; page.appendChild(f); f.appendChild(n); n.x = n.y = 0; n = f; } }
else { if (!/<svg[\s>]/i.test(SVG)) return { error: 'SVG text is missing' }; n = figma.createNodeFromSvg(SVG); page.appendChild(n); }
n.x = page.children.filter(c => c !== n).reduce((m, c) => Math.max(m, c.x + c.width), -160) + 160; n.y = 0;
const c = figma.createComponentFromNode(n); c.name = NAME; c.description = 'Original logo from the supplied file. Do not redraw, recolour or stretch.'; if ('lockAspectRatio' in c) c.lockAspectRatio();
const colours = new Set(); for (const x of c.findAll(() => true)) for (const p of [...(Array.isArray(x.fills) ? x.fills : []), ...(Array.isArray(x.strokes) ? x.strokes : [])]) if (p.type === 'SOLID' && p.visible !== false) colours.add('#' + [p.color.r, p.color.g, p.color.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''));
return { createdNodeIds: [c.id], logo: c.id, width: Math.round(c.width), height: Math.round(c.height), colours: [...colours].slice(0, 20), hasImage: c.findAll(x => Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')).length > 0 };
