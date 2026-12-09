# Proposal

## Why

The page around the sheet is a flat pink. The notebook's own children's drawings, traced and printed faintly behind everything, make the site feel like their notebook rather than a template. The author has prepared and optimised the artwork (`Claude outputs/fundo.svg`), and it tiles vertically without cuts.

Once the page has drawings, text that sits directly on it (the header, the status messages, the index) would be read over scribbles and handwritten words, and the muted grey would drop to 3.48:1 over a drawing line. So the change also gives that text something plain to sit on.

## What Changes

- **Background drawings:** the page background shows the traced children's drawings in a slightly darker pink (`#FC9494`) over the current background pink (`#FFD6D6`). They scroll with the page and repeat vertically. They fill the width of the screen, but are never shown narrower than a minimum width, so on a phone they are cropped instead of shrunk.
- **The colour is a design token:** the artwork is a shape only (a mask); its colour comes from a new decorative colour token, so a fork or a future dark mode changes it in `theme.css`. Like the accent, the token is never used for text or focus.
- **No text over the drawings:**
  - the sticky site header gets a strip of the page background behind it, across the whole width;
  - the status messages shown on the page (loading, error, empty, not found) sit on a slip of paper;
  - the index sits on a sheet of paper.
- **Page turn:** the page around the sheet no longer cross-fades during a page turn, so two copies of the drawings at different scroll positions never show at once.
- **Fail safe:** a browser that cannot use the artwork as a mask shows the plain background, as today. Printing shows no drawings.
- Through the ring holes of the sheet, the drawings show, as they would in a real notebook.

Out of scope: a dark mode, other artwork per page, animation of the background.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-styling`: new requirements for the background drawings and for text never sitting on them; "Site header" gains its background strip; "What moves during the page turn" states that the page around the sheet does not cross-fade.

`content-security-policy` does not change: the artwork is a file of the site itself, loaded under the existing `img-src 'self'`.

## Impact

- **Assets:** a new `src/assets/images/page-drawings.svg`, from the author's optimised `fundo.svg`.
- **Styles:** `theme.css` (colour and minimum width tokens), `base.css` (the background layer on `body`), `components/site-header.css`, `components/status.css`, `components/post-list.css`, `components/post.css` (no slip for the status message inside the sheet), `components/page-turn.css` (no cross-fade of the root).
- **Tests:** `tests/styles.test.ts` (decorative token never used as text, background layer, strip, slip, index sheet, page-turn root) and a check of the artwork file (only shapes, weight).
- **Overlap:** `swipe-navigation` is in progress and touches `theme.css`, `pager.css` and `tests/styles.test.ts`; this change should be applied after it is committed.
- **No changes:** code in `src/` other than styles, data, moderation, CSP.
