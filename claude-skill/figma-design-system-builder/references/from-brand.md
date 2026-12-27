# From a brand: details

## 1. Brand sheet
Fill this in before anything else. "Page" is the page of the brand book; write "derived" when it is not in the book.

| Topic | What to look for |
|---|---|
| Colours | exact HEX. If only CMYK, Pantone or a picture is given, say that the screen value is an estimate and ask for the official one |
| Colour roles | which one leads, which is an accent, limits ("sparingly", "never for text") |
| Type | families, weights, where each is used, licence |
| Logo | versions, clear space, smallest size, allowed backgrounds, forbidden uses |
| Shape | corners, lines, patterns, icon style |
| Pictures and voice | photo style, tone, words to use or avoid |

- When text and picture disagree, or two pages disagree, show both and ask.
- Colours sampled from the logo help to check the book. They do not replace it.
- A scanned book has no text layer: read the page images and have the user confirm every HEX.
- Large PDF: read the contents page first, then colour, type, logo and digital chapters. Figma's agent accepts PDFs up to 5 MB; ask for a smaller export if needed.

## 2. Fill in `BRAND` in `scripts/foundations.js`
- `colors`: `primary` is required. `secondary`, `neutral` and status colours only if the book has them. A dark brand colour described as "text" or "grey" is `neutral`.
- `fonts`: exact family names. If the family is not available in Figma the script says `FONT MISSING` and uses `fallbackFont`. Tell the user: a brand font usually has to be uploaded to the organisation or bought. Never swap it silently.
- `corner`: 0 sharp, 4 to 8 slightly rounded, 12 or more round.
- `derived`: list what you decided yourself.

What the script does: builds 11 steps per colour in OKLCH and keeps the exact brand colour as one of them; picks text, border and control colours by measured contrast (4.5:1 text, 3:1 controls) for light and dark; stops if a pair fails.

Read `notes` aloud to the user. The usual ones:
- **Brand colour close to error red:** danger needs an icon and words.
- **Light brand colour (yellow, sky blue):** fine as a button fill with dark text, not as text or icons on white.
- **Dark mode uses another step:** the exact colour would disappear on a dark page.

## 3. Starter plan
One mode per collection. Dark values then go into a separate "Color Dark" collection and mobile type sizes are left out. The result lists this in `limits`. Three pages per file: put guide and components on two of them.

## 4. Components
Run `scripts/components.js` in groups. Everything is bound to variables and styles. Results show `textPerVariant` where the text differs between variants and is edited on the layer.
- The 16 icons are a neutral starter set. If the brand has icons, use those: same names, 24 px frame.
- `Header` shows the brand name as text. Replace it with the `Logo` component where the brand book allows the background.
- A component the project needs but the library lacks: add it to `LIBRARY` in the same way, with all states.

## 5. Guide pages
Fill `LOGO` only from the book. Put derived values and open questions into `NOTES`; they are printed on the Rules page. Set `SAMPLE` to the product's languages: a missing letter falls back to another font and is easy to spot there.

## 6. Code
Save the plan result as `plan.json`, then:
```bash
python3 tools/export-tokens.py plan.json -o tokens
```
Writes `tokens.css` (light, dark, mobile type sizes, focus ring, reduced motion) and `tokens.json` in DTCG format. Fonts must be loaded by the project; check the licence for web use.
