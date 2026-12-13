# Tasks

Apply after `swipe-navigation` is committed: both touch `theme.css` and `tests/styles.test.ts`.

## 1. Artwork and tokens

- [x] 1.1 Write `tooling/background.py` (design, decision 6): it reads the image given as argument, takes its alpha from its own transparency or from 255 minus its luminance, removes the paper noise and the specks (thresholds as constants at the top), and writes `src/assets/images/page-drawings.webp` at the source's width, at most 1920 px (WebP with alpha, quality 50). Run it on `Claude outputs/fundo.jpg`; document it in the README next to `fonts.py` (`pip install pillow numpy scipy`). Point the mask in `layout.css` and its test at `page-drawings.webp`, and check the file in `tests/background.test.ts`: WebP header (`RIFF`/`WEBP` signature, `VP8X` with the alpha flag, canvas width 1920) and size (at most 450 KB), with the binary read declared in `tests/node-fs.d.ts`. Verify the tests pass, and that they fail on a PNG, on a WebP without alpha, on another width and on a file over the budget; compare crops of the source and the result painted in the site's pinks.
- [x] 1.2 Add `--color-bg-drawings: #fba5a5` (decorative only, commented like the accent) and `--bg-drawings-min-width: 48rem` to `theme.css` (decision 3). Extend the test that forbids the accent in `color`, `outline`, `outline-color`, `text-decoration-color` and `caret-color` to `--color-bg-drawings` too, and add a contrast test of `--color-ink` on `--color-bg-drawings` (at least 4.5:1, for the header; decision 4). Verify they pass, that the first fails on `.x { color: var(--color-bg-drawings) }`, and the second on a drawings colour of `#a05050`.

## 2. Background layer

- [x] 2.1 In `layout.css`, under `@media screen` and `@supports (mask-image: none)`, position `body` with `min-height: 100dvh` and add the `body::before` layer: `z-index: -1`, no pointer events, `background-color: var(--color-bg-drawings)`, masked by the artwork at `top center`, `max(100%, var(--bg-drawings-min-width)) auto`, `repeat-y` (decision 2). Add style tests: the layer's mask uses the artwork and the min-width token, it is painted with `--color-bg-drawings`, and it sits inside both the `@supports` and the `screen` guards. Verify `npm test` passes, including the literal-colours test.

## 3. Paper behind the text

- [x] 3.1 In `components/status.css`, make `.status` a slip of `--color-surface` (padding, `--radius-sm`, `--shadow-note`, `inline-size: fit-content`, a slight tilt); in `components/post.css`, reset it inside the sheet (`.post .status`: no background, padding, shadow or tilt). Add style tests for both. Verify they pass.
- [x] 3.2 In `components/post-list.css`, put `.post-list` on a sheet of `--color-surface` with padding, `--radius-sm` and `--shadow-sheet`. Add a style test. Verify it passes.

## 4. Page turn

- [x] 4.1 In `components/page-turn.css`, set `animation: none` on `::view-transition-old(root)` and `::view-transition-new(root)` under `:root[data-page-turn]`, and mention it in the header comment (decision 5). Add a style test that both have `animation: none`. Verify `npm test` passes, including the existing page-turn tests.

## 5. Integration

- [x] 5.1 Verify that `npm run check` and `npm test` pass.
- [ ] 5.2 With `npm run build && npm run preview`, in Chrome with the console open:
  - at 1440 px, the drawings fill the background around the sheet, in `--color-bg-drawings`, with their fine pencil lines and greys, and show through the ring holes;
  - at 1920 px, scrolled down, the header reads over the drawings, and the artwork is shown at its own size;
  - at 360 px, the drawings are cropped, not shrunk, and there is no horizontal scroll (`scrollWidth` = `clientWidth`);
  - on a long index the drawings repeat with no cut; the index sits on paper;
  - "A carregar…" and "Este desenho não existe." (with its link) sit on a slip; a thread error inside the sheet has no slip;
  - an arrow pressed after scrolling to the replies shows a single copy of the drawings during the turn;
  - print preview shows no drawings;
  - with paint flashing on, scrolling and a page turn do not repaint the whole layer on every frame;
  - no CSP violations.

  Tune `--bg-drawings-min-width` by eye if needed and note the value.

  Results with the SVG artwork and the header strip, both later dropped (2026-12-09, Chromium driven by Playwright against `vite preview` with the real CSP): the layer has the hashed `page-drawings-*.svg` as mask, `max(100%, 768px) auto` and `rgb(252, 148, 148)`; at 1440 px the drawings fill the background and show through the ring holes; at 1920 px, scrolled 700 px down Naia's drawing, the header strip spans the screen with no drawing behind its text; at 360 and 1920 px `scrollWidth` = `clientWidth`; with a 9000 px spacer added to the index, the artwork repeats at its tile height with no cut, and the index is on paper; "A carregar…" and "Este desenho não existe. Todos os desenhos" sit on a slip; going from the bottom of Naia's drawing (2663 px, five notes) to León's, mid-turn frames show one copy of the drawings; print emulation has no mask and no drawings; no CSP violations. Not checked: the thread error inside the sheet (no way to make the AppView fail on demand; covered by the style test), and paint flashing, left for the author. `--bg-drawings-min-width` kept at 48rem.

  Repeated with the first WebP, from `fundo.png` (2026-12-09, same setup): every result as above, and no CSP violations. To repeat with the WebP from `fundo.jpg` and without the header strip.
- [ ] 5.3 Repeat the first five checks of 5.2 in Safari and Firefox, and check scrolling and swiping on the author's iPhone 8. If scrolling or the page turn stutters, apply the mitigations in the design's Risks, in that order, and note what was needed.

  Results with the SVG artwork and the header strip (2026-12-09): in Playwright's WebKit the same as Chromium for 1440, 1920 (strip full width), 360 (no sideways scroll, drawings cropped), the index and the "not found" slip. Its only CSP report is Playwright's own screenshot style (it appears only after the first screenshot), not the site's. Playwright's Firefox does not start in this environment. Pending for the author: Safari and Firefox on the Mac, and the iPhone 8.
