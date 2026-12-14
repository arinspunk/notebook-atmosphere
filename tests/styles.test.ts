import { describe, expect, test } from "vitest";
import { contrastRatio, cssCustomProperties, parseHex, resolveToken } from "../tooling/contrast.ts";
import { readCssDir, readProjectBytes, readProjectFile } from "./files.ts";

const themeCss = readProjectFile("src/styles/theme.css");
const baseCss = readProjectFile("src/styles/base.css");

/** Todos los nombres de color de CSS. */
const NAMED_COLORS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse " +
    "chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta " +
    "darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green " +
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral " +
    "lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple " +
    "mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite " +
    "navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink " +
    "plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue " +
    "slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen"
  ).split(" "),
);

/** Colores literales en las declaraciones de `css` (sin contar los `var(...)`). */
function literalColors(css: string): string[] {
  const found: string[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of clean.matchAll(/(?:^|[;{])\s*([a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    const value = m[2]!.replace(/var\([^)]*\)/g, "").toLowerCase();
    found.push(...(value.match(/#[0-9a-f]{3,8}\b/g) ?? []));
    found.push(...(value.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/g) ?? []));
    found.push(...(value.match(/[a-z]+/g) ?? []).filter((w) => NAMED_COLORS.has(w)));
  }
  return found;
}

const BACKGROUNDS = ["color-surface", "color-bg"];
const TEXTS = ["color-text", "color-text-muted", "color-ink", "color-link"];

/** Note backgrounds: every `--color-note-<n>` in the sheet. */
function noteColors(props: Map<string, string>): string[] {
  return [...props.keys()].filter((k) => /^color-note-\d+$/.test(k));
}

/** Pares texto/fondo o foco/fondo por debajo del mínimo; vacío si todo cumple. */
function contrastProblems(css: string): string[] {
  const props = cssCustomProperties(css);
  const color = (name: string) => resolveToken(props, name);
  const out: string[] = [];
  for (const bg of BACKGROUNDS) {
    for (const fg of TEXTS) {
      const r = contrastRatio(color(fg), color(bg));
      if (r < 4.5) out.push(`--${fg} sobre --${bg}: ${r.toFixed(2)}`);
    }
    const r = contrastRatio(color("color-focus"), color(bg));
    if (r < 3) out.push(`--color-focus sobre --${bg}: ${r.toFixed(2)}`);
  }
  for (const note of noteColors(props)) {
    const r = contrastRatio(color(`${note}-ink`), color(note));
    if (r < 4.5) out.push(`--${note}-ink sobre --${note}: ${r.toFixed(2)}`);
  }
  return out;
}

/** Decorative colours: never for text or focus (the accent, and page-background-drawings' drawings). */
const DECORATIVE = ["color-accent", "color-bg-drawings"];

/** Declaraciones de texto o foco que usan un color decorativo. */
function accentAsText(css: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = DECORATIVE.join("|");
  const re = new RegExp(`(?:^|[;{\\s])((?:color|outline|outline-color|text-decoration-color|caret-color)\\s*:[^;}]*var\\(--(?:${tokens})\\))`, "g");
  return [...clean.matchAll(re)].map((m) => m[1]!.trim());
}

describe("contraste de los tokens de color", () => {
  test("la función de contraste: 21:1, 1:1 y formatos", () => {
    expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#fff", "#ffffff")).toBe(1);
    expect(parseHex("#290074")).toEqual([0x29, 0x00, 0x74]);
    expect(() => parseHex("rgb(0 0 0)")).toThrow(/hexadecimal/);
  });

  test("theme.css: textos al menos 4,5:1 y foco al menos 3:1 sobre la hoja y el fondo", () => {
    expect(contrastProblems(themeCss)).toEqual([]);
  });

  test("reply-notes: four note colours, each ink fails on its paper if it turns white, and a missing ink fails", () => {
    expect(noteColors(cssCustomProperties(themeCss))).toEqual(["color-note-1", "color-note-2", "color-note-3", "color-note-4"]);
    const white = contrastProblems(themeCss.replace(/(--color-note-\d+-ink):[^;]+;/g, "$1: #fff;"));
    expect(white).toEqual([1, 2, 3, 4].map((n) => expect.stringMatching(new RegExp(`^--color-note-${n}-ink sobre --color-note-${n}:`))));
    expect(() => contrastProblems(themeCss.replace(/--color-note-4-ink:[^;]+;/, ""))).toThrow(/color-note-4-ink/);
  });

  test("the header's ink keeps 4.5:1 over the background drawings (page-background-drawings, decision 4)", () => {
    const inkOnDrawings = (css: string) => {
      const props = cssCustomProperties(css);
      return contrastRatio(resolveToken(props, "color-ink"), resolveToken(props, "color-bg-drawings"));
    };
    expect(inkOnDrawings(themeCss)).toBeGreaterThanOrEqual(4.5);
    const darker = themeCss.replace(/--color-bg-drawings:[^;]+;/, "--color-bg-drawings: #a05050;");
    expect(darker).not.toBe(themeCss);
    expect(inkOnDrawings(darker)).toBeLessThan(4.5);
  });

  test("falla si un texto o el foco pasan al acento decorativo", () => {
    expect(contrastProblems(themeCss.replace("--color-link: var(--color-ink);", "--color-link: var(--color-accent);"))).toEqual([
      expect.stringMatching(/^--color-link sobre --color-surface/),
      expect.stringMatching(/^--color-link sobre --color-bg/),
    ]);
    expect(contrastProblems(themeCss.replace("--color-focus: var(--color-ink);", "--color-focus: var(--color-accent);"))).toHaveLength(2);
  });

  test("ningún componente ni base.css ni layout.css usa un color decorativo para texto o foco", () => {
    const components = readCssDir("src/styles/components");
    expect(Object.keys(components).length).toBeGreaterThan(0);
    const layoutCss = readProjectFile("src/styles/layout.css");
    for (const [file, css] of Object.entries({ "base.css": baseCss, "layout.css": layoutCss, ...components })) {
      expect(css.trim(), file).not.toBe("");
      expect(accentAsText(css), file).toEqual([]);
    }
    expect(accentAsText(baseCss.replace("var(--color-focus)", "var(--color-accent)"))).toEqual(["outline: 2px solid var(--color-accent)"]);
    expect(accentAsText(".x { background: var(--color-accent); }")).toEqual([]);
    expect(accentAsText(".x { color: var(--color-bg-drawings) }")).toEqual(["color: var(--color-bg-drawings)"]);
    expect(accentAsText(".x { outline-color: var(--color-bg-drawings); }")).toEqual(["outline-color: var(--color-bg-drawings)"]);
    expect(accentAsText(".x { background-color: var(--color-bg-drawings); }")).toEqual([]);
  });
});

/** `rem` value of a token, or an error if it is not in `rem`. */
function rem(css: string, name: string): number {
  const v = resolveToken(cssCustomProperties(css), name);
  const m = /^(\d*\.?\d+)rem$/.exec(v);
  if (!m) throw new Error(`--${name} is not in rem: ${v}`);
  return Number(m[1]);
}

/** A stuck note must overlap the one before it by less than its bottom padding. */
function overlapCoversText(css: string): boolean {
  return rem(css, "note-overlap") >= rem(css, "note-padding-block");
}

const repliesCss = readProjectFile("src/styles/components/replies.css");

/** Declarations of the first rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string | undefined {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|})\\s*${esc}\\s*{([^}]*)}`).exec(clean)?.[1];
}

/** Value of `--name: var(--target)` in a block, or `null`. */
function varRef(block: string | undefined, name: string): string | null {
  return block ? (new RegExp(`--${name}:\\s*var\\(--([a-z0-9-]+)\\)`).exec(block)?.[1] ?? null) : null;
}

/**
 * Problems in the colour cycles of replies.css (decision 4): simulates threads
 * with 0 to 4 stuck notes, in the order they show on screen, and reports any
 * two neighbours with the same colour, a thread off the 1, 2, 3, 4 cycle, or
 * a note whose ink is not its paper's.
 */
function colourProblems(css: string): string[] {
  const out: string[] = [];
  const threads = [1, 2, 3, 4].map((k) => rule(css, `.replies__thread:nth-child(4n + ${k})`));
  const slot = (selector: string) => {
    const block = rule(css, selector);
    const note = varRef(block, "note")?.replace(/^note-/, "") ?? null;
    if (note && varRef(block, "note-ink") !== `note-${note}-ink`) out.push(`${selector}: ink is not its paper's`);
    return note;
  };
  const main = slot(".replies__thread > .reply");
  const stuck = [1, 2, 3].map((k) => slot(`.replies__followups > .reply:nth-child(3n + ${k})`));
  /** Colour number of `slotName` (own, a, b) in thread `t` (0-based), checking its ink. */
  const colour = (t: number, slotName: string | null): number | null => {
    const block = threads[t % 4];
    const paper = slotName && varRef(block, `note-${slotName}`);
    const n = paper ? /^color-note-(\d+)$/.exec(paper)?.[1] : undefined;
    if (!n) return null;
    if (varRef(block, `note-${slotName}-ink`) !== `color-note-${n}-ink`) out.push(`thread 4n + ${(t % 4) + 1}: ${slotName} ink is not its paper's`);
    return Number(n);
  };
  for (let counts = 0; counts < 5 ** 4; counts++) {
    const sequence: (number | null)[] = [];
    for (let t = 0; t < 5; t++) {
      const c = colour(t, main);
      if (c !== ((t % 4) + 1)) out.push(`thread ${t + 1} is colour ${c}`);
      sequence.push(c);
      const n = t < 4 ? Math.floor(counts / 5 ** t) % 5 : 0;
      for (let f = 0; f < n; f++) sequence.push(colour(t, stuck[f % 3]!));
    }
    sequence.forEach((c, i) => {
      if (c === null) out.push(`note ${i + 1} has no colour`);
      else if (i > 0 && c === sequence[i - 1]) out.push(`notes ${i} and ${i + 1} are both colour ${c}`);
    });
    if (out.length) break;
  }
  return [...new Set(out)];
}

describe("sticky notes (reply-notes)", () => {
  test("--note-overlap is smaller than --note-padding-block", () => {
    expect(overlapCoversText(themeCss)).toBe(false);
    expect(overlapCoversText(themeCss.replace(/--note-overlap:[^;]+;/, "--note-overlap: 1.5rem;"))).toBe(true);
  });

  test("colour cycles: threads 1, 2, 3, 4 and no two notes in a row alike, stuck notes included", () => {
    expect(repliesCss.trim()).not.toBe("");
    expect(colourProblems(repliesCss)).toEqual([]);
  });

  test("the colour check catches a stuck note matching the next thread, a wrong ink and a missing rule", () => {
    // Thread 1's `a` set to colour 2: a single stuck note matches thread 2 below it.
    const sameAsNext = repliesCss.replace(
      /(nth-child\(4n \+ 1\)\s*{[^}]*--note-a:\s*)var\(--color-note-3\);(\s*--note-a-ink:\s*)var\(--color-note-3-ink\)/,
      "$1var(--color-note-2);$2var(--color-note-2-ink)",
    );
    expect(sameAsNext).not.toBe(repliesCss);
    expect(colourProblems(sameAsNext)).toContainEqual(expect.stringMatching(/both colour 2/));
    // Paper and ink of different colours.
    const wrongInk = repliesCss.replace(/(nth-child\(4n \+ 2\)\s*{[^}]*--note-own-ink:\s*)var\(--color-note-2-ink\)/, "$1var(--color-note-3-ink)");
    expect(wrongInk).not.toBe(repliesCss);
    expect(colourProblems(wrongInk)).toContainEqual(expect.stringMatching(/ink is not its paper's/));
    // A stuck-note slot without its rule.
    const missing = repliesCss.replace(".replies__followups > .reply:nth-child(3n + 3)", ".replies__followups > .reply:nth-child(3n + 9)");
    expect(colourProblems(missing)).toContainEqual(expect.stringMatching(/has no colour/));
  });
});

describe("colores en los componentes", () => {
  test("los componentes no usan colores literales; el comprobador los detecta", () => {
    const files = readCssDir("src/styles/components");
    expect(Object.keys(files).length).toBe(12);
    for (const [f, css] of Object.entries(files)) {
      expect(css.trim(), f).not.toBe(""); // si la lectura falla, el test no puede pasar en vacío
      expect(literalColors(css), f).toEqual([]);
    }
    expect(literalColors(".x { color: white; }")).toEqual(["white"]);
    expect(literalColors(".x { border: 1px solid #ABC; background: rgb(0 0 0); outline-color: oklch(0.5 0.1 200) }")).toEqual(["#abc", "rgb(", "oklch("]);
    expect(literalColors(".x { color: var(--color-text); border-color: currentColor; background: transparent; /* red */ }")).toEqual([]);
    expect(literalColors(".white a:hover { color: inherit; }")).toEqual([]);
  });});

describe("viewer opening transition (image-viewer 4.2)", () => {
  const viewerCss = readProjectFile("src/styles/components/viewer.css").replace(/\/\*[\s\S]*?\*\//g, "");

  test("opens with @starting-style, and its transitions use the token", () => {
    expect(viewerCss.trim()).not.toBe("");
    expect(viewerCss).toMatch(/@starting-style\s*{/);
    const transitions = [...viewerCss.matchAll(/transition:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    const animated = transitions.filter((t) => t !== "none");
    expect(animated.length).toBeGreaterThan(0);
    for (const t of animated) expect(t).toContain("var(--viewer-duration)");
    expect(resolveToken(cssCustomProperties(themeCss), "viewer-duration")).toMatch(/^\d+m?s$/);
  });

  test("with reduced motion there is no transition", () => {
    const start = viewerCss.search(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    expect(start).toBeGreaterThan(-1);
    expect(viewerCss.slice(start)).toMatch(/transition:\s*none/);
  });
});

describe("page turn (page-turn-transition 3.1)", () => {
  const pageTurnCss = readProjectFile("src/styles/components/page-turn.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const TOKENS = ["page-turn-duration", "page-turn-notes-duration"];

  test("every animation uses the tokens, and they resolve to times", () => {
    expect(pageTurnCss.trim()).not.toBe("");
    const animations = [...pageTurnCss.matchAll(/animation:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    const animated = animations.filter((a) => a !== "none");
    expect(animated.length).toBe(4); // sheet away, sheet back, old rings out, old notes out
    for (const a of animated) expect(TOKENS.some((t) => a.includes(`var(--${t})`)), a).toBe(true);
    // The new notes are not animated here: they stick on after the turn (notes-stick-bounce).
    expect(pageTurnCss).toMatch(/::view-transition-new\(notes\)\s*\{\s*animation:\s*none;\s*\}/);
    const props = cssCustomProperties(themeCss);
    for (const t of TOKENS) expect(resolveToken(props, t), t).toMatch(/^\d+m?s$/);
  });

  test("the names exist only during a turn", () => {
    const named = [...pageTurnCss.matchAll(/([^{}]+)\{\s*view-transition-name:\s*([\w-]+)/g)].map((m) => [m[1]!.trim(), m[2]]);
    expect(named.map(([, name]) => name)).toEqual(["sheet", "rings", "notes", "site-header", "pager"]);
    for (const [selector] of named) expect(selector).toMatch(/^:root\[data-page-turn\] /);
  });

  test("the rings do not move: their group and images have no animation, and the group is above the sheet (spiral-notebook-sheet 4.1)", () => {
    expect(pageTurnCss).toMatch(/::view-transition-group\(rings\)\s*\{[^}]*z-index:\s*1;[^}]*animation:\s*none;/);
    expect(pageTurnCss).toMatch(/::view-transition-old\(rings\),\s*:root\[data-page-turn\]::view-transition-new\(rings\)\s*\{[^}]*animation:\s*none;/);
    // Towards an older drawing the old rings only fade, with the old page's back: no transform.
    expect(pageTurnCss).toMatch(/\[data-page-turn="older"\]::view-transition-old\(rings\)\s*\{\s*animation:\s*page-turn-rings-away /);
    const fade = /@keyframes page-turn-rings-away\s*\{([\s\S]*?)\n\}/.exec(pageTurnCss)?.[1] ?? "";
    expect(fade).toMatch(/opacity/);
    expect(fade).not.toMatch(/transform|rotate|translate|scale/);
    expect(pageTurnCss).toMatch(/transform-origin:\s*var\(--sheet-hinge\) 50%/);
  });

  test("with reduced motion there is no animation", () => {
    const start = pageTurnCss.search(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    expect(start).toBeGreaterThan(-1);
    const block = pageTurnCss.slice(start);
    expect(block).toMatch(/animation:\s*none/);
    for (const part of ['[data-page-turn="older"]::view-transition-old(sheet)', '[data-page-turn="newer"]::view-transition-new(sheet)', '[data-page-turn="older"]::view-transition-old(rings)', "::view-transition-old(notes)"]) {
      expect(block, part).toContain(part);
    }
  });
});

describe("notes stick on (notes-stick-bounce 2.1)", () => {
  const css = repliesCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const TOKENS = ["note-stick-duration", "note-stick-stagger", "note-stick-cascade"];

  test("the bounce uses the three tokens, the order and the step, and the tokens resolve to times", () => {
    const animated = [...css.matchAll(/animation:\s*([^;]+);/g)].map((m) => m[1]!.trim()).filter((a) => a !== "none");
    expect(animated).toHaveLength(1);
    for (const t of TOKENS) expect(animated[0]).toContain(`var(--${t})`);
    expect(animated[0]).toContain("var(--note-stick-order");
    expect(animated[0]).toContain("var(--note-stick-step");
    const props = cssCustomProperties(themeCss);
    for (const t of TOKENS) expect(resolveToken(props, t), t).toMatch(/^\d+m?s$/);
  });

  test("each note is hidden and bounces on its own, not the whole thread (cascade)", () => {
    expect(css).toMatch(/\.replies--sticking \.reply\s*\{\s*opacity:\s*0;/);
    expect(css).toMatch(/\.replies--sticking \.replies__thread--stuck \.reply\s*\{[^}]*animation:\s*note-stick/);
    expect(css).not.toMatch(/\.replies--sticking \.replies__thread\s*\{/);
  });

  test("its keyframes animate only scale and opacity, so the tilt and zigzag stay", () => {
    const keyframes = /@keyframes\s+note-stick\s*\{([\s\S]*?)\n\}/.exec(css)?.[1];
    expect(keyframes).toBeDefined();
    const props = new Set([...keyframes!.matchAll(/([\w-]+)\s*:/g)].map((m) => m[1]));
    expect([...props].sort()).toEqual(["opacity", "scale"]);
  });

  test("with reduced motion and on paper every note is shown, without animation", () => {
    for (const media of [/@media\s*\(prefers-reduced-motion:\s*reduce\)/, /@media\s+print/]) {
      const start = css.search(media);
      expect(start, String(media)).toBeGreaterThan(-1);
      const block = css.slice(start, css.indexOf("\n}", start));
      expect(block).toMatch(/opacity:\s*1/);
      expect(block).toMatch(/animation:\s*none/);
    }
  });
});

describe("swipe hint in the bar (swipe-navigation 3.1)", () => {
  const css = readProjectFile("src/styles/components/pager.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const props = cssCustomProperties(themeCss);
  const rem = (v: string) => {
    const m = /^([\d.]+)rem$/.exec(v);
    if (!m) throw new Error(`not in rem: ${v}`);
    return Number(m[1]);
  };
  /** The body of the first rule for `selector` after `from` (an index in `css`). */
  const rule = (selector: string, from = 0) => {
    const i = css.indexOf(`${selector} {`, from);
    expect(i, selector).toBeGreaterThan(-1);
    return css.slice(i, css.indexOf("}", i));
  };
  const coarse = css.search(/@media\s*\(pointer:\s*coarse\)/);
  const beside = css.search(/@media\s*\(width\s*>=/);

  test("hidden by default, shown only with a coarse pointer, and hidden again beside the sheet", () => {
    expect(rule(".pager__hint")).toMatch(/display:\s*none/);
    expect(coarse).toBeGreaterThan(-1);
    expect(beside).toBeGreaterThan(coarse); // later, so it wins on wide touch screens
    expect(rule(".pager__hint", coarse)).toMatch(/display:\s*block/);
    expect(rule(".pager__hint", beside)).toMatch(/display:\s*none/);
  });

  test("two lines of hint fit in the bar's arrow height", () => {
    const hint = rule(".pager__hint", coarse);
    const size = /font-size:\s*var\(--([\w-]+)\)/.exec(hint)![1]!;
    const lineHeight = /line-height:\s*var\(--([\w-]+)\)/.exec(hint)![1]!;
    const twoLines = 2 * rem(resolveToken(props, size)) * Number(resolveToken(props, lineHeight));
    expect(twoLines).toBeLessThanOrEqual(rem(resolveToken(props, "pager-arrow-size")));
  });

  test("the arrows are drawn smaller but their boxes keep at least 44 px", () => {
    expect(rule(".pager__link", coarse)).toMatch(/background-size:\s*var\(--pager-bar-icon-size\)/);
    expect(rule(".pager__link", coarse)).not.toMatch(/(inline|block)-size|width|height/);
    expect(rem(resolveToken(props, "pager-bar-icon-size"))).toBeLessThan(rem(resolveToken(props, "pager-arrow-size")));
    expect(rem(resolveToken(props, "pager-arrow-size"))).toBeGreaterThanOrEqual(rem(resolveToken(props, "touch-target")));
  });

  test("the hint uses a text colour, never the decorative accent", () => {
    const hint = rule(".pager__hint", coarse);
    expect(hint).toMatch(/color:\s*var\(--color-text(-muted)?\)/);
    expect(hint).not.toContain("--color-accent");
  });
});

/** Value in px of a token in rem (16 px each). */
function tokenPx(props: Map<string, string>, name: string): number {
  const v = resolveToken(props, name);
  const m = /^([\d.]+)rem$/.exec(v);
  if (!m) throw new Error(`--${name} is not in rem: ${v}`);
  return Number(m[1]) * 16;
}

/**
 * What keeps `bytes` from being a sheet tile at 2x: a PNG with an alpha
 * channel (colour type 4 or 6) that is `width` px wide and one period of the
 * rings, `line` px, tall. Empty when it is right.
 */
function tileProblems(bytes: Uint8Array, width: number, line: number): string[] {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!signature.every((b, i) => bytes[i] === b) || String.fromCharCode(...bytes.subarray(12, 16)) !== "IHDR") return ["not a PNG"];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: string[] = [];
  if (view.getUint32(16) !== 2 * width) out.push(`width ${view.getUint32(16)}, expected ${2 * width}`);
  if (view.getUint32(20) !== 2 * line) out.push(`height ${view.getUint32(20)}, expected ${2 * line}`);
  if (![4, 6].includes(bytes[25]!)) out.push("no alpha");
  return out;
}

describe("sheet tiles (spiral-notebook-sheet 1.2)", () => {
  const props = cssCustomProperties(themeCss);
  const line = tokenPx(props, "line");
  const TILES = [
    ["src/assets/images/sheet-holes.png", "sheet-holes-width"],
    ["src/assets/images/sheet-rings.png", "sheet-rings-width"],
  ] as const;

  test("each tile is a PNG with alpha, twice its width token wide and twice --line tall", () => {
    for (const [file, token] of TILES) {
      const png = readProjectBytes(file);
      expect(png.length, file).toBeGreaterThan(0);
      expect(tileProblems(png, tokenPx(props, token), line), file).toEqual([]);
    }
  });

  test("the rings tile is the overhang plus the holes tile wide", () => {
    expect(tokenPx(props, "sheet-rings-width")).toBe(tokenPx(props, "sheet-rings-overhang") + tokenPx(props, "sheet-holes-width"));
  });

  test("the check catches a tile of the wrong height, a token off by 1 px and a file that is not a PNG", () => {
    const png = readProjectBytes(TILES[0][0]);
    const width = tokenPx(props, TILES[0][1]);
    const taller = Uint8Array.from(png); // a copy of its own: a Buffer's slice shares a pooled ArrayBuffer
    new DataView(taller.buffer).setUint32(20, 2 * line + 2);
    expect(tileProblems(taller, width, line)).toEqual([`height ${2 * line + 2}, expected ${2 * line}`]);
    expect(tileProblems(png, width + 1, line)).toEqual([`width ${2 * width}, expected ${2 * width + 2}`]);
    expect(tileProblems(readProjectBytes("src/assets/images/page-drawings.webp"), width, line)).toEqual(["not a PNG"]);
  });
});

describe("loose page and rings (spiral-notebook-sheet 2.2)", () => {
  const postCss = readProjectFile("src/styles/components/post.css").replace(/\/\*[\s\S]*?\*\//g, "");
  /** Declarations of the rule whose selector is exactly `selector`. */
  const rule = (selector: string) => {
    const m = new RegExp(`(?:^|})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(postCss);
    return m?.[1] ?? "";
  };

  test("both tiles repeat every --line at the same offset", () => {
    expect(postCss.trim()).not.toBe("");
    for (const [selector, tile, width] of [
      [".post", "sheet-holes.png", "sheet-holes-width"],
      [".post__rings", "sheet-rings.png", "sheet-rings-width"],
    ] as const) {
      const body = rule(selector);
      const layer = new RegExp(`url\\("[^"]*${tile.replace(".", "\\.")}"\\)\\s+left 0 top var\\(--sheet-rings-offset\\)\\s*/\\s*var\\(--${width}\\) var\\(--line\\) repeat-y`);
      expect(body, selector).toMatch(layer);
    }
  });

  test("the rings stick out past the paper by the overhang, over the page's whole height", () => {
    const body = rule(".post__rings");
    expect(body).toMatch(/position:\s*absolute/);
    expect(body).toMatch(/inset-block:\s*0/);
    expect(body).toMatch(/inset-inline-start:\s*calc\(-1 \* var\(--sheet-rings-overhang\)\)/);
    expect(body).toMatch(/pointer-events:\s*none/);
    expect(rule(".post")).toMatch(/position:\s*relative/);
  });

  /**
   * How far each layer of a box-shadow reaches past the top and left edges,
   * as WebKit computes it: ceil(1.4 × blur) + spread from its offset.
   */
  const shadowOverflow = (shadow: string) =>
    shadow.split(/,(?![^(]*\))/).map((layer) => {
      const px = [...layer.matchAll(/(-?[\d.]+)(rem|px)\b/g)].map((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1));
      const [x = 0, y = 0, blur = 0, spread = 0] = px;
      const extent = Math.ceil(1.4 * blur) + spread;
      return { top: extent - y, left: extent - x };
    });

  test("the page's shadow reaches past neither its top nor its left edge, or Safari's page turn jumps", () => {
    const layers = shadowOverflow(resolveToken(cssCustomProperties(themeCss), "shadow-loose-page"));
    expect(layers.length).toBeGreaterThan(0);
    for (const { top, left } of layers) {
      expect(top).toBeLessThanOrEqual(0);
      expect(left).toBeLessThanOrEqual(0);
    }
    // The shadow that made Safari jump (14 px over the top, 18 px over the left) fails.
    expect(shadowOverflow("0.75rem 1rem 1.5rem -0.25rem rgb(0 0 0 / 0.45)")).toEqual([{ top: 14, left: 18 }]);
  });

  test("the page has the mockup's corners and shadow", () => {
    const body = rule(".post");
    expect(body).toMatch(/border-radius:[^;]*var\(--sheet-radius\)/);
    expect(body).toMatch(/box-shadow:\s*var\(--shadow-loose-page\)/);
  });
});

describe("pager breakpoint (page-navigation 3.2)", () => {
  const rem = (props: Map<string, string>, name: string) => {
    const v = resolveToken(props, name);
    const m = /^([\d.]+)rem$/.exec(v);
    if (!m) throw new Error(`--${name} is not in rem: ${v}`);
    return Number(m[1]);
  };
  /** Width where the sheet with its rings' overhang, both arrows with their gaps and the page gutters fit. */
  const expected = (theme: string) => {
    const p = cssCustomProperties(theme);
    return rem(p, "sheet-width") + rem(p, "sheet-rings-overhang") + 2 * (rem(p, "pager-arrow-size") + rem(p, "pager-gap")) + 2 * rem(p, "space-4");
  };
  const breakpoints = (css: string) => [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/@media\s*\(\s*width\s*>=\s*([\d.]+)rem\s*\)/g)].map((m) => Number(m[1]));

  test("pager.css and drawing.css use the breakpoint the tokens give", () => {
    expect(expected(themeCss)).toBe(40.875);
    for (const file of ["src/styles/components/pager.css", "src/styles/components/drawing.css"]) {
      const found = breakpoints(readProjectFile(file));
      expect(found, file).toEqual([expected(themeCss)]);
    }
  });

  test("a bigger arrow changes the expected breakpoint, so the check would fail", () => {
    const bigger = themeCss.replace(/--pager-arrow-size:\s*3rem/, "--pager-arrow-size: 4rem");
    expect(bigger).not.toBe(themeCss);
    expect(expected(bigger)).not.toBe(breakpoints(readProjectFile("src/styles/components/pager.css"))[0]);
  });

  test("each arrow is at least a touch target", () => {
    const p = cssCustomProperties(themeCss);
    expect(rem(p, "pager-arrow-size")).toBeGreaterThanOrEqual(rem(p, "touch-target"));
  });
});

/** Spacing tokens that must take their value from the `--space-*` scale. */
const SCALE_SPACING = ["sheet-padding", "note-padding", "note-padding-block", "note-overlap", "note-indent", "note-nudge", "note-shift"];

/** Spacing tokens whose raw value (before resolving) does not use a step of the scale. */
function offScale(theme: string): string[] {
  const props = cssCustomProperties(theme);
  return SCALE_SPACING.filter((name) => !/var\(--space-\d+\)/.test(props.get(name) ?? ""));
}

/** Margins in `css` with a bare length (px or rem) instead of a token. */
function bareMargins(css: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...clean.matchAll(/(margin[\w-]*):\s*([^;]+);/g)]
    .filter((m) => /(^|[\s(,*-])\d*\.?\d+(px|rem)\b/.test(m[2]!))
    .map((m) => `${m[1]}: ${m[2]!.trim()}`);
}

describe("theme values from the scale (theme-values-from-scale)", () => {
  test("the spacing tokens use the space scale", () => {
    expect(offScale(themeCss)).toEqual([]);
  });

  test("the check catches a spacing token with a literal", () => {
    expect(offScale(themeCss.replace(/--note-padding:[^;]+;/, "--note-padding: 1.875rem;"))).toEqual(["note-padding"]);
  });

  test("replies.css moves the stuck notes with tokens, not bare lengths", () => {
    expect(repliesCss.trim()).not.toBe("");
    expect(bareMargins(repliesCss)).toEqual([]);
    expect(bareMargins(repliesCss.replace("calc(-1 * var(--note-nudge))", "-20px"))).toEqual(["margin-left: -20px"]);
  });
});

describe("derived tokens (theme-values-from-scale)", () => {
  /** Problems with the tokens that must reference the ones they derive from. */
  const underived = (theme: string): string[] => {
    const props = cssCustomProperties(theme);
    const out: string[] = [];
    if (props.get("color-text") !== "var(--color-ink)") out.push("color-text");
    const line = props.get("note-line") ?? "";
    if (!line.includes("var(--note-font-size)") || !line.includes("var(--line-height-normal)")) out.push("note-line");
    return out;
  };

  test("--color-text is the ink and --note-line comes from the note's font size", () => {
    expect(underived(themeCss)).toEqual([]);
  });

  test("the check catches a text colour written as a hex value again", () => {
    expect(underived(themeCss.replace("--color-text: var(--color-ink);", "--color-text: #311212;"))).toEqual(["color-text"]);
  });
});

describe("touch target (theme-values-from-scale)", () => {
  const viewerCss = readProjectFile("src/styles/components/viewer.css");
  /** Whether `.viewer__close` takes its minimum size from --touch-target. */
  const closeUsesTarget = (css: string): boolean => {
    const close = rule(css, ".viewer__close") ?? "";
    return /min-width:\s*var\(--touch-target\)/.test(close) && /min-height:\s*var\(--touch-target\)/.test(close);
  };

  test("--touch-target is at least 44 px", () => {
    expect(rem(themeCss, "touch-target") * 16).toBeGreaterThanOrEqual(44);
  });

  test("the viewer's close button is at least a touch target, and the check catches a literal", () => {
    expect(viewerCss.trim()).not.toBe("");
    expect(closeUsesTarget(viewerCss)).toBe(true);
    expect(closeUsesTarget(viewerCss.replace("min-width: var(--touch-target)", "min-width: 44px"))).toBe(false);
  });
});
