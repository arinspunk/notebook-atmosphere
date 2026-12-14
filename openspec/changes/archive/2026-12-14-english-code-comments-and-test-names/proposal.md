# Proposal

## Why

The project's language rule says code comments go in English, and that translating the older Spanish text is left to a change of its own. This is that change. Everything added in the recent changes is already in English, but the files written before the rule still carry Spanish comments, test names and error messages. Several files now mix both languages, for example `tests/ui.test.ts`, where some comments are English and the test names below them are Spanish.

## What Changes

- **Comments in English.** Every Spanish comment, block or line, in `src/` (TypeScript and CSS), `tests/`, `tooling/`, `netlify.toml` and `vite.config.ts` is translated. A translated comment says the same thing, and stale or wrong comments are not fixed here.
- **Test names in English.** About 160 of the 367 `describe`/`test` names are Spanish, including the template-literal ones and `test.each` tables. They are translated, and the set of tests stays the same.
- **Error messages in English.** These five are translated:
  - `drawing-loader.ts`: "hilo no disponible"
  - `xrpc.ts`: "respuesta no JSON"
  - `tooling/csp.ts`: "no se encuentra la línea…"
  - `tooling/contrast.ts`: "ciclo de tokens", "token no definido" and "color no hexadecimal"

  None of them reaches the page. The one test that matches a message's wording, `toThrow(/hexadecimal/)` in `tests/styles.test.ts`, is updated with it.
- **Spanish test constants renamed.** In `tests/moderation.test.ts`, `OCULTADA` and `PENDIENTE` describe a state, so they become `HIDDEN_REPLY` and `PENDING_REPLY`. `HIDDEN` is already taken by the set of hidden URIs. `OBRIGADA`, `CHULO`, `CAVEIRA`, `CUMU` and `DEMO` stay: they name fixture replies after their text.

The following stay as they are:
- UI text in Galician (`src/lib/i18n.ts`).
- Fixture data and assertions on Galician UI text.
- The project's own names (`caderno`, `CADERNO_TAG`).

Out of scope:
- `README.md`, `docs/atproto-datos.md` and `CLAUDE.md`: prose, to be reviewed as such in another change.
- The main specs under `openspec/specs/`: rewriting requirements is a change of its own.

No behaviour changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Nothing a spec describes changes, so the change declares `skip_specs: true`.

## Impact

- **Code:** comments and error-message strings in about 30 files under `src/`, `tooling/`, `netlify.toml` and `vite.config.ts`. There are no changes to logic, identifiers in production code, styles or the CSP policy itself.
- **Tests:** comments, test names, one constant and one regular expression. The number of tests stays the same, and `npm run check` and `npm test` pass.
- **Specs and docs:** none.
