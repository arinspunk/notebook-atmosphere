# Proposal

## Why

Several values in `src/styles/theme.css` have no stated reason. The sheet's inner margin went from Figma's 44 px to 30 px and then to 35 px, and no change explains either step. The same goes for the note's 30 px side padding and its 20 px overlap. Next to these arbitrary numbers, some tokens repeat another one's value instead of referencing it. `--color-text` duplicates `--color-ink`, and `--note-line` is the note's font size times the normal line height written out by hand. Some colours come from a palette the site no longer uses: `--color-border` and `--color-backdrop` are a navy unrelated to the current ink. Without a rule, each new value adds another magic number, and a fork that tweaks one token cannot tell which others should follow.

The file's comments also mix Galician, Spanish and English. The project's rule is that code comments are in English, and translating the rest of an existing file is left to its own change. This one rewrites the file, so its comments go to English too.

## What Changes

- **Spacing tokens take their value from the `--space-*` scale.** Some keep the value they have today: `--note-indent` becomes `var(--space-10)`, `--note-shift` becomes `min(var(--space-5), 4vw)` and `--note-padding-block` becomes `var(--space-5)`. Others change what you see on screen:
  - `--sheet-padding`: 35 → 24 px (`--space-5`)
  - `--note-padding`: 30 → 24 px (`--space-5`)
  - `--note-overlap`: 20 → 16 px (`--space-4`)
- **The loose `margin-left: -20px` of the even stuck notes** (`replies.css`) becomes a token, `--note-nudge: var(--space-4)`, which is 16 px.
- **Tokens that derive from others reference them:**
  - `--color-text` points to `--color-ink`.
  - `--note-line` is `--note-font-size` × `--line-height-normal`.
  - `--color-border` and `--color-backdrop` are the ink at 50 % and 80 % opacity. Today they are a navy that no other colour uses; both turn dark brown.
- **One token for the minimum touch target**, `--touch-target` (44 px). The viewer's close button uses it instead of a literal 44 px, and the test that checks the pager arrows compares them with it.
- **Literal values stay literal when the number comes from somewhere else.** That covers the geometry measured from the ring and hole tiles (`tooling/sheet.py`), `--line` (the rings' step), object sizes (sheet, note, arrows), durations and the media query breakpoints (`var()` cannot be used there).
- **The comments in `theme.css` are written in English.** None of the values change because of this.

Out of scope: trimming the unused steps of the space scale, other colour or size values, translating other files, and any layout change beyond the values listed above.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site-styling`: a new requirement, "Token values come from the scale or from another token", says when a token gets its value from the spacing scale or from another token, and when it may keep a literal.

## Impact

- **Styles:** `src/styles/theme.css` (values and comments) and `src/styles/components/replies.css` (the stuck note's nudge). `src/styles/components/viewer.css` (the close button's touch target). The `sheet-padding` value that the author has already changed in the working tree becomes part of this change.
- **On screen:**
  - The drawing's sheet and the index sheet have less inner margin.
  - The notes' text is slightly wider, and stuck notes overlap and shift a little less.
  - The viewer's backdrop and its image border turn brown instead of navy.
- **Tests:** `tests/styles.test.ts` gains a check that the spacing tokens use the scale and that `--color-text` and `--note-line` reference their source. The touch target check uses `--touch-target`. The existing checks still pass: note overlap below padding, contrast and arrow size.
- **No change** to the HTML, data, moderation, navigation or CSP. `color-mix()` is plain CSS and needs no new source in the policy.
