# Design

## Context

See proposal.md for why. The current state:

- **The `--space-*` scale.** It runs from `--space-1` to `--space-20` in steps of 0.25rem up to `--space-4`, then 0.5rem.
- **Tokens with their own literals.** Some component tokens use a literal while an equal or nearby step exists: `--sheet-padding` was 2.1875rem, `--note-padding` 1.875rem, `--note-overlap` 1.25rem, `--note-indent` 4rem, `--note-shift` `min(1.5rem, 4vw)`.
- **`replies.css` has a bare `margin-left: -20px`** on even `.replies__followups > .reply`.
- **The tests in `tests/styles.test.ts` read the tokens** with `cssCustomProperties` and `resolveToken`, which already follows `var()` chains. `rem()` expects the resolved value to be a plain `rem` length.
  - `--note-overlap < --note-padding-block` (`overlapCoversText`).
  - The contrast of `--color-text`, `--color-ink`, `--color-link`, `--color-text-muted` and the note inks.
  - The pager arrows, which must be at least 44 px.
- **`--color-border` and `--color-backdrop` are used only by the viewer** (`viewer.css`), for the image's 1 px border and the dialog's backdrop.
- **The author has already set `--sheet-padding: var(--space-5)`** in the working tree, alongside the uncommitted work of `spiral-notebook-sheet`.

## Goals / Non-Goals

**Goals:**
- Each value in `theme.css` is either a step of the scale, a reference to the token it derives from, or a literal with a comment that says where the number comes from.
- The tests guard the rule for the tokens this change touches, so the values do not drift back.

**Non-Goals:**
- A test that classifies every token in the file automatically: telling spacing from geometry needs judgement, so the test lists the tokens it checks.
- Converting physical properties (`margin-left`) to logical ones, or any other refactor of `replies.css` beyond the nudge.
- Changing the scale itself (no steps added or removed).

## Decisions

### 1. Values chosen by the author

These four values change what you see on screen:

| Token | Before | After |
|---|---|---|
| `--sheet-padding` | 35 px | `var(--space-5)`, 24 px |
| `--note-padding` | 30 px | `var(--space-5)`, 24 px |
| `--note-overlap` | 20 px | `var(--space-4)`, 16 px |
| `--note-nudge` (new) | `-20px` literal | `var(--space-4)`, 16 px |

The remaining moves keep today's value:
- `--note-padding-block: var(--space-5)`
- `--note-indent: var(--space-10)`
- `--note-shift: min(var(--space-5), 4vw)`

`--note-overlap` (16) stays below `--note-padding-block` (24), so the existing guarantee holds.

`--note-padding-block` stays tied to the scale even though its 24 px was sized so 300 characters fit. If a fork changes `--space-5`, the 300-character fit is not guaranteed. The comment says so. Alternative: keep it as a literal. The author chose the scale for every spacing.

### 2. A token for the stuck note's nudge

`margin-left: -20px` becomes `margin-left: calc(-1 * var(--note-nudge))`, and `--note-nudge: var(--space-4)` goes in `theme.css` with the other note tokens. Alternative: write `var(--space-4)` directly in `replies.css`. The other note measurements live in `theme.css` as named tokens, so a named token is easier to find and to explain. It stays `margin-left`, because the site is only left-to-right and switching to a logical property is out of scope.

### 3. Derived tokens

- **`--color-text: var(--color-ink)`.** Text is the role and ink is the colour, so text points to ink and not the other way round. `--color-link` and `--color-focus` already point to `--color-ink`.
- **`--note-line: calc(var(--note-font-size) * var(--line-height-normal))`**, which gives 18 × 1.5 = 27 px.
  - No test calls `rem()` on `--note-line`, so the `calc()` does not break any helper.
  - The new test checks that the value references both tokens, not that it equals 27 px.
