# Proposal

## Why

The page around the sheet is a flat pink. The notebook's own children's drawings, printed faintly behind everything, make the site feel like their notebook rather than a template. The author has prepared the artwork, a collage of scanned drawings in black on white (`Claude outputs/fundo.jpg`), whose edges cut no drawing, so it tiles. A traced vector version was tried first, but tracing evened out the strokes and lost the fine pencil lines and greys that make them look drawn by a child, so the site uses a light raster image instead.

Once the page has drawings, text that sits directly on it (the status messages, the index) would be read over scribbles and handwritten words, and the muted grey would lose contrast over a drawing line. So the change gives that text something plain to sit on. The header is the exception: it is short, in the dark ink, and the drawings' pink is light enough for it to read over them.

## What Changes

- **Background drawings:** the page background shows the scanned children's drawings in a slightly darker pink (currently `#fba5a5`) over the current background pink (`#FFD6D6`). They scroll with the page and repeat vertically. They fill the width of the screen, but are never shown narrower than a minimum width, so on a phone they are cropped instead of shrunk.
- **The colour is a design token:** the artwork only gives the shape (a mask); its colour comes from a new decorative colour token, so a fork or a future dark mode changes it in `theme.css`. Like the accent, the token is never used for text or focus.
- **Paper behind the text:**
  - the status messages shown on the page (loading, error, empty, not found) sit on a slip of paper;
  - the index sits on a sheet of paper;
  - the site header stays as it is, over the drawings; its ink keeps a contrast of at least 4.5:1 with the drawings' colour, and a test checks it.
- **Page turn:** the page around the sheet no longer cross-fades during a page turn, so two copies of the drawings at different scroll positions never show at once.
- **Fail safe:** a browser that cannot use the artwork as a mask shows the plain background, as today. Printing shows no drawings.
- Through the ring holes of the sheet, the drawings show, as they would in a real notebook.

Out of scope: a dark mode, other artwork per page, animation of the background.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-styling`: new requirements for the background drawings and for the paper behind the text on the page; "What moves during the page turn" states that the page around the sheet does not cross-fade.

`content-security-policy` does not change: the artwork is a file of the site itself, loaded under the existing `img-src 'self'`.

## Impact

- **Assets:** a new `src/assets/images/page-drawings.webp`, generated from the author's `fundo.jpg` by a new `tooling/background.py` (turns white into transparency, removes the paper noise and exports it), documented in the README.
- **Styles:** `theme.css` (colour and minimum width tokens), `layout.css` (the background layer on `body`), `components/status.css`, `components/post-list.css`, `components/post.css` (no slip for the status message inside the sheet), `components/page-turn.css` (no cross-fade of the root).
- **Tests:** `tests/styles.test.ts` (decorative token never used as text, header ink over the drawings, background layer, slip, index sheet, page-turn root) and a check of the artwork file (a WebP with transparency, its width and weight).
- **Overlap:** `swipe-navigation` is in progress and touches `theme.css`, `pager.css` and `tests/styles.test.ts`; this change should be applied after it is committed.
- **No changes:** code in `src/` other than styles, data, moderation, CSP.
