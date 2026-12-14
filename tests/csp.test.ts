import { describe, expect, test } from "vitest";
import netlifyToml from "../netlify.toml?raw";
import { APPVIEW_BLACKSKY, APPVIEW_BLUESKY, config } from "../src/config.ts";
import { cspDirectives, cspFromNetlifyToml } from "../tooling/csp.ts";

const origin = (url: string) => new URL(url).origin;

/** The policy's problems against the site's configuration; empty if it is fine. */
function problems(policy: string, pdsUrl = config.pdsUrl, appviewUrl = config.appviewUrl): string[] {
  const d = cspDirectives(policy);
  const out: string[] = [];
  for (const [name, sources] of d) {
    if (sources.includes("'unsafe-inline'") || sources.includes("'unsafe-eval'")) out.push(`${name}: unsafe`);
  }
  const must = (name: string, sources: string[]) => {
    if (JSON.stringify([...(d.get(name) ?? [])].sort()) !== JSON.stringify([...sources].sort())) out.push(`${name}: ${d.get(name)?.join(" ")}`);
  };
  must("default-src", ["'none'"]);
  must("script-src", ["'self'"]);
  must("style-src", ["'self'"]);
  must("font-src", ["'self'"]);
  must("img-src", ["'self'", "https://cdn.bsky.app"]);
  for (const name of ["base-uri", "form-action", "frame-ancestors", "object-src"]) must(name, ["'none'"]);
  const appviews = [origin(APPVIEW_BLUESKY), origin(APPVIEW_BLACKSKY)];
  must("connect-src", [...new Set([origin(pdsUrl), ...appviews])]);
  if (!appviews.includes(origin(appviewUrl))) out.push(`appviewUrl fuera de los admitidos: ${appviewUrl}`);
  return out;
}

describe("Content-Security-Policy", () => {
  const policy = cspFromNetlifyToml(netlifyToml);

  test("netlify.toml meets the policy with the current configuration", () => {
    expect(problems(policy)).toEqual([]);
  });

  test("fails if the PDS changes without changing the policy", () => {
    expect(problems(policy, "https://otro-pds.example")).toEqual([expect.stringMatching(/^connect-src/)]);
  });

  test("fails if connect-src has an extra origin", () => {
    const extra = policy.replace("connect-src ", "connect-src https://extra.example ");
    expect(problems(extra)).toEqual([expect.stringMatching(/^connect-src/)]);
  });

  test("switching to Blacksky does not require touching the policy", () => {
    expect(problems(policy, config.pdsUrl, APPVIEW_BLACKSKY)).toEqual([]);
  });

  test("fails with 'unsafe-inline' or a third-party source", () => {
    expect(problems(policy.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'"))).toContain("style-src: unsafe");
    expect(problems(policy.replace("font-src 'self'", "font-src 'self' https://fonts.gstatic.com"))).toEqual([expect.stringMatching(/^font-src/)]);
  });

  test("without the CSP line, a clear error", () => {
    expect(() => cspFromNetlifyToml("[build]\n  publish = \"dist\"\n")).toThrow(/Content-Security-Policy/);
  });
});
