# Design

## Context

- `.post` is the sheet: a box that grows with its content (`min-height: --sheet-height`), centred with `max-width: --sheet-width` inside `.drawing__sheet`, tilted with `transform: rotate(-1deg)`. Its left strip is `notebook-rings.png` (one period, 2x), repeated down every `--line` at `top 0.625rem`, with transparent holes; a gradient paints `--color-surface` from the end of that strip, so the page background shows through the holes. `--sheet-rings` (30 px) widens the left padding and sets the page-turn axis; `--sheet-rings-tile-width` (33 px) is the strip's width.
- `.drawing__sheet` (`position: relative`) holds `.post` and `.pager`. The pager is out of flow: fixed at the bottom on narrow screens, absolute beside the sheet from `39.25rem` (`--sheet-width + 2 × (--pager-arrow-size + --pager-gap) + 2 × --space-4`, recomputed by a test).
- Page turn (`page-turn.css`): during a turn `.post` is named `sheet`; the old or new snapshot rotates around `transform-origin: calc(var(--sheet-rings) / 2) 50%`. The back of the page is the same snapshot under `brightness(0) invert(0.96)`, so opaque pixels turn white and the holes stay transparent. A test checks the list of names (`sheet`, `notes`, `site-header`, `pager`) and that exactly three animations exist.
- The mockups (`Claude outputs/`, not versioned), measured:
  - `notebook-page.png`, 967 × 1347: the loose page, opaque white. Its left edge has 26 holes with a step of 53.8 px; each is a circle about 27 px wide centred about 45 px from the edge, and the slot is two thin transparent lines from the edge to the circle, where the wire's two strands pass. Free-side corner radius about 60 px. About 8,000 edge pixels have a cream tint, left over from the export.
  - `notebook.png`, 1200 × 1587: the notebook. Paper edge at x = 104; the wire starts at x = 52 (52 px overhang); the grey knob that sits in the hole is centred about 43 px from the edge, matching the page's hole. Ring step 54.6 px. The paper over the rings is opaque white, so the wire and the paper share pixels. The shadow falls right and down: about 55 % opacity for the first 30 px, fading out by about 90 px.
  - At a step of `--line` (30 px) the scale is about 0.55: hole centre about 25 px from the paper edge, wire overhang about 28 px.

## Goals / Non-Goals

**Goals:**
- The rings are not part of the page-turn snapshot of the sheet, so they never turn.
- The holes and the rings come from the same period and offset, so each knob sits in its hole however tall the sheet grows.
- Every size and offset of the tiles is a token, and a test ties the tokens to the files.

**Non-Goals:**
- Rings shown behind the page as it passes edge-on (a true 3D wire): the rings stay in front throughout.
- Any change to the turn's keyframes, durations or easing beyond moving its axis.

## Decisions

### 1. The rings are a child of the sheet with a transition name of their own

`drawing-view.ts` adds an empty `span.post__rings` with `aria-hidden="true"` as the first child of `.post`. It is absolutely positioned against `.post`: from the top to the bottom of the sheet, starting `--sheet-rings-overhang` to the left of the paper, as wide as the rings tile, with the rings tile as `repeat-y` background.

During a turn, `:root[data-page-turn] .post__rings { view-transition-name: rings; }`. A named element inside a named element is captured on its own and removed from its parent's snapshot, so the `sheet` snapshot is the loose page alone and the rings get their own group. That group, like `sheet`, has `animation: none`, and so do its old and new images (`mix-blend-mode: normal`). It gets `z-index: 1` so it stays above the sheet group, including above the old page while it turns away.

Being a child of `.post`, the rings inherit its tilt, and their group carries the same transform. No shared tilt token is needed, and they cannot drift out of their holes.

*Alternatives:* `.post::before` with a transition name would avoid the markup, but capturing pseudo-elements with `view-transition-name` is not reliably supported, and an unnamed pseudo-element would be part of the turning snapshot. A sibling of `.post` inside `.drawing__sheet` would need its left position recomputed from the centred sheet and the tilt duplicated in a token. Painting the rings on `.drawing__sheet` would put them in the `root` snapshot, under the turning page.

### 2. The loose page keeps today's mechanism, with a new tile

