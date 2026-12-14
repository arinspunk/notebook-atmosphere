# Proposal

## Why

Four requirements in the main specs have a description longer than 500 characters, so `openspec validate --specs --strict` fails on `drawing-catalog` and `site-styling`. Each of them states several behaviours at once. One of them, "What moves during the page turn", also says the rings stay in place "without turning or fading". That no longer matches the code: since `spiral-notebook-sheet`, the old rings fade out with the old page's back when the page turns towards an older drawing (`page-turn-rings-away` in `page-turn.css`), so no rings are left below a shorter new page.

## What Changes

- **Split each long requirement.** The original keeps one behaviour and every one of its scenarios; each behaviour taken out becomes a requirement of its own, with its own scenario:
  - `drawing-catalog`, "Navegación al dibujo anterior y siguiente" (548 characters): the sides of the links and their names come out.
  - `site-styling`, "Bloques de la página de un dibujo" (524): the `pager` block comes out.
  - `site-styling`, "La hoja del dibujo crece sin cortes" (562): the loose page with its rings, and the fit on the screen, come out.
  - `site-styling`, "What moves during the page turn" (518): the header and arrows, the page around the sheet, and the rings come out.
- **The rings during the page turn match the code.** The new requirement says the rings do not turn and stay in front, and that towards an older drawing the old rings fade out with the old page's back.
- **The three requirements whose header is in Spanish are renamed and written in English**, since they are being rewritten anyway. The meaning stays the same; only sentences move between requirements. Their scenarios are translated too, but the seven whose name is in Spanish keep that name: OpenSpec matches a modified requirement's scenarios by name and refuses to drop one, so renaming a scenario is left to a later change.

No behaviour changes except how the rings are described, which now matches what the site already does. Out of scope: other requirements of these or other specs, even if they are in Spanish or Galician, and any change to code or tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `drawing-catalog`: "Navegación al dibujo anterior y siguiente" is renamed "Previous and next drawing links" and keeps the links and their order; two new requirements hold the sides of the links and their names.
- `site-styling`:
  - "Bloques de la página de un dibujo" is renamed "Drawing page blocks" and keeps the `post` block; a new requirement holds the `pager` block.
  - "La hoja del dibujo crece sin cortes" is renamed "The drawing's sheet grows without cuts" and keeps the rings' step; two new requirements hold the loose page with its rings and the fit on the screen.
  - "What moves during the page turn" keeps the notes; three new requirements hold the header and arrows, the page around the sheet, and the rings, the last one matching the code.

## Impact

- **Specs only:** `openspec/specs/drawing-catalog/spec.md` and `openspec/specs/site-styling/spec.md`, when the change is archived. No code, test, style or documentation changes.
- After archiving, `openspec validate --specs --strict` passes for all seven specs.
