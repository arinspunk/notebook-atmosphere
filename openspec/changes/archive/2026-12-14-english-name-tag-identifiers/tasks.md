# Tasks

A rename only: the same tags give the same names. `tsc` checks every use, including the object literals in the configuration and the tests, whose old keys become errors.

## 1. Code and tests

- [x] 1.1 In `src/config.ts`, rename `NombreTag` to `NameTag`, its field `nombre` to `name`, and `Config.nombres` to `names`, including the `config` object's entries. Update the readers in `src/catalog.ts` (`Drawing.nombre` → `name`; the `nombres` parameters of `attributeName` and `buildCatalog` → `names`), `src/catalog-loader.ts`, `src/ui/drawing-view.ts` and `src/ui/index-view.ts`. Update the configurations and fixtures in `tests/catalog.test.ts`, `tests/catalog-loader.test.ts`, `tests/drawing-loader.test.ts`, `tests/appview.test.ts` and `tests/ui.test.ts`, and rename `NOMBRES` → `NAMES` and `lista` → `names` in `tests/catalog.test.ts`. Verify:
  - `npm run check` and `npm test` pass with the same 317 tests;
  - `grep -rnwE 'NombreTag|nombres?|NOMBRES|lista' src tests` finds nothing;
  - a production build compared with one built from `HEAD` differs only in these property names.

## 2. Documentation

- [x] 2.1 In the configuration table of `README.md`, change the `nombres` row to `names`, with entries `{ tag, name }`. The rest of the README stays as it is, and its translation is a change of its own. Verify that the field names in the table match `Config` in `src/config.ts`.

## 3. Specs

- [x] 3.1 Verify that `openspec validate english-name-tag-identifiers --strict` passes. Then verify that the delta for "El nombre del dibujo sale de la lista de configuración" keeps the main spec's description and all three scenarios. Only the steps of "Tag en la lista" and "Tag con tilde" should change: they now show `name` and are written in English.

## Workflow follow-up

- Commit with an English message, then archive the change, which updates `openspec/specs/drawing-catalog/spec.md`. Verify after archiving that `openspec validate --specs --strict` still passes.
