---
version: alpha
name: logorhythm
description: Give your terminal a visual language.
colors:
  primary: "#6334eb"
  lavender: "#b69aff"
  tint: "#f1edff"
  ink: "#16161a"
  muted: "#606069"
  canvas: "#f7f7f8"
  paper: "#ffffff"
  line: "#dedee3"
  terminal: "#141417"
  rule: "#38383f"
  silver: "#babac4"
  chalk: "#f5f5f7"
typography:
  wordmark:
    fontFamily: system-ui
    fontSize: 28px
    fontWeight: 700
    letterSpacing: -1.4px
    lineHeight: 1.2
  body:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  code:
    fontFamily: ui-monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 600
rounded:
  control: 8px
  panel: 12px
spacing:
  unit: 4px
  tight: 8px
  gap: 16px
  inset: 24px
  section: 32px
components:
  terminal-accent:
    backgroundColor: "{colors.terminal}"
    textColor: "{colors.lavender}"
  terminal-label:
    backgroundColor: "{colors.terminal}"
    textColor: "{colors.silver}"
  caption:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.muted}"
  divider:
    backgroundColor: "{colors.line}"
    height: 1px
  terminal-divider:
    backgroundColor: "{colors.rule}"
    height: 1px
  terminal:
    backgroundColor: "{colors.terminal}"
    textColor: "{colors.chalk}"
    typography: "{typography.code}"
    padding: "{spacing.inset}"
    rounded: "{rounded.panel}"
  preview:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.panel}"
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
  button-hover:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
  tab-active:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.primary}"
---
## Overview

**▁▃▆█▅▂ logorhythm**
Give your terminal a visual language.

Keep the name lowercase, including in headings and plugin labels. Use the full name at first mention. Reserve `lr` for command examples. The former command belongs only in migration notes and compatibility code.

The mark has six equal-width bars on a common baseline. Read left to right, their heights are **1, 3, 6, 8, 5, 2** eighths. In text use the exact Unicode sequence `▁▃▆█▅▂` with no spaces inside. In the browser use 5px bars, 2px gaps, a 28px peak and 12px before the wordmark. Keep it static, square-ended and single-color. Leave at least 8px clear around the pair.

## Colors

Use monochrome surfaces. Set ink on paper or canvas and chalk on terminal. Use muted for secondary labels on light backgrounds and silver on dark. Save electric violet (primary) for the mark, selections, focus and diagram edges. Tint is a light node fill. Lavender is the dark-surface accent. Keep meaning legible without color through labels, shapes and underlines. Aim for 4.5:1 text contrast or better. No gradients, neon glow or multi-color bars.

## Typography

Use system fonts offline. Set controls in compact semibold sans and preserve code in monospace with Menlo as a fallback. Keep terminal diagrams unwrapped at 1.15 line height. Preserve every alignment space. Never add letter spacing to box drawing.

## Layout

Start with the mark and name, then the tagline and a close control. Put the format selector above two equal panes with a 16px gutter. Align both 60px toolbars. Center short diagrams and left-align documents. At 800px and below, stack terminal before preview and keep controls reachable at 360px. Scroll oversized diagrams inside their pane.

## Elevation & Depth

Separate surfaces with one-pixel rules and negative space. Use line on paper and rule on terminal. Only the diagram canvas may have a faint 18px dot grid. Keep cards flat.

## Shapes

Use panel rounding for reading surfaces, control rounding for buttons and straight edges for the mark. Keep diagram diamonds distinct from action rectangles.

## Motion & Micro-interaction

Switch views immediately and keep each example's source state. Preserve keyboard focus. Show a visible focus ring on light and dark surfaces. Esc from the page controls hides the rich pane. Closing the tab always leaves the terminal running.

## Voice & Content Strategy

Lead with an action and its object. Use “View source”, “Show terminal”, “Close preview” and “Open preview”. Describe local files, privacy and side effects precisely. Keep errors short with a recovery step. Keep the tagline verbatim. No claims of automatic model selection or inline browser integration.

## Components

- **Terminal** — `@src/cli.ts` uses the signature only in help and demo. Color only the mark on truecolor terminals. Honor NO_COLOR. Keep stdin, file output and SVG exports free of banners and ANSI styling.
- **Browser** — `@src/page.ts` uses shared variables from `@src/brand.ts`. Label every control. Render source as text. Keep previews sandboxed and self-contained.
- **Diagrams** — `@src/diagram.ts` shares the palette with HTML and exports standalone geometry without external assets.

## Do's and Don'ts

Use this prompt when extending the UI:

> Read DESIGN.md and src/brand.ts. Extend the existing logorhythm preview using the shared tokens. Keep the six bars and lowercase name intact. Show the content first, provide explicit controls and keep terminal output composable. Verify keyboard use, narrow layouts and a real rendered example.

Avoid generic equalizers, music notes, mascots, animated waveforms, extra slogans and remote fonts. Never insert a logo into user content. When updating a token, change this file and the implementation together. Run `npm test` and `node test/browser.mjs --screenshot`. Inspect both panes in the resulting PNG before committing.

Format reference: [Google Labs DESIGN.md](https://github.com/google-labs-code/design.md).
