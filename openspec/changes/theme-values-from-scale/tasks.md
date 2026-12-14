# Tasks

Apply after `spiral-notebook-sheet` is committed: both touch `theme.css` and `tests/styles.test.ts`. The `--sheet-padding: var(--space-5)` that is already in the working tree belongs to this change, not to that one.

## 1. Spacing from the scale

- [x] 1.1 In `theme.css`, set the spacing tokens to the scale (design, decision 1):
  - `--sheet-padding: var(--space-5)`
  - `--note-padding: var(--space-5)`
  - `--note-padding-block: var(--space-5)`
  - `--note-overlap: var(--space-4)`
  - `--note-indent: var(--space-10)`
  - `--note-shift: min(var(--space-5), 4vw)`

  Add `--note-nudge: var(--space-4)`. In `replies.css`, replace `margin-left: -20px` with `margin-left: calc(-1 * var(--note-nudge))` (decision 2).

  Add the style test from decision 7 for the spacing tokens and for the nudge in `replies.css`. Verify that the new test and the existing `--note-overlap is smaller than --note-padding-block` test pass, and that the new one fails with `--note-padding: 1.875rem` or with `-20px` back in `replies.css`.

## 2. Derived values and touch target

- [x] 2.1 In `theme.css`, set the derived tokens (decision 3):
  - `--color-text: var(--color-ink)`
  - `--note-line: calc(var(--note-font-size) * var(--line-height-normal))`
  - `--color-border: color-mix(in srgb, var(--color-ink) 50%, transparent)`
  - `--color-backdrop: color-mix(in srgb, var(--color-ink) 80%, transparent)`

  Extend the decision 7 test: `--color-text` references `--color-ink`, and `--note-line` references `--note-font-size` and `--line-height-normal`. Verify that the contrast tests still pass, and that the new check fails if `--color-text` is a hex value again.
- [x] 2.2 Add `--touch-target: 2.75rem` to `theme.css`. Use it for `min-width` and `min-height` of `.viewer__close` in `viewer.css` (decision 4). In both pager tests that compare `--pager-arrow-size` with 44 px, compare it with `--touch-target`, and add a check that `--touch-target` is at least 44 px and that `.viewer__close` uses it. Verify `npm test` passes and that the viewer check fails with `44px` back in `viewer.css`.

## 3. Comments in English

- [x] 3.1 Rewrite every comment in `theme.css` in English without changing what it says, section headers included (decision 6). Add to the header the rule for when a value is a literal (decision 5), and to the literal tokens that lack one a comment with their source (`--line`: the rings' step, tied to the tiles). In `--note-padding-block`, note that the 300-character fit depends on `--space-5`. Verify with `grep -nE '[áéíóúñ]|\b(los|las|del|para|una|hoja|fondo)\b' src/styles/theme.css` that no Spanish or Galician remains, and that `npm test` still passes, since some tests replace text in the file.

## 4. Integration

- [x] 4.1 Verify that `npm run check` and `npm test` pass.
- [x] 4.2 With `npm run build && npm run preview`, in Chrome with the console open:
  - at 1024 px and at 360 px, the drawing's sheet has a 24 px inner margin, with the text and the square image wider and nothing cut, and no sideways scroll at 360 px;
  - the index sheet keeps its layout with the new `--sheet-padding`;
  - in Naia's drawing (five notes, with stuck ones), each note's text has 24 px at the sides, each stuck note overlaps the one below by 16 px without covering its text or byline, the even stuck notes shift 16 px, and the colours alternate as before;
  - in the viewer, the backdrop and the image border are brown, the image stands out, and the close button is visible and at least 44 px;
  - no CSP violations.

  Write the results under this task.

  Results (2026-12-14, Chromium driven by Playwright against `vite preview` with the real CSP):
  - At 1024 and 360 px the sheet's padding is 24 px, plus the 36 px holes strip on the left, so 60 px. Naia's image is wider than before, nothing is cut, and at 360 px `scrollWidth` = `clientWidth`.
  - The index sheet's padding is 8 px 24 px, and it keeps its layout.
  - In Naia's drawing (five notes, three stuck on), every note has 24 px of padding. The stuck notes have `margin-top: -16px`, and the even one has `margin-left: -16px`. Each stuck note starts well below the byline of the note before it. The colours are yellow, cyan, pink, yellow, lilac, so no two in a row match.
  - In the viewer, the backdrop is the ink at 80 % and the image border the ink at 50 %, both brown. The image stands out, and the close button is 44 × 44 px.
  - No CSP violations.

## Workflow follow-up

- Archive the change once the author has reviewed the screens.
