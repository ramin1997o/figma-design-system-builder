# Figma Design System Builder

An AI skill that builds a design system in Figma, in two ways:

**From a logo and a brand book (PDF)**
- Reads colours, fonts, logo rules and shape from the book, with page numbers
- Creates variables for colour (light and dark), type, spacing, radius and sizes, plus text, shadow, focus and grid styles
- Picks text and control colours by measured contrast and stops if a pair fails
- Creates 31 components with states and 16 starter icons, all bound to the variables
- Creates guide pages: cover, logo, colour, type, layout, rules and open questions
- Marks what is from the book and what is derived

**From finished screens**
- Finds repeated elements and their visual versions
- Turns them into components with variants and properties
- Replaces the copies with instances, on duplicated screens first. Anything that would look different is left alone

## Install in Claude Code
Download [`claude-skill.zip`](claude-skill.zip), unzip it and copy the `figma-design-system-builder` folder into `~/.claude/skills/`. Connect the Figma MCP server. It also exports `tokens.css` and DTCG `tokens.json` (Python 3).

Try:
- `build a design system from logo.svg and brandbook.pdf`
- `find repeated elements on these screens and make components`

## Install in Figma
Check first that your plan includes the Figma agent.

1. Download [`figma/figma-design-system-builder.md`](figma/figma-design-system-builder.md). One file covers both ways.
2. In the agent chat: **Add context → Skills → Add skill → Upload a file**.
3. From a brand: attach the logo (SVG) and the PDF (up to 5 MB) and type `/figma-design-system-builder build a design system from this logo and brand book`.
4. From screens: select them and type `/figma-design-system-builder find repeated elements and make components`.

Figma allows 65,536 characters per skill, so the scripts in this file are compacted. The readable versions are in [`claude-skill/figma-design-system-builder/scripts`](claude-skill/figma-design-system-builder/scripts).

## Known limits
- You need edit access and enough MCP calls. On the Starter plan calls are few and a collection has one mode, so dark values go into a separate collection.
- Brand fonts must be available in Figma. If not, the skill says so and uses a fallback.
- The icons are a neutral starter set. Date picker, charts, footer and other parts are not included; the skill lists what is missing.
- Values the brand book does not give are derived and need the brand owner's approval.
- States that no screen shows cannot be found on the screens.

Related: [Figma Design System Copilot](https://github.com/ramin1997o/figma-design-system-copilot)

## License
MIT (see LICENSE). Copyright (c) 2026 ramin1997o
