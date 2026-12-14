import { describe, expect, test } from "vitest";
import type { LikeRecord, RepoRecord, ThreadgateRecord, ThreadNode } from "../src/lib/types.ts";
import { hiddenUris, moderateThread, type LikeMap, type ModerationInput } from "../src/moderation.ts";
import threadBsky from "./fixtures/drawing-thread-bsky.json";
import threadBlacksky from "./fixtures/drawing-thread-blacksky.json";
import pdsLikes from "./fixtures/pds-likes.json";
import pdsThreadgate from "./fixtures/pds-threadgate.json";

const DID = "did:plc:t3q3ylsnsser3o74xz42sdqk";
const XULIO = "did:plc:myufvpeutlocqv3tpnzsvwoe";
const uri = (did: string, rkey: string) => `at://${did}/app.bsky.feed.post/${rkey}`;

// Real replies to drawing 3n2hlsmfo5k2w (see tests/fixtures).
const HIDDEN_REPLY = uri(XULIO, "3n2hma6m3ak25"); // liked and in hiddenReplies
const PENDING_REPLY = uri(XULIO, "3n2hm6i2xik25"); // 😍, not liked
const CUMU = uri(DID, "3n2hm7ey7vc2r"); // the notebook's reply to the pending one
const CHULO = uri(XULIO, "3n2hlyc7pv225"); // liked
const CAVEIRA = uri(XULIO, "3n2hlzjt2l225"); // liked, replies to CHULO
const DEMO = uri(XULIO, "3n2hm4byxe225"); // liked, replies to CAVEIRA
const OBRIGADA = uri(DID, "3n2hm4uuazc2l"); // by the notebook, replies to DEMO

function likeMap(): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const r of (pdsLikes as { records: RepoRecord<LikeRecord>[] }).records) {
    const { uri: u, cid } = r.value.subject ?? {};
    if (u && cid) map.set(u, (map.get(u) ?? new Set()).add(cid));
  }
  return map;
}
const HIDDEN = hiddenUris((pdsThreadgate as { value: ThreadgateRecord }).value);
const thread = (src: unknown = threadBsky): ThreadNode => structuredClone((src as { thread: ThreadNode }).thread);
const input = (over: Partial<ModerationInput> = {}): ModerationInput => ({ did: DID, likes: likeMap(), hidden: HIDDEN, ...over });

/** Finds a node by URI in the tree. */
function find(node: ThreadNode, u: string): ThreadNode {
  if (node.post?.uri === u) return node;
  for (const c of node.replies ?? []) {
    try {
      return find(c, u);
    } catch {
      /* sigue */
    }
  }
  throw new Error(`no está ${u}`);
}

describe("moderateThread with the real thread", () => {
  for (const [name, src] of [
    ["bsky", threadBsky],
    ["blacksky", threadBlacksky],
  ] as const) {
    test(`classification (${name})`, () => {
      const { statuses } = moderateThread(thread(src), input());
      expect(statuses.get(HIDDEN_REPLY)).toBe("hidden"); // liked + hidden
      expect(statuses.get(PENDING_REPLY)).toBe("pending"); // not liked
      expect(statuses.has(CUMU)).toBe(false); // hangs from a pending one: not even classified
      expect(statuses.get(CHULO)).toBe("visible"); // like
      expect(statuses.get(CAVEIRA)).toBe("visible");
      expect(statuses.get(DEMO)).toBe("visible");
    });
  }

  test("only the approved branch stays in the visible tree", () => {
    const { replies } = moderateThread(thread(), input());
    expect(replies.map((r) => r.post.uri)).toEqual([CHULO]);
    expect(replies[0]?.replies[0]?.replies[0]?.replies[0]?.post.uri).toBe(OBRIGADA);
  });

  test("the notebook's reply to a pending one: neither is shown", () => {
    const { replies } = moderateThread(thread(), input());
    const all = JSON.stringify(replies);
    expect(all).not.toContain(PENDING_REPLY);
    expect(all).not.toContain(CUMU);
  });

  test("hiddenReplies list with invalid values", () => {
    const hidden = hiddenUris({ hiddenReplies: [3, null, { uri: CHULO }, HIDDEN_REPLY, ""] });
    expect([...hidden]).toEqual([HIDDEN_REPLY]);
    expect(moderateThread(thread(), input({ hidden })).statuses.get(CHULO)).toBe("visible");
  });

  test("AppView without a threadgate: the PDS's one rules", () => {
    const t = thread();
    expect((t.post as Record<string, unknown>).threadgate).toBeDefined();
    delete (t.post as Record<string, unknown>).threadgate;
    expect(moderateThread(t, input()).statuses.get(HIDDEN_REPLY)).toBe("hidden");
  });

  test("the notebook's reply in hiddenReplies: hidden", () => {
    const hidden = new Set([...HIDDEN, OBRIGADA]);
    expect(moderateThread(thread(), input({ hidden })).statuses.get(OBRIGADA)).toBe("hidden");
  });
});

