/**
 * Shapes of the PDS records and AppView responses the site reads. Only the
 * fields in use are declared; everything is optional because the data comes from
 * the network.
 *
 * Adapted from `src/types.ts` in atproto-comments
 * (https://github.com/arinspunk/atproto-comments, commit dd311b7).
 * Copyright (c) 2026 arinspunk. MIT License.
 */

export interface Label {
  val: string;
  /** What it applies to: an account (DID) or a record (AT-URI). */
  uri?: string;
}

export interface Facet {
  index: { byteStart: number; byteEnd: number };
  features?: Array<{ $type?: string; uri?: string; did?: string; tag?: string }>;
}

export interface StrongRef {
  uri?: string;
  cid?: string;
}

export interface PostRecord {
  text?: string;
  createdAt?: string;
  facets?: Facet[];
  tags?: string[];
  reply?: { root?: StrongRef; parent?: StrongRef };
  embed?: unknown;
}

export interface ProfileViewBasic {
  did?: string;
  handle?: string;
  displayName?: string;
  /** Labels on the account (`uri == did`) and on the profile record. */
  labels?: Label[];
}

export interface ImageView {
  thumb?: string;
  fullsize?: string;
  alt?: string;
  aspectRatio?: { width: number; height: number };
}

export interface PostView {
  uri?: string;
  cid?: string;
  author?: ProfileViewBasic;
  record?: PostRecord;
  embed?: { $type?: string; images?: ImageView[]; media?: { $type?: string; images?: ImageView[] } };
  likeCount?: number;
  repostCount?: number;
  quoteCount?: number;
  replyCount?: number;
  labels?: Label[];
}

/** A `getPostThread` node. `replies` missing (not empty) means the AppView cut the thread there. */
export interface ThreadNode {
  $type?: string;
  post?: PostView;
  replies?: ThreadNode[];
}

/** A record returned by `com.atproto.repo.listRecords` / `getRecord`. */
export interface RepoRecord<T> {
  uri: string;
  cid?: string;
  value: T;
}

export interface LikeRecord {
  subject?: StrongRef;
  createdAt?: string;
}

export interface ThreadgateRecord {
  /** List of AT-URIs; loosely typed so that bad data can be filtered out. */
  hiddenReplies?: unknown[];
}
