/**
 * Reply cards: each visible direct reply opens a card, and all of its visible
 * replies, at any depth, go below it on a single level. Pure function.
 */

import type { PostView } from "./lib/types.ts";
import type { VisibleReply } from "./moderation.ts";

export interface Card {
  reply: PostView;
  /** Visible descendants, from oldest to newest. */
  followups: PostView[];
}

function time(post: PostView): number {
  const t = Date.parse(post.record?.createdAt ?? "");
  return Number.isNaN(t) ? 0 : t;
}

const byCreatedAt = (a: PostView, b: PostView) => time(a) - time(b);

/** Flattens the visible tree into cards sorted by ascending `createdAt`. */
export function buildCards(replies: VisibleReply[]): Card[] {
  return replies
    .map((r) => {
      const followups: PostView[] = [];
      // Iterative walk: a very deep thread does not exhaust the stack.
      const stack = [...r.replies];
      while (stack.length) {
        const next = stack.pop()!;
        followups.push(next.post);
        stack.push(...next.replies);
      }
      return { reply: r.post, followups: followups.sort(byCreatedAt) };
    })
    .sort((a, b) => byCreatedAt(a.reply, b.reply));
}
