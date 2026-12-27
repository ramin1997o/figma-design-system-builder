#!/usr/bin/env python3
"""tokens.css and tokens.json (DTCG format) from the plan that foundations.js returns. Usage: export-tokens.py plan.json -o out/"""
import argparse, json
from pathlib import Path
ap = argparse.ArgumentParser(); ap.add_argument('plan'); ap.add_argument('-o', '--out', default='tokens'); a = ap.parse_args()
P = json.load(open(a.plan, encoding='utf-8')); out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
if P.get('contrast', {}).get('failed'): raise SystemExit('The plan has failed contrast checks. Fix it first.')
v = lambda n: '--' + n.replace('/', '-'); W = dict(regular=400, medium=500, semibold=600, bold=700); q = lambda s: '"' + s.replace('"', '') + '"'
px = lambda k, x: f'{x}ms' if k.startswith('duration') else f'{x}px'
fb = dict(heading='system-ui, sans-serif', body='system-ui, sans-serif', mono='ui-monospace, monospace')
sem = lambda i: [f"  {v('color/' + k)}: var({v(x[i])});" for k, x in P['semantic'].items()]
size = lambda s, l: [f'  {v(f"type/{k}/size")}: {t[s] / 16:g}rem;\n  {v(f"type/{k}/line")}: {t[l] / 16:g}rem;' for k, t in P['type'].items()]
L = [f"/* {P['brand']}: generated, edit the plan instead */", ':root {', '  color-scheme: light;'] + [f'  {v(k)}: {x};' for k, x in P['primitives'].items()] + sem(0) + [f'  {v(k)}: {px(k, x)};' for k, x in P['numbers'].items()] + [f"  {v('font/' + k)}: {q(x)}, {fb[k]};" for k, x in P['families'].items()] + size(2, 3)
L += ['  --elevation-1: 0 1px 2px #0000001a;', '  --elevation-2: 0 4px 12px #0000001f;', '  --elevation-3: 0 12px 32px #0000002e;', '  --focus-ring: 0 0 0 2px var(--color-bg-page), 0 0 0 4px var(--color-border-focus);', '  --z-menu: 100;\n  --z-dialog: 200;\n  --z-toast: 300;\n  --z-tooltip: 400;', '}', f"@media (min-width: {P['numbers']['breakpoint/tablet']}px) {{ :root {{"] + size(0, 1) + ['} }', '[data-theme="dark"] {', '  color-scheme: dark;'] + sem(1) + ['}', '@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {', '  color-scheme: dark;'] + sem(1) + ['} }', '@media (prefers-reduced-motion: reduce) { :root { --duration-fast: 0ms; --duration-base: 0ms; --duration-slow: 0ms; } }']
L += [f".type-{k} {{ font: {W[t[4]]} var({v(f'type/{k}/size')})/var({v(f'type/{k}/line')}) var({v('font/' + t[5])}); }}" for k, t in P['type'].items()]
(out / 'tokens.css').write_text('\n'.join(L) + '\n', encoding='utf-8')
D = {}
def put(path, val, typ, **x):
    d = D
    for p in path.split('/')[:-1]: d = d.setdefault(p, {})
    d[path.split('/')[-1]] = {'$value': val, '$type': typ, **x}
ref = lambda n: '{primitive.' + n.replace('/', '.') + '}'
for k, x in P['primitives'].items(): put('primitive/' + k, x, 'color')
for k, x in P['semantic'].items(): put('color/' + k, ref(x[0]), 'color', **{'$description': x[2], '$extensions': {'mode': {'light': ref(x[0]), 'dark': ref(x[1])}}})
for k, x in P['numbers'].items(): put(k, {'value': x, 'unit': 'ms' if k.startswith('duration') else 'px'}, 'duration' if k.startswith('duration') else 'dimension')
for k, x in P['families'].items(): put('font/' + k, x, 'fontFamily')
for k, t in P['type'].items(): put('type/' + k, {'fontFamily': '{font.' + t[5] + '}', 'fontSize': {'value': t[0], 'unit': 'px'}, 'lineHeight': round(t[1] / t[0], 3), 'fontWeight': W[t[4]], 'letterSpacing': {'value': 0, 'unit': 'px'}}, 'typography')
(out / 'tokens.json').write_text(json.dumps(D, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f"{out}/tokens.css, {out}/tokens.json: {len(P['primitives'])} primitives, {len(P['semantic'])} semantic colours, {len(P['numbers'])} sizes, {len(P['type'])} type styles")
