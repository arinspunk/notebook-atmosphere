/**
 * Loads the catalogue from the notebook's PDS, once per page session.
 */

import { buildCatalog, type Drawing } from "./catalog.ts";
import type { Config } from "./config.ts";
import type { PostRecord } from "./lib/types.ts";
import { listAllRecords, type FetchFn } from "./xrpc.ts";

export type CatalogState = { state: "ok"; drawings: Drawing[] } | { state: "error"; error: unknown };

/** Reads all of the notebook's posts and returns the catalogue, or an error state. Never throws. */
export async function loadCatalog(config: Config, fetchFn: FetchFn): Promise<CatalogState> {
  try {
    const records = await listAllRecords<PostRecord>(fetchFn, config.pdsUrl, config.did, "app.bsky.feed.post");
    return { state: "ok", drawings: buildCatalog(records, config.nombres) };
  } catch (error) {
    return { state: "error", error };
  }
}

export interface CatalogMemo {
  /** Loads the catalogue the first time and reuses the result if it succeeded. */
  (): Promise<CatalogState>;
  /** The drawings already loaded, without waiting; `null` if there is no catalogue yet. */
  peek(): Drawing[] | null;
  /** Discards the stored catalogue; the next call fetches it again. */
  reset(): void;
}

/** Returns a function that loads the catalogue the first time and reuses the result if it succeeded. */
export function memoCatalog(config: Config, fetchFn: FetchFn): CatalogMemo {
  let pending: Promise<CatalogState> | null = null;
  let loaded: Drawing[] | null = null;
  const get = () => {
    if (!pending) {
      const p: Promise<CatalogState> = loadCatalog(config, fetchFn).then((s) => {
        if (pending !== p) return s; // discarded while loading
        if (s.state === "error") pending = null; // retry on the next navigation
        else loaded = s.drawings;
        return s;
      });
      pending = p;
    }
    return pending;
  };
  const reset = () => {
    pending = null;
    loaded = null;
  };
  return Object.assign(get, { peek: () => loaded, reset });
}
