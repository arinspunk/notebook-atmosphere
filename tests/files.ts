/**
 * Reading project files in the tests. In Vitest, `import "x.css?raw"`
 * returns an empty string (Vitest does not process CSS), so style sheets are read
 * from disk.
 */

import { readdirSync, readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);

/** Contents of a file, with the path relative to the project root. */
export function readProjectFile(path: string): string {
  return readFileSync(new URL(path, ROOT), "utf8");
}

/** Bytes of a binary file, with the path relative to the project root. */
export function readProjectBytes(path: string): Uint8Array {
  return readFileSync(new URL(path, ROOT));
}

/** `.css` files in a project folder: relative path → contents. */
export function readCssDir(dir: string): Record<string, string> {
  const base = new URL(dir.endsWith("/") ? dir : `${dir}/`, ROOT);
  return Object.fromEntries(
    readdirSync(base)
      .filter((f) => f.endsWith(".css"))
      .sort()
      .map((f) => [`${dir}/${f}`, readFileSync(new URL(f, base), "utf8")]),
  );
}
