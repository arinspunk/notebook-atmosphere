/**
 * Moderation labels and the threadgate's hidden replies. No DOM, so that it
 * can be tested outside the browser.
 *
 * Adapted from `src/thread.ts` in atproto-comments
 * (https://github.com/arinspunk/atproto-comments, commit dd311b7).
 * Copyright (c) 2026 arinspunk. MIT License.
 *
 * Changes: here they apply only to replies (not to the root post), and
 * `hiddenReplies` is read from the threadgate record in the PDS, not from the AppView.
 */

import type { Label, PostView, ThreadgateRecord } from "./types.ts";

const HIDE_LABELS = new Set(["!hide", "!no-promote", "porn", "sexual", "graphic-media", "nudity"]);

/** Whether any label hides. */
export function isHiddenByLabel(labels: Label[] | undefined): boolean {
  if (!Array.isArray(labels)) return false;
  return labels.some((l) => typeof l?.val === "string" && HIDE_LABELS.has(l.val));
}

/**
 * Whether a label on the post, or on its author's account (`uri == did`), hides
 * it. Labels on the profile record (avatar, banner) do not hide what the account
 * posts.
 */
export function isHiddenByPostOrAccountLabel(post: PostView | undefined): boolean {
  if (isHiddenByLabel(post?.labels)) return true;
  const did = post?.author?.did;
  if (!did || !Array.isArray(post?.author?.labels)) return false;
  return isHiddenByLabel(post.author.labels.filter((l) => l?.uri === did));
}

/** URIs in a threadgate's `hiddenReplies`; entries that are not strings are ignored. */
export function hiddenUris(record: ThreadgateRecord | null | undefined): Set<string> {
  const list = record?.hiddenReplies;
  if (!Array.isArray(list)) return new Set();
  return new Set(list.filter((u): u is string => typeof u === "string" && u !== ""));
}
