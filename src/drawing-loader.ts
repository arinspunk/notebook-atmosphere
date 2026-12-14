/**
 * Data for a drawing's page: the AppView thread, and the likes and threadgate from
 * the PDS in parallel; moderation; continuations of cut threads; cards.
 */

import { getHiddenReplies, getThread, postUri } from "./appview.ts";
import { buildCards, type Card } from "./cards.ts";
import type { Config } from "./config.ts";
import type { PostView, ThreadNode } from "./lib/types.ts";
import { loadLikes, type KeyValueStorage } from "./likes.ts";
import { moderateThread, type ModerationInput } from "./moderation.ts";
import type { FetchFn } from "./xrpc.ts";

/** Safety limit on continuation rounds. */
const MAX_CONTINUATION_ROUNDS = 50;

export type DrawingPageData = { state: "ok"; post: PostView; cards: Card[] } | { state: "error"; error: unknown };

function indexByUri(node: ThreadNode, out = new Map<string, ThreadNode>()): Map<string, ThreadNode> {
  const stack = [node];
  while (stack.length) {
    const n = stack.pop()!;
    if (typeof n?.post?.uri === "string") out.set(n.post.uri, n);
    if (Array.isArray(n?.replies)) stack.push(...n.replies);
  }
  return out;
}

/**
 * Moderates the thread and, while there are visible replies cut by the AppView
 * (without the `replies` key), fetches `getPostThread` from them and grafts their
 * replies into the tree. Fetches nothing under replies that are not visible. If a
 * continuation fails, that branch is left without descendants.
 */
export async function resolveContinuations(
  root: ThreadNode,
  input: ModerationInput,
  fetchThread: (uri: string) => Promise<ThreadNode>,
) {
  let result = moderateThread(root, input);
  for (let round = 0; result.truncated.length && round < MAX_CONTINUATION_ROUNDS; round++) {
    const nodes = indexByUri(root);
    await Promise.all(
      result.truncated.map(async (cut) => {
        const raw = cut.post.uri ? nodes.get(cut.post.uri) : undefined;
        if (!raw) return;
        try {
          const sub = await fetchThread(cut.post.uri!);
          raw.replies = Array.isArray(sub.replies) ? sub.replies : [];
        } catch {
          raw.replies = [];
        }
      }),
    );
    result = moderateThread(root, input);
  }
  // If the rounds run out, whatever is still cut is left without more descendants.
  return result;
}

export interface LoadDrawingOptions {
  config: Config;
  fetchFn: FetchFn;
  storage: KeyValueStorage | null;
  rkey: string;
  now?: number;
}

/** Loads everything for a drawing's page. Never throws; if the thread fails, error state. */
export async function loadDrawing({ config, fetchFn, storage, rkey, now }: LoadDrawingOptions): Promise<DrawingPageData> {
  const uri = postUri(config.did, rkey);
  const [thread, likes, hidden] = await Promise.all([
    getThread(config, fetchFn, uri).catch((error: unknown) => ({ error })),
    loadLikes({ did: config.did, pdsUrl: config.pdsUrl, fetchFn, storage, now }),
    getHiddenReplies(config, fetchFn, rkey),
  ]);
  if ("error" in thread) return { state: "error", error: thread.error };
  if (!thread.post || thread.$type !== "app.bsky.feed.defs#threadViewPost") {
    return { state: "error", error: new Error(`thread unavailable: ${thread.$type}`) };
  }
  const result = await resolveContinuations(thread, { did: config.did, likes, hidden }, (u) => getThread(config, fetchFn, u));
  return { state: "ok", post: thread.post, cards: buildCards(result.replies) };
}

/** How long a `loadDrawing` result is reused, counted from when it was started. */
export const DRAWING_TTL_MS = 60_000;

export interface DrawingMemoOptions {
  config: Config;
  fetchFn: FetchFn;
  storage: KeyValueStorage | null;
  /** Clock, for the tests. */
  now?: () => number;
}

export interface DrawingMemo {
  /** `loadDrawing` result for `rkey`: the stored one if it was started less than 60 s ago, or a new one. */
  load(rkey: string): Promise<DrawingPageData>;
  /** Forgets everything stored. */
  clear(): void;
}

/**
 * Memory of `loadDrawing` results by rkey (design decision 2). A load in
 * progress is shared; thread errors are not stored; a negative age (the clock
 * went backwards) counts as expired.
 */
export function memoDrawings({ config, fetchFn, storage, now = Date.now }: DrawingMemoOptions): DrawingMemo {
  const entries = new Map<string, { at: number; promise: Promise<DrawingPageData> }>();
  const fresh = (at: number, t: number) => t - at >= 0 && t - at < DRAWING_TTL_MS;

  return {
    load(rkey) {
      const t = now();
      for (const [k, e] of entries) if (!fresh(e.at, t)) entries.delete(k);
      const cached = entries.get(rkey);
      if (cached) return cached.promise;
      const entry = {
        at: t,
        promise: loadDrawing({ config, fetchFn, storage, rkey, now: t })
          .catch((error: unknown): DrawingPageData => ({ state: "error", error }))
          .then((data) => {
            if (data.state === "error" && entries.get(rkey) === entry) entries.delete(rkey);
            return data;
          }),
      };
      entries.set(rkey, entry);
      return entry.promise;
    },
    clear() {
      entries.clear();
    },
  };
}
