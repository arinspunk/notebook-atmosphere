import { describe, expect, test } from "vitest";
import { attributeName, buildCatalog, isDrawing } from "../src/catalog.ts";
import type { PostRecord, RepoRecord } from "../src/lib/types.ts";
import pdsPosts from "./fixtures/pds-posts.json";

const TAG = "app.bsky.richtext.facet#tag";
const DID = "did:plc:cuaderno";
const NAMES = [
  { tag: "naia", name: "Naia" },
  { tag: "leon", name: "León" },
];

/** A post with tag facets for each `#tag` in the text. */
function post(text: string, extra: Partial<PostRecord> = {}): PostRecord {
  const enc = new TextEncoder();
  const facets = [...text.matchAll(/#(\S+)/g)].map((m) => {
    const byteStart = enc.encode(text.slice(0, m.index)).length;
    return { index: { byteStart, byteEnd: byteStart + enc.encode(m[0]).length }, features: [{ $type: TAG, tag: m[1] }] };
  });
  return { text, facets, createdAt: "2026-03-01T10:00:00Z", ...extra };
}
const rec = (rkey: string, value: PostRecord): RepoRecord<PostRecord> => ({
  uri: `at://${DID}/app.bsky.feed.post/${rkey}`,
  cid: `cid-${rkey}`,
  value,
});

describe("isDrawing", () => {
  test("tag in the text", () => {
    expect(isDrawing(post("Na praia #caderno #naia"))).toBe(true);
  });
  test("tag only in tags[], case-insensitive", () => {
    expect(isDrawing({ text: "Na praia", tags: ["Caderno"] })).toBe(true);
  });
  test("post without the tag", () => {
    expect(isDrawing(post("Na praia #naia"))).toBe(false);
  });
  test("reply by the notebook with the tag", () => {
    expect(isDrawing(post("Obrigada #caderno", { reply: { root: { uri: "x" }, parent: { uri: "x" } } }))).toBe(false);
  });
  test("odd data", () => {
    expect(isDrawing(undefined)).toBe(false);
    expect(isDrawing({ text: "#caderno sen facet" })).toBe(false);
  });
});

describe("attributeName", () => {
  test("tag in the list, case-insensitive", () => {
    expect(attributeName(post("Ola #caderno #NAIA"), NAMES)).toBe("Naia");
  });
  test("tag not in the list", () => {
    expect(attributeName(post("Ola #caderno #naya"), NAMES)).toBeNull();
  });
  test("if more than one matches, the one that comes first in the list", () => {
    expect(attributeName(post("#caderno #leon #naia"), NAMES)).toBe("Naia");
  });
  test("tag with an accent, composed or decomposed (NFC)", () => {
    const names = [{ tag: "uxía", name: "Uxía" }];
    expect(attributeName(post("#caderno #Uxía"), names)).toBe("Uxía");
    expect(attributeName(post("#caderno #Uxi\u0301a"), names)).toBe("Uxía");
    expect(attributeName(post("#caderno #Uxía"), [{ tag: "uxi\u0301a", name: "Uxía" }])).toBe("Uxía");
  });
  test("tag from the list in tags[]", () => {
    expect(attributeName({ text: "x", tags: ["Naia"] }, NAMES)).toBe("Naia");
  });
});

describe("buildCatalog", () => {
  test("ordered by createdAt, descending", () => {
    const cat = buildCatalog(
      [
        rec("a", post("uno #caderno", { createdAt: "2026-03-01T10:00:00Z" })),
        rec("b", post("tres #caderno", { createdAt: "2026-03-03T10:00:00Z" })),
        rec("c", post("dous #caderno", { createdAt: "2026-03-02T10:00:00Z" })),
      ],
      NAMES,
    );
    expect(cat.map((d) => d.rkey)).toEqual(["b", "c", "a"]);
  });

  test("on the same date, rkey descending; without a valid date, last", () => {
    const cat = buildCatalog(
      [
        rec("3aaa", post("#caderno")),
        rec("3ccc", post("#caderno")),
        rec("3zzz", post("#caderno", { createdAt: "nope" })),
        rec("3bbb", post("#caderno")),
      ],
      NAMES,
    );
    expect(cat.map((d) => d.rkey)).toEqual(["3ccc", "3bbb", "3aaa", "3zzz"]);
  });

  test("filters and attributes", () => {
    const cat = buildCatalog(
      [rec("a", post("Na praia #caderno #naia")), rec("b", post("sen tag")), rec("c", post("#caderno #naya"))],
      NAMES,
    );
    expect(cat.map((d) => [d.rkey, d.name])).toEqual([
      ["c", null],
      ["a", "Naia"],
    ]);
  });

  test("with the real posts from the test PDS", () => {
    const cat = buildCatalog((pdsPosts as { records: RepoRecord<PostRecord>[] }).records, NAMES);
    expect(cat.map((d) => [d.rkey, d.name])).toEqual([
      ["3n2hlw4u4k22y", "León"],
      ["3n2hlsmfo5k2w", "Naia"],
    ]);
  });
});
