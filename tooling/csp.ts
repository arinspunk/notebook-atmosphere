/**
 * The site's Content-Security-Policy. Its only definition is in
 * `netlify.toml`; these functions take it from there for `npm run preview`
 * (vite.config.ts) and for the tests. No Node or DOM dependencies.
 */

const CSP_LINE = /^\s*Content-Security-Policy\s*=\s*"([^"]*)"\s*$/m;

/** Value of the `Content-Security-Policy` header in a `netlify.toml`; throws an error if it is missing. */
export function cspFromNetlifyToml(toml: string): string {
  const policy = CSP_LINE.exec(toml)?.[1]?.trim();
  if (!policy) throw new Error('netlify.toml: cannot find the `Content-Security-Policy = "…"` line');
  return policy;
}

/** A policy's directives: name → list of sources. */
export function cspDirectives(policy: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) directives.set(name.toLowerCase(), sources);
  }
  return directives;
}
