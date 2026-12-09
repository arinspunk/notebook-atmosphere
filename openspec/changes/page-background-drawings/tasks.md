# Tasks

Apply after `swipe-navigation` is committed: both touch `theme.css` and `tests/styles.test.ts`.

## 1. Artwork and tokens

- [ ] 1.1 Copy `Claude outputs/fundo.svg`, unchanged, to `src/assets/images/page-drawings.svg`. Add a style test that reads it from disk and fails on `<script`, an `on…=` attribute, `href` or `<image`, and when its gzip size is over 256 KB (`gzipSync` from `node:zlib`, declared in `tests/node-fs.d.ts`; design, decision 6). Verify the test passes, and that it fails on a copy with a `<script>` and on a string padded past the budget.
- [ ] 1.2 Add `--color-bg-drawings: #FC9494` (decorative only, commented like the accent) and `--bg-drawings-min-width: 48rem` to `theme.css` (decision 3). Extend the test that forbids the accent in `color`, `outline`, `outline-color`, `text-decoration-color` and `caret-color` to `--color-bg-drawings` too. Verify it passes on every sheet and fails on `.x { color: var(--color-bg-drawings) }`.

## 2. Background layer

- [ ] 2.1 In `layout.css`, under `@media screen` and `@supports (mask-image: none)`, position `body` with `min-height: 100dvh` and add the `body::before` layer: `z-index: -1`, no pointer events, `background-color: var(--color-bg-drawings)`, masked by the artwork at `top center`, `max(100%, var(--bg-drawings-min-width)) auto`, `repeat-y` (decision 2). Add style tests: the layer's mask uses `page-drawings.svg` and the min-width token, it is painted with `--color-bg-drawings`, and it sits inside both the `@supports` and the `screen` guards. Verify `npm test` passes, including the literal-colours test.

## 3. Paper behind the text

- [ ] 3.1 In `components/site-header.css`, paint the full-width strip with `border-image: conic-gradient(var(--color-bg) 0 0) fill 0 / / 0 100vw` (decision 4). Add a style test that `.site-header` paints `--color-bg` behind it. Verify it passes.
- [ ] 3.2 In `components/status.css`, make `.status` a slip of `--color-surface` (padding, `--radius-sm`, `--shadow-note`, `inline-size: fit-content`, a slight tilt); in `components/post.css`, reset it inside the sheet (`.post .status`: no background, padding, shadow or tilt). Add style tests for both. Verify they pass.
- [ ] 3.3 In `components/post-list.css`, put `.post-list` on a sheet of `--color-surface` with padding, `--radius-sm` and `--shadow-sheet`. Add a style test. Verify it passes.

## 4. Page turn

- [ ] 4.1 In `components/page-turn.css`, set `animation: none` on `::view-transition-old(root)` and `::view-transition-new(root)` under `:root[data-page-turn]`, and mention it in the header comment (decision 5). Add a style test that both have `animation: none`. Verify `npm test` passes, including the existing page-turn tests.

## 5. Integration

- [ ] 5.1 Verify that `npm run check` and `npm test` pass.
- [ ] 5.2 With `npm run build && npm run preview`, in Chrome with the console open:
  - at 1440 px, the drawings fill the background around the sheet, in `#FC9494`, and show through the ring holes;
  - at 1920 px, scrolled down, the header's strip goes from edge to edge and no drawing line is behind its text;
  - at 360 px, the drawings are cropped, not shrunk, and there is no horizontal scroll (`scrollWidth` = `clientWidth`);
  - on a long index the drawings repeat with no cut; the index sits on paper;
  - "A carregar…" and "Este desenho não existe." (with its link) sit on a slip; a thread error inside the sheet has no slip;
  - an arrow pressed after scrolling to the replies shows a single copy of the drawings during the turn;
  - print preview shows no drawings;
  - with paint flashing on, scrolling and a page turn do not repaint the whole layer on every frame;
  - no CSP violations.

  Tune `--bg-drawings-min-width` by eye if needed and note the value.
- [ ] 5.3 Repeat the first five checks of 5.2 in Safari and Firefox, and check scrolling and swiping on the author's iPhone 8. If scrolling or the page turn stutters, apply the mitigations in the design's Risks, in that order, and note what was needed.
