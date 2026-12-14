/**
 * Drawing catalogue: which of the notebook's posts are drawings, who they are
 * attributed to and in what order they go. Pure functions, no DOM or network.
 */

import type { NombreTag } from "./config.ts";
import { normalizeTag, postTags } from "./lib/text.ts";
import type { PostRecord, RepoRecord } from "./lib/types.ts";

export const CADERNO_TAG = "caderno";

export interface Drawing {
  rkey: string;
  uri: string;
  cid?: string;
  record: PostRecord;
  /** Name from the list, or `null` if no tag matches (the generic one is shown). */
  nombre: string | null;
}

/** rkey of an AT-URI (`at://did/collection/rkey`). */
export function rkeyOf(uri: string): string {
  return uri.slice(uri.lastIndexOf("/") + 1);
}

/** Whether the post is a drawing: it carries `#caderno` (facets or `tags[]`) and is not a reply. */
export function isDrawing(record: PostRecord | undefined): boolean {
  if (!record || typeof record !== "object") return false;
  if (record.reply) return false;
  return postTags(record).includes(CADERNO_TAG);
}

/**
 * Name of the list entry whose tag the post carries (comparing after
 * normalising to NFC and lower case), or `null`. If more than one matches, the
 * one that comes first in the list wins.
 */
export function attributeName(record: PostRecord | undefined, nombres: NombreTag[]): string | null {
  const tags = new Set(postTags(record));
  for (const n of nombres) {
    if (typeof n?.tag === "string" && tags.has(normalizeTag(n.tag))) return n.nombre;
  }
  return null;
}

/** From newest to oldest by `createdAt`; on the same date (or no valid date), rkey descending. */
export function compareDrawings(a: Drawing, b: Drawing): number {
  const ta = Date.parse(a.record.createdAt ?? "");
  const tb = Date.parse(b.record.createdAt ?? "");
  const va = Number.isNaN(ta) ? -Infinity : ta;
  const vb = Number.isNaN(tb) ? -Infinity : tb;
  if (va !== vb) return vb - va;
  return a.rkey < b.rkey ? 1 : a.rkey > b.rkey ? -1 : 0;
}

export interface Neighbours {
  /** The drawing looked for, or `null` if the rkey is not a drawing. */
  current: Drawing | null;
  /** The next older one. */
  older: Drawing | null;
  /** The next newer one. */
  newer: Drawing | null;
}

/** The drawing for `rkey` and its neighbours in catalogue order (newest to oldest). */
export function findDrawing(catalog: Drawing[], rkey: string): Neighbours {
  const i = catalog.findIndex((d) => d.rkey === rkey);
  if (i < 0) return { current: null, older: null, newer: null };
  return { current: catalog[i] ?? null, older: catalog[i + 1] ?? null, newer: catalog[i - 1] ?? null };
}

/** Builds the sorted catalogue from the notebook's `app.bsky.feed.post` records. */
export function buildCatalog(records: RepoRecord<PostRecord>[], nombres: NombreTag[]): Drawing[] {
  return records
    .filter((r) => typeof r?.uri === "string" && isDrawing(r.value))
    .map((r) => ({
      rkey: rkeyOf(r.uri),
      uri: r.uri,
      cid: r.cid,
      record: r.value,
      nombre: attributeName(r.value, nombres),
    }))
    .sort(compareDrawings);
}
