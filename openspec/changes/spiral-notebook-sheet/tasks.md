# Tasks

Apply after `swipe-navigation` is committed: both touch `pager.css` and `tests/styles.test.ts`.

## 1. Tiles and tokens

- [x] 1.1 Write `tooling/sheet.py` (design, decision 4). It takes the two mockups as arguments and writes `src/assets/images/sheet-holes.png` and `sheet-rings.png`: 2x, each one period (`2 × --line` px) tall, with hole and knob at the same height. Holes: every pixel with alpha is set to white, keeping its alpha. Rings: the mockup's alpha left of the paper edge; over the paper, opaque inside the holes tile's transparent area, alpha from darkness elsewhere; desaturated. It prints the 1x values for the tokens. Run it on `Claude outputs/notebook-page.png` and `Claude outputs/notebook.png`. Document it in the README next to `background.py` (`pip install pillow numpy`). Verify by comparing 400 % crops of both tiles over `--color-bg` and `--color-bg-drawings`: no cream fringe, each knob centred in its hole, the strands over the slot lines.
- [x] 1.2 In `theme.css`, replace `--sheet-rings` and `--sheet-rings-tile-width` with `--sheet-holes-width`, `--sheet-rings-width`, `--sheet-rings-overhang`, `--sheet-hinge`, `--sheet-rings-offset` and `--sheet-radius`, with the values from 1.1, and add `--shadow-loose-page` (decision 2). Add a style test that reads the PNG headers of both tiles (`readProjectBytes`): each is a PNG with alpha, as wide as twice its width token and as tall as twice `--line`. Delete `notebook-rings.png`. Verify the test passes, and that it fails with a tile of the wrong height or a token off by 1 px.

## 2. The loose page and the rings

- [x] 2.1 In `src/ui/drawing-view.ts`, add an empty `span.post__rings` with `aria-hidden="true"` as the first child of `.post` (decision 1). Extend the "Dibujo completo" test in `tests/ui.test.ts`: there is one `.post__rings`, it has no text, and it has `aria-hidden="true"`. Verify `npm test` passes.
- [x] 2.2 In `components/post.css`: the holes tile and the surface gradient from `--sheet-holes-width`, at `top var(--sheet-rings-offset)`; `padding-inline-start` from `--sheet-holes-width`; `--sheet-radius` on the free side and `--radius-sm` on the ring side; `--shadow-loose-page`. Add `.post__rings`: absolutely positioned from the top to the bottom of `.post`, `--sheet-rings-overhang` to the left of the paper, `--sheet-rings-width` wide, the rings tile repeated down at the same offset, no pointer events (decisions 1 and 2). Translate the block's header comment to English while rewriting it. Add style tests: both tiles use `--line` and `--sheet-rings-offset`, and `.post__rings` is positioned with `--sheet-rings-overhang`. Verify `npm test` passes, including the literal-colours test.

## 3. Room for the overhang

- [x] 3.1 In `components/drawing.css` and `components/pager.css`: `.drawing__sheet` gets `padding-inline-start: var(--sheet-rings-overhang)` at every width (decision 3, revised during implementation: the tilt rules out using the gutter); the pager's box adds `--sheet-rings-overhang` to its width; the breakpoint becomes `--sheet-width + --sheet-rings-overhang + 2 × (--pager-arrow-size + --pager-gap) + 2 × --space-4` in both files (decision 3). Update the breakpoint test to recompute it with the overhang, and its comment in `pager.css`. Verify the test passes and fails with the old `39.25rem`.

## 4. Page turn

- [x] 4.1 In `components/page-turn.css`: name `.post__rings` `rings` under `:root[data-page-turn]`; give `::view-transition-group(rings)` `animation: none` and `z-index: 1`, and its old and new images `animation: none` and `mix-blend-mode: normal`; move the sheet's `transform-origin` to `var(--sheet-hinge) 50%`; update the header comment (decisions 1 and 2). Update the style tests: the names are `sheet`, `rings`, `notes`, `site-header`, `pager`; still three animations; the rings group and images have `animation: none`. Verify `npm test` passes, including the page-turn tests in `tests/ui.test.ts`.

## 5. Integration

- [x] 5.1 Verify that `npm run check` and `npm test` pass.
- [x] 5.2 With `npm run build && npm run preview`, in Chrome with the console open:
  - at 1024 px, the paper is 468 px wide, each ring passes through a hole and sticks out past the left edge, the background drawings show through the holes and slots, and the arrows keep their gap from the wire and from the paper;
  - a drawing with one line of text and one with a long text: rings from top to bottom with the same step, aligned with the text lines, no cut;
  - at 360 px, the rings and the paper are on the screen and `scrollWidth` = `clientWidth`;
  - "Seguinte" and "Anterior": only the loose page turns, around the wire; the rings stay still, shown once and in front; the back of the page is white with its holes. Try it between two drawings of very different heights, and note whether the risk in the design needs the mid-turn switch;
  - the index, status slips and sticky notes look as before;
  - no CSP violations.

  Tune `--shadow-loose-page`, `--sheet-radius` and `--sheet-rings-overhang` by eye if needed and note the values.

  Results (2026-12-13, Chromium driven by Playwright against `vite preview` with the real CSP): at 1024 px the paper is 468 px, the rings stick out 26 px through every hole, the background drawings show through holes and slots, and the arrows sit 10 px from the tilted wire and from the paper; the bottom of the sheet ends between rings with the mockup-like shadow. With 40 lines of text each line keeps its ring down to the end, no cut. At 360 px the paper is 302 px, the rings start at x = 10 (x = 3 at the top of a 1514 px sheet, because of the tilt) and `scrollWidth` = `clientWidth`. Page turn, frozen at 35 % and 75 % with the Web Animations API: only the loose page turns, the rings stay still, once and in front, and the back is white with its holes. Turning from a 40-line sheet to a short one left the old rings hanging below the new page, so the design's mitigation was needed: the old rings now fade out with the old page's back (`page-turn-rings-away`). Index and sticky notes (Naia's drawing, five notes) look as before. No CSP violations. Token values kept as `tooling/sheet.py` gave them (`--sheet-rings-overhang` 1.625rem, offset 0.40625rem, so no cut ring shows above the first hole), `--sheet-radius` 1.875rem and `--shadow-loose-page` as designed. Status slips not checked live (styles untouched).
- [x] 5.3 Repeat the turn and the 360 px check in Safari, and on the author's iPhone 8 (no turn there: check the layout and that swiping still works).

  Results in Playwright's WebKit (2026-12-13): the same measurements as Chromium at 1024 and 360 px (no sideways scroll), the rings stay still and in front during the turn, and no CSP violations from the site (the reports seen come only after Playwright's screenshots: 0 over two page turns without them). In that WebKit the new page beneath is not shown during the turn; the build before this change does the same, so it is not caused by it. Pending for the author: Safari on the Mac (including whether the new page shows beneath the turning one) and the iPhone 8.

  Author's Safari on the Mac (2026-12-13): towards the newer drawing (left arrow) the landing page started a few px low and jumped up when the turn ended; towards the older one it was right. Diagnosed with four builds (before the change, the change, the change with the old shadow, the change without rings): only the new, larger shadow jumped. Fixed with a shadow that reaches past neither the top nor the left edge (`1rem 1.25rem 1.25rem -0.75rem`, 50 %) and a test of that reach; confirmed by the author in Safari: no jump. Still pending: the iPhone 8.

## Workflow follow-up

- Archive the change once 5.2 and 5.3 are done, and sync `site-styling`.
