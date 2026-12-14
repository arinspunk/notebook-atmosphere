# Proposal

## Why

The drawing's sheet is a generic notebook page: a strip of transparent holes on a white box, with no rings and a faint shadow. The author wants it to be the family's own spiral notebook, prepared as two mockups: the notebook with its wire rings (`Claude outputs/notebook.png`) and one loose page with its punched holes and the slots the wire goes through (`Claude outputs/notebook-page.png`).

A spiral notebook also changes how a page turns. Today the whole sheet, holes included, turns around an axis; in a real notebook the wire stays where it is and only the loose page turns around it. Separating the two makes the page turn read as turning a page of that notebook.

## What Changes

- **The sheet is the loose page:** white paper whose left edge has the holes and slots of `notebook-page.png`, with rounded corners on its free side and a shadow like the mockup's. Through the holes and slots the page background shows, as today.
- **Wire rings:** the rings of `notebook.png` go through the holes and stick out past the paper's left edge, as in the mockup. They repeat with the same step down the whole sheet, however tall it grows, and stay aligned with the lines of the drawing's text (the step stays `--line`).
- **The rings stay still during a page turn:** only the loose page turns, around the wire, and the rings stay in front of it. Towards an older drawing the page goes away over the wire and uncovers the next one; towards a newer one it comes back over the wire.
- **Room for the rings:** rings and paper together are the notebook that is centred on the page. The paper keeps its 468 px width where there is room and narrows on small screens, so the rings never leave the screen nor cause sideways scroll. The arrows beside the sheet keep their gap from the rings, and the width where they move beside the sheet grows by the rings' overhang.
- **Images of the site's own:** two small tiles, one period of the holes and one of the rings, cut from the author's mockups by a script in `tooling/`, which also cleans the mockups' export fringe. They replace `notebook-rings.png`.

Out of scope: the index sheet, the status slips and the sticky notes (unchanged); a cover or a stack of pages under the sheet; the page turn's timing and easing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-styling`:
  - "La hoja del dibujo crece sin cortes": the sheet is a loose page with holes, and wire rings stick out past its left edge; neither causes sideways scroll on a 360 px screen.
  - "Bloques de la página de un dibujo": the `post` block gains a `rings` element.
  - "Page turn between drawings": the loose page turns around the wire; the rings do not turn.
  - "What moves during the page turn": the rings stay in place, in front of the turning page.

`content-security-policy` does not change: the tiles are files of the site itself, under the existing `img-src 'self'`.

## Impact

- **Assets:** two new tiles in `src/assets/images/` replace `notebook-rings.png`; a new `tooling/sheet.py` generates them from the mockups (not versioned), documented in the README next to `background.py`.
- **Code:** `src/ui/drawing-view.ts` adds an empty, decorative `span.post__rings` (`aria-hidden`) to the sheet. No data, moderation or navigation logic changes.
- **Styles:** `theme.css` (sheet tokens: tile sizes, ring overhang, corner radius, shadow), `components/post.css` (holes tile, rings element, corners, shadow, room for the overhang), `components/pager.css` (arrows and breakpoint account for the overhang), `components/page-turn.css` (a `rings` transition name that does not animate and sits above the sheet; the turn axis on the wire).
- **Tests:** `tests/styles.test.ts` (transition names, breakpoint recomputed with the overhang, tiles referenced and sized by tokens) and `tests/ui.test.ts` (the rings element is present and hidden from assistive technology).
- **Overlap:** `swipe-navigation` is implemented but still open (manual checks pending); it touches `pager.css` and `tests/styles.test.ts`. Archive it, or at least commit it, before applying this change.