- **`--line` stays a literal (30 px).** It equals `--font-size-lg` × 1.5, but it is also the rings' step, tied to the height of the PNG tiles that `tooling/sheet.py` cuts. Deriving it from the font size would let a typography change break the rings. Its comment says why.
- **`--color-border: color-mix(in srgb, var(--color-ink) 50%, transparent)` and `--color-backdrop: color-mix(in srgb, var(--color-ink) 80%, transparent)`.** They keep today's opacities.
  - Alternative: relative colour syntax (`rgb(from var(--color-ink) r g b / 0.5)`). Browsers have supported `color-mix()` for longer.
  - Neither colour is used for text, so the contrast checks do not apply to them.
  - The literal colour check (`literalColors`) reads only the components, never `theme.css`, so `transparent` in the token file is allowed.

### 4. Touch target

`--touch-target: 2.75rem` (44 px) holds the minimum size of anything you tap.
- `.viewer__close` uses `min-width` and `min-height: var(--touch-target)`.
- `--pager-arrow-size` stays `3rem` (48 px). It is larger than the minimum on purpose, and its tests compare it with `--touch-target` instead of with a bare 44.

Alternative: making `--pager-arrow-size` equal `var(--touch-target)`. That would shrink the arrows and change the breakpoint where they move beside the sheet, which is out of scope.

### 5. Literals that stay, each with its source in a comment

- **Ring and hole geometry**, which comes from `tooling/sheet.py`: `--sheet-holes-width`, `--sheet-rings-width`, `--sheet-rings-overhang`, `--sheet-hinge`, `--sheet-rings-offset`. `--sheet-hinge` is 1.5rem, the same as `--space-5`, but that is a coincidence: it is measured from the tile.
- **Object sizes:** `--sheet-width`, `--sheet-height`, `--sheet-radius`, `--note-size`, `--thumb-size`, `--pager-arrow-size`, `--pager-bar-icon-size`, `--measure*`, `--bg-drawings-min-width`.
- **Font sizes and radii.**
- **Durations.**
- **The breakpoints in `drawing.css` and `pager.css`.** `var()` cannot be used in a media query, and a test already recomputes them.

### 6. Comments in English

Every comment in `theme.css` is rewritten in English, without changing what it says. The Galician and Spanish section headers become English. The header comment keeps its content: where the values come from (Figma's `Post`), naming colours by role, and how to add a dark mode. It also gains a line with the rule from decision 5. This is the only file this change translates.

### 7. Test

A new test in `tests/styles.test.ts` lists the spacing tokens:
- `--sheet-padding`
- `--note-padding`
- `--note-padding-block`
- `--note-overlap`
- `--note-indent`
- `--note-nudge`
- `--note-shift`

It checks that each raw value (before resolving) contains `var(--space-`. It also checks:
- `--color-text` is `var(--color-ink)`.
- `--note-line` references `--note-font-size` and `--line-height-normal`.
- `replies.css` has no `px` or `rem` margin outside `var()` and `calc()` on tokens, for the nudge rule.

A listed check, rather than a scan of the whole file, keeps decision 5's exceptions explicit.

## Risks / Trade-offs

- **[Less inner margin on the sheet (35 → 24 px)]** The drawing's square image and text get 22 px wider, and the 675 px minimum height holds more. → Visual check at 1024 px and 360 px. The index sheet uses `--sheet-padding` too, so it is checked as well.
- **[Notes: narrower side padding, smaller overlap and nudge]** → Visual check with Naia's drawing (five notes, with stuck ones): the stuck note does not cover the text or the byline of the one below. The colour cycle does not change.
- **[Brown instead of navy in the viewer]** The backdrop turns dark brown at 80 %. → Open the viewer and check that the image stands out and the close button is visible.
- **[`color-mix()` in old browsers]** Without support, the declaration is invalid. The property is then invalid at computed-value time, so the border falls back to the current text colour and the backdrop to transparent. → Acceptable: both are decorative, and browsers have supported `color-mix()` since 2023.
- **[`--note-padding-block` tied to the scale]** → Documented in its comment (decision 1).
