# From screens: details

## Reading the result of `find-patterns.js`
- A **group** has the same layer structure. **Looks** are its visual versions; `differs` compares each with the most used one.
- `alreadyExists`: a component on this page has the same structure. Compare before building a new one. Also search the libraries (`search_design_system`).
- Same structure is not always the same thing: a text in a box can be a button, a tab or a label. Look at the screens and split groups by meaning.
- The same thing with a different structure (with and without an icon) lands in two groups. Join them as variants if they belong together.

## Which ones become components
Good: used three times or more, a clear role, likely to change together. Not: page sections used once, layout wrappers, texts.
A different look is a variant only if it has a meaning (Secondary, Selected). One-off differences are usually mistakes: show them and ask whether to bring them in line.

## Plan table
| Component | Used | Variants | Properties | Doubts |
|---|---|---|---|---|

Names say what it is (`Product card`), not how it looks (`Grey box`). Text that varies becomes a text property; optional layers become boolean properties. Follow names the file already uses.

## Building and swapping
- `build-component.js` checks everything first and creates nothing if something is wrong. States that no screen shows, such as focus, are missing afterwards: say so.
- `swap-instances.js` carries over texts, images, nested icons, visibility and links. It compares every element before and after and keeps the original when anything would change.
- `kept` lists what was not replaced and why: mixed text styling, different layers, a prototype link that points at it. Go through it with the user.
- `overrides`: the instance needed its own fill. Many of the same mean that a variant is missing.
- Links on copied screens still lead to the original screens.
- Afterwards bind raw values to tokens if the component still has them.
