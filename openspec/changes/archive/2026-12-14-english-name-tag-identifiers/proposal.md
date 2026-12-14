# Proposal

## Why

`english-code-comments-and-test-names` translated the comments, but one group of Spanish identifiers was left in production code. These are the configuration's list of name tags and the name attributed to each drawing (`NombreTag`, `nombre`, `nombres`). The project's language rule asks for English identifiers, and this is the last Spanish one in `src/`. It was kept out of that change because renaming it changes the compiled code and the configuration's shape. That change, by contrast, left the production bundle identical except for two error strings.

## What Changes

- **Configuration:** the `NombreTag` type becomes `NameTag`. Its fields `{ tag, nombre }` become `{ tag, name }`, and the `Config` field `nombres` becomes `names`. This affects anyone who edits `src/config.ts`; the README table describing it is updated to match.
- **Catalogue:** the `Drawing` field `nombre` becomes `name`. The `nombres` parameters of `attributeName` and `buildCatalog` become `names`. Every reader in `catalog-loader.ts`, `ui/drawing-view.ts` and `ui/index-view.ts` follows.
- **Tests:** the configurations and fixtures in the tests use the new shape. The `NOMBRES` constant and the `lista` variable in `tests/catalog.test.ts` become `NAMES` and `names`.
- **Spec:** two scenarios of `drawing-catalog` show a list entry as `{ tag: …, nombre: … }`. Their examples change to `{ tag: …, name: … }`.

No behaviour changes: the same tags give the same names. The displayed names stay as they are, and so do the generic name and the `genericName` key.

Out of scope:
- Translating the README, `docs/atproto-datos.md` and the main specs. Only the README row and the two scenario lines that name the field change.
- Galician names in the test data (`Naia`, `León`, `Uxía`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `drawing-catalog`: in "El nombre del dibujo sale de la lista de configuración", the scenarios "Tag en la lista" and "Tag con tilde" write the list entry with the field `name` instead of `nombre`. Since those two scenarios are rewritten, their steps are written in English. The requirement's description, the third scenario and every scenario name stay as they are. OpenSpec matches a modified requirement's scenarios by name, and translating the whole requirement belongs to the change that translates the specs.

## Impact

- **Code:**
  - `src/config.ts`
  - `src/catalog.ts`
  - `src/catalog-loader.ts`
  - `src/ui/drawing-view.ts`
  - `src/ui/index-view.ts`
- **Tests:**
  - `tests/catalog.test.ts`
  - `tests/catalog-loader.test.ts`
  - `tests/drawing-loader.test.ts`
  - `tests/appview.test.ts`
  - `tests/ui.test.ts`

  The number of tests stays the same (317).
- **Docs:** the `nombres` row of the configuration table in `README.md`.
- **Specs:** `openspec/specs/drawing-catalog/spec.md` on archive.
- **CSP, styles, dependencies:** none.
