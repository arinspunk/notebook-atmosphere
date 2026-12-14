/**
 * Reply moderation: classifies each reply in the thread as visible, hidden or
 * pending in a single top-down pass. Pure function.
 */

import { hiddenUris, isHiddenByLabel, isHiddenByPostOrAccountLabel } from "./lib/thread.ts";
import type { PostView, ThreadNode } from "./lib/types.ts";

export { hiddenUris, isHiddenByLabel };

export const THREAD_VIEW_POST = "app.bsky.feed.defs#threadViewPost";

export type Status = "visible" | "hidden" | "pending";

/** The notebook's likes: post uri -> approved cids. */
export type LikeMap = ReadonlyMap<string, ReadonlySet<string>>;

export interface ModerationInput {
  /** The notebook's DID. */
  did: string;
  /** The notebook's likes, or `null` if they could not be fetched (fail closed). */
  likes: LikeMap | null;
  /** URIs in `hiddenReplies`, or `null` if the threadgate could not be read (fail closed). */
  hidden: ReadonlySet<string> | null;
}

/** A visible reply with its visible replies. */
export interface VisibleReply {
  post: PostView;
  replies: VisibleReply[];
  /** The AppView cut the thread here (`replies` missing): a continuation must be fetched. */
  truncated: boolean;
}

export interface ModerationResult {
  /** Visible direct replies, with their visible descendants. */
  replies: VisibleReply[];
  /** Status of each classified reply, by URI. Replies under one that is not visible are not classified. */
  statuses: Map<string, Status>;
  /** Visible replies that arrived cut. */
  truncated: VisibleReply[];
}

/** Classifies a reply whose parent is visible. */
export function classifyReply(node: ThreadNode | undefined, input: ModerationInput): Status {
  if (!node || node.$type !== THREAD_VIEW_POST) return "hidden";
  const post = node.post;
  const uri = post?.uri;
  const authorDid = post?.author?.did;
  if (typeof uri !== "string" || !uri || typeof authorDid !== "string") return "hidden";

  if (input.hidden?.has(uri)) return "hidden";
  if (isHiddenByPostOrAccountLabel(post)) return "hidden";

  if (authorDid === input.did) return "visible";
  // Without a threadgate or without likes there is no way to know whether it was reviewed: pending.
  if (input.hidden === null || input.likes === null) return "pending";
  const cid = post?.cid;
  if (typeof cid === "string" && input.likes.get(uri)?.has(cid)) return "visible";
  return "pending";
}

/**
 * Classifies the replies in `root`'s thread from the top down. It does not go down
 * into replies that are not visible: everything under them is left out. The labels
 * of the root post (the drawing) are not looked at.
 */
export function moderateThread(root: ThreadNode, input: ModerationInput): ModerationResult {
  const statuses = new Map<string, Status>();
  const truncated: VisibleReply[] = [];

  const walk = (children: ThreadNode[] | undefined): VisibleReply[] => {
    const out: VisibleReply[] = [];
    for (const child of Array.isArray(children) ? children : []) {
      const status = classifyReply(child, input);
      const uri = child?.post?.uri;
      if (typeof uri === "string") statuses.set(uri, status);
      if (status !== "visible" || !child.post) continue;
      const reply: VisibleReply = {
        post: child.post,
        replies: walk(child.replies),
        truncated: !("replies" in child),
      };
      if (reply.truncated) truncated.push(reply);
      out.push(reply);
    }
    return out;
  };

  return { replies: walk(root.replies), statuses, truncated };
}
