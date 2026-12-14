/**
 * The part of `node:fs` the tests use to read project files.
 * Declared here and not with `@types/node` so that `src/` does not see Node's
 * types (process, Buffer…), since it shares a tsconfig with the tests.
 */
declare module "node:fs" {
  export function readFileSync(path: URL, encoding: "utf8"): string;
  export function readFileSync(path: URL): Uint8Array;
  export function readdirSync(path: URL): string[];
}

