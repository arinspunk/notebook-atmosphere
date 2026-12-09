# Design

## Context

- The page background is `--color-bg` on `body` (`base.css`). The markup is `body > header.site-header + main.app`; the header is `position: sticky`, as wide as the body up to `--measure-full` (1600 px), with no background of its own.
- Text that sits directly on the page today: the header, the status messages that `app.ts` puts in `.app` (`loading`, `error`, `empty`, `not-found`, the last with a link), and the whole index (`post-list` title and `post-card` bylines). The `threadError` message replaces the image slot inside `.post`, on the white sheet. The bottom bar of arrows already has `--color-bg` behind it.
- The sheet's ring holes are transparent and show the page background (`post.css`).
- During a page turn the sheet, notes, header and arrows have their own view-transition names; everything else is the `root` snapshot, which the browser cross-fades by default. After the update, `app.ts` scrolls to the top, so the old and new root snapshots can show the background at different scroll offsets.
- Vite never inlines assets (`assetsInlineLimit: 0`), so a `url()` in CSS becomes a hashed file of the site, under `img-src 'self'`.
- The artwork: `Claude outputs/fundo.svg`, one `<path>` with `fill-rule="evenodd"` and no `fill` (so black), `viewBox="0 0 1231 3864"`, 587 KB, 243 KB with gzip. Its top and bottom edges cut no drawing.

## Goals / Non-Goals

**Goals:**
- The drawings' colour lives in `theme.css`, not in the artwork.
- Any failure (no mask support, file missing) leaves today's plain background, never a solid block of colour over the page.
- No new markup and no script: styles and one asset.

**Non-Goals:**
- Parallax or a background fixed to the viewport.
- Reworking the index's design beyond putting it on paper.

## Decisions

### 1. The artwork is a mask painted with a token

A `body::before` layer is painted with `background-color: var(--color-bg-drawings)` and masked by the artwork (`mask-image: url("../assets/images/page-drawings.svg")`). Only the artwork's shape matters, so its own black is irrelevant, and changing the token recolours it.

*Alternatives:* the artwork as `background-image` with the pink inside the file: the colour would be a literal hidden in an asset, outside the tokens test, and a dark mode would need another file. An SVG cannot read the page's custom properties when loaded through `url()`. Inlining the SVG in the DOM to colour it with `fill: var(…)` would put 587 KB of markup in `index.html`. The PNG export: a fixed resolution, and 2.4 MB.

### 2. One layer behind everything, scrolling with the page

In `layout.css`, under `@media screen` and `@supports (mask-image: none)`:

```css
body { position: relative; min-height: 100dvh; }

body::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-color: var(--color-bg-drawings);
  mask: url("../assets/images/page-drawings.svg") top center / max(100%, var(--bg-drawings-min-width)) auto repeat-y;
}
```

- `body` is positioned but has no `z-index`, so it is not a stacking context. The layer goes to the root's negative layer: above the canvas, which paints `--color-bg`, and below all content. The sticky header (`z-index: 100`), the bar of arrows and the viewer's top layer stay above it.
- `min-height: 100dvh` makes the layer reach the bottom of the screen on short pages (status messages).
- `max(100%, --bg-drawings-min-width)`: as wide as the page, but on a phone wider than the screen and centred. The overflow is cut by the mask's area, which is the layer's box (the body's width), so there is no horizontal scroll. Height `auto` keeps the artwork's proportion; `repeat-y` tiles it, which works because its edges cut no drawing.
- The `@supports` guard is the fail-safe of the spec: without masks the layer is not painted at all. The `screen` media keeps it out of print.

*Alternatives:* `background-attachment: fixed` or a `position: fixed` layer: Safari on iOS ignores the first, and a fixed window over a 1:3 artwork shows only a band of it on a wide screen. Putting the layer on `.app` would leave the header's sides and the gutters out.

### 3. Tokens

In `theme.css`, next to the accent:

- `--color-bg-drawings: #FC9494;` decorative only. It is not added to the contrast test's backgrounds, because text never sits on it (decision 4), and the existing test that forbids the accent in `color`, `outline`… is extended to this token.
- `--bg-drawings-min-width: 48rem;` (768 px: the drawings at about 60 % of the artwork's size). The exact value is tuned by eye during the browser check; changing it changes nothing else.

### 4. Paper behind every text on the page

- **Header:** `background: var(--color-bg)` would stop at the header's 1600 px. A `border-image` with no border paints the strip from edge to edge without new markup:
  `border-image: conic-gradient(var(--color-bg) 0 0) fill 0 / / 0 100vw;`
  The outset is cut at the viewport, so it never causes a horizontal scroll.
- **Status messages:** `.status` becomes a slip: `--color-surface`, padding, `--radius-sm`, `--shadow-note`, `inline-size: fit-content`, tilted slightly like the sheet. The grey keeps 7.5:1 on white. Inside the sheet, `post.css` resets it (`.post .status`: no background, padding, shadow or tilt), since the sheet is already paper; that is the context styling its content, and needs no new modifier or code.
- **Index:** `.post-list` gets the same paper as the sheet (surface, padding, `--radius-sm`, `--shadow-sheet`), without rings.

*Alternative:* darkening the muted grey only fixes contrast; the text would still be read over handwritten words.

### 5. No cross-fade of the root during a page turn

In `page-turn.css`:

```css
:root[data-page-turn]::view-transition-old(root),
:root[data-page-turn]::view-transition-new(root) { animation: none; }
```

The new root snapshot, opaque, sits over the old one, so the page around the sheet changes at once, as the arrows already do. Without it, turning after scrolling down would cross-fade two copies of the drawings at different offsets. The reduced-motion backstop needs no entry: nothing is animated.

### 6. The artwork file and its check

The author's optimised `fundo.svg` is copied as `src/assets/images/page-drawings.svg`, unchanged. A style test reads it from disk and fails if it has `<script`, an `on…=` attribute, `href`, or `<image`, or if its gzip size exceeds 256 KB (`node:zlib`'s `gzipSync`; `tests/node-fs.d.ts` gains its declaration, as there are no Node types). The 256 KB budget leaves room over today's 243 KB without letting a non-optimised export (383 KB) in.

## Risks / Trade-offs

- [A complex vector mask on a layer as tall as the page may repaint slowly on modest phones, or during a page turn] → Check on the author's iPhone 8 and in Chrome with paint flashing. If it stutters: `will-change: transform` on the layer to keep it on its own compositor layer, a lower `floatPrecision` in the SVG, or, last, a PNG mask at 960 px.
- [`max()` mixing a percentage and a length in `mask-size`] → Supported by current engines; checked in Chrome, Firefox and Safari. If one fails, the guard does not catch it, so the browser check looks for a missing or distorted background.
- [The ring holes now show bits of drawing] → Intended; checked by eye.
- [Overlap with `swipe-navigation`, uncommitted, in `theme.css` and `tests/styles.test.ts`] → Apply after it is committed.

## Migration Plan

Styles and one asset; nothing to migrate. Rollback: revert the change.
