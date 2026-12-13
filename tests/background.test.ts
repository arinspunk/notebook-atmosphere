/**
 * The children's drawings in the page background (page-background-drawings).
 */

import { describe, expect, test } from "vitest";
import { readProjectBytes, readProjectFile } from "./files.ts";

const ARTWORK = "src/assets/images/page-drawings.webp";
/** Width tooling/background.py exports (decision 6). */
const ARTWORK_WIDTH = 1920;
/** Weight budget: room for a retouched collage, not for a lossless or full-size export (decision 6). */
const ARTWORK_BUDGET = 450 * 1024;

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
/** Little-endian unsigned integer of `length` bytes. */
const uint = (bytes: Uint8Array, from: number, length: number) => bytes.subarray(from, from + length).reduceRight((n, b) => n * 256 + b, 0);

/**
 * What keeps `bytes` from being the artwork: a WebP (RIFF/WEBP) whose first
 * chunk is the extended header `VP8X`, with the alpha flag and the expected
 * canvas width, within the budget. Empty when it is right.
 */
function artworkProblems(bytes: Uint8Array): string[] {
  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 12) !== "WEBP") return ["not a WebP"];
  const out: string[] = [];
  if (ascii(bytes, 12, 16) !== "VP8X" || !(bytes[20]! & 0x10)) out.push("no alpha");
  else if (uint(bytes, 24, 3) + 1 !== ARTWORK_WIDTH) out.push(`width ${uint(bytes, 24, 3) + 1}`);
  if (bytes.length > ARTWORK_BUDGET) out.push(`${Math.round(bytes.length / 1024)} KB`);
  return out;
}

describe("background artwork (page-background-drawings 1.1)", () => {
  const webp = readProjectBytes(ARTWORK);

  test(`it is a WebP with alpha, ${ARTWORK_WIDTH} px wide, of at most ${ARTWORK_BUDGET / 1024} KB`, () => {
    expect(webp.length).toBeGreaterThan(0);
    expect(artworkProblems(webp)).toEqual([]);
  });

  test("the check catches a PNG, a WebP without alpha, another width and a file over the budget", () => {
    /** A fresh copy: `slice()` on the Node Buffer that readFileSync gives would share its memory. */
    const copy = () => new Uint8Array(webp);
    const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0);
    expect(artworkProblems(png)).toEqual(["not a WebP"]);
    const noAlphaFlag = copy();
    noAlphaFlag[20] = noAlphaFlag[20]! & ~0x10;
    expect(artworkProblems(noAlphaFlag)).toEqual(["no alpha"]);
    const simple = copy();
    simple.set([0x56, 0x50, 0x38, 0x20], 12); // "VP8 ": a lossy WebP without the extended header has no alpha
    expect(artworkProblems(simple)).toEqual(["no alpha"]);
    const wider = copy();
    wider.set([0xff, 0x05, 0x00], 24); // canvas width 1536
    expect(artworkProblems(wider)).toEqual(["width 1536"]);
    const heavy = new Uint8Array(ARTWORK_BUDGET + 1);
    heavy.set(webp.subarray(0, 30));
    expect(artworkProblems(heavy)).toEqual([`${Math.round(heavy.length / 1024)} KB`]);
  });
});

describe("background layer (page-background-drawings 2.1)", () => {
  const layoutCss = readProjectFile("src/styles/layout.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const screen = layoutCss.search(/@media\s+screen\s*\{/);
  const supports = layoutCss.search(/@supports\s*\(mask-image:\s*none\)\s*\{/);
  const start = layoutCss.indexOf("body::before {");
  const layer = layoutCss.slice(start, layoutCss.indexOf("}", start));

  test("it sits inside the screen and @supports guards, in that order", () => {
    expect(layoutCss.trim()).not.toBe("");
    expect(screen).toBeGreaterThan(-1);
    expect(supports).toBeGreaterThan(screen);
    expect(start).toBeGreaterThan(supports);
  });

  test("it is painted with the drawings token and masked by the artwork at the minimum width", () => {
    expect(layer).toMatch(/background-color:\s*var\(--color-bg-drawings\);/);
    expect(layer).toMatch(/mask-image:\s*url\("\.\.\/assets\/images\/page-drawings\.webp"\);/);
    expect(layer).toMatch(/mask-size:\s*max\(100%,\s*var\(--bg-drawings-min-width\)\)\s+auto;/);
    expect(layer).toMatch(/mask-repeat:\s*repeat-y;/);
    expect(layer).toMatch(/z-index:\s*-1;/);
    expect(layer).toMatch(/pointer-events:\s*none;/);
  });

  test("the masked file is the checked artwork", () => {
    const url = /url\("([^"]+)"\)/.exec(layer)?.[1];
    expect(new URL(url!, "file:///p/src/styles/layout.css").pathname).toBe(`/p/${ARTWORK}`);
  });

  test("layout.css uses no literal colours", () => {
    expect(layoutCss).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|color)\(/i);
  });
});

/** Body of the first rule whose selector is exactly `selector`, comments removed. */
function ruleOf(file: string, selector: string): string {
  const css = readProjectFile(file).replace(/\/\*[\s\S]*?\*\//g, "");
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const body = new RegExp(`(?:^|})\\s*${esc}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  expect(body, `${file}: ${selector}`).toBeDefined();
  return body!;
}

describe("paper behind the text on the page (page-background-drawings 3)", () => {
  test("a status message is a slip of paper", () => {
    const status = ruleOf("src/styles/components/status.css", ".status");
    expect(status).toMatch(/background:\s*var\(--color-surface\);/);
    expect(status).toMatch(/padding:/);
    expect(status).toMatch(/box-shadow:\s*var\(--shadow-note\);/);
    expect(status).toMatch(/inline-size:\s*fit-content;/);
  });

  test("inside the sheet a status message has no slip", () => {
    const inSheet = ruleOf("src/styles/components/post.css", ".post .status");
    expect(inSheet).toMatch(/background:\s*none;/);
    expect(inSheet).toMatch(/padding:\s*0;/);
    expect(inSheet).toMatch(/box-shadow:\s*none;/);
    expect(inSheet).toMatch(/rotate:\s*none;/);
  });

  test("the index sits on a sheet of paper", () => {
    const list = ruleOf("src/styles/components/post-list.css", ".post-list");
    expect(list).toMatch(/background:\s*var\(--color-surface\);/);
    expect(list).toMatch(/box-shadow:\s*var\(--shadow-sheet\);/);
    expect(list).toMatch(/border-radius:\s*var\(--radius-sm\);/);
  });
});

describe("page turn (page-background-drawings 4.1)", () => {
  test("the root does not cross-fade during a turn", () => {
    const css = readProjectFile("src/styles/components/page-turn.css").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).toMatch(
      /:root\[data-page-turn\]::view-transition-old\(root\),\s*:root\[data-page-turn\]::view-transition-new\(root\)\s*\{\s*animation:\s*none;\s*\}/,
    );
  });
});
