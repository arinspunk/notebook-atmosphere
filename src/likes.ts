/**
 * The notebook's likes, read from its PDS, with an incremental cache in `localStorage`
 * (design decision 7).
 *
 * - Cache younger than 24 h: only the new likes are fetched (rkey greater than the
 *   last one seen; rkeys are TIDs and sort by date).
 * - Cache 24 h old or older, or no cache: full load, so that withdrawn likes
 *   disappear.
 * - If the network fails: the cache if it is younger than 24 h; otherwise an empty map
 *   (every reply by someone else stays pending).
 */

import type { LikeRecord, RepoRecord } from "./lib/types.ts";
import type { LikeMap } from "./moderation.ts";
import { listAllRecords, type FetchFn } from "./xrpc.ts";

export const FULL_RELOAD_MS = 24 * 60 * 60 * 1000;
const VERSION = 1;

/** The part of `Storage` that is used; lets the tests fake it. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

interface CacheEntry {
  v: number;
  /** post uri -> liked cids. */
  likes: Record<string, string[]>;
  /** rkey of the most recent like seen. */
  newest: string | null;
  /** Time (ms) of the last full load. */
  fullAt: number;
}

export function cacheKey(did: string): string {
  return `omeucaderno:likes:${did}`;
}

/** `localStorage` if it can be used; `null` if it does not exist or throws (private mode, blocked cookies…). */
export function safeLocalStorage(): KeyValueStorage | null {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    s.getItem("omeucaderno:probe");
    return s;
  } catch {
    return null;
  }
}

function rkeyOf(uri: string): string {
  return uri.slice(uri.lastIndexOf("/") + 1);
}

function readCache(storage: KeyValueStorage | null, key: string): CacheEntry | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const e = JSON.parse(raw) as Partial<CacheEntry>;
    if (
      e?.v !== VERSION ||
      typeof e.fullAt !== "number" ||
      !(e.newest === null || typeof e.newest === "string") ||
      e.likes === null ||
      typeof e.likes !== "object" ||
      Array.isArray(e.likes)
    ) {
      return null;
    }
    for (const cids of Object.values(e.likes)) {
      if (!Array.isArray(cids) || !cids.every((c) => typeof c === "string")) return null;
    }
    return e as CacheEntry;
  } catch {
    return null;
  }
}

function writeCache(storage: KeyValueStorage | null, key: string, entry: CacheEntry): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(entry));
  } catch {
    // Full (QuotaExceededError) or another failure: carry on in memory and remove
    // the entry so that a half-written cache is never used.
    try {
      storage.removeItem(key);
    } catch {
      /* nothing else to do */
    }
  }
}

function addLikes(target: Record<string, string[]>, records: RepoRecord<LikeRecord>[]): void {
  for (const r of records) {
    const uri = r?.value?.subject?.uri;
    const cid = r?.value?.subject?.cid;
    if (typeof uri !== "string" || typeof cid !== "string") continue;
    const list = (target[uri] ??= []);
    if (!list.includes(cid)) list.push(cid);
  }
}

function toMap(likes: Record<string, string[]>): LikeMap {
  return new Map(Object.entries(likes).map(([u, cids]) => [u, new Set(cids)]));
}

export interface LoadLikesOptions {
  did: string;
  pdsUrl: string;
  fetchFn: FetchFn;
  storage: KeyValueStorage | null;
  now?: number;
}

/**
 * Loads in progress, by `fetch` and by notebook. The current drawing and the
 * preloading of its two neighbours ask for the likes at once; this way they share a
 * single read of the PDS (and a single full reload when one is due). Only what is
 * in progress is shared: once it ends, the next call reads again.
 */
const inFlight = new WeakMap<FetchFn, Map<string, Promise<LikeMap>>>();

/**
 * The notebook's likes map. Never throws: on a failure without a valid cache it
 * returns an empty map. If a load of the same notebook with the same `fetch` is
 * already in progress, it returns that same promise.
 */
export function loadLikes(options: LoadLikesOptions): Promise<LikeMap> {
  let byKey = inFlight.get(options.fetchFn);
  if (!byKey) inFlight.set(options.fetchFn, (byKey = new Map()));
  const key = `${options.pdsUrl}\n${options.did}`;
  const pending = byKey.get(key);
  if (pending) return pending;
  const promise = loadLikesOnce(options).finally(() => {
    if (byKey.get(key) === promise) byKey.delete(key);
  });
  byKey.set(key, promise);
  return promise;
}

async function loadLikesOnce({ did, pdsUrl, fetchFn, storage, now = Date.now() }: LoadLikesOptions): Promise<LikeMap> {
  const key = cacheKey(did);
  const cache = readCache(storage, key);
  const fresh = cache !== null && now - cache.fullAt >= 0 && now - cache.fullAt < FULL_RELOAD_MS;

  if (fresh) {
    try {
      const newest = cache.newest;
      const records = await listAllRecords<LikeRecord>(fetchFn, pdsUrl, did, "app.bsky.feed.like", (r) =>
        newest !== null && rkeyOf(r.uri) <= newest,
      );
      const first = records[0];
      if (first) {
        addLikes(cache.likes, records);
        cache.newest = rkeyOf(first.uri);
        writeCache(storage, key, cache);
      }
      return toMap(cache.likes);
    } catch {
      return toMap(cache.likes);
    }
  }

  try {
    const records = await listAllRecords<LikeRecord>(fetchFn, pdsUrl, did, "app.bsky.feed.like");
    const entry: CacheEntry = { v: VERSION, likes: {}, newest: records[0] ? rkeyOf(records[0].uri) : null, fullAt: now };
    addLikes(entry.likes, records);
    writeCache(storage, key, entry);
    return toMap(entry.likes);
  } catch {
    return new Map();
  }
}
