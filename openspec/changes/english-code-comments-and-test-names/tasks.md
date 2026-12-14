# Tasks

Translation only: comments, test names, error messages and one test constant. No logic, production identifier, style rule or CSP directive changes. Galician UI text, fixture data and the project's own names (`caderno`) stay as they are.

## 1. Baseline

- [x] 1.1 Run `npm run check` and `npm test` on the untouched tree and note the number of test files and tests in Vitest's summary. Later groups compare against these numbers. Verify that both commands pass before starting.

## 2. Production code

- [x] 2.1 Translate the Spanish comments in `src/**/*.ts`: `likes.ts`, `app.ts`, `lib/i18n.ts` (comments only; the Galician strings stay), `moderation.ts`, `drawing-loader.ts`, `catalog.ts`, `catalog-loader.ts`, `ui/drawing-view.ts`, `ui/dom.ts`, `ui/index-view.ts`, `lib/text.ts`, `lib/thread.ts`, `lib/types.ts`, `lib/date.ts`, `config.ts`, `xrpc.ts`, `appview.ts`, `cards.ts`, `embed.ts` and `router.ts`. Also translate the error messages "hilo no disponible" (`drawing-loader.ts`) and "respuesta no JSON" (`xrpc.ts`). Verify that `npm run check` and `npm test` pass with the baseline counts, and that `git diff --word-diff src/**/*.ts` shows changes only inside comments and those two strings.
- [x] 2.2 Translate the Spanish comments in `src/styles/`: `main.css`, `fonts.css`, `base.css`, and the `post`, `byline`, `status`, `post-list` and `post-card` components. Verify that `npm test` passes, since `tests/styles.test.ts` strips comments before checking colours, and that the diff touches only text between `/*` and `*/`.

## 3. Tooling and configuration

- [x] 3.1 Translate the comments and error messages in `tooling/contrast.ts` ("ciclo de tokens", "token no definido", "color no hexadecimal") and `tooling/csp.ts` (the message must still name `Content-Security-Policy`, which `tests/csp.test.ts` matches). In the same task, update `toThrow(/hexadecimal/)` in `tests/styles.test.ts` to match the new wording. Verify that `npm test` passes.
- [x] 3.2 Translate the comments in `netlify.toml` and `vite.config.ts`. Leave the `Content-Security-Policy` line and every directive untouched. Verify that `git diff netlify.toml` changes only `#` lines, and that `npm test` passes: `tests/csp.test.ts` reads the policy from `netlify.toml`, and `vite.config.ts` reuses it for the preview.

## 4. Tests

- [x] 4.1 Translate the Spanish comments and `describe`/`test` names in every file under `tests/`, including template-literal names and `test.each` titles. Rename the `OCULTADA` and `PENDIENTE` constants in `tests/moderation.test.ts` to `HIDDEN_REPLY` and `PENDING_REPLY` (`HIDDEN` is already taken). Keep `OBRIGADA`, `CHULO`, fixture data and assertions on Galician UI text. Verify that `npm run check` and `npm test` pass with the baseline numbers of test files and tests, and that no two tests in the same `describe` now share a name.

## 5. Final check

- [x] 5.1 Search the comments of `src/`, `tests/`, `tooling/`, `netlify.toml`, `vite.config.ts` and `index.html` for Spanish that is left over: accented letters and common words such as "el", "la", "que", "para" or "sin". Every hit must be Galician UI text, fixture data, a project name, or a quote of one of these. Verify by reviewing the search output.
- [x] 5.2 Run `npm run build && npm run preview` and load the site. Verify that the CSP shows no violations in the console and that the pages look as before. This only confirms that nothing outside comments moved.

## Workflow follow-up

- Commit with an English message, then archive the change. Archiving merges no specs (`skip_specs: true`).