`.post` keeps a background of two layers: the holes tile (`sheet-holes.png`, one period of the page's left strip, at 2x, white with transparent holes and slot lines), repeated down at `left 0 top var(--sheet-rings-offset)`, sized `var(--sheet-holes-width) var(--line)`, plus a gradient that paints `--color-surface` from `--sheet-holes-width`. The content starts after the holes: `padding-inline-start: calc(var(--sheet-padding) + var(--sheet-holes-width))`.

- Corners: `--sheet-radius` (about 30 px) on the free side, `--radius-sm` on the ring side, as in the mockup.
- Shadow: a new `--shadow-loose-page` in `theme.css`, offset right and down like the mockup's, that reaches past neither the top nor the left edge: `1rem 1.25rem 1.25rem -0.75rem` at 50 % black. Safari places the snapshot of the page that lands in a turn lower and further right by however far its shadow reaches past those edges (WebKit counts `ceil(1.4 × blur) + spread` from the offset), and the page jumps back when the turn ends; the first value, `0.75rem 1rem 1.5rem -0.25rem`, reached 14 px over the top and 18 px over the left and jumped. A test computes that reach. The index keeps `--shadow-sheet`. The shadow is outside the border box, so it never shows through the holes.
- The page-turn axis moves to the wire: `transform-origin: var(--sheet-hinge) 50%`, where `--sheet-hinge` is the distance from the paper's edge to the hole centres (about 25 px).
- The back of the turning page still comes from `brightness(0) invert(0.96)`: white paper with the holes cut out.

*Alternatives:* a `mask-image` cutting the holes out of a plain white box would also clip the box shadow. A single image of the whole page cannot grow with the content.

### 3. Room for the overhang

The notebook (rings and paper together) is what is centred. `.drawing__sheet` has `padding-inline-start: var(--sheet-rings-overhang)` at every width, so the paper is centred in what is left and rings plus paper are centred on the page.

- From the pager's breakpoint up, the pager's box becomes `--sheet-width + --sheet-rings-overhang + 2 × (--pager-arrow-size + --pager-gap)` wide, centred the same way, so the "previous" arrow keeps `--pager-gap` from the wire. The breakpoint becomes `--sheet-width + --sheet-rings-overhang + 2 × (--pager-arrow-size + --pager-gap) + 2 × --space-4`, `40.875rem`; the existing test recomputes it with the new token.
- Below it the overhang is reserved too: on a 360 px screen the paper is about 302 px wide instead of 328.

*Alternative, dropped during implementation:* letting the rings use the page gutter below the breakpoint (`max(0px, overhang − --space-4)`), so the paper would lose only about 10 px. The page's −1° tilt moves its top-left corner left by about half its height × sin 1° (8 px on a 900 px sheet, more on a long text), so the top rings would leave the screen, which the spec forbids.

### 4. Tiles cut by a script, tokens tied to the files

`tooling/sheet.py` (Pillow and numpy, like `background.py`) reads both mockups and writes `src/assets/images/sheet-holes.png` and `sheet-rings.png`, 2x, each exactly one period of `2 × --line` px tall, with the hole (and the knob) at the same height in both tiles:

1. **Holes:** crop one period of the page's left strip, wide enough to include the hole (about 62 px), and resample it to the period. Every pixel with any alpha is set to white and keeps its alpha: this removes the cream fringe and keeps the antialiased edges.
2. **Rings:** crop the same period of the notebook, from the start of the wire to past the knob, and resample it. Left of the paper edge, keep the mockup's alpha. Over the paper, where wire and paper share pixels: keep the mockup's pixels opaque inside the holes tile's transparent area (the knob in the hole, the strands over the slot lines), and elsewhere set the alpha from the darkness (white becomes transparent, the ring's grey shading stays). Desaturate the result to remove the cream tint.
3. Print the 1x widths, the overhang, the hinge and the offset in rem, for `theme.css`.

New tokens in `theme.css`, replacing `--sheet-rings` and `--sheet-rings-tile-width`: `--sheet-holes-width`, `--sheet-rings-width`, `--sheet-rings-overhang`, `--sheet-hinge`, `--sheet-rings-offset`, `--sheet-radius`, `--shadow-loose-page`. A style test reads the PNG headers (as `background.test.ts` does for the WebP) and checks that each tile is twice the token width and twice `--line` tall. `notebook-rings.png` is deleted.

*Alternatives:* using the mockups as they are as backgrounds (fixed height, wrong ring count when the sheet grows); WebP tiles (at about 1–3 KB each, PNG costs nothing and matches what the other sheet assets do).

## Risks / Trade-offs

- [Separating the wire from the paper over the white area is approximate (decision 4.2), and a white strand over white paper can vanish] → Compare crops at 400 % over the site's pink, during a turn as well. If the result is poor, use a rings-only export from the author's design file (see Open Questions) instead of deriving it.
- [Drawings of different heights: during a turn the `rings` group has both the old and the new rings image, top-aligned, so the rings are as long as the taller of the two sheets] → Needed, as the manual check showed (old rings left hanging below a shorter new page). Towards an older drawing, `::view-transition-old(rings)` fades out in step with the old page's back (`page-turn-rings-away`: opacity 1 until 65 %, 0 at 100 %, over `--page-turn-duration`), a fourth animation in the test. Towards a newer drawing nothing is needed: the old page stays beneath until the turn ends.
- [Safari offsets the landing page's snapshot by its shadow's reach past the top and left edges (found in the author's Safari; Playwright's WebKit does not show it)] → The shadow reaches past neither edge (decision 2), and a test keeps it so. A mirrored transparent shadow, tried first to even the reach out, made the jump larger.
- [Nested view-transition capture differs between browsers] → Chrome and Safari 18 capture named descendants on their own. Without View Transitions there is no turn at all. Check the turn in both browsers (manual task).
- [On a 360 px screen the reserved overhang narrows the paper to about 302 px] → Accepted, so the tilted rings stay on screen (decision 3). Check it on a real phone.
- [The holes-tile offset and the rings-tile offset drifting apart] → One token (`--sheet-rings-offset`) for both backgrounds, and the script places hole and knob at the same height in their tiles.

## Migration Plan

Styles, one decorative element and two assets. Rolling back is reverting the commit; no data or cache is involved.

## Open Questions

- Can the author export the rings layer alone, with transparency, from `Closed Notebook Mockup.af`? If so, the script uses it for step 4.2 instead of deriving the rings from the flattened mockup. The tiles, tokens and tasks do not change.
