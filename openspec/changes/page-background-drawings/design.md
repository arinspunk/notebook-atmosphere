# Design

## Context

- The page background is `--color-bg` on `body` (`base.css`). The markup is `body > header.site-header + main.app`; the header is `position: sticky`, as wide as the body up to `--measure-full` (1600 px), with no background of its own.
- Text that sits directly on the page today: the header, the status messages that `app.ts` puts in `.app` (`loading`, `error`, `empty`, `not-found`, the last with a link), and the whole index (`post-list` title and `post-card` bylines). The `threadError` message replaces the image slot inside `.post`, on the white sheet. The bottom bar of arrows already has `--color-bg` behind it.
- The sheet's ring holes are transparent and show the page background (`post.css`).
- During a page turn the sheet, notes, header and arrows have their own view-transition names; everything else is the `root` snapshot, which the browser cross-fades by default. After the update, `app.ts` scrolls to the top, so the old and new root snapshots can show the background at different scroll offsets.
- Vite never inlines assets (`assetsInlineLimit: 0`), so a `url()` in CSS becomes a hashed file of the site, under `img-src 'self'`.
- The artwork: `Claude outputs/fundo.jpg` (not versioned), 1920 × 1541, the collage in black on white, already composed by the author with no edges of cut-outs. 70 % of its pixels are pure white; the rest of the paper is off-white and JPG noise. No edge cuts a drawing. (An earlier collage, `fundo.png`, 1920 × 6023 with transparency, had scan noise and faint straight edges of its cut-outs; it is no longer used.)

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

A `body::before` layer is painted with `background-color: var(--color-bg-drawings)` and masked by the artwork (`mask-image: url("../assets/images/page-drawings.webp")`). Only the artwork's alpha matters, so its own black is irrelevant; a partly transparent pencil line comes out as a lighter pink, and changing the token recolours it.

*Alternatives:* the artwork as `background-image` with the pink inside the file: the colour would be a literal hidden in an asset, outside the tokens test, and a dark mode would need another file. An SVG cannot read the page's custom properties when loaded through `url()`. A traced SVG (tried: 587 KB, 243 KB with gzip) scales without blur, but tracing evens out the strokes and drops the fine pencil lines and greys, which is what makes them look drawn by a child; inlining it to colour it with `fill: var(…)` would put 587 KB of markup in `index.html`. The source JPG itself has no transparency; using it with `mask-mode: luminance` needs an inverted image, weighs 640 KB or more and spreads JPG halos as a pink haze; with `mix-blend-mode: multiply` it weighs 440 KB or more, bakes the colour into the file and blends a layer as tall as the page. `overlay` does not drop the white: it turns the page white.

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
  mask: url("../assets/images/page-drawings.webp") top center / max(100%, var(--bg-drawings-min-width)) auto repeat-y;
}
```

- `body` is positioned but has no `z-index`, so it is not a stacking context. The layer goes to the root's negative layer: above the canvas, which paints `--color-bg`, and below all content. The sticky header (`z-index: 100`), the bar of arrows and the viewer's top layer stay above it.
- `min-height: 100dvh` makes the layer reach the bottom of the screen on short pages (status messages).
- `max(100%, --bg-drawings-min-width)`: as wide as the page, but on a phone wider than the screen and centred. The overflow is cut by the mask's area, which is the layer's box (the body's width), so there is no horizontal scroll. Height `auto` keeps the artwork's proportion; `repeat-y` tiles it, which works because its edges cut no drawing.
- The `@supports` guard is the fail-safe of the spec: without masks the layer is not painted at all. The `screen` media keeps it out of print.

*Alternatives:* `background-attachment: fixed` or a `position: fixed` layer: Safari on iOS ignores the first, and a fixed window shows the same band of drawings whatever the scroll, which reads as a sticker over the page rather than the page itself. Putting the layer on `.app` would leave the header's sides and the gutters out.

### 3. Tokens

In `theme.css`, next to the accent:

- `--color-bg-drawings: #fba5a5;` decorative only (the value was tuned by the author by eye, from `#FC9494`). The existing test that forbids the accent in `color`, `outline`… is extended to this token. It is not one of the contrast test's backgrounds, but the header's ink sits over it (decision 4), so a test checks `--color-ink` on it: 9.00:1 today.
- `--bg-drawings-min-width: 48rem;` (768 px: the drawings at about 60 % of the artwork's size). The exact value is tuned by eye during the browser check; changing it changes nothing else.

### 4. Paper behind the text on the page, except the header

- **Header:** no background of its own; its text passes over the drawings while scrolling. A full-width strip of `--color-bg` behind it was tried and dropped by the author. The header is two short links in `--color-ink`, which keeps 9:1 over the drawings' pink, so it reads; a test checks that contrast, so a darker drawings colour cannot slip in.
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

A new `tooling/background.py` turns `fundo.jpg` into `src/assets/images/page-drawings.webp`, like `tooling/fonts.py` does for the fonts: it takes the source path as an argument, since the original is not versioned, and needs Pillow, numpy and scipy. At full resolution:

1. **Alpha:** from the source's own transparency if it has one; otherwise 255 minus the luminance, so white is transparent, black opaque and the pencil greys partly transparent.
2. **Paper noise:** alpha below 16 becomes 0 (off-white paper and JPG noise).
3. **Specks:** blobs under 4 px become transparent.
4. **Export:** at the source's width, never wider than 1920 px, as WebP with alpha at quality 50 (351 KB for 1920 × 1541).

No downscaling: the author asked to keep the strokes as they are, and 1920 px fits the budget. The cleaning is deliberately light. A stronger one, written for the earlier collage (removing faint straight runs, specks under 12 px), also erased real pencil on this one: a hatched frame, the grey fill of a word. The thresholds were chosen by comparing crops of the source and the result painted in the site's pinks; they live as constants at the top of the script.

A style test reads the file from disk and checks its WebP header: the `RIFF`/`WEBP` signature, a `VP8X` chunk with the alpha flag, a canvas 1920 px wide, and a size of at most 450 KB. The budget leaves room for a retouched collage without letting a lossless export in. `tests/node-fs.d.ts` declares the binary read it needs, as there are no Node types.

## Risks / Trade-offs

- [A mask on a layer as tall as the page may repaint slowly on modest phones, or during a page turn] → Check on the author's iPhone 8 and in Chrome with paint flashing. If it stutters: `will-change: transform` on the layer to keep it on its own compositor layer, or a smaller export (1231 px, about 170 KB).
- [On screens wider than 1920 px the raster is enlarged and looks a little softer] → Accepted: it is a faint background behind the sheet.
- [The cleaning could erase faint pencil] → Kept light and checked by eye on comparison crops; the thresholds are constants in the script, easy to tune and rerun.
- [The header's text passes over drawings while scrolling] → Accepted by the author; the contrast test keeps it readable.
- [`max()` mixing a percentage and a length in `mask-size`] → Supported by current engines; checked in Chrome, Firefox and Safari. If one fails, the guard does not catch it, so the browser check looks for a missing or distorted background.
- [The ring holes now show bits of drawing] → Intended; checked by eye.
- [Overlap with `swipe-navigation`, uncommitted, in `theme.css` and `tests/styles.test.ts`] → Apply after it is committed.

## Migration Plan

Styles and one asset; nothing to migrate. Rollback: revert the change.
