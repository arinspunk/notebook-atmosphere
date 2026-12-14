/**
 * Hash routes: `#/` (newest drawing), `#/d/<rkey>` (one drawing) and
 * `#/indice`. Anything else goes to the home page.
 */

export type Route = { name: "home" } | { name: "drawing"; rkey: string } | { name: "index" };

/** A valid atproto rkey (record key): 1-512 characters from this set, neither `.` nor `..`. */
const RKEY = /^[A-Za-z0-9._:~-]{1,512}$/;

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "").replace(/\/+$/, "");
  if (path === "/indice") return { name: "index" };
  const m = /^\/d\/(.+)$/.exec(path);
  if (m?.[1]) {
    let rkey: string;
    try {
      rkey = decodeURIComponent(m[1]);
    } catch {
      rkey = m[1];
    }
    // An impossible rkey is treated as a drawing not found, not as the home page.
    return { name: "drawing", rkey: RKEY.test(rkey) && rkey !== "." && rkey !== ".." ? rkey : "" };
  }
  return { name: "home" };
}

export const HOME_HREF = "#/";
export const INDEX_HREF = "#/indice";
export const drawingHref = (rkey: string) => `#/d/${encodeURIComponent(rkey)}`;