describe("labels", () => {
  test("account labelled after the like", () => {
    const t = thread();
    find(t, CHULO).post!.author!.labels = [{ val: "porn", uri: XULIO }];
    const { statuses, replies } = moderateThread(t, input());
    expect(statuses.get(CHULO)).toBe("hidden");
    expect(replies).toEqual([]);
  });

  test("a label on the profile record (not the account) does not hide", () => {
    const t = thread();
    find(t, CHULO).post!.author!.labels = [{ val: "porn", uri: `at://${XULIO}/app.bsky.actor.profile/self` }];
    expect(moderateThread(t, input()).statuses.get(CHULO)).toBe("visible");
  });

  test("a label on the reply's post", () => {
    const t = thread();
    find(t, CAVEIRA).post!.labels = [{ val: "!hide" }];
    const { statuses } = moderateThread(t, input());
    expect(statuses.get(CAVEIRA)).toBe("hidden");
    expect(statuses.has(DEMO)).toBe(false);
  });

  test("drawing with a false positive: no effect", () => {
    const t = thread();
    t.post!.labels = [{ val: "nudity" }];
    expect(moderateThread(t, input()).statuses.get(CHULO)).toBe("visible");
  });
});

describe("parent not visible", () => {
  test("deleted parent", () => {
    const t = thread();
    const chulo = find(t, CHULO);
    chulo.replies = [{ $type: "app.bsky.feed.defs#notFoundPost", replies: chulo.replies?.[0]?.replies } as ThreadNode];
    const { statuses, replies } = moderateThread(t, input());
    expect(statuses.has(DEMO)).toBe(false);
    expect(replies[0]?.replies).toEqual([]);
  });

  test("blocked or no data", () => {
    const t = thread();
    t.replies = [{ $type: "app.bsky.feed.defs#blockedPost" }, { $type: THREAD, post: { cid: "x" } }] as ThreadNode[];
    expect(moderateThread(t, input()).replies).toEqual([]);
  });
});
const THREAD = "app.bsky.feed.defs#threadViewPost";

describe("approval", () => {
  test("the notebook's reply without a like", () => {
    const t = thread();
    const own = structuredClone(find(t, OBRIGADA));
    t.replies = [own];
    expect(moderateThread(t, input({ likes: new Map() })).statuses.get(OBRIGADA)).toBe("visible");
  });

  test("following the author does not approve (without a like it stays pending)", () => {
    const t = thread();
    (find(t, CHULO).post!.author as Record<string, unknown>).viewer = { following: "at://x" };
    expect(moderateThread(t, input({ likes: new Map() })).statuses.get(CHULO)).toBe("pending");
  });

  test("post rewritten after the like: different cid, pending", () => {
    const t = thread();
    find(t, CHULO).post!.cid = "bafyreicambiado";
    expect(moderateThread(t, input()).statuses.get(CHULO)).toBe("pending");
  });

  test("AppView without rootAuthorLike: approves all the same", () => {
    const t = thread();
    const strip = (n: ThreadNode) => {
      delete (n as Record<string, unknown>).threadContext;
      n.replies?.forEach(strip);
    };
    strip(t);
    expect(moderateThread(t, input()).statuses.get(CHULO)).toBe("visible");
  });

  test("withdrawn like (map without that like): pending", () => {
    const likes: LikeMap = new Map([...likeMap()].filter(([u]) => u !== CHULO));
    expect(moderateThread(thread(), input({ likes })).statuses.get(CHULO)).toBe("pending");
  });
});

describe("fail closed", () => {
  test("PDS down without a cache: only the notebook's own", () => {
    const t = thread();
    t.replies = [structuredClone(find(t, OBRIGADA)), find(t, CHULO)];
    const { statuses, replies } = moderateThread(t, input({ likes: null }));
    expect(statuses.get(CHULO)).toBe("pending");
    expect(replies.map((r) => r.post.uri)).toEqual([OBRIGADA]);
  });

  test("threadgate unavailable: only the notebook's own", () => {
    const t = thread();
    t.replies = [structuredClone(find(t, OBRIGADA)), find(t, CHULO), find(t, HIDDEN_REPLY)];
    const { replies } = moderateThread(t, input({ hidden: null }));
    expect(replies.map((r) => r.post.uri)).toEqual([OBRIGADA]);
  });
});

describe("AppView cuts", () => {
  test("marks visible replies without the replies key as cut", () => {
    const { truncated } = moderateThread(thread(threadBlacksky), input());
    expect(truncated.map((r) => r.post.uri)).toEqual([OBRIGADA]);
    expect(moderateThread(thread(threadBsky), input()).truncated).toEqual([]);
  });
});
