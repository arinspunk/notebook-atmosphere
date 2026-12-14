import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { cspFromNetlifyToml } from "./tooling/csp.ts";

/** The same CSP that Netlify publishes, to see it applied in `npm run preview`. */
const csp = cspFromNetlifyToml(readFileSync(new URL("./netlify.toml", import.meta.url), "utf8"));

export default defineConfig({
  base: "./",
  build: {
    // Never inline assets as `data:` URIs: the CSP does not allow `data:` in
    // `img-src` or `font-src`.
    assetsInlineLimit: 0,
  },
  preview: {
    headers: { "Content-Security-Policy": csp },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
